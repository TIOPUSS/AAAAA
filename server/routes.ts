import type { Express } from "express";
import { createServer, type Server } from "http";
import path from "path";
import { storage } from "./storage";
import { getBaseUrl } from "./baseUrl";
import { generateStatusChangeEmail, generateApprovalRequestEmail } from './emailTemplates';
import { setupSimpleAuth, isAuthenticated } from "./simpleAuth";
import { setupMicrosoftAuth } from "./microsoftAuth";
import { getWorkPositions } from "./hcm-connection";
import { emailService } from "./emailService";
import { generateTestEmail } from "./emailTemplates";
import { encrypt, decrypt, maskApiKey, isEncrypted, decryptSeniorCredentials } from "./services/secretVault";
import { generateAIAnalysis } from "./services/aiReportService";
import { runAutomations } from "./automationEngine";
import { createSeniorIntegrationService } from "./services/seniorIntegration";
import { db } from "./db";
import { eq, and, or, notInArray, gte, lte, sql, inArray, desc, count, ilike, isNotNull } from "drizzle-orm";
import { apiKeyAuth } from "./apiKeyAuth";
import { 
  insertOrganizationSchema,
  insertOrganizationWithAdminSchema,
  insertCompanySchema, 
  insertCostCenterSchema,
  insertClientSchema,
  insertClientEmployeeSchema,
  insertClientDashboardPermissionSchema,
  insertClientProfessionLimitSchema,
  insertJobSchema,
  insertCandidateSchema,
  insertApplicationSchema,
  insertUserCompanyRoleSchema,
  insertSelectionStageSchema,
  insertInterviewSchema,
  insertInterviewCriteriaSchema,
  insertApplicationStageProgressSchema,
  insertUserMenuPermissionSchema,
  insertRoleJobStatusPermissionSchema,
  insertInvoiceSchema,
  insertPaymentHistorySchema,
  insertPlanSchema,
  insertApprovalWorkflowSchema,
  insertApprovalWorkflowStepSchema,
  insertJobApprovalHistorySchema,
  insertBlacklistCandidateSchema,
  divisions,
  costCenters,
  organizations,
  companies,
  clients,
  jobs,
  users,
  jobStatusHistory,
  jobStatuses as jobStatusesTable,
  apiKeys,
  applications,
  candidates,
  professions,
  jobIntegrationValues
} from "@shared/schema";
import { z } from "zod";
import multer from "multer";
import fs from "fs";

// Validation schemas for role job status permissions
const updateRoleJobStatusPermissionSchema = z.object({
  role: z.string().optional(),
  jobStatusId: z.string().optional(),
  canView: z.boolean().optional(),
  canEdit: z.boolean().optional(),
});

const bulkRoleJobStatusPermissionsSchema = z.object({
  permissions: z.array(z.object({
    jobStatusId: z.string(),
    canView: z.boolean(),
    canEdit: z.boolean(),
  })),
});

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(process.cwd(), 'uploads', 'contracts');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file uploads
const contractStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'contract-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const uploadContract = multer({
  storage: contractStorage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /pdf|doc|docx|jpg|jpeg|png/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (extname && mimetype) {
      return cb(null, true);
    } else {
      cb(new Error('Apenas arquivos PDF, DOC, DOCX, JPG e PNG são permitidos'));
    }
  }
});

// Create job attachments directory if it doesn't exist
const jobAttachmentsDir = path.join(process.cwd(), 'uploads', 'job-attachments');
if (!fs.existsSync(jobAttachmentsDir)) {
  fs.mkdirSync(jobAttachmentsDir, { recursive: true });
}

// Configure multer for job attachments (authorization emails, AC, etc.)
const jobAttachmentStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, jobAttachmentsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'job-attachment-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const uploadJobAttachment = multer({
  storage: jobAttachmentStorage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /pdf|jpg|jpeg|png|gif/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = file.mimetype.startsWith('image/') || file.mimetype === 'application/pdf';
    
    if (extname && mimetype) {
      return cb(null, true);
    } else {
      cb(new Error('Apenas arquivos PDF e imagens (JPG, PNG, GIF) são permitidos'));
    }
  }
});

const uploadSpreadsheet = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = /xlsx|xls|csv/;
    if (allowed.test(path.extname(file.originalname).toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error('Apenas arquivos Excel (.xlsx, .xls) ou CSV são permitidos'));
    }
  }
});

// =============================================================================
// MULTI-TENANCY: COMPLETE DATA ISOLATION PER ORGANIZATION
// =============================================================================
// Helper function to get organizationId from logged-in user
// When super admin is impersonating an organization, use impersonatedOrganizationId
// This is the SINGLE SOURCE OF TRUTH for organization filtering
const getOrganizationId = (req: any): string | null => {
  const session = req.session;
  const user = session?.user || req.user;
  
  // If super admin is impersonating an organization, use that organization's ID
  if (session?.impersonatedOrganizationId) {
    return session.impersonatedOrganizationId;
  }
  
  // Use ?? instead of || to preserve explicit null values (Super Admin)
  // Super Admin has organizationId = null, organizations have a UUID string
  return user?.organizationId ?? null;
};

// Middleware to inject organizationId into request for multi-tenancy
// This ensures ALL routes have access to the correct organizationId
const injectOrganizationId = (req: any, res: any, next: any) => {
  req.organizationId = getOrganizationId(req);
  next();
};

const checkDPJobStatusAccess = async (userRole: string, jobStatus: string | null | undefined, organizationId: string | null): Promise<string | null> => {
  if (userRole !== 'departamento_pessoal') return null;
  if (!organizationId) return null;
  
  try {
    const org = await storage.getOrganization(organizationId);
    if (!org) return null;
    
    const raw = (org as any).dpKanbanAllowedStatuses;
    if (!raw) return null;
    
    const dpAllowedStatuses: string[] = JSON.parse(raw);
    if (!Array.isArray(dpAllowedStatuses) || dpAllowedStatuses.length === 0) return null;
    
    if (!jobStatus || !dpAllowedStatuses.includes(jobStatus)) {
      return "Departamento Pessoal não tem permissão para editar candidatos neste status de vaga";
    }
    return null;
  } catch (e) {
    console.error("Error parsing dpKanbanAllowedStatuses:", e);
    return null;
  }
};

// Authorization middleware (company-based)
const requirePermission = (permission: string) => {
  return async (req: any, res: any, next: any) => {
    try {
      const userId = req.session?.user?.id;
      const companyId = req.body.companyId || req.params.companyId;
      
      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }
      
      if (!companyId) {
        return res.status(400).json({ message: "Company ID required" });
      }
      
      const hasPermission = await storage.checkUserPermission(userId, companyId, permission);
      if (!hasPermission) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }
      
      next();
    } catch (error) {
      console.error("Authorization error:", error);
      res.status(500).json({ message: "Authorization check failed" });
    }
  };
};

// Role-based permission middleware (for granular CRUD permissions)
// Uses storage to get fresh permissions from database, not just session
const requireRolePermission = (permission: string) => {
  return async (req: any, res: any, next: any) => {
    try {
      const userId = req.session?.user?.id;
      
      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }
      
      // Get fresh user data from database (in case role was updated)
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(401).json({ message: "User not found" });
      }
      
      const userRole = user.role || 'viewer';
      
      // Super admins and admins have all permissions
      if (userRole === 'super_admin' || userRole === 'admin') {
        return next();
      }
      
      let permissions: string[] = [];
      
      if (userRole.startsWith('custom_')) {
        // Custom role - get from custom_role_permissions
        const customRoleId = userRole.replace('custom_', '');
        const customPermissions = await storage.getCustomRolePermissions(customRoleId);
        permissions = customPermissions
          .filter((p: any) => p.isGranted)
          .map((p: any) => p.permission);
      } else {
        // Standard role - get from role_permissions
        const rolePermissions = await storage.getRolePermissions(userRole);
        permissions = rolePermissions
          .filter((p: any) => p.isGranted)
          .map((p: any) => p.permission);
      }
      
      if (!permissions.includes(permission)) {
        console.log(`[PERMISSION DENIED] User ${userId} (role: ${userRole}) lacks permission: ${permission}`);
        return res.status(403).json({ 
          message: "Permissão insuficiente", 
          required: permission 
        });
      }
      
      console.log(`[PERMISSION GRANTED] User ${userId} (role: ${userRole}) has permission: ${permission}`);
      next();
    } catch (error) {
      console.error("Role authorization error:", error);
      res.status(500).json({ message: "Authorization check failed" });
    }
  };
};

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {
  // Auth middleware - setup Simple Auth for authentication
  setupSimpleAuth(app);
  
  // Microsoft OAuth integration for login
  setupMicrosoftAuth(app);

  app.get('/auditoria-recrutamento.html', (req, res) => {
    const dir = typeof import.meta?.dirname === 'string' ? import.meta.dirname : __dirname;
    const filePath = path.resolve(dir, '../public/auditoria-recrutamento.html');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(filePath);
  });

  app.get('/logo-govagas.png', (req, res) => {
    const dir = typeof import.meta?.dirname === 'string' ? import.meta.dirname : __dirname;
    const filePath = path.resolve(dir, '../public/logo-govagas.png');
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.sendFile(filePath);
  });

  // CRITICAL: Prevent browser caching of ALL API responses
  // This prevents stale data issues, white screens, and user state bugs
  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Surrogate-Control', 'no-store');
    next();
  });

  // MULTI-TENANCY: Inject organizationId into ALL API requests
  // This ensures complete data isolation per organization
  app.use('/api', injectOrganizationId);

  // Auth endpoints (handled by setupSimpleAuth)

  // HCM Integration - Work Positions
  app.get('/api/hcm/work-positions', isAuthenticated, async (req, res) => {
    try {
      const workPositions = await getWorkPositions();
      res.json(workPositions);
    } catch (error) {
      console.error("Error fetching work positions from HCM:", error);
      res.status(500).json({ message: "Failed to fetch work positions from HCM" });
    }
  });

  // Dashboard metrics - MULTI-TENANCY: Filter by organizationId
  app.get('/api/dashboard/metrics', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.organizationId;
      const dateFrom = req.query.dateFrom as string | undefined;
      const dateTo = req.query.dateTo as string | undefined;
      const companyIds = Array.isArray(req.query.companyId) ? req.query.companyId as string[] : (req.query.companyId ? [req.query.companyId as string] : []);
      const divisions = Array.isArray(req.query.division) ? req.query.division as string[] : (req.query.division ? [req.query.division as string] : []);
      const recruiterIds = Array.isArray(req.query.recruiterId) ? req.query.recruiterId as string[] : (req.query.recruiterId ? [req.query.recruiterId as string] : []);
      const jobTypes = Array.isArray(req.query.jobType) ? req.query.jobType as string[] : (req.query.jobType ? [req.query.jobType as string] : []);
      const openingReasons = Array.isArray(req.query.openingReason) ? req.query.openingReason as string[] : (req.query.openingReason ? [req.query.openingReason as string] : []);
      const statuses = Array.isArray(req.query.status) ? req.query.status as string[] : (req.query.status ? [req.query.status as string] : []);
      const dashClientIds = Array.isArray(req.query.clientId) ? req.query.clientId as string[] : (req.query.clientId ? [req.query.clientId as string] : []);
      const metrics = await storage.getDashboardMetrics(organizationId, dateFrom, dateTo, companyIds, divisions, recruiterIds, jobTypes, openingReasons, statuses, dashClientIds);
      res.json(metrics);
    } catch (error) {
      console.error("Error fetching dashboard metrics:", error);
      res.status(500).json({ message: "Failed to fetch metrics" });
    }
  });

  // DASHBOARD ROUTES - ALL with organizationId for MULTI-TENANCY
  app.get('/api/dashboard/jobs-by-status', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.organizationId;
      const dateFrom = req.query.dateFrom as string | undefined;
      const dateTo = req.query.dateTo as string | undefined;
      const companyIds = Array.isArray(req.query.companyId) ? req.query.companyId as string[] : (req.query.companyId ? [req.query.companyId as string] : []);
      const divisions = Array.isArray(req.query.division) ? req.query.division as string[] : (req.query.division ? [req.query.division as string] : []);
      const recruiterIds = Array.isArray(req.query.recruiterId) ? req.query.recruiterId as string[] : (req.query.recruiterId ? [req.query.recruiterId as string] : []);
      const jobTypes = Array.isArray(req.query.jobType) ? req.query.jobType as string[] : (req.query.jobType ? [req.query.jobType as string] : []);
      const openingReasons = Array.isArray(req.query.openingReason) ? req.query.openingReason as string[] : (req.query.openingReason ? [req.query.openingReason as string] : []);
      const statuses = Array.isArray(req.query.status) ? req.query.status as string[] : (req.query.status ? [req.query.status as string] : []);
      const dashClientIds = Array.isArray(req.query.clientId) ? req.query.clientId as string[] : (req.query.clientId ? [req.query.clientId as string] : []);
      const data = await storage.getJobsByStatus(organizationId, dateFrom, dateTo, companyIds, divisions, recruiterIds, jobTypes, openingReasons, statuses, dashClientIds);
      res.json(data);
    } catch (error) {
      console.error("Error fetching jobs by status:", error);
      res.status(500).json({ message: "Failed to fetch jobs by status" });
    }
  });

  app.get('/api/dashboard/applications-by-month', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.organizationId;
      const data = await storage.getApplicationsByMonth(organizationId);
      res.json(data);
    } catch (error) {
      console.error("Error fetching applications by month:", error);
      res.status(500).json({ message: "Failed to fetch applications by month" });
    }
  });

  app.get('/api/dashboard/open-jobs-by-month', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.organizationId;
      const data = await storage.getOpenJobsByMonth(organizationId);
      res.json(data);
    } catch (error) {
      console.error("Error fetching open jobs by month:", error);
      res.status(500).json({ message: "Failed to fetch open jobs by month" });
    }
  });

  app.get('/api/dashboard/jobs-by-creator', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.organizationId;
      const dateFrom = req.query.dateFrom as string | undefined;
      const dateTo = req.query.dateTo as string | undefined;
      const companyIds = Array.isArray(req.query.companyId) ? req.query.companyId as string[] : (req.query.companyId ? [req.query.companyId as string] : []);
      const divisions = Array.isArray(req.query.division) ? req.query.division as string[] : (req.query.division ? [req.query.division as string] : []);
      const recruiterIds = Array.isArray(req.query.recruiterId) ? req.query.recruiterId as string[] : (req.query.recruiterId ? [req.query.recruiterId as string] : []);
      const jobTypes = Array.isArray(req.query.jobType) ? req.query.jobType as string[] : (req.query.jobType ? [req.query.jobType as string] : []);
      const openingReasons = Array.isArray(req.query.openingReason) ? req.query.openingReason as string[] : (req.query.openingReason ? [req.query.openingReason as string] : []);
      const dashClientIds = Array.isArray(req.query.clientId) ? req.query.clientId as string[] : (req.query.clientId ? [req.query.clientId as string] : []);
      const data = await storage.getJobsByCreator(organizationId, dateFrom, dateTo, companyIds, divisions, recruiterIds, jobTypes, openingReasons, dashClientIds);
      res.json(data);
    } catch (error) {
      console.error("Error fetching jobs by creator:", error);
      res.status(500).json({ message: "Failed to fetch jobs by creator" });
    }
  });

  app.get('/api/dashboard/all-jobs-by-creator', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.organizationId;
      const dateFrom = req.query.dateFrom as string | undefined;
      const dateTo = req.query.dateTo as string | undefined;
      const companyIds = Array.isArray(req.query.companyId) ? req.query.companyId as string[] : (req.query.companyId ? [req.query.companyId as string] : []);
      const divisions = Array.isArray(req.query.division) ? req.query.division as string[] : (req.query.division ? [req.query.division as string] : []);
      const recruiterIds = Array.isArray(req.query.recruiterId) ? req.query.recruiterId as string[] : (req.query.recruiterId ? [req.query.recruiterId as string] : []);
      const jobTypes = Array.isArray(req.query.jobType) ? req.query.jobType as string[] : (req.query.jobType ? [req.query.jobType as string] : []);
      const openingReasons = Array.isArray(req.query.openingReason) ? req.query.openingReason as string[] : (req.query.openingReason ? [req.query.openingReason as string] : []);
      const dashClientIds = Array.isArray(req.query.clientId) ? req.query.clientId as string[] : (req.query.clientId ? [req.query.clientId as string] : []);
      const data = await storage.getAllJobsByCreator(organizationId, dateFrom, dateTo, companyIds, divisions, recruiterIds, jobTypes, openingReasons, dashClientIds);
      res.json(data);
    } catch (error) {
      console.error("Error fetching all jobs by creator:", error);
      res.status(500).json({ message: "Failed to fetch all jobs by creator" });
    }
  });

  // Tabela de recrutadores com contagem por status
  app.get('/api/dashboard/recruiters-status-matrix', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.organizationId;
      const dateFrom = req.query.dateFrom as string | undefined;
      const dateTo = req.query.dateTo as string | undefined;
      const companyIds = Array.isArray(req.query.companyId) ? req.query.companyId as string[] : (req.query.companyId ? [req.query.companyId as string] : []);
      const divisions = Array.isArray(req.query.division) ? req.query.division as string[] : (req.query.division ? [req.query.division as string] : []);
      const data = await storage.getRecruitersStatusMatrix(organizationId, dateFrom, dateTo, companyIds, divisions);
      res.json(data);
    } catch (error) {
      console.error("Error fetching recruiters status matrix:", error);
      res.status(500).json({ message: "Failed to fetch recruiters status matrix" });
    }
  });

  app.get('/api/dashboard/evolution', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.organizationId;
      const groupBy = (req.query.groupBy as string) || 'status';
      const period = (req.query.period as string) || 'weekly';
      const weeks = parseInt(req.query.weeks as string) || 8;
      const dateFrom = req.query.dateFrom as string | undefined;
      const dateTo = req.query.dateTo as string | undefined;
      const companyIds = Array.isArray(req.query.companyId) ? req.query.companyId as string[] : (req.query.companyId ? [req.query.companyId as string] : []);
      const divisionFilters = Array.isArray(req.query.division) ? req.query.division as string[] : (req.query.division ? [req.query.division as string] : []);
      const recruiterIds = Array.isArray(req.query.recruiterId) ? req.query.recruiterId as string[] : (req.query.recruiterId ? [req.query.recruiterId as string] : []);

      const endDate = dateTo ? new Date(dateTo) : new Date();
      const periodDays = period === 'monthly' ? 30 : 7;
      let startDate: Date;
      let totalPeriods: number;

      if (dateFrom && dateTo) {
        startDate = new Date(dateFrom);
        const diffMs = endDate.getTime() - startDate.getTime();
        const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
        totalPeriods = Math.max(1, Math.ceil(diffDays / periodDays));
      } else if (dateFrom) {
        startDate = new Date(dateFrom);
        const diffMs = endDate.getTime() - startDate.getTime();
        const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
        totalPeriods = Math.max(1, Math.ceil(diffDays / periodDays));
      } else {
        totalPeriods = weeks;
        startDate = new Date(endDate);
        startDate.setDate(startDate.getDate() - (totalPeriods * periodDays));
      }

      const allDivisions = await db.select({ id: divisions.id, name: divisions.name })
        .from(divisions)
        .where(eq(divisions.organizationId, organizationId));
      const divMap = new Map(allDivisions.map(d => [d.id, d.name]));

      const allUsers = await db.select({ id: users.id, firstName: users.firstName, lastName: users.lastName })
        .from(users)
        .where(eq(users.organizationId, organizationId));
      const userMap = new Map(allUsers.map(u => [u.id, `${u.firstName || ''} ${u.lastName || ''}`.trim()]));

      const orgStatuses = await db.select({
        key: jobStatusesTable.key,
        label: jobStatusesTable.label,
        color: jobStatusesTable.color,
      }).from(jobStatusesTable).where(eq(jobStatusesTable.organizationId, organizationId));

      const statusLabels: Record<string, string> = {};
      const statusColors: Record<string, string> = {};
      for (const s of orgStatuses) {
        statusLabels[s.key] = s.label;
        if (s.color) statusColors[s.label] = s.color;
      }
      if (Object.keys(statusLabels).length === 0) {
        Object.assign(statusLabels, {
          nova_vaga: 'Nova Vaga', aprovada: 'Aprovada', em_recrutamento: 'Em Recrutamento',
          em_dp: 'Em DP', em_admissao: 'Em Admissão', aberto: 'Aberto',
          documento: 'Documentação', concluida: 'Concluída', cancelada: 'Cancelada',
          reprovada: 'Reprovada', fechada: 'Fechada',
        });
      }

      const activeStatuses = ['em_recrutamento', 'aprovada', 'aberto', 'documento', 'em_dp', 'em_admissao', 'nova_vaga'];

      const conditions: any[] = [eq(jobs.organizationId, organizationId)];
      if (companyIds.length > 0) conditions.push(inArray(jobs.companyId, companyIds));
      if (divisionFilters.length > 0) conditions.push(inArray(jobs.divisionId, divisionFilters));
      if (recruiterIds.length > 0) conditions.push(inArray(jobs.recruiterId, recruiterIds));
      if (dateFrom) {
        conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) >= ${dateFrom}::date`);
      }
      if (dateTo) {
        conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) <= ${dateTo}::date`);
      }

      const allJobs = await db.select({
        id: jobs.id,
        status: jobs.status,
        createdAt: jobs.createdAt,
        divisionId: jobs.divisionId,
        recruiterId: jobs.recruiterId,
      }).from(jobs).where(and(...conditions));

      const historyConditions: any[] = [
        eq(jobs.organizationId, organizationId),
      ];
      if (companyIds.length > 0) historyConditions.push(inArray(jobs.companyId, companyIds));
      if (divisionFilters.length > 0) historyConditions.push(inArray(jobs.divisionId, divisionFilters));
      if (recruiterIds.length > 0) historyConditions.push(inArray(jobs.recruiterId, recruiterIds));

      const historyRows = await db.select({
        jobId: jobStatusHistory.jobId,
        newStatus: jobStatusHistory.newStatus,
        changedAt: jobStatusHistory.changedAt,
      }).from(jobStatusHistory)
        .innerJoin(jobs, eq(jobs.id, jobStatusHistory.jobId))
        .where(and(...historyConditions))
        .orderBy(jobStatusHistory.changedAt);

      const jobInfoMap = new Map(allJobs.map(j => [j.id, j]));

      const historyByJob = new Map<string, Array<{ newStatus: string; changedAt: Date }>>();
      for (const h of historyRows) {
        if (!historyByJob.has(h.jobId)) historyByJob.set(h.jobId, []);
        historyByJob.get(h.jobId)!.push({ newStatus: h.newStatus, changedAt: new Date(h.changedAt) });
      }

      const periodsData: Array<{ label: string; endDate: Date; data: Record<string, number> }> = [];

      for (let i = 0; i < totalPeriods; i++) {
        const periodStart = new Date(startDate);
        periodStart.setDate(periodStart.getDate() + (i * periodDays));
        const periodEnd = new Date(periodStart);
        periodEnd.setDate(periodEnd.getDate() + periodDays);
        const cappedEnd = new Date(Math.min(periodEnd.getTime(), endDate.getTime()));

        let label: string;
        if (period === 'monthly') {
          label = cappedEnd.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
        } else {
          label = `${periodStart.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}-${cappedEnd.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`;
        }

        const countsMap: Record<string, number> = {};

        if (groupBy === 'status') {
          for (const job of allJobs) {
            const created = job.createdAt ? new Date(job.createdAt) : null;
            if (!created || created > cappedEnd) continue;

            let statusAtDate = job.status || 'aberto';
            const jobHistory = historyByJob.get(job.id);
            if (jobHistory) {
              const beforeEnd = jobHistory.filter(h => h.changedAt <= cappedEnd);
              if (beforeEnd.length > 0) {
                statusAtDate = beforeEnd[beforeEnd.length - 1].newStatus;
              }
            }

            const statusKey = statusLabels[statusAtDate] || statusAtDate;
            countsMap[statusKey] = (countsMap[statusKey] || 0) + 1;
          }
        } else if (groupBy === 'division') {
          const activeInPeriod = allJobs.filter(j => {
            const created = j.createdAt ? new Date(j.createdAt) : null;
            return created && created <= periodEnd && activeStatuses.includes(j.status || '');
          });
          for (const j of activeInPeriod) {
            const divName = (j.divisionId && divMap.get(j.divisionId)) || 'Sem Divisão';
            countsMap[divName] = (countsMap[divName] || 0) + 1;
          }
        } else if (groupBy === 'recruiter') {
          const activeInPeriod = allJobs.filter(j => {
            const created = j.createdAt ? new Date(j.createdAt) : null;
            return created && created <= periodEnd && activeStatuses.includes(j.status || '');
          });
          for (const j of activeInPeriod) {
            const recName = (j.recruiterId && userMap.get(j.recruiterId)) || 'Sem Recrutador';
            countsMap[recName] = (countsMap[recName] || 0) + 1;
          }
        }

        periodsData.push({ label, endDate: cappedEnd, data: countsMap });
      }

      const allSeriesKeys = new Set<string>();
      for (const p of periodsData) {
        for (const key of Object.keys(p.data)) {
          allSeriesKeys.add(key);
        }
      }

      const chartData = periodsData.map(p => {
        const row: Record<string, any> = { period: p.label };
        for (const key of allSeriesKeys) {
          row[key] = p.data[key] || 0;
        }
        return row;
      });

      const defaultColorMap: Record<string, string> = {
        'Em Recrutamento': '#2563eb', 'Aprovada': '#10b981', 'Aberto': '#60a5fa',
        'Documentação': '#8b5cf6', 'Em DP': '#f59e0b', 'Em Admissão': '#06b6d4',
        'Nova Vaga': '#6366f1', 'Concluída': '#22c55e', 'Cancelada': '#ef4444',
        'Fechada': '#64748b', 'Reprovada': '#dc2626',
      };
      const mergedColors = { ...defaultColorMap, ...statusColors };
      const fallbackColors = ['#2563eb', '#e74c3c', '#f39c12', '#27ae60', '#9b59b6', '#1abc9c', '#e67e22', '#3498db', '#e91e63', '#00bcd4', '#ff5722', '#795548'];
      const series = Array.from(allSeriesKeys).map((key, idx) => ({
        key,
        color: mergedColors[key] || fallbackColors[idx % fallbackColors.length],
      }));

      res.json({ chartData, series, groupBy, period });
    } catch (error) {
      console.error("Error fetching evolution data:", error);
      res.status(500).json({ message: "Failed to fetch evolution data" });
    }
  });

  // Vagas por Motivo de Abertura (gráfico)
  app.get('/api/dashboard/jobs-by-opening-reason', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.organizationId;
      const dateFrom = req.query.dateFrom as string | undefined;
      const dateTo = req.query.dateTo as string | undefined;
      const companyIds = Array.isArray(req.query.companyId) ? req.query.companyId as string[] : (req.query.companyId ? [req.query.companyId as string] : []);
      const divisions = Array.isArray(req.query.division) ? req.query.division as string[] : (req.query.division ? [req.query.division as string] : []);
      const recruiterIds = Array.isArray(req.query.recruiterId) ? req.query.recruiterId as string[] : (req.query.recruiterId ? [req.query.recruiterId as string] : []);
      const jobTypes = Array.isArray(req.query.jobType) ? req.query.jobType as string[] : (req.query.jobType ? [req.query.jobType as string] : []);
      const dashClientIds = Array.isArray(req.query.clientId) ? req.query.clientId as string[] : (req.query.clientId ? [req.query.clientId as string] : []);
      const data = await storage.getJobsByOpeningReason(organizationId, dateFrom, dateTo, companyIds, divisions, recruiterIds, jobTypes, dashClientIds);
      res.json(data);
    } catch (error) {
      console.error("Error fetching jobs by opening reason:", error);
      res.status(500).json({ message: "Failed to fetch jobs by opening reason" });
    }
  });

  app.get('/api/dashboard/jobs-by-company', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.organizationId;
      const dateFrom = req.query.dateFrom as string | undefined;
      const dateTo = req.query.dateTo as string | undefined;
      const companyIds = Array.isArray(req.query.companyId) ? req.query.companyId as string[] : (req.query.companyId ? [req.query.companyId as string] : []);
      const divisions = Array.isArray(req.query.division) ? req.query.division as string[] : (req.query.division ? [req.query.division as string] : []);
      const recruiterIds = Array.isArray(req.query.recruiterId) ? req.query.recruiterId as string[] : (req.query.recruiterId ? [req.query.recruiterId as string] : []);
      const jobTypes = Array.isArray(req.query.jobType) ? req.query.jobType as string[] : (req.query.jobType ? [req.query.jobType as string] : []);
      const openingReasons = Array.isArray(req.query.openingReason) ? req.query.openingReason as string[] : (req.query.openingReason ? [req.query.openingReason as string] : []);
      const dashClientIds = Array.isArray(req.query.clientId) ? req.query.clientId as string[] : (req.query.clientId ? [req.query.clientId as string] : []);
      const data = await storage.getJobsByCompany(organizationId, dateFrom, dateTo, companyIds, divisions, recruiterIds, jobTypes, openingReasons, dashClientIds);
      res.json(data);
    } catch (error) {
      console.error("Error fetching jobs by company:", error);
      res.status(500).json({ message: "Failed to fetch jobs by company" });
    }
  });

  app.get('/api/dashboard/jobs-by-work-position', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.organizationId;
      const dateFrom = req.query.dateFrom as string | undefined;
      const dateTo = req.query.dateTo as string | undefined;
      const companyIds = Array.isArray(req.query.companyId) ? req.query.companyId as string[] : (req.query.companyId ? [req.query.companyId as string] : []);
      const divisions = Array.isArray(req.query.division) ? req.query.division as string[] : (req.query.division ? [req.query.division as string] : []);
      const recruiterIds = Array.isArray(req.query.recruiterId) ? req.query.recruiterId as string[] : (req.query.recruiterId ? [req.query.recruiterId as string] : []);
      const jobTypes = Array.isArray(req.query.jobType) ? req.query.jobType as string[] : (req.query.jobType ? [req.query.jobType as string] : []);
      const openingReasons = Array.isArray(req.query.openingReason) ? req.query.openingReason as string[] : (req.query.openingReason ? [req.query.openingReason as string] : []);
      const dashClientIds = Array.isArray(req.query.clientId) ? req.query.clientId as string[] : (req.query.clientId ? [req.query.clientId as string] : []);
      const data = await storage.getJobsByWorkPosition(organizationId, dateFrom, dateTo, companyIds, divisions, recruiterIds, jobTypes, openingReasons, dashClientIds);
      res.json(data);
    } catch (error) {
      console.error("Error fetching jobs by work position:", error);
      res.status(500).json({ message: "Failed to fetch jobs by work position" });
    }
  });

  app.get('/api/dashboard/jobs-by-cost-center', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.organizationId;
      const dateFrom = req.query.dateFrom as string | undefined;
      const dateTo = req.query.dateTo as string | undefined;
      const companyIds = Array.isArray(req.query.companyId) ? req.query.companyId as string[] : (req.query.companyId ? [req.query.companyId as string] : []);
      const divisions = Array.isArray(req.query.division) ? req.query.division as string[] : (req.query.division ? [req.query.division as string] : []);
      const recruiterIds = Array.isArray(req.query.recruiterId) ? req.query.recruiterId as string[] : (req.query.recruiterId ? [req.query.recruiterId as string] : []);
      const jobTypes = Array.isArray(req.query.jobType) ? req.query.jobType as string[] : (req.query.jobType ? [req.query.jobType as string] : []);
      const openingReasons = Array.isArray(req.query.openingReason) ? req.query.openingReason as string[] : (req.query.openingReason ? [req.query.openingReason as string] : []);
      const dashClientIds = Array.isArray(req.query.clientId) ? req.query.clientId as string[] : (req.query.clientId ? [req.query.clientId as string] : []);
      const data = await storage.getJobsByCostCenter(organizationId, dateFrom, dateTo, companyIds, divisions, recruiterIds, jobTypes, openingReasons, dashClientIds);
      res.json(data);
    } catch (error) {
      console.error("Error fetching jobs by cost center:", error);
      res.status(500).json({ message: "Failed to fetch jobs by cost center" });
    }
  });

  app.get('/api/dashboard/jobs-by-client', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.organizationId;
      const dateFrom = req.query.dateFrom as string | undefined;
      const dateTo = req.query.dateTo as string | undefined;
      const companyIds = Array.isArray(req.query.companyId) ? req.query.companyId as string[] : (req.query.companyId ? [req.query.companyId as string] : []);
      const divisions = Array.isArray(req.query.division) ? req.query.division as string[] : (req.query.division ? [req.query.division as string] : []);
      const recruiterIds = Array.isArray(req.query.recruiterId) ? req.query.recruiterId as string[] : (req.query.recruiterId ? [req.query.recruiterId as string] : []);
      const jobTypes = Array.isArray(req.query.jobType) ? req.query.jobType as string[] : (req.query.jobType ? [req.query.jobType as string] : []);
      const openingReasons = Array.isArray(req.query.openingReason) ? req.query.openingReason as string[] : (req.query.openingReason ? [req.query.openingReason as string] : []);
      const dashClientIds = Array.isArray(req.query.clientId) ? req.query.clientId as string[] : (req.query.clientId ? [req.query.clientId as string] : []);
      const data = await storage.getJobsByClient(organizationId, dateFrom, dateTo, companyIds, divisions, recruiterIds, jobTypes, openingReasons, dashClientIds);
      res.json(data);
    } catch (error) {
      console.error("Error fetching jobs by client:", error);
      res.status(500).json({ message: "Failed to fetch jobs by client" });
    }
  });

  app.get('/api/dashboard/jobs-sla', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.organizationId;
      const dateFrom = req.query.dateFrom as string | undefined;
      const dateTo = req.query.dateTo as string | undefined;
      const companyIds = Array.isArray(req.query.companyId) ? req.query.companyId as string[] : (req.query.companyId ? [req.query.companyId as string] : []);
      const divisions = Array.isArray(req.query.division) ? req.query.division as string[] : (req.query.division ? [req.query.division as string] : []);
      const recruiterIds = Array.isArray(req.query.recruiterId) ? req.query.recruiterId as string[] : (req.query.recruiterId ? [req.query.recruiterId as string] : []);
      const jobTypes = Array.isArray(req.query.jobType) ? req.query.jobType as string[] : (req.query.jobType ? [req.query.jobType as string] : []);
      const openingReasons = Array.isArray(req.query.openingReason) ? req.query.openingReason as string[] : (req.query.openingReason ? [req.query.openingReason as string] : []);
      const dashClientIds = Array.isArray(req.query.clientId) ? req.query.clientId as string[] : (req.query.clientId ? [req.query.clientId as string] : []);
      const data = await storage.getJobsSLA(organizationId, dateFrom, dateTo, companyIds, divisions, recruiterIds, jobTypes, openingReasons, dashClientIds);
      res.json(data);
    } catch (error) {
      console.error("Error fetching jobs SLA:", error);
      res.status(500).json({ message: "Failed to fetch jobs SLA" });
    }
  });

  app.get('/api/dashboard/jobs-productivity', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.organizationId;
      const dateFrom = req.query.dateFrom as string | undefined;
      const dateTo = req.query.dateTo as string | undefined;
      const companyIds = Array.isArray(req.query.companyId) ? req.query.companyId as string[] : (req.query.companyId ? [req.query.companyId as string] : []);
      const divisions = Array.isArray(req.query.division) ? req.query.division as string[] : (req.query.division ? [req.query.division as string] : []);
      const recruiterIds = Array.isArray(req.query.recruiterId) ? req.query.recruiterId as string[] : (req.query.recruiterId ? [req.query.recruiterId as string] : []);
      const jobTypes = Array.isArray(req.query.jobType) ? req.query.jobType as string[] : (req.query.jobType ? [req.query.jobType as string] : []);
      const openingReasons = Array.isArray(req.query.openingReason) ? req.query.openingReason as string[] : (req.query.openingReason ? [req.query.openingReason as string] : []);
      const dashClientIds = Array.isArray(req.query.clientId) ? req.query.clientId as string[] : (req.query.clientId ? [req.query.clientId as string] : []);
      const data = await storage.getJobsProductivity(organizationId, dateFrom, dateTo, companyIds, divisions, recruiterIds, jobTypes, openingReasons, dashClientIds);
      
      // Buscar valor fixo da vaga produtiva das configurações
      const productiveValueSetting = await storage.getSystemSetting('productive_job_value');
      const productiveJobValue = parseFloat(productiveValueSetting?.value || '5000');
      
      res.json({
        ...data,
        productiveValue: data.productive * productiveJobValue,
        productiveJobValue: productiveJobValue
      });
    } catch (error) {
      console.error("Error fetching jobs productivity:", error);
      res.status(500).json({ message: "Failed to fetch jobs productivity" });
    }
  });

  app.get('/api/dashboard/jobs-status-summary', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.organizationId;
      const month = req.query.month as string | undefined;
      const data = await storage.getJobsStatusSummary(organizationId, month);
      res.json(data);
    } catch (error) {
      console.error("Error fetching jobs status summary:", error);
      res.status(500).json({ message: "Failed to fetch jobs status summary" });
    }
  });

  app.get('/api/reports/job-closure', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      const month = req.query.month as string | undefined;
      const report = await storage.getJobClosureReport(month, organizationId);
      res.json(report);
    } catch (error) {
      console.error("Error fetching job closure report:", error);
      res.status(500).json({ message: "Failed to fetch job closure report" });
    }
  });

  app.get('/api/reports/closed-jobs-by-recruiter', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      const month = req.query.month as string | undefined;
      const report = await storage.getClosedJobsByRecruiter(month, organizationId);
      res.json(report);
    } catch (error) {
      console.error("Error fetching closed jobs by recruiter report:", error);
      res.status(500).json({ message: "Failed to fetch closed jobs by recruiter report" });
    }
  });

  app.get('/api/reports/advanced', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.organizationId;
      if (!organizationId) return res.status(400).json({ message: "Organization required" });

      const now = new Date();

      const allJobs = await db.select({
        id: jobs.id,
        title: jobs.title,
        status: jobs.status,
        companyId: jobs.companyId,
        companyName: companies.name,
        clientId: jobs.clientId,
        clientName: clients.name,
        divisionId: jobs.divisionId,
        divisionName: divisions.name,
        recruiterId: jobs.recruiterId,
        recruiterFirst: users.firstName,
        recruiterLast: users.lastName,
        recruiterEmail: users.email,
        professionId: jobs.professionId,
        professionName: professions.name,
        costCenterId: jobs.costCenterId,
        costCenterName: costCenters.name,
        vacancyQuantity: jobs.vacancyQuantity,
        salaryMin: jobs.salaryMin,
        contractType: jobs.contractType,
        jobType: jobs.jobType,
        openingReason: jobs.openingReason,
        city: jobs.city,
        state: jobs.state,
        openingDate: jobs.openingDate,
        admissionDate: jobs.admissionDate,
        completedAt: jobs.completedAt,
        createdAt: jobs.createdAt,
        slaDeadline: jobs.slaDeadline,
      })
      .from(jobs)
      .leftJoin(companies, eq(jobs.companyId, companies.id))
      .leftJoin(clients, eq(jobs.clientId, clients.id))
      .leftJoin(divisions, eq(jobs.divisionId, divisions.id))
      .leftJoin(users, eq(jobs.recruiterId, users.id))
      .leftJoin(professions, eq(jobs.professionId, professions.id))
      .leftJoin(costCenters, eq(jobs.costCenterId, costCenters.id))
      .where(eq(jobs.organizationId, organizationId));

      const allApplications = await db.select({
        id: applications.id,
        jobId: applications.jobId,
        candidateId: applications.candidateId,
        status: applications.status,
        currentStage: applications.currentStage,
        kanbanStageId: applications.kanbanStageId,
        appliedAt: applications.appliedAt,
        admissionDate: applications.admissionDate,
        overallScore: applications.overallScore,
      })
      .from(applications)
      .innerJoin(jobs, eq(applications.jobId, jobs.id))
      .where(eq(jobs.organizationId, organizationId));

      const orgStatuses = await storage.getJobStatuses(false, organizationId);
      const finalStatuses = orgStatuses.filter((s: any) => s.isFinal).map((s: any) => s.key);
      const activeStatuses = orgStatuses.filter((s: any) => !s.isFinal).map((s: any) => s.key);

      const totalJobs = allJobs.length;
      const activeJobs = allJobs.filter(j => activeStatuses.includes(j.status || ''));
      const completedJobs = allJobs.filter(j => j.status === 'concluida');
      const cancelledJobs = allJobs.filter(j => j.status === 'cancelada');

      const recruiterMap = new Map<string, any>();
      allJobs.forEach(j => {
        if (!j.recruiterId) return;
        if (!recruiterMap.has(j.recruiterId)) {
          recruiterMap.set(j.recruiterId, {
            id: j.recruiterId,
            name: j.recruiterFirst && j.recruiterLast ? `${j.recruiterFirst} ${j.recruiterLast}` : j.recruiterEmail || 'N/A',
            totalJobs: 0,
            activeJobs: 0,
            completedJobs: 0,
            cancelledJobs: 0,
            totalVacancies: 0,
            filledVacancies: 0,
            totalDaysToComplete: 0,
            completedCount: 0,
          });
        }
        const r = recruiterMap.get(j.recruiterId)!;
        r.totalJobs++;
        r.totalVacancies += j.vacancyQuantity || 1;
        if (activeStatuses.includes(j.status || '')) r.activeJobs++;
        if (j.status === 'concluida') {
          r.completedJobs++;
          if (j.openingDate && j.completedAt) {
            const days = Math.floor((new Date(j.completedAt).getTime() - new Date(j.openingDate).getTime()) / (1000 * 60 * 60 * 24));
            r.totalDaysToComplete += days;
            r.completedCount++;
          }
        }
        if (j.status === 'cancelada') r.cancelledJobs++;
      });
      const hiredApps = allApplications.filter(a => a.status === 'hired');
      hiredApps.forEach(a => {
        const job = allJobs.find(j => j.id === a.jobId);
        if (job?.recruiterId && recruiterMap.has(job.recruiterId)) {
          recruiterMap.get(job.recruiterId)!.filledVacancies++;
        }
      });
      const recruiterProductivity = Array.from(recruiterMap.values()).map(r => ({
        ...r,
        avgDaysToComplete: r.completedCount > 0 ? Math.round(r.totalDaysToComplete / r.completedCount) : null,
        fillRate: r.totalVacancies > 0 ? Math.round((r.filledVacancies / r.totalVacancies) * 100) : 0,
      })).sort((a, b) => b.completedJobs - a.completedJobs);

      const clientMap = new Map<string, any>();
      allJobs.forEach(j => {
        if (!j.clientId) return;
        if (!clientMap.has(j.clientId)) {
          clientMap.set(j.clientId, {
            id: j.clientId,
            name: j.clientName || 'N/A',
            totalJobs: 0,
            activeJobs: 0,
            completedJobs: 0,
            cancelledJobs: 0,
            totalVacancies: 0,
            filledVacancies: 0,
            totalDays: 0,
            completedCount: 0,
          });
        }
        const c = clientMap.get(j.clientId)!;
        c.totalJobs++;
        c.totalVacancies += j.vacancyQuantity || 1;
        if (activeStatuses.includes(j.status || '')) c.activeJobs++;
        if (j.status === 'concluida') {
          c.completedJobs++;
          if (j.openingDate && j.completedAt) {
            c.totalDays += Math.floor((new Date(j.completedAt).getTime() - new Date(j.openingDate).getTime()) / (1000 * 60 * 60 * 24));
            c.completedCount++;
          }
        }
        if (j.status === 'cancelada') c.cancelledJobs++;
      });
      hiredApps.forEach(a => {
        const job = allJobs.find(j => j.id === a.jobId);
        if (job?.clientId && clientMap.has(job.clientId)) {
          clientMap.get(job.clientId)!.filledVacancies++;
        }
      });
      const clientPerformance = Array.from(clientMap.values()).map(c => ({
        ...c,
        avgDaysToComplete: c.completedCount > 0 ? Math.round(c.totalDays / c.completedCount) : null,
        fillRate: c.totalVacancies > 0 ? Math.round((c.filledVacancies / c.totalVacancies) * 100) : 0,
      })).sort((a, b) => b.totalJobs - a.totalJobs);

      const companyMap = new Map<string, any>();
      allJobs.forEach(j => {
        if (!j.companyId) return;
        if (!companyMap.has(j.companyId)) {
          companyMap.set(j.companyId, {
            id: j.companyId,
            name: j.companyName || 'N/A',
            totalJobs: 0,
            activeJobs: 0,
            completedJobs: 0,
            totalVacancies: 0,
            filledVacancies: 0,
          });
        }
        const co = companyMap.get(j.companyId)!;
        co.totalJobs++;
        co.totalVacancies += j.vacancyQuantity || 1;
        if (activeStatuses.includes(j.status || '')) co.activeJobs++;
        if (j.status === 'concluida') co.completedJobs++;
      });
      hiredApps.forEach(a => {
        const job = allJobs.find(j => j.id === a.jobId);
        if (job?.companyId && companyMap.has(job.companyId)) {
          companyMap.get(job.companyId)!.filledVacancies++;
        }
      });
      const companyPerformance = Array.from(companyMap.values()).map(co => ({
        ...co,
        fillRate: co.totalVacancies > 0 ? Math.round((co.filledVacancies / co.totalVacancies) * 100) : 0,
      })).sort((a, b) => b.totalJobs - a.totalJobs);

      const agingBuckets = { '0-7': 0, '8-15': 0, '16-30': 0, '31-60': 0, '60+': 0 };
      const agingDetails: any[] = [];
      activeJobs.forEach(j => {
        const openDate = j.openingDate ? new Date(j.openingDate) : new Date(j.createdAt!);
        const daysOpen = Math.floor((now.getTime() - openDate.getTime()) / (1000 * 60 * 60 * 24));
        let bucket: string;
        if (daysOpen <= 7) bucket = '0-7';
        else if (daysOpen <= 15) bucket = '8-15';
        else if (daysOpen <= 30) bucket = '16-30';
        else if (daysOpen <= 60) bucket = '31-60';
        else bucket = '60+';
        agingBuckets[bucket as keyof typeof agingBuckets]++;
        if (daysOpen > 15) {
          agingDetails.push({
            id: j.id,
            title: j.professionName || j.title,
            company: j.companyName,
            client: j.clientName,
            recruiter: j.recruiterFirst && j.recruiterLast ? `${j.recruiterFirst} ${j.recruiterLast}` : j.recruiterEmail,
            daysOpen,
            status: j.status,
            vacancyQuantity: j.vacancyQuantity,
          });
        }
      });
      agingDetails.sort((a, b) => b.daysOpen - a.daysOpen);

      let slaWithin = 0;
      let slaOutside = 0;
      let slaNoDeadline = 0;
      activeJobs.forEach(j => {
        if (!j.slaDeadline) { slaNoDeadline++; return; }
        if (new Date(j.slaDeadline) >= now) slaWithin++;
        else slaOutside++;
      });

      const professionMap = new Map<string, any>();
      allJobs.forEach(j => {
        const profName = j.professionName || j.title || 'N/A';
        if (!professionMap.has(profName)) {
          professionMap.set(profName, {
            name: profName,
            totalJobs: 0,
            activeJobs: 0,
            completedJobs: 0,
            totalVacancies: 0,
            filledVacancies: 0,
            avgSalary: 0,
            salarySum: 0,
            salaryCount: 0,
          });
        }
        const p = professionMap.get(profName)!;
        p.totalJobs++;
        p.totalVacancies += j.vacancyQuantity || 1;
        if (activeStatuses.includes(j.status || '')) p.activeJobs++;
        if (j.status === 'concluida') p.completedJobs++;
        if (j.salaryMin) {
          const salary = parseFloat(j.salaryMin);
          if (!isNaN(salary)) { p.salarySum += salary; p.salaryCount++; }
        }
      });
      hiredApps.forEach(a => {
        const job = allJobs.find(j => j.id === a.jobId);
        if (job) {
          const profName = job.professionName || job.title || 'N/A';
          if (professionMap.has(profName)) professionMap.get(profName)!.filledVacancies++;
        }
      });
      const professionDemand = Array.from(professionMap.values()).map(p => ({
        ...p,
        avgSalary: p.salaryCount > 0 ? Math.round(p.salarySum / p.salaryCount) : null,
        fillRate: p.totalVacancies > 0 ? Math.round((p.filledVacancies / p.totalVacancies) * 100) : 0,
      })).sort((a, b) => b.totalJobs - a.totalJobs);

      const divisionMap = new Map<string, any>();
      allJobs.forEach(j => {
        if (!j.divisionId) return;
        if (!divisionMap.has(j.divisionId)) {
          divisionMap.set(j.divisionId, {
            id: j.divisionId,
            name: j.divisionName || 'N/A',
            totalJobs: 0,
            activeJobs: 0,
            completedJobs: 0,
            totalVacancies: 0,
            filledVacancies: 0,
          });
        }
        const d = divisionMap.get(j.divisionId)!;
        d.totalJobs++;
        d.totalVacancies += j.vacancyQuantity || 1;
        if (activeStatuses.includes(j.status || '')) d.activeJobs++;
        if (j.status === 'concluida') d.completedJobs++;
      });
      hiredApps.forEach(a => {
        const job = allJobs.find(j => j.id === a.jobId);
        if (job?.divisionId && divisionMap.has(job.divisionId)) {
          divisionMap.get(job.divisionId)!.filledVacancies++;
        }
      });
      const divisionPerformance = Array.from(divisionMap.values()).map(d => ({
        ...d,
        fillRate: d.totalVacancies > 0 ? Math.round((d.filledVacancies / d.totalVacancies) * 100) : 0,
      })).sort((a, b) => b.totalJobs - a.totalJobs);

      const admissionForecast: any[] = [];
      allJobs.filter(j => j.admissionDate && activeStatuses.includes(j.status || '')).forEach(j => {
        admissionForecast.push({
          id: j.id,
          title: j.professionName || j.title,
          company: j.companyName,
          client: j.clientName,
          admissionDate: j.admissionDate,
          vacancyQuantity: j.vacancyQuantity || 1,
          recruiter: j.recruiterFirst && j.recruiterLast ? `${j.recruiterFirst} ${j.recruiterLast}` : j.recruiterEmail,
          status: j.status,
        });
      });
      admissionForecast.sort((a, b) => new Date(a.admissionDate).getTime() - new Date(b.admissionDate).getTime());

      const appStatusCounts = new Map<string, number>();
      allApplications.forEach(a => {
        appStatusCounts.set(a.status, (appStatusCounts.get(a.status) || 0) + 1);
      });
      const pipeline = {
        total: allApplications.length,
        byStatus: Object.fromEntries(appStatusCounts),
        conversionRate: allApplications.length > 0 ? Math.round((hiredApps.length / allApplications.length) * 100) : 0,
      };

      const openingReasonCounts = { substituicao: 0, aumento_quadro: 0, other: 0 };
      const contractTypeCounts: Record<string, number> = {};
      const jobTypeCounts: Record<string, number> = {};
      const cityCounts: Record<string, number> = {};
      allJobs.forEach(j => {
        if (j.openingReason === 'substituicao') openingReasonCounts.substituicao++;
        else if (j.openingReason === 'aumento_quadro') openingReasonCounts.aumento_quadro++;
        else openingReasonCounts.other++;
        if (j.contractType) contractTypeCounts[j.contractType] = (contractTypeCounts[j.contractType] || 0) + 1;
        if (j.jobType) jobTypeCounts[j.jobType] = (jobTypeCounts[j.jobType] || 0) + 1;
        if (j.city) cityCounts[j.city] = (cityCounts[j.city] || 0) + 1;
      });

      const topCities = Object.entries(cityCounts)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 10)
        .map(([city, count]) => ({ city, count }));

      res.json({
        summary: {
          totalJobs,
          activeJobs: activeJobs.length,
          completedJobs: completedJobs.length,
          cancelledJobs: cancelledJobs.length,
          totalApplications: allApplications.length,
          totalHired: hiredApps.length,
          globalFillRate: totalJobs > 0 ? Math.round((completedJobs.length / totalJobs) * 100) : 0,
          globalConversionRate: pipeline.conversionRate,
        },
        recruiterProductivity,
        clientPerformance,
        companyPerformance,
        divisionPerformance,
        professionDemand,
        aging: { buckets: agingBuckets, details: agingDetails },
        sla: { within: slaWithin, outside: slaOutside, noDeadline: slaNoDeadline },
        admissionForecast,
        pipeline,
        distributions: {
          openingReason: openingReasonCounts,
          contractType: contractTypeCounts,
          jobType: jobTypeCounts,
          topCities,
        },
      });
    } catch (error) {
      console.error("Error generating advanced report:", error);
      res.status(500).json({ message: "Failed to generate advanced report" });
    }
  });

  // Real-time dashboard routes
  app.get('/api/realtime/client/:clientId', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      const { clientId } = req.params;
      const data = await storage.getClientRealtimeData(clientId, organizationId);
      res.json(data);
    } catch (error) {
      console.error("Error fetching client realtime data:", error);
      res.status(500).json({ message: "Failed to fetch client realtime data" });
    }
  });

  // Profession routes - MULTI-TENANCY: Filter by organizationId
  app.get('/api/professions', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.organizationId;
      const professions = await storage.getProfessions(organizationId);
      res.json(professions);
    } catch (error) {
      console.error("Error fetching professions:", error);
      res.status(500).json({ message: "Failed to fetch professions" });
    }
  });

  // Recruiters endpoint - MUST filter by organization
  app.get('/api/recruiters', isAuthenticated, async (req, res) => {
    try {
      const organizationId = getOrganizationId(req);
      const recruiters = await storage.getRecruiters(organizationId);
      res.json(recruiters);
    } catch (error) {
      console.error("Error fetching recruiters:", error);
      res.status(500).json({ message: "Failed to fetch recruiters" });
    }
  });

  // Users routes
  app.get('/api/users', isAuthenticated, async (req, res) => {
    try {
      const organizationId = getOrganizationId(req);
      const users = await storage.getUsers(organizationId);
      
      // Fetch custom roles for the organization
      const customRolesList = await storage.getCustomRoles(organizationId);
      const customRolesMap = new Map(customRolesList.map(r => [`custom_${r.id}`, r.name]));
      
      // Fetch divisions for each user and resolve custom role names
      const usersWithDivisions = await Promise.all(
        users.map(async (user) => {
          const divisionIds = await storage.getUserDivisions(user.id);
          // If user has a custom role, include the role name
          const customRoleName = user.role?.startsWith('custom_') 
            ? customRolesMap.get(user.role) || null 
            : null;
          return { ...user, divisionIds, customRoleName };
        })
      );
      
      res.json(usersWithDivisions);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  // Get user divisions
  app.get('/api/users/:id/divisions', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const divisionIds = await storage.getUserDivisions(id);
      res.json(divisionIds);
    } catch (error) {
      console.error("Error fetching user divisions:", error);
      res.status(500).json({ message: "Failed to fetch user divisions" });
    }
  });

  app.post('/api/users', isAuthenticated, async (req, res) => {
    try {
      const userData = req.body;
      
      // Check if email already exists
      const existingUser = await storage.getUserByEmail(userData.email);
      if (existingUser) {
        return res.status(400).json({ message: "Email already in use" });
      }
      
      // Validate password is provided
      if (!userData.password || userData.password.length < 6) {
        return res.status(400).json({ message: "Senha deve ter pelo menos 6 caracteres" });
      }
      
      // Hash the provided password
      const bcrypt = await import('bcrypt');
      const passwordHash = await bcrypt.hash(userData.password, 10);
      
      const organizationId = getOrganizationId(req);
      
      const nameParts = (userData.name || '').trim().split(' ');
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || '';
      
      const newUser = await storage.createUser({
        email: userData.email,
        passwordHash: passwordHash,
        firstName: firstName,
        lastName: lastName,
        role: userData.role || 'viewer',
        organizationId: organizationId,
        divisionId: null // DEPRECATED: usar divisionIds
      });
      
      // Save user divisions (multi-select)
      if (userData.divisionIds && Array.isArray(userData.divisionIds)) {
        await storage.setUserDivisions(newUser.id, userData.divisionIds);
      }
      
      // Fetch user divisions to include in response
      const userDivisions = await storage.getUserDivisions(newUser.id);
      
      res.status(201).json({ ...newUser, divisionIds: userDivisions });
    } catch (error) {
      console.error("Error creating user:", error);
      res.status(500).json({ message: "Failed to create user" });
    }
  });

  app.put('/api/users/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const userData = req.body;
      
      // Check if user exists
      const existingUser = await storage.getUser(id);
      if (!existingUser) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }
      
      // If email is being changed, check if new email is available
      if (userData.email && userData.email !== existingUser.email) {
        const emailInUse = await storage.getUserByEmail(userData.email);
        if (emailInUse) {
          return res.status(400).json({ message: "Email já está em uso" });
        }
      }
      
      // Prepare update data
      const nameParts = (userData.name || '').trim().split(' ');
      const firstName = nameParts[0] || '';
      const lastName = nameParts.slice(1).join(' ') || '';
      
      const updateData: any = {
        email: userData.email,
        firstName: firstName,
        lastName: lastName,
        role: userData.role,
        divisionId: null // DEPRECATED: usar divisionIds
      };
      
      // If password is provided, hash it and include in update
      if (userData.password && userData.password.trim().length >= 6) {
        const bcrypt = await import('bcrypt');
        updateData.passwordHash = await bcrypt.hash(userData.password, 10);
      }
      
      const updatedUser = await storage.updateUser(id, updateData);
      
      // Save user divisions (multi-select)
      if (userData.divisionIds !== undefined && Array.isArray(userData.divisionIds)) {
        await storage.setUserDivisions(id, userData.divisionIds);
      }
      
      // Fetch user divisions to include in response
      const userDivisions = await storage.getUserDivisions(id);
      
      res.json({ ...updatedUser, divisionIds: userDivisions });
    } catch (error) {
      console.error("Error updating user:", error);
      res.status(500).json({ message: "Erro ao atualizar usuário" });
    }
  });

  app.delete('/api/users/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      
      // Check if user exists
      const existingUser = await storage.getUser(id);
      if (!existingUser) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }
      
      await storage.deleteUser(id);
      res.json({ message: "Usuário excluído com sucesso" });
    } catch (error) {
      console.error("Error deleting user:", error);
      res.status(500).json({ message: "Erro ao excluir usuário" });
    }
  });

  app.get('/api/professions/categories/:category', isAuthenticated, async (req, res) => {
    try {
      const { category } = req.params;
      const professions = await storage.getProfessionsByCategory(category);
      res.json(professions);
    } catch (error) {
      console.error("Error fetching professions by category:", error);
      res.status(500).json({ message: "Failed to fetch professions by category" });
    }
  });

  app.get('/api/professions/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const profession = await storage.getProfession(id);
      if (!profession) {
        return res.status(404).json({ message: "Profession not found" });
      }
      res.json(profession);
    } catch (error) {
      console.error("Error fetching profession:", error);
      res.status(500).json({ message: "Failed to fetch profession" });
    }
  });

  // Create profession manually
  app.post('/api/professions', isAuthenticated, async (req, res) => {
    try {
      const organizationId = getOrganizationId(req);
      const { name, cboCode, category, description } = req.body;
      
      if (!name || name.trim().length === 0) {
        return res.status(400).json({ message: "Nome da profissão é obrigatório" });
      }
      
      const profession = await storage.createProfession({
        organizationId,
        name: name.trim().toUpperCase(),
        cboCode: cboCode?.trim() || null,
        category: category?.trim() || null,
        description: description?.trim() || null,
        isActive: true,
        importedFromSenior: false,
      });
      
      res.status(201).json(profession);
    } catch (error) {
      console.error("Error creating profession:", error);
      res.status(500).json({ message: "Falha ao criar profissão" });
    }
  });

  // Delete profession
  app.delete('/api/professions/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const organizationId = getOrganizationId(req);
      
      // Verify profession belongs to organization
      const profession = await storage.getProfession(id);
      if (!profession || profession.organizationId !== organizationId) {
        return res.status(404).json({ message: "Profissão não encontrada" });
      }
      
      await storage.deleteProfession(id);
      res.json({ success: true, message: "Profissão excluída com sucesso" });
    } catch (error) {
      console.error("Error deleting profession:", error);
      res.status(500).json({ message: "Falha ao excluir profissão" });
    }
  });

  // Work Scale routes
  app.get('/api/work-scales', isAuthenticated, async (req: any, res) => {
    try {
      const includeInactive = req.query.includeInactive === 'true';
      const organizationId = req.organizationId;
      const workScales = await storage.getWorkScales(includeInactive, organizationId);
      res.json(workScales);
    } catch (error) {
      console.error("Error fetching work scales:", error);
      res.status(500).json({ message: "Failed to fetch work scales" });
    }
  });

  app.get('/api/work-scales/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const workScale = await storage.getWorkScale(id);
      if (!workScale) {
        return res.status(404).json({ message: "Work scale not found" });
      }
      res.json(workScale);
    } catch (error) {
      console.error("Error fetching work scale:", error);
      res.status(500).json({ message: "Failed to fetch work scale" });
    }
  });

  app.post('/api/work-scales', isAuthenticated, async (req, res) => {
    try {
      const organizationId = getOrganizationId(req);
      const workScale = await storage.createWorkScale({
        ...req.body,
        organizationId,
      });
      res.status(201).json(workScale);
    } catch (error) {
      console.error("Error creating work scale:", error);
      res.status(500).json({ message: "Failed to create work scale" });
    }
  });

  app.put('/api/work-scales/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const workScale = await storage.updateWorkScale(id, req.body);
      res.json(workScale);
    } catch (error) {
      console.error("Error updating work scale:", error);
      res.status(500).json({ message: "Failed to update work scale" });
    }
  });

  app.delete('/api/work-scales/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteWorkScale(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting work scale:", error);
      res.status(500).json({ message: "Failed to delete work scale" });
    }
  });

  // Termination Reason routes
  app.get('/api/termination-reasons', isAuthenticated, async (req: any, res) => {
    try {
      const includeInactive = req.query.includeInactive === 'true';
      const organizationId = req.organizationId;
      const reasons = await storage.getTerminationReasons(includeInactive, organizationId);
      res.json(reasons);
    } catch (error) {
      console.error("Error fetching termination reasons:", error);
      res.status(500).json({ message: "Failed to fetch termination reasons" });
    }
  });

  app.get('/api/termination-reasons/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const reason = await storage.getTerminationReason(id);
      if (!reason) {
        return res.status(404).json({ message: "Termination reason not found" });
      }
      res.json(reason);
    } catch (error) {
      console.error("Error fetching termination reason:", error);
      res.status(500).json({ message: "Failed to fetch termination reason" });
    }
  });

  app.post('/api/termination-reasons', isAuthenticated, async (req, res) => {
    try {
      const organizationId = getOrganizationId(req);
      const reason = await storage.createTerminationReason({
        ...req.body,
        organizationId,
      });
      res.status(201).json(reason);
    } catch (error) {
      console.error("Error creating termination reason:", error);
      res.status(500).json({ message: "Failed to create termination reason" });
    }
  });

  app.put('/api/termination-reasons/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const reason = await storage.updateTerminationReason(id, req.body);
      res.json(reason);
    } catch (error) {
      console.error("Error updating termination reason:", error);
      res.status(500).json({ message: "Failed to update termination reason" });
    }
  });

  app.delete('/api/termination-reasons/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteTerminationReason(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting termination reason:", error);
      res.status(500).json({ message: "Failed to delete termination reason" });
    }
  });

  // Cancellation Reasons routes
  app.get('/api/cancellation-reasons', isAuthenticated, async (req: any, res) => {
    try {
      const includeInactive = req.query.includeInactive === 'true';
      const organizationId = req.organizationId;
      const reasons = await storage.getCancellationReasons(includeInactive, organizationId);
      res.json(reasons);
    } catch (error) {
      console.error("Error fetching cancellation reasons:", error);
      res.status(500).json({ message: "Failed to fetch cancellation reasons" });
    }
  });

  app.post('/api/cancellation-reasons', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = getOrganizationId(req);
      const reason = await storage.createCancellationReason({
        ...req.body,
        organizationId,
      });
      res.status(201).json(reason);
    } catch (error) {
      console.error("Error creating cancellation reason:", error);
      res.status(500).json({ message: "Failed to create cancellation reason" });
    }
  });

  app.put('/api/cancellation-reasons/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const reason = await storage.updateCancellationReason(id, req.body);
      res.json(reason);
    } catch (error) {
      console.error("Error updating cancellation reason:", error);
      res.status(500).json({ message: "Failed to update cancellation reason" });
    }
  });

  // Job Status routes
  app.get('/api/job-statuses', isAuthenticated, async (req: any, res) => {
    try {
      const includeInactive = req.query.includeInactive === 'true';
      const organizationId = req.organizationId;
      const jobStatuses = await storage.getJobStatuses(includeInactive, organizationId);
      res.json(jobStatuses);
    } catch (error) {
      console.error("Error fetching job statuses:", error);
      res.status(500).json({ message: "Failed to fetch job statuses" });
    }
  });

  app.get('/api/job-statuses/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const jobStatus = await storage.getJobStatus(id);
      if (!jobStatus) {
        return res.status(404).json({ message: "Job status not found" });
      }
      res.json(jobStatus);
    } catch (error) {
      console.error("Error fetching job status:", error);
      res.status(500).json({ message: "Failed to fetch job status" });
    }
  });

  app.post('/api/job-statuses', isAuthenticated, async (req, res) => {
    try {
      const organizationId = getOrganizationId(req);
      const data = { ...req.body, organizationId };
      if (data.label) {
        data.label = data.label
          .toLowerCase()
          .split(' ')
          .map((word: string) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(' ');
      }
      const jobStatus = await storage.createJobStatus(data);
      res.status(201).json(jobStatus);
    } catch (error) {
      console.error("Error creating job status:", error);
      res.status(500).json({ message: "Failed to create job status" });
    }
  });

  app.put('/api/job-statuses/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const data = { ...req.body };
      if (data.label) {
        data.label = data.label
          .toLowerCase()
          .split(' ')
          .map((word: string) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(' ');
      }
      const jobStatus = await storage.updateJobStatus(id, data);
      res.json(jobStatus);
    } catch (error) {
      console.error("Error updating job status:", error);
      res.status(500).json({ message: "Failed to update job status" });
    }
  });

  app.delete('/api/job-statuses/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteJobStatus(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting job status:", error);
      res.status(500).json({ message: "Failed to delete job status" });
    }
  });

  // Status Notification Settings routes
  app.get('/api/status-notification-settings', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId (considers impersonation)
      const organizationId = (req as any).organizationId;
      const settings = await storage.getStatusNotificationSettings(organizationId);
      res.json(settings);
    } catch (error) {
      console.error("Error fetching status notification settings:", error);
      res.status(500).json({ message: "Failed to fetch status notification settings" });
    }
  });

  app.put('/api/status-notification-settings/:statusId', isAuthenticated, async (req, res) => {
    try {
      const { statusId } = req.params;
      const { emailNotificationEnabled, whatsappNotificationEnabled } = req.body;
      const setting = await storage.upsertStatusNotificationSetting(
        statusId, 
        emailNotificationEnabled, 
        whatsappNotificationEnabled
      );
      res.json(setting);
    } catch (error) {
      console.error("Error updating status notification setting:", error);
      res.status(500).json({ message: "Failed to update status notification setting" });
    }
  });

  // Send test email for notification preview
  app.post('/api/test-notification-email', isAuthenticated, async (req: any, res) => {
    try {
      const { email } = req.body;
      const userId = req.user?.id || (req.session as any).user?.id;
      
      if (!email) {
        return res.status(400).json({ message: "Email address is required" });
      }
      
      // Get current user info
      const user = await storage.getUser(userId);
      const organizationId = user?.organizationId;
      
      if (!organizationId) {
        return res.status(400).json({ message: "Organization ID required" });
      }
      
      const result = await emailService.sendTestEmail(email, organizationId);
      
      if (result.success) {
        res.json({ 
          message: "Email de teste enviado com sucesso!",
          recipient: email,
          messageId: result.messageId
        });
      } else {
        res.status(500).json({ 
          message: result.error || "Falha ao enviar email de teste" 
        });
      }
    } catch (error) {
      console.error("Error sending test email:", error);
      res.status(500).json({ message: "Falha ao enviar email de teste" });
    }
  });

  // Integration Settings routes
  app.get('/api/integration-settings', isAuthenticated, async (req, res) => {
    try {
      const { type } = req.query;
      
      // ChatGPT settings require super_admin role
      if (type === 'chatgpt') {
        const userId = req.user?.id || (req.session as any).user?.id;
        const user = await storage.getUser(userId);
        if (!user || user.role !== 'super_admin') {
          return res.status(403).json({ message: "Access denied. Super Admin required." });
        }
        
        // Get settings and decrypt sensitive fields for super admin
        const settings = await storage.getIntegrationSettings(type);
        const decryptedSettings = settings.map(setting => {
          if (setting.configKey === 'api_key' && setting.configValue) {
            try {
              const { decrypt } = require('./services/secretVault');
              return { ...setting, configValue: decrypt(setting.configValue) };
            } catch (e) {
              return setting;
            }
          }
          return setting;
        });
        return res.json(decryptedSettings);
      }
      
      const settings = await storage.getIntegrationSettings(type as string);
      res.json(settings);
    } catch (error) {
      console.error("Error fetching integration settings:", error);
      res.status(500).json({ message: "Failed to fetch integration settings" });
    }
  });

  app.post('/api/integration-settings', isAuthenticated, async (req, res) => {
    try {
      const { integrationType, configKey, configValue } = req.body;
      
      // ChatGPT settings require super_admin role and encryption
      if (integrationType === 'chatgpt') {
        const userId = req.user?.id || (req.session as any).user?.id;
        const user = await storage.getUser(userId);
        if (!user || user.role !== 'super_admin') {
          return res.status(403).json({ message: "Access denied. Super Admin required." });
        }
        
        // Encrypt sensitive fields (api_key)
        let valueToSave = configValue;
        if (configKey === 'api_key' && configValue) {
          const { encrypt } = require('./services/secretVault');
          valueToSave = encrypt(configValue);
        }
        
        const setting = await storage.upsertIntegrationSetting(integrationType, configKey, valueToSave);
        return res.json(setting);
      }
      
      const setting = await storage.upsertIntegrationSetting(integrationType, configKey, configValue);
      res.json(setting);
    } catch (error) {
      console.error("Error saving integration setting:", error);
      res.status(500).json({ message: "Failed to save integration setting" });
    }
  });

  app.delete('/api/integration-settings/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteIntegrationSetting(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting integration setting:", error);
      res.status(500).json({ message: "Failed to delete integration setting" });
    }
  });

  // Email Settings API
  app.get('/api/email-settings', isAuthenticated, async (req, res) => {
    try {
      const sessionUser = req.user || (req.session as any).user;
      const user = await storage.getUser(sessionUser?.id);
      // Super admin can pass targetOrgId as query param to manage any org's settings
      let organizationId = (req as any).organizationId;
      if (user?.role === 'super_admin' && req.query.orgId) {
        organizationId = req.query.orgId as string;
      }
      
      if (!organizationId) {
        return res.status(400).json({ message: "Organization ID not found" });
      }

      const settings = await storage.getEmailSettings(organizationId);
      
      if (!settings) {
        return res.json(null);
      }

      res.json({
        ...settings,
        apiKeyCipher: settings.apiKeyCipher ? '***' : null,
        smtpPasswordCipher: settings.smtpPasswordCipher ? '***' : null,
        office365ClientSecretCipher: settings.office365ClientSecretCipher ? '***' : null,
      });
    } catch (error) {
      console.error("Error fetching email settings:", error);
      res.status(500).json({ message: "Failed to fetch email settings" });
    }
  });

  app.post('/api/email-settings', isAuthenticated, async (req, res) => {
    try {
      const sessionUser = req.user || (req.session as any).user;
      const user = await storage.getUser(sessionUser?.id);
      // Super admin can pass orgId in body to manage any org's settings
      let organizationId = (req as any).organizationId;
      if (user?.role === 'super_admin' && req.body.orgId) {
        organizationId = req.body.orgId as string;
      }
      
      if (!organizationId) {
        return res.status(400).json({ message: "Organization ID not found" });
      }

      // Validate input with Zod to prevent injection and ensure data integrity
      const emailSettingsSchema = z.object({
        orgId: z.string().optional(),
        provider: z.enum(['sendgrid', 'smtp', 'office365', 'azure']),
        fromEmail: z.string().email().max(255),
        fromName: z.string().max(100).optional().nullable(),
        replyTo: z.string().email().max(255).optional().nullable().or(z.literal('')),
        isActive: z.boolean().optional().nullable(),
        apiKey: z.string().max(500).optional().nullable(),
        smtpHost: z.string().max(255).optional().nullable(),
        smtpPort: z.number().int().min(1).max(65535).optional().nullable(),
        smtpUser: z.string().max(255).optional().nullable(),
        smtpPassword: z.string().max(500).optional().nullable(),
        smtpSecure: z.boolean().optional().nullable(),
        office365TenantId: z.string().uuid().optional().nullable().or(z.literal('')),
        office365ClientId: z.string().uuid().optional().nullable().or(z.literal('')),
        office365ClientSecret: z.string().max(500).optional().nullable(),
      });

      const validatedData = emailSettingsSchema.parse(req.body);

      const { 
        provider, fromEmail, fromName, replyTo, isActive,
        apiKey, smtpHost, smtpPort, smtpUser, smtpPassword, smtpSecure,
        office365TenantId, office365ClientId, office365ClientSecret
      } = validatedData;

      const updateData: any = {
        provider,
        fromEmail,
        fromName,
        replyTo,
        isActive: isActive ?? false,
      };

      if (provider === 'sendgrid' && apiKey) {
        updateData.apiKeyCipher = encrypt(apiKey);
      }

      if (provider === 'smtp') {
        updateData.smtpHost = smtpHost;
        updateData.smtpPort = smtpPort;
        updateData.smtpUser = smtpUser;
        updateData.smtpSecure = smtpSecure ?? false;
        if (smtpPassword) {
          updateData.smtpPasswordCipher = encrypt(smtpPassword);
        }
      }

      if (provider === 'office365') {
        updateData.office365TenantId = office365TenantId;
        updateData.office365ClientId = office365ClientId;
        console.log('[EMAIL-SAVE] Office365 - tenantId:', office365TenantId, 'clientId:', office365ClientId, 'secretProvided:', !!office365ClientSecret, 'secretLength:', office365ClientSecret?.length || 0);
        if (office365ClientSecret) {
          updateData.office365ClientSecretCipher = encrypt(office365ClientSecret);
          console.log('[EMAIL-SAVE] Office365 client secret encrypted and will be saved');
        } else {
          console.log('[EMAIL-SAVE] Office365 client secret NOT provided - keeping existing');
        }
      }

      if (provider === 'azure' && apiKey) {
        updateData.apiKeyCipher = encrypt(apiKey);
      }

      const settings = await storage.upsertEmailSettings(organizationId, updateData);

      res.json({
        ...settings,
        apiKeyCipher: settings.apiKeyCipher ? '***' : null,
        smtpPasswordCipher: settings.smtpPasswordCipher ? '***' : null,
        office365ClientSecretCipher: settings.office365ClientSecretCipher ? '***' : null,
      });
    } catch (error) {
      console.error("Error saving email settings:", error);
      res.status(500).json({ message: "Failed to save email settings" });
    }
  });

  app.post('/api/email-settings/test-connection', isAuthenticated, async (req, res) => {
    try {
      const sessionUser = req.user || (req.session as any).user;
      const user = await storage.getUser(sessionUser?.id);
      let organizationId = (req as any).organizationId;
      if (user?.role === 'super_admin' && req.body.orgId) {
        organizationId = req.body.orgId as string;
      }
      
      if (!organizationId) {
        return res.status(400).json({ message: "Organization ID not found" });
      }

      const settings = await storage.getEmailSettings(organizationId);
      
      if (!settings) {
        return res.status(400).json({ success: false, message: "Email settings not configured" });
      }

      const result = await emailService.testConnection(organizationId);

      await storage.updateEmailSettingsTestStatus(organizationId, result.success, result.error);

      res.json(result);
    } catch (error) {
      console.error("Error testing email connection:", error);
      res.status(500).json({ success: false, message: "Failed to test connection" });
    }
  });

  app.post('/api/email-settings/send-test', isAuthenticated, async (req, res) => {
    try {
      const userId = req.user?.id || (req.session as any).user?.id;
      const user = await storage.getUser(userId);
      let organizationId = (req as any).organizationId;
      if (user?.role === 'super_admin' && req.body.orgId) {
        organizationId = req.body.orgId as string;
      }
      
      if (!organizationId) {
        return res.status(400).json({ message: "Organization ID not found" });
      }

      const { recipientEmail, testType } = req.body;
      
      if (!recipientEmail) {
        return res.status(400).json({ success: false, message: "Recipient email is required" });
      }

      if (testType === 'approval') {
        const result = await emailService.sendTestApprovalEmail(organizationId, recipientEmail, user?.firstName || 'Usuário');
        res.json(result);
      } else {
        const result = await emailService.sendTestEmail(organizationId, recipientEmail);
        res.json(result);
      }
    } catch (error) {
      console.error("Error sending test email:", error);
      res.status(500).json({ success: false, message: "Failed to send test email" });
    }
  });

  // Organization Settings API (SLA, etc)
  app.get('/api/organization/settings', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      
      if (!organizationId) {
        return res.status(400).json({ message: "Organization ID not found" });
      }

      const organization = await storage.getOrganization(organizationId);
      
      if (!organization) {
        return res.status(404).json({ message: "Organization not found" });
      }

      res.json({
        id: organization.id,
        name: organization.name,
        defaultSlaLimit: organization.defaultSlaLimit || 14,
        kanbanCardFields: organization.kanbanCardFields ? JSON.parse(organization.kanbanCardFields) : null,
        kanbanModalFields: (organization as any).kanbanModalFields ? JSON.parse((organization as any).kanbanModalFields) : null,
        kanbanRequiredFields: (organization as any).kanbanRequiredFields ? JSON.parse((organization as any).kanbanRequiredFields) : null,
        dpKanbanAllowedStatuses: (organization as any).dpKanbanAllowedStatuses ? JSON.parse((organization as any).dpKanbanAllowedStatuses) : null,
      });
    } catch (error) {
      console.error("Error fetching organization settings:", error);
      res.status(500).json({ message: "Failed to fetch organization settings" });
    }
  });

  app.put('/api/organization/settings', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      
      if (!organizationId) {
        return res.status(400).json({ message: "Organization ID not found" });
      }

      const { defaultSlaLimit, kanbanCardFields, kanbanModalFields, kanbanRequiredFields, dpKanbanAllowedStatuses } = req.body;
      
      if (defaultSlaLimit !== undefined && (typeof defaultSlaLimit !== 'number' || defaultSlaLimit < 1 || defaultSlaLimit > 365)) {
        return res.status(400).json({ message: "SLA deve ser um número entre 1 e 365 dias" });
      }

      const updateData: any = {};
      if (defaultSlaLimit !== undefined) updateData.defaultSlaLimit = defaultSlaLimit;
      if (kanbanCardFields !== undefined) updateData.kanbanCardFields = JSON.stringify(kanbanCardFields);
      if (kanbanModalFields !== undefined) updateData.kanbanModalFields = JSON.stringify(kanbanModalFields);
      if (kanbanRequiredFields !== undefined) updateData.kanbanRequiredFields = JSON.stringify(kanbanRequiredFields);
      if (dpKanbanAllowedStatuses !== undefined) updateData.dpKanbanAllowedStatuses = dpKanbanAllowedStatuses === null ? null : JSON.stringify(dpKanbanAllowedStatuses);

      const updatedOrg = await storage.updateOrganization(organizationId, updateData);
      
      res.json({
        id: updatedOrg.id,
        name: updatedOrg.name,
        defaultSlaLimit: updatedOrg.defaultSlaLimit || 14,
        kanbanCardFields: updatedOrg.kanbanCardFields ? JSON.parse(updatedOrg.kanbanCardFields) : null,
        kanbanModalFields: (updatedOrg as any).kanbanModalFields ? JSON.parse((updatedOrg as any).kanbanModalFields) : null,
        kanbanRequiredFields: (updatedOrg as any).kanbanRequiredFields ? JSON.parse((updatedOrg as any).kanbanRequiredFields) : null,
        dpKanbanAllowedStatuses: (updatedOrg as any).dpKanbanAllowedStatuses ? JSON.parse((updatedOrg as any).dpKanbanAllowedStatuses) : null,
      });
    } catch (error) {
      console.error("Error updating organization settings:", error);
      res.status(500).json({ message: "Failed to update organization settings" });
    }
  });

  // Senior Integration routes
  app.get('/api/senior-integration/settings', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      
      if (!organizationId) {
        return res.status(400).json({ message: "Organization ID not found" });
      }

      const settings = await storage.getSeniorIntegrationSettings(organizationId);
      
      if (!settings) {
        return res.json(null);
      }

      // Decrypt for display (creates new object, doesn't mutate original)
      const { apiUrl: decryptedUrl } = decryptSeniorCredentials(settings);
      
      // Return response object with decrypted URL but masked API key
      res.json({
        ...settings,
        apiUrl: decryptedUrl,
        apiKey: '***', // Always mask the API key for security
      });
    } catch (error) {
      console.error("Error fetching Senior integration settings:", error);
      res.status(500).json({ message: "Failed to fetch Senior integration settings" });
    }
  });

  app.post('/api/senior-integration/settings', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      
      if (!organizationId) {
        return res.status(400).json({ message: "Organization ID not found" });
      }

      const { apiUrl, apiKey, isActive, autoSync, syncInterval } = req.body;

      if (!apiUrl || !apiKey) {
        return res.status(400).json({ message: "API URL and API Key are required" });
      }

      // Storage layer handles encryption automatically
      const settings = await storage.createOrUpdateSeniorIntegrationSettings(organizationId, {
        apiUrl,
        apiKey,
        isActive: isActive ?? true,
        autoSync: autoSync ?? false,
        syncInterval: syncInterval ?? 60,
      });

      // Decrypt for display and mask API key
      const { apiUrl: decryptedUrl } = decryptSeniorCredentials(settings);
      res.json({
        ...settings,
        apiUrl: decryptedUrl,
        apiKey: '***', // Always mask the API key for security
      });
    } catch (error) {
      console.error("Error saving Senior integration settings:", error);
      res.status(500).json({ message: "Failed to save Senior integration settings" });
    }
  });

  app.post('/api/senior-integration/test-connection', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      
      if (!organizationId) {
        return res.status(400).json({ message: "Organization ID not found" });
      }

      const settings = await storage.getSeniorIntegrationSettings(organizationId);
      
      if (!settings || !settings.isActive) {
        return res.status(400).json({ 
          success: false, 
          error: "Integração Senior não está configurada ou ativa" 
        });
      }

      // Decrypt sensitive data for API calls
      const { apiUrl, apiKey } = decryptSeniorCredentials(settings);

      // Test health endpoint
      const healthResponse = await fetch(`${apiUrl}/health`, {
        headers: {
          'x-api-key': apiKey,
        },
      });

      if (!healthResponse.ok) {
        return res.json({
          success: false,
          error: `API retornou status ${healthResponse.status}`,
        });
      }

      const healthData = await healthResponse.json();

      // Test tables endpoint
      const tablesResponse = await fetch(`${apiUrl}/tables`, {
        headers: {
          'x-api-key': apiKey,
        },
      });

      let tablesCount = 0;
      if (tablesResponse.ok) {
        const tablesData = await tablesResponse.json();
        tablesCount = tablesData.tables?.length || 0;
      }

      // Test employees count
      const employeesResponse = await fetch(`${apiUrl}/query`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
        },
        body: JSON.stringify({
          query: "SELECT COUNT(*) as total FROM funcionarios WHERE sitafa = 'A'"
        }),
      });

      let employeesCount = 0;
      if (employeesResponse.ok) {
        const employeesData = await employeesResponse.json();
        employeesCount = employeesData.data?.[0]?.total || 0;
      }

      res.json({
        success: true,
        health: healthData,
        tablesCount,
        employeesCount,
      });

    } catch (error) {
      console.error("Error testing Senior connection:", error);
      res.json({
        success: false,
        error: error instanceof Error ? error.message : "Erro desconhecido ao testar conexão",
      });
    }
  });

  app.post('/api/senior-integration/sync', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      
      if (!organizationId) {
        return res.status(400).json({ message: "Organization ID not found" });
      }

      const settings = await storage.getSeniorIntegrationSettings(organizationId);
      
      if (!settings || !settings.isActive) {
        return res.status(400).json({ 
          success: false, 
          error: "Integração Senior não está configurada ou ativa" 
        });
      }

      // Decrypt credentials
      const { apiUrl, apiKey } = decryptSeniorCredentials(settings);

      // Sync employees
      const employeesResponse = await fetch(`${apiUrl}/query`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
        },
        body: JSON.stringify({
          query: "SELECT * FROM funcionarios WHERE sitafa = 'A'"
        }),
      });

      if (!employeesResponse.ok) {
        throw new Error(`Falha ao buscar funcionários: ${employeesResponse.status}`);
      }

      const employeesData = await employeesResponse.json();
      const employeesCount = employeesData.data?.length || 0;

      // Update last sync info
      await storage.updateSeniorIntegrationSyncStatus(
        organizationId, 
        'success', 
        `Sincronizados ${employeesCount} colaboradores`,
        null
      );

      res.json({
        success: true,
        message: `Sincronização concluída com sucesso! ${employeesCount} colaboradores atualizados.`,
        employeesCount,
      });

    } catch (error) {
      console.error("Error syncing Senior data:", error);
      
      const errorMessage = error instanceof Error ? error.message : "Erro desconhecido";
      
      // Update last sync with error
      try {
        const orgId = (req as any).organizationId;
        if (orgId) {
          await storage.updateSeniorIntegrationSyncStatus(
            orgId, 
            'error', 
            null,
            errorMessage
          );
        }
      } catch (updateError) {
        console.error("Error updating sync status:", updateError);
      }

      res.json({
        success: false,
        error: errorMessage,
      });
    }
  });

  app.get('/api/senior-integration/tables', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      
      if (!organizationId) {
        return res.status(400).json({ message: "Organization ID not found" });
      }

      const settings = await storage.getSeniorIntegrationSettings(organizationId);
      
      if (!settings || !settings.isActive) {
        return res.status(400).json({ 
          success: false, 
          error: "Integração Senior não está configurada ou ativa" 
        });
      }

      // Decrypt credentials
      const { apiUrl, apiKey } = decryptSeniorCredentials(settings);

      const tablesResponse = await fetch(`${apiUrl}/tables`, {
        headers: {
          'x-api-key': apiKey,
        },
      });

      if (!tablesResponse.ok) {
        throw new Error(`Falha ao buscar tabelas: ${tablesResponse.status}`);
      }

      const tablesData = await tablesResponse.json();
      res.json({
        success: true,
        tables: tablesData.tables || tablesData || [],
      });

    } catch (error) {
      console.error("Error fetching Senior tables:", error);
      res.status(500).json({ 
        success: false,
        message: error instanceof Error ? error.message : "Erro ao buscar tabelas" 
      });
    }
  });

  app.post('/api/senior-integration/query', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      
      if (!organizationId) {
        return res.status(400).json({ message: "Organization ID not found" });
      }

      const settings = await storage.getSeniorIntegrationSettings(organizationId);
      
      if (!settings || !settings.isActive) {
        return res.status(400).json({ 
          success: false, 
          error: "Integração Senior não está configurada ou ativa" 
        });
      }

      const { query, sqlText } = req.body;
      const sql = sqlText || query;

      if (!sql) {
        return res.status(400).json({ message: "SQL query is required" });
      }

      // Decrypt credentials
      const { apiUrl, apiKey } = decryptSeniorCredentials(settings);

      const queryResponse = await fetch(`${apiUrl}/query`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
        },
        body: JSON.stringify({ sqlText: sql }),
      });

      if (!queryResponse.ok) {
        throw new Error(`Query falhou: ${queryResponse.status}`);
      }

      const data = await queryResponse.json();
      res.json(data);

    } catch (error) {
      console.error("Error executing Senior query:", error);
      res.status(500).json({ 
        success: false,
        message: error instanceof Error ? error.message : "Erro ao executar query" 
      });
    }
  });

  // Import companies from Senior r030emp table
  app.post('/api/senior-integration/import-companies', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      
      if (!organizationId) {
        return res.status(400).json({ message: "Organization ID not found" });
      }

      const settings = await storage.getSeniorIntegrationSettings(organizationId);
      
      if (!settings || !settings.isActive) {
        return res.status(400).json({ 
          success: false, 
          error: "Integração Senior não está configurada ou ativa" 
        });
      }

      // Decrypt credentials
      const { apiUrl, apiKey } = decryptSeniorCredentials(settings);

      // Query to fetch companies from r030emp
      // EXCEÇÃO: Se seniorCompanyCode estiver configurado (ex: Telos), filtra apenas por essa empresa
      let companiesQuery = 'SELECT numemp, nomemp, apeemp, sigemp, numtel, numfax, dddtel, dditel FROM r030emp';
      if (settings.seniorCompanyCode) {
        companiesQuery += ` WHERE numemp = ${settings.seniorCompanyCode}`;
        console.log(`[Companies Sync] Filtering by company code: ${settings.seniorCompanyCode} for org: ${organizationId}`);
      } else {
        console.log(`[Companies Sync] No filter, importing all companies for org: ${organizationId}`);
      }
      companiesQuery += ' ORDER BY numemp';
      console.log(`[Companies Sync] Query: ${companiesQuery}`);
      
      const queryResponse = await fetch(`${apiUrl}/query`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
        },
        body: JSON.stringify({ 
          sqlText: companiesQuery 
        }),
      });

      if (!queryResponse.ok) {
        throw new Error(`Query falhou: ${queryResponse.status}`);
      }

      const seniorCompanies = await queryResponse.json();
      console.log(`[Companies Sync] Response from Senior API: ${JSON.stringify(seniorCompanies).substring(0, 500)}`);

      if (!Array.isArray(seniorCompanies) || seniorCompanies.length === 0) {
        console.log(`[Companies Sync] No companies found or invalid response`);
        return res.json({ 
          success: true, 
          imported: 0,
          skipped: 0,
          message: "Nenhuma empresa encontrada na tabela r030emp" 
        });
      }
      
      console.log(`[Companies Sync] Found ${seniorCompanies.length} companies to import`);

      let imported = 0;
      let skipped = 0;
      const errors: string[] = [];

      // Import each company
      for (const seniorCompany of seniorCompanies) {
        try {
          // Check if company already exists in our system (filter by organization)
          const existingCompanies = await storage.getCompanies(organizationId);
          const exists = existingCompanies.some(c => 
            c.name === seniorCompany.nomemp || 
            (c as any).seniorId === seniorCompany.numemp.toString()
          );

          if (exists) {
            skipped++;
            continue;
          }

          // Format phone number
          let phone = '';
          if (seniorCompany.numtel) {
            const ddd = seniorCompany.dddtel || seniorCompany.dditel || '';
            phone = ddd ? `(${ddd}) ${seniorCompany.numtel}` : seniorCompany.numtel;
          }

          // Create company in our system
          const companyData = {
            organizationId: organizationId,
            name: seniorCompany.nomemp || `Empresa ${seniorCompany.numemp}`,
            phone: phone,
            description: seniorCompany.apeemp || '',
            seniorId: seniorCompany.numemp.toString(),
            importedFromSenior: true,
            lastSyncedAt: new Date(),
          };

          await storage.createCompany(companyData);
          imported++;

        } catch (error) {
          console.error(`Error importing company ${seniorCompany.nomemp}:`, error);
          errors.push(`${seniorCompany.nomemp}: ${error instanceof Error ? error.message : 'Erro desconhecido'}`);
        }
      }

      res.json({
        success: true,
        imported,
        skipped,
        total: seniorCompanies.length,
        errors: errors.length > 0 ? errors : undefined,
        message: `Importação concluída: ${imported} empresas importadas, ${skipped} já existentes`
      });

    } catch (error) {
      console.error("Error importing companies from Senior:", error);
      res.status(500).json({ 
        success: false,
        message: error instanceof Error ? error.message : "Erro ao importar empresas" 
      });
    }
  });

  // Import cost centers from Senior r018ccu table
  app.post('/api/senior-integration/import-cost-centers', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      
      if (!organizationId) {
        console.error('[Cost Centers Sync] organizationId not found in request');
        return res.status(400).json({ message: "Organization ID not found" });
      }
      
      console.log('[Cost Centers Sync] Starting import for organization:', organizationId);

      const settings = await storage.getSeniorIntegrationSettings(organizationId);
      
      if (!settings || !settings.isActive) {
        return res.status(400).json({ 
          success: false, 
          error: "Integração Senior não está configurada ou ativa" 
        });
      }

      // DEBUG: Temporarily disabled 24-hour cache to force sync
      // Check if we already synced cost centers in the last 24 hours
      /*
      if (settings.lastSyncAt) {
        const lastSyncDate = new Date(settings.lastSyncAt);
        const now = new Date();
        const hoursSinceLastSync = (now.getTime() - lastSyncDate.getTime()) / (1000 * 60 * 60);
        
        if (hoursSinceLastSync < 24) {
          // Return cached data instead of syncing
          const existingCostCenters = await storage.getCostCenters();
          return res.json({
            success: true,
            cached: true,
            hoursSinceLastSync: Math.round(hoursSinceLastSync * 10) / 10,
            imported: 0,
            updated: 0,
            skipped: existingCostCenters.length,
            total: existingCostCenters.length,
            message: `Centros de custo em cache (sincronizados há ${Math.round(hoursSinceLastSync)} hora(s). Próxima sincronização disponível em ${(24 - hoursSinceLastSync).toFixed(1)} hora(s))`
          });
        }
      }
      */

      // Create Senior integration service with decrypted credentials
      const { createSeniorIntegrationService } = await import('./services/seniorIntegration');
      const { apiUrl, apiKey } = decryptSeniorCredentials(settings);
      const seniorService = createSeniorIntegrationService({
        apiUrl,
        apiKey,
      });

      // Get all companies from our system to map numemp -> company ID (filter by organization)
      const companies = await storage.getCompanies(organizationId);
      const companyMap = new Map<string, string>();
      companies.forEach(company => {
        if ((company as any).seniorId) {
          companyMap.set((company as any).seniorId, company.id);
        }
      });

      // Get all divisions to map code -> division ID (filter by organization)
      const allDivisions = await storage.getDivisions(organizationId);
      const divisionMap = new Map<string, string>();
      allDivisions.forEach(division => {
        if (division.code) {
          divisionMap.set(division.code.toString(), division.id);
        }
      });

      // Query to fetch ALL cost centers from r018ccu (no company filter - imports everything from Senior)
      const costCenterQuery = `SELECT numemp, codccu, nomccu, usu_coddiv FROM r018ccu ORDER BY numemp, codccu`;
      console.log(`[Cost Centers Sync] Query: ${costCenterQuery}`);
      
      const seniorCostCenters = await seniorService.executeQuery<{
        numemp: number;
        codccu: string;
        nomccu: string;
        usu_coddiv: number | null;
      }>(costCenterQuery);
      
      console.log(`[Cost Centers Sync] Found ${seniorCostCenters.length} cost centers from Senior`);

      if (!Array.isArray(seniorCostCenters) || seniorCostCenters.length === 0) {
        return res.json({ 
          success: true, 
          imported: 0,
          updated: 0,
          skipped: 0,
          message: "Nenhum centro de custo encontrado na tabela r018ccu" 
        });
      }

      // DEBUG: Log cost centers containing "PROTEGE" or "ADM MATRIZ"
      const debugCenters = seniorCostCenters.filter((cc: any) => 
        (cc.nomccu && (cc.nomccu.toUpperCase().includes('PROTEGE') || cc.nomccu.toUpperCase().includes('ADM MATRIZ')))
      );
      console.log(`[Cost Centers Sync] DEBUG - Found ${debugCenters.length} centers with PROTEGE or ADM MATRIZ:`, JSON.stringify(debugCenters, null, 2));
      console.log(`[Cost Centers Sync] Total centers from Senior API: ${seniorCostCenters.length}`);

      // Load existing cost centers once and create lookup maps (filter by organization)
      // Use CODE as the unique identifier (it's unique in Senior)
      const existingCostCenters = await storage.getCostCenters(organizationId);
      const existingByCodeMap = new Map<string, any>();
      const existingByNameMap = new Map<string, any>();
      existingCostCenters.forEach(cc => {
        if (cc.code) {
          existingByCodeMap.set(cc.code.toUpperCase().trim(), cc);
        }
        if (cc.name) {
          existingByNameMap.set(cc.name.toUpperCase().trim(), cc);
        }
      });

      let imported = 0;
      let updated = 0;
      let skipped = 0;
      let withDivision = 0;
      let withoutDivision = 0;
      const errors: string[] = [];

      // Import each cost center
      for (const seniorCC of seniorCostCenters) {
        try {
          // Find the corresponding company in our system
          const companyId = companyMap.get(seniorCC.numemp.toString());
          
          if (!companyId) {
            errors.push(`Centro de custo ${seniorCC.codccu}: Empresa ${seniorCC.numemp} não encontrada no sistema`);
            skipped++;
            continue;
          }

          // Find division if usu_coddiv is set
          let divisionId: string | null = null;
          if (seniorCC.usu_coddiv && seniorCC.usu_coddiv !== 0) {
            const foundDivisionId = divisionMap.get(seniorCC.usu_coddiv.toString());
            if (foundDivisionId) {
              divisionId = foundDivisionId;
              withDivision++;
            }
          }

          if (!divisionId) {
            withoutDivision++;
          }

          // Check if cost center already exists by CODE or by NAME
          const codeKey = seniorCC.codccu.toUpperCase().trim();
          const nameKey = (seniorCC.nomccu || '').toUpperCase().trim();
          const existingByCode = existingByCodeMap.get(codeKey);
          const existingByName = existingByNameMap.get(nameKey);
          const existing = existingByCode || existingByName;

          // Get proper name - fallback to code if name is empty or only spaces
          const ccName = (seniorCC.nomccu && seniorCC.nomccu.trim()) 
            ? seniorCC.nomccu.trim() 
            : `Centro de Custo ${seniorCC.codccu}`;

          if (existing) {
            // Update existing cost center with new data
            await db.update(costCenters)
              .set({
                name: ccName,
                code: seniorCC.codccu,
                companyId: companyId,
                divisionId: divisionId,
                organizationId: organizationId,
                seniorId: seniorCC.codccu,
                importedFromSenior: true,
                lastSyncedAt: new Date(),
              })
              .where(eq(costCenters.id, existing.id));
            updated++;
          } else {
            // Create cost center in our system
            await db.insert(costCenters).values({
              name: ccName,
              code: seniorCC.codccu,
              companyId: companyId,
              organizationId: organizationId,
              divisionId: divisionId,
              seniorId: seniorCC.codccu,
              importedFromSenior: true,
              lastSyncedAt: new Date(),
            });
            imported++;
            
            // Add to maps to prevent duplicates in same batch
            existingByCodeMap.set(codeKey, { id: 'new' });
            existingByNameMap.set(nameKey, { id: 'new' });
          }

        } catch (error) {
          console.error(`Error importing cost center ${seniorCC.codccu}:`, error);
          errors.push(`${seniorCC.codccu}: ${error instanceof Error ? error.message : 'Erro desconhecido'}`);
        }
      }

      res.json({
        success: true,
        imported,
        updated,
        skipped,
        withDivision,
        withoutDivision,
        total: seniorCostCenters.length,
        errors: errors.length > 0 ? errors : undefined,
        message: `Importação concluída: ${imported} importados, ${updated} atualizados, ${withDivision} com divisão, ${withoutDivision} sem divisão`
      });

    } catch (error) {
      console.error("Error importing cost centers from Senior:", error);
      res.status(500).json({ 
        success: false,
        message: error instanceof Error ? error.message : "Erro ao importar centros de custo" 
      });
    }
  });

  // Import divisions from Senior usu_tdivare table
  app.post('/api/senior-integration/import-divisions', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      
      if (!organizationId) {
        console.error('[Divisions Sync] organizationId not found');
        return res.status(400).json({ message: "Organization ID not found" });
      }
      
      // Store organizationId in a constant to ensure it's used consistently
      console.log('[Divisions Sync] Starting import for organization:', organizationId);

      const settings = await storage.getSeniorIntegrationSettings(organizationId);
      
      if (!settings || !settings.isActive) {
        return res.status(400).json({ 
          success: false, 
          error: "Integração Senior não está configurada ou ativa" 
        });
      }

      // Create Senior integration service with decrypted credentials
      const { createSeniorIntegrationService } = await import('./services/seniorIntegration');
      const { apiUrl, apiKey } = decryptSeniorCredentials(settings);
      const seniorService = createSeniorIntegrationService({
        apiUrl,
        apiKey,
      });

      // Query to fetch ALL divisions from Senior (no company filter)
      const divisionsQuery = `SELECT DISTINCT d.usu_coddiv, d.usu_desdiv 
        FROM usu_tdivare d 
        ORDER BY d.usu_coddiv`;
      console.log(`[Divisions Sync] Query: ${divisionsQuery}`);
      
      const seniorDivisions = await seniorService.executeQuery<{usu_coddiv: number; usu_desdiv: string}>(
        divisionsQuery
      );

      if (!Array.isArray(seniorDivisions) || seniorDivisions.length === 0) {
        return res.json({ 
          success: true, 
          imported: 0,
          skipped: 0,
          message: "Nenhuma divisão encontrada na tabela usu_tdivare" 
        });
      }

      // Load existing divisions once and create lookup map by code (filter by organization)
      const existingDivisions = await storage.getDivisions(organizationId);
      const divisionMap = new Map(existingDivisions.map(d => [d.code, d]));

      let imported = 0;
      let skipped = 0;
      let updated = 0;
      const errors: string[] = [];

      // Import each division
      for (const seniorDiv of seniorDivisions) {
        try {
          const existing = divisionMap.get(seniorDiv.usu_coddiv);

          if (existing) {
            // Update name if changed
            if (existing.name !== seniorDiv.usu_desdiv) {
              await storage.updateDivisionName(existing.id, seniorDiv.usu_desdiv);
              updated++;
            } else {
              skipped++;
            }
            continue;
          }

          // Create division in our system with organizationId
          console.log('[Divisions Sync] Creating division:', seniorDiv.usu_coddiv, 'with organizationId:', organizationId);
          await storage.createDivision({
            code: seniorDiv.usu_coddiv,
            name: seniorDiv.usu_desdiv,
            isActive: true,
            organizationId: organizationId,
          });
          imported++;

        } catch (error) {
          console.error(`Error importing division ${seniorDiv.usu_coddiv}:`, error);
          errors.push(`${seniorDiv.usu_coddiv}: ${error instanceof Error ? error.message : 'Erro desconhecido'}`);
        }
      }

      res.json({
        success: true,
        imported,
        updated,
        skipped,
        total: seniorDivisions.length,
        errors: errors.length > 0 ? errors : undefined,
        message: `Importação concluída: ${imported} divisões importadas, ${updated} atualizadas, ${skipped} já existentes`
      });

    } catch (error) {
      console.error("Error importing divisions from Senior:", error);
      res.status(500).json({ 
        success: false,
        message: error instanceof Error ? error.message : "Erro ao importar divisões" 
      });
    }
  });

  // Get professions from Senior API (real-time)
  app.get('/api/senior-integration/professions', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      
      if (!organizationId) {
        return res.status(400).json({ message: "Organization ID not found" });
      }

      const settings = await storage.getSeniorIntegrationSettings(organizationId);
      
      if (!settings || !settings.isActive) {
        return res.status(400).json({ 
          success: false, 
          error: "Integração Senior não está configurada ou ativa" 
        });
      }

      // Create Senior integration service with decrypted credentials
      const { createSeniorIntegrationService } = await import('./services/seniorIntegration');
      const { apiUrl, apiKey } = decryptSeniorCredentials(settings);
      const seniorService = createSeniorIntegrationService({
        apiUrl,
        apiKey,
      });

      // Query to fetch ALL professions from Senior (no company filter)
      const professionsQuery = `SELECT estcar, codcar, titcar, codcb2 FROM r024car ORDER BY titcar`;
      console.log(`[Professions GET] Query: ${professionsQuery}`);
      
      const seniorProfessions = await seniorService.executeQuery<{
        estcar: number;
        codcar: string;
        titcar: string;
        codcb2: string;
      }>(professionsQuery);
      
      console.log(`[Professions GET] Found ${seniorProfessions.length} professions from Senior`);

      if (!Array.isArray(seniorProfessions)) {
        return res.json([]);
      }

      // Transform to match our Profession interface
      const professions = seniorProfessions.map(p => ({
        id: `${p.estcar}-${p.codcar}`,
        name: p.titcar,
        cboCode: p.codcb2 || null,
        category: null,
        description: null,
        seniorId: `${p.estcar}-${p.codcar}`,
        seniorEstablishment: p.estcar.toString(),
        importedFromSenior: true,
        isActive: true,
        lastSyncedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }));

      res.json(professions);

    } catch (error) {
      console.error("Error fetching professions from Senior:", error);
      res.status(500).json({ 
        success: false,
        message: error instanceof Error ? error.message : "Erro ao buscar profissões da Senior HCM" 
      });
    }
  });

  // Import professions from Senior r024car table
  app.post('/api/senior-integration/import-professions', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      
      if (!organizationId) {
        return res.status(400).json({ message: "Organization ID not found" });
      }

      const settings = await storage.getSeniorIntegrationSettings(organizationId);
      
      if (!settings || !settings.isActive) {
        return res.status(400).json({ 
          success: false, 
          error: "Integração Senior não está configurada ou ativa" 
        });
      }

      // Create Senior integration service with decrypted credentials
      const { createSeniorIntegrationService } = await import('./services/seniorIntegration');
      const { apiUrl, apiKey } = decryptSeniorCredentials(settings);
      const seniorService = createSeniorIntegrationService({
        apiUrl,
        apiKey,
      });

      // Query to fetch ALL professions from Senior (no company filter)
      const professionsQuery = `SELECT estcar, codcar, titcar, codcb2 FROM r024car ORDER BY titcar`;
      console.log(`[Professions Sync] Query: ${professionsQuery}`);
      
      const seniorProfessions = await seniorService.executeQuery<{
        estcar: number;
        codcar: string;
        titcar: string;
        codcb2: string;
      }>(professionsQuery);
      
      console.log(`[Professions Sync] Found ${seniorProfessions.length} professions from Senior`);

      if (!Array.isArray(seniorProfessions) || seniorProfessions.length === 0) {
        return res.json({ 
          success: true, 
          imported: 0,
          skipped: 0,
          message: "Nenhuma profissão encontrada na tabela r024car" 
        });
      }

      // Load existing professions once and create lookup maps by senior_id AND by name (filter by organization)
      const existingProfessions = await storage.getProfessions(organizationId);
      const professionBySeniorIdMap = new Map(
        existingProfessions
          .filter(p => p.seniorId)
          .map(p => [p.seniorId, p])
      );
      const professionByNameMap = new Map(
        existingProfessions.map(p => [p.name.toUpperCase().trim(), p])
      );

      let imported = 0;
      let skipped = 0;
      let updated = 0;
      const errors: string[] = [];

      // Import each profession
      for (const seniorProf of seniorProfessions) {
        try {
          const seniorId = `${seniorProf.estcar}-${seniorProf.codcar}`;
          const profName = seniorProf.titcar.toUpperCase().trim();
          
          // Check by seniorId first, then by name to avoid duplicates
          const existingBySeniorId = professionBySeniorIdMap.get(seniorId);
          const existingByName = professionByNameMap.get(profName);
          const existing = existingBySeniorId || existingByName;

          if (existing) {
            // Update seniorId and cboCode if needed
            if (existing.name !== seniorProf.titcar || existing.cboCode !== seniorProf.codcb2 || !existing.seniorId) {
              await storage.updateProfession(existing.id, {
                name: seniorProf.titcar,
                cboCode: seniorProf.codcb2 || undefined,
                seniorId: seniorId,
                seniorEstablishment: seniorProf.estcar.toString(),
                lastSyncedAt: new Date(),
              });
              updated++;
            } else {
              skipped++;
            }
            continue;
          }

          // Create profession in our system
          await storage.createProfession({
            organizationId,
            name: seniorProf.titcar,
            cboCode: seniorProf.codcb2 || undefined,
            seniorId: seniorId,
            seniorEstablishment: seniorProf.estcar.toString(),
            importedFromSenior: true,
            lastSyncedAt: new Date(),
            isActive: true,
          });
          imported++;
          
          // Add to name map to prevent duplicates in same batch
          professionByNameMap.set(profName, { id: 'new', name: seniorProf.titcar } as any);

        } catch (error) {
          console.error(`Error importing profession ${seniorProf.titcar}:`, error);
          errors.push(`${seniorProf.titcar}: ${error instanceof Error ? error.message : 'Erro desconhecido'}`);
        }
      }

      res.json({
        success: true,
        imported,
        updated,
        skipped,
        total: seniorProfessions.length,
        errors: errors.length > 0 ? errors : undefined,
        message: `Importação concluída: ${imported} profissões importadas, ${updated} atualizadas, ${skipped} já existentes`
      });

    } catch (error) {
      console.error("Error importing professions from Senior:", error);
      res.status(500).json({ 
        success: false,
        message: error instanceof Error ? error.message : "Erro ao importar profissões" 
      });
    }
  });

  // Import work scales from Senior r034esc table
  app.post('/api/senior-integration/import-work-scales', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      
      if (!organizationId) {
        return res.status(400).json({ message: "Organization ID not found" });
      }

      const settings = await storage.getSeniorIntegrationSettings(organizationId);
      
      if (!settings || !settings.isActive) {
        return res.status(400).json({ 
          success: false, 
          error: "Integração Senior não está configurada ou ativa" 
        });
      }

      // Create Senior integration service with decrypted credentials
      const { createSeniorIntegrationService } = await import('./services/seniorIntegration');
      const { apiUrl, apiKey } = decryptSeniorCredentials(settings);
      const seniorService = createSeniorIntegrationService({
        apiUrl,
        apiKey,
      });

      // Query to fetch all work scales from R006ESC (tabela de escalas no Senior)
      const seniorWorkScales = await seniorService.executeQuery<{
        codesc: string;
        nomesc: string;
      }>(
        'SELECT codesc, nomesc FROM R006ESC ORDER BY nomesc'
      );

      if (!Array.isArray(seniorWorkScales) || seniorWorkScales.length === 0) {
        return res.json({ 
          success: true, 
          imported: 0,
          skipped: 0,
          message: "Nenhuma escala de trabalho encontrada na tabela R006ESC" 
        });
      }

      // Load existing work scales and create lookup map by normalized name (filter by organization)
      const existingWorkScales = await storage.getWorkScales(false, organizationId);
      const workScaleMap = new Map(
        existingWorkScales.map(ws => [ws.name.toUpperCase().trim(), ws])
      );

      let imported = 0;
      let skipped = 0;
      let updated = 0;
      const errors: string[] = [];

      // Import each work scale
      for (const seniorScale of seniorWorkScales) {
        try {
          const scaleName = seniorScale.nomesc.trim();
          const normalizedName = scaleName.toUpperCase();
          const existing = workScaleMap.get(normalizedName);

          if (existing) {
            // Already exists, skip
            skipped++;
            continue;
          }

          // Create work scale in our system (without times for now)
          await storage.createWorkScale({
            organizationId,
            name: scaleName,
            isActive: true,
          });
          imported++;
          
          // Add to map to prevent duplicates in same batch
          workScaleMap.set(normalizedName, { id: 'new', name: scaleName } as any);

        } catch (error) {
          console.error(`Error importing work scale ${seniorScale.nomesc}:`, error);
          errors.push(`${seniorScale.nomesc}: ${error instanceof Error ? error.message : 'Erro desconhecido'}`);
        }
      }

      res.json({
        success: true,
        imported,
        updated,
        skipped,
        total: seniorWorkScales.length,
        errors: errors.length > 0 ? errors : undefined,
        message: `Importação concluída: ${imported} escalas importadas, ${updated} atualizadas, ${skipped} já existentes`
      });

    } catch (error) {
      console.error("Error importing work scales from Senior:", error);
      res.status(500).json({ 
        success: false,
        message: error instanceof Error ? error.message : "Erro ao importar escalas de trabalho" 
      });
    }
  });

  // System Settings routes
  app.get('/api/settings', isAuthenticated, async (req, res) => {
    try {
      const settings = await storage.getSystemSettings();
      res.json(settings);
    } catch (error) {
      console.error("Error fetching system settings:", error);
      res.status(500).json({ message: "Failed to fetch system settings" });
    }
  });

  app.post('/api/settings/ai-config', isAuthenticated, async (req: any, res) => {
    try {
      const user = req.session?.user || req.user;
      if (user?.role !== 'super_admin') {
        return res.status(403).json({ message: "Only super admin can configure AI settings" });
      }
      const { provider, apiKey, model } = req.body;
      if (!apiKey) return res.status(400).json({ message: "API key is required" });

      const providerKey = provider || 'openai';

      let encryptedKey = apiKey;
      try {
        if (!isEncrypted(apiKey)) {
          encryptedKey = encrypt(apiKey);
        }
      } catch (e) {
        console.error("Error encrypting API key:", e);
      }

      const providerLabels: Record<string, string> = {
        openai: 'OpenAI ChatGPT',
        google: 'Google Gemini',
        anthropic: 'Anthropic Claude',
        groq: 'Groq',
      };

      await storage.upsertSystemSetting({ key: `${providerKey}_api_key`, value: encryptedKey, label: `${providerLabels[providerKey] || providerKey} API Key`, description: `Chave de API para ${providerLabels[providerKey] || providerKey}` });
      if (model) {
        await storage.upsertSystemSetting({ key: `${providerKey}_model`, value: model, label: `${providerLabels[providerKey] || providerKey} Model`, description: `Modelo do ${providerLabels[providerKey] || providerKey}` });
      }

      await storage.upsertSystemSetting({ key: 'ai_active_provider', value: providerKey, label: 'AI Active Provider', description: 'Provedor de IA ativo no momento' });

      res.json({ success: true, message: "AI settings saved successfully" });
    } catch (error) {
      console.error("Error saving AI settings:", error);
      res.status(500).json({ message: "Failed to save AI settings" });
    }
  });

  app.get('/api/settings/ai-config', isAuthenticated, async (req: any, res) => {
    try {
      const user = req.session?.user || req.user;
      if (user?.role !== 'super_admin') {
        return res.status(403).json({ message: "Only super admin can view AI settings" });
      }

      const providers = ['openai', 'google', 'anthropic', 'groq'];
      const configs: Record<string, { configured: boolean; maskedKey: string; model: string }> = {};

      for (const p of providers) {
        const apiKeySetting = await storage.getSystemSetting(`${p}_api_key`);
        const modelSetting = await storage.getSystemSetting(`${p}_model`);

        let maskedKey = '';
        if (apiKeySetting?.value) {
          try {
            let raw = apiKeySetting.value;
            if (isEncrypted(raw)) raw = decrypt(raw);
            maskedKey = raw.substring(0, 7) + '...' + raw.substring(raw.length - 4);
          } catch {
            maskedKey = '***configured***';
          }
        }

        configs[p] = {
          configured: !!apiKeySetting?.value,
          maskedKey,
          model: modelSetting?.value || '',
        };
      }

      const activeProviderSetting = await storage.getSystemSetting('ai_active_provider');
      const activeProvider = activeProviderSetting?.value || 'openai';

      res.json({ providers: configs, activeProvider, configured: configs[activeProvider]?.configured || false, maskedKey: configs[activeProvider]?.maskedKey || '', model: configs[activeProvider]?.model || '' });
    } catch (error) {
      console.error("Error fetching AI settings:", error);
      res.status(500).json({ message: "Failed to fetch AI settings" });
    }
  });

  app.post('/api/settings/ai-test', isAuthenticated, async (req: any, res) => {
    try {
      const user = req.session?.user || req.user;
      if (user?.role !== 'super_admin') {
        return res.status(403).json({ message: "Only super admin can test AI settings" });
      }

      const { provider: reqProvider } = req.body;
      const activeProviderSetting = await storage.getSystemSetting('ai_active_provider');
      const provider = reqProvider || activeProviderSetting?.value || 'openai';

      const apiKeySetting = await storage.getSystemSetting(`${provider}_api_key`);
      const modelSetting = await storage.getSystemSetting(`${provider}_model`);

      if (!apiKeySetting?.value) {
        return res.status(400).json({ success: false, message: `API key para ${provider} nao configurada` });
      }

      let apiKey = apiKeySetting.value;
      try { if (isEncrypted(apiKey)) apiKey = decrypt(apiKey); } catch {}

      const { default: OpenAI } = await import('openai');

      const providerConfigs: Record<string, { baseURL?: string; defaultModel: string }> = {
        openai: { defaultModel: 'gpt-4o' },
        google: { baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/', defaultModel: 'gemini-2.0-flash' },
        anthropic: { baseURL: 'https://api.anthropic.com/v1/', defaultModel: 'claude-sonnet-4-20250514' },
        groq: { baseURL: 'https://api.groq.com/openai/v1', defaultModel: 'llama-3.3-70b-versatile' },
      };

      const config = providerConfigs[provider] || providerConfigs.openai;
      const openaiConfig: any = { apiKey };
      if (config.baseURL) openaiConfig.baseURL = config.baseURL;
      if (provider === 'anthropic') openaiConfig.defaultHeaders = { 'anthropic-version': '2023-06-01' };

      const client = new OpenAI(openaiConfig);
      const model = modelSetting?.value || config.defaultModel;

      const response = await client.chat.completions.create({
        model,
        messages: [{ role: "user", content: "Responda apenas: OK" }],
        max_tokens: 10,
      });

      const reply = response.choices[0]?.message?.content;
      res.json({ success: true, message: `Conexao bem-sucedida com ${provider}! Modelo: ${model}. Resposta: ${reply}` });
    } catch (error: any) {
      console.error("Error testing AI connection:", error);
      res.status(400).json({ success: false, message: `Falha na conexao: ${error.message || 'Erro desconhecido'}` });
    }
  });

  app.get('/api/settings/:key', isAuthenticated, async (req, res) => {
    try {
      const setting = await storage.getSystemSetting(req.params.key);
      if (!setting) {
        return res.status(404).json({ message: "Setting not found" });
      }
      res.json(setting);
    } catch (error) {
      console.error("Error fetching system setting:", error);
      res.status(500).json({ message: "Failed to fetch system setting" });
    }
  });

  app.post('/api/settings', isAuthenticated, async (req, res) => {
    try {
      const setting = await storage.upsertSystemSetting(req.body);
      res.json(setting);
    } catch (error) {
      console.error("Error upserting system setting:", error);
      res.status(500).json({ message: "Failed to upsert system setting" });
    }
  });

  app.patch('/api/settings/:key', isAuthenticated, async (req, res) => {
    try {
      const { value } = req.body;
      const setting = await storage.updateSystemSettingValue(req.params.key, value);
      res.json(setting);
    } catch (error) {
      console.error("Error updating system setting:", error);
      res.status(500).json({ message: "Failed to update system setting" });
    }
  });

  // Email Settings routes
  app.get('/api/email/settings', isAuthenticated, async (req, res) => {
    try {
      const userId = req.user?.id || (req.session as any).user?.id;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(401).json({ message: "User not found" });
      }
      
      // Only admins can access email settings
      if (user.role !== 'admin' && user.role !== 'super_admin') {
        return res.status(403).json({ message: "Only administrators can access email settings" });
      }
      
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      if (!organizationId) {
        return res.status(400).json({ message: "Organization ID required" });
      }
      
      const settings = await storage.getEmailSettings(organizationId);
      
      if (!settings) {
        return res.json({
          provider: null,
          apiKeyMasked: null,
          fromEmail: null,
          fromName: null,
          replyTo: null,
          isActive: false,
          lastTestedAt: null,
          lastTestStatus: null,
          lastTestError: null,
        });
      }
      
      // Never return the raw API key - only masked version
      let apiKeyMasked: string | null = null;
      if (settings.apiKeyCipher) {
        try {
          const decrypted = decrypt(settings.apiKeyCipher);
          apiKeyMasked = maskApiKey(decrypted);
        } catch (e) {
          apiKeyMasked = '****';
        }
      }
      
      res.json({
        provider: settings.provider,
        apiKeyMasked,
        fromEmail: settings.fromEmail,
        fromName: settings.fromName,
        replyTo: settings.replyTo,
        isActive: settings.isActive,
        lastTestedAt: settings.lastTestedAt,
        lastTestStatus: settings.lastTestStatus,
        lastTestError: settings.lastTestError,
      });
    } catch (error) {
      console.error("Error fetching email settings:", error);
      res.status(500).json({ message: "Failed to fetch email settings" });
    }
  });

  app.put('/api/email/settings', isAuthenticated, async (req, res) => {
    try {
      const userId = req.user?.id || (req.session as any).user?.id;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(401).json({ message: "User not found" });
      }
      
      // Only admins can update email settings
      if (user.role !== 'admin' && user.role !== 'super_admin') {
        return res.status(403).json({ message: "Only administrators can update email settings" });
      }
      
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      if (!organizationId) {
        return res.status(400).json({ message: "Organization ID required" });
      }
      
      const { provider, apiKey, clearApiKey, fromEmail, fromName, replyTo, isActive } = req.body;
      
      // Handle API key encryption:
      // - If clearApiKey is true, explicitly clear the API key
      // - If apiKey is provided and non-empty, encrypt and store it
      // - If apiKey is undefined and clearApiKey is not true, keep existing
      let apiKeyCipher: string | null | undefined = undefined;
      if (clearApiKey === true) {
        apiKeyCipher = null; // Explicitly clear the API key
      } else if (apiKey && apiKey.trim() !== '') {
        apiKeyCipher = encrypt(apiKey.trim());
      }
      // If apiKey is not provided and clearApiKey is not true, apiKeyCipher stays undefined
      // which means the existing value in the database will be preserved
      
      const settings = await storage.createOrUpdateEmailSettings(
        organizationId,
        {
          provider,
          fromEmail,
          fromName,
          replyTo,
          isActive,
        },
        apiKeyCipher
      );
      
      // Return masked response
      let apiKeyMasked: string | null = null;
      if (settings.apiKeyCipher) {
        try {
          const decrypted = decrypt(settings.apiKeyCipher);
          apiKeyMasked = maskApiKey(decrypted);
        } catch (e) {
          apiKeyMasked = '****';
        }
      }
      
      res.json({
        provider: settings.provider,
        apiKeyMasked,
        fromEmail: settings.fromEmail,
        fromName: settings.fromName,
        replyTo: settings.replyTo,
        isActive: settings.isActive,
        lastTestedAt: settings.lastTestedAt,
        lastTestStatus: settings.lastTestStatus,
        lastTestError: settings.lastTestError,
      });
    } catch (error) {
      console.error("Error updating email settings:", error);
      res.status(500).json({ message: "Failed to update email settings" });
    }
  });

  app.post('/api/email/templates/:templateKey/preview', isAuthenticated, async (req, res) => {
    try {
      const userId = req.user?.id || (req.session as any).user?.id;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(401).json({ message: "User not found" });
      }
      
      // Only admins can preview email templates
      if (user.role !== 'admin' && user.role !== 'super_admin') {
        return res.status(403).json({ message: "Only administrators can preview email templates" });
      }
      
      const { templateKey } = req.params;
      
      // Currently only one template: status_change
      if (templateKey === 'status_change') {
        const html = generateTestEmail();
        res.json({ html });
      } else {
        res.status(404).json({ message: `Template '${templateKey}' not found` });
      }
    } catch (error) {
      console.error("Error generating template preview:", error);
      res.status(500).json({ message: "Failed to generate template preview" });
    }
  });

  app.post('/api/email/templates/:templateKey/test-send', isAuthenticated, async (req, res) => {
    try {
      const userId = req.user?.id || (req.session as any).user?.id;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(401).json({ message: "User not found" });
      }
      
      // Only admins can send test emails
      if (user.role !== 'admin' && user.role !== 'super_admin') {
        return res.status(403).json({ message: "Only administrators can send test emails" });
      }
      
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      if (!organizationId) {
        return res.status(400).json({ message: "Organization ID required" });
      }
      
      const { templateKey } = req.params;
      const { recipientEmail } = req.body;
      
      if (!recipientEmail) {
        return res.status(400).json({ message: "Recipient email is required" });
      }
      
      // Currently only one template: status_change
      if (templateKey !== 'status_change') {
        return res.status(404).json({ message: `Template '${templateKey}' not found` });
      }
      
      try {
        const result = await emailService.sendTestEmail(recipientEmail, organizationId);
        
        if (result.success) {
          res.json({ 
            success: true, 
            message: `Test email sent to ${recipientEmail}`,
            messageId: result.messageId
          });
        } else {
          res.status(500).json({ 
            success: false, 
            message: result.error || 'Failed to send test email' 
          });
        }
      } catch (sendError) {
        const errorMessage = sendError instanceof Error ? sendError.message : 'Unknown error';
        
        // Update test status with error
        await storage.updateEmailSettingsTestStatus(organizationId, 'failed', errorMessage);
        
        res.status(500).json({ 
          success: false, 
          message: `Failed to send test email: ${errorMessage}` 
        });
      }
    } catch (error) {
      console.error("Error sending test email:", error);
      res.status(500).json({ message: "Failed to send test email" });
    }
  });

  // Benefit routes
  app.get('/api/benefits', isAuthenticated, async (req, res) => {
    try {
      const includeInactive = req.query.includeInactive === 'true';
      const benefits = await storage.getBenefits(includeInactive);
      res.json(benefits);
    } catch (error) {
      console.error("Error fetching benefits:", error);
      res.status(500).json({ message: "Failed to fetch benefits" });
    }
  });

  app.get('/api/benefits/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const benefit = await storage.getBenefit(id);
      if (!benefit) {
        return res.status(404).json({ message: "Benefit not found" });
      }
      res.json(benefit);
    } catch (error) {
      console.error("Error fetching benefit:", error);
      res.status(500).json({ message: "Failed to fetch benefit" });
    }
  });

  app.post('/api/benefits', isAuthenticated, async (req, res) => {
    try {
      const organizationId = getOrganizationId(req);
      const benefit = await storage.createBenefit({
        ...req.body,
        organizationId,
      });
      res.status(201).json(benefit);
    } catch (error) {
      console.error("Error creating benefit:", error);
      res.status(500).json({ message: "Failed to create benefit" });
    }
  });

  app.put('/api/benefits/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const benefit = await storage.updateBenefit(id, req.body);
      res.json(benefit);
    } catch (error) {
      console.error("Error updating benefit:", error);
      res.status(500).json({ message: "Failed to update benefit" });
    }
  });

  app.delete('/api/benefits/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteBenefit(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting benefit:", error);
      res.status(500).json({ message: "Failed to delete benefit" });
    }
  });

  // Organization routes (Multi-tenant management)
  app.get('/api/organizations', isAuthenticated, async (req, res) => {
    try {
      const organizations = await storage.getOrganizations();
      res.json(organizations);
    } catch (error) {
      console.error("Error fetching organizations:", error);
      res.status(500).json({ message: "Failed to fetch organizations" });
    }
  });

  app.get('/api/organizations/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const organization = await storage.getOrganization(id);
      if (!organization) {
        return res.status(404).json({ message: "Organization not found" });
      }
      res.json(organization);
    } catch (error) {
      console.error("Error fetching organization:", error);
      res.status(500).json({ message: "Failed to fetch organization" });
    }
  });

  app.post('/api/organizations', isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertOrganizationWithAdminSchema.parse(req.body);
      
      // Separar dados da organização dos dados do admin
      const { adminEmail, adminPassword, adminFirstName, adminLastName, ...organizationData } = validatedData;
      
      // Hash da senha do admin
      const bcrypt = await import('bcrypt');
      const passwordHash = await bcrypt.hash(adminPassword, 10);
      
      // Criar organização
      const organization = await storage.createOrganization(organizationData);
      
      // Criar usuário admin para esta organização
      const adminUser = await storage.createUser({
        email: adminEmail,
        passwordHash,
        firstName: adminFirstName,
        lastName: adminLastName,
        role: 'admin',
        organizationId: organization.id,
      });
      
      res.status(201).json({ organization, admin: { id: adminUser.id, email: adminUser.email } });
    } catch (error) {
      console.error("Error creating organization:", error);
      if (error instanceof Error) {
        res.status(400).json({ message: error.message });
      } else {
        res.status(400).json({ message: "Invalid organization data" });
      }
    }
  });

  app.put('/api/organizations/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertOrganizationSchema.partial().parse(req.body);
      const organization = await storage.updateOrganization(id, validatedData);
      res.json(organization);
    } catch (error) {
      console.error("Error updating organization:", error);
      res.status(400).json({ message: "Invalid organization data" });
    }
  });

  app.delete('/api/organizations/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteOrganization(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting organization:", error);
      res.status(500).json({ message: "Failed to delete organization" });
    }
  });

  // Company routes
  app.get('/api/companies', isAuthenticated, async (req, res) => {
    try {
      const user = (req.session as any).user;
      let organizationId = (req as any).organizationId;
      if (!organizationId && user?.role === 'super_admin' && req.query.organizationId) {
        organizationId = req.query.organizationId as string;
      }
      const companies = await storage.getCompanies(organizationId);
      res.json(companies);
    } catch (error) {
      console.error("Error fetching companies:", error);
      res.status(500).json({ message: "Failed to fetch companies" });
    }
  });

  app.get('/api/companies/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const company = await storage.getCompany(id);
      if (!company) {
        return res.status(404).json({ message: "Company not found" });
      }
      res.json(company);
    } catch (error) {
      console.error("Error fetching company:", error);
      res.status(500).json({ message: "Failed to fetch company" });
    }
  });

  app.post('/api/companies', isAuthenticated, async (req, res) => {
    try {
      const organizationId = getOrganizationId(req);
      const validatedData = insertCompanySchema.parse({
        ...req.body,
        organizationId, // Automatically set organizationId from logged-in user
      });
      const company = await storage.createCompany(validatedData);
      res.status(201).json(company);
    } catch (error) {
      console.error("Error creating company:", error);
      res.status(400).json({ message: "Invalid company data" });
    }
  });

  app.put('/api/companies/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const userId = (req.session as any).user.id;
      
      // Check if user has permission to edit this company
      const hasPermission = await storage.checkUserPermission(userId, id, 'edit_companies');
      if (!hasPermission) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }
      
      const validatedData = insertCompanySchema.partial().parse(req.body);
      const company = await storage.updateCompany(id, validatedData);
      res.json(company);
    } catch (error) {
      console.error("Error updating company:", error);
      res.status(400).json({ message: "Invalid company data" });
    }
  });

  app.delete('/api/companies/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const userId = (req.session as any).user.id;
      
      // Check if user has permission to delete this company
      const hasPermission = await storage.checkUserPermission(userId, id, 'delete_companies');
      if (!hasPermission) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }
      
      await storage.deleteCompany(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting company:", error);
      res.status(500).json({ message: "Failed to delete company" });
    }
  });

  // Cost Center routes
  app.get('/api/cost-centers', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId (considers impersonation)
      const organizationId = (req as any).organizationId;
      const costCenters = await storage.getCostCenters(organizationId);
      res.json(costCenters);
    } catch (error) {
      console.error("Error fetching all cost centers:", error);
      res.status(500).json({ message: "Failed to fetch cost centers" });
    }
  });

  app.get('/api/companies/:companyId/cost-centers', isAuthenticated, async (req, res) => {
    try {
      const { companyId } = req.params;
      const costCenters = await storage.getCostCentersByCompany(companyId);
      res.json(costCenters);
    } catch (error) {
      console.error("Error fetching cost centers:", error);
      res.status(500).json({ message: "Failed to fetch cost centers" });
    }
  });

  app.post('/api/cost-centers', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      
      if (!organizationId) {
        return res.status(400).json({ message: "Organization ID not found" });
      }

      const { code, name, divisionId } = req.body;
      
      if (!code || !name || !divisionId) {
        return res.status(400).json({ message: "Código, nome e divisão são obrigatórios" });
      }

      const costCenter = await storage.createCostCenter({
        code,
        name,
        divisionId,
        organizationId: organizationId,
        importedFromSenior: false,
      });
      res.status(201).json(costCenter);
    } catch (error) {
      console.error("Error creating cost center:", error);
      res.status(400).json({ message: "Invalid cost center data" });
    }
  });

  app.patch('/api/cost-centers/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const { code, name, divisionId } = req.body;
      const costCenter = await storage.updateCostCenter(id, { code, name, divisionId });
      res.json(costCenter);
    } catch (error) {
      console.error("Error updating cost center:", error);
      res.status(400).json({ message: "Invalid cost center data" });
    }
  });

  app.put('/api/cost-centers/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertCostCenterSchema.partial().parse(req.body);
      const costCenter = await storage.updateCostCenter(id, validatedData);
      res.json(costCenter);
    } catch (error) {
      console.error("Error updating cost center:", error);
      res.status(400).json({ message: "Invalid cost center data" });
    }
  });

  app.delete('/api/cost-centers/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const organizationId = getOrganizationId(req);
      
      if (!organizationId) {
        return res.status(403).json({ message: "Organização não encontrada" });
      }
      
      const costCenter = await storage.getCostCenter(id);
      if (!costCenter) {
        return res.status(404).json({ message: "Centro de custo não encontrado" });
      }
      
      if (costCenter.organizationId !== organizationId) {
        return res.status(403).json({ message: "Acesso negado" });
      }
      
      await storage.deleteCostCenter(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting cost center:", error);
      res.status(500).json({ message: "Failed to delete cost center" });
    }
  });

  // Work Positions routes
  app.get('/api/work-positions', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.organizationId;
      const search = req.query.search as string | undefined;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;
      const workPositions = await storage.getWorkPositions(search, limit, organizationId);
      res.json(workPositions);
    } catch (error) {
      console.error("Error fetching work positions:", error);
      res.status(500).json({ message: "Failed to fetch work positions" });
    }
  });

  // Employee Routes
  app.get('/api/companies/:companyId/employees', isAuthenticated, async (req, res) => {
    try {
      const { companyId } = req.params;
      const employees = await storage.getEmployeesByCompany(companyId);
      res.json(employees);
    } catch (error) {
      console.error("Error fetching employees:", error);
      res.status(500).json({ message: "Failed to fetch employees" });
    }
  });

  app.get('/api/employees', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId (considers impersonation)
      const organizationId = (req as any).organizationId;
      const employees = await storage.getEmployees(organizationId);
      res.json(employees);
    } catch (error) {
      console.error("Error fetching employees:", error);
      res.status(500).json({ message: "Failed to fetch employees" });
    }
  });

  // Client Routes
  app.get('/api/clients', isAuthenticated, async (req, res) => {
    try {
      const user = (req.session as any).user;
      let organizationId = (req as any).organizationId;
      if (!organizationId && user?.role === 'super_admin' && req.query.organizationId) {
        organizationId = req.query.organizationId as string;
      }
      const clients = await storage.getClients(organizationId);
      res.json(clients);
    } catch (error) {
      console.error("Error fetching clients:", error);
      res.status(500).json({ message: "Failed to fetch clients" });
    }
  });

  app.get('/api/clients/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const client = await storage.getClient(id);
      if (!client) {
        return res.status(404).json({ message: "Client not found" });
      }
      res.json(client);
    } catch (error) {
      console.error("Error fetching client:", error);
      res.status(500).json({ message: "Failed to fetch client" });
    }
  });

  app.post('/api/clients', isAuthenticated, async (req, res) => {
    try {
      const organizationId = getOrganizationId(req);
      const validatedData = insertClientSchema.parse({
        ...req.body,
        organizationId, // Automatically set organizationId from logged-in user
      });
      const client = await storage.createClient(validatedData);
      
      // Criar permissões padrão de dashboard para o novo cliente
      const defaultDashboards = ['realtime', 'analytics', 'reports'];
      for (const dashboardKey of defaultDashboards) {
        await storage.upsertClientDashboardPermission({
          clientId: client.id,
          dashboardKey,
          isEnabled: true, // Habilitado por padrão
        });
      }
      
      res.status(201).json(client);
    } catch (error) {
      console.error("Error creating client:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid client data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create client" });
    }
  });

  app.put('/api/clients/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertClientSchema.partial().parse(req.body);
      const client = await storage.updateClient(id, validatedData);
      res.json(client);
    } catch (error) {
      console.error("Error updating client:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid client data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update client" });
    }
  });

  app.delete('/api/clients/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteClient(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting client:", error);
      res.status(500).json({ message: "Failed to delete client" });
    }
  });

  // Upload contract for client
  app.post('/api/clients/:id/contract', isAuthenticated, uploadContract.single('contract'), async (req, res) => {
    try {
      const { id } = req.params;
      const file = req.file;
      
      if (!file) {
        return res.status(400).json({ message: "Nenhum arquivo foi enviado" });
      }
      
      // Get client to delete old contract if exists
      const client = await storage.getClient(id);
      if (!client) {
        // Delete uploaded file
        fs.unlinkSync(file.path);
        return res.status(404).json({ message: "Cliente não encontrado" });
      }
      
      // Delete old contract file if exists
      if (client.contractFilePath) {
        const oldFilePath = path.join(process.cwd(), client.contractFilePath);
        if (fs.existsSync(oldFilePath)) {
          fs.unlinkSync(oldFilePath);
        }
      }
      
      // Update client with new contract info
      const relativePath = path.relative(process.cwd(), file.path);
      const updatedClient = await storage.updateClient(id, {
        contractFileName: file.originalname,
        contractFilePath: relativePath,
      });
      
      res.json({
        message: "Contrato enviado com sucesso",
        fileName: file.originalname,
        client: updatedClient,
      });
    } catch (error) {
      console.error("Error uploading contract:", error);
      // Clean up uploaded file on error
      if (req.file) {
        fs.unlinkSync(req.file.path);
      }
      res.status(500).json({ message: "Falha ao enviar contrato" });
    }
  });

  // Download contract for client
  app.get('/api/clients/:id/contract', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const client = await storage.getClient(id);
      
      if (!client) {
        return res.status(404).json({ message: "Cliente não encontrado" });
      }
      
      if (!client.contractFilePath) {
        return res.status(404).json({ message: "Cliente não possui contrato" });
      }
      
      const filePath = path.join(process.cwd(), client.contractFilePath);
      
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ message: "Arquivo de contrato não encontrado" });
      }
      
      res.download(filePath, client.contractFileName || 'contrato.pdf');
    } catch (error) {
      console.error("Error downloading contract:", error);
      res.status(500).json({ message: "Falha ao baixar contrato" });
    }
  });

  // Delete contract for client
  app.delete('/api/clients/:id/contract', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const client = await storage.getClient(id);
      
      if (!client) {
        return res.status(404).json({ message: "Cliente não encontrado" });
      }
      
      if (!client.contractFilePath) {
        return res.status(404).json({ message: "Cliente não possui contrato" });
      }
      
      // Delete file from filesystem
      const filePath = path.join(process.cwd(), client.contractFilePath);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      
      // Update client to remove contract info
      await storage.updateClient(id, {
        contractFileName: null,
        contractFilePath: null,
      });
      
      res.json({ message: "Contrato removido com sucesso" });
    } catch (error) {
      console.error("Error deleting contract:", error);
      res.status(500).json({ message: "Falha ao remover contrato" });
    }
  });

  // Client Employee routes
  app.get('/api/clients/:clientId/employees', isAuthenticated, async (req, res) => {
    try {
      const { clientId } = req.params;
      const employees = await storage.getClientEmployees(clientId);
      res.json(employees);
    } catch (error) {
      console.error("Error fetching client employees:", error);
      res.status(500).json({ message: "Falha ao buscar funcionários" });
    }
  });

  app.get('/api/client-employees/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const employee = await storage.getClientEmployee(id);
      if (!employee) {
        return res.status(404).json({ message: "Funcionário não encontrado" });
      }
      res.json(employee);
    } catch (error) {
      console.error("Error fetching client employee:", error);
      res.status(500).json({ message: "Falha ao buscar funcionário" });
    }
  });

  app.post('/api/client-employees', isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertClientEmployeeSchema.parse(req.body);
      const employee = await storage.createClientEmployee(validatedData);
      res.status(201).json(employee);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Dados inválidos", errors: error.errors });
      }
      console.error("Error creating client employee:", error);
      res.status(500).json({ message: "Falha ao criar funcionário" });
    }
  });

  app.put('/api/client-employees/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = insertClientEmployeeSchema.partial().parse(req.body);
      const employee = await storage.updateClientEmployee(id, validatedData);
      res.json(employee);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Dados inválidos", errors: error.errors });
      }
      console.error("Error updating client employee:", error);
      res.status(500).json({ message: "Falha ao atualizar funcionário" });
    }
  });

  app.delete('/api/client-employees/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteClientEmployee(id);
      res.json({ message: "Funcionário removido com sucesso" });
    } catch (error) {
      console.error("Error deleting client employee:", error);
      res.status(500).json({ message: "Falha ao remover funcionário" });
    }
  });

  // Client Dashboard Permissions routes
  app.get('/api/clients/:clientId/dashboard-permissions', isAuthenticated, async (req, res) => {
    try {
      const { clientId } = req.params;
      const permissions = await storage.getClientDashboardPermissions(clientId);
      res.json(permissions);
    } catch (error) {
      console.error("Error fetching client dashboard permissions:", error);
      res.status(500).json({ message: "Falha ao buscar permissões de dashboard" });
    }
  });

  app.get('/api/client-dashboard-permissions', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId (considers impersonation)
      const organizationId = (req as any).organizationId;
      const permissions = await storage.getAllClientDashboardPermissions(organizationId);
      res.json(permissions);
    } catch (error) {
      console.error("Error fetching all client dashboard permissions:", error);
      res.status(500).json({ message: "Falha ao buscar permissões de dashboard" });
    }
  });

  app.post('/api/client-dashboard-permissions', isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertClientDashboardPermissionSchema.parse(req.body);
      const permission = await storage.upsertClientDashboardPermission(validatedData);
      res.status(201).json(permission);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Dados inválidos", errors: error.errors });
      }
      console.error("Error upserting client dashboard permission:", error);
      res.status(500).json({ message: "Falha ao criar/atualizar permissão de dashboard" });
    }
  });

  app.delete('/api/client-dashboard-permissions/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteClientDashboardPermission(id);
      res.json({ message: "Permissão de dashboard removida com sucesso" });
    } catch (error) {
      console.error("Error deleting client dashboard permission:", error);
      res.status(500).json({ message: "Falha ao remover permissão de dashboard" });
    }
  });

  // Client Profession Limits routes
  app.get('/api/clients/:clientId/profession-limits', isAuthenticated, async (req, res) => {
    try {
      const { clientId } = req.params;
      const limits = await storage.getClientProfessionLimits(clientId);
      res.json(limits);
    } catch (error) {
      console.error("Error fetching client profession limits:", error);
      res.status(500).json({ message: "Falha ao buscar limites de profissões" });
    }
  });

  app.get('/api/clients/:clientId/profession-limits/:professionId', isAuthenticated, async (req, res) => {
    try {
      const { clientId, professionId } = req.params;
      const limit = await storage.getClientProfessionLimit(clientId, professionId);
      if (!limit) {
        return res.status(404).json({ message: "Limite não encontrado" });
      }
      res.json(limit);
    } catch (error) {
      console.error("Error fetching client profession limit:", error);
      res.status(500).json({ message: "Falha ao buscar limite de profissão" });
    }
  });

  app.post('/api/clients/:clientId/profession-limits', isAuthenticated, async (req, res) => {
    try {
      const { clientId } = req.params;
      const validatedData = insertClientProfessionLimitSchema.parse({
        ...req.body,
        clientId
      });
      const limit = await storage.upsertClientProfessionLimit(validatedData);
      res.status(201).json(limit);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Dados inválidos", errors: error.errors });
      }
      console.error("Error upserting client profession limit:", error);
      res.status(500).json({ message: "Falha ao criar/atualizar limite de profissão" });
    }
  });

  app.delete('/api/client-profession-limits/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteClientProfessionLimit(id);
      res.json({ message: "Limite de profissão removido com sucesso" });
    } catch (error) {
      console.error("Error deleting client profession limit:", error);
      res.status(500).json({ message: "Falha ao remover limite de profissão" });
    }
  });

  app.get('/api/jobs/admission-dates', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = (req as any).organizationId;
      const result = await db.execute(sql`
        SELECT admission_date::date as dt, COUNT(*) as total
        FROM jobs 
        WHERE organization_id = ${organizationId} 
          AND admission_date IS NOT NULL 
        GROUP BY admission_date::date
        ORDER BY admission_date::date DESC
      `);
      const dateCounts: Record<string, number> = {};
      const dates: string[] = [];
      for (const r of result.rows as any[]) {
        const d = new Date(r.dt);
        const dateStr = d.toISOString().split('T')[0];
        dates.push(dateStr);
        dateCounts[dateStr] = parseInt(r.total);
      }
      const countWithout = await db.execute(sql`
        SELECT COUNT(*) as total 
        FROM jobs 
        WHERE organization_id = ${organizationId} 
          AND admission_date IS NULL
      `);
      res.json({ 
        dates, 
        dateCounts,
        withoutDateCount: parseInt((countWithout.rows[0] as any)?.total || '0') 
      });
    } catch (error: any) {
      console.error("Error fetching admission dates:", error);
      res.status(500).json({ message: error.message });
    }
  });

  // Job routes
  app.get('/api/jobs', isAuthenticated, async (req, res) => {
    try {
      const requestedLimit = parseInt(req.query.limit as string) || 50;
      const requestedOffset = parseInt(req.query.offset as string) || 0;
      const search = req.query.search as string;
      // Handle status as array for multiselect filter
      const statusFilter = req.query.status 
        ? (Array.isArray(req.query.status) ? req.query.status as string[] : [req.query.status as string])
        : [];
      // For database query, pass single status or undefined
      const status = statusFilter.length === 1 && statusFilter[0] !== 'all' ? statusFilter[0] : undefined;
      // Handle companyId as array for multiselect filter
      const companyIds = req.query.companyId 
        ? (Array.isArray(req.query.companyId) ? req.query.companyId as string[] : [req.query.companyId as string])
        : [];
      // For database query, pass single companyId or undefined
      const companyId = companyIds.length === 1 && companyIds[0] !== 'all' ? companyIds[0] : undefined;
      const professionId = req.query.professionId as string === 'all' ? undefined : req.query.professionId as string;
      const recruiterIds = req.query.recruiterId 
        ? (Array.isArray(req.query.recruiterId) ? req.query.recruiterId as string[] : [req.query.recruiterId as string])
        : [];
      // Handle clientId as array for multiselect filter
      const clientIds = req.query.clientId 
        ? (Array.isArray(req.query.clientId) ? req.query.clientId as string[] : [req.query.clientId as string])
        : [];
      const divisionIds = req.query.divisionId 
        ? (Array.isArray(req.query.divisionId) ? req.query.divisionId as string[] : [req.query.divisionId as string])
        : [];
      // Handle creatorId as array for multiselect filter (solicitante)
      const creatorIds = req.query.creatorId 
        ? (Array.isArray(req.query.creatorId) ? req.query.creatorId as string[] : [req.query.creatorId as string])
        : [];
      const workPosition = req.query.workPosition as string;
      const slaFilter = req.query.sla as string;
      const monthFilter = req.query.month ? (Array.isArray(req.query.month) ? req.query.month as string[] : [req.query.month as string]) : null;
      const activeFilter = req.query.active as string;
      const productivityFilter = req.query.productivity as string;
      const parseQueryArray = (param: any): string[] => {
        if (!param) return [];
        if (Array.isArray(param)) return param as string[];
        if (typeof param === 'string') return [param];
        if (typeof param === 'object') return Object.values(param) as string[];
        return [];
      };
      const admissionDateFilter = parseQueryArray(req.query.admissionDate);
      const integrationStatusFilter = parseQueryArray(req.query.integrationStatus);
      
      const user = (req.session as any).user;
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      
      // Filter jobs based on user role - get this info FIRST before calculating hasSpecialFilters
      const userId = req.user?.id || (req.session as any).user?.id;
      
      // Get user's roles to check permissions
      const userRoles = await storage.getUserCompanyRoles(userId);
      const isRecruiter = userRoles.some((r: any) => r.role === 'recruiter') || user.role === 'recruiter';
      const isAdmin = user.role === 'admin' || user.role === 'super_admin';
      const isHR = user.role === 'hr_manager';
      const isManager = user.role === 'manager';
      
      // Buscar divisões do usuário (nova tabela user_divisions)
      const userDivisionIds = await storage.getUserDivisions(userId);
      
      // User has division restrictions if they have divisions AND are not admin/hr
      const hasUserDivisionRestriction = userDivisionIds.length > 0 && !isAdmin && !isHR;
      
      // Recruiters can now see all job statuses including "aberto"
      
      // Check if we have special filters that need post-processing
      const hasSpecialFilters = (monthFilter && monthFilter.length > 0) || activeFilter === 'true' || 
        (productivityFilter && productivityFilter !== 'all') || 
        (slaFilter && slaFilter !== 'all') ||
        clientIds.length > 0 || // Multi-client filter
        companyIds.length > 1 || // Multi-company filter needs post-processing
        divisionIds.length > 0 ||
        recruiterIds.length > 0 ||
        creatorIds.length > 0 || // Creator/Solicitante filter
        statusFilter.length > 0 || // Status filter (supports multiselect)
        hasUserDivisionRestriction ||
        admissionDateFilter.length > 0 ||
        integrationStatusFilter.length > 0;
      
      // When special filters are active, fetch all jobs first, apply filters, then paginate
      const fetchLimit = hasSpecialFilters ? 10000 : requestedLimit;
      const fetchOffset = hasSpecialFilters ? 0 : requestedOffset;
      
      const dbStatus = hasSpecialFilters ? undefined : status;
      const dbCompanyId = hasSpecialFilters ? undefined : companyId;
      let jobs = await storage.getJobs(fetchLimit, fetchOffset, search, dbStatus, dbCompanyId, professionId, undefined, organizationId, workPosition);
      
      // Usuários com divisões cadastradas (solicitantes, gestores, recrutadores) veem APENAS vagas das divisões deles
      // Exceto admin e hr_manager que veem todas as vagas
      if (!isAdmin && !isHR && userDivisionIds.length > 0) {
        const beforeFilter = jobs.length;
        jobs = jobs.filter((job: any) => job.divisionId && userDivisionIds.includes(job.divisionId));
      }
      
      // Filter by clientIds if specified (supports multiple clients - multiselect)
      if (clientIds.length > 0) {
        jobs = jobs.filter((job: any) => job.client?.id && clientIds.includes(job.client.id));
      }
      
      // Filter by companyIds if specified (supports multiple companies - multiselect)
      if (companyIds.length > 0 && (companyIds.length > 1 || hasSpecialFilters)) {
        jobs = jobs.filter((job: any) => job.company?.id && companyIds.includes(job.company.id));
      }
      
      // Filter by divisionIds if specified (supports multiple divisions)
      if (divisionIds.length > 0) {
        jobs = jobs.filter((job: any) => job.divisionId && divisionIds.includes(job.divisionId));
      }
      
      // Filter by status if multiple statuses selected (multiselect)
      if (statusFilter.length > 0) {
        jobs = jobs.filter((job: any) => statusFilter.includes(job.status));
      }
      
      // Filter by recruiterId if specified (supports multiple recruiters including "unassigned")
      if (recruiterIds.length > 0) {
        const hasUnassigned = recruiterIds.includes('unassigned');
        const actualRecruiterIds = recruiterIds.filter(id => id !== 'unassigned');
        
        jobs = jobs.filter((job: any) => {
          // Se marcou "não atribuído", inclui vagas sem recrutador
          if (hasUnassigned && !job.recruiter) {
            return true;
          }
          // Se há IDs de recrutadores específicos, inclui vagas com esses recrutadores
          if (actualRecruiterIds.length > 0 && job.recruiter && actualRecruiterIds.includes(job.recruiter.id)) {
            return true;
          }
          return false;
        });
      }
      
      // Recrutadores veem todas as vagas da divisão deles (incluindo status "aberto")
      // Removido filtro que impedia recrutadores de ver vagas "abertas"
      
      // Filter by creatorId (solicitante) if specified
      if (creatorIds.length > 0) {
        jobs = jobs.filter((job: any) => job.createdBy && creatorIds.includes(job.createdBy));
      }
      
      // Filter by admission date (multiselect: specific dates + "empty" for null)
      if (admissionDateFilter.length > 0) {
        const hasEmpty = admissionDateFilter.includes("empty");
        const dateValues = admissionDateFilter.filter(d => d !== "empty");
        jobs = jobs.filter((job: any) => {
          if (!job.admissionDate) return hasEmpty;
          const d = new Date(job.admissionDate);
          const jobDate = d.toISOString().split('T')[0];
          return dateValues.includes(jobDate);
        });
      }
      
      // Filter by integration status (multiselect: field IDs + "pending" for no status)
      if (integrationStatusFilter.length > 0) {
        const hasPending = integrationStatusFilter.includes("pending");
        const fieldIds = integrationStatusFilter.filter(i => i !== "pending");
        
        if (fieldIds.length > 0) {
          const integrationValues = await db.select({
            jobId: jobIntegrationValues.jobId,
            fieldId: jobIntegrationValues.integrationFieldId,
            checkboxValue: jobIntegrationValues.checkboxValue,
            dateValue: jobIntegrationValues.dateValue,
          }).from(jobIntegrationValues)
            .where(inArray(jobIntegrationValues.integrationFieldId, fieldIds));
          
          const jobsWithActiveField = new Set<string>();
          const allJobsWithAnyField = new Set<string>();
          
          for (const iv of integrationValues) {
            if (iv.checkboxValue === true || iv.dateValue) {
              jobsWithActiveField.add(iv.jobId);
            }
          }
          
          const allIntegrationValues = await db.select({
            jobId: jobIntegrationValues.jobId,
            checkboxValue: jobIntegrationValues.checkboxValue,
            dateValue: jobIntegrationValues.dateValue,
          }).from(jobIntegrationValues);
          
          for (const iv of allIntegrationValues) {
            if (iv.checkboxValue === true || iv.dateValue) {
              allJobsWithAnyField.add(iv.jobId);
            }
          }
          
          jobs = jobs.filter((job: any) => {
            const hasActiveField = jobsWithActiveField.has(job.id);
            if (hasActiveField) return true;
            if (hasPending && !allJobsWithAnyField.has(job.id)) return true;
            return false;
          });
        } else if (hasPending) {
          const allIntegrationValues = await db.select({
            jobId: jobIntegrationValues.jobId,
            checkboxValue: jobIntegrationValues.checkboxValue,
            dateValue: jobIntegrationValues.dateValue,
          }).from(jobIntegrationValues);
          
          const jobsWithAnyField = new Set<string>();
          for (const iv of allIntegrationValues) {
            if (iv.checkboxValue === true || iv.dateValue) {
              jobsWithAnyField.add(iv.jobId);
            }
          }
          
          jobs = jobs.filter((job: any) => !jobsWithAnyField.has(job.id));
        }
      }
      
      // Apply month filter if specified (filter by opening date, fallback to creation date)
      if (monthFilter && monthFilter.length > 0) {
        jobs = jobs.filter((job: any) => {
          const dateToUse = job.openingDate || job.createdAt;
          if (!dateToUse) return false;
          const jobMonth = new Date(dateToUse).toISOString().slice(0, 7);
          return monthFilter.includes(jobMonth);
        });
      }
      
      // Apply active filter (exclude final/closed statuses based on job_statuses.is_final = true)
      // Final status keys: cliente, fechada, cancelado, reprovada
      if (activeFilter === 'true') {
        const finalStatuses = ['cliente', 'fechada', 'cancelado', 'reprovada'];
        jobs = jobs.filter((job: any) => !finalStatuses.includes(job.status));
      }
      
      // Apply productivity filter (based on jobType: 'produtiva' or 'improdutiva')
      // Only for ACTIVE jobs (exclude finalized statuses: cliente, fechada, cancelado, reprovada)
      if (productivityFilter === 'productive' || productivityFilter === 'unproductive') {
        const finalStatuses = ['cliente', 'fechada', 'cancelado', 'reprovada', 'concluida', 'cancelada'];
        jobs = jobs.filter((job: any) => {
          if (finalStatuses.includes(job.status)) return false;
          const isProductive = job.jobType === 'produtiva';
          return productivityFilter === 'productive' ? isProductive : !isProductive;
        });
      }
      
      // Apply SLA filter if specified (only for active jobs)
      let filteredTotal = jobs.length;
      if (slaFilter === 'within' || slaFilter === 'outside') {
        const finalStatuses = ['cliente', 'fechada', 'cancelado', 'reprovada'];
        jobs = jobs.filter((job: any) => {
          if (finalStatuses.includes(job.status)) return false;
          if (!job.startDate) return false;
          
          const startDate = new Date(job.startDate);
          const today = new Date();
          const daysPassed = Math.floor((today.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
          const slaLimit = job.slaLimit || 14;
          const isWithinSLA = daysPassed <= slaLimit;
          
          return slaFilter === 'within' ? isWithinSLA : !isWithinSLA;
        });
        filteredTotal = jobs.length;
      }
      
      // Get total count and apply pagination
      let totalCount: number;
      let paginatedJobs = jobs;
      
      if (hasSpecialFilters) {
        // We already filtered in memory, now paginate
        totalCount = jobs.length;
        paginatedJobs = jobs.slice(requestedOffset, requestedOffset + requestedLimit);
      } else {
        // When no special filters, get count from database (use first recruiterId if present, or undefined)
        const singleRecruiterId = recruiterIds.length > 0 ? recruiterIds[0] : undefined;
        totalCount = await storage.getJobsCount(search, status, companyId, professionId, singleRecruiterId, organizationId);
      }
      
      res.json({ jobs: paginatedJobs, total: totalCount });
    } catch (error) {
      console.error("Error fetching jobs:", error);
      res.status(500).json({ message: "Failed to fetch jobs" });
    }
  });

  app.get('/api/jobs/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const job = await storage.getJob(id);
      if (!job) {
        return res.status(404).json({ message: "Job not found" });
      }
      res.json(job);
    } catch (error) {
      console.error("Error fetching job:", error);
      res.status(500).json({ message: "Failed to fetch job" });
    }
  });

  // Generate PDF with hired candidate information
  app.get('/api/jobs/:id/pdf', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const job = await storage.getJob(id);
      
      if (!job) {
        return res.status(404).json({ message: "Vaga não encontrada" });
      }
      
      if (!job.hiredCandidateId) {
        return res.status(400).json({ message: "Esta vaga não possui candidato aprovado" });
      }
      
      // Get hired candidate application
      const application = await storage.getApplicationWithDetails(job.hiredCandidateId);
      if (!application) {
        return res.status(404).json({ message: "Candidato aprovado não encontrado" });
      }
      
      // Get recruiter info
      let recruiterName = "Não disponível";
      if (job.createdBy) {
        const recruiter = await storage.getUser(job.createdBy);
        if (recruiter) {
          const fullName = [recruiter.firstName, recruiter.lastName].filter(Boolean).join(' ');
          recruiterName = fullName || recruiter.email || "Não disponível";
        }
      }
      
      // Import PDFKit
      const PDFKit = await import('pdfkit');
      const PDFDocument = PDFKit.default;
      const doc = new PDFDocument({ margin: 50 });
      
      const jobTitle = job.title || 'Sem título';
      
      // Set response headers
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=candidato-aprovado-${jobTitle.replace(/\s+/g, '-')}.pdf`);
      
      // Pipe PDF to response
      doc.pipe(res);
      
      // Add content to PDF
      doc.fontSize(20).font('Helvetica-Bold').text('Candidato Aprovado', { align: 'center' });
      doc.moveDown();
      doc.fontSize(14).font('Helvetica').text(`Vaga: ${jobTitle}`, { align: 'center' });
      doc.moveDown(2);
      
      // Candidate information
      doc.fontSize(12).font('Helvetica-Bold').text('Informações do Candidato', { underline: true });
      doc.moveDown(0.5);
      
      doc.font('Helvetica-Bold').text('Nome Completo: ', { continued: true });
      doc.font('Helvetica').text(application.candidate?.name || 'Não informado');
      doc.moveDown(0.3);
      
      doc.font('Helvetica-Bold').text('Email: ', { continued: true });
      doc.font('Helvetica').text(application.candidate?.email || 'Não informado');
      doc.moveDown(0.3);
      
      doc.font('Helvetica-Bold').text('Telefone: ', { continued: true });
      doc.font('Helvetica').text(application.candidate?.phone || 'Não informado');
      doc.moveDown(0.3);
      
      doc.font('Helvetica-Bold').text('Data de Admissão: ', { continued: true });
      doc.font('Helvetica').text(job.admissionDate ? new Date(job.admissionDate).toLocaleDateString('pt-BR') : 'Não informado');
      doc.moveDown(2);
      
      // Job information
      doc.fontSize(12).font('Helvetica-Bold').text('Informações da Vaga', { underline: true });
      doc.moveDown(0.5);
      
      doc.font('Helvetica-Bold').text('Recrutador: ', { continued: true });
      doc.font('Helvetica').text(recruiterName);
      doc.moveDown(0.3);
      
      doc.font('Helvetica-Bold').text('Data de Abertura da Vaga: ', { continued: true });
      doc.font('Helvetica').text(job.openingDate ? new Date(job.openingDate).toLocaleDateString('pt-BR') : 'Não informado');
      doc.moveDown(2);
      
      // Footer
      doc.fontSize(10).font('Helvetica').text(
        `Documento gerado em ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}`,
        { align: 'center', color: 'gray' }
      );
      
      // Finalize PDF
      doc.end();
    } catch (error) {
      console.error("Error generating PDF:", error);
      res.status(500).json({ message: "Falha ao gerar PDF" });
    }
  });

  // Generate admission information PDF
  app.get('/api/jobs/:id/admission-pdf', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const job = await storage.getJob(id);
      
      if (!job) {
        return res.status(404).json({ message: "Vaga não encontrada" });
      }
      
      if (!job.admissionDate) {
        return res.status(400).json({ message: "Esta vaga não possui dados de admissão" });
      }
      
      // Get hired candidate if exists
      let candidateName = "Não informado";
      let candidateEmail = "Não informado";
      let candidateDocument = "Não informado";
      let candidatePhone = "Não informado";
      let candidateBirthDate = "Não informado";
      
      if (job.hiredCandidateId) {
        const candidate = await storage.getCandidate(job.hiredCandidateId);
        if (candidate) {
          candidateName = candidate.name || "Não informado";
          candidateEmail = candidate.email || "Não informado";
          candidateDocument = candidate.document || "Não informado";
          candidatePhone = candidate.phone || "Não informado";
          candidateBirthDate = candidate.birthDate ? new Date(candidate.birthDate).toLocaleDateString('pt-BR') : "Não informado";
        }
      }
      
      // Get recruiter name
      let recruiterName = "Não informado";
      if (job.recruiterId) {
        const recruiter = await storage.getUser(job.recruiterId);
        if (recruiter) {
          const fullName = [recruiter.firstName, recruiter.lastName].filter(Boolean).join(' ');
          recruiterName = fullName || recruiter.email || "Não informado";
        }
      }
      
      // Get cost center info
      let costCenterCode = "Não informado";
      let costCenterDescription = "Não informado";
      if (job.costCenterId) {
        const costCenters = await storage.getCostCentersByCompany(job.companyId);
        const costCenter = costCenters.find(cc => cc.id === job.costCenterId);
        if (costCenter) {
          costCenterCode = costCenter.code || "Não informado";
          costCenterDescription = costCenter.name || "Não informado";
        }
      }
      
      // Get client info
      let clientName = "Não informado";
      let clientCnpj = "Não informado";
      let clientAddress = "Não informado";
      let clientContact = "Não informado";
      let clientMaxJobs = "Não informado";
      if (job.clientId) {
        const client = await storage.getClient(job.clientId);
        if (client) {
          clientName = client.name || "Não informado";
          clientCnpj = client.cnpj || "Não informado";
          clientAddress = client.address || "Não informado";
          clientContact = client.contactPerson || "Não informado";
          clientMaxJobs = client.maxJobs ? client.maxJobs.toString() : "Não informado";
        }
      }
      
      // Get company info
      let companyName = "Não informado";
      let companyCnpj = "Não informado";
      let companyAddress = "Não informado";
      const company = await storage.getCompany(job.companyId);
      if (company) {
        companyName = company.name || "Não informado";
        companyCnpj = company.cnpj || "Não informado";
        companyAddress = company.address || "Não informado";
      }
      
      // Get work scale and benefits
      let workScaleName = "Não informado";
      let workScaleDetails = "";
      if (job.workScaleId) {
        // Use organization from job or current user
        const orgId = job.organizationId || getOrganizationId(req);
        const workScales = await storage.getWorkScales(false, orgId);
        const workScale = workScales.find(ws => ws.id === job.workScaleId);
        if (workScale) {
          workScaleName = workScale.name || "Não informado";
          const parts = [];
          if (workScale.weeklyHours) parts.push(`${workScale.weeklyHours}h semanais`);
          if (workScale.workDays) parts.push(workScale.workDays);
          if (workScale.breakTime) parts.push(`Intervalo: ${workScale.breakTime}`);
          workScaleDetails = parts.length > 0 ? ` (${parts.join(', ')})` : "";
        }
      }
      
      const benefitsList = job.benefits && job.benefits.length > 0 
        ? job.benefits.join(', ') 
        : "Não informado";
      
      // Import PDFKit
      const PDFKit = await import('pdfkit');
      const PDFDocument = PDFKit.default;
      const doc = new PDFDocument({ margin: 50 });
      
      const jobTitle = job.title || 'Sem título';
      
      // Set response headers
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=dossie-admissao-${jobTitle.replace(/\s+/g, '-')}.pdf`);
      
      // Pipe PDF to response
      doc.pipe(res);
      
      // Add content to PDF
      doc.fontSize(20).font('Helvetica-Bold').text('Dossiê de Admissão', { align: 'center' });
      doc.moveDown();
      doc.fontSize(14).font('Helvetica').text(`Vaga: ${jobTitle}`, { align: 'center' });
      doc.moveDown(2);
      
      // Admission information
      doc.fontSize(12).font('Helvetica-Bold').text('Dados do Candidato Admitido', { underline: true });
      doc.moveDown(0.5);
      
      doc.font('Helvetica-Bold').text('Nome Completo: ', { continued: true });
      doc.font('Helvetica').text(candidateName);
      doc.moveDown(0.3);
      
      doc.font('Helvetica-Bold').text('Email: ', { continued: true });
      doc.font('Helvetica').text(candidateEmail);
      doc.moveDown(0.3);
      
      doc.font('Helvetica-Bold').text('CPF: ', { continued: true });
      doc.font('Helvetica').text(candidateDocument);
      doc.moveDown(0.3);
      
      doc.font('Helvetica-Bold').text('Telefone: ', { continued: true });
      doc.font('Helvetica').text(candidatePhone);
      doc.moveDown(0.3);
      
      doc.font('Helvetica-Bold').text('Data de Nascimento: ', { continued: true });
      doc.font('Helvetica').text(candidateBirthDate);
      doc.moveDown(0.3);
      
      doc.font('Helvetica-Bold').text('Data de Admissão: ', { continued: true });
      doc.font('Helvetica').text(new Date(job.admissionDate).toLocaleDateString('pt-BR'));
      doc.moveDown(2);
      
      // Client information
      doc.fontSize(12).font('Helvetica-Bold').text('Dados do Cliente', { underline: true });
      doc.moveDown(0.5);
      
      doc.font('Helvetica-Bold').text('Razão Social: ', { continued: true });
      doc.font('Helvetica').text(clientName);
      doc.moveDown(0.3);
      
      doc.font('Helvetica-Bold').text('CNPJ: ', { continued: true });
      doc.font('Helvetica').text(clientCnpj);
      doc.moveDown(0.3);
      
      doc.font('Helvetica-Bold').text('Endereço: ', { continued: true });
      doc.font('Helvetica').text(clientAddress);
      doc.moveDown(0.3);
      
      doc.font('Helvetica-Bold').text('Pessoa de Contato: ', { continued: true });
      doc.font('Helvetica').text(clientContact);
      doc.moveDown(0.3);
      
      doc.font('Helvetica-Bold').text('Limite de Vagas: ', { continued: true });
      doc.font('Helvetica').text(clientMaxJobs);
      doc.moveDown(2);
      
      // Company information
      doc.fontSize(12).font('Helvetica-Bold').text('Dados da Empresa', { underline: true });
      doc.moveDown(0.5);
      
      doc.font('Helvetica-Bold').text('Razão Social: ', { continued: true });
      doc.font('Helvetica').text(companyName);
      doc.moveDown(0.3);
      
      doc.font('Helvetica-Bold').text('CNPJ: ', { continued: true });
      doc.font('Helvetica').text(companyCnpj);
      doc.moveDown(0.3);
      
      doc.font('Helvetica-Bold').text('Endereço: ', { continued: true });
      doc.font('Helvetica').text(companyAddress);
      doc.moveDown(0.3);
      
      doc.font('Helvetica-Bold').text('Código Centro de Custo: ', { continued: true });
      doc.font('Helvetica').text(costCenterCode);
      doc.moveDown(0.3);
      
      doc.font('Helvetica-Bold').text('Descrição do Centro de Custo: ', { continued: true });
      doc.font('Helvetica').text(costCenterDescription);
      doc.moveDown(2);
      
      // Job details
      doc.fontSize(12).font('Helvetica-Bold').text('Detalhes da Vaga', { underline: true });
      doc.moveDown(0.5);
      
      doc.font('Helvetica-Bold').text('ID da Vaga: ', { continued: true });
      doc.font('Helvetica').text(job.jobCode || 'Não informado');
      doc.moveDown(0.3);
      
      doc.font('Helvetica-Bold').text('Cargo: ', { continued: true });
      doc.font('Helvetica').text(jobTitle);
      doc.moveDown(0.3);
      
      doc.font('Helvetica-Bold').text('Categoria: ', { continued: true });
      doc.font('Helvetica').text(job.category || 'Não informado');
      doc.moveDown(0.3);
      
      doc.font('Helvetica-Bold').text('Localização: ', { continued: true });
      doc.font('Helvetica').text(job.location || 'Não informado');
      doc.moveDown(0.3);
      
      doc.font('Helvetica-Bold').text('Recrutador Responsável: ', { continued: true });
      doc.font('Helvetica').text(recruiterName);
      doc.moveDown(0.3);
      
      doc.font('Helvetica-Bold').text('Data de Abertura: ', { continued: true });
      doc.font('Helvetica').text(job.openingDate ? new Date(job.openingDate).toLocaleDateString('pt-BR') : 'Não informado');
      doc.moveDown(0.3);
      
      doc.font('Helvetica-Bold').text('Escala de Trabalho: ', { continued: true });
      doc.font('Helvetica').text(workScaleName + workScaleDetails);
      doc.moveDown(0.3);
      
      if (job.minSalary || job.maxSalary) {
        doc.font('Helvetica-Bold').text('Faixa Salarial: ', { continued: true });
        const salaryRange = [];
        if (job.minSalary) salaryRange.push(`R$ ${job.minSalary.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
        if (job.maxSalary) salaryRange.push(`R$ ${job.maxSalary.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
        doc.font('Helvetica').text(salaryRange.join(' - '));
        doc.moveDown(0.3);
      }
      
      doc.font('Helvetica-Bold').text('Benefícios: ', { continued: true });
      doc.font('Helvetica').text(benefitsList);
      doc.moveDown(0.3);
      
      if (job.description) {
        doc.font('Helvetica-Bold').text('Descrição da Vaga:');
        doc.moveDown(0.2);
        doc.font('Helvetica').text(job.description, { align: 'justify' });
        doc.moveDown(0.3);
      }
      
      if (job.requirements) {
        doc.font('Helvetica-Bold').text('Requisitos:');
        doc.moveDown(0.2);
        doc.font('Helvetica').text(job.requirements, { align: 'justify' });
        doc.moveDown(0.3);
      }
      doc.moveDown(2);
      
      // Get status history
      const statusHistory = await storage.getJobStatusHistory(id);
      
      if (statusHistory && statusHistory.length > 0) {
        doc.fontSize(12).font('Helvetica-Bold').text('Histórico de Mudanças de Status', { underline: true });
        doc.moveDown(0.5);
        
        for (const historyItem of statusHistory) {
          doc.fontSize(10).font('Helvetica-Bold').text(`${new Date(historyItem.changedAt).toLocaleString('pt-BR')}`, { continued: true });
          doc.font('Helvetica').text(` - ${historyItem.changerName || historyItem.changerEmail || 'Sistema'}`);
          doc.moveDown(0.2);
          
          doc.fontSize(9).font('Helvetica').text(
            `   De: ${historyItem.previousStatus || 'Criação da vaga'} → Para: ${historyItem.newStatus}`
          );
          doc.moveDown(0.5);
        }
        doc.moveDown(1);
      }
      
      // Footer
      doc.fontSize(10).font('Helvetica').text(
        `Dossiê gerado em ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}`,
        { align: 'center' }
      );
      
      // Finalize PDF
      doc.end();
    } catch (error) {
      console.error("Error generating admission PDF:", error);
      res.status(500).json({ message: "Falha ao gerar PDF de admissão" });
    }
  });

  // Helper function to create approval workflow entries for a job
  async function createJobApprovalWorkflow(job: any, storage: IStorage) {
    if (!job.approvalWorkflowId) {
      console.log('No workflow configured for job, skipping approval creation');
      return;
    }
    
    console.log(`Creating approval workflow entries for job ${job.id} with workflow ${job.approvalWorkflowId}`);
    
    // Get workflow steps
    const workflowSteps = await storage.getWorkflowSteps(job.approvalWorkflowId);
    
    if (!workflowSteps || workflowSteps.length === 0) {
      console.log('No workflow steps found, skipping approval creation');
      return;
    }
    
    console.log(`Found ${workflowSteps.length} workflow steps`);
    
    // Create approval history entry for each step with status='pending'
    // Calculate cumulative deadline based on previous steps
    const jobCreatedAt = job.createdAt ? new Date(job.createdAt) : new Date();
    let cumulativeDays = 0;
    
    for (const step of workflowSteps) {
      // Each step's deadline is calculated from job creation + cumulative days of previous steps + current step's days
      cumulativeDays += (step.deadlineDays || 3);
      const deadline = new Date(jobCreatedAt);
      deadline.setDate(deadline.getDate() + cumulativeDays);
      
      await storage.createJobApprovalHistory({
        jobId: job.id,
        workflowStepId: step.id,
        stepName: step.stepName,
        stepOrder: step.stepOrder,
        status: 'pending',
        deadline: deadline, // Data limite calculada
      });
      
      console.log(`Created approval entry for step ${step.stepOrder}: ${step.stepName} - Deadline: ${deadline.toISOString()}`);
    }
    
    // Update job to set approvalStatus='pending' and currentApprovalStep=1
    await storage.updateJob(job.id, {
      approvalStatus: 'pending',
      currentApprovalStep: 1,
    });
    
    console.log(`Job ${job.id} updated with approval status: pending, current step: 1`);
    
    // Send email notifications to approvers of the first step
    const firstStep = workflowSteps.find(s => s.stepOrder === 1);
    if (firstStep) {
      await sendApprovalNotificationToStep(job, firstStep, workflowSteps.length, storage);
    }
  }
  
  // Helper function to send approval notification emails to approvers of a step
  async function sendApprovalNotificationToStep(
    job: any, 
    step: any, 
    totalSteps: number,
    storage: IStorage
  ) {
    try {
      console.log(`Sending approval notification for step ${step.stepOrder}: ${step.stepName}`);
      
      const approvers: { email: string; name?: string }[] = [];
      
      // Get approvers based on step type
      if (step.stepType === 'user' && step.userId) {
        // Specific user approval
        const user = await storage.getUser(step.userId);
        if (user && user.email) {
          approvers.push({ 
            email: user.email, 
            name: user.firstName && user.lastName 
              ? `${user.firstName} ${user.lastName}` 
              : user.email 
          });
        }
      } else if (step.stepType === 'role' && step.role) {
        // Approval by role - get all users with that role in the same organization
        const users = await storage.getUsersByRole(step.role, job.organizationId);
        for (const user of users) {
          if (user.email) {
            approvers.push({ 
              email: user.email, 
              name: user.firstName && user.lastName 
                ? `${user.firstName} ${user.lastName}` 
                : user.email 
            });
          }
        }
      } else if (step.stepType === 'dual') {
        // Dual approval - both users need to approve
        if (step.userId) {
          const user = await storage.getUser(step.userId);
          if (user && user.email) {
            approvers.push({ 
              email: user.email, 
              name: user.firstName && user.lastName 
                ? `${user.firstName} ${user.lastName}` 
                : user.email 
            });
          }
        }
        if (step.userId2) {
          const user2 = await storage.getUser(step.userId2);
          if (user2 && user2.email) {
            approvers.push({ 
              email: user2.email, 
              name: user2.firstName && user2.lastName 
                ? `${user2.firstName} ${user2.lastName}` 
                : user2.email 
            });
          }
        }
      }
      
      if (approvers.length === 0) {
        console.log('No approvers found for this step, skipping email notification');
        return;
      }
      
      console.log(`Found ${approvers.length} approvers:`, approvers.map(a => a.email).join(', '));
      
      // Get job details for email
      const company = job.companyId ? await storage.getCompany(job.companyId) : null;
      const creator = job.createdBy ? await storage.getUser(job.createdBy) : null;
      const recruiter = job.recruiterId ? await storage.getUser(job.recruiterId) : null;
      const profession = job.professionId ? await storage.getProfession(job.professionId) : null;
      
      const creatorName = creator 
        ? (creator.firstName && creator.lastName 
          ? `${creator.firstName} ${creator.lastName}` 
          : creator.email)
        : 'Sistema';
      
      const recruiterName = recruiter 
        ? (recruiter.firstName && recruiter.lastName 
          ? `${recruiter.firstName} ${recruiter.lastName}` 
          : recruiter.email)
        : undefined;
      
      // Send approval notification
      await emailService.sendApprovalNotification({
        recipients: approvers,
        organizationId: job.organizationId,
        jobData: {
          jobCode: job.jobCode || `JOB-${job.id}`,
          jobTitle: profession?.name || job.title || 'Vaga sem título',
          companyName: company?.name || 'N/A',
          location: job.city || job.location,
          stepName: step.stepName,
          stepOrder: step.stepOrder,
          totalSteps: totalSteps,
          createdBy: creatorName,
          createdAt: new Date(job.createdAt),
          recruiterName: recruiterName,
          contractType: job.contractType,
          salaryMin: job.salaryMin,
          salaryMax: job.salaryMax,
        },
      });
      
      console.log(`Approval notification sent successfully to ${approvers.length} approvers`);
    } catch (error) {
      console.error('Error sending approval notification:', error);
      // Don't throw - we don't want to fail job creation if email fails
    }
  }

  // Job attachment upload endpoint
  app.post('/api/jobs/upload-attachment', isAuthenticated, uploadJobAttachment.single('attachment'), async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'Nenhum arquivo enviado' });
      }
      
      const attachmentUrl = `/uploads/job-attachments/${req.file.filename}`;
      const attachmentName = req.file.originalname;
      const jobId = req.body.jobId;
      
      // If jobId is provided, save to database
      if (jobId) {
        const attachment = await storage.createJobAttachment({
          jobId,
          fileName: attachmentName,
          fileUrl: attachmentUrl,
          fileType: req.file.mimetype,
          fileSize: req.file.size,
        });
        
        return res.json({
          success: true,
          attachment,
          message: 'Arquivo enviado com sucesso'
        });
      }
      
      // If no jobId, just return the file info (for new job creation)
      res.json({
        success: true,
        attachmentUrl,
        attachmentName,
        fileType: req.file.mimetype,
        fileSize: req.file.size,
        message: 'Arquivo enviado com sucesso'
      });
    } catch (error) {
      console.error('Error uploading job attachment:', error);
      res.status(500).json({ message: 'Erro ao enviar arquivo' });
    }
  });

  // Get attachments for a job
  app.get('/api/jobs/:id/attachments', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const attachments = await storage.getJobAttachments(id);
      res.json(attachments);
    } catch (error) {
      console.error('Error getting job attachments:', error);
      res.status(500).json({ message: 'Erro ao buscar anexos' });
    }
  });

  // Delete a job attachment
  app.delete('/api/job-attachments/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      await storage.deleteJobAttachment(id);
      res.json({ success: true, message: 'Anexo excluído com sucesso' });
    } catch (error) {
      console.error('Error deleting job attachment:', error);
      res.status(500).json({ message: 'Erro ao excluir anexo' });
    }
  });

  // Serve job attachment files
  app.get('/uploads/job-attachments/:filename', (req, res) => {
    const { filename } = req.params;
    const filePath = path.join(jobAttachmentsDir, filename);
    
    if (fs.existsSync(filePath)) {
      res.sendFile(filePath);
    } else {
      res.status(404).json({ message: 'Arquivo não encontrado' });
    }
  });

  // Job Notes - Notas imutáveis da vaga
  // Get notes for a job
  app.get('/api/jobs/:id/notes', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const notes = await storage.getJobNotes(id);
      res.json(notes);
    } catch (error) {
      console.error('Error getting job notes:', error);
      res.status(500).json({ message: 'Erro ao buscar notas' });
    }
  });

  // Add a note to a job (only admin and hr_manager can add notes)
  app.post('/api/jobs/:id/notes', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const { content } = req.body;
      const userId = req.user?.id || (req.session as any).user?.id;
      const userRole = req.user?.role || (req.session as any).user?.role;
      
      // Only admin, hr_manager and recruiter can add notes
      if (!['admin', 'super_admin', 'hr_manager', 'recruiter'].includes(userRole)) {
        return res.status(403).json({ message: 'Apenas administradores, gerentes de RH e recrutadores podem adicionar notas' });
      }
      
      if (!content || content.trim() === '') {
        return res.status(400).json({ message: 'O conteúdo da nota é obrigatório' });
      }
      
      const note = await storage.createJobNote(id, content.trim(), userId);
      res.json(note);
    } catch (error) {
      console.error('Error creating job note:', error);
      res.status(500).json({ message: 'Erro ao criar nota' });
    }
  });

  app.post('/api/jobs/import-spreadsheet', isAuthenticated, requireRolePermission('create_jobs'), uploadSpreadsheet.single('file'), async (req: any, res) => {
    try {
      const organizationId = getOrganizationId(req);
      if (!organizationId) return res.status(400).json({ message: "Organization required" });

      if (!req.file) return res.status(400).json({ message: "Nenhum arquivo enviado" });

      const ExcelJSModule = await import('exceljs');
      const ExcelJS = ExcelJSModule.default || ExcelJSModule;
      const workbook = new (ExcelJS as any).Workbook();
      await workbook.xlsx.load(req.file.buffer);
      const worksheet = workbook.worksheets[0];
      if (!worksheet) {
        return res.status(400).json({ message: "Planilha vazia ou sem dados suficientes" });
      }

      const rawData: any[][] = [];
      worksheet.eachRow((row: any) => {
        rawData.push((row.values as any[]).slice(1).map((v: any) => v ?? ""));
      });

      if (!rawData || rawData.length < 2) {
        return res.status(400).json({ message: "Planilha vazia ou sem dados suficientes" });
      }

      const headers = rawData[0].map((h: any) => String(h).trim());
      const rows = rawData.slice(1).filter((row: any[]) => row.some((cell: any) => cell !== "" && cell !== null && cell !== undefined));

      if (rows.length === 0) {
        return res.status(400).json({ message: "Planilha não contém linhas de dados" });
      }

      const orgCompanies = await db.select({ id: companies.id, name: companies.name }).from(companies)
        .where(eq(companies.organizationId, organizationId));
      const orgClients = await db.select({ id: clients.id, name: clients.name }).from(clients)
        .where(eq(clients.organizationId, organizationId));
      const orgDivisions = await db.select({ id: divisions.id, name: divisions.name }).from(divisions)
        .where(eq(divisions.organizationId, organizationId));
      const orgCostCenters = await db.select({ id: costCenters.id, name: costCenters.name, code: costCenters.code, companyId: costCenters.companyId }).from(costCenters)
        .where(eq(costCenters.organizationId, organizationId));
      const orgProfessions = await db.select({ id: professions.id, name: professions.name }).from(professions)
        .where(eq(professions.organizationId, organizationId));

      const sampleRows = rows.slice(0, 5).map((row: any[]) => {
        const obj: Record<string, any> = {};
        headers.forEach((h, i) => { obj[h] = row[i]; });
        return obj;
      });

      const { default: OpenAI } = await import('openai');
      const activeProviderSetting = await storage.getSystemSetting('ai_active_provider');
      const provider = activeProviderSetting?.value || 'openai';
      const keyName = provider === 'openai' ? 'openai_api_key' : `${provider}_api_key`;
      const modelName = provider === 'openai' ? 'openai_model' : `${provider}_model`;
      const apiKeySetting = await storage.getSystemSetting(keyName);
      const modelSetting = await storage.getSystemSetting(modelName);

      if (!apiKeySetting?.value) {
        return res.status(400).json({ message: "IA não configurada. Configure a chave da API em Configurações > SecretsKeys.", notConfigured: true });
      }

      let apiKey = apiKeySetting.value;
      try { if (isEncrypted(apiKey)) apiKey = decrypt(apiKey); } catch {}

      const providerConfigs: Record<string, { baseURL?: string; defaultModel: string; headers?: Record<string, string> }> = {
        openai: { defaultModel: 'gpt-4o' },
        google: { baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/', defaultModel: 'gemini-2.0-flash' },
        anthropic: { baseURL: 'https://api.anthropic.com/v1/', defaultModel: 'claude-sonnet-4-20250514', headers: { 'anthropic-version': '2023-06-01' } },
        groq: { baseURL: 'https://api.groq.com/openai/v1', defaultModel: 'llama-3.3-70b-versatile' },
      };
      const pConfig = providerConfigs[provider] || providerConfigs.openai;
      const clientConfig: any = { apiKey };
      if (pConfig.baseURL) clientConfig.baseURL = pConfig.baseURL;
      if (pConfig.headers) clientConfig.defaultHeaders = pConfig.headers;
      const aiClient = new OpenAI(clientConfig);
      const model = modelSetting?.value || pConfig.defaultModel;

      const systemPrompt = `Você é um assistente que analisa planilhas de vagas de emprego. 
Sua tarefa é mapear os dados da planilha para os campos do sistema de recrutamento.

CAMPOS DO SISTEMA (use exatamente estes nomes):
- title: Título/função da vaga (obrigatório)
- purchaseOrder: Número da PO/Purchase Order
- salaryMin: Salário mínimo (apenas número, ex: "2500.00")
- profession: Nome do cargo/profissão
- costCenter: Nome do centro de custo/estabelecimento
- city: Cidade
- state: Estado (2 letras, ex: "MG", "SP")  
- admissionDate: Data de admissão (formato: YYYY-MM-DD)
- company: Nome da empresa
- client: Nome do cliente
- division: Nome da divisão/diretoria
- department: Departamento
- description: Descrição da vaga
- requirements: Requisitos
- contractType: Tipo de contrato (clt, temporario, pj, intermitente)
- jobType: Tipo (produtiva, improdutiva)
- vacancyQuantity: Quantidade de vagas (número)
- openingReason: Motivo (substituicao, aumento_quadro)
- replacementEmployeeName: Nome do colaborador substituído
- bonus: Valor de bonificação/gratificação
- workHours: Horário de trabalho
- location: Localização

DADOS DISPONÍVEIS NO SISTEMA:
Empresas: ${orgCompanies.map(c => c.name).join(", ") || "nenhuma"}
Clientes: ${orgClients.map(c => c.name).join(", ") || "nenhum"}
Divisões: ${orgDivisions.map(d => d.name).join(", ") || "nenhuma"}
Centros de Custo: ${orgCostCenters.map(cc => cc.name).join(", ") || "nenhum"}
Profissões: ${orgProfessions.map(p => p.name).join(", ") || "nenhuma"}

REGRAS:
1. Analise os cabeçalhos e dados para identificar o mapeamento correto
2. Se um campo da planilha contém um nome que existe nos dados do sistema, use o nome exato do sistema
3. Para company, client, division, costCenter e profession: use o nome mais próximo encontrado nos dados do sistema
4. Se não conseguir mapear um campo, omita-o
5. Datas devem ser convertidas para YYYY-MM-DD
6. Salários devem ser apenas números (sem R$, sem ponto de milhar)
7. Se uma coluna parece ter sempre o mesmo valor, pode ser que seja empresa ou cliente fixo

Responda APENAS com JSON válido, sem markdown, no formato:
{
  "mapping": { "coluna_planilha": "campo_sistema" },
  "jobs": [ { ...campos mapeados para cada linha... } ],
  "notes": "observações sobre o mapeamento"
}`;

      const userMessage = `Analise esta planilha e mapeie os dados:

CABEÇALHOS: ${JSON.stringify(headers)}

AMOSTRA DE DADOS (primeiras ${sampleRows.length} linhas):
${JSON.stringify(sampleRows, null, 2)}

TOTAL DE LINHAS: ${rows.length}

Mapeie TODAS as ${rows.length} linhas, não apenas a amostra. Aqui estão todas as linhas:
${JSON.stringify(rows.map((row: any[]) => {
        const obj: Record<string, any> = {};
        headers.forEach((h, i) => { obj[h] = row[i]; });
        return obj;
      }), null, 2)}`;

      console.log('[Spreadsheet Import] Calling AI to parse spreadsheet...');
      const response = await aiClient.chat.completions.create({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage }
        ],
        temperature: 0.1,
        response_format: { type: "json_object" },
      });

      const aiContent = response.choices[0]?.message?.content;
      if (!aiContent) {
        return res.status(500).json({ message: "IA não retornou resposta" });
      }

      let parsed;
      try {
        parsed = JSON.parse(aiContent);
      } catch {
        return res.status(500).json({ message: "IA retornou resposta inválida" });
      }

      const parsedJobs = parsed.jobs || [];
      console.log(`[Spreadsheet Import] AI parsed ${parsedJobs.length} jobs`);

      res.json({
        success: true,
        totalRows: rows.length,
        parsedJobs,
        mapping: parsed.mapping,
        notes: parsed.notes,
        availableData: {
          companies: orgCompanies.map(c => ({ id: c.id, name: c.name })),
          clients: orgClients.map(c => ({ id: c.id, name: c.name })),
          divisions: orgDivisions.map(d => ({ id: d.id, name: d.name })),
          costCenters: orgCostCenters.map(cc => ({ id: cc.id, name: cc.name, companyId: cc.companyId })),
          professions: orgProfessions.map(p => ({ id: p.id, name: p.name })),
        }
      });
    } catch (error: any) {
      console.error("Error importing spreadsheet:", error);
      res.status(500).json({ message: error?.message || "Erro ao processar planilha" });
    }
  });

  app.post('/api/jobs/import-confirm', isAuthenticated, requireRolePermission('create_jobs'), async (req: any, res) => {
    try {
      const userId = req.user?.id || (req.session as any).user?.id;
      const organizationId = getOrganizationId(req);
      if (!organizationId) return res.status(400).json({ message: "Organization required" });

      const { jobs: jobsToImport } = req.body;
      if (!jobsToImport || !Array.isArray(jobsToImport) || jobsToImport.length === 0) {
        return res.status(400).json({ message: "Nenhuma vaga para importar" });
      }

      const orgCompanies = await db.select({ id: companies.id, name: companies.name }).from(companies)
        .where(eq(companies.organizationId, organizationId));
      const orgClients = await db.select({ id: clients.id, name: clients.name }).from(clients)
        .where(eq(clients.organizationId, organizationId));
      const orgDivisions = await db.select({ id: divisions.id, name: divisions.name }).from(divisions)
        .where(eq(divisions.organizationId, organizationId));
      const orgCostCenters = await db.select({ id: costCenters.id, name: costCenters.name, code: costCenters.code, companyId: costCenters.companyId }).from(costCenters)
        .where(eq(costCenters.organizationId, organizationId));
      const orgProfessions = await db.select({ id: professions.id, name: professions.name }).from(professions)
        .where(eq(professions.organizationId, organizationId));

      const findByName = (list: { id: string; name: string }[], name: string) => {
        if (!name) return null;
        const lower = name.toLowerCase().trim();
        return list.find(item => item.name.toLowerCase().trim() === lower)
          || list.find(item => item.name.toLowerCase().includes(lower) || lower.includes(item.name.toLowerCase()));
      };

      const created: any[] = [];
      const errors: any[] = [];

      for (let i = 0; i < jobsToImport.length; i++) {
        const job = jobsToImport[i];
        try {
          const company = findByName(orgCompanies, job.company);
          const client = findByName(orgClients, job.client);
          const division = findByName(orgDivisions, job.division);

          if (!client) {
            errors.push({ row: i + 1, title: job.title, error: `Cliente "${job.client}" não encontrado` });
            continue;
          }

          let professionId: string | null = null;
          const profName = (job.profession || job.title || "").trim();
          if (profName) {
            const existing = findByName(orgProfessions, profName);
            if (existing) {
              professionId = existing.id;
            } else {
              const [newProf] = await db.insert(professions).values({
                organizationId,
                name: profName,
                isActive: true,
              }).returning();
              professionId = newProf.id;
              orgProfessions.push({ id: newProf.id, name: profName });
            }
          }

          let costCenterId: string | null = null;
          if (job.costCenter) {
            const ccName = job.costCenter.trim().toLowerCase();
            const companyScoped = company ? orgCostCenters.filter(cc => cc.companyId === company.id) : orgCostCenters;
            const found = companyScoped.find(cc => cc.name.toLowerCase() === ccName)
              || companyScoped.find(cc => cc.name.toLowerCase().includes(ccName) || ccName.includes(cc.name.toLowerCase()))
              || orgCostCenters.find(cc => cc.name.toLowerCase() === ccName);
            if (found) costCenterId = found.id;
          }

          const slaDeadline = new Date();
          slaDeadline.setDate(slaDeadline.getDate() + 14);

          const jobData: any = {
            organizationId,
            title: job.title || profName || "Vaga Importada",
            professionId,
            companyId: company?.id || null,
            clientId: client.id,
            divisionId: division?.id || null,
            costCenterId,
            city: job.city || null,
            state: job.state ? job.state.toUpperCase().substring(0, 2) : null,
            department: job.department || null,
            location: job.location || (job.city && job.state ? `${job.city} - ${job.state.toUpperCase()}` : null),
            description: job.description || null,
            requirements: job.requirements || null,
            salaryMin: job.salaryMin || null,
            bonus: job.bonus || null,
            purchaseOrder: job.purchaseOrder || null,
            contractType: ['clt', 'temporario', 'pj', 'intermitente'].includes(job.contractType) ? job.contractType : 'clt',
            jobType: ['produtiva', 'improdutiva'].includes(job.jobType) ? job.jobType : 'produtiva',
            openingReason: ['substituicao', 'aumento_quadro'].includes(job.openingReason) ? job.openingReason : null,
            replacementEmployeeName: job.replacementEmployeeName || null,
            vacancyQuantity: parseInt(job.vacancyQuantity) || 1,
            workHours: job.workHours || null,
            admissionDate: job.admissionDate ? new Date(job.admissionDate) : null,
            openingDate: new Date(),
            status: 'nova_vaga',
            slaDeadline,
            createdBy: userId,
          };

          if (jobData.purchaseOrder) jobData.jobCode = jobData.purchaseOrder;

          const qty = jobData.vacancyQuantity || 1;
          if (qty > 1) {
            for (let q = 0; q < qty; q++) {
              try {
                const jobCopy = { ...jobData, vacancyQuantity: 1 };
                delete jobCopy.jobCode;
                const newJob = await storage.createJob(jobCopy);
                await createJobApprovalWorkflow(newJob, storage);
                created.push({ row: i + 1, title: newJob.title, id: newJob.id });
              } catch (qErr: any) {
                errors.push({ row: i + 1, title: jobData.title || `Linha ${i + 1}`, error: `Cópia ${q + 1}/${qty}: ${qErr?.message || "Erro"}` });
              }
            }
          } else {
            const newJob = await storage.createJob(jobData);
            await createJobApprovalWorkflow(newJob, storage);
            created.push({ row: i + 1, title: newJob.title, id: newJob.id });
          }
        } catch (err: any) {
          errors.push({ row: i + 1, title: job.title || `Linha ${i + 1}`, error: err?.message || "Erro desconhecido" });
        }
      }

      res.json({
        success: true,
        created: created.length,
        errors: errors.length,
        details: { created, errors },
      });
    } catch (error: any) {
      console.error("Error confirming import:", error);
      res.status(500).json({ message: error?.message || "Erro ao importar vagas" });
    }
  });

  app.post('/api/jobs', isAuthenticated, requireRolePermission('create_jobs'), async (req: any, res) => {
    try {
      const userId = req.user?.id || (req.session as any).user?.id;
      const organizationId = getOrganizationId(req);
      
      console.log("=== DEBUG JOB CREATION ===");
      console.log("Request body:", JSON.stringify(req.body, null, 2));
      
      let slaLimitDays = 14;
      if (req.body.divisionId) {
        const division = await storage.getDivision(req.body.divisionId);
        if (division?.slaLimit) slaLimitDays = division.slaLimit;
      }
      if (slaLimitDays === 14 && req.body.clientId) {
        const client = await storage.getClient(req.body.clientId);
        if (client?.slaLimit) slaLimitDays = client.slaLimit;
      }
      if (slaLimitDays === 14 && organizationId) {
        const org = await storage.getOrganization(organizationId);
        if (org?.defaultSlaLimit) slaLimitDays = org.defaultSlaLimit;
      }
      
      const slaDeadline = new Date();
      slaDeadline.setDate(slaDeadline.getDate() + slaLimitDays);
      
      // Clean the data - remove empty strings and convert to proper types
      const cleanedBody = Object.fromEntries(
        Object.entries(req.body).filter(([_, v]) => v !== "" && v !== null && v !== undefined)
      );
      
      console.log("Cleaned body:", JSON.stringify(cleanedBody, null, 2));
      
      // Don't set createdBy in AUTH_BYPASS mode since the user doesn't exist in DB
      const dataToValidate: any = {
        ...cleanedBody,
        organizationId, // CRITICAL: Set organizationId from logged-in user
        slaDeadline: slaDeadline.toISOString(),
      };
      
      // Only set createdBy if not in bypass mode and user exists
      if (process.env.AUTH_BYPASS !== 'true') {
        dataToValidate.createdBy = userId;
      }
      
      const validatedData = insertJobSchema.parse(dataToValidate);
      
      console.log("Validated data:", JSON.stringify(validatedData, null, 2));
      console.log("🔍 approvalWorkflowId in validatedData:", validatedData.approvalWorkflowId);
      
      // Convert ISO strings to Date objects for Drizzle timestamp columns
      const jobDataForDb: any = { ...validatedData };
      
      console.log("🔍 approvalWorkflowId in jobDataForDb:", jobDataForDb.approvalWorkflowId);
      console.log("Before date conversion - slaDeadline type:", typeof jobDataForDb.slaDeadline, "value:", jobDataForDb.slaDeadline);
      
      const dateFields = ['openingDate', 'startDate', 'expiresAt', 'slaDeadline', 'admissionDate', 'terminationDate', 'completedAt', 'approvedAt'];
      for (const field of dateFields) {
        if (jobDataForDb[field] && typeof jobDataForDb[field] === 'string') {
          jobDataForDb[field] = new Date(jobDataForDb[field]);
        }
      }
      
      // Convert string fields to arrays for PostgreSQL ARRAY columns
      if (jobDataForDb.nrTypes && typeof jobDataForDb.nrTypes === 'string') {
        jobDataForDb.nrTypes = jobDataForDb.nrTypes.split(',').map((s: string) => s.trim()).filter((s: string) => s.length > 0);
      }
      if (jobDataForDb.cnhCategories && typeof jobDataForDb.cnhCategories === 'string') {
        jobDataForDb.cnhCategories = jobDataForDb.cnhCategories.split(',').map((s: string) => s.trim()).filter((s: string) => s.length > 0);
      }
      
      console.log("Date conversion complete. About to call storage.createJob");
      
      if (jobDataForDb.startDate && jobDataForDb.openingDate) {
        const opening = new Date(jobDataForDb.openingDate);
        const minStart = new Date(opening);
        minStart.setDate(minStart.getDate() + slaLimitDays);
        minStart.setHours(0, 0, 0, 0);
        const startDateCheck = new Date(jobDataForDb.startDate);
        startDateCheck.setHours(0, 0, 0, 0);
        if (startDateCheck < minStart) {
          return res.status(400).json({ 
            message: `Data de início deve ser no mínimo ${slaLimitDays} dias após a data de abertura (SLA)` 
          });
        }
      }
      
      // Validate profession exists and is active  
      const profession = await storage.getProfession(validatedData.professionId);
      if (!profession || !profession.isActive) {
        return res.status(400).json({ message: "Profissão inválida ou inativa" });
      }
      
      // Require companyId for authorization
      if (!validatedData.companyId) {
        return res.status(400).json({ message: "Empresa é obrigatória" });
      }
      
      // Require clientId for quota validation
      if (!validatedData.clientId) {
        return res.status(400).json({ message: "Cliente é obrigatório" });
      }
      
      // Nota: Verificação de permissão create_jobs já é feita pelo middleware requireRolePermission
      
      // === VALIDAÇÃO DE POLÍTICA E DISPONIBILIDADE DE VAGAS ===
      
      // 1. Buscar política de criação de vagas
      const quotaPolicy = await storage.getSystemSetting('job_creation_quota_policy');
      const policy = quotaPolicy?.value || 'allow'; // Default: allow
      
      console.log(`Política de criação de vagas: ${policy}`);
      
      // 2. Buscar limite de vagas para esta profissão e cliente
      const professionLimit = await storage.getClientProfessionLimit(
        validatedData.clientId,
        validatedData.professionId
      );
      
      console.log('Limite de profissão:', professionLimit);
      
      // Se a política for "allow", não precisa validar limites
      if (policy !== 'allow') {
        if (!professionLimit) {
          return res.status(400).json({ 
            message: `Limite de vagas não configurado para a profissão "${profession.name}" neste cliente` 
          });
        }
      }
      
      // 3. Contar vagas ativas desta profissão para este cliente (apenas se houver limite)
      const quantity = jobDataForDb.vacancyQuantity || 1;
      
      if (professionLimit) {
        const activeJobsCount = await storage.countActiveJobsByClientAndProfession(
          validatedData.clientId,
          validatedData.professionId
        );
        
        const futureCount = activeJobsCount + quantity;
        
        console.log(`Vagas ativas: ${activeJobsCount}, Novas: ${quantity}, Total futuro: ${futureCount}, Limite: ${professionLimit.maxJobs}`);
        
        // 4. Aplicar política de criação de vagas
        if (futureCount > professionLimit.maxJobs) {
        const availableSlots = Math.max(0, professionLimit.maxJobs - activeJobsCount);
        
        if (policy === 'block') {
          return res.status(400).json({ 
            message: `Limite de vagas excedido! Cliente possui ${activeJobsCount} vagas ativas de ${professionLimit.maxJobs} permitidas para "${profession.name}". Disponível: ${availableSlots} vaga(s).`,
            quota: {
              active: activeJobsCount,
              limit: professionLimit.maxJobs,
              available: availableSlots,
              requested: quantity
            }
          });
        } else if (policy === 'require_approval') {
          // Marcar vaga como criada com irregularidade
          jobDataForDb.createdWithIrregularity = true;
          console.log('Vaga será criada com irregularidade (requer aprovação)');
        }
        // Se policy === 'allow', continua normalmente mesmo excedendo o limite
        }
      } else {
        console.log('Nenhum limite de profissão configurado, criando vaga sem validação de quota');
      }
      
      // If vacancyQuantity > 1, create multiple job records
      
      // Extract attachments from request body (if any)
      const attachments = req.body.attachments || [];
      
      if (quantity > 1) {
        const createdJobs = [];
        
        for (let i = 0; i < quantity; i++) {
          try {
            const jobCopy = { ...jobDataForDb };
            jobCopy.vacancyQuantity = 1;
            
            const job = await storage.createJob(jobCopy);
            
            await createJobApprovalWorkflow(job, storage);
            
            for (const att of attachments) {
              await storage.createJobAttachment({
                jobId: job.id,
                fileName: att.fileName,
                fileUrl: att.fileUrl,
                fileType: att.fileType,
                fileSize: att.fileSize,
              });
            }
            
            createdJobs.push(job);

            if (organizationId) {
              runAutomations("job_created", {}, { organizationId, jobId: job.id, jobTitle: job.title || "" });
            }
          } catch (innerErr: any) {
            console.error(`Error creating job ${i + 1} of ${quantity}:`, innerErr?.message);
          }
        }
        
        console.log(`Created ${createdJobs.length} of ${quantity} job records`);
        if (createdJobs.length === 0) {
          return res.status(500).json({ message: `Falha ao criar as ${quantity} vagas. Nenhuma vaga foi criada.` });
        }
        res.status(201).json({ ...createdJobs[0], _createdCount: createdJobs.length, _requestedCount: quantity });
      } else {
        const job = await storage.createJob(jobDataForDb);
        
        // Create approval workflow entries if workflow is configured
        await createJobApprovalWorkflow(job, storage);
        
        // Save attachments for this job
        for (const att of attachments) {
          await storage.createJobAttachment({
            jobId: job.id,
            fileName: att.fileName,
            fileUrl: att.fileUrl,
            fileType: att.fileType,
            fileSize: att.fileSize,
          });
        }
        
        if (organizationId) {
          runAutomations("job_created", {}, { organizationId, jobId: job.id, jobTitle: job.title || "" });
        }

        res.status(201).json(job);
      }
    } catch (error) {
      console.error("Error creating job:", error);
      res.status(400).json({ message: "Invalid job data" });
    }
  });

  app.put('/api/jobs/:id', isAuthenticated, async (req: any, res) => {
    console.log("=== PUT /api/jobs/:id chamado ===");
    console.log("Job ID:", req.params.id);
    console.log("Body recebido:", JSON.stringify(req.body, null, 2));
    try {
      const { id } = req.params;
      const userId = req.user?.id || (req.session as any).user?.id;
      const userRole = req.user?.role || (req.session as any).user?.role;
      
      // First load the job to get its actual companyId for authorization
      const existingJob = await storage.getJob(id);
      if (!existingJob) {
        return res.status(404).json({ message: "Job not found" });
      }
      
      // Check permission using the job's actual companyId
      if (!existingJob.companyId) {
        return res.status(400).json({ message: "Job has no associated company" });
      }
      
      const isOnlyAssigningRecruiter = Object.keys(req.body).length === 1 && 'recruiterId' in req.body;
      
      if (isOnlyAssigningRecruiter) {
        const hasPermission = await storage.checkUserPermission(userId, existingJob.companyId, 'assign_to_jobs');
        if (!hasPermission) {
          return res.status(403).json({ message: "Insufficient permissions" });
        }
      } else {
        const isAdmin = userRole === 'admin' || userRole === 'super_admin';
        const hasEditPermission = await storage.checkUserPermission(userId, existingJob.companyId, 'edit_jobs');
        if (!isAdmin && !hasEditPermission) {
          return res.status(403).json({ message: "Você não tem permissão para editar vagas" });
        }
      }
      
      const validatedData = insertJobSchema.partial().parse(req.body);
      
      // Convert date strings to Date objects for database
      if (validatedData.openingDate && typeof validatedData.openingDate === 'string') {
        validatedData.openingDate = new Date(validatedData.openingDate);
      }
      if (validatedData.startDate && typeof validatedData.startDate === 'string') {
        validatedData.startDate = new Date(validatedData.startDate);
      }
      if (validatedData.closingDate && typeof validatedData.closingDate === 'string') {
        validatedData.closingDate = new Date(validatedData.closingDate);
      }
      if (validatedData.admissionDate && typeof validatedData.admissionDate === 'string') {
        validatedData.admissionDate = new Date(validatedData.admissionDate);
      }
      if (validatedData.approvedAt && typeof validatedData.approvedAt === 'string') {
        validatedData.approvedAt = new Date(validatedData.approvedAt);
      }
      
      // Convert array fields - ensure they're arrays for PostgreSQL
      if (validatedData.nrTypes !== undefined) {
        if (typeof validatedData.nrTypes === 'string') {
          validatedData.nrTypes = validatedData.nrTypes.split(',').filter(Boolean);
        }
      }
      if (validatedData.cnhCategories !== undefined) {
        if (typeof validatedData.cnhCategories === 'string') {
          validatedData.cnhCategories = validatedData.cnhCategories.split(',').filter(Boolean);
        }
      }
      
      if (validatedData.startDate) {
        const openingForSla = validatedData.openingDate ? new Date(validatedData.openingDate) : (existingJob.openingDate ? new Date(existingJob.openingDate) : null);
        if (openingForSla) {
          let updateSlaLimit = 14;
          const divId = validatedData.divisionId || existingJob.divisionId;
          if (divId) {
            const div = await storage.getDivision(divId);
            if (div?.slaLimit) updateSlaLimit = div.slaLimit;
          }
          if (updateSlaLimit === 14) {
            const cId = validatedData.clientId || existingJob.clientId;
            if (cId) {
              const cl = await storage.getClient(cId);
              if (cl?.slaLimit) updateSlaLimit = cl.slaLimit;
            }
          }
          const minStartUpdate = new Date(openingForSla);
          minStartUpdate.setDate(minStartUpdate.getDate() + updateSlaLimit);
          minStartUpdate.setHours(0, 0, 0, 0);
          const startCheck = new Date(validatedData.startDate);
          startCheck.setHours(0, 0, 0, 0);
          if (startCheck < minStartUpdate) {
            return res.status(400).json({ 
              message: `Data de início deve ser no mínimo ${updateSlaLimit} dias após a data de abertura (SLA)` 
            });
          }
        }
      }
      
      // BUSINESS RULE 1: Jobs that are "cancelada" or "reprovada" are permanently closed
      // NO ONE can change their status anymore
      const permanentlyClosedStatuses = ['cancelada', 'reprovada'];
      if (permanentlyClosedStatuses.includes(existingJob.status || '')) {
        return res.status(403).json({ 
          message: `Esta vaga está ${existingJob.status === 'cancelada' ? 'cancelada' : 'reprovada'} e não pode ser editada.` 
        });
      }
      
      // BUSINESS RULE 2: Recruiters cannot change status of jobs that are "aberto"
      // UNLESS there are no approval workflows configured for the organization
      if (validatedData.status && validatedData.status !== existingJob.status) {
        const sessionUser = (req.session as any).user;
        const userRole = sessionUser?.role;
        
        if (userRole !== 'admin' && userRole !== 'super_admin') {
          const orgWorkflows = await storage.getApprovalWorkflows(organizationId);
          const hasApprovalWorkflows = orgWorkflows && orgWorkflows.length > 0;
          
          const lockedStatuses = hasApprovalWorkflows ? ['aberto', 'cancelado', 'reprovada'] : ['cancelado', 'reprovada'];
          
          if (lockedStatuses.includes(existingJob.status || '')) {
            return res.status(403).json({ 
              message: 'Apenas administradores podem alterar o status desta vaga.' 
            });
          }
          
          const adminOnlyStatuses = hasApprovalWorkflows ? ['aberto', 'cancelado', 'aprovada', 'reprovada'] : ['cancelado', 'reprovada'];
          
          if (adminOnlyStatuses.includes(validatedData.status)) {
            return res.status(403).json({ 
              message: 'Apenas administradores podem definir este status.' 
            });
          }
        }
      }
      
      // Validate profession exists and is active if being updated
      if (validatedData.professionId) {
        const profession = await storage.getProfession(validatedData.professionId);
        if (!profession || !profession.isActive) {
          return res.status(400).json({ message: "Invalid or inactive profession" });
        }
      }
      
      // Prevent changing companyId via update (security measure)
      delete validatedData.companyId;
      
      // If AUTH_BYPASS is enabled, don't include recruiterId if it's the demo user
      const authBypass = process.env.AUTH_BYPASS === 'true';
      if (authBypass && validatedData.recruiterId === 'demo-user-bypass') {
        delete validatedData.recruiterId;
      }
      
      // Record status change in history if status is being updated
      if (validatedData.status && validatedData.status !== existingJob.status) {
        await storage.createJobStatusHistory({
          jobId: id,
          previousStatus: existingJob.status || undefined,
          newStatus: validatedData.status,
          changedBy: userId,
        });
      }
      
      // QUOTA VALIDATION: Check if update would violate profession limits
      const activeStatuses = ['aberto', 'nova_vaga', 'aprovada', 'em_recrutamento', 'em_dp', 'em_admissao'];
      const wasActive = activeStatuses.includes(existingJob.status || '');
      const willBeActive = validatedData.status ? activeStatuses.includes(validatedData.status) : wasActive;
      const quantityChange = validatedData.vacancyQuantity !== undefined;
      
      // Only validate if:
      // 1. Status is changing from inactive to active (reopening job), OR
      // 2. Quantity is changing while job is/will be active
      if ((!wasActive && willBeActive) || (willBeActive && quantityChange)) {
        const quotaPolicy = await storage.getSystemSetting('job_creation_quota_policy');
        const policy = quotaPolicy?.value || 'allow';
        
        if (policy !== 'allow' && existingJob.clientId && existingJob.professionId) {
          const professionLimit = await storage.getClientProfessionLimit(
            existingJob.clientId,
            existingJob.professionId
          );
          
          if (professionLimit) {
            // Count current active jobs (includes this job if it's currently active)
            const currentActiveCount = await storage.countActiveJobsByClientAndProfession(
              existingJob.clientId,
              existingJob.professionId
            );
            
            // Calculate projected usage correctly:
            // Start with current count, subtract this job's current contribution, add new contribution
            const currentJobContribution = wasActive ? (existingJob.vacancyQuantity || 1) : 0;
            const newJobContribution = willBeActive ? (validatedData.vacancyQuantity || existingJob.vacancyQuantity || 1) : 0;
            const projectedCount = currentActiveCount - currentJobContribution + newJobContribution;
            
            if (projectedCount > professionLimit.maxJobs) {
              const netIncrease = newJobContribution - currentJobContribution;
              const availableSlots = Math.max(0, professionLimit.maxJobs - currentActiveCount);
              
              if (policy === 'block') {
                const profession = await storage.getProfession(existingJob.professionId);
                return res.status(400).json({ 
                  message: `Limite de vagas excedido! Cliente possui ${currentActiveCount} vagas ativas de ${professionLimit.maxJobs} permitidas para "${profession?.name || 'esta profissão'}". Disponível: ${availableSlots} vaga(s).`,
                  quota: {
                    active: currentActiveCount,
                    limit: professionLimit.maxJobs,
                    available: availableSlots,
                    requested: netIncrease
                  }
                });
              } else if (policy === 'require_approval') {
                // Mark as created with irregularity if reopening/increasing
                validatedData.createdWithIrregularity = true;
              }
            }
          }
        }
      }
      
      const job = await storage.updateJob(id, validatedData);
      res.json(job);
    } catch (error) {
      console.error("Error updating job:", error);
      res.status(400).json({ message: "Invalid job data" });
    }
  });

  // Job integration flag update endpoint
  app.patch('/api/jobs/:id/integration', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const { integrationDone } = req.body;
      
      const existingJob = await storage.getJob(id);
      if (!existingJob) {
        return res.status(404).json({ message: "Job not found" });
      }
      
      const updatedJob = await storage.updateJob(id, { integrationDone: !!integrationDone });
      res.json(updatedJob);
    } catch (error) {
      console.error("Error updating job integration flag:", error);
      res.status(500).json({ message: "Failed to update integration flag" });
    }
  });

  // Integration fields CRUD
  app.get('/api/integration-fields', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.user?.organizationId || null;
      const includeInactive = req.query.includeInactive === 'true';
      const fields = await storage.getIntegrationFields(organizationId, includeInactive);
      res.json(fields);
    } catch (error) {
      console.error("Error fetching integration fields:", error);
      res.status(500).json({ message: "Failed to fetch integration fields" });
    }
  });

  app.post('/api/integration-fields', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.user?.organizationId || null;
      const field = await storage.createIntegrationField({ ...req.body, organizationId });
      res.status(201).json(field);
    } catch (error) {
      console.error("Error creating integration field:", error);
      res.status(500).json({ message: "Failed to create integration field" });
    }
  });

  app.put('/api/integration-fields/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const updated = await storage.updateIntegrationField(id, req.body);
      res.json(updated);
    } catch (error) {
      console.error("Error updating integration field:", error);
      res.status(500).json({ message: "Failed to update integration field" });
    }
  });

  app.delete('/api/integration-fields/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      await storage.deleteIntegrationField(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting integration field:", error);
      res.status(500).json({ message: "Failed to delete integration field" });
    }
  });

  // Job integration values
  app.get('/api/jobs/:id/integration-values', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const values = await storage.getJobIntegrationValues(id);
      res.json(values);
    } catch (error) {
      console.error("Error fetching job integration values:", error);
      res.status(500).json({ message: "Failed to fetch job integration values" });
    }
  });

  app.put('/api/jobs/:id/integration-values/:fieldId', isAuthenticated, async (req: any, res) => {
    try {
      const { id, fieldId } = req.params;
      const body = req.body;
      const updateData: Record<string, any> = {};
      if ('checkboxValue' in body) updateData.checkboxValue = body.checkboxValue;
      if ('textValue' in body) updateData.textValue = body.textValue;
      if ('dateValue' in body) updateData.dateValue = body.dateValue ? new Date(body.dateValue + 'T12:00:00') : null;
      const result = await storage.upsertJobIntegrationValue(id, fieldId, updateData);
      res.json(result);
    } catch (error) {
      console.error("Error updating job integration value:", error);
      res.status(500).json({ message: "Failed to update job integration value" });
    }
  });

  // Job status update endpoint
  app.patch('/api/jobs/:id/status', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const { status, reason } = req.body;
      const userId = req.user?.id || (req.session as any).user?.id;
      
      // Validate status by checking if it exists in job_statuses table
      // MULTI-TENANCY: Use req.organizationId (considers impersonation)
      const organizationId = (req as any).organizationId;
      const jobStatuses = await storage.getJobStatuses(false, organizationId);
      const validStatuses = jobStatuses.map(s => s.key);
      if (!status || !validStatuses.includes(status)) {
        return res.status(400).json({ message: "Invalid status provided" });
      }
      
      // First load the job to get its actual companyId for authorization
      const existingJob = await storage.getJob(id);
      if (!existingJob) {
        return res.status(404).json({ message: "Job not found" });
      }
      
      // BUSINESS RULE 1: Jobs that are "cancelada" or "reprovada" are permanently closed
      // NO ONE can change their status anymore
      const permanentlyClosedStatuses = ['cancelada', 'reprovada'];
      if (permanentlyClosedStatuses.includes(existingJob.status || '')) {
        return res.status(403).json({ 
          message: `Esta vaga está ${existingJob.status === 'cancelada' ? 'cancelada' : 'reprovada'} e não pode ter seu status alterado.` 
        });
      }
      
      // BUSINESS RULE 2: Only privileged roles can change certain critical statuses
      const sessionUser = (req.session as any).user;
      const userRole = sessionUser?.role;

      // Roles with full status management permissions (equivalent to admin for status changes)
      const privilegedRoles = ['admin', 'super_admin', 'hr_manager', 'departamento_pessoal'];
      const isPrivileged = privilegedRoles.includes(userRole);

      // Statuses that only privileged roles can change FROM
      const lockedStatuses = ['cancelado', 'reprovada'];
      
      if (lockedStatuses.includes(existingJob.status || '') && !isPrivileged) {
        return res.status(403).json({ 
          message: 'Apenas administradores podem alterar o status desta vaga.' 
        });
      }
      
      // Statuses that only privileged roles can set (recruiters cannot change TO these)
      const adminOnlyStatuses = ['cancelado', 'aprovada', 'reprovada'];
      
      if (adminOnlyStatuses.includes(status) && !isPrivileged) {
        return res.status(403).json({ 
          message: 'Apenas administradores podem definir este status.' 
        });
      }
      
      // Check permission using the job's actual companyId
      if (!existingJob.companyId) {
        return res.status(400).json({ message: "Job has no associated company" });
      }
      
      // Allow edit_jobs permission for departamento_pessoal role directly (bypass company-specific check)
      const rolesWithEditPermission = ['admin', 'hr_manager', 'departamento_pessoal', 'recruiter'];
      const hasRolePermission = rolesWithEditPermission.includes(userRole);
      
      const hasPermission = hasRolePermission || await storage.checkUserPermission(userId, existingJob.companyId, 'edit_jobs');
      console.log(`[Permission Check] User ${userId} role: ${userRole}, hasRolePermission: ${hasRolePermission}, hasPermission: ${hasPermission}`);
      
      if (!hasPermission) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }
      
      // Get the status object to check color and get status ID
      const newStatusObj = jobStatuses.find(s => s.key === status);
      const previousStatusObj = jobStatuses.find(s => s.key === existingJob.status);
      
      // Record status change in history before updating
      await storage.createJobStatusHistory({
        jobId: id,
        previousStatus: existingJob.status || undefined,
        newStatus: status,
        changedBy: userId,
        reason: reason || undefined,
      });
      
      // QUOTA VALIDATION: Check if status change would violate profession limits
      const activeStatuses = ['aberto', 'nova_vaga', 'aprovada', 'em_recrutamento', 'em_dp', 'em_admissao'];
      const wasActive = activeStatuses.includes(existingJob.status || '');
      const willBeActive = activeStatuses.includes(status);
      let markAsIrregular = false;
      
      // Only validate if reopening (inactive → active)
      if (!wasActive && willBeActive) {
        const quotaPolicy = await storage.getSystemSetting('job_creation_quota_policy');
        const policy = quotaPolicy?.value || 'allow';
        
        if (policy !== 'allow' && existingJob.clientId && existingJob.professionId) {
          const professionLimit = await storage.getClientProfessionLimit(
            existingJob.clientId,
            existingJob.professionId
          );
          
          if (professionLimit) {
            const currentActiveCount = await storage.countActiveJobsByClientAndProfession(
              existingJob.clientId,
              existingJob.professionId
            );
            
            // Calculate projected usage: current - 0 (was inactive) + new contribution
            const newJobContribution = existingJob.vacancyQuantity || 1;
            const projectedCount = currentActiveCount + newJobContribution;
            
            if (projectedCount > professionLimit.maxJobs) {
              const availableSlots = Math.max(0, professionLimit.maxJobs - currentActiveCount);
              
              if (policy === 'block') {
                const profession = await storage.getProfession(existingJob.professionId);
                return res.status(400).json({ 
                  message: `Limite de vagas excedido! Cliente possui ${currentActiveCount} vagas ativas de ${professionLimit.maxJobs} permitidas para "${profession?.name || 'esta profissão'}". Disponível: ${availableSlots} vaga(s).`,
                  quota: {
                    active: currentActiveCount,
                    limit: professionLimit.maxJobs,
                    available: availableSlots,
                    requested: newJobContribution
                  }
                });
              } else if (policy === 'require_approval') {
                // Mark to set irregularity flag along with status
                markAsIrregular = true;
              }
            }
          }
        }
      }
      
      // Update status (and irregularity flag if needed)
      const updateData: any = { status };
      if (markAsIrregular) {
        updateData.createdWithIrregularity = true;
      }
      const job = await storage.updateJob(id, updateData);
      
      // Send email notification if enabled for this status
      if (newStatusObj?.id) {
        try {
          // Check if email notifications are enabled for this status
          // MULTI-TENANCY: Use req.organizationId (considers impersonation)
          const allNotificationSettings = await storage.getStatusNotificationSettings(organizationId);
          const notificationSetting = allNotificationSettings.find(s => s.jobStatusId === newStatusObj.id);
          
          if (notificationSetting?.emailNotificationEnabled) {
            // Get user who made the change
            const changedByUser = await storage.getUser(userId);
            
            // Get company info
            const company = existingJob.companyId ? await storage.getCompany(existingJob.companyId) : null;
            
            // Get recruiter info
            let recruiterName: string | undefined;
            if (existingJob.recruiterId) {
              const recruiter = await storage.getUser(existingJob.recruiterId);
              recruiterName = recruiter ? `${recruiter.firstName || ''} ${recruiter.lastName || ''}`.trim() || recruiter.email || undefined : undefined;
            }
            
            // Get creator info
            let creatorName: string | undefined;
            if (existingJob.createdBy) {
              const creator = await storage.getUser(existingJob.createdBy);
              creatorName = creator ? `${creator.firstName || ''} ${creator.lastName || ''}`.trim() || creator.email || undefined : undefined;
            }
            
            // Build recipient list (in a real scenario, this would be configurable)
            const recipients = [];
            
            // Add recruiter email if available
            if (existingJob.recruiterId) {
              const recruiter = await storage.getUser(existingJob.recruiterId);
              if (recruiter?.email) {
                const name = `${recruiter.firstName || ''} ${recruiter.lastName || ''}`.trim() || recruiter.email;
                recipients.push({ email: recruiter.email, name });
              }
            }
            
            // Add creator email if available and different from recruiter
            if (existingJob.createdBy && existingJob.createdBy !== existingJob.recruiterId) {
              const creator = await storage.getUser(existingJob.createdBy);
              if (creator?.email) {
                const name = `${creator.firstName || ''} ${creator.lastName || ''}`.trim() || creator.email;
                recipients.push({ email: creator.email, name });
              }
            }
            
            // Send email if we have recipients and organizationId
            // Try to get organizationId from company, or fall back to the user making the change
            const organizationId = company?.organizationId || changedByUser?.organizationId;
            if (recipients.length > 0 && organizationId) {
              await emailService.sendStatusChangeNotification({
                recipients,
                organizationId,
                jobData: {
                  jobCode: existingJob.jobCode || 'N/A',
                  jobTitle: existingJob.title || 'N/A',
                  companyName: company?.name || 'N/A',
                  location: existingJob.location || undefined,
                  previousStatus: previousStatusObj?.label || existingJob.status || 'N/A',
                  newStatus: newStatusObj.label,
                  statusColor: newStatusObj.color || '#667eea',
                  changedBy: changedByUser ? `${changedByUser.firstName || ''} ${changedByUser.lastName || ''}`.trim() || changedByUser.email || 'Sistema' : 'Sistema',
                  changedAt: new Date(),
                  recruiterName,
                  creatorName,
                  contractType: existingJob.contractType || undefined,
                  salaryMin: existingJob.salaryMin ? parseFloat(existingJob.salaryMin) : undefined,
                  salaryMax: undefined,
                },
              });
            }
          }
        } catch (emailError) {
          // Log error but don't fail the request
          console.error("Error sending status change notification email:", emailError);
        }
      }
      
      if (organizationId) {
        const statusObj = jobStatuses.find(s => s.key === status);
        runAutomations("job_status_change", { jobStatusKey: status }, {
          organizationId,
          jobId: id,
          jobTitle: existingJob.title || "",
          statusLabel: statusObj?.label || status,
        });
      }

      res.json(job);
    } catch (error) {
      console.error("Error updating job status:", error);
      res.status(500).json({ message: "Failed to update job status" });
    }
  });

  // Get job status history
  app.get('/api/jobs/:id/status-history', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const history = await storage.getJobStatusHistory(id);
      res.json(history);
    } catch (error) {
      console.error("Error fetching job status history:", error);
      res.status(500).json({ message: "Failed to fetch status history" });
    }
  });

  // Job notes update endpoint
  app.patch('/api/jobs/:id/notes', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const { notes } = req.body;
      
      console.log("Updating job notes:", { id, notes, noteLength: notes?.length });
      
      // Update only the notes
      const job = await storage.updateJob(id, { notes });
      console.log("Updated job notes result:", { jobId: job.id, hasNotes: !!job.notes, notesLength: job.notes?.length });
      res.json(job);
    } catch (error) {
      console.error("Error updating job notes:", error);
      res.status(500).json({ message: "Failed to update job notes" });
    }
  });

  app.delete('/api/jobs/:id', isAuthenticated, requireRolePermission('delete_jobs'), async (req: any, res) => {
    try {
      const { id } = req.params;
      const { reason } = req.body;
      const userId = req.user?.id || (req.session as any).user?.id;
      
      // First load the job to get its actual companyId for authorization
      const existingJob = await storage.getJob(id);
      if (!existingJob) {
        return res.status(404).json({ message: "Job not found" });
      }
      
      // Check permission using the job's actual companyId
      if (!existingJob.companyId) {
        return res.status(400).json({ message: "Job has no associated company" });
      }
      const hasPermission = await storage.checkUserPermission(userId, existingJob.companyId, 'delete_jobs');
      if (!hasPermission) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }
      
      // Log deletion reason in status history
      if (reason) {
        await storage.createJobStatusHistory({
          jobId: id,
          previousStatus: existingJob.status || undefined,
          newStatus: `Excluída - Motivo: ${reason}`,
          changedBy: userId,
        });
      }
      
      await storage.deleteJob(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting job:", error);
      res.status(500).json({ message: "Failed to delete job" });
    }
  });

  app.post('/api/jobs/:id/complete', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = req.user?.id || (req.session as any).user?.id;
      
      // Get existing job to record previous status
      const existingJob = await storage.getJob(id);
      if (!existingJob) {
        return res.status(404).json({ message: "Job not found" });
      }
      
      // Record status change in history before completing
      await storage.createJobStatusHistory({
        jobId: id,
        previousStatus: existingJob.status || undefined,
        newStatus: 'concluida',
        changedBy: userId,
      });
      
      const job = await storage.completeJob(id);

      const organizationId = getOrganizationId(req);
      if (organizationId) {
        runAutomations("job_positions_filled", {}, {
          organizationId,
          jobId: id,
          jobTitle: existingJob.title || undefined,
        });
      }

      res.json(job);
    } catch (error) {
      console.error("Error completing job:", error);
      res.status(500).json({ message: "Failed to complete job" });
    }
  });

  app.patch('/api/jobs/:id/admission', isAuthenticated, async (req: any, res) => {
    try {
      const user = (req.session as any)?.user;
      const allowedRoles = ['admin', 'super_admin', 'hr_manager', 'recruiter'];
      if (!user?.role || !allowedRoles.includes(user.role)) {
        res.status(403).json({ message: "Sem permissão para alterar data de admissão" });
        return;
      }
      const { id } = req.params;
      const { admissionDate, hiredCandidateId } = req.body;
      const updateData: any = {};
      if (admissionDate !== undefined) {
        updateData.admissionDate = admissionDate ? new Date(admissionDate) : null;
      }
      if (hiredCandidateId !== undefined) {
        updateData.hiredCandidateId = hiredCandidateId;
      }
      const job = await storage.updateJob(id, updateData);
      res.json(job);
    } catch (error) {
      console.error("Error updating admission data:", error);
      res.status(500).json({ message: "Failed to update admission data" });
    }
  });

  // Candidate routes
  app.get('/api/candidates', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.organizationId;
      const candidates = await storage.getCandidates(organizationId);
      res.json(candidates);
    } catch (error) {
      console.error("Error fetching candidates:", error);
      res.status(500).json({ message: "Failed to fetch candidates" });
    }
  });

  app.get('/api/candidates/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const candidate = await storage.getCandidate(id);
      if (!candidate) {
        return res.status(404).json({ message: "Candidate not found" });
      }
      res.json(candidate);
    } catch (error) {
      console.error("Error fetching candidate:", error);
      res.status(500).json({ message: "Failed to fetch candidate" });
    }
  });

  app.post('/api/candidates', isAuthenticated, async (req, res) => {
    try {
      const organizationId = getOrganizationId(req);
      // Convert birthDate string to Date if provided
      const dataToValidate = {
        ...req.body,
        organizationId,
        birthDate: req.body.birthDate ? new Date(req.body.birthDate) : undefined,
      };
      const validatedData = insertCandidateSchema.parse(dataToValidate);
      const candidate = await storage.createCandidate(validatedData);

      runAutomations("candidate_created", {}, {
        organizationId,
        candidateId: candidate.id,
        candidateName: candidate.name,
      });

      res.status(201).json(candidate);
    } catch (error) {
      console.error("Error creating candidate:", error);
      res.status(400).json({ message: "Invalid candidate data" });
    }
  });

  app.patch('/api/candidates/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const updates = { ...req.body };
      if (updates.birthDate) {
        updates.birthDate = new Date(updates.birthDate);
      }
      const candidate = await storage.updateCandidate(id, updates);
      res.json(candidate);
    } catch (error) {
      console.error("Error updating candidate:", error);
      res.status(500).json({ message: "Failed to update candidate" });
    }
  });

  app.delete('/api/candidates/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteCandidate(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting candidate:", error);
      res.status(500).json({ message: "Failed to delete candidate" });
    }
  });

  // Application routes
  app.get('/api/jobs/:jobId/applications', isAuthenticated, async (req, res) => {
    try {
      const { jobId } = req.params;
      const applicationsWithDetails = await storage.getApplicationsWithCandidates(jobId);
      res.json(applicationsWithDetails);
    } catch (error) {
      console.error("Error fetching applications:", error);
      res.status(500).json({ message: "Failed to fetch applications" });
    }
  });

  app.get('/api/applications/job/:jobId', isAuthenticated, async (req, res) => {
    try {
      const { jobId } = req.params;
      const applications = await storage.getApplicationsByJob(jobId);
      
      // Get candidate details for each application
      const applicationsWithCandidates = await Promise.all(
        applications.map(async (app) => {
          const candidate = await storage.getCandidate(app.candidateId);
          return {
            ...app,
            candidate,
          };
        })
      );
      
      res.json(applicationsWithCandidates);
    } catch (error) {
      console.error("Error fetching applications for job:", error);
      res.status(500).json({ message: "Failed to fetch applications" });
    }
  });

  app.post('/api/applications', isAuthenticated, async (req, res) => {
    try {
      const organizationId = getOrganizationId(req);
      const userRole = (req as any).session?.user?.role || (req as any).user?.role;
      if (userRole === 'departamento_pessoal' && req.body.jobId) {
        const job = await storage.getJob(req.body.jobId);
        const dpErr = await checkDPJobStatusAccess(userRole, job?.status, organizationId);
        if (dpErr) return res.status(403).json({ message: dpErr });
      }
      const validatedData = insertApplicationSchema.parse({
        ...req.body,
        organizationId,
      });
      const application = await storage.createApplication(validatedData);

      if (organizationId) {
        runAutomations("application_created", {}, {
          organizationId,
          jobId: validatedData.jobId,
          applicationId: application.id,
          candidateId: validatedData.candidateId,
        });
      }

      res.status(201).json(application);
    } catch (error) {
      console.error("Error creating application:", error);
      res.status(400).json({ message: "Invalid application data" });
    }
  });

  app.get('/api/applications', isAuthenticated, async (req, res) => {
    try {
      const { jobId } = req.query;
      // MULTI-TENANCY: Use req.organizationId (considers impersonation)
      const organizationId = (req as any).organizationId;
      let applications;
      
      if (jobId && typeof jobId === 'string') {
        applications = await storage.getApplicationsByJob(jobId);
        // Also get candidate and job details for each application
        const detailedApplications = await storage.getApplicationsWithJobDetails(organizationId);
        applications = detailedApplications.filter(app => app.jobId === jobId);
      } else {
        applications = await storage.getApplicationsWithJobDetails(organizationId);
      }
      
      res.json(applications);
    } catch (error) {
      console.error("Error fetching applications:", error);
      res.status(500).json({ message: "Failed to fetch applications" });
    }
  });

  app.patch('/api/applications/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = (req.session as any).user.id;
      const userRole = (req.session as any).user.role;
      
      console.log('🔵 PATCH /api/applications/:id recebido:', {
        id,
        userId,
        userRole,
        body: req.body,
        notesLength: req.body.notes?.length
      });
      
      // Get application to check company permission
      const existingApp = await storage.getApplicationWithDetails(id);
      if (!existingApp) {
        console.log('❌ Application não encontrada:', id);
        return res.status(404).json({ message: "Application not found" });
      }
      
      // Admin and super_admin bypass permission check
      const isAdmin = userRole === 'admin' || userRole === 'super_admin';
      if (!isAdmin) {
        const hasPermission = await storage.checkUserPermission(userId, existingApp.job?.companyId!, 'manage_applications');
        if (!hasPermission) {
          console.log('❌ Usuário sem permissão:', { userId, companyId: existingApp.job?.companyId });
          return res.status(403).json({ message: "Insufficient permissions" });
        }
      }

      const orgId = (req as any).organizationId || getOrganizationId(req);
      const dpError = await checkDPJobStatusAccess(userRole, existingApp.job?.status, orgId);
      if (dpError) return res.status(403).json({ message: dpError });
      
      // Convert date strings to Date objects for date fields
      const bodyWithDates = { ...req.body };
      if (bodyWithDates.asoDate && typeof bodyWithDates.asoDate === 'string') {
        bodyWithDates.asoDate = new Date(bodyWithDates.asoDate);
      }
      if (bodyWithDates.admissionDate && typeof bodyWithDates.admissionDate === 'string') {
        bodyWithDates.admissionDate = new Date(bodyWithDates.admissionDate);
      }
      if (bodyWithDates.integrationDate && typeof bodyWithDates.integrationDate === 'string') {
        bodyWithDates.integrationDate = new Date(bodyWithDates.integrationDate);
      }
      
      // Validate data if it's not just notes or date fields
      const isSimpleUpdate = bodyWithDates.notes !== undefined || 
                              bodyWithDates.asoDate !== undefined || 
                              bodyWithDates.admissionDate !== undefined || 
                              bodyWithDates.integrationDate !== undefined;
      const validatedData = isSimpleUpdate ? bodyWithDates : insertApplicationSchema.partial().parse(bodyWithDates);
      
      console.log('✅ Validando dados:', validatedData);
      
      await storage.updateApplication(id, validatedData);
      // Retornar a application atualizada com job e candidate details
      const updatedApplication = await storage.getApplicationWithDetails(id);
      
      console.log('✅ Application atualizada com sucesso:', { 
        id: updatedApplication.id,
        notesLength: updatedApplication.notes?.length 
      });

      if (bodyWithDates.kanbanStageId && bodyWithDates.kanbanStageId !== existingApp.kanbanStageId) {
        const orgId = (req as any).organizationId;
        if (orgId) {
          const jobId = updatedApplication.jobId || existingApp.jobId;
          const autoCtx = { organizationId: orgId, jobId, applicationId: id, candidateId: existingApp.candidateId };
          runAutomations("kanban_stage_change", { kanbanStageId: bodyWithDates.kanbanStageId }, autoCtx);
          runAutomations("kanban_any_stage_change", {}, autoCtx);
        }
      }
      
      res.json(updatedApplication);
    } catch (error) {
      console.error("❌ Error updating application:", error);
      res.status(500).json({ message: "Failed to update application" });
    }
  });

  app.patch('/api/applications/:id/status', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;
      const application = await storage.updateApplicationStatus(id, status);

      const orgId = (req as any).organizationId;
      if (orgId && status) {
        runAutomations("application_status_change", { applicationStatus: status }, {
          organizationId: orgId,
          applicationId: id,
          jobId: (application as any).jobId,
        });
      }

      res.json(application);
    } catch (error) {
      console.error("Error updating application status:", error);
      res.status(500).json({ message: "Failed to update application status" });
    }
  });

  app.delete('/api/applications/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = (req.session as any).user.id;
      const userRole = (req.session as any).user.role;
      
      const existingApp = await storage.getApplicationWithDetails(id);
      if (!existingApp) {
        return res.status(404).json({ message: "Application not found" });
      }
      
      const isAdmin = userRole === 'admin' || userRole === 'super_admin' || userRole === 'hr_manager';
      if (!isAdmin) {
        const hasPermission = await storage.checkUserPermission(userId, existingApp.job?.companyId!, 'manage_applications');
        if (!hasPermission) {
          return res.status(403).json({ message: "Insufficient permissions" });
        }
      }

      const orgId = (req as any).organizationId || getOrganizationId(req);
      const dpError = await checkDPJobStatusAccess(userRole, existingApp.job?.status, orgId);
      if (dpError) return res.status(403).json({ message: dpError });
      
      await storage.deleteApplication(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting application:", error);
      res.status(500).json({ message: "Failed to delete application" });
    }
  });

  // Expanded Application routes
  app.get('/api/applications/:id/details', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = (req.session as any).user.id;
      
      const application = await storage.getApplicationWithDetails(id);
      if (!application) {
        return res.status(404).json({ message: "Application not found" });
      }
      
      // Check if user has permission to view applications for this company
      const hasPermission = await storage.checkUserPermission(userId, application.job?.companyId!, 'view_applications');
      if (!hasPermission) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }
      
      res.json(application);
    } catch (error) {
      console.error("Error fetching application details:", error);
      res.status(500).json({ message: "Failed to fetch application details" });
    }
  });

  app.put('/api/applications/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = (req.session as any).user.id;
      
      // Get application to check company permission
      const existingApp = await storage.getApplicationWithDetails(id);
      if (!existingApp) {
        return res.status(404).json({ message: "Application not found" });
      }
      
      const hasPermission = await storage.checkUserPermission(userId, existingApp.job?.companyId!, 'manage_applications');
      if (!hasPermission) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }

      const userRole = (req.session as any).user.role;
      const orgId = (req as any).organizationId || getOrganizationId(req);
      const dpError = await checkDPJobStatusAccess(userRole, existingApp.job?.status, orgId);
      if (dpError) return res.status(403).json({ message: dpError });
      
      const validatedData = insertApplicationSchema.partial().parse(req.body);
      const application = await storage.updateApplication(id, validatedData);
      res.json(application);
    } catch (error) {
      console.error("Error updating application:", error);
      res.status(400).json({ message: "Failed to update application" });
    }
  });

  // Selection Stages routes
  app.get('/api/jobs/:jobId/stages', isAuthenticated, async (req: any, res) => {
    try {
      const { jobId } = req.params;
      const userId = (req.session as any).user.id;
      
      // Get job to check company permission
      const job = await storage.getJob(jobId);
      if (!job) {
        return res.status(404).json({ message: "Job not found" });
      }
      
      const hasPermission = await storage.checkUserPermission(userId, job.companyId!, 'view_jobs');
      if (!hasPermission) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }
      
      const stages = await storage.getSelectionStagesByJob(jobId);
      res.json(stages);
    } catch (error) {
      console.error("Error fetching selection stages:", error);
      res.status(500).json({ message: "Failed to fetch selection stages" });
    }
  });

  app.post('/api/selection-stages', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.session as any).user.id;
      const validatedData = insertSelectionStageSchema.parse(req.body);
      
      // Get job to check company permission
      const job = await storage.getJob(validatedData.jobId!);
      if (!job) {
        return res.status(404).json({ message: "Job not found" });
      }
      
      const hasPermission = await storage.checkUserPermission(userId, job.companyId!, 'edit_jobs');
      if (!hasPermission) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }
      
      const stage = await storage.createSelectionStage(validatedData);
      res.status(201).json(stage);
    } catch (error) {
      console.error("Error creating selection stage:", error);
      res.status(400).json({ message: "Invalid selection stage data" });
    }
  });

  app.put('/api/selection-stages/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = (req.session as any).user.id;
      
      // Get existing stage to check permissions
      const stages = await storage.getSelectionStagesByJob("dummy"); // Need to get stage first to check job
      // Note: This could be improved with a getSelectionStage(id) method
      
      const validatedData = insertSelectionStageSchema.partial().parse(req.body);
      const stage = await storage.updateSelectionStage(id, validatedData);
      res.json(stage);
    } catch (error) {
      console.error("Error updating selection stage:", error);
      res.status(400).json({ message: "Failed to update selection stage" });
    }
  });

  app.delete('/api/selection-stages/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = (req.session as any).user.id;
      
      // Note: Should check permissions by getting stage and its job first
      await storage.deleteSelectionStage(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting selection stage:", error);
      res.status(500).json({ message: "Failed to delete selection stage" });
    }
  });

  app.post('/api/jobs/:jobId/setup-default-stages', isAuthenticated, async (req: any, res) => {
    try {
      const { jobId } = req.params;
      const userId = (req.session as any).user.id;
      
      // Get job to check company permission
      const job = await storage.getJob(jobId);
      if (!job) {
        return res.status(404).json({ message: "Job not found" });
      }
      
      const hasPermission = await storage.checkUserPermission(userId, job.companyId!, 'edit_jobs');
      if (!hasPermission) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }
      
      await storage.setupDefaultSelectionStages(jobId);
      res.json({ message: "Default stages created successfully" });
    } catch (error) {
      console.error("Error setting up default stages:", error);
      res.status(500).json({ message: "Failed to setup default stages" });
    }
  });

  // Interview routes
  app.get('/api/applications/:applicationId/interviews', isAuthenticated, async (req: any, res) => {
    try {
      const { applicationId } = req.params;
      const userId = (req.session as any).user.id;
      
      // Get application to check company permission
      const application = await storage.getApplicationWithDetails(applicationId);
      if (!application) {
        return res.status(404).json({ message: "Application not found" });
      }
      
      const hasPermission = await storage.checkUserPermission(userId, application.job?.companyId!, 'view_applications');
      if (!hasPermission) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }
      
      const interviews = await storage.getInterviewsByApplication(applicationId);
      res.json(interviews);
    } catch (error) {
      console.error("Error fetching interviews:", error);
      res.status(500).json({ message: "Failed to fetch interviews" });
    }
  });

  app.get('/api/interviews/upcoming', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.session as any).user.id;
      const interviewerId = req.query.interviewerId as string;
      
      const interviews = await storage.getUpcomingInterviews(interviewerId);
      res.json(interviews);
    } catch (error) {
      console.error("Error fetching upcoming interviews:", error);
      res.status(500).json({ message: "Failed to fetch upcoming interviews" });
    }
  });

  app.get('/api/interviews/calendar', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.session as any).user.id;
      const interviewerId = req.query.interviewerId as string;
      
      const calendar = await storage.getInterviewCalendar(interviewerId);
      res.json(calendar);
    } catch (error) {
      console.error("Error fetching interview calendar:", error);
      res.status(500).json({ message: "Failed to fetch interview calendar" });
    }
  });

  app.post('/api/interviews', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.session as any).user.id;
      const validatedData = insertInterviewSchema.parse(req.body);
      
      // Check if user can schedule interviews (interviewer role or manage_applications permission)
      const hasPermission = await storage.checkUserPermission(userId, "dummy", 'interview_candidates'); // Note: Need company context
      
      const interview = await storage.createInterview(validatedData);

      const organizationId = getOrganizationId(req);
      if (organizationId && validatedData.applicationId) {
        const appDetails = await storage.getApplicationWithDetails(validatedData.applicationId);
        if (appDetails) {
          runAutomations("interview_scheduled", {}, {
            organizationId,
            applicationId: validatedData.applicationId,
            jobId: appDetails.jobId,
            candidateId: appDetails.candidateId,
            jobTitle: appDetails.job?.title || undefined,
          });
        }
      }

      res.status(201).json(interview);
    } catch (error) {
      console.error("Error creating interview:", error);
      res.status(400).json({ message: "Invalid interview data" });
    }
  });

  app.get('/api/interviews/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = (req.session as any).user.id;
      
      const interview = await storage.getInterviewWithDetails(id);
      if (!interview) {
        return res.status(404).json({ message: "Interview not found" });
      }
      
      res.json(interview);
    } catch (error) {
      console.error("Error fetching interview:", error);
      res.status(500).json({ message: "Failed to fetch interview" });
    }
  });

  app.put('/api/interviews/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const userId = (req.session as any).user.id;
      
      const validatedData = insertInterviewSchema.partial().parse(req.body);
      const interview = await storage.updateInterview(id, validatedData);
      res.json(interview);
    } catch (error) {
      console.error("Error updating interview:", error);
      res.status(400).json({ message: "Failed to update interview" });
    }
  });

  // Application Stage Progress routes
  app.get('/api/applications/:applicationId/progress', isAuthenticated, async (req: any, res) => {
    try {
      const { applicationId } = req.params;
      const userId = (req.session as any).user.id;
      
      const progress = await storage.getApplicationProgress(applicationId);
      res.json(progress);
    } catch (error) {
      console.error("Error fetching application progress:", error);
      res.status(500).json({ message: "Failed to fetch application progress" });
    }
  });

  app.post('/api/applications/:applicationId/advance-stage', isAuthenticated, async (req: any, res) => {
    try {
      const { applicationId } = req.params;
      const { stageId, score, feedback } = req.body;
      const userId = (req.session as any).user.id;
      const userRole = (req.session as any).user.role;

      const existingApp = await storage.getApplicationWithDetails(applicationId);
      if (!existingApp) return res.status(404).json({ message: "Application not found" });
      const orgId = (req as any).organizationId || getOrganizationId(req);
      const dpError = await checkDPJobStatusAccess(userRole, existingApp.job?.status, orgId);
      if (dpError) return res.status(403).json({ message: dpError });
      
      await storage.advanceApplicationStage(applicationId, stageId, score, feedback);
      res.json({ message: "Application stage advanced successfully" });
    } catch (error) {
      console.error("Error advancing application stage:", error);
      res.status(500).json({ message: "Failed to advance application stage" });
    }
  });

  // Selection Process Analytics routes
  app.get('/api/analytics/selection-process', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.organizationId;
      const companyId = req.query.companyId as string;
      const timeframe = req.query.timeframe as string;
      
      const metrics = await storage.getSelectionProcessMetrics(companyId, timeframe, organizationId);
      res.json(metrics);
    } catch (error) {
      console.error("Error fetching selection process metrics:", error);
      res.status(500).json({ message: "Failed to fetch selection process metrics" });
    }
  });

  app.get('/api/analytics/conversion-rates', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.organizationId;
      const companyId = req.query.companyId as string;
      
      const conversionRates = await storage.getConversionRates(companyId, organizationId);
      res.json(conversionRates);
    } catch (error) {
      console.error("Error fetching conversion rates:", error);
      res.status(500).json({ message: "Failed to fetch conversion rates" });
    }
  });

  app.get('/api/analytics/time-to-hire', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.organizationId;
      const companyId = req.query.companyId as string;
      
      const avgTimeToHire = await storage.getAverageTimeToHire(companyId, organizationId);
      res.json({ averageTimeToHire: avgTimeToHire });
    } catch (error) {
      console.error("Error fetching time to hire:", error);
      res.status(500).json({ message: "Failed to fetch time to hire" });
    }
  });

  // Permission routes
  
  // Get current user's permissions (for frontend permission checks)
  app.get('/api/permissions/user/:userId', isAuthenticated, async (req: any, res) => {
    try {
      const { userId } = req.params;
      const sessionUserId = (req.session as any).user?.id;
      
      // Users can only get their own permissions (security)
      if (userId !== sessionUserId) {
        return res.status(403).json({ message: "Cannot access other user's permissions" });
      }
      
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      const isSuperAdmin = user.role === 'super_admin';
      const isAdmin = user.role === 'admin';
      
      // Super admins and admins have all permissions
      if (isSuperAdmin || isAdmin) {
        return res.json({
          permissions: ['*'], // Special marker for all permissions
          role: user.role,
          isAdmin: isAdmin,
          isSuperAdmin: isSuperAdmin
        });
      }
      
      // Get permissions based on role type
      let permissions: string[] = [];
      const userRole = user.role || 'viewer'; // Default to viewer if no role
      
      if (userRole.startsWith('custom_')) {
        // Custom role - get from custom_role_permissions
        const customRoleId = userRole.replace('custom_', '');
        const customPermissions = await storage.getCustomRolePermissions(customRoleId);
        permissions = customPermissions
          .filter(p => p.isGranted)
          .map(p => p.permission);
      } else {
        // Standard role - get from role_permissions
        const rolePermissions = await storage.getRolePermissions(userRole);
        permissions = rolePermissions
          .filter(p => p.isGranted)
          .map(p => p.permission);
      }
      
      res.json({
        permissions,
        role: user.role,
        isAdmin: false,
        isSuperAdmin: false
      });
    } catch (error) {
      console.error("Error fetching user permissions:", error);
      res.status(500).json({ message: "Failed to fetch user permissions" });
    }
  });
  
  app.get('/api/permissions/user-roles', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.session as any).user.id;
      const roles = await storage.getUserCompanyRoles(userId);
      res.json(roles);
    } catch (error) {
      console.error("Error fetching user roles:", error);
      res.status(500).json({ message: "Failed to fetch user roles" });
    }
  });

  app.get('/api/permissions/:companyId', isAuthenticated, async (req: any, res) => {
    try {
      const userId = (req.session as any).user.id;
      const { companyId } = req.params;
      const permissions = await storage.getUserPermissions(userId, companyId);
      res.json(permissions);
    } catch (error) {
      console.error("Error fetching user permissions:", error);
      res.status(500).json({ message: "Failed to fetch user permissions" });
    }
  });

  app.post('/api/permissions/assign', isAuthenticated, requirePermission('manage_permissions'), async (req, res) => {
    try {
      const validatedData = insertUserCompanyRoleSchema.parse(req.body);
      const assignment = await storage.assignUserToCompany(validatedData);
      res.status(201).json(assignment);
    } catch (error) {
      console.error("Error assigning user to company:", error);
      res.status(400).json({ message: "Invalid assignment data" });
    }
  });

  app.put('/api/permissions/:id/role', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const { role } = req.body;
      const userId = (req.session as any).user.id;
      
      // First get the assignment to verify company ownership
      const assignment = await storage.getUserCompanyRoleById(id);
      if (!assignment) {
        return res.status(404).json({ message: "Assignment not found" });
      }
      
      // Check if user has permission to manage roles in the assignment's company
      if (!assignment.companyId) {
        return res.status(400).json({ message: "Invalid assignment - missing company ID" });
      }
      const hasPermission = await storage.checkUserPermission(userId, assignment.companyId, 'manage_permissions');
      if (!hasPermission) {
        return res.status(403).json({ message: "Insufficient permissions" });
      }
      
      // Validate role value
      const roleSchema = z.enum(['admin', 'hr_manager', 'recruiter', 'interviewer', 'viewer']);
      const validatedRole = roleSchema.parse(role);
      
      const updatedRole = await storage.updateUserCompanyRole(id, validatedRole);
      res.json(updatedRole);
    } catch (error) {
      console.error("Error updating user role:", error);
      res.status(500).json({ message: "Failed to update user role" });
    }
  });

  app.delete('/api/permissions/:userId/:companyId', isAuthenticated, requirePermission('manage_permissions'), async (req, res) => {
    try {
      const { userId, companyId } = req.params;
      await storage.removeUserFromCompany(userId, companyId);
      res.status(204).send();
    } catch (error) {
      console.error("Error removing user from company:", error);
      res.status(500).json({ message: "Failed to remove user from company" });
    }
  });

  app.get('/api/permissions/roles/permissions', isAuthenticated, async (req, res) => {
    try {
      const rolePermissions = await storage.getRolePermissions();
      const customRolePermissions = await storage.getAllCustomRolePermissions();
      
      // Convert custom role permissions to a compatible format
      const allPermissions = [
        ...rolePermissions,
        ...customRolePermissions.map(p => ({
          id: p.id,
          role: `custom_${p.customRoleId}` as any,
          permission: p.permission,
          isGranted: p.isGranted
        }))
      ];
      
      res.json(allPermissions);
    } catch (error) {
      console.error("Error fetching role permissions:", error);
      res.status(500).json({ message: "Failed to fetch role permissions" });
    }
  });

  app.post('/api/permissions/roles/permissions/toggle', isAuthenticated, async (req, res) => {
    try {
      const { role, permission, isGranted } = req.body;
      const updated = await storage.toggleRolePermission(role, permission, isGranted);
      res.json(updated);
    } catch (error) {
      console.error("Error toggling role permission:", error);
      res.status(500).json({ message: "Failed to toggle role permission" });
    }
  });

  app.post('/api/permissions/roles/permissions/add', isAuthenticated, async (req, res) => {
    try {
      const { role, permission } = req.body;
      const added = await storage.addRolePermission(role, permission);
      res.json(added);
    } catch (error) {
      console.error("Error adding role permission:", error);
      res.status(500).json({ message: "Failed to add role permission" });
    }
  });

  app.delete('/api/permissions/roles/permissions/remove', isAuthenticated, async (req, res) => {
    try {
      const { role, permission } = req.body;
      await storage.removeRolePermission(role, permission);
      res.status(204).send();
    } catch (error) {
      console.error("Error removing role permission:", error);
      res.status(500).json({ message: "Failed to remove role permission" });
    }
  });

  app.post('/api/permissions/setup-defaults', isAuthenticated, async (req: any, res) => {
    try {
      // Only allow system admins to setup defaults (users with admin role globally)
      const userId = (req.session as any).user.id;
      const user = await storage.getUser(userId);
      if (user?.role !== 'admin' && user?.role !== 'super_admin') {
        return res.status(403).json({ message: "Only system administrators can setup default permissions" });
      }
      
      await storage.setupDefaultRolePermissions();
      res.json({ message: "Default permissions setup completed" });
    } catch (error) {
      console.error("Error setting up default permissions:", error);
      res.status(500).json({ message: "Failed to setup default permissions" });
    }
  });

  // Menu permission routes
  app.get('/api/permissions/menu/:userId', isAuthenticated, async (req, res) => {
    try {
      const { userId } = req.params;
      const permissions = await storage.getUserMenuPermissions(userId);
      res.json(permissions);
    } catch (error) {
      console.error("Error fetching user menu permissions:", error);
      res.status(500).json({ message: "Failed to fetch menu permissions" });
    }
  });

  app.get('/api/permissions/menu/:userId/accessible', isAuthenticated, async (req, res) => {
    try {
      const { userId } = req.params;
      const accessibleMenus = await storage.getUserAccessibleMenus(userId);
      console.log(`[DEBUG] Accessible menus for user ${userId}:`, JSON.stringify(accessibleMenus));
      res.json(accessibleMenus);
    } catch (error) {
      console.error("Error fetching accessible menus:", error);
      res.status(500).json({ message: "Failed to fetch accessible menus" });
    }
  });

  app.post('/api/permissions/menu', isAuthenticated, async (req, res) => {
    try {
      const permissionData = insertUserMenuPermissionSchema.parse(req.body);
      const permission = await storage.createUserMenuPermission(permissionData);
      res.status(201).json(permission);
    } catch (error) {
      console.error("Error creating menu permission:", error);
      res.status(500).json({ message: "Failed to create menu permission" });
    }
  });

  app.put('/api/permissions/menu/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const { canAccess } = req.body;
      const updated = await storage.updateUserMenuPermission(id, canAccess);
      res.json(updated);
    } catch (error) {
      console.error("Error updating menu permission:", error);
      res.status(500).json({ message: "Failed to update menu permission" });
    }
  });

  app.delete('/api/permissions/menu/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteUserMenuPermission(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting menu permission:", error);
      res.status(500).json({ message: "Failed to delete menu permission" });
    }
  });

  app.post('/api/permissions/menu/:userId/defaults', isAuthenticated, async (req, res) => {
    try {
      const { userId } = req.params;
      await storage.setDefaultMenuPermissions(userId);
      res.json({ message: "Default menu permissions set successfully" });
    } catch (error) {
      console.error("Error setting default menu permissions:", error);
      res.status(500).json({ message: "Failed to set default menu permissions" });
    }
  });

  app.post('/api/permissions/menu/:userId/bulk', isAuthenticated, async (req, res) => {
    try {
      const { userId } = req.params;
      const { menuPermissions } = req.body;
      await storage.bulkUpdateUserMenuPermissions(userId, menuPermissions);
      res.json({ message: "Menu permissions updated successfully" });
    } catch (error) {
      console.error("Error bulk updating menu permissions:", error);
      res.status(500).json({ message: "Failed to update menu permissions" });
    }
  });

  // Role job status permission routes
  app.get('/api/permissions/role-job-status', isAuthenticated, async (req, res) => {
    try {
      const { role } = req.query;
      console.log('[DEBUG] Fetching role job status permissions for role:', role);
      const permissions = await storage.getRoleJobStatusPermissions(role as string | undefined);
      console.log('[DEBUG] Found permissions:', permissions.length, permissions);
      res.json(permissions);
    } catch (error) {
      console.error("Error fetching role job status permissions:", error);
      res.status(500).json({ message: "Failed to fetch role job status permissions" });
    }
  });

  app.post('/api/permissions/role-job-status', isAuthenticated, async (req, res) => {
    try {
      const permissionData = insertRoleJobStatusPermissionSchema.parse(req.body);
      const permission = await storage.createRoleJobStatusPermission(permissionData);
      res.status(201).json(permission);
    } catch (error) {
      console.error("Error creating role job status permission:", error);
      res.status(500).json({ message: "Failed to create role job status permission" });
    }
  });

  app.put('/api/permissions/role-job-status/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const permissionData = updateRoleJobStatusPermissionSchema.parse(req.body);
      const updated = await storage.updateRoleJobStatusPermission(id, permissionData);
      res.json(updated);
    } catch (error) {
      console.error("Error updating role job status permission:", error);
      res.status(500).json({ message: "Failed to update role job status permission" });
    }
  });

  app.delete('/api/permissions/role-job-status/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteRoleJobStatusPermission(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting role job status permission:", error);
      res.status(500).json({ message: "Failed to delete role job status permission" });
    }
  });

  app.post('/api/permissions/role-job-status/:role/bulk', isAuthenticated, async (req, res) => {
    try {
      const { role } = req.params;
      const validatedData = bulkRoleJobStatusPermissionsSchema.parse(req.body);
      await storage.bulkUpdateRoleJobStatusPermissions(role, validatedData.permissions);
      res.json({ message: "Role job status permissions updated successfully" });
    } catch (error) {
      console.error("Error bulk updating role job status permissions:", error);
      res.status(500).json({ message: "Failed to update role job status permissions" });
    }
  });

  // Kanban Board routes
  app.get('/api/kanban-boards', isAuthenticated, async (req, res) => {
    try {
      const organizationId = getOrganizationId(req);
      const boards = await storage.getKanbanBoards(organizationId);
      res.json(boards);
    } catch (error) {
      console.error("Error fetching kanban boards:", error);
      res.status(500).json({ message: "Failed to fetch kanban boards" });
    }
  });

  app.get('/api/kanban-boards/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const organizationId = getOrganizationId(req);
      const board = await storage.getKanbanBoard(id);
      if (!board) {
        return res.status(404).json({ message: "Kanban board not found" });
      }
      if (organizationId && board.organizationId && board.organizationId !== organizationId) {
        return res.status(403).json({ message: "Access denied" });
      }
      res.json(board);
    } catch (error) {
      console.error("Error fetching kanban board:", error);
      res.status(500).json({ message: "Failed to fetch kanban board" });
    }
  });

  app.post('/api/kanban-boards', isAuthenticated, async (req, res) => {
    try {
      const organizationId = getOrganizationId(req);
      const { name, description } = req.body;
      const newBoard = await storage.createKanbanBoard({
        id: `kanban-${Date.now()}`,
        name,
        description,
        isDefault: false,
        organizationId,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      res.status(201).json(newBoard);
    } catch (error) {
      console.error("Error creating kanban board:", error);
      res.status(500).json({ message: "Failed to create kanban board" });
    }
  });

  app.patch('/api/kanban-boards/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const organizationId = getOrganizationId(req);
      const board = await storage.getKanbanBoard(id);
      if (!board) {
        return res.status(404).json({ message: "Kanban board not found" });
      }
      if (organizationId && board.organizationId && board.organizationId !== organizationId) {
        return res.status(403).json({ message: "Access denied" });
      }
      const { name, description } = req.body;
      const updated = await storage.updateKanbanBoard(id, { name, description });
      res.json(updated);
    } catch (error) {
      console.error("Error updating kanban board:", error);
      res.status(500).json({ message: "Failed to update kanban board" });
    }
  });

  app.patch('/api/kanban-boards/:id/set-default', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const organizationId = getOrganizationId(req);
      
      const board = await storage.getKanbanBoard(id);
      if (!board) {
        return res.status(404).json({ message: "Kanban board not found" });
      }
      if (organizationId && board.organizationId && board.organizationId !== organizationId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      // First, set all kanbans to non-default (only for this organization)
      const allBoards = await storage.getKanbanBoards(organizationId);
      for (const board of allBoards) {
        if (board.isDefault) {
          await storage.updateKanbanBoard(board.id, { isDefault: false });
        }
      }
      
      // Then set this one as default
      const updated = await storage.updateKanbanBoard(id, { isDefault: true });
      res.json(updated);
    } catch (error) {
      console.error("Error setting default kanban board:", error);
      res.status(500).json({ message: "Failed to set default kanban board" });
    }
  });

  app.delete('/api/kanban-boards/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const organizationId = getOrganizationId(req);
      
      const board = await storage.getKanbanBoard(id);
      if (!board) {
        return res.status(404).json({ message: "Kanban board not found" });
      }
      if (organizationId && board.organizationId && board.organizationId !== organizationId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      // Check if kanban has associated jobs
      const jobs = await storage.getJobs(undefined, undefined, undefined, undefined, undefined, organizationId || undefined);
      const associatedJobs = jobs.filter(job => job.kanbanBoardId === id);
      
      console.log(`[DELETE KANBAN] ID: ${id}, Total jobs: ${jobs.length}, Associated jobs: ${associatedJobs.length}`);
      
      if (associatedJobs.length > 0) {
        console.log(`[DELETE KANBAN] Cannot delete - has ${associatedJobs.length} associated jobs`);
        return res.status(400).json({ 
          message: `Não é possível excluir este Kanban pois existem ${associatedJobs.length} vaga(s) associada(s) a ele. Remova ou reassocie as vagas antes de excluir o Kanban.`
        });
      }
      
      await storage.deleteKanbanBoard(id);
      res.status(204).send();
    } catch (error: any) {
      console.error("Error deleting kanban board:", error);
      
      // Check if it's a foreign key constraint error
      if (error.code === '23503') {
        return res.status(400).json({ 
          message: "Não é possível excluir este Kanban pois existem vagas ou etapas associadas a ele. Remova ou reassocie as vagas antes de excluir o Kanban."
        });
      }
      
      res.status(500).json({ message: "Erro ao excluir Kanban. Tente novamente." });
    }
  });

  // Kanban Stages routes
  app.get('/api/kanban-boards/:id/stages', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const stages = await storage.getKanbanStages(id);
      res.json(stages);
    } catch (error) {
      console.error("Error fetching kanban stages:", error);
      res.status(500).json({ message: "Failed to fetch kanban stages" });
    }
  });

  app.post('/api/kanban-stages', isAuthenticated, async (req, res) => {
    try {
      const { kanbanBoardId, name, color, order, isSelectedStage } = req.body;
      const newStage = await storage.createKanbanStage({
        kanbanBoardId,
        name,
        color,
        order,
        isSelectedStage: isSelectedStage || false,
        createdAt: new Date(),
      });
      res.status(201).json(newStage);
    } catch (error) {
      console.error("Error creating kanban stage:", error);
      res.status(500).json({ message: "Failed to create kanban stage" });
    }
  });

  app.patch('/api/kanban-stages/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const { name, color, order, isSelectedStage } = req.body;
      const updated = await storage.updateKanbanStage(id, { name, color, order, isSelectedStage });
      res.json(updated);
    } catch (error) {
      console.error("Error updating kanban stage:", error);
      res.status(500).json({ message: "Failed to update kanban stage" });
    }
  });

  app.delete('/api/kanban-stages/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteKanbanStage(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting kanban stage:", error);
      res.status(500).json({ message: "Failed to delete kanban stage" });
    }
  });

  app.post('/api/kanban-stages/reorder', isAuthenticated, async (req, res) => {
    try {
      const { stageUpdates } = req.body;
      await storage.reorderKanbanStages(stageUpdates);
      res.json({ message: "Stages reordered successfully" });
    } catch (error) {
      console.error("Error reordering kanban stages:", error);
      res.status(500).json({ message: "Failed to reorder kanban stages" });
    }
  });

  // Financial routes (Invoices and Boletos)
  app.get('/api/invoices', isAuthenticated, async (req, res) => {
    try {
      const { organizationId } = req.query;
      const invoices = organizationId 
        ? await storage.getInvoicesByOrganization(organizationId as string)
        : await storage.getInvoices();
      res.json(invoices);
    } catch (error) {
      console.error("Error fetching invoices:", error);
      res.status(500).json({ message: "Failed to fetch invoices" });
    }
  });

  app.get('/api/invoices/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const invoice = await storage.getInvoice(id);
      if (!invoice) {
        return res.status(404).json({ message: "Invoice not found" });
      }
      res.json(invoice);
    } catch (error) {
      console.error("Error fetching invoice:", error);
      res.status(500).json({ message: "Failed to fetch invoice" });
    }
  });

  app.post('/api/invoices', isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertInvoiceSchema.parse(req.body);
      const newInvoice = await storage.createInvoice(validatedData);
      res.status(201).json(newInvoice);
    } catch (error) {
      console.error("Error creating invoice:", error);
      res.status(400).json({ message: "Failed to create invoice", error });
    }
  });

  app.patch('/api/invoices/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const updated = await storage.updateInvoice(id, req.body);
      res.json(updated);
    } catch (error) {
      console.error("Error updating invoice:", error);
      res.status(500).json({ message: "Failed to update invoice" });
    }
  });

  app.delete('/api/invoices/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteInvoice(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting invoice:", error);
      res.status(500).json({ message: "Failed to delete invoice" });
    }
  });

  app.post('/api/invoices/:id/mark-paid', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const { paidDate, paymentMethod } = req.body;
      const updatedInvoice = await storage.markInvoiceAsPaid(
        id, 
        new Date(paidDate), 
        paymentMethod
      );
      res.json(updatedInvoice);
    } catch (error) {
      console.error("Error marking invoice as paid:", error);
      res.status(500).json({ message: "Failed to mark invoice as paid" });
    }
  });

  app.get('/api/payments/:invoiceId', isAuthenticated, async (req, res) => {
    try {
      const { invoiceId } = req.params;
      const payments = await storage.getPaymentsByInvoice(invoiceId);
      res.json(payments);
    } catch (error) {
      console.error("Error fetching payments:", error);
      res.status(500).json({ message: "Failed to fetch payments" });
    }
  });

  app.post('/api/payments', isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertPaymentHistorySchema.parse(req.body);
      const newPayment = await storage.createPayment(validatedData);
      res.status(201).json(newPayment);
    } catch (error) {
      console.error("Error creating payment:", error);
      res.status(400).json({ message: "Failed to create payment", error });
    }
  });

  // Plans routes
  app.get('/api/plans', isAuthenticated, async (req, res) => {
    try {
      const plans = await storage.getPlans();
      res.json(plans);
    } catch (error) {
      console.error("Error fetching plans:", error);
      res.status(500).json({ message: "Failed to fetch plans" });
    }
  });

  app.get('/api/plans/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const plan = await storage.getPlan(id);
      if (!plan) {
        return res.status(404).json({ message: "Plan not found" });
      }
      res.json(plan);
    } catch (error) {
      console.error("Error fetching plan:", error);
      res.status(500).json({ message: "Failed to fetch plan" });
    }
  });

  app.post('/api/jobs/:id/notify-approver', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const organizationId = getOrganizationId(req);
      const user = req.session?.user || req.user;

      console.log(`[Notify Approver] Starting notification for job ${id}`);

      const job = await storage.getJob(id);
      if (!job) {
        console.error(`[Notify Approver] Job ${id} not found`);
        return res.status(404).json({ message: "Vaga não encontrada" });
      }

      if (job.status !== 'aberto') {
        console.warn(`[Notify Approver] Job ${id} has status ${job.status}, expected 'aberto'`);
        return res.status(400).json({ message: "Apenas vagas com status 'Aberto' podem ser notificadas para aprovação" });
      }

      // Buscar o histórico de aprovação para encontrar a etapa atual pendente
      const approvalHistory = await storage.getJobApprovalHistory(id);
      console.log(`[Notify Approver] Approval history count: ${approvalHistory.length}`);
      
      let currentStep = approvalHistory.find(h => h.status === 'pending');
      let workflowStep = null;

      // Se não tem histórico, buscar diretamente do workflow da vaga
      if (!currentStep && job.approvalWorkflowId) {
        console.log(`[Notify Approver] No history found, fetching workflow steps for workflow ${job.approvalWorkflowId}`);
        const workflowSteps = await storage.getWorkflowSteps(job.approvalWorkflowId);
        
        if (workflowSteps && workflowSteps.length > 0) {
          // Pegar a primeira etapa (ou a etapa atual baseada em currentApprovalStep)
          const stepOrder = job.currentApprovalStep || 1;
          workflowStep = workflowSteps.find(s => s.stepOrder === stepOrder) || workflowSteps[0];
          console.log(`[Notify Approver] Found workflow step: ${workflowStep.stepName} (Order: ${workflowStep.stepOrder})`);
          
          // Criar objeto compatível com currentStep
          currentStep = {
            stepName: workflowStep.stepName,
            stepOrder: workflowStep.stepOrder,
            workflowStepId: workflowStep.id,
            status: 'pending'
          } as any;
        }
      }

      if (!currentStep) {
        console.warn(`[Notify Approver] No pending step found for job ${id}`);
        return res.status(400).json({ message: "Nenhuma etapa de aprovação pendente encontrada para esta vaga. Verifique se a vaga tem um workflow de aprovação configurado." });
      }

      console.log(`[Notify Approver] Current pending step: ${currentStep.stepName} (Order: ${currentStep.stepOrder})`);

      // Buscar o workflow step original para obter dados do aprovador
      let targetEmails: string[] = [];
      
      // Buscar o workflow step original usando workflowStepId (se ainda não temos)
      if (!workflowStep && currentStep.workflowStepId) {
        workflowStep = await storage.getWorkflowStep(currentStep.workflowStepId);
      }
      
      console.log(`[Notify Approver] Workflow step data: userId=${workflowStep?.userId}, userId2=${workflowStep?.userId2}, role=${workflowStep?.role}`);

      // Buscar aprovador principal (userId)
      if (workflowStep?.userId) {
        const approver = await storage.getUser(workflowStep.userId);
        if (approver?.email) {
          targetEmails.push(approver.email);
          console.log(`[Notify Approver] Found primary approver: ${approver.email} (${approver.firstName} ${approver.lastName})`);
        }
      }
      
      // Buscar aprovador secundário (userId2) se existir
      if (workflowStep?.userId2) {
        const approver2 = await storage.getUser(workflowStep.userId2);
        if (approver2?.email && !targetEmails.includes(approver2.email)) {
          targetEmails.push(approver2.email);
          console.log(`[Notify Approver] Found secondary approver: ${approver2.email} (${approver2.firstName} ${approver2.lastName})`);
        }
      }

      // Buscar por role se definido
      if (workflowStep?.role) {
        console.log(`[Notify Approver] Searching for users with role: ${workflowStep.role}`);
        const usersWithRole = await storage.getUsersByRole(workflowStep.role, organizationId);
        const roleEmails = usersWithRole.map(u => u.email).filter(Boolean) as string[];
        
        for (const email of roleEmails) {
          if (!targetEmails.includes(email)) {
            targetEmails.push(email);
          }
        }
        console.log(`[Notify Approver] Found ${roleEmails.length} users with role ${workflowStep.role}`);
      }

      if (targetEmails.length === 0) {
        // FALLBACK: buscar admins da organização
        console.log(`[Notify Approver] Fallback: Searching for all admins in organization ${organizationId}`);
        const admins = await storage.getUsersByRole('admin', organizationId);
        targetEmails = admins.map(u => u.email).filter(Boolean) as string[];
      }

      if (targetEmails.length === 0) {
        console.error(`[Notify Approver] No approvers found for job ${id} step ${currentStep.stepName}`);
        return res.status(400).json({ message: "Nenhum aprovador encontrado para a etapa atual" });
      }

      // Enviar email de notificação
      const baseUrl = getBaseUrl(req);
      console.log(`[Notify Approver] Sending notification emails to: ${targetEmails.join(', ')} using baseUrl: ${baseUrl}`);

      await emailService.sendEmail({
        to: targetEmails.map(email => ({ email, name: email.split('@')[0] })),
        subject: `Solicitação de Aprovação: Vaga ${job.jobCode || job.title}`,
        html: generateApprovalRequestEmail({
          jobCode: job.jobCode || "N/A",
          jobTitle: job.profession?.name || job.title || "Vaga sem título",
          companyName: (job as any).company?.name || "N/A",
          stepName: currentStep.stepName || "Aprovação",
          stepOrder: currentStep.stepOrder || 1,
          totalSteps: approvalHistory.length,
          createdBy: `${user.firstName} ${user.lastName || ''}`,
          createdAt: new Date(),
          approverName: "Aprovador",
          baseUrl: baseUrl
        }),
        organizationId: organizationId
      });

      console.log(`[Notify Approver] Notification sent successfully for job ${id}`);
      res.json({ message: "Notificação enviada com sucesso" });
    } catch (error) {
      console.error("Error notifying approver:", error);
      res.status(500).json({ message: "Erro ao enviar notificação", detail: error instanceof Error ? error.message : String(error) });
    }
  });

  app.post('/api/plans', isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertPlanSchema.parse(req.body);
      const newPlan = await storage.createPlan(validatedData);
      res.status(201).json(newPlan);
    } catch (error) {
      console.error("Error creating plan:", error);
      res.status(400).json({ message: "Failed to create plan", error });
    }
  });

  app.patch('/api/plans/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      const updatedPlan = await storage.updatePlan(id, updates);
      res.json(updatedPlan);
    } catch (error) {
      console.error("Error updating plan:", error);
      res.status(500).json({ message: "Failed to update plan" });
    }
  });

  app.delete('/api/plans/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deletePlan(id);
      res.json({ message: "Plan deleted successfully" });
    } catch (error) {
      console.error("Error deleting plan:", error);
      res.status(500).json({ message: "Failed to delete plan" });
    }
  });

  // Blacklist Candidates routes
  app.get('/api/blacklist-candidates', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId (considers impersonation)
      const organizationId = (req as any).organizationId;
      const candidates = await storage.getBlacklistCandidates(organizationId);
      res.json(candidates);
    } catch (error) {
      console.error("Error fetching blacklist candidates:", error);
      res.status(500).json({ message: "Failed to fetch blacklist candidates" });
    }
  });

  app.get('/api/blacklist-candidates/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const candidate = await storage.getBlacklistCandidate(id);
      if (!candidate) {
        return res.status(404).json({ message: "Blacklist candidate not found" });
      }
      res.json(candidate);
    } catch (error) {
      console.error("Error fetching blacklist candidate:", error);
      res.status(500).json({ message: "Failed to fetch blacklist candidate" });
    }
  });

  app.get('/api/blacklist-candidates/check/:cpf', isAuthenticated, async (req, res) => {
    try {
      const { cpf } = req.params;
      const candidate = await storage.getBlacklistCandidateByCPF(cpf);
      res.json({ isBlacklisted: !!candidate, candidate });
    } catch (error) {
      console.error("Error checking blacklist:", error);
      res.status(500).json({ message: "Failed to check blacklist" });
    }
  });

  app.post('/api/blacklist-candidates', isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertBlacklistCandidateSchema.parse(req.body);
      
      // Verificar se o CPF já está na blacklist
      const existing = await storage.getBlacklistCandidateByCPF(validatedData.cpf);
      if (existing) {
        return res.status(409).json({ 
          message: "Candidato já existe na blacklist",
          candidate: existing 
        });
      }
      
      const newCandidate = await storage.createBlacklistCandidate(validatedData);
      res.status(201).json(newCandidate);
    } catch (error) {
      console.error("Error creating blacklist candidate:", error);
      if (error instanceof Error && 'issues' in error) {
        return res.status(400).json({ 
          message: "Dados inválidos", 
          errors: (error as any).issues 
        });
      }
      res.status(400).json({ message: "Failed to create blacklist candidate", error });
    }
  });

  app.patch('/api/blacklist-candidates/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      const updatedCandidate = await storage.updateBlacklistCandidate(id, updates);
      res.json(updatedCandidate);
    } catch (error) {
      console.error("Error updating blacklist candidate:", error);
      res.status(500).json({ message: "Failed to update blacklist candidate" });
    }
  });

  app.delete('/api/blacklist-candidates/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteBlacklistCandidate(id);
      res.json({ message: "Blacklist candidate deleted successfully" });
    } catch (error) {
      console.error("Error deleting blacklist candidate:", error);
      res.status(500).json({ message: "Failed to delete blacklist candidate" });
    }
  });

  app.post('/api/blacklist-candidates/batch', isAuthenticated, async (req, res) => {
    try {
      const { candidates } = req.body;
      
      if (!Array.isArray(candidates) || candidates.length === 0) {
        return res.status(400).json({ message: "Lista de candidatos inválida ou vazia" });
      }

      const results = {
        success: [] as any[],
        errors: [] as any[],
        duplicates: [] as any[],
      };

      for (const candidate of candidates) {
        try {
          // Validar dados
          const validatedData = insertBlacklistCandidateSchema.parse(candidate);
          
          // Verificar duplicata
          const existing = await storage.getBlacklistCandidateByCPF(validatedData.cpf);
          if (existing) {
            results.duplicates.push({
              cpf: validatedData.cpf,
              fullName: validatedData.fullName,
              message: "Já existe na blacklist"
            });
            continue;
          }
          
          // Criar candidato
          const newCandidate = await storage.createBlacklistCandidate(validatedData);
          results.success.push(newCandidate);
        } catch (error) {
          results.errors.push({
            candidate,
            error: error instanceof Error ? error.message : "Erro desconhecido"
          });
        }
      }

      res.json({
        message: `Importação concluída: ${results.success.length} adicionados, ${results.duplicates.length} duplicados, ${results.errors.length} erros`,
        results
      });
    } catch (error) {
      console.error("Error batch creating blacklist candidates:", error);
      res.status(500).json({ message: "Failed to batch create blacklist candidates" });
    }
  });

  // Divisions routes - MULTI-TENANCY: Filter by organizationId
  app.get('/api/divisions', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.organizationId;
      const divisions = await storage.getDivisions(organizationId);
      res.json(divisions);
    } catch (error) {
      console.error("Error fetching divisions:", error);
      res.status(500).json({ message: "Failed to fetch divisions" });
    }
  });

  // Get user's divisions (filtered by user's assigned divisions)
  app.get('/api/user-divisions', isAuthenticated, async (req, res) => {
    try {
      const userId = req.user?.id || (req.session as any).user?.id;
      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // MULTI-TENANCY: Get organizationId from request (considers impersonation)
      const organizationId = (req as any).organizationId;
      
      // Admin and super_admin see all divisions of their organization
      if (user.role === 'admin' || user.role === 'super_admin') {
        const allDivisions = await storage.getDivisions(organizationId);
        return res.json(allDivisions);
      }

      // Other users only see their assigned divisions
      const userDivisionIds = await storage.getUserDivisions(userId);
      if (userDivisionIds.length === 0) {
        return res.json([]);
      }

      const allDivisions = await storage.getDivisions(organizationId);
      const userDivisions = allDivisions.filter(d => userDivisionIds.includes(d.id));
      res.json(userDivisions);
    } catch (error) {
      console.error("Error fetching user divisions:", error);
      res.status(500).json({ message: "Failed to fetch user divisions" });
    }
  });

  // Create division manually
  app.post('/api/divisions', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      
      if (!organizationId) {
        return res.status(400).json({ message: "Organization ID not found" });
      }

      const { code, name, isActive } = req.body;
      
      if (!code || !name) {
        return res.status(400).json({ message: "Código e nome são obrigatórios" });
      }

      const division = await storage.createDivision({
        code: Number(code),
        name,
        isActive: isActive ?? true,
        organizationId: organizationId,
      });

      res.status(201).json(division);
    } catch (error) {
      console.error("Error creating division:", error);
      res.status(500).json({ message: "Failed to create division" });
    }
  });

  // Update division
  app.patch('/api/divisions/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const { code, name, isActive, managerId, slaLimit } = req.body;

      const division = await storage.updateDivision(id, {
        code: code ? Number(code) : undefined,
        name,
        isActive,
        managerId: managerId || null,
        slaLimit: slaLimit !== undefined ? (slaLimit || null) : undefined,
      });

      res.json(division);
    } catch (error) {
      console.error("Error updating division:", error);
      res.status(500).json({ message: "Failed to update division" });
    }
  });

  // Delete division
  app.delete('/api/divisions/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const organizationId = getOrganizationId(req);
      
      if (!organizationId) {
        return res.status(403).json({ message: "Organização não encontrada" });
      }
      
      // Verify division belongs to organization
      const division = await storage.getDivision(id);
      if (!division || division.organizationId !== organizationId) {
        return res.status(404).json({ message: "Divisão não encontrada" });
      }
      
      await storage.deleteDivision(id);
      res.json({ success: true, message: "Divisão excluída com sucesso" });
    } catch (error: any) {
      console.error("Error deleting division:", error);
      const message = error.message || "Falha ao excluir divisão";
      res.status(400).json({ message });
    }
  });

  // Approval Workflow routes
  app.get('/api/workflows', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId (considers impersonation)
      const organizationId = (req as any).organizationId;
      const workflows = await storage.getApprovalWorkflows(organizationId);
      res.json(workflows);
    } catch (error) {
      console.error("Error fetching workflows:", error);
      res.status(500).json({ message: "Failed to fetch workflows" });
    }
  });

  app.get('/api/workflows/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const workflow = await storage.getApprovalWorkflow(id);
      if (!workflow) {
        res.status(404).json({ message: "Workflow not found" });
        return;
      }
      res.json(workflow);
    } catch (error) {
      console.error("Error fetching workflow:", error);
      res.status(500).json({ message: "Failed to fetch workflow" });
    }
  });

  app.post('/api/workflows', isAuthenticated, async (req, res) => {
    try {
      const organizationId = getOrganizationId(req);
      const validatedData = insertApprovalWorkflowSchema.parse({
        ...req.body,
        organizationId,
      });
      const newWorkflow = await storage.createApprovalWorkflow(validatedData);
      res.status(201).json(newWorkflow);
    } catch (error) {
      console.error("Error creating workflow:", error);
      res.status(400).json({ message: "Failed to create workflow", error });
    }
  });

  app.patch('/api/workflows/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      const updatedWorkflow = await storage.updateApprovalWorkflow(id, updates);
      res.json(updatedWorkflow);
    } catch (error) {
      console.error("Error updating workflow:", error);
      res.status(500).json({ message: "Failed to update workflow" });
    }
  });

  app.delete('/api/workflows/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteApprovalWorkflow(id);
      res.json({ message: "Workflow deleted successfully" });
    } catch (error) {
      console.error("Error deleting workflow:", error);
      res.status(500).json({ message: "Failed to delete workflow" });
    }
  });

  // Workflow Steps routes
  app.get('/api/workflows/:workflowId/steps', isAuthenticated, async (req, res) => {
    try {
      const { workflowId } = req.params;
      const steps = await storage.getWorkflowSteps(workflowId);
      res.json(steps);
    } catch (error) {
      console.error("Error fetching workflow steps:", error);
      res.status(500).json({ message: "Failed to fetch workflow steps" });
    }
  });

  // Alias endpoint for backwards compatibility
  app.get('/api/workflow-steps/:workflowId', isAuthenticated, async (req, res) => {
    try {
      const { workflowId } = req.params;
      const steps = await storage.getWorkflowSteps(workflowId);
      res.json(steps);
    } catch (error) {
      console.error("Error fetching workflow steps:", error);
      res.status(500).json({ message: "Failed to fetch workflow steps" });
    }
  });

  app.post('/api/workflow-steps', isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertApprovalWorkflowStepSchema.parse(req.body);
      const newStep = await storage.createWorkflowStep(validatedData);
      
      // Grant Approvals access to users added to the workflow
      // This preserves their existing role permissions and adds Approvals module access
      const userIds = [validatedData.userId, validatedData.userId2].filter(Boolean);
      for (const userId of userIds) {
        if (userId) {
          await storage.grantApprovalsAccessToUser(userId);
        }
      }
      
      res.status(201).json(newStep);
    } catch (error) {
      console.error("Error creating workflow step:", error);
      res.status(400).json({ message: "Failed to create workflow step", error });
    }
  });

  app.patch('/api/workflow-steps/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      const updatedStep = await storage.updateWorkflowStep(id, updates);
      
      // Grant Approvals access to users added/updated in the workflow
      // This preserves their existing role permissions and adds Approvals module access
      const userIds = [updates.userId, updates.userId2].filter(Boolean);
      for (const userId of userIds) {
        if (userId) {
          await storage.grantApprovalsAccessToUser(userId);
        }
      }
      
      res.json(updatedStep);
    } catch (error) {
      console.error("Error updating workflow step:", error);
      res.status(500).json({ message: "Failed to update workflow step" });
    }
  });

  app.delete('/api/workflow-steps/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteWorkflowStep(id);
      res.json({ message: "Workflow step deleted successfully" });
    } catch (error) {
      console.error("Error deleting workflow step:", error);
      res.status(500).json({ message: "Failed to delete workflow step" });
    }
  });

  app.delete('/api/workflow-steps/workflow/:workflowId', isAuthenticated, async (req, res) => {
    try {
      const { workflowId } = req.params;
      await storage.deleteWorkflowStepsByWorkflowId(workflowId);
      res.json({ message: "All workflow steps deleted successfully" });
    } catch (error) {
      console.error("Error deleting workflow steps:", error);
      res.status(500).json({ message: "Failed to delete workflow steps" });
    }
  });

  // Workflow Job Status Rules routes
  app.get('/api/workflow-status-rules/:workflowId', isAuthenticated, async (req, res) => {
    try {
      const { workflowId } = req.params;
      const rules = await storage.getWorkflowJobStatusRules(workflowId);
      res.json(rules);
    } catch (error) {
      console.error("Error fetching workflow status rules:", error);
      res.status(500).json({ message: "Failed to fetch workflow status rules" });
    }
  });

  app.post('/api/workflow-status-rules', isAuthenticated, async (req, res) => {
    try {
      const ruleData = req.body;
      const rule = await storage.createWorkflowJobStatusRule(ruleData);
      res.status(201).json(rule);
    } catch (error) {
      console.error("Error creating workflow status rule:", error);
      res.status(400).json({ message: "Failed to create workflow status rule" });
    }
  });

  app.delete('/api/workflow-status-rules/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteWorkflowJobStatusRule(id);
      res.json({ message: "Workflow status rule deleted successfully" });
    } catch (error) {
      console.error("Error deleting workflow status rule:", error);
      res.status(500).json({ message: "Failed to delete workflow status rule" });
    }
  });

  // Job Approval History routes
  app.get('/api/jobs/:jobId/approval-history', isAuthenticated, async (req, res) => {
    try {
      const { jobId } = req.params;
      const history = await storage.getJobApprovalHistory(jobId);
      res.json(history);
    } catch (error) {
      console.error("Error fetching job approval history:", error);
      res.status(500).json({ message: "Failed to fetch job approval history" });
    }
  });

  app.post('/api/job-approval-history', isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertJobApprovalHistorySchema.parse(req.body);
      const newHistory = await storage.createJobApprovalHistory(validatedData);
      res.status(201).json(newHistory);
    } catch (error) {
      console.error("Error creating job approval history:", error);
      res.status(400).json({ message: "Failed to create job approval history", error });
    }
  });

  // Approvals routes - For the Approvals menu
  // Get pending approvals for the logged-in user
  app.get('/api/approvals/pending', isAuthenticated, async (req, res) => {
    try {
      const user = (req.session as any)?.user;
      const userId = user?.id;
      const organizationId = (req as any).organizationId || getOrganizationId(req);
      
      if (!userId || !organizationId) {
        res.status(401).json({ message: "User not authenticated or no organization context" });
        return;
      }
      const userRole = user?.role;
      const isAdmin = ['super_admin', 'admin', 'hr_manager'].includes(userRole);
      const pendingApprovals = await storage.getPendingApprovalsForUser(userId, organizationId, isAdmin);
      res.json(pendingApprovals);
    } catch (error) {
      console.error("Error fetching pending approvals:", error);
      res.status(500).json({ message: "Failed to fetch pending approvals" });
    }
  });

  // Approve a job
  app.post('/api/approvals/:jobId/approve', isAuthenticated, async (req, res) => {
    try {
      const { jobId } = req.params;
      const userId = (req.session as any)?.user?.id;
      const { comments } = req.body;

      if (!userId) {
        res.status(401).json({ message: "User not authenticated" });
        return;
      }

      const result = await storage.approveJob(jobId, userId, comments);
      
      // If the approval moved to the next step, send email to next approver
      if (result.success && !result.approved && !result.waitingSecondApproval) {
        try {
          // Get the updated job to find the new current step
          const job = await storage.getJob(jobId);
          if (job && job.approvalWorkflowId && job.currentApprovalStep) {
            // Get all workflow steps
            const workflow = await storage.getApprovalWorkflow(job.approvalWorkflowId);
            if (workflow) {
              const workflowSteps = await storage.getWorkflowSteps(job.approvalWorkflowId);
              const nextStep = workflowSteps.find(s => s.stepOrder === job.currentApprovalStep);
              
              if (nextStep) {
                console.log(`Sending email notification to approvers of step ${nextStep.stepOrder}`);
                await sendApprovalNotificationToStep(job, nextStep, workflowSteps.length, storage);
              }
            }
          }
        } catch (emailError) {
          console.error('Error sending notification to next approver:', emailError);
          // Don't fail the approval if email fails
        }
      }
      
      if (result.approved) {
        const orgId = (req as any).organizationId || getOrganizationId(req);
        if (orgId) {
          runAutomations("approval_completed", {}, { organizationId: orgId, jobId });
        }
      }

      res.json(result);
    } catch (error) {
      console.error("Error approving job:", error);
      res.status(500).json({ message: "Failed to approve job", error });
    }
  });

  // Reject a job
  app.post('/api/approvals/:jobId/reject', isAuthenticated, async (req, res) => {
    try {
      const { jobId } = req.params;
      const userId = (req.session as any)?.user?.id;
      const { reason } = req.body;

      if (!userId) {
        res.status(401).json({ message: "User not authenticated" });
        return;
      }

      if (!reason || reason.trim() === '') {
        res.status(400).json({ message: "Rejection reason is required" });
        return;
      }

      const result = await storage.rejectJob(jobId, userId, reason);

      const orgId = (req as any).organizationId || getOrganizationId(req);
      if (orgId) {
        runAutomations("approval_rejected", {}, { organizationId: orgId, jobId });
      }

      res.json(result);
    } catch (error) {
      console.error("Error rejecting job:", error);
      res.status(500).json({ message: "Failed to reject job", error });
    }
  });

  // Get approval history (all approvals)
  app.get('/api/approvals/history', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId (considers impersonation)
      const organizationId = (req as any).organizationId;
      const history = await storage.getAllApprovalHistory(organizationId);
      res.json(history);
    } catch (error) {
      console.error("Error fetching approval history:", error);
      res.status(500).json({ message: "Failed to fetch approval history" });
    }
  });

  // Get job approval details (status history + approval history)
  app.get('/api/jobs/:jobId/approval-details', isAuthenticated, async (req, res) => {
    try {
      const { jobId } = req.params;
      
      // Get job status history
      const statusHistory = await storage.getJobStatusHistory(jobId);
      
      // Get job approval history
      const approvalHistory = await storage.getJobApprovalHistoryForJob(jobId);
      
      res.json({
        statusHistory,
        approvalHistory
      });
    } catch (error) {
      console.error("Error fetching job approval details:", error);
      res.status(500).json({ message: "Failed to fetch job approval details" });
    }
  });

  app.patch('/api/job-approval-history/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      const updatedHistory = await storage.updateJobApprovalHistory(id, updates);
      res.json(updatedHistory);
    } catch (error) {
      console.error("Error updating job approval history:", error);
      res.status(500).json({ message: "Failed to update job approval history" });
    }
  });

  // Get overdue approvals (approvals where deadline has passed and status is still pending)
  app.get('/api/approvals/overdue', isAuthenticated, async (req, res) => {
    try {
      const user = (req.session as any)?.user;
      const organizationId = user?.organizationId;
      
      if (!organizationId) {
        res.status(403).json({ message: "Organization ID required" });
        return;
      }
      
      const overdueApprovals = await storage.getOverdueApprovals(organizationId);
      res.json(overdueApprovals);
    } catch (error) {
      console.error("Error fetching overdue approvals:", error);
      res.status(500).json({ message: "Failed to fetch overdue approvals" });
    }
  });

  // Check and send notifications for overdue approvals
  app.post('/api/approvals/check-overdue', isAuthenticated, async (req, res) => {
    try {
      const user = (req.session as any)?.user;
      // Only admins can trigger this check
      if (user?.role !== 'admin' && user?.role !== 'super_admin' && user?.role !== 'hr_manager') {
        res.status(403).json({ message: "Only admins can trigger overdue check" });
        return;
      }

      const organizationId = user?.organizationId;
      if (!organizationId) {
        res.status(403).json({ message: "Organization ID required" });
        return;
      }

      const overdueApprovals = await storage.getOverdueApprovals(organizationId);
      let notificationsSent = 0;

      for (const approval of overdueApprovals) {
        // Send notification to the approver(s)
        try {
          // Get job details
          const job = await storage.getJob(approval.jobId);
          if (!job) continue;

          // Get workflow step details
          const step = await storage.getWorkflowStep(approval.workflowStepId);
          if (!step) continue;

          // Calculate days overdue
          const now = new Date();
          const deadline = new Date(approval.deadline);
          const daysOverdue = Math.ceil((now.getTime() - deadline.getTime()) / (1000 * 60 * 60 * 24));

          // Get approver info
          let approverEmail = '';
          let approverName = '';

          if (step.userId) {
            const approver = await storage.getUser(step.userId);
            if (approver) {
              approverEmail = approver.email;
              approverName = `${approver.firstName || ''} ${approver.lastName || ''}`.trim() || approver.email;
            }
          }

          if (approverEmail) {
            // Get profession name for job title
            let jobTitle = 'Vaga';
            if (job.professionId) {
              const profession = await storage.getProfession(job.professionId);
              if (profession) {
                jobTitle = profession.name;
              }
            }

            console.log(`Overdue notification: ${jobTitle} (${job.jobCode || job.id}) - ${daysOverdue} dias de atraso - Aprovador: ${approverName}`);
            notificationsSent++;

            // Here you could integrate with email service to send actual notifications
            // For now, just logging the overdue approvals
          }
        } catch (stepError) {
          console.error(`Error processing overdue approval ${approval.id}:`, stepError);
        }
      }

      res.json({ 
        message: `Verificação concluída. ${overdueApprovals.length} aprovações atrasadas encontradas.`,
        overdueCount: overdueApprovals.length,
        notificationsSent 
      });
    } catch (error) {
      console.error("Error checking overdue approvals:", error);
      res.status(500).json({ message: "Failed to check overdue approvals" });
    }
  });

  // Get active employees from Senior
  app.get('/api/senior-integration/employees', isAuthenticated, async (req, res) => {
    try {
      const organizationId = (req.session as any)?.user?.organizationId;
      if (!organizationId) {
        res.status(400).json({ message: "Organization ID not found" });
        return;
      }

      const employees = await storage.getSeniorEmployees(organizationId);
      res.json(employees);
    } catch (error) {
      console.error("Error fetching Senior employees:", error);
      res.status(500).json({ message: "Failed to fetch employees from Senior" });
    }
  });

  // Get departments from Senior
  app.get('/api/senior-integration/departments', isAuthenticated, async (req, res) => {
    try {
      const organizationId = (req.session as any)?.user?.organizationId;
      if (!organizationId) {
        res.status(400).json({ message: "Organization ID not found" });
        return;
      }

      const departments = await storage.getSeniorDepartments(organizationId);
      res.json(departments);
    } catch (error) {
      console.error("Error fetching Senior departments:", error);
      res.status(500).json({ message: "Failed to fetch departments from Senior" });
    }
  });

  // Get positions from Senior
  app.get('/api/senior-integration/positions', isAuthenticated, async (req, res) => {
    try {
      const organizationId = (req.session as any)?.user?.organizationId;
      if (!organizationId) {
        res.status(400).json({ message: "Organization ID not found" });
        return;
      }

      const positions = await storage.getSeniorPositions(organizationId);
      res.json(positions);
    } catch (error) {
      console.error("Error fetching Senior positions:", error);
      res.status(500).json({ message: "Failed to fetch positions from Senior" });
    }
  });

  // Execute custom SQL query on Senior database
  app.post('/api/senior-integration/query', isAuthenticated, async (req, res) => {
    try {
      const organizationId = (req.session as any)?.user?.organizationId;
      const { sqlText } = req.body;
      
      if (!organizationId) {
        res.status(400).json({ message: "Organization ID not found" });
        return;
      }

      if (!sqlText || typeof sqlText !== 'string') {
        res.status(400).json({ message: "SQL query is required" });
        return;
      }

      // Validar que é apenas SELECT (segurança)
      const trimmedQuery = sqlText.trim().toUpperCase();
      if (!trimmedQuery.startsWith('SELECT')) {
        res.status(400).json({ message: "Only SELECT queries are allowed" });
        return;
      }

      const results = await storage.executeSeniorQuery(organizationId, sqlText);
      res.json(results);
    } catch (error) {
      console.error("Error executing Senior query:", error);
      res.status(500).json({ message: "Failed to execute query on Senior" });
    }
  });

  // Sync data from Senior
  app.post('/api/senior-integration/sync', isAuthenticated, async (req, res) => {
    try {
      const organizationId = (req.session as any)?.user?.organizationId;
      if (!organizationId) {
        res.status(400).json({ message: "Organization ID not found" });
        return;
      }

      const syncResult = await storage.syncSeniorData(organizationId);
      res.json(syncResult);
    } catch (error) {
      console.error("Error syncing Senior data:", error);
      res.status(500).json({ message: "Failed to sync data from Senior" });
    }
  });

  // Sync clients from Senior API
  app.post('/api/senior/sync-clients', isAuthenticated, async (req, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      
      if (!organizationId) {
        return res.status(400).json({ message: "Organization ID not found" });
      }

      // Buscar configurações da integração Senior
      const settings = await storage.getSeniorIntegrationSettings(organizationId);
      
      if (!settings || !settings.isActive) {
        return res.status(400).json({ 
          success: false,
          message: "Integração com Senior não está configurada ou ativa" 
        });
      }

      // Criar instância do serviço Senior com credenciais descriptografadas
      const { apiUrl, apiKey } = decryptSeniorCredentials(settings);
      const seniorService = createSeniorIntegrationService({
        apiUrl,
        apiKey,
      });

      // Buscar clientes da API Senior
      const seniorClients = await seniorService.getClients();

      let importedCount = 0;
      let updatedCount = 0;
      let skippedCount = 0;
      const errors: string[] = [];

      // Processar cada cliente
      for (const seniorClient of seniorClients) {
        try {
          // Verificar se já existe um cliente com este seniorId (filter by organization)
          const existingClients = await storage.getClients(organizationId);
          const existingClient = existingClients.find(c => c.seniorId === seniorClient.seniorId);

          if (existingClient) {
            // Atualizar cliente existente
            await storage.updateClient(existingClient.id, {
              name: seniorClient.name,
              contactPerson: seniorClient.contactPerson,
              phone: seniorClient.phone,
              email: seniorClient.email,
              address: seniorClient.address,
              city: seniorClient.city,
              state: seniorClient.state,
              lastSyncedAt: new Date(),
            });
            updatedCount++;
          } else {
            // Criar novo cliente
            await storage.createClient({
              organizationId: organizationId,
              name: seniorClient.name,
              contactPerson: seniorClient.contactPerson,
              phone: seniorClient.phone,
              email: seniorClient.email,
              address: seniorClient.address,
              city: seniorClient.city,
              state: seniorClient.state,
              importedFromSenior: true,
              seniorId: seniorClient.seniorId,
              lastSyncedAt: new Date(),
            });
            importedCount++;
          }
        } catch (clientError) {
          console.error(`Error processing client ${seniorClient.name}:`, clientError);
          errors.push(`Erro ao processar ${seniorClient.name}: ${clientError instanceof Error ? clientError.message : 'Erro desconhecido'}`);
          skippedCount++;
        }
      }

      res.json({
        success: true,
        message: `Sincronização concluída: ${importedCount} importados, ${updatedCount} atualizados, ${skippedCount} com erro`,
        imported: importedCount,
        updated: updatedCount,
        skipped: skippedCount,
        errors: errors.length > 0 ? errors : undefined,
      });

    } catch (error) {
      console.error("Error syncing clients from Senior:", error);
      res.status(500).json({ 
        success: false,
        message: error instanceof Error ? error.message : "Erro ao sincronizar clientes da Senior" 
      });
    }
  });

  // System Roles management (enable/disable built-in roles)
  app.get('/api/system-roles/disabled', isAuthenticated, async (req: any, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const orgId = (req as any).organizationId;
      
      // Get disabled roles from settings
      const setting = await storage.getSystemSetting(`disabled_system_roles_${orgId}`);
      const disabledRoles = setting?.value ? JSON.parse(setting.value) : [];
      res.json(disabledRoles);
    } catch (error) {
      console.error("Error fetching disabled system roles:", error);
      res.status(500).json({ message: "Failed to fetch disabled system roles" });
    }
  });

  app.post('/api/system-roles/disable/:roleId', isAuthenticated, async (req: any, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const orgId = (req as any).organizationId;
      const { roleId } = req.params;
      
      // Cannot disable admin role
      if (roleId === 'admin') {
        return res.status(400).json({ message: "Cannot disable admin role" });
      }
      
      // Get current disabled roles
      const setting = await storage.getSystemSetting(`disabled_system_roles_${orgId}`);
      const disabledRoles: string[] = setting?.value ? JSON.parse(setting.value) : [];
      
      // Add role if not already disabled
      if (!disabledRoles.includes(roleId)) {
        disabledRoles.push(roleId);
        await storage.upsertSystemSetting({
          key: `disabled_system_roles_${orgId}`,
          value: JSON.stringify(disabledRoles),
          description: 'List of disabled system roles for this organization'
        });
      }
      
      res.json({ success: true, disabledRoles });
    } catch (error) {
      console.error("Error disabling system role:", error);
      res.status(500).json({ message: "Failed to disable system role" });
    }
  });

  app.post('/api/system-roles/enable/:roleId', isAuthenticated, async (req: any, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const orgId = (req as any).organizationId;
      const { roleId } = req.params;
      
      // Get current disabled roles
      const setting = await storage.getSystemSetting(`disabled_system_roles_${orgId}`);
      const disabledRoles: string[] = setting?.value ? JSON.parse(setting.value) : [];
      
      // Remove role from disabled list
      const updatedRoles = disabledRoles.filter(r => r !== roleId);
      await storage.upsertSystemSetting({
        key: `disabled_system_roles_${orgId}`,
        value: JSON.stringify(updatedRoles),
        description: 'List of disabled system roles for this organization'
      });
      
      res.json({ success: true, disabledRoles: updatedRoles });
    } catch (error) {
      console.error("Error enabling system role:", error);
      res.status(500).json({ message: "Failed to enable system role" });
    }
  });

  // Custom Roles endpoints
  app.get('/api/custom-roles', isAuthenticated, async (req: any, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      const roles = await storage.getCustomRoles(organizationId);
      res.json(roles);
    } catch (error) {
      console.error("Error fetching custom roles:", error);
      res.status(500).json({ message: "Failed to fetch custom roles" });
    }
  });

  app.get('/api/custom-roles/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const role = await storage.getCustomRole(id);
      if (!role) {
        return res.status(404).json({ message: "Custom role not found" });
      }
      res.json(role);
    } catch (error) {
      console.error("Error fetching custom role:", error);
      res.status(500).json({ message: "Failed to fetch custom role" });
    }
  });

  app.post('/api/custom-roles', isAuthenticated, async (req: any, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      const roleData = {
        ...req.body,
        organizationId: organizationId,
      };
      const role = await storage.createCustomRole(roleData);
      res.status(201).json(role);
    } catch (error) {
      console.error("Error creating custom role:", error);
      res.status(500).json({ message: "Failed to create custom role" });
    }
  });

  app.put('/api/custom-roles/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      const role = await storage.updateCustomRole(id, req.body);
      res.json(role);
    } catch (error) {
      console.error("Error updating custom role:", error);
      res.status(500).json({ message: "Failed to update custom role" });
    }
  });

  app.delete('/api/custom-roles/:id', isAuthenticated, async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteCustomRole(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting custom role:", error);
      res.status(500).json({ message: "Failed to delete custom role" });
    }
  });

  // TEMPORARY: Fix permissions for existing workflow users
  app.post('/api/admin/fix-workflow-permissions', isAuthenticated, async (req: any, res) => {
    try {
      const user = (req.session as any).user;
      
      // Only admins can run this
      if (user.role !== 'admin' && user.role !== 'super_admin') {
        return res.status(403).json({ message: "Unauthorized" });
      }

      // Get all workflow steps
      const steps = await storage.getWorkflowSteps();
      const uniqueUserIds = new Set<string>();
      
      for (const step of steps) {
        if (step.userId) uniqueUserIds.add(step.userId);
        if (step.userId2) uniqueUserIds.add(step.userId2);
      }

      console.log(`Found ${uniqueUserIds.size} unique users in workflows`);
      
      for (const userId of uniqueUserIds) {
        await storage.grantApprovalsAccessToUser(userId);
      }

      res.json({ 
        message: "Fixed permissions for workflow users", 
        usersProcessed: uniqueUserIds.size 
      });
    } catch (error) {
      console.error("Error fixing workflow permissions:", error);
      res.status(500).json({ message: "Failed to fix permissions" });
    }
  });

  // API Keys Management Endpoints
  app.get('/api/api-keys', isAuthenticated, async (req: any, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      
      if (!organizationId) {
        return res.status(403).json({ message: "Only organization users can manage API keys" });
      }

      const apiKeys = await storage.getApiKeys(organizationId);
      res.json(apiKeys);
    } catch (error) {
      console.error("Error listing API keys:", error);
      res.status(500).json({ message: "Failed to list API keys" });
    }
  });

  app.post('/api/api-keys', isAuthenticated, async (req: any, res) => {
    try {
      const user = (req.session as any).user;
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      
      if (!organizationId) {
        return res.status(403).json({ message: "Only organization users can create API keys" });
      }

      const { name } = req.body;
      if (!name || typeof name !== 'string') {
        return res.status(400).json({ message: "Name is required" });
      }

      const result = await storage.createApiKey(organizationId, name.trim(), user.id);
      res.status(201).json({
        key: result.key,
        apiKey: {
          id: result.apiKey.id,
          name: result.apiKey.name,
          isActive: result.apiKey.isActive,
          permissions: result.apiKey.permissions,
          createdAt: result.apiKey.createdAt,
        },
      });
    } catch (error) {
      console.error("Error creating API key:", error);
      res.status(500).json({ message: "Failed to create API key" });
    }
  });

  app.patch('/api/api-keys/:id/revoke', isAuthenticated, async (req: any, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      const { id } = req.params;
      
      if (!organizationId) {
        return res.status(403).json({ message: "Unauthorized" });
      }

      const apiKey = await storage.getApiKeyById(id);
      if (!apiKey || apiKey.organizationId !== organizationId) {
        return res.status(404).json({ message: "API key not found" });
      }

      await storage.revokeApiKey(id);
      res.json({ message: "API key revoked successfully" });
    } catch (error) {
      console.error("Error revoking API key:", error);
      res.status(500).json({ message: "Failed to revoke API key" });
    }
  });

  app.delete('/api/api-keys/:id', isAuthenticated, async (req: any, res) => {
    try {
      // MULTI-TENANCY: Use req.organizationId that considers impersonation
      const organizationId = (req as any).organizationId;
      const { id } = req.params;
      
      if (!organizationId) {
        return res.status(403).json({ message: "Unauthorized" });
      }

      const apiKey = await storage.getApiKeyById(id);
      if (!apiKey || apiKey.organizationId !== organizationId) {
        return res.status(404).json({ message: "API key not found" });
      }

      await storage.deleteApiKey(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting API key:", error);
      res.status(500).json({ message: "Failed to delete API key" });
    }
  });

  // External API Endpoints (protected by API key authentication)
  app.get('/api/external/jobs', apiKeyAuth(['read:jobs']), async (req: any, res) => {
    try {
      const organizationId = req.apiKey.organizationId;
      const { status, companyId, clientId, page, limit } = req.query;

      const keyCompanyId = req.apiKey.companyId;
      const keyClientId = req.apiKey.clientId;

      const filters = {
        status: status as string | undefined,
        companyId: keyCompanyId || (companyId as string | undefined),
        clientId: keyClientId || (clientId as string | undefined),
        page: page ? parseInt(page as string) : 1,
        limit: limit ? parseInt(limit as string) : 20,
      };

      const result = await storage.listApprovedJobsForOrg(organizationId, filters);

      res.json({
        jobs: result.jobs,
        pagination: {
          page: filters.page,
          limit: filters.limit,
          total: result.total,
          totalPages: Math.ceil(result.total / filters.limit),
        },
      });
    } catch (error) {
      console.error("Error fetching external jobs:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post('/api/external/applications', apiKeyAuth(['write:applications']), async (req: any, res) => {
    try {
      const organizationId = req.apiKey.organizationId;
      const { jobId, purchaseOrder, candidate: candidateData, coverLetter, notes } = req.body;

      if (!jobId && !purchaseOrder) {
        return res.status(400).json({
          error: "Validation error",
          message: "Either 'jobId' or 'purchaseOrder' is required to identify the job"
        });
      }

      const candidateSchema = z.object({
        name: z.string().min(1, "Nome é obrigatório"),
        email: z.string().email("Email inválido"),
        phone: z.string().optional(),
        document: z.string().optional(),
        resume: z.string().url().optional(),
        skills: z.string().optional(),
        experience: z.string().optional(),
        notes: z.string().optional(),
      });

      const validated = candidateSchema.parse(candidateData);

      let resolvedJobId = jobId;

      if (!resolvedJobId && purchaseOrder) {
        const jobsByPO = await db.select({ id: jobs.id })
          .from(jobs)
          .where(and(
            eq(jobs.purchaseOrder, purchaseOrder),
            eq(jobs.organizationId, organizationId)
          ))
          .limit(1);

        if (jobsByPO.length === 0) {
          return res.status(404).json({
            error: "Job not found",
            message: `No job found with purchaseOrder '${purchaseOrder}' in your organization`
          });
        }
        resolvedJobId = jobsByPO[0].id;
      } else {
        const jobExists = await storage.validateJobOwnership(resolvedJobId, organizationId);
        if (!jobExists) {
          return res.status(404).json({ 
            error: "Job not found", 
            message: "Job does not exist or does not belong to your organization" 
          });
        }
      }

      let candidate = await storage.findCandidateByEmailForOrg(validated.email, organizationId);

      if (!candidate) {
        candidate = await storage.createCandidate({
          name: validated.name,
          email: validated.email,
          phone: validated.phone || null,
          document: validated.document || null,
          resume: validated.resume || null,
          skills: validated.skills || null,
          experience: validated.experience || null,
          notes: validated.notes || null,
          organizationId,
        });
      }

      const application = await storage.createApplication({
        jobId: resolvedJobId,
        candidateId: candidate.id,
        status: 'applied',
        coverLetter: coverLetter || null,
        notes: notes || null,
      });

      res.status(201).json({
        success: true,
        application: {
          id: application.id,
          jobId: application.jobId,
          candidateId: application.candidateId,
          status: application.status,
          appliedAt: application.appliedAt,
        },
        candidate: {
          id: candidate.id,
          name: candidate.name,
          email: candidate.email,
        },
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          error: "Validation error", 
          details: error.errors 
        });
      }
      console.error("Error creating external application:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ====== ADMIN API KEYS MANAGEMENT (Super Admin only - all organizations) ======
  app.get('/api/admin/api-keys', isAuthenticated, async (req: any, res) => {
    try {
      const user = (req.session as any).user;
      if (user?.role !== 'super_admin') {
        return res.status(403).json({ message: "Super admin access required" });
      }

      const allKeys = await db.select({
        id: apiKeys.id,
        name: apiKeys.name,
        organizationId: apiKeys.organizationId,
        isActive: apiKeys.isActive,
        expiresAt: apiKeys.expiresAt,
        lastUsedAt: apiKeys.lastUsedAt,
        permissions: apiKeys.permissions,
        createdAt: apiKeys.createdAt,
      }).from(apiKeys).orderBy(desc(apiKeys.createdAt));

      const orgs = await db.select({ id: organizations.id, name: organizations.name }).from(organizations);
      const orgMap = new Map(orgs.map(o => [o.id, o.name]));

      const keysWithOrgName = allKeys.map(k => ({
        ...k,
        organizationName: orgMap.get(k.organizationId) || 'Desconhecida',
      }));

      res.json(keysWithOrgName);
    } catch (error) {
      console.error("Error listing admin API keys:", error);
      res.status(500).json({ message: "Failed to list API keys" });
    }
  });

  app.post('/api/admin/api-keys', isAuthenticated, async (req: any, res) => {
    try {
      const user = (req.session as any).user;
      if (user?.role !== 'super_admin') {
        return res.status(403).json({ message: "Super admin access required" });
      }

      const { name, organizationId, permissions, clientId, companyId } = req.body;
      if (!name || !organizationId) {
        return res.status(400).json({ message: "Name and organizationId are required" });
      }

      const org = await db.select({ id: organizations.id }).from(organizations).where(eq(organizations.id, organizationId));
      if (org.length === 0) {
        return res.status(404).json({ message: "Organization not found" });
      }

      const validPermissions = ['read:jobs', 'write:jobs', 'read:applications', 'write:applications', 'read:companies', 'read:clients', 'read:professions', 'read:cost-centers'];
      const selectedPermissions = Array.isArray(permissions) 
        ? permissions.filter((p: string) => validPermissions.includes(p)) 
        : ['read:jobs', 'write:applications'];

      const result = await storage.createApiKey(organizationId, name.trim(), user.id, selectedPermissions, clientId || null, companyId || null);
      res.status(201).json({
        key: result.key,
        apiKey: {
          id: result.apiKey.id,
          name: result.apiKey.name,
          organizationId: result.apiKey.organizationId,
          isActive: result.apiKey.isActive,
          permissions: result.apiKey.permissions,
          clientId: result.apiKey.clientId,
          companyId: result.apiKey.companyId,
          createdAt: result.apiKey.createdAt,
        },
      });
    } catch (error) {
      console.error("Error creating admin API key:", error);
      res.status(500).json({ message: "Failed to create API key" });
    }
  });

  app.patch('/api/admin/api-keys/:id/revoke', isAuthenticated, async (req: any, res) => {
    try {
      const user = (req.session as any).user;
      if (user?.role !== 'super_admin') {
        return res.status(403).json({ message: "Super admin access required" });
      }
      await storage.revokeApiKey(req.params.id);
      res.json({ message: "API key revoked" });
    } catch (error) {
      console.error("Error revoking admin API key:", error);
      res.status(500).json({ message: "Failed to revoke API key" });
    }
  });

  app.delete('/api/admin/api-keys/:id', isAuthenticated, async (req: any, res) => {
    try {
      const user = (req.session as any).user;
      if (user?.role !== 'super_admin') {
        return res.status(403).json({ message: "Super admin access required" });
      }
      await storage.deleteApiKey(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting admin API key:", error);
      res.status(500).json({ message: "Failed to delete API key" });
    }
  });

  async function resolveJobByPO(purchaseOrder: string, organizationId: string): Promise<string | null> {
    const result = await db.select({ id: jobs.id })
      .from(jobs)
      .where(and(
        eq(jobs.purchaseOrder, purchaseOrder),
        eq(jobs.organizationId, organizationId)
      ))
      .limit(1);
    return result.length > 0 ? result[0].id : null;
  }

  async function resolveJobIdentifier(identifier: string, organizationId: string): Promise<{ jobId: string | null; isPO: boolean }> {
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identifier);
    if (isUUID) {
      const owned = await storage.validateJobOwnership(identifier, organizationId);
      return { jobId: owned ? identifier : null, isPO: false };
    }
    const jobId = await resolveJobByPO(identifier, organizationId);
    return { jobId, isPO: true };
  }

  // External API: Create job via API key (SG3 integration)
  app.post('/api/external/jobs', apiKeyAuth(['write:jobs']), async (req: any, res) => {
    try {
      const organizationId = req.apiKey.organizationId;
      const keyCompanyId = req.apiKey.companyId;
      const keyClientId = req.apiKey.clientId;

      const jobSchema = z.object({
        title: z.string().min(1, "Título da vaga (função) é obrigatório"),
        companyId: keyCompanyId ? z.string().optional() : z.string().min(1, "Empresa é obrigatória (companyId)"),
        clientId: keyClientId ? z.string().optional() : z.string().min(1, "Cliente é obrigatório (clientId)"),
        purchaseOrder: z.string().min(1, "Purchase Order (PO) é obrigatório"),
        salaryMin: z.string().min(1, "Salário é obrigatório"),
        profession: z.string().min(1, "Nome do cargo é obrigatório (ex: \"Operador de Produção\")"),
        costCenter: z.string().min(1, "Nome do Estabelecimento / Centro de Custo é obrigatório"),
        city: z.string().min(1, "Cidade é obrigatória"),
        state: z.string().min(1, "Estado é obrigatório").max(2, "Estado deve ter 2 caracteres (ex: SP, RJ)"),
        admissionDate: z.string().min(1, "Data de admissão é obrigatória"),
        bonus: z.string().optional(),
        divisionId: z.string().min(1, "Diretoria / Divisão é obrigatória"),
        openingReason: z.enum(['substituicao', 'aumento_quadro'], { required_error: "Motivo é obrigatório (substituicao ou aumento_quadro)" }),
        description: z.string().optional(),
        requirements: z.string().optional(),
        department: z.string().optional(),
        location: z.string().optional(),
        contractType: z.enum(['clt', 'temporario', 'pj', 'intermitente']).optional(),
        jobType: z.enum(['produtiva', 'improdutiva']).optional(),
        vacancyQuantity: z.number().min(1).optional(),
        salaryMax: z.string().optional(),
        ageRangeMin: z.number().optional(),
        ageRangeMax: z.number().optional(),
        specifications: z.string().optional(),
        externalId: z.string().optional(),
        externalSystemId: z.string().optional(),
        externalSystemName: z.string().optional(),
        replacementEmployeeName: z.string().optional(),
      });

      const validated = jobSchema.parse(req.body);

      const resolvedCompanyId = keyCompanyId || validated.companyId!;
      const resolvedClientId = keyClientId || validated.clientId!;

      if (validated.companyId && keyCompanyId && validated.companyId !== keyCompanyId) {
        return res.status(403).json({ error: "Forbidden", message: "This API key is restricted to a specific company. The companyId is set automatically." });
      }
      if (validated.clientId && keyClientId && validated.clientId !== keyClientId) {
        return res.status(403).json({ error: "Forbidden", message: "This API key is restricted to a specific client. The clientId is set automatically." });
      }

      const companyExists = await db.select({ id: companies.id }).from(companies)
        .where(and(eq(companies.id, resolvedCompanyId), eq(companies.organizationId, organizationId)));
      if (companyExists.length === 0) {
        return res.status(404).json({ error: "Company not found in this organization" });
      }

      const clientExists = await db.select({ id: clients.id }).from(clients)
        .where(and(eq(clients.id, resolvedClientId), eq(clients.organizationId, organizationId)));
      if (clientExists.length === 0) {
        return res.status(404).json({ error: "Client not found in this organization" });
      }

      const professionName = validated.profession.trim();
      let [existingProfession] = await db.select({ id: professions.id }).from(professions)
        .where(and(
          eq(professions.organizationId, organizationId),
          sql`LOWER(${professions.name}) = LOWER(${professionName})`
        ));
      let resolvedProfessionId: string;
      if (existingProfession) {
        resolvedProfessionId = existingProfession.id;
      } else {
        const [newProfession] = await db.insert(professions).values({
          organizationId,
          name: professionName,
          isActive: true,
        }).returning();
        resolvedProfessionId = newProfession.id;
      }

      const costCenterName = validated.costCenter.trim();

      let [foundCostCenter] = await db.select({ id: costCenters.id, name: costCenters.name }).from(costCenters)
        .where(and(
          eq(costCenters.companyId, resolvedCompanyId),
          sql`LOWER(${costCenters.name}) = LOWER(${costCenterName})`
        ));

      if (!foundCostCenter) {
        [foundCostCenter] = await db.select({ id: costCenters.id, name: costCenters.name }).from(costCenters)
          .where(and(
            eq(costCenters.companyId, resolvedCompanyId),
            sql`LOWER(${costCenters.name}) LIKE '%' || LOWER(${costCenterName}) || '%'`
          ))
          .limit(1);
      }

      if (!foundCostCenter) {
        [foundCostCenter] = await db.select({ id: costCenters.id, name: costCenters.name }).from(costCenters)
          .where(and(
            eq(costCenters.companyId, resolvedCompanyId),
            sql`similarity(LOWER(${costCenters.name}), LOWER(${costCenterName})) > 0.3`
          ))
          .orderBy(sql`similarity(LOWER(${costCenters.name}), LOWER(${costCenterName})) DESC`)
          .limit(1);
      }

      if (!foundCostCenter) {
        const allCostCenters = await db.select({ name: costCenters.name }).from(costCenters)
          .where(eq(costCenters.companyId, resolvedCompanyId))
          .orderBy(costCenters.name);
        const availableNames = allCostCenters.map(cc => cc.name).join(", ");
        return res.status(404).json({
          error: "Cost center not found",
          message: `Centro de custo "${costCenterName}" não encontrado para esta empresa.`,
          availableCostCenters: availableNames || "Nenhum cadastrado",
        });
      }

      const [newJob] = await db.insert(jobs).values({
        organizationId,
        title: validated.title,
        description: validated.description || null,
        requirements: validated.requirements || null,
        companyId: resolvedCompanyId,
        clientId: resolvedClientId,
        professionId: resolvedProfessionId,
        costCenterId: foundCostCenter.id,
        city: validated.city,
        state: validated.state.toUpperCase(),
        divisionId: validated.divisionId,
        department: validated.department || null,
        location: validated.location || `${validated.city} - ${validated.state.toUpperCase()}`,
        contractType: (validated.contractType as any) || 'clt',
        jobType: (validated.jobType as any) || 'produtiva',
        openingReason: validated.openingReason as any,
        replacementEmployeeName: validated.replacementEmployeeName || null,
        vacancyQuantity: validated.vacancyQuantity || 1,
        salaryMin: validated.salaryMin,
        bonus: validated.bonus || null,
        admissionDate: new Date(validated.admissionDate),
        ageRangeMin: validated.ageRangeMin || null,
        ageRangeMax: validated.ageRangeMax || null,
        specifications: validated.specifications || null,
        purchaseOrder: validated.purchaseOrder,
        jobCode: validated.purchaseOrder,
        externalSystemId: validated.externalSystemId || null,
        externalSystemName: validated.externalSystemName || null,
        status: 'aberto',
        openingDate: new Date(),
      }).returning();

      res.status(201).json({
        success: true,
        job: {
          id: newJob.id,
          jobCode: newJob.jobCode,
          title: newJob.title,
          status: newJob.status,
          companyId: newJob.companyId,
          clientId: newJob.clientId,
          professionId: newJob.professionId,
          costCenterId: newJob.costCenterId,
          costCenter: foundCostCenter.name,
          divisionId: newJob.divisionId,
          city: newJob.city,
          state: newJob.state,
          salaryMin: newJob.salaryMin,
          bonus: newJob.bonus,
          admissionDate: newJob.admissionDate,
          openingReason: newJob.openingReason,
          purchaseOrder: newJob.purchaseOrder,
          externalSystemId: newJob.externalSystemId,
          externalSystemName: newJob.externalSystemName,
          createdAt: newJob.createdAt,
        },
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation error", details: error.errors });
      }
      console.error("Error creating external job:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // External API: Get selected candidate data for an application
  app.get('/api/external/applications/:applicationId', apiKeyAuth(['read:applications']), async (req: any, res) => {
    try {
      const organizationId = req.apiKey.organizationId;
      const { applicationId } = req.params;

      const appData = await db.select({
        id: applications.id,
        jobId: applications.jobId,
        candidateId: applications.candidateId,
        status: applications.status,
        appliedAt: applications.appliedAt,
        notes: applications.notes,
      }).from(applications)
        .innerJoin(jobs, eq(applications.jobId, jobs.id))
        .where(and(
          eq(applications.id, applicationId),
          eq(jobs.organizationId, organizationId)
        ));

      if (appData.length === 0) {
        return res.status(404).json({ error: "Application not found" });
      }

      const app = appData[0];
      const [candidate] = await db.select({
        id: candidates.id,
        name: candidates.name,
        email: candidates.email,
        phone: candidates.phone,
        document: candidates.document,
      }).from(candidates).where(eq(candidates.id, app.candidateId));

      const [job] = await db.select({
        id: jobs.id,
        jobCode: jobs.jobCode,
        title: jobs.title,
        status: jobs.status,
        companyId: jobs.companyId,
        clientId: jobs.clientId,
        location: jobs.location,
      }).from(jobs).where(eq(jobs.id, app.jobId));

      res.json({
        application: app,
        candidate: candidate || null,
        job: job || null,
      });
    } catch (error) {
      console.error("Error fetching external application:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // External API: List all applications for a job (accepts jobId or purchaseOrder as identifier)
  app.get('/api/external/jobs/:jobId/applications', apiKeyAuth(['read:applications']), async (req: any, res) => {
    try {
      const organizationId = req.apiKey.organizationId;
      const { jobId: identifier } = req.params;

      const resolved = await resolveJobIdentifier(identifier, organizationId);
      if (!resolved.jobId) {
        return res.status(404).json({ error: "Job not found", message: resolved.isPO 
          ? `No job found with purchaseOrder '${identifier}'` 
          : "Job not found" });
      }
      const jobId = resolved.jobId;

      const appsList = await db.select({
        id: applications.id,
        candidateId: applications.candidateId,
        status: applications.status,
        appliedAt: applications.appliedAt,
      }).from(applications).where(eq(applications.jobId, jobId));

      const candidateIds = appsList.map(a => a.candidateId).filter(Boolean) as string[];
      let candidateMap = new Map<string, any>();
      if (candidateIds.length > 0) {
        const cands = await db.select({
          id: candidates.id,
          name: candidates.name,
          email: candidates.email,
          phone: candidates.phone,
        }).from(candidates).where(inArray(candidates.id, candidateIds));
        candidateMap = new Map(cands.map(c => [c.id, c]));
      }

      const result = appsList.map(a => ({
        ...a,
        candidate: candidateMap.get(a.candidateId || '') || null,
      }));

      res.json({ applications: result, total: result.length });
    } catch (error) {
      console.error("Error listing job applications:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // External API: Get single job details (accepts jobId or purchaseOrder as identifier)
  app.get('/api/external/jobs/:jobId', apiKeyAuth(['read:jobs']), async (req: any, res) => {
    try {
      const organizationId = req.apiKey.organizationId;
      const { jobId: identifier } = req.params;

      const resolved = await resolveJobIdentifier(identifier, organizationId);
      if (!resolved.jobId) {
        return res.status(404).json({ error: "Job not found", message: resolved.isPO 
          ? `No job found with purchaseOrder '${identifier}'` 
          : "Job does not exist or does not belong to your organization" });
      }
      const resolvedJobId = resolved.jobId;

      const jobData = await db.select({
        id: jobs.id,
        jobCode: jobs.jobCode,
        title: jobs.title,
        description: jobs.description,
        requirements: jobs.requirements,
        status: jobs.status,
        companyId: jobs.companyId,
        companyName: companies.name,
        clientId: jobs.clientId,
        clientName: clients.name,
        costCenterId: jobs.costCenterId,
        divisionId: jobs.divisionId,
        department: jobs.department,
        location: jobs.location,
        contractType: jobs.contractType,
        jobType: jobs.jobType,
        openingReason: jobs.openingReason,
        vacancyQuantity: jobs.vacancyQuantity,
        salaryMin: jobs.salaryMin,
        bonus: jobs.bonus,
        specifications: jobs.specifications,
        openingDate: jobs.openingDate,
        admissionDate: jobs.admissionDate,
        completedAt: jobs.completedAt,
        purchaseOrder: jobs.purchaseOrder,
        externalSystemId: jobs.externalSystemId,
        externalSystemName: jobs.externalSystemName,
        createdAt: jobs.createdAt,
        updatedAt: jobs.updatedAt,
      }).from(jobs)
        .leftJoin(companies, eq(jobs.companyId, companies.id))
        .leftJoin(clients, eq(jobs.clientId, clients.id))
        .where(and(
          eq(jobs.id, resolvedJobId),
          eq(jobs.organizationId, organizationId)
        ));

      if (jobData.length === 0) {
        return res.status(404).json({ error: "Job not found", message: "Job does not exist or does not belong to your organization" });
      }

      const appCount = await db.select({ count: count(applications.id) })
        .from(applications).where(eq(applications.jobId, resolvedJobId));

      res.json({
        ...jobData[0],
        applicationsCount: appCount[0]?.count || 0,
      });
    } catch (error) {
      console.error("Error fetching external job:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // External API: Update job status (accepts jobId or purchaseOrder as identifier)
  app.patch('/api/external/jobs/:jobId/status', apiKeyAuth(['write:jobs']), async (req: any, res) => {
    try {
      const organizationId = req.apiKey.organizationId;
      const { jobId: identifier } = req.params;
      const { status: newStatus, notes } = req.body;

      if (!newStatus) {
        return res.status(400).json({ error: "Validation error", message: "Field 'status' is required" });
      }

      const validStatuses = await storage.getJobStatuses(false, organizationId);
      const matchedStatus = validStatuses.find((s: any) => s.key === newStatus);
      if (!matchedStatus) {
        const validKeys = validStatuses.map((s: any) => s.key);
        return res.status(400).json({ 
          error: "Invalid status", 
          message: `Status '${newStatus}' is not valid. Available statuses: ${validKeys.join(', ')}` 
        });
      }

      const resolved = await resolveJobIdentifier(identifier, organizationId);
      if (!resolved.jobId) {
        return res.status(404).json({ error: "Job not found", message: resolved.isPO 
          ? `No job found with purchaseOrder '${identifier}'` 
          : "Job not found" });
      }

      const existingJob = await storage.getJob(resolved.jobId);

      const [updated] = await db.update(jobs)
        .set({ 
          status: newStatus, 
          updatedAt: new Date(),
          ...(matchedStatus.isFinal ? { completedAt: new Date() } : {}),
        })
        .where(eq(jobs.id, resolved.jobId))
        .returning();

      if (existingJob) {
        await storage.createJobStatusHistory({
          jobId: resolved.jobId,
          previousStatus: existingJob.status || undefined,
          newStatus,
          changedBy: 'api-external',
        });
      }

      res.json({
        success: true,
        job: {
          id: updated.id,
          jobCode: updated.jobCode,
          title: updated.title,
          status: updated.status,
          purchaseOrder: updated.purchaseOrder,
          updatedAt: updated.updatedAt,
        },
      });
    } catch (error) {
      console.error("Error updating external job status:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // External API: Update job data (accepts jobId or purchaseOrder as identifier)
  app.patch('/api/external/jobs/:jobId', apiKeyAuth(['write:jobs']), async (req: any, res) => {
    try {
      const organizationId = req.apiKey.organizationId;
      const { jobId: identifier } = req.params;

      const resolved = await resolveJobIdentifier(identifier, organizationId);
      if (!resolved.jobId) {
        return res.status(404).json({ error: "Job not found", message: resolved.isPO 
          ? `No job found with purchaseOrder '${identifier}'` 
          : "Job not found" });
      }
      const jobId = resolved.jobId;

      const allowedFields = [
        'title', 'description', 'requirements', 'department', 'location',
        'contractType', 'jobType', 'salaryMin', 'bonus', 'specifications',
        'vacancyQuantity', 'ageRangeMin', 'ageRangeMax',
        'purchaseOrder', 'externalSystemId', 'externalSystemName',
        'city', 'state', 'admissionDate'
      ];

      const updateData: Record<string, any> = { updatedAt: new Date() };
      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          updateData[field] = req.body[field];
        }
      }

      const [updated] = await db.update(jobs)
        .set(updateData)
        .where(eq(jobs.id, jobId))
        .returning();

      res.json({
        success: true,
        job: {
          id: updated.id,
          jobCode: updated.jobCode,
          title: updated.title,
          status: updated.status,
          purchaseOrder: updated.purchaseOrder,
          updatedAt: updated.updatedAt,
        },
      });
    } catch (error) {
      console.error("Error updating external job:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // External API: List companies for the organization (filtered by key's companyId if set)
  app.get('/api/external/companies', apiKeyAuth(['read:companies']), async (req: any, res) => {
    try {
      const organizationId = req.apiKey.organizationId;
      const keyCompanyId = req.apiKey.companyId;

      const conditions = [eq(companies.organizationId, organizationId)];
      if (keyCompanyId) {
        conditions.push(eq(companies.id, keyCompanyId));
      }

      const companiesList = await db.select({
        id: companies.id,
        name: companies.name,
        description: companies.description,
        website: companies.website,
        createdAt: companies.createdAt,
      }).from(companies)
        .where(and(...conditions))
        .orderBy(companies.name);

      res.json({ companies: companiesList, total: companiesList.length });
    } catch (error) {
      console.error("Error listing external companies:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // External API: List clients for the organization (filtered by key's clientId if set)
  app.get('/api/external/clients', apiKeyAuth(['read:clients']), async (req: any, res) => {
    try {
      const organizationId = req.apiKey.organizationId;
      const keyClientId = req.apiKey.clientId;

      const conditions = [eq(clients.organizationId, organizationId)];
      if (keyClientId) {
        conditions.push(eq(clients.id, keyClientId));
      }

      const clientsList = await db.select({
        id: clients.id,
        name: clients.name,
        contactName: clients.contactPerson,
        contactEmail: clients.email,
        contactPhone: clients.phone,
        createdAt: clients.createdAt,
      }).from(clients)
        .where(and(...conditions))
        .orderBy(clients.name);

      res.json({ clients: clientsList, total: clientsList.length });
    } catch (error) {
      console.error("Error listing external clients:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // External API: List professions/positions
  app.get('/api/external/professions', apiKeyAuth(['read:professions']), async (req: any, res) => {
    try {
      const organizationId = req.apiKey.organizationId;

      const professionsList = await db.select({
        id: professions.id,
        name: professions.name,
        category: professions.category,
        isActive: professions.isActive,
      }).from(professions)
        .where(eq(professions.organizationId, organizationId))
        .orderBy(professions.name);

      res.json({ professions: professionsList, total: professionsList.length });
    } catch (error) {
      console.error("Error listing external professions:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // External API: List cost centers
  app.get('/api/external/cost-centers', apiKeyAuth(['read:cost-centers']), async (req: any, res) => {
    try {
      const organizationId = req.apiKey.organizationId;

      const costCentersList = await db.select({
        id: costCenters.id,
        code: costCenters.code,
        name: costCenters.name,
        divisionId: costCenters.divisionId,
      }).from(costCenters)
        .where(eq(costCenters.organizationId, organizationId))
        .orderBy(costCenters.name);

      res.json({ costCenters: costCentersList, total: costCentersList.length });
    } catch (error) {
      console.error("Error listing external cost centers:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get('/api/external/job-statuses', apiKeyAuth(['read:jobs']), async (req: any, res) => {
    try {
      const organizationId = req.apiKey.organizationId;
      const statuses = await storage.getJobStatuses(false, organizationId);
      res.json({
        statuses: statuses.map((s: any) => ({
          key: s.key,
          label: s.label,
          color: s.color || null,
          isFinal: s.isFinal || false,
        })),
        total: statuses.length,
      });
    } catch (error) {
      console.error("Error listing job statuses:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // External API: Health check
  app.get('/api/external/health', async (_req: any, res) => {
    res.json({
      status: "ok",
      service: "GoVagas External API",
      version: "1.0.0",
      timestamp: new Date().toISOString(),
    });
  });

  // External API: Get API key info (validate and see permissions)
  app.get('/api/external/me', apiKeyAuth(), async (req: any, res) => {
    try {
      const key = req.apiKey;
      const [org] = await db.select({ id: organizations.id, name: organizations.name })
        .from(organizations).where(eq(organizations.id, key.organizationId));

      res.json({
        keyId: key.id,
        keyName: key.name,
        organization: org || null,
        permissions: key.permissions || [],
        isActive: key.isActive,
        expiresAt: key.expiresAt,
        lastUsedAt: key.lastUsedAt,
      });
    } catch (error) {
      console.error("Error fetching API key info:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Admin: Generate documentation for a specific API key
  app.get('/api/admin/api-keys/:id/docs', isAuthenticated, async (req: any, res) => {
    try {
      const user = (req.session as any).user;
      if (user?.role !== 'super_admin') {
        return res.status(403).json({ message: "Super admin access required" });
      }

      const keyId = req.params.id;
      const [keyData] = await db.select({
        id: apiKeys.id,
        name: apiKeys.name,
        organizationId: apiKeys.organizationId,
        permissions: apiKeys.permissions,
        isActive: apiKeys.isActive,
        createdAt: apiKeys.createdAt,
      }).from(apiKeys).where(eq(apiKeys.id, keyId));

      if (!keyData) {
        return res.status(404).json({ message: "API key not found" });
      }

      const [org] = await db.select({ id: organizations.id, name: organizations.name })
        .from(organizations).where(eq(organizations.id, keyData.organizationId));

      const baseUrl = getBaseUrl(req);

      res.json({
        key: {
          id: keyData.id,
          name: keyData.name,
          permissions: keyData.permissions || [],
          isActive: keyData.isActive,
          createdAt: keyData.createdAt,
        },
        organization: org || null,
        baseUrl,
      });
    } catch (error) {
      console.error("Error generating API docs:", error);
      res.status(500).json({ message: "Error generating documentation" });
    }
  });

  // API Documentation endpoint
  app.get('/api/admin/api-docs', isAuthenticated, async (req: any, res) => {
    try {
      const user = (req.session as any).user;
      if (user?.role !== 'super_admin') {
        return res.status(403).json({ message: "Super admin access required" });
      }

      const baseUrl = getBaseUrl(req);

      res.json({ baseUrl });
    } catch (error) {
      res.status(500).json({ message: "Error generating docs" });
    }
  });

  app.get('/api/reports/recruitment-audit', isAuthenticated, async (req: any, res) => {
    try {
      let organizationId = req.organizationId;
      if (!organizationId) {
        const orgs = await db.select({ id: organizations.id }).from(organizations).limit(1);
        if (orgs.length === 0) return res.status(400).json({ message: "No organizations found" });
        organizationId = orgs[0].id;
      }

      const orgResult = await db.select().from(organizations).where(eq(organizations.id, organizationId));
      const orgName = orgResult[0]?.name || 'Organização';

      const metrics = await storage.getDashboardMetrics(organizationId);
      const productivity = await storage.getJobsProductivity(organizationId);
      const jobsByStatus = await storage.getJobsByStatus(organizationId);
      const jobsByCompany = await storage.getJobsByCompany(organizationId);

      const productiveValueSetting = await storage.getSystemSetting('productive_job_value');
      const productiveJobValue = parseFloat(productiveValueSetting?.value || '5000');

      const activeStatuses = ['em_recrutamento', 'aprovada', 'aberto', 'documento', 'em_dp', 'em_admissao', 'nova_vaga'];
      
      const activeJobsRaw = await db.select({
        id: jobs.id,
        title: jobs.title,
        status: jobs.status,
        jobType: jobs.jobType,
        contractType: jobs.contractType,
        department: jobs.department,
        openingReason: jobs.openingReason,
        vacancyQuantity: jobs.vacancyQuantity,
        createdAt: jobs.createdAt,
        openingDate: jobs.openingDate,
        companyId: jobs.companyId,
        costCenterId: jobs.costCenterId,
        recruiterId: jobs.recruiterId,
        location: jobs.location,
        salaryMin: jobs.salaryMin,
        clientId: jobs.clientId,
      }).from(jobs)
        .where(and(
          eq(jobs.organizationId, organizationId),
          notInArray(jobs.status, ['cliente', 'fechada', 'cancelado', 'reprovada', 'cancelada', 'concluida'])
        ));

      const companiesData = await db.select({ id: companies.id, name: companies.name }).from(companies).where(eq(companies.organizationId, organizationId));
      const companyMap = new Map(companiesData.map(c => [c.id, c.name]));

      const clientsData = await db.select({ id: clients.id, name: clients.name }).from(clients).where(eq(clients.organizationId, organizationId));
      const clientMap = new Map(clientsData.map(c => [c.id, c.name]));

      const costCentersData = await db.select({ id: costCenters.id, name: costCenters.name }).from(costCenters).where(eq(costCenters.organizationId, organizationId));
      const ccMap = new Map(costCentersData.map(c => [c.id, c.name]));

      const usersData = await db.select({ id: users.id, firstName: users.firstName, lastName: users.lastName }).from(users).where(eq(users.organizationId, organizationId));
      const userMap = new Map(usersData.map(u => [u.id, `${u.firstName || ''} ${u.lastName || ''}`.trim()]));

      const now = new Date();
      const totalActive = activeJobsRaw.length;
      const productiveCount = activeJobsRaw.filter(j => j.jobType === 'produtiva').length;
      const unproductiveCount = activeJobsRaw.filter(j => j.jobType === 'improdutiva').length;
      const lostRevenue = productiveCount * productiveJobValue;

      const jobsWithDays = activeJobsRaw.map(j => {
        const refDate = j.openingDate || j.createdAt;
        const days = refDate ? Math.floor((now.getTime() - new Date(refDate).getTime()) / 86400000) : 0;
        return { ...j, daysOpen: days, companyName: companyMap.get(j.companyId) || 'N/A', clientName: clientMap.get(j.clientId) || '' };
      });

      const avgDays = totalActive > 0 ? Math.round(jobsWithDays.reduce((sum, j) => sum + j.daysOpen, 0) / totalActive) : 0;
      const outsideSLA = jobsWithDays.filter(j => j.daysOpen > 30).length;
      const slaPercent = totalActive > 0 ? Math.round((outsideSLA / totalActive) * 100) : 0;

      const byStatus: Record<string, { count: number; avgDays: number }> = {};
      for (const j of jobsWithDays) {
        if (!byStatus[j.status]) byStatus[j.status] = { count: 0, avgDays: 0 };
        byStatus[j.status].count++;
      }
      for (const status of Object.keys(byStatus)) {
        const statusJobs = jobsWithDays.filter(j => j.status === status);
        byStatus[status].avgDays = Math.round(statusJobs.reduce((s, j) => s + j.daysOpen, 0) / statusJobs.length);
      }

      const byCompany: Record<string, { total: number; productive: number; unproductive: number; avgDays: number }> = {};
      for (const j of jobsWithDays) {
        const name = j.companyName;
        if (!byCompany[name]) byCompany[name] = { total: 0, productive: 0, unproductive: 0, avgDays: 0 };
        byCompany[name].total++;
        if (j.jobType === 'produtiva') byCompany[name].productive++;
        else byCompany[name].unproductive++;
      }
      for (const name of Object.keys(byCompany)) {
        const compJobs = jobsWithDays.filter(j => j.companyName === name);
        byCompany[name].avgDays = Math.round(compJobs.reduce((s, j) => s + j.daysOpen, 0) / compJobs.length);
      }

      const byDepartment: Record<string, { total: number; productive: number; unproductive: number }> = {};
      for (const j of jobsWithDays) {
        const dept = j.department || 'SEM DEPARTAMENTO';
        if (!byDepartment[dept]) byDepartment[dept] = { total: 0, productive: 0, unproductive: 0 };
        byDepartment[dept].total++;
        if (j.jobType === 'produtiva') byDepartment[dept].productive++;
        else byDepartment[dept].unproductive++;
      }

      const byContractType: Record<string, { total: number; productive: number }> = {};
      for (const j of jobsWithDays) {
        const ct = j.contractType || 'indefinido';
        if (!byContractType[ct]) byContractType[ct] = { total: 0, productive: 0 };
        byContractType[ct].total++;
        if (j.jobType === 'produtiva') byContractType[ct].productive++;
      }

      const byOpeningReason: Record<string, number> = {};
      for (const j of jobsWithDays) {
        const reason = j.openingReason || 'indefinido';
        byOpeningReason[reason] = (byOpeningReason[reason] || 0) + 1;
      }

      const byRecruiter: Record<string, number> = {};
      for (const j of jobsWithDays) {
        const name = j.recruiterId ? (userMap.get(j.recruiterId) || 'Não atribuído') : 'Não atribuído';
        byRecruiter[name] = (byRecruiter[name] || 0) + 1;
      }

      const byLocationSimple: Record<string, number> = {};
      for (const j of jobsWithDays) {
        const loc = j.location || 'Não informado';
        byLocationSimple[loc] = (byLocationSimple[loc] || 0) + 1;
      }

      const byLocationDetailed: Record<string, {
        count: number; avgDays: number; productive: number; unproductive: number;
        companies: Record<string, number>; departments: Record<string, number>;
        clients: Record<string, number>;
        contractTypes: Record<string, number>; statuses: Record<string, number>;
        salaryRange: { min: number | null; max: number | null; avg: number | null };
        agingOver30: number; jobTitles: string[];
        openingReasons: Record<string, number>;
      }> = {};
      for (const j of jobsWithDays) {
        const loc = j.location || 'Não informado';
        if (!byLocationDetailed[loc]) {
          byLocationDetailed[loc] = {
            count: 0, avgDays: 0, productive: 0, unproductive: 0,
            companies: {}, departments: {}, clients: {}, contractTypes: {}, statuses: {},
            salaryRange: { min: null, max: null, avg: null },
            agingOver30: 0, jobTitles: [], openingReasons: {}
          };
        }
        const d = byLocationDetailed[loc];
        d.count++;
        if (j.jobType === 'produtiva') d.productive++; else d.unproductive++;
        if (j.daysOpen > 30) d.agingOver30++;
        const cname = j.companyName;
        d.companies[cname] = (d.companies[cname] || 0) + 1;
        const clname = j.clientName || '';
        if (clname) d.clients[clname] = (d.clients[clname] || 0) + 1;
        const dept = j.department || 'N/A';
        d.departments[dept] = (d.departments[dept] || 0) + 1;
        const ct = j.contractType || 'indefinido';
        d.contractTypes[ct] = (d.contractTypes[ct] || 0) + 1;
        d.statuses[j.status] = (d.statuses[j.status] || 0) + 1;
        const reason = j.openingReason || 'indefinido';
        d.openingReasons[reason] = (d.openingReasons[reason] || 0) + 1;
        if (j.title && !d.jobTitles.includes(j.title) && d.jobTitles.length < 10) {
          d.jobTitles.push(j.title);
        }
        const sal = j.salaryMin ? parseFloat(j.salaryMin as string) : null;
        if (sal && sal > 0) {
          if (d.salaryRange.min === null || sal < d.salaryRange.min) d.salaryRange.min = sal;
          if (d.salaryRange.max === null || sal > d.salaryRange.max) d.salaryRange.max = sal;
        }
      }
      for (const loc of Object.keys(byLocationDetailed)) {
        const locJobs = jobsWithDays.filter(j => (j.location || 'Não informado') === loc);
        byLocationDetailed[loc].avgDays = locJobs.length > 0
          ? Math.round(locJobs.reduce((s, j) => s + j.daysOpen, 0) / locJobs.length) : 0;
        const salaries = locJobs.map(j => j.salaryMin ? parseFloat(j.salaryMin as string) : 0).filter(s => s > 0);
        if (salaries.length > 0) {
          byLocationDetailed[loc].salaryRange.avg = Math.round(salaries.reduce((a, b) => a + b, 0) / salaries.length);
        }
      }

      const byCostCenter: Record<string, number> = {};
      for (const j of jobsWithDays) {
        const ccName = j.costCenterId ? (ccMap.get(j.costCenterId) || 'N/A') : 'Não informado';
        byCostCenter[ccName] = (byCostCenter[ccName] || 0) + 1;
      }

      const agingBuckets = { '0-7': 0, '8-15': 0, '16-30': 0, '31-60': 0, '60+': 0 };
      for (const j of jobsWithDays) {
        if (j.daysOpen <= 7) agingBuckets['0-7']++;
        else if (j.daysOpen <= 15) agingBuckets['8-15']++;
        else if (j.daysOpen <= 30) agingBuckets['16-30']++;
        else if (j.daysOpen <= 60) agingBuckets['31-60']++;
        else agingBuckets['60+']++;
      }

      const financialBreakdown = Object.entries(byContractType)
        .map(([type, data]) => ({
          contractType: type,
          productiveCount: data.productive,
          billingPerEmployee: productiveJobValue,
          lostRevenue: data.productive * productiveJobValue
        }))
        .sort((a, b) => b.lostRevenue - a.lostRevenue);

      const byCompanyProductive = Object.entries(byCompany)
        .map(([name, data]) => {
          const compJobs = jobsWithDays.filter(j => j.companyName === name && j.jobType === 'produtiva');
          const prodAvgDays = compJobs.length > 0 ? Math.round(compJobs.reduce((s, j) => s + j.daysOpen, 0) / compJobs.length) : 0;
          return { name, productive: data.productive, avgDays: prodAvgDays };
        })
        .sort((a, b) => b.productive - a.productive);

      const byCompanyStatus: Record<string, Record<string, number>> = {};
      for (const j of jobsWithDays) {
        const name = j.companyName;
        if (!byCompanyStatus[name]) byCompanyStatus[name] = {};
        byCompanyStatus[name][j.status] = (byCompanyStatus[name][j.status] || 0) + 1;
      }

      res.json({
        generatedAt: now.toISOString(),
        organizationName: orgName,
        totalJobsInSystem: metrics.totalJobs,
        closedJobs: metrics.closedJobs,
        summary: {
          totalActive,
          productiveCount,
          unproductiveCount,
          lostRevenue,
          productiveJobValue,
          avgDays,
          outsideSLA,
          slaPercent,
          withinSLA: totalActive - outsideSLA,
          withinSLAPercent: 100 - slaPercent,
        },
        byStatus: Object.entries(byStatus)
          .map(([status, data]) => ({ status, ...data }))
          .sort((a, b) => b.count - a.count),
        byCompany: Object.entries(byCompany)
          .map(([name, data]) => ({ name, ...data }))
          .sort((a, b) => b.total - a.total),
        byCompanyStatus: Object.entries(byCompanyStatus)
          .map(([name, statuses]) => ({ name, statuses, total: Object.values(statuses).reduce((a, b) => a + b, 0), avgDays: byCompany[name]?.avgDays || 0 }))
          .sort((a, b) => b.total - a.total),
        byCompanyProductive,
        byDepartment: Object.entries(byDepartment)
          .map(([name, data]) => ({ name, ...data }))
          .sort((a, b) => b.total - a.total),
        byContractType: Object.entries(byContractType)
          .map(([type, data]) => ({ type, ...data }))
          .sort((a, b) => b.total - a.total),
        byOpeningReason: Object.entries(byOpeningReason)
          .map(([reason, count]) => ({ reason, count }))
          .sort((a, b) => b.count - a.count),
        byRecruiter: Object.entries(byRecruiter)
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count),
        byLocation: Object.entries(byLocationSimple)
          .map(([location, count]) => ({ location, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 15),
        byLocationDetailed: Object.entries(byLocationDetailed)
          .map(([location, data]) => ({ location, ...data }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 20),
        byCostCenter: Object.entries(byCostCenter)
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 15),
        agingBuckets,
        financialBreakdown,
        aiAnalysis: null,
      });
    } catch (error) {
      console.error("Error generating recruitment audit report:", error);
      res.status(500).json({ message: "Failed to generate report" });
    }
  });

  app.post('/api/reports/recruitment-audit/ai-analysis', isAuthenticated, async (req: any, res) => {
    try {
      const reportData = req.body;
      if (!reportData || !reportData.summary) {
        return res.status(400).json({ message: "Report data is required" });
      }

      console.log('[AI Report Route] Starting AI analysis generation...');
      const analysis = await generateAIAnalysis(reportData);
      if (!analysis) {
        const apiKeySetting = await storage.getSystemSetting('openai_api_key');
        if (!apiKeySetting?.value) {
          console.log('[AI Report Route] No API key configured');
          return res.status(400).json({ 
            message: "IA nao configurada. Configure a chave da OpenAI em Configuracoes > SecretsKeys.",
            notConfigured: true 
          });
        }
        console.log('[AI Report Route] API key exists but analysis failed');
        return res.status(500).json({ 
          message: "Erro ao gerar analise de IA. A chave da OpenAI pode estar invalida ou a API retornou erro. Verifique a chave em Configuracoes > SecretsKeys.",
        });
      }

      console.log('[AI Report Route] AI analysis generated successfully');
      res.json({ success: true, analysis });
    } catch (error: any) {
      console.error("Error generating AI analysis:", error?.message || error);
      res.status(500).json({ message: `Erro ao gerar analise: ${error?.message || 'Erro desconhecido'}` });
    }
  });

  // === AI Reports CRUD ===
  app.get('/api/ai-reports', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = getOrganizationId(req);
      if (!organizationId) return res.status(400).json({ message: "Organization required" });
      const reports = await storage.getAiReports(organizationId);
      res.json(reports);
    } catch (error) {
      console.error("Error fetching AI reports:", error);
      res.status(500).json({ message: "Failed to fetch reports" });
    }
  });

  app.get('/api/ai-reports/:id', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = getOrganizationId(req);
      const report = await storage.getAiReport(req.params.id);
      if (!report || report.organizationId !== organizationId) return res.status(404).json({ message: "Report not found" });
      res.json(report);
    } catch (error) {
      console.error("Error fetching AI report:", error);
      res.status(500).json({ message: "Failed to fetch report" });
    }
  });

  app.post('/api/ai-reports', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = getOrganizationId(req);
      const userId = req.user?.id || (req.session as any)?.user?.id;
      if (!organizationId || !userId) return res.status(400).json({ message: "Authentication required" });

      const { title, prompt, reportType, clientFilter, companyFilter } = req.body;
      const report = await storage.createAiReport({
        organizationId,
        createdBy: userId,
        title: title || `Relatorio ${new Date().toLocaleDateString('pt-BR')}`,
        reportType: reportType || 'recruitment_audit',
        prompt: prompt || null,
        clientFilter: clientFilter || null,
        companyFilter: companyFilter || null,
        reportData: null,
        aiAnalysis: null,
        chatHistory: [],
        status: 'generating',
      });
      res.json(report);
    } catch (error) {
      console.error("Error creating AI report:", error);
      res.status(500).json({ message: "Failed to create report" });
    }
  });

  app.post('/api/ai-reports/:id/generate', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = getOrganizationId(req);
      const report = await storage.getAiReport(req.params.id);
      if (!report || report.organizationId !== organizationId) return res.status(404).json({ message: "Report not found" });

      let reportData = req.body.reportData;
      if (!reportData || !reportData.summary) {
        return res.status(400).json({ message: "Report data is required" });
      }

      const customPrompt = report.prompt || req.body.prompt || null;

      if (customPrompt) {
        const allClients = await db.select({ id: clients.id, name: clients.name })
          .from(clients).where(eq(clients.organizationId, organizationId));
        const promptUpper = customPrompt.toUpperCase();
        const matchedClientIds: string[] = [];
        for (const c of allClients) {
          const baseClientName = c.name.split(' - ')[0].split(' ').filter((w: string) => w.length > 2).join(' ');
          if (baseClientName && promptUpper.includes(baseClientName.toUpperCase())) {
            matchedClientIds.push(c.id);
          }
        }
        if (matchedClientIds.length > 0) {
          const matchedNames = allClients.filter(c => matchedClientIds.includes(c.id)).map(c => c.name);
          console.log(`[AI Reports] Prompt mentions clients: ${matchedNames.join(', ')} (${matchedClientIds.length} matched)`);

          const clientIdSet = new Set(matchedClientIds);
          const allClientNames = new Map(allClients.map(c => [c.id, c.name]));
          const activeStatuses = ['em_recrutamento', 'aprovada', 'aberto', 'documento', 'em_dp', 'em_admissao', 'nova_vaga'];
          const filteredJobs = await db.select({
            id: jobs.id, title: jobs.title, status: jobs.status, jobType: jobs.jobType,
            contractType: jobs.contractType, department: jobs.department, openingReason: jobs.openingReason,
            vacancyQuantity: jobs.vacancyQuantity, createdAt: jobs.createdAt, openingDate: jobs.openingDate,
            companyId: jobs.companyId, costCenterId: jobs.costCenterId, recruiterId: jobs.recruiterId,
            location: jobs.location, salaryMin: jobs.salaryMin, clientId: jobs.clientId,
          }).from(jobs).where(and(
            eq(jobs.organizationId, organizationId),
            notInArray(jobs.status, ['cliente', 'fechada', 'cancelado', 'reprovada', 'cancelada', 'concluida']),
            inArray(jobs.clientId, matchedClientIds)
          ));

          if (filteredJobs.length > 0) {
            console.log(`[AI Reports] Filtered to ${filteredJobs.length} jobs for matched clients`);

            const companiesData = await db.select({ id: companies.id, name: companies.name }).from(companies).where(eq(companies.organizationId, organizationId));
            const companyMap = new Map(companiesData.map(c => [c.id, c.name]));
            const usersData = await db.select({ id: users.id, firstName: users.firstName, lastName: users.lastName }).from(users).where(eq(users.organizationId, organizationId));
            const userMap = new Map(usersData.map(u => [u.id, `${u.firstName || ''} ${u.lastName || ''}`.trim()]));
            const costCentersData = await db.select({ id: costCenters.id, name: costCenters.name }).from(costCenters).where(eq(costCenters.organizationId, organizationId));
            const ccMap = new Map(costCentersData.map(c => [c.id, c.name]));

            const productiveValueSetting = await storage.getSystemSetting('productive_job_value');
            const productiveJobValue = parseFloat(productiveValueSetting?.value || '5000');
            const now = new Date();

            const jobsWithDays = filteredJobs.map(j => {
              const refDate = j.openingDate || j.createdAt;
              const days = refDate ? Math.floor((now.getTime() - new Date(refDate as any).getTime()) / 86400000) : 0;
              return { ...j, daysOpen: days, companyName: companyMap.get(j.companyId) || 'N/A', clientName: allClientNames.get(j.clientId) || '' };
            });

            const totalActive = jobsWithDays.length;
            const productiveCount = jobsWithDays.filter(j => j.jobType === 'produtiva').length;
            const unproductiveCount = jobsWithDays.filter(j => j.jobType === 'improdutiva').length;
            const lostRevenue = productiveCount * productiveJobValue;
            const avgDays = totalActive > 0 ? Math.round(jobsWithDays.reduce((s, j) => s + j.daysOpen, 0) / totalActive) : 0;
            const outsideSLA = jobsWithDays.filter(j => j.daysOpen > 30).length;
            const slaPercent = totalActive > 0 ? Math.round((outsideSLA / totalActive) * 100) : 0;
            const withinSLA = totalActive - outsideSLA;
            const withinSLAPercent = totalActive > 0 ? Math.round((withinSLA / totalActive) * 100) : 0;

            const byStatus: any[] = [];
            const statusMap: Record<string, { count: number; totalDays: number }> = {};
            for (const j of jobsWithDays) { if (!statusMap[j.status]) statusMap[j.status] = { count: 0, totalDays: 0 }; statusMap[j.status].count++; statusMap[j.status].totalDays += j.daysOpen; }
            for (const [status, d] of Object.entries(statusMap)) byStatus.push({ status, count: d.count, avgDays: Math.round(d.totalDays / d.count) });

            const byCompany: any[] = [];
            const compGrp: Record<string, { total: number; productive: number; unproductive: number; totalDays: number }> = {};
            for (const j of jobsWithDays) { const n = j.companyName; if (!compGrp[n]) compGrp[n] = { total: 0, productive: 0, unproductive: 0, totalDays: 0 }; compGrp[n].total++; compGrp[n].totalDays += j.daysOpen; if (j.jobType === 'produtiva') compGrp[n].productive++; else compGrp[n].unproductive++; }
            for (const [name, d] of Object.entries(compGrp)) byCompany.push({ name, total: d.total, productive: d.productive, unproductive: d.unproductive, avgDays: Math.round(d.totalDays / d.total) });

            const byDepartment: any[] = [];
            const deptGrp: Record<string, { total: number; productive: number; unproductive: number }> = {};
            for (const j of jobsWithDays) { const dept = j.department || 'SEM DEPARTAMENTO'; if (!deptGrp[dept]) deptGrp[dept] = { total: 0, productive: 0, unproductive: 0 }; deptGrp[dept].total++; if (j.jobType === 'produtiva') deptGrp[dept].productive++; else deptGrp[dept].unproductive++; }
            for (const [name, d] of Object.entries(deptGrp)) byDepartment.push({ name, ...d });

            const byRecruiter: any[] = [];
            const recGrp: Record<string, number> = {};
            for (const j of jobsWithDays) { const n = j.recruiterId ? (userMap.get(j.recruiterId) || 'Nao atribuido') : 'Nao atribuido'; recGrp[n] = (recGrp[n] || 0) + 1; }
            for (const [name, count] of Object.entries(recGrp)) byRecruiter.push({ name, count });

            const byLocation: any[] = [];
            const locGrp: Record<string, number> = {};
            for (const j of jobsWithDays) { const l = j.location || 'Nao informado'; locGrp[l] = (locGrp[l] || 0) + 1; }
            for (const [location, count] of Object.entries(locGrp)) byLocation.push({ location, count });

            const byLocationDetailed: any[] = [];
            const locDet: Record<string, any> = {};
            for (const j of jobsWithDays) {
              const loc = j.location || 'Nao informado';
              if (!locDet[loc]) locDet[loc] = { count: 0, totalDays: 0, productive: 0, unproductive: 0, companies: {}, clients: {}, departments: {}, contractTypes: {}, statuses: {}, salaries: [], agingOver30: 0, jobTitles: [], openingReasons: {} };
              const d = locDet[loc]; d.count++; d.totalDays += j.daysOpen;
              if (j.jobType === 'produtiva') d.productive++; else d.unproductive++;
              d.companies[j.companyName] = (d.companies[j.companyName] || 0) + 1;
              if (j.clientName) d.clients[j.clientName] = (d.clients[j.clientName] || 0) + 1;
              d.departments[j.department || 'SEM DEPARTAMENTO'] = (d.departments[j.department || 'SEM DEPARTAMENTO'] || 0) + 1;
              d.contractTypes[j.contractType || 'indefinido'] = (d.contractTypes[j.contractType || 'indefinido'] || 0) + 1;
              d.statuses[j.status] = (d.statuses[j.status] || 0) + 1;
              if (j.salaryMin) d.salaries.push(Number(j.salaryMin));
              if (j.daysOpen > 30) d.agingOver30++;
              if (j.title && !d.jobTitles.includes(j.title)) d.jobTitles.push(j.title);
              d.openingReasons[j.openingReason || 'indefinido'] = (d.openingReasons[j.openingReason || 'indefinido'] || 0) + 1;
            }
            for (const [loc, d] of Object.entries(locDet)) {
              const sals = (d as any).salaries || [];
              byLocationDetailed.push({
                location: loc, count: d.count, avgDays: Math.round(d.totalDays / d.count),
                productive: d.productive, unproductive: d.unproductive, companies: d.companies, clients: d.clients,
                departments: d.departments, contractTypes: d.contractTypes, statuses: d.statuses,
                salaryRange: { min: sals.length ? Math.min(...sals) : null, max: sals.length ? Math.max(...sals) : null, avg: sals.length ? Math.round(sals.reduce((a: number, b: number) => a + b, 0) / sals.length) : null },
                agingOver30: d.agingOver30, jobTitles: d.jobTitles.slice(0, 20), openingReasons: d.openingReasons
              });
            }

            const agingBuckets: Record<string, number> = { '0-7': 0, '8-15': 0, '16-30': 0, '31-60': 0, '61-90': 0, '90+': 0 };
            for (const j of jobsWithDays) { if (j.daysOpen <= 7) agingBuckets['0-7']++; else if (j.daysOpen <= 15) agingBuckets['8-15']++; else if (j.daysOpen <= 30) agingBuckets['16-30']++; else if (j.daysOpen <= 60) agingBuckets['31-60']++; else if (j.daysOpen <= 90) agingBuckets['61-90']++; else agingBuckets['90+']++; }

            const byCostCenter: any[] = [];
            const ccGrp: Record<string, number> = {};
            for (const j of jobsWithDays) { const n = j.costCenterId ? (ccMap.get(j.costCenterId) || 'Sem CC') : 'Sem CC'; ccGrp[n] = (ccGrp[n] || 0) + 1; }
            for (const [name, count] of Object.entries(ccGrp)) byCostCenter.push({ name, count });

            const byContractType: any[] = [];
            const ctGrp: Record<string, { total: number; productive: number }> = {};
            for (const j of jobsWithDays) { const ct = j.contractType || 'indefinido'; if (!ctGrp[ct]) ctGrp[ct] = { total: 0, productive: 0 }; ctGrp[ct].total++; if (j.jobType === 'produtiva') ctGrp[ct].productive++; }
            for (const [type, d] of Object.entries(ctGrp)) byContractType.push({ type, ...d });

            const byOpeningReason: any[] = [];
            const orGrp: Record<string, number> = {};
            for (const j of jobsWithDays) { const r = j.openingReason || 'indefinido'; orGrp[r] = (orGrp[r] || 0) + 1; }
            for (const [reason, count] of Object.entries(orGrp)) byOpeningReason.push({ reason, count });

            const financialBreakdown: any[] = [];
            const finGrp: Record<string, { productiveCount: number; billingPerEmployee: number; lostRevenue: number }> = {};
            for (const j of jobsWithDays) { if (j.jobType === 'produtiva') { const ct = j.contractType || 'indefinido'; if (!finGrp[ct]) finGrp[ct] = { productiveCount: 0, billingPerEmployee: productiveJobValue, lostRevenue: 0 }; finGrp[ct].productiveCount++; finGrp[ct].lostRevenue += productiveJobValue; } }
            for (const [contractType, d] of Object.entries(finGrp)) financialBreakdown.push({ contractType, ...d });

            const byCompanyStatus: any[] = [];
            const csGrp: Record<string, { statuses: Record<string, number>; total: number; totalDays: number }> = {};
            for (const j of jobsWithDays) { const n = j.companyName; if (!csGrp[n]) csGrp[n] = { statuses: {}, total: 0, totalDays: 0 }; csGrp[n].total++; csGrp[n].totalDays += j.daysOpen; csGrp[n].statuses[j.status] = (csGrp[n].statuses[j.status] || 0) + 1; }
            for (const [name, d] of Object.entries(csGrp)) byCompanyStatus.push({ name, statuses: d.statuses, total: d.total, avgDays: Math.round(d.totalDays / d.total) });

            const byCompanyProductive: any[] = [];
            for (const [name, d] of Object.entries(compGrp)) { if (d.productive > 0) byCompanyProductive.push({ name, productive: d.productive, avgDays: Math.round(d.totalDays / d.total) }); }

            reportData = {
              organizationName: reportData.organizationName,
              totalJobsInSystem: reportData.totalJobsInSystem,
              closedJobs: reportData.closedJobs,
              summary: { totalActive, productiveCount, unproductiveCount, lostRevenue, productiveJobValue, avgDays, outsideSLA, slaPercent, withinSLA, withinSLAPercent },
              byStatus, byCompany, byCompanyStatus, byCompanyProductive, byDepartment, byRecruiter,
              byLocation, byLocationDetailed, byCostCenter, agingBuckets, financialBreakdown,
              byOpeningReason, byContractType,
              clientFilter: matchedNames.join(', '),
            };
            console.log(`[AI Reports] Rebuilt reportData with ${totalActive} filtered jobs for clients: ${matchedNames.join(', ')}`);
          } else {
            console.log(`[AI Reports] Client filter matched but no jobs found for matched clients`);
          }
        }
      }

      console.log('[AI Reports] Generating analysis for report:', report.id);
      const analysis = await generateAIAnalysis(reportData, customPrompt);

      if (!analysis) {
        const activeProvSetting = await storage.getSystemSetting('ai_active_provider');
        const activeProv = activeProvSetting?.value || 'openai';
        const activeKeyName = activeProv === 'openai' ? 'openai_api_key' : `${activeProv}_api_key`;
        const apiKeySetting = await storage.getSystemSetting(activeKeyName);
        if (!apiKeySetting?.value) {
          return res.status(400).json({ message: "IA nao configurada. Configure a chave de API em Configuracoes > SecretsKeys.", notConfigured: true });
        }
        await storage.updateAiReport(report.id, { status: 'error' });
        return res.status(500).json({ message: "Erro ao gerar analise de IA." });
      }

      const chatEntry = {
        role: 'system',
        content: customPrompt ? `Relatorio gerado com prompt personalizado: "${customPrompt}"` : 'Relatorio gerado com analise padrao',
        timestamp: new Date().toISOString(),
      };

      const updated = await storage.updateAiReport(report.id, {
        reportData,
        aiAnalysis: analysis as any,
        chatHistory: [chatEntry] as any,
        status: 'completed',
      });

      res.json({ success: true, report: updated });
    } catch (error: any) {
      console.error("Error generating AI report:", error?.message || error);
      try { await storage.updateAiReport(req.params.id, { status: 'error' }); } catch (_) {}
      res.status(500).json({ message: `Erro ao gerar: ${error?.message || 'Erro desconhecido'}` });
    }
  });

  app.post('/api/ai-reports/:id/chat', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = getOrganizationId(req);
      const report = await storage.getAiReport(req.params.id);
      if (!report || report.organizationId !== organizationId) return res.status(404).json({ message: "Report not found" });
      if (!report.aiAnalysis) return res.status(400).json({ message: "Report has no AI analysis yet" });

      const { message } = req.body;
      if (!message) return res.status(400).json({ message: "Message is required" });

      const activeProviderSetting = await storage.getSystemSetting('ai_active_provider');
      const provider = activeProviderSetting?.value || 'openai';
      const keyName = provider === 'openai' ? 'openai_api_key' : `${provider}_api_key`;
      const modelName = provider === 'openai' ? 'openai_model' : `${provider}_model`;

      const apiKeySetting = await storage.getSystemSetting(keyName);
      const modelSetting = await storage.getSystemSetting(modelName);
      if (!apiKeySetting?.value) {
        return res.status(400).json({ message: `${provider} API key not configured` });
      }

      let apiKey = apiKeySetting.value;
      try {
        const { decrypt, isEncrypted } = await import("./services/secretVault");
        if (isEncrypted(apiKey)) {
          apiKey = decrypt(apiKey);
        }
      } catch (e) { /* use raw */ }

      const providerConfigs: Record<string, { baseURL?: string; defaultModel: string; headers?: Record<string, string> }> = {
        openai: { defaultModel: 'gpt-4o' },
        google: { baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/', defaultModel: 'gemini-2.0-flash' },
        anthropic: { baseURL: 'https://api.anthropic.com/v1/', defaultModel: 'claude-sonnet-4-20250514', headers: { 'anthropic-version': '2023-06-01' } },
        groq: { baseURL: 'https://api.groq.com/openai/v1', defaultModel: 'llama-3.3-70b-versatile' },
      };

      const config = providerConfigs[provider] || providerConfigs.openai;
      const clientConfig: any = { apiKey };
      if (config.baseURL) clientConfig.baseURL = config.baseURL;
      if (config.headers) clientConfig.defaultHeaders = config.headers;

      const model = modelSetting?.value || config.defaultModel;
      const OpenAI = (await import('openai')).default;
      const openai = new OpenAI(clientConfig);

      const currentAnalysis = report.aiAnalysis as any;
      const analysisText = JSON.stringify(currentAnalysis, null, 2);

      const chatMessages: any[] = [
        {
          role: 'system',
          content: `Voce e um consultor senior de RH especializado em recrutamento operacional no Brasil. 
O usuario esta refinando um relatorio de auditoria de recrutamento que ja foi gerado.
Aqui esta a analise atual do relatorio:

${analysisText.substring(0, 8000)}

O usuario quer modificar ou melhorar partes deste relatorio. Responda em portugues do Brasil SEM acentos.
Se o usuario pedir mudancas especificas em secoes do relatorio, retorne um JSON com a estrutura da secao modificada dentro de um bloco \`\`\`json ... \`\`\`.
Se for apenas uma pergunta, responda normalmente.`
        },
        { role: 'user', content: message }
      ];

      const completion = await openai.chat.completions.create({
        model,
        messages: chatMessages,
        temperature: 0.4,
        max_tokens: 4000,
      });

      const aiResponse = completion.choices[0]?.message?.content || 'Sem resposta da IA.';

      let updatedAnalysis = currentAnalysis;
      const jsonMatch = aiResponse.match(/```json\s*([\s\S]*?)\s*```/);
      if (jsonMatch) {
        try {
          const partial = JSON.parse(jsonMatch[1]);
          updatedAnalysis = { ...currentAnalysis, ...partial };
        } catch (e) { /* keep original */ }
      }

      const existingChat = (report.chatHistory as any[] || []);
      const newChat = [
        ...existingChat,
        { role: 'user', content: message, timestamp: new Date().toISOString() },
        { role: 'assistant', content: aiResponse, timestamp: new Date().toISOString() },
      ];

      await storage.updateAiReport(report.id, {
        aiAnalysis: updatedAnalysis,
        chatHistory: newChat as any,
      });

      res.json({ success: true, response: aiResponse, updatedAnalysis, chatHistory: newChat });
    } catch (error: any) {
      console.error("Error in AI report chat:", error?.message || error);
      res.status(500).json({ message: `Erro no chat: ${error?.message || 'Erro desconhecido'}` });
    }
  });

  app.patch('/api/ai-reports/:id', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = getOrganizationId(req);
      const report = await storage.getAiReport(req.params.id);
      if (!report || report.organizationId !== organizationId) return res.status(404).json({ message: "Report not found" });
      const { title, aiAnalysis, status } = req.body;
      const updateData: any = {};
      if (title !== undefined) updateData.title = title;
      if (aiAnalysis !== undefined) updateData.aiAnalysis = aiAnalysis;
      if (status !== undefined && ['error', 'generating', 'completed'].includes(status)) updateData.status = status;
      const updated = await storage.updateAiReport(req.params.id, updateData);
      res.json(updated);
    } catch (error) {
      console.error("Error updating AI report:", error);
      res.status(500).json({ message: "Failed to update report" });
    }
  });

  app.delete('/api/ai-reports/:id', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = getOrganizationId(req);
      const report = await storage.getAiReport(req.params.id);
      if (!report || report.organizationId !== organizationId) return res.status(404).json({ message: "Report not found" });
      await storage.deleteAiReport(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting AI report:", error);
      res.status(500).json({ message: "Failed to delete report" });
    }
  });

  // ==================== PUBLIC PORTAL API (no auth) ====================

  app.get('/api/public/jobs', async (_req, res) => {
    try {
      const { search, city, state, contractType, companyId, professionId, page = '1', limit = '20' } = _req.query as Record<string, string>;
      const pageNum = Math.max(1, parseInt(page) || 1);
      const limitNum = Math.min(50, Math.max(1, parseInt(limit) || 20));
      const offset = (pageNum - 1) * limitNum;

      let query = db
        .select({
          id: jobs.id,
          jobCode: jobs.jobCode,
          title: jobs.title,
          description: jobs.description,
          city: jobs.city,
          state: jobs.state,
          contractType: jobs.contractType,
          salaryMin: jobs.salaryMin,
          bonus: jobs.bonus,
          vacancyQuantity: jobs.vacancyQuantity,
          workHours: jobs.workHours,
          experienceTime: jobs.experienceTime,
          hasMealVoucher: jobs.hasMealVoucher,
          hasFoodVoucher: jobs.hasFoodVoucher,
          hasTransportVoucher: jobs.hasTransportVoucher,
          hasHealthInsurance: jobs.hasHealthInsurance,
          publishedAt: jobs.publishedAt,
          companyName: companies.name,
          companyLogo: companies.logo,
          professionName: professions.name,
          professionCategory: professions.category,
        })
        .from(jobs)
        .leftJoin(companies, eq(jobs.companyId, companies.id))
        .leftJoin(professions, eq(jobs.professionId, professions.id))
        .where(eq(jobs.isPublished, true))
        .$dynamic();

      const conditions: any[] = [eq(jobs.isPublished, true)];

      if (city) conditions.push(ilike(jobs.city, `%${city}%`));
      if (state) conditions.push(eq(jobs.state, state));
      if (contractType) conditions.push(eq(jobs.contractType, contractType as any));
      if (companyId) conditions.push(eq(jobs.companyId, companyId));
      if (professionId) conditions.push(eq(jobs.professionId, professionId));
      if (search) {
        conditions.push(
          or(
            ilike(jobs.title, `%${search}%`),
            ilike(jobs.description, `%${search}%`),
            ilike(professions.name, `%${search}%`),
            ilike(jobs.city, `%${search}%`)
          )
        );
      }

      const allJobs = await db
        .select({
          id: jobs.id,
          jobCode: jobs.jobCode,
          title: jobs.title,
          description: jobs.description,
          city: jobs.city,
          state: jobs.state,
          contractType: jobs.contractType,
          salaryMin: jobs.salaryMin,
          bonus: jobs.bonus,
          vacancyQuantity: jobs.vacancyQuantity,
          workHours: jobs.workHours,
          experienceTime: jobs.experienceTime,
          hasMealVoucher: jobs.hasMealVoucher,
          hasFoodVoucher: jobs.hasFoodVoucher,
          hasTransportVoucher: jobs.hasTransportVoucher,
          hasHealthInsurance: jobs.hasHealthInsurance,
          publishedAt: jobs.publishedAt,
          companyName: companies.name,
          companyLogo: companies.logo,
          professionName: professions.name,
          professionCategory: professions.category,
        })
        .from(jobs)
        .leftJoin(companies, eq(jobs.companyId, companies.id))
        .leftJoin(professions, eq(jobs.professionId, professions.id))
        .where(and(...conditions))
        .orderBy(desc(jobs.publishedAt))
        .limit(limitNum)
        .offset(offset);

      const countResult = await db
        .select({ count: sql<number>`count(*)` })
        .from(jobs)
        .leftJoin(companies, eq(jobs.companyId, companies.id))
        .leftJoin(professions, eq(jobs.professionId, professions.id))
        .where(and(...conditions));

      const total = Number(countResult[0]?.count || 0);

      res.json({
        jobs: allJobs,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          totalPages: Math.ceil(total / limitNum),
        }
      });
    } catch (error) {
      console.error("Error fetching public jobs:", error);
      res.status(500).json({ message: "Failed to fetch jobs" });
    }
  });

  app.get('/api/public/jobs/:id', async (req, res) => {
    try {
      const jobData = await db
        .select({
          id: jobs.id,
          jobCode: jobs.jobCode,
          title: jobs.title,
          description: jobs.description,
          requirements: jobs.requirements,
          specifications: jobs.specifications,
          city: jobs.city,
          state: jobs.state,
          location: jobs.location,
          contractType: jobs.contractType,
          salaryMin: jobs.salaryMin,
          bonus: jobs.bonus,
          vacancyQuantity: jobs.vacancyQuantity,
          workHours: jobs.workHours,
          experienceTime: jobs.experienceTime,
          hasMealVoucher: jobs.hasMealVoucher,
          hasFoodVoucher: jobs.hasFoodVoucher,
          hasTransportVoucher: jobs.hasTransportVoucher,
          hasHealthInsurance: jobs.hasHealthInsurance,
          hasBasicBasketVA: jobs.hasBasicBasketVA,
          hasChartered: jobs.hasChartered,
          hasOnSiteMeal: jobs.hasOnSiteMeal,
          mealVoucherValue: jobs.mealVoucherValue,
          foodVoucherValue: jobs.foodVoucherValue,
          transportVoucherValue: jobs.transportVoucherValue,
          hasNR: jobs.hasNR,
          nrTypes: jobs.nrTypes,
          requiresCNH: jobs.requiresCNH,
          cnhCategories: jobs.cnhCategories,
          requiresCourse: jobs.requiresCourse,
          courseDescription: jobs.courseDescription,
          publishedAt: jobs.publishedAt,
          isPublished: jobs.isPublished,
          organizationId: jobs.organizationId,
          companyName: companies.name,
          companyLogo: companies.logo,
          professionName: professions.name,
          professionCategory: professions.category,
        })
        .from(jobs)
        .leftJoin(companies, eq(jobs.companyId, companies.id))
        .leftJoin(professions, eq(jobs.professionId, professions.id))
        .where(and(eq(jobs.id, req.params.id), eq(jobs.isPublished, true)))
        .limit(1);

      if (!jobData.length) return res.status(404).json({ message: "Vaga nao encontrada" });
      res.json(jobData[0]);
    } catch (error) {
      console.error("Error fetching public job:", error);
      res.status(500).json({ message: "Failed to fetch job" });
    }
  });

  app.post('/api/public/apply', async (req, res) => {
    try {
      const { jobId, name, email, phone, document, city, state, coverLetter, experience, education, skills, linkedinUrl, desiredSalary, summary } = req.body;

      if (!jobId || !name || !email) {
        return res.status(400).json({ message: "Nome, email e vaga sao obrigatorios" });
      }

      const jobData = await db.select().from(jobs).where(and(eq(jobs.id, jobId), eq(jobs.isPublished, true))).limit(1);
      if (!jobData.length) return res.status(404).json({ message: "Vaga nao encontrada ou nao esta publicada" });

      const job = jobData[0];

      const existingCandidates = await db.select().from(candidates)
        .where(
          and(
            eq(candidates.email, email),
            eq(candidates.organizationId, job.organizationId!)
          )
        ).limit(1);

      let candidateId: string;

      if (existingCandidates.length > 0) {
        candidateId = existingCandidates[0].id;
        await db.update(candidates).set({
          name, phone, document, city, state,
          experience: experience || existingCandidates[0].experience,
          education: education || existingCandidates[0].education,
          skills: skills || existingCandidates[0].skills,
          linkedinUrl: linkedinUrl || existingCandidates[0].linkedinUrl,
          desiredSalary: desiredSalary || existingCandidates[0].desiredSalary,
          summary: summary || existingCandidates[0].summary,
          source: 'portal',
          updatedAt: new Date(),
        }).where(eq(candidates.id, candidateId));
      } else {
        const [newCandidate] = await db.insert(candidates).values({
          name, email, phone, document, city, state,
          experience, education, skills, linkedinUrl,
          desiredSalary, summary,
          source: 'portal',
          availableForWork: true,
          organizationId: job.organizationId,
        }).returning();
        candidateId = newCandidate.id;
      }

      const existingApp = await db.select().from(applications)
        .where(and(eq(applications.jobId, jobId), eq(applications.candidateId, candidateId)))
        .limit(1);

      if (existingApp.length > 0) {
        return res.status(409).json({ message: "Voce ja se candidatou a esta vaga" });
      }

      const [application] = await db.insert(applications).values({
        jobId,
        candidateId,
        coverLetter,
        status: 'applied',
        currentStage: 'application_received',
      }).returning();

      res.status(201).json({ 
        message: "Candidatura enviada com sucesso!",
        applicationId: application.id,
        candidateId,
      });
    } catch (error) {
      console.error("Error processing public application:", error);
      res.status(500).json({ message: "Erro ao processar candidatura" });
    }
  });

  app.get('/api/public/stats', async (_req, res) => {
    try {
      const [jobCount] = await db.select({ count: sql<number>`count(*)` }).from(jobs).where(eq(jobs.isPublished, true));
      const [companyCount] = await db.select({ count: sql<number>`count(distinct ${jobs.companyId})` }).from(jobs).where(eq(jobs.isPublished, true));
      const [cityCount] = await db.select({ count: sql<number>`count(distinct ${jobs.city})` }).from(jobs).where(and(eq(jobs.isPublished, true), isNotNull(jobs.city)));

      res.json({
        openJobs: Number(jobCount?.count || 0),
        companies: Number(companyCount?.count || 0),
        cities: Number(cityCount?.count || 0),
      });
    } catch (error) {
      console.error("Error fetching public stats:", error);
      res.status(500).json({ message: "Failed to fetch stats" });
    }
  });

  // ==================== JOB PUBLISHING ====================

  app.patch('/api/jobs/:id/publish', isAuthenticated, async (req: any, res) => {
    try {
      const { publish } = req.body;
      const jobId = req.params.id;
      const organizationId = req.user?.organizationId;

      const jobData = await db.select().from(jobs).where(eq(jobs.id, jobId)).limit(1);
      if (!jobData.length) return res.status(404).json({ message: "Vaga nao encontrada" });
      if (jobData[0].organizationId !== organizationId) return res.status(403).json({ message: "Sem permissao" });

      const [updated] = await db.update(jobs).set({
        isPublished: publish,
        publishedAt: publish ? new Date() : null,
        updatedAt: new Date(),
      }).where(eq(jobs.id, jobId)).returning();

      res.json(updated);
    } catch (error) {
      console.error("Error publishing job:", error);
      res.status(500).json({ message: "Failed to publish job" });
    }
  });

  // ==================== TALENT BANK API ====================

  app.get('/api/talent-bank', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.user?.organizationId;
      const { search, city, state, source, available, page = '1', limit = '20' } = req.query as Record<string, string>;
      const pageNum = Math.max(1, parseInt(page) || 1);
      const limitNum = Math.min(50, Math.max(1, parseInt(limit) || 20));
      const offset = (pageNum - 1) * limitNum;

      const conditions: any[] = [eq(candidates.organizationId, organizationId)];

      if (search) {
        conditions.push(
          or(
            ilike(candidates.name, `%${search}%`),
            ilike(candidates.email, `%${search}%`),
            ilike(candidates.skills, `%${search}%`),
            ilike(candidates.desiredPosition, `%${search}%`)
          )
        );
      }
      if (city) conditions.push(ilike(candidates.city, `%${city}%`));
      if (state) conditions.push(eq(candidates.state, state));
      if (source) conditions.push(eq(candidates.source, source));
      if (available === 'true') conditions.push(eq(candidates.availableForWork, true));
      if (available === 'false') conditions.push(eq(candidates.availableForWork, false));

      const allCandidates = await db
        .select()
        .from(candidates)
        .where(and(...conditions))
        .orderBy(desc(candidates.createdAt))
        .limit(limitNum)
        .offset(offset);

      const countResult = await db
        .select({ count: sql<number>`count(*)` })
        .from(candidates)
        .where(and(...conditions));

      const total = Number(countResult[0]?.count || 0);

      res.json({
        candidates: allCandidates,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          totalPages: Math.ceil(total / limitNum),
        }
      });
    } catch (error) {
      console.error("Error fetching talent bank:", error);
      res.status(500).json({ message: "Failed to fetch candidates" });
    }
  });

  app.get('/api/talent-bank/:id', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.user?.organizationId;
      const candidateData = await db.select().from(candidates)
        .where(and(eq(candidates.id, req.params.id), eq(candidates.organizationId, organizationId)))
        .limit(1);

      if (!candidateData.length) return res.status(404).json({ message: "Candidato nao encontrado" });

      const candidateApps = await db
        .select({
          id: applications.id,
          status: applications.status,
          currentStage: applications.currentStage,
          appliedAt: applications.appliedAt,
          jobId: applications.jobId,
          jobCode: jobs.jobCode,
          jobTitle: jobs.title,
          professionName: professions.name,
          companyName: companies.name,
        })
        .from(applications)
        .leftJoin(jobs, eq(applications.jobId, jobs.id))
        .leftJoin(professions, eq(jobs.professionId, professions.id))
        .leftJoin(companies, eq(jobs.companyId, companies.id))
        .where(eq(applications.candidateId, req.params.id))
        .orderBy(desc(applications.appliedAt));

      res.json({
        ...candidateData[0],
        applications: candidateApps,
      });
    } catch (error) {
      console.error("Error fetching candidate:", error);
      res.status(500).json({ message: "Failed to fetch candidate" });
    }
  });

  app.post('/api/talent-bank/:id/link-job', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.user?.organizationId;
      const { jobId } = req.body;
      const candidateId = req.params.id;

      if (!jobId) return res.status(400).json({ message: "jobId e obrigatorio" });

      const candidateData = await db.select().from(candidates)
        .where(and(eq(candidates.id, candidateId), eq(candidates.organizationId, organizationId)))
        .limit(1);
      if (!candidateData.length) return res.status(404).json({ message: "Candidato nao encontrado" });

      const jobData = await db.select().from(jobs).where(eq(jobs.id, jobId)).limit(1);
      if (!jobData.length) return res.status(404).json({ message: "Vaga nao encontrada" });

      const existing = await db.select().from(applications)
        .where(and(eq(applications.jobId, jobId), eq(applications.candidateId, candidateId)))
        .limit(1);
      if (existing.length) return res.status(409).json({ message: "Candidato ja vinculado a esta vaga" });

      const [application] = await db.insert(applications).values({
        jobId,
        candidateId,
        status: 'applied',
        currentStage: 'application_received',
      }).returning();

      res.status(201).json(application);
    } catch (error) {
      console.error("Error linking candidate to job:", error);
      res.status(500).json({ message: "Failed to link candidate to job" });
    }
  });

  // ==================== SUGGESTED CANDIDATES ====================

  app.get('/api/jobs/:id/suggested-candidates', isAuthenticated, async (req: any, res) => {
    try {
      const organizationId = req.user?.organizationId;
      const jobData = await db.select().from(jobs)
        .leftJoin(professions, eq(jobs.professionId, professions.id))
        .where(eq(jobs.id, req.params.id))
        .limit(1);

      if (!jobData.length) return res.status(404).json({ message: "Vaga nao encontrada" });

      const job = jobData[0].jobs;
      const profession = jobData[0].professions;

      const allCandidates = await db.select().from(candidates)
        .where(and(
          eq(candidates.organizationId, organizationId),
          eq(candidates.availableForWork, true)
        ))
        .limit(100);

      const alreadyApplied = await db.select({ candidateId: applications.candidateId })
        .from(applications)
        .where(eq(applications.jobId, req.params.id));
      const appliedIds = new Set(alreadyApplied.map(a => a.candidateId));

      const scored = allCandidates
        .filter(c => !appliedIds.has(c.id))
        .map(c => {
          let score = 0;
          let reasons: string[] = [];

          if (job.city && c.city && job.city.toLowerCase() === c.city.toLowerCase()) {
            score += 30;
            reasons.push("Mesma cidade");
          }
          if (job.state && c.state && job.state.toLowerCase() === c.state.toLowerCase()) {
            score += 10;
            reasons.push("Mesmo estado");
          }
          if (profession?.name && c.desiredPosition) {
            const profLower = profession.name.toLowerCase();
            const posLower = c.desiredPosition.toLowerCase();
            if (posLower.includes(profLower) || profLower.includes(posLower)) {
              score += 25;
              reasons.push("Cargo desejado compativel");
            }
          }
          if (c.skills && job.requirements) {
            const candidateSkills = c.skills.toLowerCase().split(/[,;\n]+/).map(s => s.trim());
            const jobReqs = job.requirements.toLowerCase();
            const matchedSkills = candidateSkills.filter(skill => skill.length > 2 && jobReqs.includes(skill));
            if (matchedSkills.length > 0) {
              score += Math.min(25, matchedSkills.length * 8);
              reasons.push(`${matchedSkills.length} habilidade(s) compativel(is)`);
            }
          }
          if (c.experience && job.experienceTime) {
            score += 10;
            reasons.push("Tem experiencia");
          }

          return { ...c, matchScore: Math.min(100, score), matchReasons: reasons };
        })
        .filter(c => c.matchScore > 0)
        .sort((a, b) => b.matchScore - a.matchScore)
        .slice(0, 20);

      res.json(scored);
    } catch (error) {
      console.error("Error fetching suggested candidates:", error);
      res.status(500).json({ message: "Failed to fetch suggested candidates" });
    }
  });

  // ====== AUTOMATIONS ROUTES ======

  app.get('/api/automations', isAuthenticated, async (req, res) => {
    try {
      const organizationId = (req as any).organizationId;
      if (!organizationId) return res.status(400).json({ message: "Organization ID not found" });
      const result = await storage.getAutomations(organizationId);
      res.json(result);
    } catch (error) {
      console.error("Error fetching automations:", error);
      res.status(500).json({ message: "Failed to fetch automations" });
    }
  });

  app.post('/api/automations', isAuthenticated, async (req, res) => {
    try {
      const organizationId = (req as any).organizationId;
      const userId = req.user?.id || (req.session as any).user?.id;
      if (!organizationId) return res.status(400).json({ message: "Organization ID not found" });

      const { name, description, triggerType, triggerConfig, actionType, actionConfig, isActive } = req.body;
      if (!name || !triggerType || !actionType || !triggerConfig || !actionConfig) {
        return res.status(400).json({ message: "Missing required fields" });
      }

      const automation = await storage.createAutomation({
        name,
        description: description || null,
        triggerType,
        triggerConfig,
        actionType,
        actionConfig,
        isActive: isActive ?? true,
        organizationId,
        createdBy: userId,
      });
      res.json(automation);
    } catch (error) {
      console.error("Error creating automation:", error);
      res.status(500).json({ message: "Failed to create automation" });
    }
  });

  app.put('/api/automations/:id', isAuthenticated, async (req, res) => {
    try {
      const organizationId = (req as any).organizationId;
      if (!organizationId) return res.status(400).json({ message: "Organization ID not found" });

      const existing = await storage.getAutomation(req.params.id);
      if (!existing || existing.organizationId !== organizationId) {
        return res.status(404).json({ message: "Automation not found" });
      }

      const { name, description, triggerType, triggerConfig, actionType, actionConfig, isActive } = req.body;
      const updateData: any = {};
      if (name !== undefined) updateData.name = name;
      if (description !== undefined) updateData.description = description;
      if (triggerType !== undefined) updateData.triggerType = triggerType;
      if (triggerConfig !== undefined) updateData.triggerConfig = triggerConfig;
      if (actionType !== undefined) updateData.actionType = actionType;
      if (actionConfig !== undefined) updateData.actionConfig = actionConfig;
      if (isActive !== undefined) updateData.isActive = isActive;

      const automation = await storage.updateAutomation(req.params.id, updateData);
      res.json(automation);
    } catch (error) {
      console.error("Error updating automation:", error);
      res.status(500).json({ message: "Failed to update automation" });
    }
  });

  app.delete('/api/automations/:id', isAuthenticated, async (req, res) => {
    try {
      const organizationId = (req as any).organizationId;
      if (!organizationId) return res.status(400).json({ message: "Organization ID not found" });

      const existing = await storage.getAutomation(req.params.id);
      if (!existing || existing.organizationId !== organizationId) {
        return res.status(404).json({ message: "Automation not found" });
      }

      await storage.deleteAutomation(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting automation:", error);
      res.status(500).json({ message: "Failed to delete automation" });
    }
  });

  // Kanban Custom Fields routes
  app.get('/api/kanban-custom-fields', isAuthenticated, async (req, res) => {
    try {
      const organizationId = (req as any).organizationId;
      if (!organizationId) return res.status(400).json({ message: "Organization ID not found" });
      const fields = await storage.getKanbanCustomFields(organizationId);
      res.json(fields);
    } catch (error) {
      console.error("Error fetching kanban custom fields:", error);
      res.status(500).json({ message: "Failed to fetch custom fields" });
    }
  });

  app.post('/api/kanban-custom-fields', isAuthenticated, async (req, res) => {
    try {
      const organizationId = (req as any).organizationId;
      if (!organizationId) return res.status(400).json({ message: "Organization ID not found" });
      const field = await storage.createKanbanCustomField({ ...req.body, organizationId });
      res.status(201).json(field);
    } catch (error) {
      console.error("Error creating kanban custom field:", error);
      res.status(400).json({ message: "Failed to create custom field" });
    }
  });

  app.put('/api/kanban-custom-fields/:id', isAuthenticated, async (req, res) => {
    try {
      const organizationId = getOrganizationId(req);
      if (!organizationId) return res.status(403).json({ message: "Organization required" });
      const existing = (await storage.getKanbanCustomFields(organizationId)).find((f: any) => f.id === req.params.id);
      if (!existing) return res.status(404).json({ message: "Field not found" });
      const { showOnCard, showOnModal, name, fieldType, displayOrder, isActive } = req.body;
      const field = await storage.updateKanbanCustomField(req.params.id, { showOnCard, showOnModal, name, fieldType, displayOrder, isActive });
      res.json(field);
    } catch (error) {
      console.error("Error updating kanban custom field:", error);
      res.status(400).json({ message: "Failed to update custom field" });
    }
  });

  app.delete('/api/kanban-custom-fields/:id', isAuthenticated, async (req, res) => {
    try {
      const organizationId = getOrganizationId(req);
      if (!organizationId) return res.status(403).json({ message: "Organization required" });
      const existing = (await storage.getKanbanCustomFields(organizationId)).find((f: any) => f.id === req.params.id);
      if (!existing) return res.status(404).json({ message: "Field not found" });
      await storage.deleteKanbanCustomField(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting kanban custom field:", error);
      res.status(500).json({ message: "Failed to delete custom field" });
    }
  });

  app.get('/api/applications/custom-values/bulk', isAuthenticated, async (req, res) => {
    try {
      const ids = (req.query.ids as string || '').split(',').filter(Boolean);
      const values = await storage.getApplicationsCustomValuesBulk(ids);
      res.json(values);
    } catch (error) {
      console.error("Error fetching bulk custom values:", error);
      res.status(500).json({ message: "Failed to fetch custom values" });
    }
  });

  app.get('/api/applications/:id/custom-values', isAuthenticated, async (req, res) => {
    try {
      const values = await storage.getApplicationCustomValues(req.params.id);
      res.json(values);
    } catch (error) {
      console.error("Error fetching custom values:", error);
      res.status(500).json({ message: "Failed to fetch custom values" });
    }
  });

  app.put('/api/applications/:id/custom-values/:fieldId', isAuthenticated, async (req: any, res) => {
    try {
      const userRole = (req.session as any)?.user?.role;
      if (userRole === 'departamento_pessoal') {
        const existingApp = await storage.getApplicationWithDetails(req.params.id);
        const orgId = (req as any).organizationId || getOrganizationId(req);
        const dpError = await checkDPJobStatusAccess(userRole, existingApp?.job?.status, orgId);
        if (dpError) return res.status(403).json({ message: dpError });
      }
      const result = await storage.upsertApplicationCustomValue(req.params.id, req.params.fieldId, req.body.value);
      res.json(result);
    } catch (error) {
      console.error("Error saving custom value:", error);
      res.status(400).json({ message: "Failed to save custom value" });
    }
  });

  return httpServer;
}
