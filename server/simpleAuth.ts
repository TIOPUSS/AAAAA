import * as bcrypt from "bcrypt";
import session from "express-session";
import createMemoryStore from "memorystore";
import connectPg from "connect-pg-simple";
import type { Express, RequestHandler } from "express";
import { z } from "zod";
import { storage } from "./storage";

const SALT_ROUNDS = 10;

// Session configuration for simple auth - production ready
export function getSessionForSimpleAuth() {
  const isProduction = process.env.NODE_ENV === 'production';
  const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week (same as replitAuth)
  
  // Use PostgreSQL session store for persistence and scalability
  // Uses same 'sessions' table as replitAuth for consistency
  let store;
  
  if (process.env.DATABASE_URL) {
    const PgStore = connectPg(session);
    store = new PgStore({
      conString: process.env.DATABASE_URL,
      tableName: 'sessions', // Use existing sessions table
      createTableIfMissing: true,
      pruneSessionInterval: 60 * 15, // Prune expired sessions every 15 minutes
    });
    
    console.log('Using PostgreSQL session store (table: sessions)');
  } else {
    const MemoryStore = createMemoryStore(session);
    store = new MemoryStore({
      checkPeriod: 86400000, // prune expired entries every 24h
    });
    console.log('Using MemoryStore (no DATABASE_URL)');
  }
  
  // Session secret validation
  const sessionSecret = process.env.SESSION_SECRET;
  if (isProduction && (!sessionSecret || sessionSecret.length < 32)) {
    console.warn('⚠️  WARNING: SESSION_SECRET should be at least 32 characters in production!');
  }
  
  return session({
    store,
    name: 'vagaspro.sid', // Custom cookie name
    secret: sessionSecret || 'default-dev-secret-change-in-production',
    resave: false,
    saveUninitialized: false,
    proxy: true, // Required when behind a reverse proxy (Replit, load balancers)
    cookie: {
      httpOnly: true, // Prevents client-side JavaScript from accessing cookie
      secure: true, // Only send cookie over HTTPS (Replit always uses HTTPS)
      maxAge: sessionTtl,
      sameSite: 'none' as const, // Required for cross-origin requests (Replit iframe)
    },
  });
}

// Demo user for bypass mode (using Super Admin from database)
// To test with Ricardo Stafim, change back to:
// id: "2e8d4227-c3f6-4daa-af9e-1f6cbd04d8b4", organizationId: "a6b0e84d-df56-45ab-810b-310f100cd760", role: "admin"
const DEMO_USER = {
  id: "0d51d559-d0ea-4767-ac6e-3ca403168c20",
  organizationId: null,
  divisionId: null,
  email: "admin@sistema.com", 
  firstName: "Admin",
  lastName: "Sistema",
  role: "super_admin" as const,
  profileImageUrl: null,
  createdAt: new Date(),
  updatedAt: new Date()
};

// Helper function to check if auth bypass is enabled (lazy evaluation)
export function isAuthBypassEnabled(): boolean {
  return process.env.AUTH_BYPASS === 'true';
}

// Middleware to setup demo user when AUTH_BYPASS is enabled
export const setupDemoUserBypass: RequestHandler = (req, res, next) => {
  if (isAuthBypassEnabled()) {
    // Ensure session exists
    if (!req.session) {
      req.session = {} as any;
    }
    // Set demo user in session
    (req.session as any).user = DEMO_USER;
    // Add bypass header
    res.setHeader('X-Auth-Bypass', 'true');
  }
  next();
};

// Middleware to check if user is authenticated
export const isAuthenticated: RequestHandler = (req, res, next) => {
  // Bypass mode - always authenticated with demo user
  if (isAuthBypassEnabled()) {
    if (!req.session) {
      req.session = {} as any;
    }
    (req.session as any).user = DEMO_USER;
    return next();
  }
  
  // Normal authentication check
  if (req.session?.user) {
    return next();
  }
  return res.status(401).json({ message: "Unauthorized" });
};

// Validation schemas
const loginSchema = z.object({
  email: z.string().email("Email inválido"),
  password: z.string().min(6, "Senha deve ter pelo menos 6 caracteres"),
  rememberMe: z.boolean().optional(),
});

const registerSchema = z.object({
  email: z.string().email("Email inválido"),
  password: z.string().min(6, "Senha deve ter pelo menos 6 caracteres"),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
});

// Helper functions
async function hashPassword(password: string): Promise<string> {
  return await bcrypt.hash(password, SALT_ROUNDS);
}

async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return await bcrypt.compare(password, hash);
}

// Setup simple authentication routes
export function setupSimpleAuth(app: Express) {
  const authBypassEnabled = isAuthBypassEnabled();
  
  // Safety check: refuse to start if bypass is enabled in production
  if (authBypassEnabled && process.env.NODE_ENV === 'production') {
    throw new Error('SECURITY ERROR: AUTH_BYPASS cannot be enabled in production! Remove AUTH_BYPASS environment variable.');
  }
  
  // Log warning if bypass mode is enabled
  if (authBypassEnabled) {
    console.warn('⚠️  WARNING: AUTH_BYPASS is enabled! Authentication is disabled. DO NOT use in production!');
  }

  // Use session middleware
  app.use(getSessionForSimpleAuth());
  
  // Setup demo user bypass middleware (must be before routes)
  app.use(setupDemoUserBypass);

  // Override old Replit Auth routes to prevent conflicts
  app.get('/api/login', (req, res) => {
    res.redirect('/');
  });
  
  app.get('/api/logout', (req, res) => {
    res.redirect('/');
  });

  // Register endpoint
  app.post('/api/auth/register', async (req, res) => {
    try {
      // In bypass mode, registration is disabled
      if (isAuthBypassEnabled()) {
        return res.status(200).json({ 
          message: "AUTH_BYPASS está ativo - registro desabilitado. Acesso direto permitido." 
        });
      }

      const validationResult = registerSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Dados inválidos", 
          errors: validationResult.error.format() 
        });
      }

      const { email, password, firstName, lastName } = validationResult.data;

      // Check if user already exists
      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        return res.status(409).json({ message: "Email já está em uso" });
      }

      // Hash password and create user
      const passwordHash = await hashPassword(password);
      const newUser = await storage.createUser({
        email,
        passwordHash,
        firstName,
        lastName,
      });

      // Remove password hash from response
      const { passwordHash: _, ...userResponse } = newUser;

      // Set session
      (req.session as any).user = {
        id: newUser.id,
        email: newUser.email,
        firstName: newUser.firstName,
        lastName: newUser.lastName,
        role: newUser.role,
      };

      res.status(201).json({
        message: "Usuário criado com sucesso",
        user: userResponse,
      });
    } catch (error) {
      console.error("Registration error:", error);
      res.status(500).json({ message: "Erro interno do servidor" });
    }
  });

  // Login endpoint
  app.post('/api/auth/login', async (req, res) => {
    try {
      // In bypass mode, login is not needed
      if (isAuthBypassEnabled()) {
        return res.status(200).json({ 
          message: "AUTH_BYPASS está ativo - login não necessário. Acesso direto permitido.",
          user: DEMO_USER
        });
      }

      const validationResult = loginSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Dados inválidos", 
          errors: validationResult.error.format() 
        });
      }

      const { email, password, rememberMe } = validationResult.data;

      // Find user by email
      const user = await storage.getUserByEmail(email);
      if (!user || !user.passwordHash) {
        return res.status(401).json({ message: "Email ou senha inválidos" });
      }

      // Verify password
      const isPasswordValid = await verifyPassword(password, user.passwordHash);
      if (!isPasswordValid) {
        return res.status(401).json({ message: "Email ou senha inválidos" });
      }

      // Set session duration based on rememberMe
      // If rememberMe is true, extend session to 30 days, otherwise 24 hours
      if (rememberMe) {
        req.session.cookie.maxAge = 30 * 24 * 60 * 60 * 1000; // 30 days
      } else {
        req.session.cookie.maxAge = 24 * 60 * 60 * 1000; // 24 hours
      }

      // Set session
      (req.session as any).user = {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        organizationId: user.organizationId,
        divisionId: user.divisionId,
      };

      console.log("Session after setting user:", req.session);
      console.log("Session ID:", req.sessionID);
      console.log("Remember me:", rememberMe, "Cookie maxAge:", req.session.cookie.maxAge);

      // Save session explicitly
      req.session.save((err) => {
        if (err) {
          console.error("Session save error:", err);
          return res.status(500).json({ message: "Erro ao salvar sessão" });
        }

        console.log("Session saved successfully, ID:", req.sessionID);

        // Remove password hash from response
        const { passwordHash: _, ...userResponse } = user;

        res.json({
          message: "Login realizado com sucesso",
          user: userResponse,
        });
      });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ message: "Erro interno do servidor" });
    }
  });

  // Logout endpoint
  app.post('/api/auth/logout', (req, res) => {
    // In bypass mode, logout is a no-op
    if (isAuthBypassEnabled()) {
      return res.status(200).json({ 
        message: "AUTH_BYPASS está ativo - logout não necessário. Acesso sempre permitido." 
      });
    }

    req.session?.destroy((err) => {
      if (err) {
        console.error("Logout error:", err);
        return res.status(500).json({ message: "Erro ao fazer logout" });
      }
      res.clearCookie('vagaspro.sid', {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
      });
      res.json({ message: "Logout realizado com sucesso" });
    });
  });

  // Update own profile endpoint
  app.put('/api/auth/profile', isAuthenticated, async (req, res) => {
    try {
      const sessionUser = (req.session as any).user;
      if (!sessionUser) {
        return res.status(401).json({ message: "Não autenticado" });
      }

      const updateProfileSchema = z.object({
        firstName: z.string().min(1, "Nome é obrigatório").optional(),
        lastName: z.string().optional(),
        email: z.string().email("Email inválido").optional(),
        currentPassword: z.string().optional(),
        newPassword: z.string().min(6, "Senha deve ter pelo menos 6 caracteres").optional(),
      });

      const validationResult = updateProfileSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Dados inválidos", 
          errors: validationResult.error.format() 
        });
      }

      const { firstName, lastName, email, currentPassword, newPassword } = validationResult.data;

      // Get current user from database
      const user = await storage.getUser(sessionUser.id);
      if (!user) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }

      // If changing email, check if new email is available
      if (email && email !== user.email) {
        const existingUser = await storage.getUserByEmail(email);
        if (existingUser && existingUser.id !== user.id) {
          return res.status(400).json({ message: "Este email já está em uso" });
        }
      }

      // If changing password, verify current password
      let newPasswordHash;
      if (newPassword) {
        if (!currentPassword) {
          return res.status(400).json({ message: "Senha atual é obrigatória para alterar a senha" });
        }
        
        const isPasswordValid = await verifyPassword(currentPassword, user.passwordHash || '');
        if (!isPasswordValid) {
          return res.status(400).json({ message: "Senha atual incorreta" });
        }
        
        newPasswordHash = await hashPassword(newPassword);
      }

      // Update user
      const updateData: any = {};
      if (firstName !== undefined) updateData.firstName = firstName;
      if (lastName !== undefined) updateData.lastName = lastName;
      if (email !== undefined) updateData.email = email;
      if (newPasswordHash) updateData.passwordHash = newPasswordHash;

      const updatedUser = await storage.updateUser(sessionUser.id, updateData);

      // Update session with new data
      (req.session as any).user = {
        ...sessionUser,
        firstName: updatedUser.firstName,
        lastName: updatedUser.lastName,
        email: updatedUser.email,
      };

      // Remove password hash from response
      const { passwordHash: _, ...userResponse } = updatedUser;

      res.json({
        message: "Perfil atualizado com sucesso",
        user: userResponse,
      });
    } catch (error) {
      console.error("Update profile error:", error);
      res.status(500).json({ message: "Erro ao atualizar perfil" });
    }
  });

  // Reset password request endpoint
  app.post('/api/auth/reset-password', async (req, res) => {
    try {
      const resetPasswordSchema = z.object({
        email: z.string().email("Email inválido"),
      });

      const validationResult = resetPasswordSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Email inválido", 
          errors: validationResult.error.format() 
        });
      }

      const { email } = validationResult.data;

      // Check if user exists
      const user = await storage.getUserByEmail(email);
      
      // For security, always return success even if user doesn't exist
      // This prevents email enumeration attacks
      if (!user) {
        console.log(`Reset password requested for non-existent email: ${email}`);
        return res.json({ 
          message: "Se o email existir no sistema, você receberá instruções para redefinir sua senha." 
        });
      }

      console.log(`Password reset requested for user: ${user.email}`);
      
      // Generate secure reset token
      const crypto = await import('crypto');
      const resetToken = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
      
      // Save token to user
      await storage.updateUserResetToken(user.id, resetToken, expiresAt);
      
      // Send reset email
      const { emailService } = await import('./emailService');
      const userName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Usuário';
      
      const result = await emailService.sendPasswordResetEmail(
        user.organizationId,
        user.email!,
        userName,
        resetToken
      );
      
      if (!result.success) {
        console.error(`Failed to send password reset email: ${result.error}`);
        // Don't reveal email sending failed for security
      } else {
        console.log(`Password reset email sent to: ${user.email}`);
      }
      
      res.json({ 
        message: "Se o email existir no sistema, você receberá instruções para redefinir sua senha." 
      });
    } catch (error) {
      console.error("Reset password error:", error);
      res.status(500).json({ message: "Erro interno do servidor" });
    }
  });

  // Complete password reset endpoint
  app.post('/api/auth/complete-reset', async (req, res) => {
    try {
      const completeResetSchema = z.object({
        token: z.string().min(1, "Token obrigatório"),
        newPassword: z.string().min(6, "Senha deve ter pelo menos 6 caracteres"),
      });

      const validationResult = completeResetSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Dados inválidos", 
          errors: validationResult.error.format() 
        });
      }

      const { token, newPassword } = validationResult.data;

      // Find user by reset token
      const user = await storage.getUserByResetToken(token);
      
      if (!user) {
        return res.status(400).json({ 
          message: "Token inválido ou expirado. Solicite uma nova redefinição de senha." 
        });
      }

      // Hash new password
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      
      // Update password and clear reset token
      await storage.updateUserPassword(user.id, hashedPassword);
      await storage.clearUserResetToken(user.id);
      
      console.log(`Password reset completed for user: ${user.email}`);
      
      res.json({ 
        message: "Senha redefinida com sucesso. Você já pode fazer login." 
      });
    } catch (error) {
      console.error("Complete reset error:", error);
      res.status(500).json({ message: "Erro interno do servidor" });
    }
  });

  // Get current user endpoint
  app.get('/api/auth/user', isAuthenticated, async (req, res) => {
    try {
      // In bypass mode, return demo user directly
      if (isAuthBypassEnabled()) {
        return res.json(DEMO_USER);
      }

      const sessionUser = (req.session as any).user;
      const user = await storage.getUser(sessionUser.id);
      
      if (!user) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }

      // Remove password hash from response
      const { passwordHash: _, ...userResponse } = user;
      
      // Check if super admin is impersonating an organization
      const impersonatedOrgId = (req.session as any).impersonatedOrganizationId;
      console.log('[DEBUG] Get user - impersonatedOrgId:', impersonatedOrgId, 'user.role:', user.role);
      
      if (impersonatedOrgId && user.role === 'super_admin') {
        console.log('[DEBUG] Returning user with impersonatedOrganizationId');
        res.json({
          ...userResponse,
          impersonatedOrganizationId: impersonatedOrgId,
          originalOrganizationId: user.organizationId,
        });
      } else {
        res.json(userResponse);
      }
    } catch (error) {
      console.error("Get user error:", error);
      res.status(500).json({ message: "Erro interno do servidor" });
    }
  });

  // Super admin: Enter an organization (impersonate)
  app.post('/api/auth/impersonate-organization', isAuthenticated, async (req, res) => {
    try {
      const sessionUser = (req.session as any).user;
      const user = await storage.getUser(sessionUser.id);
      
      if (!user || user.role !== 'super_admin') {
        return res.status(403).json({ message: "Apenas super admin pode acessar organizações" });
      }

      const { organizationId } = req.body;
      
      if (!organizationId) {
        return res.status(400).json({ message: "ID da organização é obrigatório" });
      }

      // Verify organization exists
      const org = await storage.getOrganization(organizationId);
      if (!org) {
        return res.status(404).json({ message: "Organização não encontrada" });
      }

      // Store impersonated organization in session
      (req.session as any).impersonatedOrganizationId = organizationId;
      (req.session as any).user.organizationId = organizationId;
      
      req.session.save((err) => {
        if (err) {
          console.error("Session save error:", err);
          return res.status(500).json({ message: "Erro ao salvar sessão" });
        }
        res.json({ 
          message: "Entrou na organização com sucesso",
          organization: org 
        });
      });
    } catch (error) {
      console.error("Impersonate organization error:", error);
      res.status(500).json({ message: "Erro interno do servidor" });
    }
  });

  // Super admin: Exit organization (stop impersonating)
  app.post('/api/auth/exit-organization', isAuthenticated, async (req, res) => {
    try {
      const sessionUser = (req.session as any).user;
      const user = await storage.getUser(sessionUser.id);
      
      if (!user || user.role !== 'super_admin') {
        return res.status(403).json({ message: "Apenas super admin pode usar esta função" });
      }

      // Remove impersonated organization from session
      delete (req.session as any).impersonatedOrganizationId;
      (req.session as any).user.organizationId = null;
      
      req.session.save((err) => {
        if (err) {
          console.error("Session save error:", err);
          return res.status(500).json({ message: "Erro ao salvar sessão" });
        }
        res.json({ message: "Saiu da organização com sucesso" });
      });
    } catch (error) {
      console.error("Exit organization error:", error);
      res.status(500).json({ message: "Erro interno do servidor" });
    }
  });
}

// Extend session type to include user
declare module 'express-session' {
  interface SessionData {
    user?: {
      id: string;
      email: string;
      firstName?: string;
      lastName?: string;
      role?: string;
    };
  }
}