import type { Express, RequestHandler } from "express";
import { storage } from "./storage";
import crypto from "crypto";
import { getBaseUrl } from "./baseUrl";

const MICROSOFT_OAUTH_URL = "https://login.microsoftonline.com";
const MICROSOFT_GRAPH_URL = "https://graph.microsoft.com";

interface MicrosoftTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
  refresh_token?: string;
  id_token?: string;
}

interface MicrosoftUserInfo {
  id: string;
  displayName: string;
  givenName?: string;
  surname?: string;
  mail?: string;
  userPrincipalName: string;
}

function getRedirectUri(req?: { headers: { host?: string }; protocol?: string }): string {
  return `${getBaseUrl(req as any)}/api/auth/microsoft/callback`;
}

function sendPopupResponse(res: any, type: 'success' | 'error', message?: string) {
  const data = type === 'success'
    ? { type: 'microsoft-oauth-success' }
    : { type: 'microsoft-oauth-error', message: message || 'Erro na autenticação.' };
  
  const jsonData = JSON.stringify(data);
  const fallbackUrl = type === 'success' ? '/dashboard' : '/?error=' + encodeURIComponent(message || 'oauth_error');
  
  res.setHeader('Content-Type', 'text/html');
  res.send(`<!DOCTYPE html>
<html><head><title>Login Microsoft</title></head>
<body>
<script>
  (function() {
    var sent = false;
    
    if (window.opener && !window.opener.closed) {
      try {
        window.opener.postMessage(${jsonData}, window.location.origin);
        sent = true;
        setTimeout(function() { window.close(); }, 300);
      } catch(e) {
        sent = false;
      }
    }
    
    if (!sent) {
      if (window.opener) {
        try { window.opener.location.href = '${fallbackUrl}'; } catch(e) {}
        setTimeout(function() { window.close(); }, 500);
      } else {
        window.location.replace('${fallbackUrl}');
      }
    }
    
    setTimeout(function() {
      if (!window.closed) {
        window.location.replace('${fallbackUrl}');
      }
    }, 2000);
  })();
</script>
<p>Autenticação concluída. Redirecionando...</p>
<p style="margin-top:10px"><a href="${fallbackUrl}">Clique aqui se não for redirecionado automaticamente</a></p>
</body></html>`);
}

export function setupMicrosoftAuth(app: Express) {
  app.get('/api/auth/microsoft', async (req, res) => {
    try {
      const email = (req.query.email as string || '').trim().toLowerCase();
      const mode = req.query.mode as string || '';
      const isPopup = mode === 'popup';

      const respondError = (errorCode: string, message: string) => {
        if (isPopup) {
          return sendPopupResponse(res, 'error', message);
        }
        return res.redirect('/?error=' + errorCode + '&message=' + encodeURIComponent(message));
      };

      let organizationId: string | null = null;
      let settings: any = null;

      if (email) {
        const existingUser = await storage.getUserByEmail(email);
        if (existingUser?.organizationId) {
          organizationId = existingUser.organizationId;
          settings = await storage.getMicrosoftOAuthSettings(organizationId);
        }
        if (!settings) {
          settings = await storage.getAnyMicrosoftOAuthSettings();
          if (settings?.organizationId) organizationId = settings.organizationId;
        }
      } else {
        settings = await storage.getAnyMicrosoftOAuthSettings();
        if (settings?.organizationId) organizationId = settings.organizationId;
      }
      
      if (!settings || !settings.clientId || !settings.tenantId) {
        return respondError('oauth_nao_configurado', 'Autenticação Microsoft não configurada. Contate o administrador.');
      }

      const stateToken = crypto.randomBytes(16).toString('hex');
      const state = isPopup ? `${stateToken}.popup` : stateToken;
      
      (req.session as any).microsoftOAuthState = stateToken;
      (req.session as any).microsoftOAuthOrgId = organizationId || settings.organizationId || null;
      (req.session as any).microsoftOAuthEmail = email || null;
      (req.session as any).microsoftOAuthMode = mode;

      const authUrl = new URL(`${MICROSOFT_OAUTH_URL}/${settings.tenantId}/oauth2/v2.0/authorize`);
      authUrl.searchParams.set('client_id', settings.clientId);
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('redirect_uri', getRedirectUri(req));
      authUrl.searchParams.set('response_mode', 'query');
      authUrl.searchParams.set('scope', 'openid profile email User.Read');
      authUrl.searchParams.set('state', state);
      if (email) {
        authUrl.searchParams.set('login_hint', email);
      }

      req.session.save(() => res.redirect(authUrl.toString()));
    } catch (error) {
      console.error("Microsoft OAuth init error:", error);
      const mode = req.query.mode as string || '';
      if (mode === 'popup') {
        return sendPopupResponse(res, 'error', 'Falha ao iniciar autenticação Microsoft.');
      }
      res.redirect('/?error=oauth_init_failed');
    }
  });

  app.get('/api/auth/microsoft/callback', async (req, res) => {
    try {
      const { code, state, error, error_description } = req.query;

      const stateStr = String(state || '');
      const stateParts = stateStr.split('.');
      const stateToken = stateParts[0];
      const stateMode = stateParts[1] || '';

      const savedMode = stateMode || (req.session as any).microsoftOAuthMode || '';
      const isPopup = savedMode === 'popup';

      const respond = (type: 'success' | 'error', errorMsg?: string, redirectUrl?: string) => {
        if (isPopup) {
          return sendPopupResponse(res, type, errorMsg);
        }
        if (type === 'success') {
          return res.redirect(redirectUrl || '/');
        }
        return res.redirect(redirectUrl || '/?error=' + encodeURIComponent(errorMsg || 'oauth_error'));
      };

      if (error) {
        console.error("Microsoft OAuth error:", error, error_description);
        return respond('error', String(error_description || error));
      }

      if (!code || !stateToken) {
        return respond('error', 'Dados de autenticação ausentes.');
      }

      const savedState = (req.session as any).microsoftOAuthState;
      if (stateToken !== savedState) {
        console.error("Microsoft OAuth state mismatch", { stateToken, savedState });
        return respond('error', 'Sessão expirada. Tente novamente.');
      }

      const savedOrgId = (req.session as any).microsoftOAuthOrgId;
      const savedEmail = (req.session as any).microsoftOAuthEmail;
      delete (req.session as any).microsoftOAuthState;
      delete (req.session as any).microsoftOAuthOrgId;
      delete (req.session as any).microsoftOAuthEmail;
      delete (req.session as any).microsoftOAuthMode;

      let settings = savedOrgId 
        ? await storage.getMicrosoftOAuthSettings(savedOrgId)
        : await storage.getAnyMicrosoftOAuthSettings();
      if (!settings || !settings.clientId || !settings.tenantId || !settings.clientSecret) {
        return respond('error', 'OAuth Microsoft não configurado.');
      }

      const tokenUrl = `${MICROSOFT_OAUTH_URL}/${settings.tenantId}/oauth2/v2.0/token`;
      const tokenResponse = await fetch(tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: settings.clientId,
          client_secret: settings.clientSecret,
          code: String(code),
          redirect_uri: getRedirectUri(req),
          grant_type: 'authorization_code',
          scope: 'openid profile email User.Read',
        }),
      });

      if (!tokenResponse.ok) {
        const errorText = await tokenResponse.text();
        console.error("Microsoft token exchange failed:", errorText);
        return respond('error', 'Falha na autenticação com Microsoft.');
      }

      const tokenData: MicrosoftTokenResponse = await tokenResponse.json();

      const userResponse = await fetch(`${MICROSOFT_GRAPH_URL}/v1.0/me`, {
        headers: { 'Authorization': `Bearer ${tokenData.access_token}` },
      });

      if (!userResponse.ok) {
        console.error("Failed to fetch Microsoft user info");
        return respond('error', 'Não foi possível obter informações da conta Microsoft.');
      }

      const msUser: MicrosoftUserInfo = await userResponse.json();
      const msEmail = (msUser.mail || msUser.userPrincipalName || '').toLowerCase();
      
      if (!msEmail) {
        console.error("No email found in Microsoft user info");
        return respond('error', 'Email não encontrado na conta Microsoft.');
      }

      console.log(`Microsoft OAuth callback: ${msEmail} (MS ID: ${msUser.id})`);

      let user = await storage.getUserByMicrosoftId(msUser.id);

      if (!user) {
        user = await storage.getUserByEmail(msEmail);
      }

      if (!user && savedEmail && savedEmail !== msEmail) {
        user = await storage.getUserByEmail(savedEmail);
      }

      if (!user) {
        console.log(`Microsoft OAuth: BLOCKED - email ${msEmail} not registered in system`);
        return respond('error', 'Este email não está cadastrado no sistema. Solicite acesso ao administrador.');
      }

      if (user.microsoftId !== msUser.id) {
        console.log(`Linking Microsoft account ${msUser.id} to existing user: ${user.email}`);
        await storage.updateUserMicrosoftId(user.id, msUser.id);
      }

      (req.session as any).user = {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        organizationId: user.organizationId,
        divisionId: user.divisionId,
      };

      req.session.save((err) => {
        if (err) {
          console.error("Session save error after Microsoft OAuth:", err);
          return respond('error', 'Erro ao salvar sessão.');
        }
        console.log(`Microsoft OAuth login successful for: ${user!.email}`);
        return respond('success');
      });

    } catch (error) {
      console.error("Microsoft OAuth callback error:", error);
      const savedMode = (req.session as any).microsoftOAuthMode || '';
      if (savedMode === 'popup') {
        return sendPopupResponse(res, 'error', 'Erro inesperado na autenticação.');
      }
      res.redirect('/?error=callback_error');
    }
  });

  app.get('/api/auth/microsoft/status', async (req, res) => {
    try {
      const settings = await storage.getMicrosoftOAuthSettings();
      res.json({
        configured: !!(settings?.clientId && settings?.tenantId && settings?.clientSecret),
        tenantId: settings?.tenantId || null,
        clientId: settings?.clientId || null,
      });
    } catch (error) {
      res.json({ configured: false });
    }
  });
}
