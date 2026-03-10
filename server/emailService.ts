/**
 * Email Service - Handles sending emails using dynamic configuration from database
 * 
 * Supports:
 * - SendGrid
 * - Azure Communication Services (planned)
 */

import { generateStatusChangeEmail, generateApprovalRequestEmail } from './emailTemplates';
import { storage } from './storage';
import { getBaseUrl } from './baseUrl';
import { decrypt } from './services/secretVault';
import type { EmailSetting } from '@shared/schema';

interface EmailRecipient {
  email: string;
  name?: string;
}

interface StatusChangeEmailParams {
  recipients: EmailRecipient[];
  organizationId: string;
  jobData: {
    jobCode: string;
    jobTitle: string;
    companyName: string;
    location?: string;
    previousStatus: string;
    newStatus: string;
    statusColor?: string;
    changedBy: string;
    changedAt: Date;
    recruiterName?: string;
    creatorName?: string;
    jobType?: string;
    contractType?: string;
    salaryMin?: number;
    salaryMax?: number;
  };
}

interface SendEmailParams {
  to: EmailRecipient[];
  subject: string;
  html: string;
  organizationId: string;
}

interface EmailSendResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

class EmailService {
  private isDevelopment = process.env.NODE_ENV === 'development';

  /**
   * Get email settings for an organization
   */
  private async getSettings(organizationId: string): Promise<EmailSetting | null> {
    try {
      const settings = await storage.getEmailSettings(organizationId);
      if (!settings || !settings.isActive) {
        return null;
      }
      return settings;
    } catch (error) {
      console.error('Error fetching email settings:', error);
      return null;
    }
  }

  /**
   * Send email using SendGrid
   */
  private async sendViaSendGrid(
    apiKey: string,
    from: { email: string; name: string },
    to: EmailRecipient[],
    subject: string,
    html: string,
    replyTo?: string
  ): Promise<EmailSendResult> {
    try {
      const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          personalizations: [{
            to: to.map(r => ({ email: r.email, name: r.name })),
          }],
          from: {
            email: from.email,
            name: from.name,
          },
          reply_to: replyTo ? { email: replyTo } : undefined,
          subject: subject,
          content: [{
            type: 'text/html',
            value: html,
          }],
        }),
      });

      if (response.ok || response.status === 202) {
        const messageId = response.headers.get('X-Message-Id') || `sendgrid-${Date.now()}`;
        return { success: true, messageId };
      }

      const errorText = await response.text();
      console.error('SendGrid API error:', response.status, errorText);
      return { success: false, error: `SendGrid error: ${response.status} - ${errorText}` };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('SendGrid send error:', error);
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Send email using Azure Communication Services
   */
  private async sendViaAzure(
    connectionString: string,
    from: { email: string; name: string },
    to: EmailRecipient[],
    subject: string,
    html: string,
    replyTo?: string
  ): Promise<EmailSendResult> {
    // Azure Communication Services implementation
    // For now, return a placeholder - this would require the @azure/communication-email package
    console.log('Azure email sending not yet implemented');
    return { 
      success: false, 
      error: 'Azure Communication Services not yet implemented. Please use SendGrid.' 
    };
  }

  /**
   * Send email using configured provider
   */
  async sendEmail(params: SendEmailParams): Promise<EmailSendResult> {
    const { to, subject, html, organizationId } = params;

    // In development mode, always log instead of sending
    if (this.isDevelopment && process.env.FORCE_EMAIL_SEND !== 'true') {
      console.log('\n' + '='.repeat(80));
      console.log('📧 EMAIL (DEV MODE - NOT SENT)');
      console.log('='.repeat(80));
      console.log(`Para: ${to.map(r => `${r.name || 'N/A'} <${r.email}>`).join(', ')}`);
      console.log(`Assunto: ${subject}`);
      console.log(`Tamanho HTML: ${html.length} caracteres`);
      console.log('='.repeat(80) + '\n');
      return { success: true, messageId: `dev-${Date.now()}` };
    }

    // Get email settings from database
    const settings = await this.getSettings(organizationId);
    
    if (!settings) {
      console.log(`📧 No active email settings for organization ${organizationId}`);
      return { 
        success: false, 
        error: 'Email settings not configured or inactive for this organization' 
      };
    }

    const from = {
      email: settings.fromEmail || 'noreply@vagaspro.com',
      name: settings.fromName || 'VagasPro',
    };

    // Send using configured provider
    let result: EmailSendResult;
    
    switch (settings.provider) {
      case 'sendgrid':
        if (!settings.apiKeyCipher) {
          return { success: false, error: 'API key not configured for SendGrid' };
        }
        const sendgridApiKey = decrypt(settings.apiKeyCipher);
        result = await this.sendViaSendGrid(
          sendgridApiKey,
          from,
          to,
          subject,
          html,
          settings.replyTo || undefined
        );
        break;
      
      case 'azure':
        if (!settings.apiKeyCipher) {
          return { success: false, error: 'Connection string not configured for Azure' };
        }
        const azureConnectionString = decrypt(settings.apiKeyCipher);
        result = await this.sendViaAzure(
          azureConnectionString,
          from,
          to,
          subject,
          html,
          settings.replyTo || undefined
        );
        break;

      case 'smtp':
        if (!settings.smtpHost || !settings.smtpUser || !settings.smtpPasswordCipher) {
          return { success: false, error: 'SMTP configuration incomplete. Please reconfigure email settings.' };
        }
        let smtpPassword: string;
        try {
          smtpPassword = decrypt(settings.smtpPasswordCipher);
        } catch (decryptError) {
          console.error('Failed to decrypt SMTP password:', decryptError);
          return { success: false, error: 'Email credentials need to be reconfigured. Please go to Settings > Email to update.' };
        }
        result = await this.sendViaSMTP(
          settings.smtpHost,
          settings.smtpPort || 587,
          settings.smtpUser,
          smtpPassword,
          settings.smtpSecure || false,
          from,
          to,
          subject,
          html
        );
        break;

      case 'office365':
        if (!settings.office365TenantId || !settings.office365ClientId || !settings.office365ClientSecretCipher) {
          return { success: false, error: 'Office 365 configuration incomplete. Please reconfigure email settings.' };
        }
        let office365Secret: string;
        try {
          office365Secret = decrypt(settings.office365ClientSecretCipher);
        } catch (decryptError) {
          console.error('Failed to decrypt Office 365 client secret:', decryptError);
          return { success: false, error: 'Email credentials need to be reconfigured. Please go to Settings > Email to update.' };
        }
        result = await this.sendViaOffice365(
          settings.office365TenantId,
          settings.office365ClientId,
          office365Secret,
          settings.fromEmail || 'noreply@vagaspro.com',
          to,
          subject,
          html
        );
        break;
      
      default:
        result = { success: false, error: `Unknown provider: ${settings.provider}` };
    }

    // Update test status if this was a real send attempt
    if (result.success) {
      await storage.updateEmailSettingsTestStatus(organizationId, true);
    } else {
      await storage.updateEmailSettingsTestStatus(organizationId, false, result.error);
    }

    return result;
  }

  /**
   * Send status change notification email
   */
  async sendStatusChangeNotification(params: StatusChangeEmailParams): Promise<void> {
    const { recipients, jobData, organizationId } = params;

    // Format salary range if available
    let salaryRange: string | undefined;
    if (jobData.salaryMin || jobData.salaryMax) {
      const formatCurrency = (value?: number) => {
        if (!value) return 'Não informado';
        return new Intl.NumberFormat('pt-BR', {
          style: 'currency',
          currency: 'BRL',
        }).format(value);
      };

      if (jobData.salaryMin && jobData.salaryMax) {
        salaryRange = `${formatCurrency(jobData.salaryMin)} - ${formatCurrency(jobData.salaryMax)}`;
      } else if (jobData.salaryMin) {
        salaryRange = `A partir de ${formatCurrency(jobData.salaryMin)}`;
      } else if (jobData.salaryMax) {
        salaryRange = `Até ${formatCurrency(jobData.salaryMax)}`;
      }
    }

    // Generate HTML email
    const htmlContent = generateStatusChangeEmail({
      ...jobData,
      salaryRange,
    });

    // Email subject
    const subject = `Status Alterado: ${jobData.jobCode} - ${jobData.newStatus}`;

    // In development, log the email instead of sending
    if (this.isDevelopment && process.env.FORCE_EMAIL_SEND !== 'true') {
      console.log('\n' + '='.repeat(80));
      console.log('📧 EMAIL DE NOTIFICAÇÃO DE STATUS (DEV MODE)');
      console.log('='.repeat(80));
      console.log(`Para: ${recipients.map(r => `${r.name || 'N/A'} <${r.email}>`).join(', ')}`);
      console.log(`Assunto: ${subject}`);
      console.log('-'.repeat(80));
      console.log('Detalhes da Mudança:');
      console.log(`  Vaga: ${jobData.jobCode} - ${jobData.jobTitle}`);
      console.log(`  Empresa: ${jobData.companyName}`);
      console.log(`  Status: ${jobData.previousStatus} → ${jobData.newStatus}`);
      console.log(`  Alterado por: ${jobData.changedBy}`);
      console.log(`  Data: ${jobData.changedAt.toLocaleString('pt-BR')}`);
      console.log('='.repeat(80) + '\n');

      // Save email to file for preview
      if (process.env.SAVE_EMAIL_PREVIEW === 'true') {
        const fs = require('fs');
        const path = require('path');
        const emailDir = path.join(process.cwd(), 'temp_emails');
        
        if (!fs.existsSync(emailDir)) {
          fs.mkdirSync(emailDir, { recursive: true });
        }

        const filename = `email_${jobData.jobCode}_${Date.now()}.html`;
        const filepath = path.join(emailDir, filename);
        fs.writeFileSync(filepath, htmlContent);
        console.log(`💾 Preview do email salvo em: ${filepath}`);
      }

      return;
    }

    // Send email using configured provider
    const result = await this.sendEmail({
      to: recipients,
      subject,
      html: htmlContent,
      organizationId,
    });

    if (!result.success) {
      console.error(`Failed to send status change email: ${result.error}`);
    } else {
      console.log(`📧 Email sent successfully. Message ID: ${result.messageId}`);
    }
  }

  /**
   * Send test email for development/testing
   */
  async sendTestEmail(recipientEmail: string, organizationId: string): Promise<EmailSendResult> {
    const htmlContent = generateStatusChangeEmail({
      jobCode: 'TESTE-001',
      jobTitle: 'Desenvolvedor Full Stack Sênior',
      companyName: 'Tech Innovations LTDA',
      location: 'São Paulo - SP',
      previousStatus: 'Nova Vaga',
      newStatus: 'Em Recrutamento',
      statusColor: '#10b981',
      changedBy: 'Admin Sistema',
      changedAt: new Date(),
      recruiterName: 'Maria Recrutadora',
      creatorName: 'João Gestor',
      contractType: 'CLT',
      salaryMin: 8000,
      salaryMax: 12000,
    });

    return this.sendEmail({
      to: [{ email: recipientEmail, name: 'Usuário Teste' }],
      subject: 'Teste de Configuração de Email - VagasPro',
      html: htmlContent,
      organizationId,
    });
  }

  /**
   * Send test email directly (without database config - for testing the provider)
   */
  async sendTestEmailDirect(
    provider: 'sendgrid' | 'azure',
    apiKey: string,
    fromEmail: string,
    fromName: string,
    recipientEmail: string,
    replyTo?: string
  ): Promise<EmailSendResult> {
    const htmlContent = generateStatusChangeEmail({
      jobCode: 'TESTE-CONFIG',
      jobTitle: 'Teste de Configuração de Email',
      companyName: 'VagasPro',
      location: 'Sistema',
      previousStatus: 'Teste',
      newStatus: 'Enviado',
      statusColor: '#10b981',
      changedBy: 'Sistema',
      changedAt: new Date(),
    });

    const subject = 'Teste de Configuração de Email - VagasPro';
    const from = { email: fromEmail, name: fromName };
    const to = [{ email: recipientEmail, name: 'Destinatário Teste' }];

    switch (provider) {
      case 'sendgrid':
        return this.sendViaSendGrid(apiKey, from, to, subject, htmlContent, replyTo);
      case 'azure':
        return this.sendViaAzure(apiKey, from, to, subject, htmlContent, replyTo);
      default:
        return { success: false, error: `Unknown provider: ${provider}` };
    }
  }

  /**
   * Send approval notification email to approvers
   */
  async sendApprovalNotification(params: {
    recipients: EmailRecipient[];
    organizationId: string;
    jobData: {
      jobCode: string;
      jobTitle: string;
      companyName: string;
      location?: string;
      stepName: string;
      stepOrder: number;
      totalSteps: number;
      createdBy: string;
      createdAt: Date;
      recruiterName?: string;
      contractType?: string;
      salaryMin?: number;
      salaryMax?: number;
    };
  }): Promise<void> {
    const { recipients, organizationId, jobData } = params;

    // Format salary range if available
    let salaryRange: string | undefined;
    if (jobData.salaryMin || jobData.salaryMax) {
      const formatCurrency = (value?: number) => {
        if (!value) return 'Não informado';
        return new Intl.NumberFormat('pt-BR', {
          style: 'currency',
          currency: 'BRL',
        }).format(value);
      };

      if (jobData.salaryMin && jobData.salaryMax) {
        salaryRange = `${formatCurrency(jobData.salaryMin)} - ${formatCurrency(jobData.salaryMax)}`;
      } else if (jobData.salaryMin) {
        salaryRange = `A partir de ${formatCurrency(jobData.salaryMin)}`;
      } else if (jobData.salaryMax) {
        salaryRange = `Até ${formatCurrency(jobData.salaryMax)}`;
      }
    }

    const baseUrl = getBaseUrl();

    // Send email to each recipient individually
    for (const recipient of recipients) {
      const htmlContent = generateApprovalRequestEmail({
        ...jobData,
        salaryRange,
        approverName: recipient.name || recipient.email,
        baseUrl,
      });

      const subject = `Aprovação Pendente: ${jobData.jobCode} - ${jobData.jobTitle}`;

      // In development, log the email instead of sending
      if (this.isDevelopment && process.env.FORCE_EMAIL_SEND !== 'true') {
        console.log('\n' + '='.repeat(80));
        console.log('📧 EMAIL DE APROVAÇÃO PENDENTE (DEV MODE)');
        console.log('='.repeat(80));
        console.log(`Para: ${recipient.name || 'N/A'} <${recipient.email}>`);
        console.log(`Assunto: ${subject}`);
        console.log('-'.repeat(80));
        console.log('Detalhes:');
        console.log(`  Vaga: ${jobData.jobCode} - ${jobData.jobTitle}`);
        console.log(`  Empresa: ${jobData.companyName}`);
        console.log(`  Etapa: ${jobData.stepOrder} de ${jobData.totalSteps} - ${jobData.stepName}`);
        console.log(`  Criado por: ${jobData.createdBy}`);
        console.log('='.repeat(80) + '\n');
        continue;
      }

      // Send the email
      await this.sendEmail({
        to: [recipient],
        subject,
        html: htmlContent,
        organizationId,
      });
    }
  }

  /**
   * Send email using SMTP
   */
  private async sendViaSMTP(
    host: string,
    port: number,
    user: string,
    password: string,
    secure: boolean,
    from: { email: string; name: string },
    to: EmailRecipient[],
    subject: string,
    html: string
  ): Promise<EmailSendResult> {
    try {
      const nodemailer = require('nodemailer');
      
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: {
          user,
          pass: password,
        },
      });

      const info = await transporter.sendMail({
        from: `"${from.name}" <${from.email}>`,
        to: to.map(r => r.email).join(', '),
        subject,
        html,
      });

      return { success: true, messageId: info.messageId };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown SMTP error';
      console.error('SMTP send error:', error);
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Send email using Office 365 Graph API
   */
  private async sendViaOffice365(
    tenantId: string,
    clientId: string,
    clientSecret: string,
    from: string,
    to: EmailRecipient[],
    subject: string,
    html: string
  ): Promise<EmailSendResult> {
    try {
      const tokenUrl = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;
      const tokenResponse = await fetch(tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          scope: 'https://graph.microsoft.com/.default',
          grant_type: 'client_credentials',
        }),
      });

      if (!tokenResponse.ok) {
        const errorText = await tokenResponse.text();
        return { success: false, error: `OAuth error: ${errorText}` };
      }

      const tokenData = await tokenResponse.json();
      const accessToken = tokenData.access_token;

      const sendUrl = `https://graph.microsoft.com/v1.0/users/${from}/sendMail`;
      const mailResponse = await fetch(sendUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: {
            subject,
            body: { contentType: 'HTML', content: html },
            toRecipients: to.map(r => ({
              emailAddress: { address: r.email, name: r.name },
            })),
          },
        }),
      });

      if (mailResponse.ok || mailResponse.status === 202) {
        return { success: true, messageId: `office365-${Date.now()}` };
      }

      const errorText = await mailResponse.text();
      return { success: false, error: `Graph API error: ${errorText}` };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown Office 365 error';
      console.error('Office 365 send error:', error);
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Test connection for the configured email provider
   */
  async testConnection(organizationId: string): Promise<EmailSendResult> {
    const settings = await this.getSettings(organizationId);
    
    if (!settings) {
      return { success: false, error: 'Configurações de email não encontradas' };
    }

    try {
      switch (settings.provider) {
        case 'smtp':
          if (!settings.smtpHost || !settings.smtpUser || !settings.smtpPasswordCipher) {
            return { success: false, error: 'Configurações SMTP incompletas' };
          }
          let testSmtpPassword: string;
          try {
            testSmtpPassword = decrypt(settings.smtpPasswordCipher);
          } catch (decryptError) {
            console.error('Failed to decrypt SMTP password in testConnection:', decryptError);
            return { success: false, error: 'Credenciais de email precisam ser reconfiguradas. Acesse Configurações > Email.' };
          }
          const nodemailer = require('nodemailer');
          const transporter = nodemailer.createTransport({
            host: settings.smtpHost,
            port: settings.smtpPort || 587,
            secure: settings.smtpSecure || false,
            auth: { user: settings.smtpUser, pass: testSmtpPassword },
          });
          await transporter.verify();
          return { success: true, messageId: 'smtp-connection-verified' };

        case 'office365':
          if (!settings.office365TenantId || !settings.office365ClientId || !settings.office365ClientSecretCipher) {
            return { success: false, error: 'Configurações Office 365 incompletas' };
          }
          let clientSecret: string;
          try {
            clientSecret = decrypt(settings.office365ClientSecretCipher);
          } catch (decryptError) {
            console.error('Failed to decrypt Office 365 client secret in testConnection:', decryptError);
            return { success: false, error: 'Credenciais de email precisam ser reconfiguradas. Acesse Configurações > Email.' };
          }
          const tokenUrl = `https://login.microsoftonline.com/${settings.office365TenantId}/oauth2/v2.0/token`;
          const tokenResponse = await fetch(tokenUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              client_id: settings.office365ClientId,
              client_secret: clientSecret,
              scope: 'https://graph.microsoft.com/.default',
              grant_type: 'client_credentials',
            }),
          });
          if (!tokenResponse.ok) {
            const errorText = await tokenResponse.text();
            return { success: false, error: `Erro OAuth: ${errorText}` };
          }
          return { success: true, messageId: 'office365-connection-verified' };

        case 'sendgrid':
          if (!settings.apiKeyCipher) {
            return { success: false, error: 'Chave API SendGrid não configurada' };
          }
          return { success: true, messageId: 'sendgrid-config-verified' };

        case 'azure':
          if (!settings.apiKeyCipher) {
            return { success: false, error: 'Connection string Azure não configurada' };
          }
          return { success: true, messageId: 'azure-config-verified' };

        default:
          return { success: false, error: `Provedor desconhecido: ${settings.provider}` };
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido';
      return { success: false, error: errorMessage };
    }
  }

  /**
   * Send a test email to verify the configuration works end-to-end
   */
  async sendTestEmail(organizationId: string, recipientEmail: string): Promise<EmailSendResult> {
    const testHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #0ea5e9, #0284c7); padding: 30px; border-radius: 12px 12px 0 0;">
          <h1 style="color: white; margin: 0; font-size: 24px;">Teste de Email - VagasPro</h1>
        </div>
        <div style="background: #f8fafc; padding: 30px; border-radius: 0 0 12px 12px;">
          <p style="color: #334155; font-size: 16px; line-height: 1.6;">
            Este é um email de teste para verificar se a configuração de email está funcionando corretamente.
          </p>
          <p style="color: #64748b; font-size: 14px;">
            Se você recebeu este email, a integração está funcionando!
          </p>
          <div style="margin-top: 20px; padding: 15px; background: #ecfdf5; border-radius: 8px; border-left: 4px solid #10b981;">
            <p style="color: #065f46; margin: 0; font-weight: 500;">
              ✓ Configuração verificada com sucesso
            </p>
          </div>
          <p style="color: #94a3b8; font-size: 12px; margin-top: 30px;">
            Enviado em: ${new Date().toLocaleString('pt-BR')}
          </p>
        </div>
      </div>
    `;

    return await this.sendEmail({
      to: [{ email: recipientEmail }],
      subject: 'Teste de Email - VagasPro',
      html: testHtml,
      organizationId,
    });
  }

  /**
   * Send password reset email
   */
  async sendPasswordResetEmail(
    organizationId: string | null,
    recipientEmail: string,
    recipientName: string,
    resetToken: string
  ): Promise<EmailSendResult> {
    const baseUrl = getBaseUrl();

    const resetLink = `${baseUrl}/reset-password?token=${resetToken}`;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
        <div style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
          <div style="background: linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%); border-radius: 16px 16px 0 0; padding: 30px; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 24px;">VagasPro</h1>
            <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0;">Redefinir Senha</p>
          </div>
          
          <div style="background: white; padding: 40px 30px; border-radius: 0 0 16px 16px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
            <h2 style="color: #1e293b; margin: 0 0 20px;">Olá, ${recipientName}!</h2>
            
            <p style="color: #475569; line-height: 1.6; margin-bottom: 25px;">
              Recebemos uma solicitação para redefinir a senha da sua conta no VagasPro.
            </p>
            
            <p style="color: #475569; line-height: 1.6; margin-bottom: 25px;">
              Clique no botão abaixo para criar uma nova senha:
            </p>
            
            <div style="text-align: center; margin: 30px 0;">
              <!--[if mso]>
              <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${resetLink}" style="height:50px;v-text-anchor:middle;width:200px;" arcsize="16%" strokecolor="#0284c7" fillcolor="#0ea5e9">
                <w:anchorlock/>
                <center style="color:#ffffff;font-family:sans-serif;font-size:16px;font-weight:bold;">Redefinir Senha</center>
              </v:roundrect>
              <![endif]-->
              <!--[if !mso]><!-->
              <table border="0" cellpadding="0" cellspacing="0" role="presentation" style="margin: 0 auto;">
                <tr>
                  <td style="background-color: #0ea5e9; border-radius: 8px; padding: 0;">
                    <a href="${resetLink}" 
                       target="_blank"
                       style="background-color: #0ea5e9; 
                              color: #ffffff; 
                              display: inline-block; 
                              font-family: 'Segoe UI', Tahoma, sans-serif; 
                              font-size: 16px; 
                              font-weight: 600; 
                              padding: 14px 40px; 
                              text-decoration: none; 
                              border-radius: 8px;
                              mso-padding-alt: 0;
                              text-align: center;">
                      Redefinir Senha
                    </a>
                  </td>
                </tr>
              </table>
              <!--<![endif]-->
            </div>
            
            <p style="color: #94a3b8; font-size: 13px; line-height: 1.5; margin-top: 30px;">
              Este link expira em <strong>1 hora</strong>. Se você não solicitou a redefinição de senha, ignore este email.
            </p>
            
            <p style="color: #94a3b8; font-size: 12px; margin-top: 20px;">
              Se o botão não funcionar, copie e cole este link no seu navegador:<br>
              <a href="${resetLink}" style="color: #0ea5e9; word-break: break-all;">${resetLink}</a>
            </p>
          </div>
          
          <p style="color: #94a3b8; font-size: 11px; text-align: center; margin-top: 20px;">
            VagasPro - Sistema de Gestão de Vagas
          </p>
        </div>
      </body>
      </html>
    `;

    // If user has no organization, try to send without org-specific settings
    if (!organizationId) {
      console.log('📧 No organization for user, cannot send password reset email');
      return { success: false, error: 'Sem organização configurada para envio de email' };
    }

    return await this.sendEmail({
      to: [{ email: recipientEmail, name: recipientName }],
      subject: 'Redefinir Senha - VagasPro',
      html: htmlContent,
      organizationId,
    });
  }

  /**
   * Send a test approval request email to preview how approval notifications look
   */
  async sendTestApprovalEmail(organizationId: string, recipientEmail: string, approverName: string): Promise<EmailSendResult> {
    const baseUrl = getBaseUrl();

    const mockJobData = {
      jobCode: 'TEST-001',
      jobTitle: 'Analista de Sistemas (TESTE)',
      companyName: 'Empresa Exemplo Ltda',
      department: 'Tecnologia da Informação',
      location: 'São Paulo - SP',
      contractType: 'CLT',
      vacancyQuantity: 2,
      salaryRange: 'R$ 5.000,00 - R$ 8.000,00',
      specifications: 'Esta é uma vaga de TESTE para visualização do modelo de email de aprovação. Requisitos: Experiência em desenvolvimento de sistemas, conhecimento em banco de dados, trabalho em equipe.',
      createdBy: 'Maria Silva (Recrutadora)',
      createdAt: new Date(),
      stepOrder: 1,
      totalSteps: 2,
      stepName: 'Primeira Alçada - Gerente',
      approverName: approverName,
      baseUrl: baseUrl,
    };

    const htmlContent = generateApprovalRequestEmail(mockJobData);

    return await this.sendEmail({
      to: [{ email: recipientEmail, name: approverName }],
      subject: `[TESTE] Aprovação Pendente: ${mockJobData.jobCode} - ${mockJobData.jobTitle}`,
      html: htmlContent,
      organizationId,
    });
  }
}

export const emailService = new EmailService();
