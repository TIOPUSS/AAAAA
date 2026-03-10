import {
  users,
  userDivisions,
  organizations,
  invoices,
  paymentHistory,
  plans,
  companies,
  costCenters,
  clients,
  clientEmployees,
  clientDashboardPermissions,
  clientProfessionLimits,
  employees,
  jobs,
  candidates,
  applications,
  selectionStages,
  interviews,
  interviewCriteria,
  applicationStageProgress,
  userCompanyRoles,
  rolePermissions,
  userMenuPermissions,
  roleJobStatusPermissions,
  professions,
  workPositions,
  workScales,
  terminationReasons,
  cancellationReasons,
  benefits,
  jobStatuses,
  statusNotificationSettings,
  integrationSettings,
  jobBenefits,
  kanbanBoards,
  kanbanStages,
  systemSettings,
  jobStatusHistory,
  divisions,
  approvalWorkflows,
  approvalWorkflowSteps,
  workflowJobStatusRules,
  jobApprovalHistory,
  jobAttachments,
  jobNotes,
  blacklistCandidates,
  seniorIntegrationSettings,
  customRoles,
  customRoleMenuPermissions,
  customRolePermissions,
  integrationFields,
  jobIntegrationValues,
  apiKeys,
  aiReports,
  type Organization,
  type InsertOrganization,
  type Invoice,
  type InsertInvoice,
  type PaymentHistory,
  type InsertPaymentHistory,
  type Plan,
  type InsertPlan,
  type User,
  type UpsertUser,
  type InsertUser,
  type Company,
  type InsertCompany,
  type CostCenter,
  type InsertCostCenter,
  type Client,
  type InsertClient,
  type ClientEmployee,
  type InsertClientEmployee,
  type SelectClientDashboardPermission,
  type InsertClientDashboardPermission,
  type SelectClientProfessionLimit,
  type InsertClientProfessionLimit,
  type Employee,
  type InsertEmployee,
  type Job,
  type InsertJob,
  type JobWithDetails,
  type CompanyWithCostCenters,
  type Candidate,
  type InsertCandidate,
  type Application,
  type InsertApplication,
  type ApplicationWithDetails,
  type SelectionStage,
  type InsertSelectionStage,
  type Interview,
  type InsertInterview,
  type InterviewWithDetails,
  type InterviewCriteria,
  type InsertInterviewCriteria,
  type ApplicationStageProgress,
  type InsertApplicationStageProgress,
  type UserCompanyRole,
  type InsertUserCompanyRole,
  type RolePermission,
  type InsertRolePermission,
  type UserMenuPermission,
  type InsertUserMenuPermission,
  type RoleJobStatusPermission,
  type InsertRoleJobStatusPermission,
  type Profession,
  type InsertProfession,
  type WorkPosition,
  type InsertWorkPosition,
  type SelectionProcessMetrics,
  type InterviewCalendarResponse,
  type SystemSetting,
  type InsertSystemSetting,
  type IntegrationSetting,
  type InsertIntegrationSetting,
  type Division,
  type ApprovalWorkflow,
  type InsertApprovalWorkflow,
  type ApprovalWorkflowStep,
  type InsertApprovalWorkflowStep,
  type WorkflowJobStatusRule,
  type InsertWorkflowJobStatusRule,
  type JobApprovalHistory,
  type InsertJobApprovalHistory,
  type BlacklistCandidate,
  type InsertBlacklistCandidate,
  type SeniorIntegrationSetting,
  type InsertSeniorIntegrationSetting,
  type CustomRole,
  type InsertCustomRole,
  type EmailSetting,
  type InsertEmailSetting,
  type AiReport,
  type InsertAiReport,
  type Automation,
  type InsertAutomation,
  automations,
  emailSettings,
  kanbanCustomFields,
  applicationCustomValues,
  type KanbanCustomField,
  type InsertKanbanCustomField,
  type ApplicationCustomValue,
  type InsertApplicationCustomValue,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, count, and, or, ilike, sql, inArray, notInArray, isNull, isNotNull, ne, lt, gt } from "drizzle-orm";
import { createSeniorIntegrationService } from "./services/seniorIntegration";
import { generateApiKey, hashApiKey } from "./apiKeyAuth";
import { decryptSeniorCredentials, encrypt, isEncrypted } from "./services/secretVault";

export interface IStorage {
  // User operations (mandatory for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  getUsers(organizationId?: string | null): Promise<User[]>;
  
  // Authentication operations (for local auth)
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: { email: string; passwordHash?: string; firstName?: string; lastName?: string; role?: string; organizationId?: string; microsoftId?: string }): Promise<User>;
  
  // Microsoft OAuth operations
  getUserByMicrosoftId(microsoftId: string): Promise<User | undefined>;
  updateUserMicrosoftId(id: string, microsoftId: string): Promise<void>;
  getMicrosoftOAuthSettings(organizationId?: string): Promise<{ tenantId: string; clientId: string; clientSecret: string; organizationId?: string } | null>;
  getAnyMicrosoftOAuthSettings(): Promise<{ tenantId: string; clientId: string; clientSecret: string; organizationId?: string } | null>;
  getOrganizationsWithOAuth(): Promise<Array<{ id: string; name: string }>>;
  getDefaultOrganization(): Promise<{ id: string; name: string } | null>;
  updateUser(id: string, user: { email?: string; firstName?: string; lastName?: string; role?: string }): Promise<User>;
  updateUserPassword(id: string, passwordHash: string): Promise<User>;
  deleteUser(id: string): Promise<void>;
  getRecruiters(organizationId?: string | null): Promise<User[]>;
  getUsersByRole(role: string, organizationId?: string): Promise<User[]>;
  
  // Company operations
  getCompanies(organizationId?: string | null): Promise<CompanyWithCostCenters[]>;
  getCompany(id: string): Promise<CompanyWithCostCenters | undefined>;
  createCompany(company: InsertCompany): Promise<Company>;
  updateCompany(id: string, company: Partial<InsertCompany>): Promise<Company>;
  deleteCompany(id: string): Promise<void>;
  
  // Cost Center operations
  getCostCenters(organizationId?: string | null): Promise<CostCenter[]>;
  getCostCenter(id: string): Promise<CostCenter | undefined>;
  getCostCentersByCompany(companyId: string): Promise<CostCenter[]>;
  getWorkPositions(): Promise<WorkPosition[]>;
  createCostCenter(costCenter: InsertCostCenter): Promise<CostCenter>;
  updateCostCenter(id: string, costCenter: Partial<InsertCostCenter>): Promise<CostCenter>;
  deleteCostCenter(id: string): Promise<void>;
  
  // Employee operations
  getEmployeesByCompany(companyId: string): Promise<Employee[]>;
  getEmployees(organizationId?: string | null): Promise<Employee[]>;
  getEmployee(id: string): Promise<Employee | undefined>;
  
  // Client operations
  getClients(organizationId?: string | null): Promise<Client[]>;
  getClient(id: string): Promise<Client | undefined>;
  createClient(client: InsertClient): Promise<Client>;
  updateClient(id: string, client: Partial<InsertClient>): Promise<Client>;
  deleteClient(id: string): Promise<void>;
  
  // Client Employee operations
  getClientEmployees(clientId: string): Promise<ClientEmployee[]>;
  getClientEmployee(id: string): Promise<ClientEmployee | undefined>;
  createClientEmployee(employee: InsertClientEmployee): Promise<ClientEmployee>;
  updateClientEmployee(id: string, employee: Partial<InsertClientEmployee>): Promise<ClientEmployee>;
  deleteClientEmployee(id: string): Promise<void>;
  
  // Client Dashboard Permissions operations
  getClientDashboardPermissions(clientId: string): Promise<SelectClientDashboardPermission[]>;
  getAllClientDashboardPermissions(organizationId?: string | null): Promise<SelectClientDashboardPermission[]>;
  upsertClientDashboardPermission(permission: InsertClientDashboardPermission): Promise<SelectClientDashboardPermission>;
  deleteClientDashboardPermission(id: string): Promise<void>;
  
  // Client Profession Limits operations
  getClientProfessionLimits(clientId: string): Promise<SelectClientProfessionLimit[]>;
  getClientProfessionLimit(clientId: string, professionId: string): Promise<SelectClientProfessionLimit | undefined>;
  upsertClientProfessionLimit(limit: InsertClientProfessionLimit): Promise<SelectClientProfessionLimit>;
  deleteClientProfessionLimit(id: string): Promise<void>;
  deleteAllClientProfessionLimits(clientId: string): Promise<void>;
  countActiveJobsByClientAndProfession(clientId: string, professionId: string): Promise<number>;
  
  // Profession operations
  getProfessions(organizationId?: string | null): Promise<Profession[]>;
  getProfessionsByCategory(category: string): Promise<Profession[]>;
  getProfession(id: string): Promise<Profession | undefined>;
  createProfession(profession: InsertProfession): Promise<Profession>;
  updateProfession(id: string, profession: Partial<InsertProfession>): Promise<Profession>;
  deleteProfession(id: string): Promise<void>;

  // Work Scale operations
  getWorkScales(includeInactive?: boolean, organizationId?: string | null): Promise<any[]>;
  getWorkScale(id: string): Promise<any | undefined>;
  createWorkScale(workScale: any): Promise<any>;
  updateWorkScale(id: string, workScale: Partial<any>): Promise<any>;
  deleteWorkScale(id: string): Promise<void>;

  // Termination Reason operations
  getTerminationReasons(includeInactive?: boolean, organizationId?: string | null): Promise<any[]>;
  getTerminationReason(id: string): Promise<any | undefined>;
  createTerminationReason(terminationReason: any): Promise<any>;
  updateTerminationReason(id: string, terminationReason: Partial<any>): Promise<any>;
  deleteTerminationReason(id: string): Promise<void>;

  // Cancellation Reason operations
  getCancellationReasons(includeInactive?: boolean, organizationId?: string | null): Promise<any[]>;
  createCancellationReason(reason: any): Promise<any>;
  updateCancellationReason(id: string, reason: Partial<any>): Promise<any>;

  // Integration fields operations
  getIntegrationFields(organizationId?: string | null, includeInactive?: boolean): Promise<any[]>;
  getIntegrationField(id: string): Promise<any | undefined>;
  createIntegrationField(field: any): Promise<any>;
  updateIntegrationField(id: string, field: Partial<any>): Promise<any>;
  deleteIntegrationField(id: string): Promise<void>;

  // Job integration values operations
  getJobIntegrationValues(jobId: string): Promise<any[]>;
  upsertJobIntegrationValue(jobId: string, integrationFieldId: string, value: { checkboxValue?: boolean; textValue?: string; dateValue?: Date | null }): Promise<any>;

  // Job Status operations
  getJobStatuses(includeInactive?: boolean, organizationId?: string | null): Promise<any[]>;
  getJobStatus(id: string): Promise<any | undefined>;
  createJobStatus(jobStatus: any): Promise<any>;
  updateJobStatus(id: string, jobStatus: Partial<any>): Promise<any>;
  deleteJobStatus(id: string): Promise<void>;

  // Status Notification Settings operations
  getStatusNotificationSettings(organizationId?: string | null): Promise<any[]>;
  upsertStatusNotificationSetting(statusId: string, emailNotificationEnabled?: boolean, whatsappNotificationEnabled?: boolean): Promise<any>;

  // Integration Settings operations
  getIntegrationSettings(integrationType?: string): Promise<IntegrationSetting[]>;
  upsertIntegrationSetting(integrationType: string, configKey: string, configValue: string): Promise<IntegrationSetting>;
  deleteIntegrationSetting(id: string): Promise<void>;

  // Benefit operations
  getBenefits(includeInactive?: boolean, organizationId?: string | null): Promise<any[]>;
  getBenefit(id: string): Promise<any | undefined>;
  createBenefit(benefit: any): Promise<any>;
  updateBenefit(id: string, benefit: Partial<any>): Promise<any>;
  deleteBenefit(id: string): Promise<void>;

  // Candidate operations
  getCandidates(): Promise<Candidate[]>;
  getCandidate(id: string): Promise<Candidate | undefined>;
  getCandidateByEmail(email: string): Promise<Candidate | undefined>;
  createCandidate(candidate: InsertCandidate): Promise<Candidate>;
  updateCandidate(id: string, candidate: Partial<InsertCandidate>): Promise<Candidate>;
  deleteCandidate(id: string): Promise<void>;

  // Job operations
  getJobs(limit?: number, offset?: number, search?: string, status?: string, companyId?: string, professionId?: string, recruiterId?: string, organizationId?: string | null): Promise<JobWithDetails[]>;
  getJobsCount(search?: string, status?: string, companyId?: string, professionId?: string, recruiterId?: string, organizationId?: string | null): Promise<number>;
  getJob(id: string): Promise<JobWithDetails | undefined>;
  createJob(job: InsertJob): Promise<Job>;
  updateJob(id: string, job: Partial<InsertJob>): Promise<Job>;
  deleteJob(id: string): Promise<void>;
  completeJob(id: string): Promise<Job>;
  
  // Job status history operations
  createJobStatusHistory(history: { jobId: string; previousStatus?: string; newStatus: string; changedBy?: string }): Promise<void>;
  getJobStatusHistory(jobId: string): Promise<Array<{ id: string; previousStatus: string | null; newStatus: string; changedBy: string | null; changedAt: Date; changerName: string | null; changerEmail: string | null }>>;
  
  // Application operations
  getApplicationsByJob(jobId: string): Promise<Application[]>;
  getApplicationsWithCandidates(jobId: string): Promise<any[]>;
  getApplicationWithDetails(id: string): Promise<ApplicationWithDetails | undefined>;
  getApplicationsWithJobDetails(organizationId?: string | null): Promise<any[]>;
  createApplication(application: InsertApplication): Promise<Application>;
  updateApplicationStatus(id: string, status: string): Promise<Application>;
  updateApplication(id: string, application: Partial<InsertApplication>): Promise<Application>;
  
  // Selection Stages operations
  getSelectionStagesByJob(jobId: string): Promise<SelectionStage[]>;
  createSelectionStage(stage: InsertSelectionStage): Promise<SelectionStage>;
  updateSelectionStage(id: string, stage: Partial<InsertSelectionStage>): Promise<SelectionStage>;
  deleteSelectionStage(id: string): Promise<void>;
  setupDefaultSelectionStages(jobId: string): Promise<void>;
  
  // Interview operations
  getInterviewsByApplication(applicationId: string): Promise<InterviewWithDetails[]>;
  getInterviewWithDetails(id: string): Promise<InterviewWithDetails | undefined>;
  getUpcomingInterviews(interviewerId?: string): Promise<InterviewWithDetails[]>;
  createInterview(interview: InsertInterview): Promise<Interview>;
  updateInterview(id: string, interview: Partial<InsertInterview>): Promise<Interview>;
  deleteInterview(id: string): Promise<void>;
  
  // System Settings operations
  getSystemSettings(): Promise<SystemSetting[]>;
  getSystemSetting(key: string): Promise<SystemSetting | undefined>;
  upsertSystemSetting(setting: InsertSystemSetting): Promise<SystemSetting>;
  updateSystemSettingValue(key: string, value: string): Promise<SystemSetting>;
  
  // Divisions operations
  getDivisions(organizationId?: string | null): Promise<Division[]>;
  createDivision(divisionData: { code: number; name: string; isActive: boolean; organizationId?: string }): Promise<Division>;
  updateDivisionName(id: string, name: string): Promise<Division>;
  updateDivision(id: string, data: { code?: number; name?: string; isActive?: boolean; managerId?: string | null; slaLimit?: number | null }): Promise<Division>;
  
  // Approval Workflow operations
  getApprovalWorkflows(organizationId?: string | null): Promise<ApprovalWorkflow[]>;
  getApprovalWorkflow(id: string): Promise<ApprovalWorkflow | undefined>;
  createApprovalWorkflow(workflow: InsertApprovalWorkflow): Promise<ApprovalWorkflow>;
  updateApprovalWorkflow(id: string, workflow: Partial<InsertApprovalWorkflow>): Promise<ApprovalWorkflow>;
  deleteApprovalWorkflow(id: string): Promise<void>;
  
  // Approval Workflow Steps operations
  getWorkflowSteps(workflowId: string): Promise<ApprovalWorkflowStep[]>;
  getWorkflowStep(id: string): Promise<ApprovalWorkflowStep | undefined>;
  createWorkflowStep(step: InsertApprovalWorkflowStep): Promise<ApprovalWorkflowStep>;
  updateWorkflowStep(id: string, step: Partial<InsertApprovalWorkflowStep>): Promise<ApprovalWorkflowStep>;
  deleteWorkflowStep(id: string): Promise<void>;
  deleteWorkflowStepsByWorkflowId(workflowId: string): Promise<void>;
  
  // Workflow Job Status Rules operations
  getWorkflowJobStatusRules(workflowId: string): Promise<WorkflowJobStatusRule[]>;
  createWorkflowJobStatusRule(ruleData: InsertWorkflowJobStatusRule): Promise<WorkflowJobStatusRule>;
  deleteWorkflowJobStatusRule(id: string): Promise<void>;
  deleteWorkflowJobStatusRulesByWorkflow(workflowId: string): Promise<void>;
  
  // Job Approval History operations
  getJobApprovalHistory(jobId: string): Promise<JobApprovalHistory[]>;
  createJobApprovalHistory(history: InsertJobApprovalHistory): Promise<JobApprovalHistory>;
  updateJobApprovalHistory(id: string, history: Partial<InsertJobApprovalHistory>): Promise<JobApprovalHistory>;
  getOverdueApprovals(organizationId?: string): Promise<JobApprovalHistory[]>;
  
  // Job Attachments operations
  getJobAttachments(jobId: string): Promise<any[]>;
  createJobAttachment(attachment: { jobId: string; fileName: string; fileUrl: string; fileType?: string; fileSize?: number }): Promise<any>;
  deleteJobAttachment(id: string): Promise<void>;
  deleteJobAttachments(jobId: string): Promise<void>;
  
  // Approvals operations (for Approvals menu)
  getPendingApprovalsForUser(userId: string, organizationId: string, isAdmin?: boolean): Promise<any[]>;
  approveJob(jobId: string, userId: string, comments?: string): Promise<any>;
  rejectJob(jobId: string, userId: string, reason: string): Promise<any>;
  getAllApprovalHistory(organizationId?: string | null): Promise<any[]>;
  
  // Interview Criteria operations
  getInterviewCriteria(interviewId: string): Promise<InterviewCriteria[]>;
  createInterviewCriteria(criteria: InsertInterviewCriteria): Promise<InterviewCriteria>;
  updateInterviewCriteria(id: string, criteria: Partial<InsertInterviewCriteria>): Promise<InterviewCriteria>;
  
  // Application Stage Progress operations
  getApplicationProgress(applicationId: string): Promise<ApplicationStageProgress[]>;
  createStageProgress(progress: InsertApplicationStageProgress): Promise<ApplicationStageProgress>;
  updateStageProgress(id: string, progress: Partial<InsertApplicationStageProgress>): Promise<ApplicationStageProgress>;
  advanceApplicationStage(applicationId: string, stageId: string, score: number, feedback?: string): Promise<void>;
  
  // Analytics operations - ALL with organizationId for MULTI-TENANCY
  getDashboardMetrics(organizationId: string | null, dateFrom?: string, dateTo?: string, companyIds?: string[], divisionIds?: string[], recruiterIds?: string[], jobTypes?: string[], openingReasons?: string[], statuses?: string[], dashClientIds?: string[]): Promise<{
    totalJobs: number;
    activeJobs: number;
    closedJobs: number;
    totalApplications: number;
    totalCompanies: number;
    openJobsCurrentMonth: number;
  }>;
  
  getJobsByStatus(organizationId: string | null, dateFrom?: string, dateTo?: string, companyIds?: string[], divisionIds?: string[], recruiterIds?: string[], jobTypes?: string[], openingReasons?: string[], statuses?: string[], dashClientIds?: string[]): Promise<Array<{ status: string; statusKey: string; color: string; count: number; displayOrder: number }>>;
  getApplicationsByMonth(organizationId: string | null): Promise<Array<{ month: string; count: number }>>;
  getOpenJobsByMonth(organizationId: string | null): Promise<Array<{ month: string; count: number }>>;
  getJobsByCreator(organizationId: string | null, dateFrom?: string, dateTo?: string, companyIds?: string[], divisionIds?: string[], recruiterIds?: string[], jobTypes?: string[], openingReasons?: string[], dashClientIds?: string[]): Promise<Array<{ creatorId: string; creatorName: string; count: number; rejectedCount: number }>>;
  getAllJobsByCreator(organizationId: string | null, dateFrom?: string, dateTo?: string, companyIds?: string[], divisionIds?: string[], recruiterIds?: string[], jobTypes?: string[], openingReasons?: string[], dashClientIds?: string[]): Promise<Array<{ creatorId: string; creatorName: string; count: number }>>;
  getJobsByCompany(organizationId: string | null, dateFrom?: string, dateTo?: string, companyIds?: string[], divisionIds?: string[], recruiterIds?: string[], jobTypes?: string[], openingReasons?: string[], dashClientIds?: string[]): Promise<Array<{ companyId: string; companyName: string; count: number }>>;
  getJobsByClient(organizationId: string | null, dateFrom?: string, dateTo?: string, companyIds?: string[], divisionIds?: string[], recruiterIds?: string[], jobTypes?: string[], openingReasons?: string[], dashClientIds?: string[]): Promise<Array<{ clientId: string; clientName: string; count: number }>>;
  getJobsSLA(organizationId: string | null, dateFrom?: string, dateTo?: string, companyIds?: string[], divisionIds?: string[], recruiterIds?: string[], jobTypes?: string[], openingReasons?: string[], dashClientIds?: string[]): Promise<{ withinSLA: number; outsideSLA: number }>;
  getJobsProductivity(organizationId: string | null, dateFrom?: string, dateTo?: string, companyIds?: string[], divisionIds?: string[], recruiterIds?: string[], jobTypes?: string[], openingReasons?: string[], dashClientIds?: string[]): Promise<{ productive: number; unproductive: number }>;
  getJobsStatusSummary(organizationId: string | null, month?: string): Promise<Array<{ status: string; count: number }>>;
  
  // Selection process analytics
  getSelectionProcessMetrics(companyId?: string, timeframe?: string): Promise<SelectionProcessMetrics>;
  getInterviewCalendar(interviewerId?: string): Promise<InterviewCalendarResponse>;
  getApplicationStatusDistribution(): Promise<Array<{ status: string; count: number }>>;
  getAverageTimeToHire(companyId?: string): Promise<number>;
  getConversionRates(companyId?: string): Promise<{
    applicationToInterview: number;
    interviewToOffer: number;
    offerToHire: number;
  }>;
  
  // Permission operations
  getUserCompanyRoles(userId: string): Promise<UserCompanyRole[]>;
  getUserCompanyRoleById(id: string): Promise<UserCompanyRole | undefined>;
  getUserPermissions(userId: string, companyId: string): Promise<string[]>;
  assignUserToCompany(assignment: InsertUserCompanyRole): Promise<UserCompanyRole>;
  updateUserCompanyRole(id: string, role: string): Promise<UserCompanyRole>;
  removeUserFromCompany(userId: string, companyId: string): Promise<void>;
  getRolePermissions(): Promise<RolePermission[]>;
  setupDefaultRolePermissions(): Promise<void>;
  checkUserPermission(userId: string, companyId: string, permission: string): Promise<boolean>;
  addRolePermission(role: string, permission: string): Promise<RolePermission>;
  removeRolePermission(role: string, permission: string): Promise<void>;
  toggleRolePermission(role: string, permission: string, isGranted: boolean): Promise<RolePermission>;
  
  // Custom role permission operations
  getCustomRolePermissions(customRoleId: string): Promise<any[]>;
  getAllCustomRolePermissions(): Promise<any[]>;
  toggleCustomRolePermission(customRoleId: string, permission: string, isGranted: boolean): Promise<any>;
  
  // Menu permission operations
  getUserMenuPermissions(userId: string): Promise<UserMenuPermission[]>;
  getUserAccessibleMenus(userId: string): Promise<string[] | null>;
  createUserMenuPermission(permission: InsertUserMenuPermission): Promise<UserMenuPermission>;
  updateUserMenuPermission(id: string, canAccess: boolean): Promise<UserMenuPermission>;
  deleteUserMenuPermission(id: string): Promise<void>;
  setDefaultMenuPermissions(userId: string): Promise<void>;
  bulkUpdateUserMenuPermissions(userId: string, menuPermissions: Array<{ menuPath: string; menuName: string; canAccess: boolean }>): Promise<void>;
  grantApprovalsAccessToUser(userId: string): Promise<void>;
  
  // Role job status permission operations
  getRoleJobStatusPermissions(role?: string): Promise<RoleJobStatusPermission[]>;
  createRoleJobStatusPermission(permission: InsertRoleJobStatusPermission): Promise<RoleJobStatusPermission>;
  updateRoleJobStatusPermission(id: string, permission: Partial<InsertRoleJobStatusPermission>): Promise<RoleJobStatusPermission>;
  deleteRoleJobStatusPermission(id: string): Promise<void>;
  bulkUpdateRoleJobStatusPermissions(role: string, permissions: Array<{ jobStatusId: string; canView: boolean; canEdit: boolean }>): Promise<void>;
  
  // Job closure report
  getJobClosureReport(month?: string, organizationId?: string): Promise<any[]>;
  getClosedJobsByRecruiter(month?: string, organizationId?: string): Promise<any[]>;
  
  // Kanban Board operations
  getKanbanBoards(organizationId?: string | null): Promise<any[]>;
  getKanbanBoard(id: string): Promise<any | undefined>;
  createKanbanBoard(board: any): Promise<any>;
  updateKanbanBoard(id: string, board: Partial<any>): Promise<any>;
  deleteKanbanBoard(id: string): Promise<void>;
  getKanbanStages(kanbanBoardId: string): Promise<any[]>;
  createKanbanStage(stage: any): Promise<any>;
  updateKanbanStage(id: string, stage: Partial<any>): Promise<any>;
  deleteKanbanStage(id: string): Promise<void>;
  reorderKanbanStages(stageUpdates: Array<{ id: string; order: number }>): Promise<void>;
  
  // Real-time dashboard operations
  getClientRealtimeData(clientId: string, organizationId?: string): Promise<any>;
  
  // Organization operations (Multi-tenant support)
  getOrganizations(): Promise<Organization[]>;
  getOrganization(id: string): Promise<Organization | undefined>;
  createOrganization(organization: InsertOrganization): Promise<Organization>;
  updateOrganization(id: string, organization: Partial<InsertOrganization>): Promise<Organization>;
  deleteOrganization(id: string): Promise<void>;
  
  // Financial operations (Invoices and Payments)
  getInvoices(): Promise<Invoice[]>;
  getInvoicesByOrganization(organizationId: string): Promise<Invoice[]>;
  getInvoice(id: string): Promise<Invoice | undefined>;
  createInvoice(invoice: InsertInvoice): Promise<Invoice>;
  updateInvoice(id: string, invoice: Partial<InsertInvoice>): Promise<Invoice>;
  deleteInvoice(id: string): Promise<void>;
  markInvoiceAsPaid(id: string, paidDate: Date, paymentMethod: string): Promise<Invoice>;
  
  // Payment History operations
  getPaymentsByInvoice(invoiceId: string): Promise<PaymentHistory[]>;
  createPayment(payment: InsertPaymentHistory): Promise<PaymentHistory>;
  
  // Plan operations
  getPlans(): Promise<Plan[]>;
  getPlan(id: string): Promise<Plan | undefined>;
  createPlan(plan: InsertPlan): Promise<Plan>;
  updatePlan(id: string, plan: Partial<InsertPlan>): Promise<Plan>;
  deletePlan(id: string): Promise<void>;
  
  // Blacklist Candidates operations
  getBlacklistCandidates(organizationId?: string | null): Promise<BlacklistCandidate[]>;
  getBlacklistCandidate(id: string): Promise<BlacklistCandidate | undefined>;
  getBlacklistCandidateByCPF(cpf: string): Promise<BlacklistCandidate | undefined>;
  createBlacklistCandidate(candidate: InsertBlacklistCandidate): Promise<BlacklistCandidate>;
  updateBlacklistCandidate(id: string, candidate: Partial<InsertBlacklistCandidate>): Promise<BlacklistCandidate>;
  deleteBlacklistCandidate(id: string): Promise<void>;
  
  // Senior HCM Integration operations
  getSeniorIntegrationSettings(organizationId: string): Promise<SeniorIntegrationSetting | undefined>;
  createOrUpdateSeniorIntegrationSettings(organizationId: string, settings: InsertSeniorIntegrationSetting): Promise<SeniorIntegrationSetting>;
  updateSeniorIntegrationSyncStatus(organizationId: string, status: string, message: string | null, error: string | null): Promise<void>;
  testSeniorConnection(organizationId: string): Promise<{ success: boolean; health: boolean; tablesCount: number; employeesCount: number; error?: string }>;
  getSeniorEmployees(organizationId: string): Promise<any[]>;
  getSeniorDepartments(organizationId: string): Promise<any[]>;
  getSeniorPositions(organizationId: string): Promise<any[]>;
  executeSeniorQuery(organizationId: string, sqlText: string): Promise<any[]>;
  syncSeniorData(organizationId: string): Promise<{ success: boolean; message: string; syncedAt?: Date; error?: string }>;
  
  // Custom Roles operations
  getCustomRoles(organizationId?: string | null): Promise<CustomRole[]>;
  getCustomRole(id: string): Promise<CustomRole | undefined>;
  createCustomRole(role: InsertCustomRole): Promise<CustomRole>;
  updateCustomRole(id: string, role: Partial<InsertCustomRole>): Promise<CustomRole>;
  deleteCustomRole(id: string): Promise<void>;
  
  // Email Settings operations
  getEmailSettings(organizationId: string): Promise<EmailSetting | undefined>;
  createOrUpdateEmailSettings(organizationId: string, settings: Partial<InsertEmailSetting>, apiKeyCipher?: string | null): Promise<EmailSetting>;
  upsertEmailSettings(organizationId: string, settingsData: any): Promise<EmailSetting>;
  updateEmailSettingsTestStatus(organizationId: string, success: boolean, error?: string | null): Promise<void>;

  // AI Reports operations
  getAiReports(organizationId: string): Promise<AiReport[]>;
  getAiReport(id: string): Promise<AiReport | undefined>;
  createAiReport(report: InsertAiReport): Promise<AiReport>;
  updateAiReport(id: string, data: Partial<InsertAiReport>): Promise<AiReport>;
  deleteAiReport(id: string): Promise<void>;

  // Automations operations
  getAutomations(organizationId: string): Promise<Automation[]>;
  getAutomation(id: string): Promise<Automation | undefined>;
  getActiveAutomations(organizationId: string, triggerType: string): Promise<Automation[]>;
  createAutomation(automation: InsertAutomation): Promise<Automation>;
  updateAutomation(id: string, data: Partial<InsertAutomation>): Promise<Automation>;
  deleteAutomation(id: string): Promise<void>;
  incrementAutomationExecution(id: string): Promise<void>;

  // Kanban Custom Fields
  getKanbanCustomFields(organizationId: string): Promise<KanbanCustomField[]>;
  createKanbanCustomField(data: InsertKanbanCustomField): Promise<KanbanCustomField>;
  updateKanbanCustomField(id: string, data: Partial<InsertKanbanCustomField>): Promise<KanbanCustomField>;
  deleteKanbanCustomField(id: string): Promise<void>;
  getApplicationCustomValues(applicationId: string): Promise<ApplicationCustomValue[]>;
  upsertApplicationCustomValue(applicationId: string, fieldId: string, value: string | null): Promise<ApplicationCustomValue>;
  getApplicationsCustomValuesBulk(applicationIds: string[]): Promise<ApplicationCustomValue[]>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async getUsers(organizationId?: string | null): Promise<User[]> {
    // CRITICAL: Enforce explicit org scoping - undefined means malformed request
    if (organizationId === undefined) {
      throw new Error("getUsers() requires explicit organizationId (null for Super Admin, UUID string for org)");
    }
    
    // Super Admin (organizationId = null): retorna TODOS os usuários
    if (organizationId === null) {
      return await db.select().from(users).orderBy(desc(users.createdAt));
    }
    
    // Organização normal: retorna APENAS usuários dessa organização
    // IMPORTANTE: NÃO retorna super admins (users.organizationId = null)
    return await db
      .select()
      .from(users)
      .where(eq(users.organizationId, organizationId))
      .orderBy(desc(users.createdAt));
  }

  // Authentication operations (for local auth)
  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async createUser(user: { email: string; passwordHash?: string; firstName?: string; lastName?: string; role?: string; organizationId?: string | null; microsoftId?: string }): Promise<User> {
    const [newUser] = await db
      .insert(users)
      .values(user)
      .returning();
    return newUser;
  }

  async updateUser(id: string, user: { email?: string; firstName?: string; lastName?: string; role?: string }): Promise<User> {
    const [updatedUser] = await db
      .update(users)
      .set({ ...user, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return updatedUser;
  }

  async updateUserPassword(id: string, passwordHash: string): Promise<User> {
    const [updatedUser] = await db
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return updatedUser;
  }

  async updateUserResetToken(id: string, resetToken: string, expiresAt: Date): Promise<void> {
    await db
      .update(users)
      .set({ 
        resetToken, 
        resetTokenExpiresAt: expiresAt, 
        updatedAt: new Date() 
      })
      .where(eq(users.id, id));
  }

  async getUserByResetToken(token: string): Promise<User | undefined> {
    const [user] = await db
      .select()
      .from(users)
      .where(
        and(
          eq(users.resetToken, token),
          gt(users.resetTokenExpiresAt, new Date())
        )
      );
    return user;
  }

  async clearUserResetToken(id: string): Promise<void> {
    await db
      .update(users)
      .set({ 
        resetToken: null, 
        resetTokenExpiresAt: null, 
        updatedAt: new Date() 
      })
      .where(eq(users.id, id));
  }

  async getUserByMicrosoftId(microsoftId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.microsoftId, microsoftId));
    return user;
  }

  async updateUserMicrosoftId(id: string, microsoftId: string): Promise<void> {
    await db
      .update(users)
      .set({ microsoftId, updatedAt: new Date() })
      .where(eq(users.id, id));
  }

  async getMicrosoftOAuthSettings(organizationId?: string): Promise<{ tenantId: string; clientId: string; clientSecret: string; organizationId?: string } | null> {
    const conditions = [eq(emailSettings.provider, 'office365')];
    if (organizationId) {
      conditions.push(eq(emailSettings.organizationId, organizationId));
    }
    const [settings] = await db
      .select()
      .from(emailSettings)
      .where(and(...conditions))
      .limit(1);
    
    if (!settings || !settings.office365TenantId || !settings.office365ClientId || !settings.office365ClientSecretCipher) {
      return null;
    }

    try {
      const { decrypt } = await import('./services/secretVault');
      const clientSecret = decrypt(settings.office365ClientSecretCipher);
      return {
        tenantId: settings.office365TenantId,
        clientId: settings.office365ClientId,
        clientSecret,
        organizationId: settings.organizationId,
      };
    } catch (error) {
      console.error('Failed to decrypt Microsoft OAuth credentials:', error);
      return null;
    }
  }

  async getAnyMicrosoftOAuthSettings(): Promise<{ tenantId: string; clientId: string; clientSecret: string; organizationId?: string } | null> {
    const [settings] = await db
      .select()
      .from(emailSettings)
      .where(and(
        eq(emailSettings.provider, 'office365'),
        sql`${emailSettings.office365TenantId} IS NOT NULL`,
        sql`${emailSettings.office365ClientId} IS NOT NULL`,
        sql`${emailSettings.office365ClientSecretCipher} IS NOT NULL`,
      ))
      .limit(1);
    
    if (!settings || !settings.office365TenantId || !settings.office365ClientId || !settings.office365ClientSecretCipher) {
      return null;
    }

    try {
      const { decrypt } = await import('./services/secretVault');
      const clientSecret = decrypt(settings.office365ClientSecretCipher);
      return {
        tenantId: settings.office365TenantId,
        clientId: settings.office365ClientId,
        clientSecret,
        organizationId: settings.organizationId,
      };
    } catch (error) {
      console.error('Failed to decrypt Microsoft OAuth credentials:', error);
      return null;
    }
  }

  async getOrganizationsWithOAuth(): Promise<Array<{ id: string; name: string }>> {
    const results = await db
      .select({
        id: organizations.id,
        name: organizations.name,
      })
      .from(emailSettings)
      .innerJoin(organizations, eq(emailSettings.organizationId, organizations.id))
      .where(and(
        eq(emailSettings.provider, 'office365'),
        sql`${emailSettings.office365TenantId} IS NOT NULL`,
        sql`${emailSettings.office365ClientId} IS NOT NULL`,
        sql`${emailSettings.office365ClientSecretCipher} IS NOT NULL`
      ));
    return results;
  }

  async getDefaultOrganization(): Promise<{ id: string; name: string } | null> {
    const [org] = await db.select().from(organizations).limit(1);
    return org ? { id: org.id, name: org.name } : null;
  }

  async getOrganizationByEmailDomain(email: string): Promise<{ id: string; name: string } | null> {
    const domain = email.split('@')[1]?.toLowerCase();
    if (!domain) return null;
    
    const orgs = await db.select().from(organizations).where(eq(organizations.isActive, true));
    
    for (const org of orgs) {
      if (org.allowedDomains) {
        const allowedDomains = org.allowedDomains.split(',').map(d => d.trim().toLowerCase());
        if (allowedDomains.includes(domain)) {
          return { id: org.id, name: org.name };
        }
      }
    }
    
    return null;
  }

  async deleteUser(id: string): Promise<void> {
    await db.delete(users).where(eq(users.id, id));
  }

  // User divisions (multi-select)
  async getUserDivisions(userId: string): Promise<string[]> {
    const result = await db
      .select({ divisionId: userDivisions.divisionId })
      .from(userDivisions)
      .where(eq(userDivisions.userId, userId));
    return result.map(r => r.divisionId);
  }

  async setUserDivisions(userId: string, divisionIds: string[]): Promise<void> {
    // Delete existing divisions
    await db.delete(userDivisions).where(eq(userDivisions.userId, userId));
    
    // Insert new divisions
    if (divisionIds.length > 0) {
      await db.insert(userDivisions).values(
        divisionIds.map(divisionId => ({
          userId,
          divisionId
        }))
      );
    }
  }

  // Get users that can be assigned as recruiters (only recruiters) - filtered by organization
  async getRecruiters(organizationId?: string | null): Promise<User[]> {
    // CRITICAL: Enforce multi-tenancy - filter by organizationId
    if (organizationId === undefined) {
      throw new Error("getRecruiters() requires explicit organizationId (null for Super Admin, UUID string for org)");
    }
    
    // Super Admin (organizationId = null): retorna TODOS os recrutadores
    if (organizationId === null) {
      return await db.select().from(users).where(eq(users.role, 'recruiter'));
    }
    
    // Organização normal: retorna APENAS recrutadores dessa organização
    return await db.select().from(users).where(
      and(
        eq(users.role, 'recruiter'),
        eq(users.organizationId, organizationId)
      )
    );
  }

  async getUsersByRole(role: string, organizationId?: string): Promise<User[]> {
    const conditions = [eq(users.role, role as any)];
    if (organizationId) {
      conditions.push(eq(users.organizationId, organizationId));
    }
    return await db.select().from(users).where(and(...conditions));
  }

  // Company operations
  async getCompanies(organizationId?: string | null): Promise<CompanyWithCostCenters[]> {
    let query = db
      .select({
        id: companies.id,
        name: companies.name,
        description: companies.description,
        website: companies.website,
        logo: companies.logo,
        phone: companies.phone,
        email: companies.email,
        cnpj: companies.cnpj,
        seniorId: companies.seniorId,
        importedFromSenior: companies.importedFromSenior,
        lastSyncedAt: companies.lastSyncedAt,
        createdAt: companies.createdAt,
        updatedAt: companies.updatedAt,
        organizationId: companies.organizationId,
        jobsCount: count(jobs.id),
      })
      .from(companies)
      .leftJoin(jobs, and(
        eq(companies.id, jobs.companyId),
        or(isNull(jobs.approvalStatus), ne(jobs.approvalStatus, 'pending'))
      ));

    // Filter by active companies and organization if specified
    if (organizationId !== undefined) {
      query = query.where(and(
        eq(companies.isActive, true),
        eq(companies.organizationId, organizationId)
      )) as any;
    } else {
      query = query.where(eq(companies.isActive, true)) as any;
    }

    const companiesWithCounts = await query
      .groupBy(companies.id)
      .orderBy(desc(companies.createdAt));

    const companiesWithCostCenters = await Promise.all(
      companiesWithCounts.map(async (company) => {
        const costCentersList = await this.getCostCentersByCompany(company.id);
        return {
          ...company,
          costCenters: costCentersList,
        };
      })
    );

    return companiesWithCostCenters;
  }

  async getCompany(id: string): Promise<CompanyWithCostCenters | undefined> {
    const [company] = await db.select().from(companies).where(and(
      eq(companies.id, id),
      eq(companies.isActive, true)
    ));
    if (!company) return undefined;

    const costCentersList = await this.getCostCentersByCompany(id);
    const [jobsCount] = await db
      .select({ count: count() })
      .from(jobs)
      .where(and(
        eq(jobs.companyId, id),
        or(isNull(jobs.approvalStatus), ne(jobs.approvalStatus, 'pending'))
      ));

    return {
      ...company,
      costCenters: costCentersList,
      jobsCount: jobsCount.count,
    };
  }

  async createCompany(company: InsertCompany): Promise<Company> {
    const [newCompany] = await db.insert(companies).values(company).returning();
    return newCompany;
  }

  async updateCompany(id: string, company: Partial<InsertCompany>): Promise<Company> {
    const [updatedCompany] = await db
      .update(companies)
      .set({ ...company, updatedAt: new Date() })
      .where(eq(companies.id, id))
      .returning();
    return updatedCompany;
  }

  async deleteCompany(id: string): Promise<void> {
    await db.update(companies)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(companies.id, id));
  }

  // Cost Center operations
  async getCostCenters(organizationId?: string | null): Promise<CostCenter[]> {
    // If organizationId is provided, filter by it (including null for Super Admin)
    if (organizationId !== undefined) {
      if (organizationId === null) {
        // Super Admin: return all cost centers
        return await db
          .select()
          .from(costCenters)
          .orderBy(costCenters.name);
      } else {
        // Regular user: filter by organizationId
        return await db
          .select()
          .from(costCenters)
          .where(eq(costCenters.organizationId, organizationId))
          .orderBy(costCenters.name);
      }
    }
    
    // Fallback: return all (should not reach here in production)
    return await db
      .select()
      .from(costCenters)
      .orderBy(costCenters.name);
  }

  async getCostCenter(id: string): Promise<CostCenter | undefined> {
    const result = await db
      .select()
      .from(costCenters)
      .where(eq(costCenters.id, id))
      .limit(1);
    return result[0];
  }

  async getCostCentersByCompany(companyId: string): Promise<CostCenter[]> {
    return await db
      .select()
      .from(costCenters)
      .where(eq(costCenters.companyId, companyId))
      .orderBy(costCenters.name);
  }

  async getCostCentersByDivision(divisionId: string): Promise<CostCenter[]> {
    return await db
      .select()
      .from(costCenters)
      .where(eq(costCenters.divisionId, divisionId))
      .orderBy(costCenters.name);
  }

  async getWorkPositions(search?: string, limit: number = 100, organizationId?: string | null): Promise<WorkPosition[]> {
    const conditions: any[] = [eq(workPositions.isActive, true)];
    if (organizationId) {
      conditions.push(or(eq(workPositions.organizationId, organizationId), isNull(workPositions.organizationId)));
    }
    if (search && search.trim().length > 0) {
      conditions.push(ilike(workPositions.name, `%${search.trim()}%`));
    }

    return await db
      .select()
      .from(workPositions)
      .where(and(...conditions))
      .orderBy(workPositions.name)
      .limit(limit);
  }

  async createCostCenter(costCenter: InsertCostCenter): Promise<CostCenter> {
    const [newCostCenter] = await db.insert(costCenters).values(costCenter).returning();
    return newCostCenter;
  }

  async updateCostCenter(id: string, costCenter: Partial<InsertCostCenter>): Promise<CostCenter> {
    const [updatedCostCenter] = await db
      .update(costCenters)
      .set({ ...costCenter, updatedAt: new Date() })
      .where(eq(costCenters.id, id))
      .returning();
    return updatedCostCenter;
  }

  async deleteCostCenter(id: string): Promise<void> {
    await db.delete(costCenters).where(eq(costCenters.id, id));
  }

  // Employee operations
  async getEmployeesByCompany(companyId: string): Promise<Employee[]> {
    return await db
      .select()
      .from(employees)
      .where(and(eq(employees.companyId, companyId), eq(employees.isActive, true)))
      .orderBy(employees.name);
  }

  async getEmployees(organizationId?: string | null): Promise<Employee[]> {
    // CRITICAL: Enforce multi-tenancy
    if (organizationId === undefined) {
      throw new Error("getEmployees() requires explicit organizationId");
    }
    
    if (organizationId === null) {
      return await db
        .select()
        .from(employees)
        .where(eq(employees.isActive, true))
        .orderBy(employees.name);
    }
    
    return await db
      .select()
      .from(employees)
      .where(and(
        eq(employees.isActive, true),
        eq(employees.organizationId, organizationId)
      ))
      .orderBy(employees.name);
  }

  async getEmployee(id: string): Promise<Employee | undefined> {
    const [employee] = await db.select().from(employees).where(eq(employees.id, id));
    return employee;
  }

  // Client operations
  async getClients(organizationId?: string | null): Promise<Client[]> {
    let query = db
      .select()
      .from(clients)
      .where(eq(clients.isActive, true));

    // Filter by organization if specified
    if (organizationId !== undefined) {
      query = query.where(and(
        eq(clients.isActive, true),
        eq(clients.organizationId, organizationId)
      )) as any;
    }

    const clientsData = await query.orderBy(clients.name);
    
    // Get job count for each client
    const clientsWithJobCount = await Promise.all(
      clientsData.map(async (client) => {
        const jobsCount = await db
          .select({ count: sql<number>`count(*)` })
          .from(jobs)
          .where(eq(jobs.clientId, client.id));
        
        return {
          ...client,
          jobsCount: Number(jobsCount[0]?.count || 0),
        };
      })
    );
    
    return clientsWithJobCount;
  }

  async getClient(id: string): Promise<Client | undefined> {
    const [client] = await db.select().from(clients).where(eq(clients.id, id));
    return client;
  }

  async createClient(client: InsertClient): Promise<Client> {
    const [newClient] = await db.insert(clients).values(client).returning();
    return newClient;
  }

  async updateClient(id: string, client: Partial<InsertClient>): Promise<Client> {
    const [updatedClient] = await db
      .update(clients)
      .set({ ...client, updatedAt: new Date() })
      .where(eq(clients.id, id))
      .returning();
    return updatedClient;
  }

  async deleteClient(id: string): Promise<void> {
    // Soft delete
    await db
      .update(clients)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(clients.id, id));
  }

  // Client Employee operations
  async getClientEmployees(clientId: string): Promise<ClientEmployee[]> {
    return await db
      .select()
      .from(clientEmployees)
      .where(eq(clientEmployees.clientId, clientId))
      .orderBy(clientEmployees.name);
  }

  async getClientEmployee(id: string): Promise<ClientEmployee | undefined> {
    const [employee] = await db.select().from(clientEmployees).where(eq(clientEmployees.id, id));
    return employee;
  }

  async createClientEmployee(employee: InsertClientEmployee): Promise<ClientEmployee> {
    const [newEmployee] = await db.insert(clientEmployees).values(employee).returning();
    return newEmployee;
  }

  async updateClientEmployee(id: string, employee: Partial<InsertClientEmployee>): Promise<ClientEmployee> {
    const [updatedEmployee] = await db
      .update(clientEmployees)
      .set({ ...employee, updatedAt: new Date() })
      .where(eq(clientEmployees.id, id))
      .returning();
    return updatedEmployee;
  }

  async deleteClientEmployee(id: string): Promise<void> {
    await db.delete(clientEmployees).where(eq(clientEmployees.id, id));
  }

  // Client Dashboard Permissions operations
  async getClientDashboardPermissions(clientId: string): Promise<SelectClientDashboardPermission[]> {
    return await db
      .select()
      .from(clientDashboardPermissions)
      .where(eq(clientDashboardPermissions.clientId, clientId))
      .orderBy(clientDashboardPermissions.dashboardKey);
  }

  async getAllClientDashboardPermissions(organizationId?: string | null): Promise<SelectClientDashboardPermission[]> {
    // MULTI-TENANCY: Filter by organizationId through clients table
    // null = super admin sees all, specific UUID = filter by org
    // undefined = error (should never happen)
    if (organizationId === undefined) {
      throw new Error('getAllClientDashboardPermissions: organizationId is required (use null for super admin)');
    }
    
    if (organizationId === null) {
      // Super admin: see all permissions
      return await db
        .select()
        .from(clientDashboardPermissions)
        .orderBy(clientDashboardPermissions.clientId, clientDashboardPermissions.dashboardKey);
    } else {
      // Specific organization: filter by organizationId via join with clients
      return await db
        .select({
          id: clientDashboardPermissions.id,
          clientId: clientDashboardPermissions.clientId,
          dashboardKey: clientDashboardPermissions.dashboardKey,
          isEnabled: clientDashboardPermissions.isEnabled,
          createdAt: clientDashboardPermissions.createdAt,
          updatedAt: clientDashboardPermissions.updatedAt,
        })
        .from(clientDashboardPermissions)
        .innerJoin(clients, eq(clientDashboardPermissions.clientId, clients.id))
        .where(eq(clients.organizationId, organizationId))
        .orderBy(clientDashboardPermissions.clientId, clientDashboardPermissions.dashboardKey);
    }
  }

  async upsertClientDashboardPermission(permission: InsertClientDashboardPermission): Promise<SelectClientDashboardPermission> {
    // Check if permission already exists
    const [existing] = await db
      .select()
      .from(clientDashboardPermissions)
      .where(
        and(
          eq(clientDashboardPermissions.clientId, permission.clientId),
          eq(clientDashboardPermissions.dashboardKey, permission.dashboardKey)
        )
      );

    if (existing) {
      // Update existing permission
      const [updated] = await db
        .update(clientDashboardPermissions)
        .set({ ...permission, updatedAt: new Date() })
        .where(eq(clientDashboardPermissions.id, existing.id))
        .returning();
      return updated;
    } else {
      // Create new permission
      const [created] = await db
        .insert(clientDashboardPermissions)
        .values(permission)
        .returning();
      return created;
    }
  }

  async deleteClientDashboardPermission(id: string): Promise<void> {
    await db.delete(clientDashboardPermissions).where(eq(clientDashboardPermissions.id, id));
  }

  // Client Profession Limits operations
  async getClientProfessionLimits(clientId: string): Promise<SelectClientProfessionLimit[]> {
    return await db
      .select()
      .from(clientProfessionLimits)
      .where(eq(clientProfessionLimits.clientId, clientId))
      .orderBy(clientProfessionLimits.professionId);
  }

  async getClientProfessionLimit(clientId: string, professionId: string): Promise<SelectClientProfessionLimit | undefined> {
    const [limit] = await db
      .select()
      .from(clientProfessionLimits)
      .where(
        and(
          eq(clientProfessionLimits.clientId, clientId),
          eq(clientProfessionLimits.professionId, professionId)
        )
      );
    return limit;
  }

  async upsertClientProfessionLimit(limit: InsertClientProfessionLimit): Promise<SelectClientProfessionLimit> {
    // Check if limit already exists
    const [existing] = await db
      .select()
      .from(clientProfessionLimits)
      .where(
        and(
          eq(clientProfessionLimits.clientId, limit.clientId),
          eq(clientProfessionLimits.professionId, limit.professionId)
        )
      );

    if (existing) {
      // Update existing limit
      const [updated] = await db
        .update(clientProfessionLimits)
        .set({ maxJobs: limit.maxJobs, updatedAt: new Date() })
        .where(eq(clientProfessionLimits.id, existing.id))
        .returning();
      return updated;
    } else {
      // Create new limit
      const [created] = await db
        .insert(clientProfessionLimits)
        .values(limit)
        .returning();
      return created;
    }
  }

  async deleteClientProfessionLimit(id: string): Promise<void> {
    await db.delete(clientProfessionLimits).where(eq(clientProfessionLimits.id, id));
  }

  async deleteAllClientProfessionLimits(clientId: string): Promise<void> {
    await db.delete(clientProfessionLimits).where(eq(clientProfessionLimits.clientId, clientId));
  }

  async countActiveJobsByClientAndProfession(clientId: string, professionId: string): Promise<number> {
    // Status que consideram a vaga como "ativa" (não concluída/cancelada)
    const activeStatuses = [
      'aberto',
      'nova_vaga',
      'aprovada', 
      'em_recrutamento',
      'em_dp',
      'em_admissao'
    ];
    
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(jobs)
      .where(
        and(
          eq(jobs.clientId, clientId),
          eq(jobs.professionId, professionId),
          inArray(jobs.status, activeStatuses)
        )
      );
    
    return Number(result[0]?.count || 0);
  }

  // Profession operations - MULTI-TENANCY: Filter by organizationId
  async getProfessions(organizationId?: string | null): Promise<Profession[]> {
    const conditions = [eq(professions.isActive, true)];
    if (organizationId) {
      conditions.push(or(eq(professions.organizationId, organizationId), isNull(professions.organizationId))!);
    }
    return await db.select().from(professions).where(and(...conditions)).orderBy(professions.name);
  }

  async getProfessionsByCategory(category: string): Promise<Profession[]> {
    return await db.select().from(professions)
      .where(and(eq(professions.category, category), eq(professions.isActive, true)))
      .orderBy(professions.name);
  }

  async getProfession(id: string): Promise<Profession | undefined> {
    const [profession] = await db.select().from(professions).where(eq(professions.id, id));
    return profession;
  }

  async createProfession(profession: InsertProfession): Promise<Profession> {
    const [newProfession] = await db.insert(professions).values(profession).returning();
    return newProfession;
  }

  async updateProfession(id: string, profession: Partial<InsertProfession>): Promise<Profession> {
    const [updatedProfession] = await db
      .update(professions)
      .set({ ...profession, updatedAt: new Date() })
      .where(eq(professions.id, id))
      .returning();
    return updatedProfession;
  }

  async deleteProfession(id: string): Promise<void> {
    await db.delete(professions).where(eq(professions.id, id));
  }

  // Work Scale operations
  async getWorkScales(includeInactive = false, organizationId?: string | null): Promise<any[]> {
    // CRITICAL: Enforce multi-tenancy
    if (organizationId === undefined) {
      throw new Error("getWorkScales() requires explicit organizationId");
    }
    
    if (organizationId === null) {
      // Super Admin: all work scales
      if (includeInactive) {
        return await db.select().from(workScales).orderBy(workScales.name);
      }
      return await db.select().from(workScales).where(eq(workScales.isActive, true)).orderBy(workScales.name);
    }
    
    // Organization: filter by organizationId
    if (includeInactive) {
      return await db.select().from(workScales)
        .where(eq(workScales.organizationId, organizationId))
        .orderBy(workScales.name);
    }
    return await db.select().from(workScales)
      .where(and(
        eq(workScales.isActive, true),
        eq(workScales.organizationId, organizationId)
      ))
      .orderBy(workScales.name);
  }

  async getWorkScale(id: string): Promise<any | undefined> {
    const [workScale] = await db.select().from(workScales).where(eq(workScales.id, id));
    return workScale;
  }

  async createWorkScale(workScale: any): Promise<any> {
    const [newWorkScale] = await db.insert(workScales).values(workScale).returning();
    return newWorkScale;
  }

  async updateWorkScale(id: string, workScale: Partial<any>): Promise<any> {
    const [updatedWorkScale] = await db
      .update(workScales)
      .set({ ...workScale, updatedAt: new Date() })
      .where(eq(workScales.id, id))
      .returning();
    return updatedWorkScale;
  }

  async deleteWorkScale(id: string): Promise<void> {
    await db.update(workScales)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(workScales.id, id));
  }

  // Termination Reason operations
  async getTerminationReasons(includeInactive = false, organizationId?: string | null): Promise<any[]> {
    if (organizationId === undefined) {
      throw new Error("getTerminationReasons() requires explicit organizationId");
    }
    
    if (organizationId === null) {
      if (includeInactive) {
        return await db.select().from(terminationReasons).orderBy(terminationReasons.name);
      }
      return await db.select().from(terminationReasons).where(eq(terminationReasons.isActive, true)).orderBy(terminationReasons.name);
    }
    
    if (includeInactive) {
      return await db.select().from(terminationReasons)
        .where(eq(terminationReasons.organizationId, organizationId))
        .orderBy(terminationReasons.name);
    }
    return await db.select().from(terminationReasons)
      .where(and(
        eq(terminationReasons.isActive, true),
        eq(terminationReasons.organizationId, organizationId)
      ))
      .orderBy(terminationReasons.name);
  }

  async getTerminationReason(id: string): Promise<any | undefined> {
    const [reason] = await db.select().from(terminationReasons).where(eq(terminationReasons.id, id));
    return reason;
  }

  async createTerminationReason(terminationReason: any): Promise<any> {
    const [newReason] = await db.insert(terminationReasons).values(terminationReason).returning();
    return newReason;
  }

  async updateTerminationReason(id: string, terminationReason: Partial<any>): Promise<any> {
    const [updatedReason] = await db
      .update(terminationReasons)
      .set({ ...terminationReason, updatedAt: new Date() })
      .where(eq(terminationReasons.id, id))
      .returning();
    return updatedReason;
  }

  async deleteTerminationReason(id: string): Promise<void> {
    await db.update(terminationReasons)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(terminationReasons.id, id));
  }

  // Cancellation reasons operations
  async getCancellationReasons(includeInactive = false, organizationId?: string | null): Promise<any[]> {
    if (organizationId === undefined) {
      throw new Error("getCancellationReasons() requires explicit organizationId");
    }
    if (organizationId === null) {
      if (includeInactive) {
        return await db.select().from(cancellationReasons).orderBy(cancellationReasons.name);
      }
      return await db.select().from(cancellationReasons).where(eq(cancellationReasons.isActive, true)).orderBy(cancellationReasons.name);
    }
    const conditions = [eq(cancellationReasons.organizationId, organizationId)];
    if (!includeInactive) {
      conditions.push(eq(cancellationReasons.isActive, true));
    }
    return await db.select().from(cancellationReasons).where(and(...conditions)).orderBy(cancellationReasons.name);
  }

  async createCancellationReason(reason: any): Promise<any> {
    const [newReason] = await db.insert(cancellationReasons).values(reason).returning();
    return newReason;
  }

  async updateCancellationReason(id: string, reason: Partial<any>): Promise<any> {
    const [updatedReason] = await db
      .update(cancellationReasons)
      .set({ ...reason, updatedAt: new Date() })
      .where(eq(cancellationReasons.id, id))
      .returning();
    return updatedReason;
  }

  // Integration fields operations
  async getIntegrationFields(organizationId?: string | null, includeInactive = false): Promise<any[]> {
    if (organizationId === undefined) {
      throw new Error("getIntegrationFields() requires explicit organizationId");
    }
    if (organizationId === null) {
      if (includeInactive) {
        return await db.select().from(integrationFields).orderBy(integrationFields.displayOrder, integrationFields.name);
      }
      return await db.select().from(integrationFields).where(eq(integrationFields.isActive, true)).orderBy(integrationFields.displayOrder, integrationFields.name);
    }
    if (includeInactive) {
      return await db.select().from(integrationFields)
        .where(eq(integrationFields.organizationId, organizationId))
        .orderBy(integrationFields.displayOrder, integrationFields.name);
    }
    return await db.select().from(integrationFields)
      .where(and(eq(integrationFields.isActive, true), eq(integrationFields.organizationId, organizationId)))
      .orderBy(integrationFields.displayOrder, integrationFields.name);
  }

  async getIntegrationField(id: string): Promise<any | undefined> {
    const [field] = await db.select().from(integrationFields).where(eq(integrationFields.id, id));
    return field;
  }

  async createIntegrationField(field: any): Promise<any> {
    const [newField] = await db.insert(integrationFields).values(field).returning();
    return newField;
  }

  async updateIntegrationField(id: string, field: Partial<any>): Promise<any> {
    const [updated] = await db.update(integrationFields)
      .set({ ...field, updatedAt: new Date() })
      .where(eq(integrationFields.id, id))
      .returning();
    return updated;
  }

  async deleteIntegrationField(id: string): Promise<void> {
    await db.delete(jobIntegrationValues)
      .where(eq(jobIntegrationValues.integrationFieldId, id));
    await db.delete(integrationFields)
      .where(eq(integrationFields.id, id));
  }

  // Job integration values operations
  async getJobIntegrationValues(jobId: string): Promise<any[]> {
    return await db.select({
      id: jobIntegrationValues.id,
      jobId: jobIntegrationValues.jobId,
      integrationFieldId: jobIntegrationValues.integrationFieldId,
      checkboxValue: jobIntegrationValues.checkboxValue,
      textValue: jobIntegrationValues.textValue,
      dateValue: jobIntegrationValues.dateValue,
      field: {
        id: integrationFields.id,
        name: integrationFields.name,
        fieldType: integrationFields.fieldType,
        color: integrationFields.color,
        displayOrder: integrationFields.displayOrder,
      },
    })
    .from(jobIntegrationValues)
    .innerJoin(integrationFields, eq(jobIntegrationValues.integrationFieldId, integrationFields.id))
    .where(eq(jobIntegrationValues.jobId, jobId))
    .orderBy(integrationFields.displayOrder);
  }

  async upsertJobIntegrationValue(jobId: string, integrationFieldId: string, value: { checkboxValue?: boolean; textValue?: string; dateValue?: Date | null }): Promise<any> {
    const existing = await db.select().from(jobIntegrationValues)
      .where(and(eq(jobIntegrationValues.jobId, jobId), eq(jobIntegrationValues.integrationFieldId, integrationFieldId)));
    
    if (existing.length > 0) {
      const [updated] = await db.update(jobIntegrationValues)
        .set({ ...value, updatedAt: new Date() })
        .where(eq(jobIntegrationValues.id, existing[0].id))
        .returning();
      return updated;
    } else {
      const [created] = await db.insert(jobIntegrationValues)
        .values({ jobId, integrationFieldId, ...value })
        .returning();
      return created;
    }
  }

  // Job Status operations
  async getJobStatuses(includeInactive = false, organizationId?: string | null): Promise<any[]> {
    // CRITICAL: Enforce multi-tenancy
    if (organizationId === undefined) {
      throw new Error("getJobStatuses() requires explicit organizationId");
    }
    
    if (organizationId === null) {
      // Super Admin: all statuses
      if (includeInactive) {
        return await db.select().from(jobStatuses).orderBy(jobStatuses.displayOrder, jobStatuses.label);
      }
      return await db.select().from(jobStatuses).where(eq(jobStatuses.isActive, true)).orderBy(jobStatuses.displayOrder, jobStatuses.label);
    }
    
    // Organization: filter by organizationId OR null (shared statuses)
    if (includeInactive) {
      return await db.select().from(jobStatuses)
        .where(or(
          eq(jobStatuses.organizationId, organizationId),
          isNull(jobStatuses.organizationId)
        ))
        .orderBy(jobStatuses.displayOrder, jobStatuses.label);
    }
    return await db.select().from(jobStatuses)
      .where(and(
        eq(jobStatuses.isActive, true),
        or(
          eq(jobStatuses.organizationId, organizationId),
          isNull(jobStatuses.organizationId)
        )
      ))
      .orderBy(jobStatuses.displayOrder, jobStatuses.label);
  }

  async getJobStatus(id: string): Promise<any | undefined> {
    const [jobStatus] = await db.select().from(jobStatuses).where(eq(jobStatuses.id, id));
    return jobStatus;
  }

  async createJobStatus(jobStatus: any): Promise<any> {
    const [newJobStatus] = await db.insert(jobStatuses).values(jobStatus).returning();
    
    // Automatically create permissions for all roles when a new status is created
    const allRoles: ('admin' | 'hr_manager' | 'recruiter' | 'interviewer' | 'viewer' | 'approver' | 'manager')[] = 
      ['admin', 'hr_manager', 'recruiter', 'interviewer', 'viewer', 'approver', 'manager'];
    
    // Create permissions for each role
    // Admin gets full access (view + edit), others get view-only by default
    const permissionsToCreate = allRoles.map(role => ({
      role,
      jobStatusId: newJobStatus.id,
      canView: true, // All roles can view by default
      canEdit: role === 'admin', // Only admin can edit by default
    }));
    
    await db.insert(roleJobStatusPermissions).values(permissionsToCreate);
    
    console.log(`✅ Auto-created ${allRoles.length} role permissions for new job status: ${newJobStatus.label}`);
    
    return newJobStatus;
  }

  async updateJobStatus(id: string, jobStatus: Partial<any>): Promise<any> {
    const [updatedJobStatus] = await db
      .update(jobStatuses)
      .set({ ...jobStatus, updatedAt: new Date() })
      .where(eq(jobStatuses.id, id))
      .returning();
    return updatedJobStatus;
  }

  async deleteJobStatus(id: string): Promise<void> {
    // First delete related role permissions
    await db.delete(roleJobStatusPermissions)
      .where(eq(roleJobStatusPermissions.jobStatusId, id));
    // Then delete the job status
    await db.delete(jobStatuses)
      .where(eq(jobStatuses.id, id));
  }

  // Status Notification Settings operations
  async getStatusNotificationSettings(organizationId?: string | null): Promise<any[]> {
    // MULTI-TENANCY: Filter by organizationId through jobStatuses
    // null = super admin sees all, specific UUID = filter by org
    // undefined = error (should never happen)
    if (organizationId === undefined) {
      throw new Error('getStatusNotificationSettings: organizationId is required (use null for super admin)');
    }
    
    let statusesQuery;
    if (organizationId === null) {
      // Super admin: see all statuses
      statusesQuery = db.select().from(jobStatuses).where(eq(jobStatuses.isActive, true)).orderBy(jobStatuses.displayOrder, jobStatuses.label);
    } else {
      // Specific organization: filter by organizationId (including shared statuses with null organizationId)
      statusesQuery = db.select().from(jobStatuses).where(
        and(
          eq(jobStatuses.isActive, true),
          or(eq(jobStatuses.organizationId, organizationId), isNull(jobStatuses.organizationId))
        )
      ).orderBy(jobStatuses.displayOrder, jobStatuses.label);
    }
    
    const statuses = await statusesQuery;
    const settings = await db.select().from(statusNotificationSettings);
    
    // Map each status with its notification setting (or default if not found)
    return statuses.map(status => {
      const setting = settings.find(s => s.statusId === status.id);
      return {
        ...status,
        emailNotificationEnabled: setting?.emailNotificationEnabled || false,
        whatsappNotificationEnabled: setting?.whatsappNotificationEnabled || false,
        notificationSettingId: setting?.id || null,
      };
    });
  }

  async upsertStatusNotificationSetting(statusId: string, emailNotificationEnabled?: boolean, whatsappNotificationEnabled?: boolean): Promise<any> {
    // Check if setting already exists
    const [existing] = await db
      .select()
      .from(statusNotificationSettings)
      .where(eq(statusNotificationSettings.statusId, statusId));

    const updateData: any = { updatedAt: new Date() };
    if (emailNotificationEnabled !== undefined) {
      updateData.emailNotificationEnabled = emailNotificationEnabled;
    }
    if (whatsappNotificationEnabled !== undefined) {
      updateData.whatsappNotificationEnabled = whatsappNotificationEnabled;
    }

    if (existing) {
      // Update existing setting
      const [updated] = await db
        .update(statusNotificationSettings)
        .set(updateData)
        .where(eq(statusNotificationSettings.statusId, statusId))
        .returning();
      return updated;
    } else {
      // Create new setting
      const [created] = await db
        .insert(statusNotificationSettings)
        .values({ 
          statusId, 
          emailNotificationEnabled: emailNotificationEnabled || false,
          whatsappNotificationEnabled: whatsappNotificationEnabled || false
        })
        .returning();
      return created;
    }
  }

  // Integration Settings operations
  async getIntegrationSettings(integrationType?: string): Promise<IntegrationSetting[]> {
    if (integrationType) {
      return await db
        .select()
        .from(integrationSettings)
        .where(eq(integrationSettings.integrationType, integrationType))
        .orderBy(integrationSettings.configKey);
    }
    return await db.select().from(integrationSettings).orderBy(integrationSettings.integrationType, integrationSettings.configKey);
  }

  async upsertIntegrationSetting(integrationType: string, configKey: string, configValue: string): Promise<IntegrationSetting> {
    // Check if setting already exists
    const [existing] = await db
      .select()
      .from(integrationSettings)
      .where(
        and(
          eq(integrationSettings.integrationType, integrationType),
          eq(integrationSettings.configKey, configKey)
        )
      );

    if (existing) {
      // Update existing setting
      const [updated] = await db
        .update(integrationSettings)
        .set({ configValue, updatedAt: new Date() })
        .where(eq(integrationSettings.id, existing.id))
        .returning();
      return updated;
    } else {
      // Create new setting
      const [created] = await db
        .insert(integrationSettings)
        .values({ integrationType, configKey, configValue })
        .returning();
      return created;
    }
  }

  async deleteIntegrationSetting(id: string): Promise<void> {
    await db.delete(integrationSettings).where(eq(integrationSettings.id, id));
  }

  // Benefit operations
  async getBenefits(includeInactive = false, organizationId?: string | null): Promise<any[]> {
    // CRITICAL: Enforce multi-tenancy
    if (organizationId === undefined) {
      throw new Error("getBenefits() requires explicit organizationId");
    }
    
    if (organizationId === null) {
      // Super Admin: all benefits
      if (includeInactive) {
        return await db.select().from(benefits).orderBy(benefits.name);
      }
      return await db.select().from(benefits).where(eq(benefits.isActive, true)).orderBy(benefits.name);
    }
    
    // Organization: filter by organizationId
    if (includeInactive) {
      return await db.select().from(benefits)
        .where(eq(benefits.organizationId, organizationId))
        .orderBy(benefits.name);
    }
    return await db.select().from(benefits)
      .where(and(
        eq(benefits.isActive, true),
        eq(benefits.organizationId, organizationId)
      ))
      .orderBy(benefits.name);
  }

  async getBenefit(id: string): Promise<any | undefined> {
    const [benefit] = await db.select().from(benefits).where(eq(benefits.id, id));
    return benefit;
  }

  async createBenefit(benefit: any): Promise<any> {
    const [newBenefit] = await db.insert(benefits).values(benefit).returning();
    return newBenefit;
  }

  async updateBenefit(id: string, benefit: Partial<any>): Promise<any> {
    const [updatedBenefit] = await db
      .update(benefits)
      .set({ ...benefit, updatedAt: new Date() })
      .where(eq(benefits.id, id))
      .returning();
    return updatedBenefit;
  }

  async deleteBenefit(id: string): Promise<void> {
    await db.update(benefits)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(benefits.id, id));
  }

  // Candidate operations
  async getCandidates(organizationId?: string | null): Promise<Candidate[]> {
    const conditions: any[] = [];
    if (organizationId) {
      conditions.push(eq(candidates.organizationId, organizationId));
    }
    return await db.select().from(candidates).where(conditions.length > 0 ? and(...conditions) : undefined).orderBy(desc(candidates.createdAt));
  }

  async getCandidate(id: string): Promise<Candidate | undefined> {
    const [candidate] = await db.select().from(candidates).where(eq(candidates.id, id));
    return candidate;
  }

  async getCandidateByEmail(email: string): Promise<Candidate | undefined> {
    const [candidate] = await db.select().from(candidates).where(eq(candidates.email, email));
    return candidate;
  }

  async createCandidate(candidate: InsertCandidate): Promise<Candidate> {
    const [newCandidate] = await db.insert(candidates).values(candidate).returning();
    return newCandidate;
  }

  async updateCandidate(id: string, candidate: Partial<InsertCandidate>): Promise<Candidate> {
    const [updatedCandidate] = await db
      .update(candidates)
      .set(candidate)
      .where(eq(candidates.id, id))
      .returning();
    return updatedCandidate;
  }

  async deleteCandidate(id: string): Promise<void> {
    await db.delete(candidates).where(eq(candidates.id, id));
  }

  // Job operations
  async getJobs(limit = 50, offset = 0, search?: string, status?: string, companyId?: string, professionId?: string, recruiterId?: string, organizationId?: string | null, workPosition?: string): Promise<JobWithDetails[]> {
    let baseQuery = db
      .select({
        id: jobs.id,
        jobCode: jobs.jobCode,
        title: jobs.title,
        professionId: jobs.professionId,
        description: jobs.description,
        requirements: jobs.requirements,
        companyId: jobs.companyId,
        costCenterId: jobs.costCenterId,
        divisionId: jobs.divisionId,
        recruiterId: jobs.recruiterId,
        department: jobs.department,
        location: jobs.location,
        contractType: jobs.contractType,
        salaryMin: jobs.salaryMin,

        status: jobs.status,
        createdBy: jobs.createdBy,
        expiresAt: jobs.expiresAt,
        createdAt: jobs.createdAt,
        updatedAt: jobs.updatedAt,
        completedAt: jobs.completedAt,
        startDate: jobs.startDate,
        admissionDate: jobs.admissionDate,
        hiredCandidateId: jobs.hiredCandidateId,
        createdWithIrregularity: jobs.createdWithIrregularity,
        experienceTime: jobs.experienceTime,
        hasNR: jobs.hasNR,
        nrTypes: jobs.nrTypes,
        requiresCNH: jobs.requiresCNH,
        cnhCategories: jobs.cnhCategories,
        requiresCourse: jobs.requiresCourse,
        courseDescription: jobs.courseDescription,
        hasMealVoucher: jobs.hasMealVoucher,
        mealVoucherValue: jobs.mealVoucherValue,
        hasFoodVoucher: jobs.hasFoodVoucher,
        foodVoucherValue: jobs.foodVoucherValue,
        hasTransportVoucher: jobs.hasTransportVoucher,
        transportVoucherValue: jobs.transportVoucherValue,
        hasHealthInsurance: jobs.hasHealthInsurance,
        hasBasicBasketVA: jobs.hasBasicBasketVA,
        basicBasketVAValue: jobs.basicBasketVAValue,
        hasChartered: jobs.hasChartered,
        hasOnSiteMeal: jobs.hasOnSiteMeal,
        jobType: jobs.jobType,
        integrationDone: jobs.integrationDone,
        purchaseOrder: jobs.purchaseOrder,
        profession: {
          id: professions.id,
          name: professions.name,
          description: professions.description,
          category: professions.category,
          isActive: professions.isActive,
          createdAt: professions.createdAt,
          updatedAt: professions.updatedAt,
        },
        company: {
          id: companies.id,
          name: companies.name,
          description: companies.description,
          website: companies.website,
          logo: companies.logo,
          createdAt: companies.createdAt,
          updatedAt: companies.updatedAt,
        },
        client: {
          id: clients.id,
          name: clients.name,
        },
        division: {
          id: divisions.id,
          name: divisions.name,
        },
        costCenter: {
          id: costCenters.id,
          name: costCenters.name,
          code: costCenters.code,
        },
        recruiter: {
          id: sql<string>`recruiter_users.id`,
          firstName: sql<string>`recruiter_users.first_name`,
          lastName: sql<string>`recruiter_users.last_name`,
          email: sql<string>`recruiter_users.email`,
        },
        creator: {
          id: sql<string>`creator_users.id`,
          firstName: sql<string>`creator_users.first_name`,
          lastName: sql<string>`creator_users.last_name`,
          email: sql<string>`creator_users.email`,
        },
        manager: {
          id: sql<string>`COALESCE(job_manager_users.id, division_manager_users.id)`,
          firstName: sql<string>`COALESCE(job_manager_users.first_name, division_manager_users.first_name)`,
          lastName: sql<string>`COALESCE(job_manager_users.last_name, division_manager_users.last_name)`,
          email: sql<string>`COALESCE(job_manager_users.email, division_manager_users.email)`,
        },
        applicationsCount: count(applications.id),
        hasDpCandidate: sql<boolean>`COALESCE(SUM(CASE WHEN kanban_stages.name = 'DP' OR kanban_stages.name = 'Departamento Pessoal' THEN 1 ELSE 0 END), 0) > 0`,
        selectedCandidateName: sql<string | null>`MAX(CASE WHEN kanban_stages.is_selected_stage = true THEN candidates.name ELSE NULL END)`,
        selectedCandidateId: sql<string | null>`MAX(CASE WHEN kanban_stages.is_selected_stage = true THEN candidates.id ELSE NULL END)`,
      })
      .from(jobs)
      .leftJoin(professions, eq(jobs.professionId, professions.id))
      .leftJoin(companies, eq(jobs.companyId, companies.id))
      .leftJoin(clients, eq(jobs.clientId, clients.id))
      .leftJoin(sql`users as recruiter_users`, eq(jobs.recruiterId, sql`recruiter_users.id`))
      .leftJoin(sql`users as creator_users`, eq(jobs.createdBy, sql`creator_users.id`))
      .leftJoin(sql`users as job_manager_users`, eq(jobs.managerId, sql`job_manager_users.id`))
      .leftJoin(divisions, eq(jobs.divisionId, divisions.id))
      .leftJoin(sql`users as division_manager_users`, eq(divisions.managerId, sql`division_manager_users.id`))
      .leftJoin(applications, eq(jobs.id, applications.jobId))
      .leftJoin(candidates, eq(applications.candidateId, candidates.id))
      .leftJoin(kanbanStages, eq(applications.kanbanStageId, kanbanStages.id))
      .leftJoin(jobStatuses, and(eq(jobs.status, jobStatuses.key), eq(jobs.organizationId, jobStatuses.organizationId)))
      .leftJoin(costCenters, eq(jobs.costCenterId, costCenters.id))
      .groupBy(
        jobs.id, 
        professions.id, 
        companies.id, 
        clients.id,
        divisions.id,
        divisions.name,
        sql`recruiter_users.id`,
        sql`recruiter_users.first_name`,
        sql`recruiter_users.last_name`,
        sql`recruiter_users.email`,
        sql`creator_users.id`,
        sql`creator_users.first_name`,
        sql`creator_users.last_name`,
        sql`creator_users.email`,
        sql`job_manager_users.id`,
        sql`job_manager_users.first_name`,
        sql`job_manager_users.last_name`,
        sql`job_manager_users.email`,
        sql`division_manager_users.id`,
        sql`division_manager_users.first_name`,
        sql`division_manager_users.last_name`,
        sql`division_manager_users.email`,
        costCenters.id,
        costCenters.name,
        costCenters.code
      );

    const whereConditions = [];

    // Note: Vagas com approvalStatus='pending' DEVEM aparecer na lista de vagas
    // com status "Aguardando Aprovação" para que o criador possa acompanhar

    // Filter by organization using jobs.organizationId (not companies.organizationId)
    if (organizationId !== undefined) {
      whereConditions.push(eq(jobs.organizationId, organizationId));
    }

    if (search) {
      whereConditions.push(
        or(
          ilike(jobs.jobCode, `%${search}%`),
          ilike(jobs.title, `%${search}%`),
          ilike(jobs.location, `%${search}%`),
          ilike(jobs.department, `%${search}%`),
          ilike(jobs.status, `%${search}%`),
          ilike(jobs.purchaseOrder, `%${search}%`),
          ilike(professions.name, `%${search}%`),
          ilike(professions.category, `%${search}%`),
          ilike(companies.name, `%${search}%`),
          ilike(clients.name, `%${search}%`),
          ilike(divisions.name, `%${search}%`),
          sql`recruiter_users.first_name ILIKE ${'%' + search + '%'}`,
          sql`recruiter_users.last_name ILIKE ${'%' + search + '%'}`,
          sql`CONCAT(recruiter_users.first_name, ' ', recruiter_users.last_name) ILIKE ${'%' + search + '%'}`,
          sql`creator_users.first_name ILIKE ${'%' + search + '%'}`,
          sql`creator_users.last_name ILIKE ${'%' + search + '%'}`,
          sql`CONCAT(creator_users.first_name, ' ', creator_users.last_name) ILIKE ${'%' + search + '%'}`,
          sql`COALESCE(job_manager_users.first_name, division_manager_users.first_name) ILIKE ${'%' + search + '%'}`,
          sql`COALESCE(job_manager_users.last_name, division_manager_users.last_name) ILIKE ${'%' + search + '%'}`,
          ilike(candidates.name, `%${search}%`)
        )
      );
    }

    if (status) {
      whereConditions.push(eq(jobs.status, status));
    }

    if (companyId) {
      whereConditions.push(eq(jobs.companyId, companyId));
    }

    if (professionId) {
      whereConditions.push(eq(jobs.professionId, professionId));
    }

    if (recruiterId) {
      whereConditions.push(eq(jobs.recruiterId, recruiterId));
    }

    if (workPosition) {
      whereConditions.push(eq(professions.name, workPosition));
    }

    if (whereConditions.length > 0) {
      baseQuery = baseQuery.where(and(...whereConditions));
    }

    const result = await baseQuery
      .orderBy(desc(jobs.createdAt))
      .limit(limit)
      .offset(offset);

    return result.map(row => ({
      ...row,
      company: row.company?.id ? row.company : undefined,
      recruiter: row.recruiter?.id ? row.recruiter : undefined,
      creator: row.creator?.id ? row.creator : undefined,
      manager: row.manager?.id ? row.manager : undefined,
    }));
  }

  async getJobsCount(search?: string, status?: string, companyId?: string, professionId?: string, recruiterId?: string, organizationId?: string | null, workPosition?: string): Promise<number> {
    const whereConditions = [];

    if (organizationId !== undefined) {
      whereConditions.push(eq(jobs.organizationId, organizationId));
    }

    if (search) {
      whereConditions.push(
        or(
          ilike(jobs.jobCode, `%${search}%`),
          ilike(jobs.title, `%${search}%`),
          ilike(jobs.location, `%${search}%`),
          ilike(jobs.department, `%${search}%`),
          ilike(jobs.status, `%${search}%`),
          ilike(jobs.purchaseOrder, `%${search}%`),
          ilike(professions.name, `%${search}%`),
          ilike(professions.category, `%${search}%`),
          ilike(companies.name, `%${search}%`),
          ilike(clients.name, `%${search}%`),
          ilike(divisions.name, `%${search}%`),
          sql`recruiter_users.first_name ILIKE ${'%' + search + '%'}`,
          sql`recruiter_users.last_name ILIKE ${'%' + search + '%'}`,
          sql`CONCAT(recruiter_users.first_name, ' ', recruiter_users.last_name) ILIKE ${'%' + search + '%'}`,
          ilike(candidates.name, `%${search}%`)
        )
      );
    }

    if (status) {
      whereConditions.push(eq(jobs.status, status));
    }

    if (companyId) {
      whereConditions.push(eq(jobs.companyId, companyId));
    }

    if (professionId) {
      whereConditions.push(eq(jobs.professionId, professionId));
    }

    if (recruiterId) {
      whereConditions.push(eq(jobs.recruiterId, recruiterId));
    }

    if (workPosition) {
      whereConditions.push(eq(professions.name, workPosition));
    }

    let baseQuery = db
      .select({ count: sql<number>`COUNT(DISTINCT ${jobs.id})` })
      .from(jobs)
      .leftJoin(professions, eq(jobs.professionId, professions.id))
      .leftJoin(companies, eq(jobs.companyId, companies.id))
      .leftJoin(clients, eq(jobs.clientId, clients.id))
      .leftJoin(divisions, eq(jobs.divisionId, divisions.id))
      .leftJoin(sql`users as recruiter_users`, eq(jobs.recruiterId, sql`recruiter_users.id`))
      .leftJoin(applications, eq(jobs.id, applications.jobId))
      .leftJoin(candidates, eq(applications.candidateId, candidates.id));

    if (whereConditions.length > 0) {
      baseQuery = baseQuery.where(and(...whereConditions));
    }

    const [result] = await baseQuery;
    return result?.count ?? 0;
  }

  async getJob(id: string): Promise<JobWithDetails | undefined> {
    const [job] = await db
      .select({
        id: jobs.id,
        organizationId: jobs.organizationId,
        jobCode: jobs.jobCode,
        title: jobs.title,
        professionId: jobs.professionId,
        description: jobs.description,
        requirements: jobs.requirements,
        companyId: jobs.companyId,
        costCenterId: jobs.costCenterId,
        recruiterId: jobs.recruiterId,
        department: jobs.department,
        location: jobs.location,
        contractType: jobs.contractType,
        salaryMin: jobs.salaryMin,
        admissionDate: jobs.admissionDate,
        hiredCandidateId: jobs.hiredCandidateId,
        status: jobs.status,
        createdBy: jobs.createdBy,
        expiresAt: jobs.expiresAt,
        createdAt: jobs.createdAt,
        updatedAt: jobs.updatedAt,
        completedAt: jobs.completedAt,
        clientId: jobs.clientId,
        openingReason: jobs.openingReason,
        replacementEmployeeName: jobs.replacementEmployeeName,
        terminationDate: jobs.terminationDate,
        terminationReasonId: jobs.terminationReasonId,
        terminationReasonName: sql<string>`termination_reasons.name`,
        openingDate: jobs.openingDate,
        startDate: jobs.startDate,
        vacancyQuantity: jobs.vacancyQuantity,
        gender: jobs.gender,
        ageRangeMin: jobs.ageRangeMin,
        ageRangeMax: jobs.ageRangeMax,
        specifications: jobs.specifications,
        workScaleId: jobs.workScaleId,
        workHours: jobs.workHours,
        experienceTime: jobs.experienceTime,
        bonus: jobs.bonus,
        hasHazardPay: jobs.hasHazardPay,
        unhealthinessLevel: jobs.unhealthinessLevel,
        jobType: jobs.jobType,
        notes: jobs.notes,
        approvalStatus: jobs.approvalStatus,
        approvedBy: jobs.approvedBy,
        approvedAt: jobs.approvedAt,
        divisionId: jobs.divisionId,
        managerId: jobs.managerId,
        slaDeadline: jobs.slaDeadline,
        currentApprovalStep: jobs.currentApprovalStep,
        approvalWorkflowId: jobs.approvalWorkflowId,
        attachmentUrl: jobs.attachmentUrl,
        attachmentName: jobs.attachmentName,
        hasNR: jobs.hasNR,
        nrTypes: jobs.nrTypes,
        requiresCNH: jobs.requiresCNH,
        cnhCategories: jobs.cnhCategories,
        requiresCourse: jobs.requiresCourse,
        courseDescription: jobs.courseDescription,
        hasMealVoucher: jobs.hasMealVoucher,
        mealVoucherValue: jobs.mealVoucherValue,
        hasFoodVoucher: jobs.hasFoodVoucher,
        foodVoucherValue: jobs.foodVoucherValue,
        hasTransportVoucher: jobs.hasTransportVoucher,
        transportVoucherValue: jobs.transportVoucherValue,
        hasHealthInsurance: jobs.hasHealthInsurance,
        hasBasicBasketVA: jobs.hasBasicBasketVA,
        basicBasketVAValue: jobs.basicBasketVAValue,
        hasChartered: jobs.hasChartered,
        hasOnSiteMeal: jobs.hasOnSiteMeal,
        purchaseOrder: jobs.purchaseOrder,
        profession: {
          id: professions.id,
          name: professions.name,
          description: professions.description,
          category: professions.category,
          isActive: professions.isActive,
          createdAt: professions.createdAt,
          updatedAt: professions.updatedAt,
        },
        company: {
          id: companies.id,
          name: companies.name,
          description: companies.description,
          website: companies.website,
          logo: companies.logo,
          createdAt: companies.createdAt,
          updatedAt: companies.updatedAt,
        },
        client: {
          id: clients.id,
          name: clients.name,
        },
        recruiter: {
          id: sql<string>`recruiter_users.id`,
          firstName: sql<string>`recruiter_users.first_name`,
          lastName: sql<string>`recruiter_users.last_name`,
          email: sql<string>`recruiter_users.email`,
        },
        creator: {
          id: sql<string>`creator_users.id`,
          firstName: sql<string>`creator_users.first_name`,
          lastName: sql<string>`creator_users.last_name`,
          email: sql<string>`creator_users.email`,
        },
        manager: {
          id: sql<string>`COALESCE(job_manager_users.id, division_manager_users.id)`,
          firstName: sql<string>`COALESCE(job_manager_users.first_name, division_manager_users.first_name)`,
          lastName: sql<string>`COALESCE(job_manager_users.last_name, division_manager_users.last_name)`,
          email: sql<string>`COALESCE(job_manager_users.email, division_manager_users.email)`,
        },
        approver: {
          id: sql<string>`approver_users.id`,
          firstName: sql<string>`approver_users.first_name`,
          lastName: sql<string>`approver_users.last_name`,
          email: sql<string>`approver_users.email`,
        },
        costCenter: {
          id: costCenters.id,
          name: costCenters.name,
          code: costCenters.code,
          companyId: costCenters.companyId,
          budget: costCenters.budget,
          createdAt: costCenters.createdAt,
          updatedAt: costCenters.updatedAt,
        },
      })
      .from(jobs)
      .leftJoin(professions, eq(jobs.professionId, professions.id))
      .leftJoin(companies, eq(jobs.companyId, companies.id))
      .leftJoin(clients, eq(jobs.clientId, clients.id))
      .leftJoin(sql`users as recruiter_users`, eq(jobs.recruiterId, sql`recruiter_users.id`))
      .leftJoin(sql`users as creator_users`, eq(jobs.createdBy, sql`creator_users.id`))
      .leftJoin(sql`users as job_manager_users`, eq(jobs.managerId, sql`job_manager_users.id`))
      .leftJoin(divisions, eq(jobs.divisionId, divisions.id))
      .leftJoin(sql`users as division_manager_users`, eq(divisions.managerId, sql`division_manager_users.id`))
      .leftJoin(sql`users as approver_users`, eq(jobs.approvedBy, sql`approver_users.id`))
      .leftJoin(costCenters, eq(jobs.costCenterId, costCenters.id))
      .leftJoin(terminationReasons, eq(jobs.terminationReasonId, terminationReasons.id))
      .where(eq(jobs.id, id));

    if (!job) return undefined;

    const jobApplications = await this.getApplicationsByJob(id);
    
    // Get approval history for this job
    const approvalHistory = await db
      .select({
        id: jobApprovalHistory.id,
        stepName: jobApprovalHistory.stepName,
        stepOrder: jobApprovalHistory.stepOrder,
        status: jobApprovalHistory.status,
        approvedBy: jobApprovalHistory.approvedBy,
        approvedAt: jobApprovalHistory.approvedAt,
        approvedBy2: jobApprovalHistory.approvedBy2,
        approvedAt2: jobApprovalHistory.approvedAt2,
        comments: jobApprovalHistory.comments,
        createdAt: jobApprovalHistory.createdAt,
        approver1FirstName: sql<string>`approver1.first_name`,
        approver1LastName: sql<string>`approver1.last_name`,
        approver2FirstName: sql<string>`approver2.first_name`,
        approver2LastName: sql<string>`approver2.last_name`,
      })
      .from(jobApprovalHistory)
      .leftJoin(sql`users as approver1`, eq(jobApprovalHistory.approvedBy, sql`approver1.id`))
      .leftJoin(sql`users as approver2`, eq(jobApprovalHistory.approvedBy2, sql`approver2.id`))
      .where(eq(jobApprovalHistory.jobId, id))
      .orderBy(jobApprovalHistory.stepOrder);

    return {
      ...job,
      profession: job.profession?.id ? job.profession : undefined,
      company: job.company?.id ? job.company : undefined,
      client: job.client?.id ? job.client : undefined,
      recruiter: job.recruiter?.id ? job.recruiter : undefined,
      creator: job.creator?.id ? job.creator : undefined,
      manager: job.manager?.id ? job.manager : undefined,
      approver: job.approver?.id ? job.approver : undefined,
      costCenter: job.costCenter?.id ? job.costCenter : undefined,
      applications: jobApplications,
      applicationsCount: jobApplications.length,
      approvalHistory,
    };
  }

  async createJob(job: InsertJob): Promise<Job> {
    // Use purchaseOrder as jobCode if provided (SG3 integration uses PO as job identifier)
    let jobCode = job.jobCode;
    
    if (!jobCode && job.purchaseOrder) {
      jobCode = job.purchaseOrder;
    }
    
    if (!jobCode && job.clientId) {
      // Get client to extract first 3 letters of name
      const [client] = await db
        .select()
        .from(clients)
        .where(eq(clients.id, job.clientId))
        .limit(1);
      
      if (client) {
        // Extract first 3 letters from client name, uppercase, remove special chars
        const clientPrefix = client.name
          .replace(/[^a-zA-Z]/g, '') // Remove special characters
          .substring(0, 3)
          .toUpperCase();
        
        // Find the highest job code for this client prefix
        const existingJobs = await db
          .select({ jobCode: jobs.jobCode })
          .from(jobs)
          .where(sql`${jobs.jobCode} LIKE ${clientPrefix + '%'}`)
          .orderBy(sql`${jobs.jobCode} DESC`)
          .limit(1);
        
        let counter = 1;
        if (existingJobs.length > 0 && existingJobs[0].jobCode) {
          // Extract the number from the last job code (e.g., "AER005" -> 5)
          const lastNumber = parseInt(existingJobs[0].jobCode.substring(3), 10);
          if (!isNaN(lastNumber)) {
            counter = lastNumber + 1;
          }
        }
        
        // Format: CLIENT_PREFIX + 3-digit number (e.g., "AER001", "AER002")
        jobCode = `${clientPrefix}${String(counter).padStart(3, '0')}`;
      }
    }
    
    // Fallback to old format if no client
    if (!jobCode) {
      const result = await db.execute(sql`SELECT nextval('job_code_seq') as code`);
      const counter = (result.rows[0] as any).code;
      jobCode = `VG${String(counter).padStart(3, '0')}`;
    }
    
    const [newJob] = await db.insert(jobs).values({ ...job, jobCode }).returning();
    return newJob;
  }

  async updateJob(id: string, job: Partial<InsertJob>): Promise<Job> {
    const updateData: any = { ...job, updatedAt: new Date() };
    if (job.purchaseOrder && !job.jobCode) {
      updateData.jobCode = job.purchaseOrder;
    }
    const [updatedJob] = await db
      .update(jobs)
      .set(updateData)
      .where(eq(jobs.id, id))
      .returning();
    return updatedJob;
  }

  async deleteJob(id: string): Promise<void> {
    // Delete related records first to avoid foreign key constraint violations
    
    // Delete applications and their related records
    const jobApplications = await db
      .select({ id: applications.id })
      .from(applications)
      .where(eq(applications.jobId, id));
    
    for (const app of jobApplications) {
      // Delete interviews related to this application
      await db.delete(interviews).where(eq(interviews.applicationId, app.id));
      
      // Delete stage progress related to this application
      await db.delete(applicationStageProgress).where(eq(applicationStageProgress.applicationId, app.id));
    }
    
    // Delete all applications for this job
    await db.delete(applications).where(eq(applications.jobId, id));
    
    // Delete selection stages
    await db.delete(selectionStages).where(eq(selectionStages.jobId, id));
    
    // Finally, delete the job (jobBenefits, jobApprovalHistory, and jobStatusHistory will cascade)
    await db.delete(jobs).where(eq(jobs.id, id));
  }

  async completeJob(id: string): Promise<Job> {
    const [completed] = await db
      .update(jobs)
      .set({ 
        completedAt: new Date(),
        status: 'concluida',
        updatedAt: new Date()
      })
      .where(eq(jobs.id, id))
      .returning();
    return completed;
  }

  // Job status history operations
  async createJobStatusHistory(history: { jobId: string; previousStatus?: string; newStatus: string; changedBy?: string }): Promise<void> {
    // Only set changedBy if the user exists in the database
    let validChangedBy = null;
    if (history.changedBy) {
      const user = await db.select().from(users).where(eq(users.id, history.changedBy)).limit(1);
      if (user.length > 0) {
        validChangedBy = history.changedBy;
      }
    }
    
    await db.insert(jobStatusHistory).values({
      jobId: history.jobId,
      previousStatus: history.previousStatus || null,
      newStatus: history.newStatus,
      changedBy: validChangedBy,
    });
  }

  async getJobStatusHistory(jobId: string): Promise<Array<{ id: string; previousStatus: string | null; newStatus: string; changedBy: string | null; changedAt: Date; changerName: string | null; changerEmail: string | null; reason: string | null }>> {
    const history = await db
      .select({
        id: jobStatusHistory.id,
        previousStatus: jobStatusHistory.previousStatus,
        newStatus: jobStatusHistory.newStatus,
        changedBy: jobStatusHistory.changedBy,
        changedAt: jobStatusHistory.changedAt,
        changerName: sql<string>`COALESCE(${users.firstName} || ' ' || ${users.lastName}, ${users.email})`.as('changerName'),
        changerEmail: users.email,
        reason: jobStatusHistory.reason,
      })
      .from(jobStatusHistory)
      .leftJoin(users, eq(jobStatusHistory.changedBy, users.id))
      .where(eq(jobStatusHistory.jobId, jobId))
      .orderBy(desc(jobStatusHistory.changedAt));

    return history;
  }

  // Application operations
  async getApplicationsByJob(jobId: string): Promise<Application[]> {
    return await db
      .select()
      .from(applications)
      .where(eq(applications.jobId, jobId))
      .orderBy(desc(applications.appliedAt));
  }

  async getApplicationsWithCandidates(jobId: string): Promise<any[]> {
    const result = await db
      .select({
        id: applications.id,
        jobId: applications.jobId,
        candidateId: applications.candidateId,
        status: applications.status,
        kanbanStageId: applications.kanbanStageId,
        appliedAt: applications.appliedAt,
        updatedAt: applications.updatedAt,
        candidateName: candidates.name,
        candidateEmail: candidates.email,
        candidatePhone: candidates.phone,
        candidateDocument: candidates.document,
        candidateBirthDate: candidates.birthDate,
        candidateLinkedin: candidates.linkedinUrl,
        kanbanStageName: kanbanStages.name,
        kanbanStageColor: kanbanStages.color,
      })
      .from(applications)
      .leftJoin(candidates, eq(applications.candidateId, candidates.id))
      .leftJoin(kanbanStages, eq(applications.kanbanStageId, kanbanStages.id))
      .where(eq(applications.jobId, jobId))
      .orderBy(desc(applications.appliedAt));

    return result.map(row => ({
      id: row.id,
      jobId: row.jobId,
      candidateId: row.candidateId,
      status: row.status,
      kanbanStageId: row.kanbanStageId,
      appliedAt: row.appliedAt,
      updatedAt: row.updatedAt,
      candidate: {
        id: row.candidateId,
        name: row.candidateName,
        email: row.candidateEmail,
        phone: row.candidatePhone,
        document: row.candidateDocument,
        cpf: row.candidateDocument,
        birthDate: row.candidateBirthDate,
        linkedinUrl: row.candidateLinkedin,
      },
      kanbanStage: row.kanbanStageId ? {
        id: row.kanbanStageId,
        name: row.kanbanStageName,
        color: row.kanbanStageColor,
      } : null,
    }));
  }

  async createApplication(application: InsertApplication): Promise<Application> {
    const [newApplication] = await db.insert(applications).values(application).returning();
    return newApplication;
  }

  async updateApplicationStatus(id: string, status: string): Promise<Application> {
    const [updatedApplication] = await db
      .update(applications)
      .set({ status })
      .where(eq(applications.id, id))
      .returning();
    return updatedApplication;
  }

  async getApplicationWithDetails(id: string): Promise<ApplicationWithDetails | undefined> {
    const [application] = await db
      .select()
      .from(applications)
      .where(eq(applications.id, id));
    
    if (!application) return undefined;

    // Get job details
    const job = await this.getJob(application.jobId!);
    
    // Get interviews
    const applicationInterviews = await this.getInterviewsByApplication(id);
    
    // Get stage progress
    const stageProgress = await this.getApplicationProgress(id);
    
    return {
      ...application,
      job,
      interviews: applicationInterviews,
      stageProgress,
    };
  }

  async updateApplication(id: string, application: Partial<InsertApplication>): Promise<Application> {
    const [updatedApplication] = await db
      .update(applications)
      .set({ ...application, updatedAt: new Date() })
      .where(eq(applications.id, id))
      .returning();
    return updatedApplication;
  }

  async deleteApplication(id: string): Promise<void> {
    await db.delete(applications).where(eq(applications.id, id));
  }

  async getApplicationsWithJobDetails(organizationId?: string | null): Promise<any[]> {
    // MULTI-TENANCY: Filter by organizationId through jobs table
    // null = super admin sees all, specific UUID = filter by org
    // undefined = error (should never happen)
    if (organizationId === undefined) {
      throw new Error('getApplicationsWithJobDetails: organizationId is required (use null for super admin)');
    }
    
    let query = db
      .select({
        id: applications.id,
        jobId: applications.jobId,
        candidateId: applications.candidateId,
        coverLetter: applications.coverLetter,
        status: applications.status,
        currentStage: applications.currentStage,
        kanbanStageId: applications.kanbanStageId,
        appliedAt: applications.appliedAt,
        notes: applications.notes,
        asoDate: applications.asoDate,
        admissionDate: applications.admissionDate,
        integrationDate: applications.integrationDate,
        candidate: {
          id: candidates.id,
          name: candidates.name,
          email: candidates.email,
          phone: candidates.phone,
          document: candidates.document,
          birthDate: candidates.birthDate,
          city: candidates.city,
          state: candidates.state,
          desiredSalary: candidates.desiredSalary,
        },
        job: {
          id: jobs.id,
          professionId: jobs.professionId,
          organizationId: jobs.organizationId,
          profession: {
            id: professions.id,
            name: professions.name,
          },
          company: {
            id: companies.id,
            name: companies.name,
          },
        },
      })
      .from(applications)
      .leftJoin(candidates, eq(applications.candidateId, candidates.id))
      .leftJoin(jobs, eq(applications.jobId, jobs.id))
      .leftJoin(professions, eq(jobs.professionId, professions.id))
      .leftJoin(companies, eq(jobs.companyId, companies.id));
    
    // Apply organization filter if not super admin
    if (organizationId !== null) {
      query = query.where(eq(jobs.organizationId, organizationId));
    }
    
    const result = await query.orderBy(desc(applications.appliedAt));

    return result.map(row => ({
      ...row,
      candidate: row.candidate?.id ? {
        ...row.candidate,
        cpf: row.candidate.document,
      } : undefined,
      job: row.job?.id ? {
        ...row.job,
        profession: row.job.profession?.id ? row.job.profession : undefined,
        company: row.job.company?.id ? row.job.company : undefined,
      } : undefined,
    }));
  }

  // Selection Stages operations
  async getSelectionStagesByJob(jobId: string): Promise<SelectionStage[]> {
    return await db
      .select()
      .from(selectionStages)
      .where(eq(selectionStages.jobId, jobId))
      .orderBy(selectionStages.order);
  }

  async createSelectionStage(stage: InsertSelectionStage): Promise<SelectionStage> {
    const [newStage] = await db.insert(selectionStages).values(stage).returning();
    return newStage;
  }

  async updateSelectionStage(id: string, stage: Partial<InsertSelectionStage>): Promise<SelectionStage> {
    const [updatedStage] = await db
      .update(selectionStages)
      .set(stage)
      .where(eq(selectionStages.id, id))
      .returning();
    return updatedStage;
  }

  async deleteSelectionStage(id: string): Promise<void> {
    await db.delete(selectionStages).where(eq(selectionStages.id, id));
  }

  async setupDefaultSelectionStages(jobId: string): Promise<void> {
    const defaultStages = [
      {
        jobId,
        name: "Application Review",
        description: "Initial screening of application documents",
        order: 1,
        isRequired: true,
        passingScore: 60,
      },
      {
        jobId,
        name: "Phone Screening",
        description: "Brief phone interview to assess basic fit",
        order: 2,
        isRequired: true,
        passingScore: 70,
      },
      {
        jobId,
        name: "Technical Interview",
        description: "Technical skills assessment",
        order: 3,
        isRequired: true,
        passingScore: 75,
      },
      {
        jobId,
        name: "Final Interview",
        description: "Final interview with hiring manager",
        order: 4,
        isRequired: true,
        passingScore: 80,
      },
    ];

    // Only create if no stages exist
    const existingStages = await this.getSelectionStagesByJob(jobId);
    if (existingStages.length === 0) {
      for (const stage of defaultStages) {
        await this.createSelectionStage(stage);
      }
    }
  }

  // Interview operations
  async getInterviewsByApplication(applicationId: string): Promise<InterviewWithDetails[]> {
    const result = await db
      .select({
        interview: interviews,
        interviewer: users,
        stage: selectionStages,
        application: applications,
        candidate: candidates,
      })
      .from(interviews)
      .leftJoin(users, eq(interviews.interviewerId, users.id))
      .leftJoin(selectionStages, eq(interviews.stageId, selectionStages.id))
      .leftJoin(applications, eq(interviews.applicationId, applications.id))
      .leftJoin(candidates, eq(applications.candidateId, candidates.id))
      .where(eq(interviews.applicationId, applicationId))
      .orderBy(interviews.scheduledAt);

    return result.map(row => ({
      ...row.interview,
      interviewer: row.interviewer || undefined,
      stage: row.stage || undefined,
      application: row.application || undefined,
      candidate: row.candidate ? {
        name: row.candidate.name,
        email: row.candidate.email,
        jobTitle: "Candidate",
      } : undefined,
    }));
  }

  async getInterviewWithDetails(id: string): Promise<InterviewWithDetails | undefined> {
    const result = await db
      .select({
        interview: interviews,
        interviewer: users,
        stage: selectionStages,
        application: applications,
        candidate: candidates,
      })
      .from(interviews)
      .leftJoin(users, eq(interviews.interviewerId, users.id))
      .leftJoin(selectionStages, eq(interviews.stageId, selectionStages.id))
      .leftJoin(applications, eq(interviews.applicationId, applications.id))
      .leftJoin(candidates, eq(applications.candidateId, candidates.id))
      .where(eq(interviews.id, id));

    if (result.length === 0) return undefined;

    const row = result[0];
    const criteria = await this.getInterviewCriteria(id);

    return {
      ...row.interview,
      interviewer: row.interviewer || undefined,
      stage: row.stage || undefined,
      application: row.application || undefined,
      criteria,
      candidate: row.candidate ? {
        name: row.candidate.name,
        email: row.candidate.email,
        jobTitle: "Candidate",
      } : undefined,
    };
  }

  async getUpcomingInterviews(interviewerId?: string): Promise<InterviewWithDetails[]> {
    let query = db
      .select({
        interview: interviews,
        interviewer: users,
        stage: selectionStages,
        application: applications,
        candidate: candidates,
      })
      .from(interviews)
      .leftJoin(users, eq(interviews.interviewerId, users.id))
      .leftJoin(selectionStages, eq(interviews.stageId, selectionStages.id))
      .leftJoin(applications, eq(interviews.applicationId, applications.id))
      .leftJoin(candidates, eq(applications.candidateId, candidates.id))
      .where(and(
        sql`${interviews.scheduledAt} >= NOW()`,
        eq(interviews.status, "scheduled")
      ));

    if (interviewerId) {
      query = query.where(and(
        sql`${interviews.scheduledAt} >= NOW()`,
        eq(interviews.status, "scheduled"),
        eq(interviews.interviewerId, interviewerId)
      ));
    }

    const result = await query.orderBy(interviews.scheduledAt);

    return result.map(row => ({
      ...row.interview,
      interviewer: row.interviewer || undefined,
      stage: row.stage || undefined,
      application: row.application || undefined,
      candidate: row.candidate ? {
        name: row.candidate.name,
        email: row.candidate.email,
        jobTitle: "Candidate",
      } : undefined,
    }));
  }

  async createInterview(interview: InsertInterview): Promise<Interview> {
    const [newInterview] = await db.insert(interviews).values(interview).returning();
    return newInterview;
  }

  async updateInterview(id: string, interview: Partial<InsertInterview>): Promise<Interview> {
    const [updatedInterview] = await db
      .update(interviews)
      .set({ ...interview, updatedAt: new Date() })
      .where(eq(interviews.id, id))
      .returning();
    return updatedInterview;
  }

  async deleteInterview(id: string): Promise<void> {
    await db.delete(interviews).where(eq(interviews.id, id));
  }

  // Interview Criteria operations
  async getInterviewCriteria(interviewId: string): Promise<InterviewCriteria[]> {
    return await db
      .select()
      .from(interviewCriteria)
      .where(eq(interviewCriteria.interviewId, interviewId));
  }

  async createInterviewCriteria(criteria: InsertInterviewCriteria): Promise<InterviewCriteria> {
    const [newCriteria] = await db.insert(interviewCriteria).values(criteria).returning();
    return newCriteria;
  }

  async updateInterviewCriteria(id: string, criteria: Partial<InsertInterviewCriteria>): Promise<InterviewCriteria> {
    const [updatedCriteria] = await db
      .update(interviewCriteria)
      .set(criteria)
      .where(eq(interviewCriteria.id, id))
      .returning();
    return updatedCriteria;
  }

  // Application Stage Progress operations
  async getApplicationProgress(applicationId: string): Promise<ApplicationStageProgress[]> {
    return await db
      .select()
      .from(applicationStageProgress)
      .where(eq(applicationStageProgress.applicationId, applicationId))
      .orderBy(applicationStageProgress.createdAt);
  }

  async createStageProgress(progress: InsertApplicationStageProgress): Promise<ApplicationStageProgress> {
    const [newProgress] = await db.insert(applicationStageProgress).values(progress).returning();
    return newProgress;
  }

  async updateStageProgress(id: string, progress: Partial<InsertApplicationStageProgress>): Promise<ApplicationStageProgress> {
    const [updatedProgress] = await db
      .update(applicationStageProgress)
      .set({ ...progress, updatedAt: new Date() })
      .where(eq(applicationStageProgress.id, id))
      .returning();
    return updatedProgress;
  }

  async advanceApplicationStage(applicationId: string, stageId: string, score: number, feedback?: string): Promise<void> {
    // Update current stage progress
    await this.createStageProgress({
      applicationId,
      stageId,
      status: "completed",
      score,
      feedback,
      completedAt: new Date(),
    });

    // Update application's current stage and overall score
    await this.updateApplication(applicationId, {
      currentStage: stageId,
      overallScore: score,
      updatedAt: new Date(),
    });
  }

  // Analytics operations
  async getDashboardMetrics(organizationId: string | null, dateFrom?: string, dateTo?: string, companyIds?: string[], divisionIds?: string[], recruiterIds?: string[], jobTypes?: string[], openingReasons?: string[], statuses?: string[], dashClientIds?: string[]): Promise<{
    totalJobs: number;
    activeJobs: number;
    closedJobs: number;
    totalApplications: number;
    totalCompanies: number;
    openJobsCurrentMonth: number;
  }> {
    const conditions = [];
    
    // MULTI-TENANCY: Always filter by organizationId
    if (organizationId) {
      conditions.push(eq(jobs.organizationId, organizationId));
    }
    
    if (dateFrom) {
      conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) >= ${dateFrom}::date`);
    }
    if (dateTo) {
      conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) <= ${dateTo}::date`);
    }
    if (companyIds && companyIds.length > 0) {
      conditions.push(inArray(jobs.companyId, companyIds));
    }
    if (divisionIds && divisionIds.length > 0) {
      conditions.push(inArray(jobs.divisionId, divisionIds));
    }
    if (recruiterIds && recruiterIds.length > 0) {
      conditions.push(inArray(jobs.recruiterId, recruiterIds));
    }
    if (jobTypes && jobTypes.length > 0) {
      conditions.push(inArray(jobs.contractType, jobTypes));
    }
    if (openingReasons && openingReasons.length > 0) {
      conditions.push(inArray(jobs.openingReason, openingReasons));
    }
    if (statuses && statuses.length > 0) {
      conditions.push(inArray(jobs.status, statuses));
    }
    if (dashClientIds && dashClientIds.length > 0) {
      conditions.push(inArray(jobs.clientId, dashClientIds));
    }

    let totalJobsQuery = db.select({ count: count() }).from(jobs);
    if (conditions.length > 0) {
      totalJobsQuery = totalJobsQuery.where(and(...conditions));
    }

    // Vagas ativas: todas as vagas EXCETO as com status final (is_final=true)
    // Buscar status finais dinamicamente da tabela job_statuses
    const orgFinalStatuses = await db.select({ key: jobStatuses.key })
      .from(jobStatuses)
      .where(and(
        eq(jobStatuses.isFinal, true),
        organizationId ? eq(jobStatuses.organizationId, organizationId) : undefined
      ));
    const finalStatusKeys = orgFinalStatuses.map(s => s.key);
    
    let activeJobsQuery;
    if (finalStatusKeys.length > 0) {
      activeJobsQuery = db.select({ count: count() }).from(jobs).where(
        conditions.length > 0
          ? and(notInArray(jobs.status, finalStatusKeys), ...conditions)
          : notInArray(jobs.status, finalStatusKeys)
      );
    } else {
      activeJobsQuery = db.select({ count: count() }).from(jobs);
      if (conditions.length > 0) {
        activeJobsQuery = activeJobsQuery.where(and(...conditions));
      }
    }

    // Vagas fechadas: status finais
    let closedJobsQuery;
    if (finalStatusKeys.length > 0) {
      closedJobsQuery = db.select({ count: count() }).from(jobs).where(
        conditions.length > 0
          ? and(inArray(jobs.status, finalStatusKeys), ...conditions)
          : inArray(jobs.status, finalStatusKeys)
      );
    } else {
      closedJobsQuery = db.select({ count: count() }).from(jobs).where(sql`1=0`);
    }
    
    // Count open jobs (vagas abertas no mês) - aplica todos os filtros
    const openJobsConditions = [];
    // MULTI-TENANCY for open jobs
    if (organizationId) {
      openJobsConditions.push(eq(jobs.organizationId, organizationId));
    }
    if (dateFrom) {
      openJobsConditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) >= ${dateFrom}::date`);
    }
    if (dateTo) {
      openJobsConditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) <= ${dateTo}::date`);
    }
    if (companyIds && companyIds.length > 0) {
      openJobsConditions.push(inArray(jobs.companyId, companyIds));
    }
    if (divisionIds && divisionIds.length > 0) {
      openJobsConditions.push(inArray(jobs.divisionId, divisionIds));
    }
    if (recruiterIds && recruiterIds.length > 0) {
      openJobsConditions.push(inArray(jobs.recruiterId, recruiterIds));
    }
    if (jobTypes && jobTypes.length > 0) {
      openJobsConditions.push(inArray(jobs.contractType, jobTypes));
    }
    if (openingReasons && openingReasons.length > 0) {
      openJobsConditions.push(inArray(jobs.openingReason, openingReasons));
    }
    if (statuses && statuses.length > 0) {
      openJobsConditions.push(inArray(jobs.status, statuses));
    }
    if (dashClientIds && dashClientIds.length > 0) {
      openJobsConditions.push(inArray(jobs.clientId, dashClientIds));
    }
    
    let openJobsQuery = db.select({ count: count() }).from(jobs);
    if (openJobsConditions.length > 0) {
      openJobsQuery = openJobsQuery.where(and(...openJobsConditions));
    }
    const [openJobsCurrentMonthResult] = await openJobsQuery;
    
    const [totalJobsResult] = await totalJobsQuery;
    const [activeJobsResult] = await activeJobsQuery;
    const [closedJobsResult] = await closedJobsQuery;
    
    // MULTI-TENANCY: Count applications only from organization's jobs
    const appConditions: any[] = [or(
      isNull(jobs.approvalStatus),
      ne(jobs.approvalStatus, 'pending')
    )];
    if (organizationId) {
      appConditions.push(eq(jobs.organizationId, organizationId));
    }
    const [totalApplicationsResult] = await db
      .select({ count: count() })
      .from(applications)
      .leftJoin(jobs, eq(applications.jobId, jobs.id))
      .where(and(...appConditions));
    
    // MULTI-TENANCY: Count companies in organization
    const companyConditions: any[] = [];
    if (organizationId) {
      companyConditions.push(eq(companies.organizationId, organizationId));
    }
    let companiesQuery = db.select({ count: count() }).from(companies);
    if (companyConditions.length > 0) {
      companiesQuery = companiesQuery.where(and(...companyConditions));
    }
    const [totalCompaniesResult] = await companiesQuery;

    return {
      totalJobs: totalJobsResult.count,
      activeJobs: activeJobsResult.count,
      closedJobs: closedJobsResult.count,
      totalApplications: totalApplicationsResult.count,
      totalCompanies: totalCompaniesResult.count,
      openJobsCurrentMonth: openJobsCurrentMonthResult.count,
    };
  }

  async getJobsByStatus(organizationId: string | null, dateFrom?: string, dateTo?: string, companyIds?: string[], divisionIds?: string[], recruiterIds?: string[], jobTypes?: string[], openingReasons?: string[], statuses?: string[], dashClientIds?: string[]): Promise<Array<{ status: string; statusKey: string; color: string; count: number; displayOrder: number }>> {
    const conditions: any[] = [];
    
    // MULTI-TENANCY: Always filter by organizationId
    if (organizationId) {
      conditions.push(eq(jobs.organizationId, organizationId));
    }
    
    if (dateFrom) {
      conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) >= ${dateFrom}::date`);
    }
    if (dateTo) {
      conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) <= ${dateTo}::date`);
    }
    if (companyIds && companyIds.length > 0) {
      conditions.push(inArray(jobs.companyId, companyIds));
    }
    if (divisionIds && divisionIds.length > 0) {
      conditions.push(inArray(jobs.divisionId, divisionIds));
    }
    if (recruiterIds && recruiterIds.length > 0) {
      conditions.push(inArray(jobs.recruiterId, recruiterIds));
    }
    if (jobTypes && jobTypes.length > 0) {
      conditions.push(inArray(jobs.contractType, jobTypes));
    }
    if (openingReasons && openingReasons.length > 0) {
      conditions.push(inArray(jobs.openingReason, openingReasons));
    }
    if (statuses && statuses.length > 0) {
      conditions.push(inArray(jobs.status, statuses));
    }
    if (dashClientIds && dashClientIds.length > 0) {
      conditions.push(inArray(jobs.clientId, dashClientIds));
    }

    let query = db
      .select({
        status: jobStatuses.label,
        statusKey: jobStatuses.key,
        color: jobStatuses.color,
        displayOrder: jobStatuses.displayOrder,
        count: count(),
      })
      .from(jobs)
      .leftJoin(jobStatuses, and(eq(jobs.status, jobStatuses.key), eq(jobs.organizationId, jobStatuses.organizationId)));
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    
    const result = await query
      .groupBy(jobStatuses.label, jobStatuses.key, jobStatuses.color, jobStatuses.displayOrder)
      .orderBy(jobStatuses.displayOrder);
    
    return result.map(row => ({
      status: row.status || 'Sem Status',
      statusKey: row.statusKey || '',
      color: row.color || '#6b7280',
      count: row.count,
      displayOrder: row.displayOrder || 999
    }));
  }

  async getApplicationsByMonth(organizationId: string | null): Promise<Array<{ month: string; count: number }>> {
    // MULTI-TENANCY: Filter applications by organization's jobs
    const conditions: any[] = [
      sql`${applications.appliedAt} >= NOW() - INTERVAL '12 months'`
    ];
    if (organizationId) {
      conditions.push(eq(jobs.organizationId, organizationId));
    }
    
    return await db
      .select({
        month: sql<string>`TO_CHAR(${applications.appliedAt}, 'YYYY-MM')`,
        count: count(),
      })
      .from(applications)
      .leftJoin(jobs, eq(applications.jobId, jobs.id))
      .where(and(...conditions))
      .groupBy(sql`TO_CHAR(${applications.appliedAt}, 'YYYY-MM')`)
      .orderBy(sql`TO_CHAR(${applications.appliedAt}, 'YYYY-MM')`);
  }

  async getOpenJobsByMonth(organizationId: string | null): Promise<Array<{ month: string; count: number }>> {
    // MULTI-TENANCY: Filter by organizationId
    const conditions: any[] = [
      sql`${jobs.createdAt} >= NOW() - INTERVAL '12 months'`
    ];
    if (organizationId) {
      conditions.push(eq(jobs.organizationId, organizationId));
    }
    
    return await db
      .select({
        month: sql<string>`TO_CHAR(COALESCE(${jobs.openingDate}, ${jobs.createdAt}), 'YYYY-MM')`,
        count: count(),
      })
      .from(jobs)
      .where(and(...conditions))
      .groupBy(sql`TO_CHAR(COALESCE(${jobs.openingDate}, ${jobs.createdAt}), 'YYYY-MM')`)
      .orderBy(sql`TO_CHAR(COALESCE(${jobs.openingDate}, ${jobs.createdAt}), 'YYYY-MM')`);
  }

  async getJobsByCreator(organizationId: string | null, dateFrom?: string, dateTo?: string, companyIds?: string[], divisionIds?: string[], recruiterIds?: string[], jobTypes?: string[], openingReasons?: string[], dashClientIds?: string[]): Promise<Array<{ creatorId: string; creatorName: string; count: number; rejectedCount: number }>> {
    const conditions: any[] = [
      notInArray(jobs.status, ['reprovada', 'cancelado', 'cancelada'])
    ];
    
    // MULTI-TENANCY: Filter by organizationId
    if (organizationId) {
      conditions.push(eq(jobs.organizationId, organizationId));
    }
    
    if (dateFrom) {
      conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) >= ${dateFrom}::date`);
    }
    if (dateTo) {
      conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) <= ${dateTo}::date`);
    }
    if (companyIds && companyIds.length > 0) {
      conditions.push(inArray(jobs.companyId, companyIds));
    }
    if (divisionIds && divisionIds.length > 0) {
      conditions.push(inArray(jobs.divisionId, divisionIds));
    }
    if (recruiterIds && recruiterIds.length > 0) {
      conditions.push(inArray(jobs.recruiterId, recruiterIds));
    }
    if (jobTypes && jobTypes.length > 0) {
      conditions.push(inArray(jobs.contractType, jobTypes));
    }
    if (openingReasons && openingReasons.length > 0) {
      conditions.push(inArray(jobs.openingReason, openingReasons));
    }
    if (dashClientIds && dashClientIds.length > 0) {
      conditions.push(inArray(jobs.clientId, dashClientIds));
    }
    
    const result = await db
      .select({
        creatorId: jobs.recruiterId,
        creatorName: sql<string>`COALESCE(${users.firstName} || ' ' || ${users.lastName}, ${users.email})`,
        count: count(),
        rejectedCount: sql<number>`0`,
      })
      .from(jobs)
      .leftJoin(users, eq(jobs.recruiterId, users.id))
      .where(and(isNotNull(jobs.recruiterId), ...conditions))
      .groupBy(jobs.recruiterId, users.firstName, users.lastName, users.email)
      .orderBy(desc(count()));
    
    return result.map(row => ({
      creatorId: row.creatorId || '',
      creatorName: row.creatorName || 'Não atribuído',
      count: row.count,
      rejectedCount: 0
    }));
  }

  async getAllJobsByCreator(organizationId: string | null, dateFrom?: string, dateTo?: string, companyIds?: string[], divisionIds?: string[], recruiterIds?: string[], jobTypes?: string[], openingReasons?: string[], dashClientIds?: string[]): Promise<Array<{ creatorId: string; creatorName: string; count: number }>> {
    const conditions: any[] = [
      notInArray(jobs.status, ['reprovada', 'cancelado', 'cancelada'])
    ];
    
    // MULTI-TENANCY: Filter by organizationId
    if (organizationId) {
      conditions.push(eq(jobs.organizationId, organizationId));
    }
    
    if (dateFrom) {
      conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) >= ${dateFrom}::date`);
    }
    if (dateTo) {
      conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) <= ${dateTo}::date`);
    }
    if (companyIds && companyIds.length > 0) {
      conditions.push(inArray(jobs.companyId, companyIds));
    }
    if (divisionIds && divisionIds.length > 0) {
      conditions.push(inArray(jobs.divisionId, divisionIds));
    }
    if (recruiterIds && recruiterIds.length > 0) {
      conditions.push(inArray(jobs.recruiterId, recruiterIds));
    }
    if (jobTypes && jobTypes.length > 0) {
      conditions.push(inArray(jobs.contractType, jobTypes));
    }
    if (openingReasons && openingReasons.length > 0) {
      conditions.push(inArray(jobs.openingReason, openingReasons));
    }
    if (dashClientIds && dashClientIds.length > 0) {
      conditions.push(inArray(jobs.clientId, dashClientIds));
    }
    
    const result = await db
      .select({
        creatorId: jobs.recruiterId,
        creatorName: sql<string>`COALESCE(${users.firstName} || ' ' || ${users.lastName}, ${users.email})`,
        count: count(),
      })
      .from(jobs)
      .leftJoin(users, eq(jobs.recruiterId, users.id))
      .where(and(isNotNull(jobs.recruiterId), ...(conditions.length > 0 ? conditions : [])))
      .groupBy(jobs.recruiterId, users.firstName, users.lastName, users.email)
      .orderBy(desc(count()));
    
    return result.map(row => ({
      creatorId: row.creatorId || '',
      creatorName: row.creatorName || 'Sem criador',
      count: row.count
    }));
  }

  async getRecruitersStatusMatrix(organizationId: string | null, dateFrom?: string, dateTo?: string, companyIds?: string[], divisionIds?: string[]): Promise<{
    statuses: Array<{ key: string; label: string; color: string }>;
    recruiters: Array<{ recruiterId: string; recruiterName: string; statusCounts: Record<string, number>; total: number }>;
  }> {
    const conditions: any[] = [];
    
    if (organizationId) {
      conditions.push(eq(jobs.organizationId, organizationId));
    }
    
    if (dateFrom) {
      conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) >= ${dateFrom}::date`);
    }
    if (dateTo) {
      conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) <= ${dateTo}::date`);
    }
    if (companyIds && companyIds.length > 0) {
      conditions.push(inArray(jobs.companyId, companyIds));
    }
    if (divisionIds && divisionIds.length > 0) {
      conditions.push(inArray(jobs.divisionId, divisionIds));
    }
    
    const statusConditions: any[] = [eq(jobStatuses.isActive, true)];
    if (organizationId) {
      statusConditions.push(or(eq(jobStatuses.organizationId, organizationId), isNull(jobStatuses.organizationId)));
    }
    const statusList = await db
      .select({
        key: jobStatuses.key,
        label: jobStatuses.label,
        color: jobStatuses.color,
        displayOrder: jobStatuses.displayOrder,
      })
      .from(jobStatuses)
      .where(and(...statusConditions))
      .orderBy(jobStatuses.displayOrder);
    
    const recruiterConditions: any[] = [eq(users.role, 'recruiter')];
    if (organizationId) {
      recruiterConditions.push(eq(users.organizationId, organizationId));
    }
    const recruitersList = await db
      .select({
        id: users.id,
        name: sql<string>`COALESCE(${users.firstName} || ' ' || ${users.lastName}, ${users.email})`,
      })
      .from(users)
      .where(and(...recruiterConditions))
      .orderBy(users.firstName, users.lastName);
    
    // Get job counts per recruiter per status
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const jobCounts = await db
      .select({
        recruiterId: jobs.recruiterId,
        status: jobs.status,
        count: count(),
      })
      .from(jobs)
      .where(whereClause ? and(isNotNull(jobs.recruiterId), whereClause) : isNotNull(jobs.recruiterId))
      .groupBy(jobs.recruiterId, jobs.status);
    
    const finalStatuses = ['concluida', 'cliente', 'fechada'];
    const slaConditions = [...conditions];
    slaConditions.push(isNotNull(jobs.recruiterId));
    slaConditions.push(inArray(jobs.status, finalStatuses));
    slaConditions.push(isNotNull(jobs.slaDeadline));
    
    const slaJobs = await db
      .select({
        recruiterId: jobs.recruiterId,
        slaDeadline: jobs.slaDeadline,
        updatedAt: jobs.updatedAt,
      })
      .from(jobs)
      .where(and(...slaConditions));
    
    const slaMap = new Map<string, { withinSla: number; outsideSla: number }>();
    for (const job of slaJobs) {
      if (!job.recruiterId) continue;
      if (!slaMap.has(job.recruiterId)) {
        slaMap.set(job.recruiterId, { withinSla: 0, outsideSla: 0 });
      }
      const entry = slaMap.get(job.recruiterId)!;
      const completedDate = job.updatedAt;
      if (completedDate && job.slaDeadline) {
        if (new Date(completedDate) <= new Date(job.slaDeadline)) {
          entry.withinSla++;
        } else {
          entry.outsideSla++;
        }
      }
    }
    
    // Build the matrix
    const recruiterMap = new Map<string, { recruiterId: string; recruiterName: string; statusCounts: Record<string, number>; withinSla: number; outsideSla: number; total: number }>();
    
    for (const recruiter of recruitersList) {
      const slaData = slaMap.get(recruiter.id) || { withinSla: 0, outsideSla: 0 };
      recruiterMap.set(recruiter.id, {
        recruiterId: recruiter.id,
        recruiterName: recruiter.name,
        statusCounts: {},
        withinSla: slaData.withinSla,
        outsideSla: slaData.outsideSla,
        total: 0
      });
    }
    
    for (const row of jobCounts) {
      if (row.recruiterId && recruiterMap.has(row.recruiterId)) {
        const recruiter = recruiterMap.get(row.recruiterId)!;
        recruiter.statusCounts[row.status] = row.count;
        recruiter.total += row.count;
      }
    }
    
    // Sort by total jobs descending
    const recruiters = Array.from(recruiterMap.values()).sort((a, b) => b.total - a.total);
    
    return {
      statuses: statusList.map(s => ({ key: s.key, label: s.label, color: s.color || '#6B7280' })),
      recruiters
    };
  }

  async getJobsByOpeningReason(organizationId: string | null, dateFrom?: string, dateTo?: string, companyIds?: string[], divisionIds?: string[], recruiterIds?: string[], jobTypes?: string[], dashClientIds?: string[]): Promise<Array<{ openingReason: string; label: string; count: number; color: string }>> {
    const conditions: any[] = [
      notInArray(jobs.status, ['cancelada', 'cancelado', 'reprovada'])
    ];
    
    if (organizationId) {
      conditions.push(eq(jobs.organizationId, organizationId));
    }
    
    if (dateFrom) {
      conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) >= ${dateFrom}::date`);
    }
    if (dateTo) {
      conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) <= ${dateTo}::date`);
    }
    if (companyIds && companyIds.length > 0) {
      conditions.push(inArray(jobs.companyId, companyIds));
    }
    if (divisionIds && divisionIds.length > 0) {
      conditions.push(inArray(jobs.divisionId, divisionIds));
    }
    if (recruiterIds && recruiterIds.length > 0) {
      conditions.push(inArray(jobs.recruiterId, recruiterIds));
    }
    if (jobTypes && jobTypes.length > 0) {
      conditions.push(inArray(jobs.contractType, jobTypes));
    }
    if (dashClientIds && dashClientIds.length > 0) {
      conditions.push(inArray(jobs.clientId, dashClientIds));
    }
    
    const result = await db
      .select({
        openingReason: sql<string | null>`${jobs.openingReason}::text`,
        count: count(),
      })
      .from(jobs)
      .where(and(...conditions))
      .groupBy(jobs.openingReason)
      .orderBy(desc(count()));
    
    const reasonLabels: Record<string, { label: string; color: string }> = {
      'substituicao': { label: 'Substituição', color: '#3B82F6' },
      'aumento_quadro': { label: 'Aumento de Quadro', color: '#10B981' },
      'nova_posicao': { label: 'Nova Posição', color: '#F59E0B' },
      'temporario': { label: 'Temporário', color: '#8B5CF6' },
      'projeto': { label: 'Projeto', color: '#EC4899' },
    };
    
    return result.map(row => ({
      openingReason: row.openingReason || 'nao_informado',
      label: row.openingReason ? (reasonLabels[row.openingReason]?.label || row.openingReason) : 'Não Informado',
      count: row.count,
      color: row.openingReason ? (reasonLabels[row.openingReason]?.color || '#6B7280') : '#9CA3AF'
    }));
  }

  async getJobsByCompany(organizationId: string | null, dateFrom?: string, dateTo?: string, companyIds?: string[], divisionIds?: string[], recruiterIds?: string[], jobTypes?: string[], openingReasons?: string[], dashClientIds?: string[]): Promise<Array<{ companyId: string; companyName: string; companyColor: string; count: number }>> {
    // Exclude canceled and rejected jobs
    const conditions: any[] = [
      notInArray(jobs.status, ['cancelada', 'cancelado', 'reprovada'])
    ];
    
    // MULTI-TENANCY: Filter by organizationId
    if (organizationId) {
      conditions.push(eq(jobs.organizationId, organizationId));
    }
    
    if (dateFrom) {
      conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) >= ${dateFrom}::date`);
    }
    if (dateTo) {
      conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) <= ${dateTo}::date`);
    }
    if (companyIds && companyIds.length > 0) {
      conditions.push(inArray(jobs.companyId, companyIds));
    }
    if (divisionIds && divisionIds.length > 0) {
      conditions.push(inArray(jobs.divisionId, divisionIds));
    }
    if (recruiterIds && recruiterIds.length > 0) {
      conditions.push(inArray(jobs.recruiterId, recruiterIds));
    }
    if (jobTypes && jobTypes.length > 0) {
      conditions.push(inArray(jobs.contractType, jobTypes));
    }
    if (openingReasons && openingReasons.length > 0) {
      conditions.push(inArray(jobs.openingReason, openingReasons));
    }
    if (dashClientIds && dashClientIds.length > 0) {
      conditions.push(inArray(jobs.clientId, dashClientIds));
    }
    
    const result = await db
      .select({
        companyId: jobs.companyId,
        companyName: companies.name,
        companyColor: companies.color,
        count: count(),
      })
      .from(jobs)
      .leftJoin(companies, eq(jobs.companyId, companies.id))
      .where(and(...conditions))
      .groupBy(jobs.companyId, companies.name, companies.color)
      .orderBy(desc(count()));
    
    return result.map(row => ({
      companyId: row.companyId || '',
      companyName: row.companyName || 'Sem empresa',
      companyColor: row.companyColor || '#10b981',
      count: row.count
    }));
  }

  async getJobsByWorkPosition(organizationId: string | null, dateFrom?: string, dateTo?: string, companyIds?: string[], divisionIds?: string[], recruiterIds?: string[], jobTypes?: string[], openingReasons?: string[], dashClientIds?: string[]): Promise<Array<{ workPosition: string; count: number }>> {
    const conditions: any[] = [
      notInArray(jobs.status, ['cancelada', 'cancelado']),
      isNotNull(jobs.professionId)
    ];
    
    // MULTI-TENANCY: Filter by organizationId
    if (organizationId) {
      conditions.push(eq(jobs.organizationId, organizationId));
    }
    
    if (dateFrom) {
      conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) >= ${dateFrom}::date`);
    }
    if (dateTo) {
      conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) <= ${dateTo}::date`);
    }
    if (companyIds && companyIds.length > 0) {
      conditions.push(inArray(jobs.companyId, companyIds));
    }
    if (divisionIds && divisionIds.length > 0) {
      conditions.push(inArray(jobs.divisionId, divisionIds));
    }
    if (recruiterIds && recruiterIds.length > 0) {
      conditions.push(inArray(jobs.recruiterId, recruiterIds));
    }
    if (jobTypes && jobTypes.length > 0) {
      conditions.push(inArray(jobs.contractType, jobTypes));
    }
    if (openingReasons && openingReasons.length > 0) {
      conditions.push(inArray(jobs.openingReason, openingReasons));
    }
    if (dashClientIds && dashClientIds.length > 0) {
      conditions.push(inArray(jobs.clientId, dashClientIds));
    }
    
    const result = await db
      .select({
        workPosition: professions.name,
        count: count(),
      })
      .from(jobs)
      .innerJoin(professions, eq(jobs.professionId, sql`${professions.id}::text`))
      .where(and(...conditions))
      .groupBy(professions.name)
      .orderBy(desc(count()))
      .limit(10);
    
    return result.map(row => ({
      workPosition: row.workPosition || 'Não especificado',
      count: row.count
    }));
  }

  async getJobsByCostCenter(organizationId: string | null, dateFrom?: string, dateTo?: string, companyIds?: string[], divisionIds?: string[], recruiterIds?: string[], jobTypes?: string[], openingReasons?: string[], dashClientIds?: string[]): Promise<Array<{ costCenterId: string; costCenterName: string; count: number }>> {
    const conditions: any[] = [
      notInArray(jobs.status, ['cancelada', 'cancelado']),
      isNotNull(jobs.costCenterId)
    ];
    
    // MULTI-TENANCY: Filter by organizationId
    if (organizationId) {
      conditions.push(eq(jobs.organizationId, organizationId));
    }
    
    if (dateFrom) {
      conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) >= ${dateFrom}::date`);
    }
    if (dateTo) {
      conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) <= ${dateTo}::date`);
    }
    if (companyIds && companyIds.length > 0) {
      conditions.push(inArray(jobs.companyId, companyIds));
    }
    if (divisionIds && divisionIds.length > 0) {
      conditions.push(inArray(jobs.divisionId, divisionIds));
    }
    if (recruiterIds && recruiterIds.length > 0) {
      conditions.push(inArray(jobs.recruiterId, recruiterIds));
    }
    if (jobTypes && jobTypes.length > 0) {
      conditions.push(inArray(jobs.contractType, jobTypes));
    }
    if (openingReasons && openingReasons.length > 0) {
      conditions.push(inArray(jobs.openingReason, openingReasons));
    }
    if (dashClientIds && dashClientIds.length > 0) {
      conditions.push(inArray(jobs.clientId, dashClientIds));
    }
    
    const result = await db
      .select({
        costCenterId: jobs.costCenterId,
        costCenterName: costCenters.name,
        count: count(),
      })
      .from(jobs)
      .leftJoin(costCenters, eq(jobs.costCenterId, costCenters.id))
      .where(and(...conditions))
      .groupBy(jobs.costCenterId, costCenters.name)
      .orderBy(desc(count()))
      .limit(10);
    
    return result.map(row => ({
      costCenterId: row.costCenterId || '',
      costCenterName: row.costCenterName || 'Sem centro de custo',
      count: row.count
    }));
  }

  async getJobsByClient(organizationId: string | null, dateFrom?: string, dateTo?: string, companyIds?: string[], divisionIds?: string[], recruiterIds?: string[], jobTypes?: string[], openingReasons?: string[], dashClientIds?: string[]): Promise<Array<{ clientId: string; clientName: string; count: number }>> {
    const conditions: any[] = [
      sql`${jobs.clientId} IS NOT NULL`,
      notInArray(jobs.status, ['cancelada', 'cancelado', 'reprovada'])
    ];
    
    // MULTI-TENANCY: Filter by organizationId
    if (organizationId) {
      conditions.push(eq(jobs.organizationId, organizationId));
    }
    
    if (dateFrom) {
      conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) >= ${dateFrom}::date`);
    }
    if (dateTo) {
      conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) <= ${dateTo}::date`);
    }
    if (companyIds && companyIds.length > 0) {
      conditions.push(inArray(jobs.companyId, companyIds));
    }
    if (divisionIds && divisionIds.length > 0) {
      conditions.push(inArray(jobs.divisionId, divisionIds));
    }
    if (recruiterIds && recruiterIds.length > 0) {
      conditions.push(inArray(jobs.recruiterId, recruiterIds));
    }
    if (jobTypes && jobTypes.length > 0) {
      conditions.push(inArray(jobs.contractType, jobTypes));
    }
    if (openingReasons && openingReasons.length > 0) {
      conditions.push(inArray(jobs.openingReason, openingReasons));
    }
    if (dashClientIds && dashClientIds.length > 0) {
      conditions.push(inArray(jobs.clientId, dashClientIds));
    }
    
    const result = await db
      .select({
        clientId: jobs.clientId,
        clientName: clients.name,
        count: count(),
      })
      .from(jobs)
      .leftJoin(clients, eq(jobs.clientId, clients.id))
      .where(and(...conditions))
      .groupBy(jobs.clientId, clients.name)
      .orderBy(desc(count()));
    
    return result.map(row => ({
      clientId: row.clientId || '',
      clientName: row.clientName || 'Sem cliente',
      count: row.count
    }));
  }

  async getJobsSLA(organizationId: string | null, dateFrom?: string, dateTo?: string, companyIds?: string[], divisionIds?: string[], recruiterIds?: string[], jobTypes?: string[], openingReasons?: string[], dashClientIds?: string[]): Promise<{ withinSLA: number; outsideSLA: number }> {
    const now = new Date();
    const DEFAULT_SLA_DAYS = 30;
    
    const conditions: any[] = [
      notInArray(jobs.status, ['cancelada', 'concluida', 'cancelado', 'cliente', 'fechada', 'reprovada'])
    ];
    
    if (organizationId) {
      conditions.push(eq(jobs.organizationId, organizationId));
    }
    
    if (dateFrom) {
      conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) >= ${dateFrom}::date`);
    }
    if (dateTo) {
      conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) <= ${dateTo}::date`);
    }
    if (companyIds && companyIds.length > 0) {
      conditions.push(inArray(jobs.companyId, companyIds));
    }
    if (divisionIds && divisionIds.length > 0) {
      conditions.push(inArray(jobs.divisionId, divisionIds));
    }
    if (recruiterIds && recruiterIds.length > 0) {
      conditions.push(inArray(jobs.recruiterId, recruiterIds));
    }
    if (jobTypes && jobTypes.length > 0) {
      conditions.push(inArray(jobs.contractType, jobTypes));
    }
    if (openingReasons && openingReasons.length > 0) {
      conditions.push(inArray(jobs.openingReason, openingReasons));
    }
    if (dashClientIds && dashClientIds.length > 0) {
      conditions.push(inArray(jobs.clientId, dashClientIds));
    }
    
    const query = db
      .select({
        slaDeadline: jobs.slaDeadline,
        openingDate: jobs.openingDate,
        createdAt: jobs.createdAt,
        approvedAt: jobs.approvedAt,
        approvalStatus: jobs.approvalStatus,
      })
      .from(jobs)
      .where(and(...conditions));
    
    const allJobs = await query;
    
    let withinSLA = 0;
    let outsideSLA = 0;
    
    allJobs.forEach(job => {
      if (job.slaDeadline) {
        const deadline = new Date(job.slaDeadline);
        if (now <= deadline) {
          withinSLA++;
        } else {
          outsideSLA++;
        }
      } else {
        const refDate = job.approvedAt || job.openingDate || job.createdAt;
        if (refDate) {
          const daysOpen = Math.floor((now.getTime() - new Date(refDate).getTime()) / 86400000);
          if (daysOpen <= DEFAULT_SLA_DAYS) {
            withinSLA++;
          } else {
            outsideSLA++;
          }
        }
      }
    });
    
    return { withinSLA, outsideSLA };
  }

  async getJobsProductivity(organizationId: string | null, dateFrom?: string, dateTo?: string, companyIds?: string[], divisionIds?: string[], recruiterIds?: string[], jobTypes?: string[], openingReasons?: string[], dashClientIds?: string[]): Promise<{ productive: number; unproductive: number }> {
    const conditions: any[] = [
      eq(jobStatuses.isFinal, false)
    ];
    
    // MULTI-TENANCY: Filter by organizationId
    if (organizationId) {
      conditions.push(eq(jobs.organizationId, organizationId));
    }
    
    if (dateFrom) {
      conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) >= ${dateFrom}::date`);
    }
    if (dateTo) {
      conditions.push(sql`COALESCE(${jobs.openingDate}, ${jobs.createdAt}) <= ${dateTo}::date`);
    }
    if (companyIds && companyIds.length > 0) {
      conditions.push(inArray(jobs.companyId, companyIds));
    }
    if (divisionIds && divisionIds.length > 0) {
      conditions.push(inArray(jobs.divisionId, divisionIds));
    }
    if (recruiterIds && recruiterIds.length > 0) {
      conditions.push(inArray(jobs.recruiterId, recruiterIds));
    }
    if (jobTypes && jobTypes.length > 0) {
      conditions.push(inArray(jobs.contractType, jobTypes));
    }
    if (openingReasons && openingReasons.length > 0) {
      conditions.push(inArray(jobs.openingReason, openingReasons));
    }
    if (dashClientIds && dashClientIds.length > 0) {
      conditions.push(inArray(jobs.clientId, dashClientIds));
    }
    
    const query = db
      .select({
        jobType: jobs.jobType,
      })
      .from(jobs)
      .innerJoin(jobStatuses, and(eq(jobs.status, jobStatuses.key), eq(jobs.organizationId, jobStatuses.organizationId)))
      .where(conditions.length > 0 ? and(...conditions) : undefined);
    
    const allJobs = await query;
    
    let productive = 0;
    let unproductive = 0;
    
    allJobs.forEach(job => {
      if (job.jobType === 'improdutiva') {
        unproductive++;
      } else {
        productive++;
      }
    });
    
    return { productive, unproductive };
  }

  async getJobsStatusSummary(organizationId: string | null, month?: string): Promise<Array<{ status: string; count: number }>> {
    const targetStatuses = ['aprovada', 'em_recrutamento', 'em_documentacao', 'closed'];
    
    const conditions: any[] = [sql`${jobs.status} IN ('aprovada', 'em_recrutamento', 'em_documentacao', 'closed')`];
    
    // MULTI-TENANCY: Filter by organizationId
    if (organizationId) {
      conditions.push(eq(jobs.organizationId, organizationId));
    }
    
    if (month) {
      conditions.push(sql`TO_CHAR(COALESCE(${jobs.openingDate}, ${jobs.createdAt}), 'YYYY-MM') = ${month}`);
    }
    
    const result = await db
      .select({
        status: jobs.status,
        count: count(),
      })
      .from(jobs)
      .where(and(...conditions))
      .groupBy(jobs.status);
    
    return result.map(row => ({
      status: row.status,
      count: row.count
    }));
  }

  // Selection process analytics
  async getSelectionProcessMetrics(companyId?: string, timeframe?: string, organizationId?: string | null): Promise<SelectionProcessMetrics> {
    const conditions: any[] = [];
    if (organizationId) {
      conditions.push(eq(jobs.organizationId, organizationId));
    }
    if (companyId) {
      conditions.push(eq(jobs.companyId, companyId));
    }

    let totalAppsQuery;
    if (conditions.length > 0) {
      totalAppsQuery = db.select({ count: count() }).from(applications).innerJoin(jobs, eq(applications.jobId, jobs.id)).where(and(...conditions));
    } else {
      totalAppsQuery = db.select({ count: count() }).from(applications);
    }
    const [totalAppsResult] = await totalAppsQuery;
    const statusDistribution = await this.getApplicationStatusDistribution(organizationId);
    const avgTimeToHire = await this.getAverageTimeToHire(companyId, organizationId);
    const conversionRates = await this.getConversionRates(companyId, organizationId);

    return {
      totalApplications: totalAppsResult.count,
      byStatus: statusDistribution,
      averageTimeToHire: avgTimeToHire,
      conversionRates,
    };
  }

  async getInterviewCalendar(interviewerId?: string): Promise<InterviewCalendarResponse> {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);

    // Upcoming interviews (future)
    const upcomingInterviews = await this.getUpcomingInterviews(interviewerId);

    // Today's interviews
    let todayQuery = db
      .select({
        interview: interviews,
        interviewer: users,
        stage: selectionStages,
        application: applications,
      })
      .from(interviews)
      .leftJoin(users, eq(interviews.interviewerId, users.id))
      .leftJoin(selectionStages, eq(interviews.stageId, selectionStages.id))
      .leftJoin(applications, eq(interviews.applicationId, applications.id))
      .where(and(
        sql`${interviews.scheduledAt} >= ${todayStart}`,
        sql`${interviews.scheduledAt} < ${todayEnd}`,
        eq(interviews.status, "scheduled")
      ));

    if (interviewerId) {
      todayQuery = todayQuery.where(and(
        sql`${interviews.scheduledAt} >= ${todayStart}`,
        sql`${interviews.scheduledAt} < ${todayEnd}`,
        eq(interviews.status, "scheduled"),
        eq(interviews.interviewerId, interviewerId)
      ));
    }

    const todayResult = await todayQuery.orderBy(interviews.scheduledAt);

    // Overdue interviews (past scheduled but still marked as scheduled)
    let overdueQuery = db
      .select({
        interview: interviews,
        interviewer: users,
        stage: selectionStages,
        application: applications,
      })
      .from(interviews)
      .leftJoin(users, eq(interviews.interviewerId, users.id))
      .leftJoin(selectionStages, eq(interviews.stageId, selectionStages.id))
      .leftJoin(applications, eq(interviews.applicationId, applications.id))
      .where(and(
        sql`${interviews.scheduledAt} < NOW()`,
        eq(interviews.status, "scheduled")
      ));

    if (interviewerId) {
      overdueQuery = overdueQuery.where(and(
        sql`${interviews.scheduledAt} < NOW()`,
        eq(interviews.status, "scheduled"),
        eq(interviews.interviewerId, interviewerId)
      ));
    }

    const overdueResult = await overdueQuery.orderBy(interviews.scheduledAt);

    const mapToDetails = (rows: any[]) => rows.map(row => ({
      ...row.interview,
      interviewer: row.interviewer,
      stage: row.stage,
      application: row.application,
      candidate: row.application ? {
        name: row.application.candidateName,
        email: row.application.candidateEmail,
        jobTitle: "Candidate",
      } : undefined,
    }));

    return {
      upcomingInterviews,
      todayInterviews: mapToDetails(todayResult),
      overdueInterviews: mapToDetails(overdueResult),
    };
  }

  async getApplicationStatusDistribution(organizationId?: string | null): Promise<Array<{ status: string; count: number }>> {
    let query;
    if (organizationId) {
      query = db
        .select({
          status: applications.status,
          count: count(),
        })
        .from(applications)
        .innerJoin(jobs, eq(applications.jobId, jobs.id))
        .where(eq(jobs.organizationId, organizationId))
        .groupBy(applications.status);
    } else {
      query = db
        .select({
          status: applications.status,
          count: count(),
        })
        .from(applications)
        .groupBy(applications.status);
    }
    const result = await query;
    
    return result.map(row => ({
      status: row.status || '',
      count: row.count
    }));
  }

  async getAverageTimeToHire(companyId?: string, organizationId?: string | null): Promise<number> {
    const conditions: any[] = [eq(applications.status, "hired")];
    const needsJoin = !!companyId || !!organizationId;
    if (organizationId) {
      conditions.push(eq(jobs.organizationId, organizationId));
    }
    if (companyId) {
      conditions.push(eq(jobs.companyId, companyId));
    }

    let query = db
      .select({
        appliedAt: applications.appliedAt,
        updatedAt: applications.updatedAt,
      })
      .from(applications);

    if (needsJoin) {
      query = query.innerJoin(jobs, eq(applications.jobId, jobs.id)).where(and(...conditions)) as any;
    } else {
      query = query.where(and(...conditions));
    }

    const hiredApplications = await query;
    
    if (hiredApplications.length === 0) return 0;

    const totalDays = hiredApplications.reduce((sum, app) => {
      const daysDiff = Math.floor((app.updatedAt!.getTime() - app.appliedAt!.getTime()) / (1000 * 60 * 60 * 24));
      return sum + daysDiff;
    }, 0);

    return Math.round(totalDays / hiredApplications.length);
  }

  async getConversionRates(companyId?: string, organizationId?: string | null): Promise<{
    applicationToInterview: number;
    interviewToOffer: number;
    offerToHire: number;
  }> {
    const needsJoin = !!companyId || !!organizationId;
    const baseConditions: any[] = [];
    if (organizationId) baseConditions.push(eq(jobs.organizationId, organizationId));
    if (companyId) baseConditions.push(eq(jobs.companyId, companyId));

    const buildQuery = (extraConditions: any[] = []) => {
      const allConditions = [...baseConditions, ...extraConditions];
      let q = db.select({ count: count() }).from(applications);
      if (needsJoin) {
        q = q.innerJoin(jobs, eq(applications.jobId, jobs.id)) as any;
      }
      if (allConditions.length > 0) {
        q = q.where(and(...allConditions)) as any;
      }
      return q;
    };

    const [totalApps] = await buildQuery();
    
    const [appsWithInterviews] = await buildQuery([
      sql`${applications.status} IN ('interview_scheduled', 'interview_completed', 'final_review', 'approved', 'hired')`
    ]);

    const [appsWithOffers] = await buildQuery([
      sql`${applications.status} IN ('approved', 'hired')`
    ]);

    const [hiredApps] = await buildQuery([
      eq(applications.status, "hired")
    ]);

    const applicationToInterview = totalApps.count > 0 ? (appsWithInterviews.count / totalApps.count) * 100 : 0;
    const interviewToOffer = appsWithInterviews.count > 0 ? (appsWithOffers.count / appsWithInterviews.count) * 100 : 0;
    const offerToHire = appsWithOffers.count > 0 ? (hiredApps.count / appsWithOffers.count) * 100 : 0;

    return {
      applicationToInterview: Math.round(applicationToInterview * 100) / 100,
      interviewToOffer: Math.round(interviewToOffer * 100) / 100,
      offerToHire: Math.round(offerToHire * 100) / 100,
    };
  }

  // Permission operations
  async getUserCompanyRoles(userId: string): Promise<UserCompanyRole[]> {
    return await db
      .select()
      .from(userCompanyRoles)
      .where(and(eq(userCompanyRoles.userId, userId), eq(userCompanyRoles.isActive, true)))
      .orderBy(userCompanyRoles.createdAt);
  }

  async getUserCompanyRoleById(id: string): Promise<UserCompanyRole | undefined> {
    const [role] = await db
      .select()
      .from(userCompanyRoles)
      .where(eq(userCompanyRoles.id, id));
    return role;
  }

  async getUserPermissions(userId: string, companyId: string): Promise<string[]> {
    // Check if user has global admin role
    const [user] = await db
      .select({ role: users.role })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    
    // If user is a global admin, grant ALL permissions automatically
    if (user?.role === 'admin') {
      // Return ALL possible permissions - admin has unlimited access
      return [
        // Access permissions
        "access_dashboard",
        "access_jobs",
        "access_kanban",
        "access_approvals",
        "access_companies",
        "access_clients",
        "access_users",
        "access_permissions",
        "access_workflow",
        "access_settings",
        "access_reports",
        // Job permissions
        "create_jobs",
        "edit_jobs",
        "delete_jobs",
        "view_jobs",
        "approve_jobs",
        "assign_to_jobs",
        // Company permissions
        "create_companies",
        "edit_companies",
        "delete_companies",
        "view_companies",
        "manage_cost_centers",
        // Application permissions
        "view_applications",
        "manage_applications",
        "interview_candidates",
        "hire_candidates",
        // Report permissions
        "view_reports",
        "export_data",
        // Admin permissions
        "manage_users",
        "manage_permissions",
      ];
    }
    
    // Get user's roles in the company
    const userRoles = await db
      .select()
      .from(userCompanyRoles)
      .where(
        and(
          eq(userCompanyRoles.userId, userId),
          eq(userCompanyRoles.companyId, companyId),
          eq(userCompanyRoles.isActive, true)
        )
      );

    // Get permissions for all user's roles and aggregate them
    const allPermissions = new Set<string>();
    
    // If user has specific company roles, use those
    if (userRoles.length > 0) {
      for (const userRole of userRoles) {
        const permissions = await db
          .select({ permission: rolePermissions.permission })
          .from(rolePermissions)
          .where(
            and(
              eq(rolePermissions.role, userRole.role),
              eq(rolePermissions.isGranted, true)
            )
          );
        
        permissions.forEach(p => allPermissions.add(p.permission));
      }
    } else if (user?.role) {
      // Fallback to global user role if no specific company assignment
      const permissions = await db
        .select({ permission: rolePermissions.permission })
        .from(rolePermissions)
        .where(
          and(
            eq(rolePermissions.role, user.role as any),
            eq(rolePermissions.isGranted, true)
          )
        );
      
      permissions.forEach(p => allPermissions.add(p.permission));
    }

    return Array.from(allPermissions);
  }

  async assignUserToCompany(assignment: InsertUserCompanyRole): Promise<UserCompanyRole> {
    const [newAssignment] = await db
      .insert(userCompanyRoles)
      .values(assignment)
      .returning();
    return newAssignment;
  }

  async updateUserCompanyRole(id: string, role: string): Promise<UserCompanyRole> {
    const [updatedRole] = await db
      .update(userCompanyRoles)
      .set({ role: role as any, updatedAt: new Date() })
      .where(eq(userCompanyRoles.id, id))
      .returning();
    return updatedRole;
  }

  async removeUserFromCompany(userId: string, companyId: string): Promise<void> {
    await db
      .update(userCompanyRoles)
      .set({ isActive: false, updatedAt: new Date() })
      .where(
        and(
          eq(userCompanyRoles.userId, userId),
          eq(userCompanyRoles.companyId, companyId)
        )
      );
  }

  async getRolePermissions(): Promise<RolePermission[]> {
    return await db.select().from(rolePermissions).orderBy(rolePermissions.role);
  }

  async setupDefaultRolePermissions(): Promise<void> {
    // Clear existing permissions first to ensure idempotency
    await db.delete(rolePermissions);
    
    // Setup default permissions for different roles
    const defaultPermissions = [
      // ========== ADMIN - TUDO! ==========
      // Access permissions
      { role: "admin", permission: "access_dashboard", isGranted: true },
      { role: "admin", permission: "access_jobs", isGranted: true },
      { role: "admin", permission: "access_approvals", isGranted: true },
      { role: "admin", permission: "access_companies", isGranted: true },
      { role: "admin", permission: "access_clients", isGranted: true },
      { role: "admin", permission: "access_users", isGranted: true },
      { role: "admin", permission: "access_permissions", isGranted: true },
      { role: "admin", permission: "access_workflow", isGranted: true },
      { role: "admin", permission: "access_settings", isGranted: true },
      { role: "admin", permission: "access_reports", isGranted: true },
      // Job permissions
      { role: "admin", permission: "create_jobs", isGranted: true },
      { role: "admin", permission: "edit_jobs", isGranted: true },
      { role: "admin", permission: "delete_jobs", isGranted: true },
      { role: "admin", permission: "view_jobs", isGranted: true },
      { role: "admin", permission: "approve_jobs", isGranted: true },
      { role: "admin", permission: "assign_to_jobs", isGranted: true },
      // Company permissions
      { role: "admin", permission: "create_companies", isGranted: true },
      { role: "admin", permission: "edit_companies", isGranted: true },
      { role: "admin", permission: "delete_companies", isGranted: true },
      { role: "admin", permission: "view_companies", isGranted: true },
      { role: "admin", permission: "manage_cost_centers", isGranted: true },
      // Application permissions
      { role: "admin", permission: "view_applications", isGranted: true },
      { role: "admin", permission: "manage_applications", isGranted: true },
      { role: "admin", permission: "interview_candidates", isGranted: true },
      { role: "admin", permission: "hire_candidates", isGranted: true },
      // Report permissions
      { role: "admin", permission: "view_reports", isGranted: true },
      { role: "admin", permission: "export_data", isGranted: true },
      // Admin permissions
      { role: "admin", permission: "manage_users", isGranted: true },
      { role: "admin", permission: "manage_permissions", isGranted: true },

      // ========== HR MANAGER ==========
      // Access permissions
      { role: "hr_manager", permission: "access_dashboard", isGranted: true },
      { role: "hr_manager", permission: "access_jobs", isGranted: true },
      { role: "hr_manager", permission: "access_approvals", isGranted: true },
      { role: "hr_manager", permission: "access_companies", isGranted: true },
      { role: "hr_manager", permission: "access_clients", isGranted: true },
      { role: "hr_manager", permission: "access_users", isGranted: true },
      { role: "hr_manager", permission: "access_reports", isGranted: true },
      // Job permissions
      { role: "hr_manager", permission: "create_jobs", isGranted: true },
      { role: "hr_manager", permission: "edit_jobs", isGranted: true },
      { role: "hr_manager", permission: "delete_jobs", isGranted: true },
      { role: "hr_manager", permission: "view_jobs", isGranted: true },
      { role: "hr_manager", permission: "approve_jobs", isGranted: true },
      { role: "hr_manager", permission: "assign_to_jobs", isGranted: true },
      // Company permissions
      { role: "hr_manager", permission: "view_companies", isGranted: true },
      { role: "hr_manager", permission: "manage_cost_centers", isGranted: true },
      // Application permissions
      { role: "hr_manager", permission: "view_applications", isGranted: true },
      { role: "hr_manager", permission: "manage_applications", isGranted: true },
      { role: "hr_manager", permission: "interview_candidates", isGranted: true },
      { role: "hr_manager", permission: "hire_candidates", isGranted: true },
      // Report permissions
      { role: "hr_manager", permission: "view_reports", isGranted: true },
      { role: "hr_manager", permission: "export_data", isGranted: true },

      // ========== RECRUITER ==========
      // Access permissions
      { role: "recruiter", permission: "access_dashboard", isGranted: true },
      { role: "recruiter", permission: "access_jobs", isGranted: true },
      { role: "recruiter", permission: "access_kanban", isGranted: true },
      { role: "recruiter", permission: "access_companies", isGranted: true },
      { role: "recruiter", permission: "access_reports", isGranted: true },
      // Job permissions
      { role: "recruiter", permission: "create_jobs", isGranted: true },
      { role: "recruiter", permission: "edit_jobs", isGranted: true },
      { role: "recruiter", permission: "view_jobs", isGranted: true },
      // Company permissions
      { role: "recruiter", permission: "view_companies", isGranted: true },
      // Application permissions
      { role: "recruiter", permission: "view_applications", isGranted: true },
      { role: "recruiter", permission: "manage_applications", isGranted: true },
      { role: "recruiter", permission: "interview_candidates", isGranted: true },
      // Report permissions
      { role: "recruiter", permission: "view_reports", isGranted: true },

      // ========== INTERVIEWER ==========
      // Access permissions
      { role: "interviewer", permission: "access_dashboard", isGranted: true },
      { role: "interviewer", permission: "access_jobs", isGranted: true },
      // Job permissions
      { role: "interviewer", permission: "view_jobs", isGranted: true },
      // Company permissions
      { role: "interviewer", permission: "view_companies", isGranted: true },
      // Application permissions
      { role: "interviewer", permission: "view_applications", isGranted: true },
      { role: "interviewer", permission: "interview_candidates", isGranted: true },

      // ========== VIEWER ==========
      // Access permissions
      { role: "viewer", permission: "access_dashboard", isGranted: true },
      { role: "viewer", permission: "access_jobs", isGranted: true },
      { role: "viewer", permission: "access_companies", isGranted: true },
      { role: "viewer", permission: "access_reports", isGranted: true },
      // View only
      { role: "viewer", permission: "view_jobs", isGranted: true },
      { role: "viewer", permission: "view_companies", isGranted: true },
      { role: "viewer", permission: "view_applications", isGranted: true },
      { role: "viewer", permission: "view_reports", isGranted: true },

      // ========== TI (Tecnologia da Informação) ==========
      // Access permissions
      { role: "ti", permission: "access_dashboard", isGranted: true },
      { role: "ti", permission: "access_companies", isGranted: true },
      { role: "ti", permission: "access_users", isGranted: true },
      { role: "ti", permission: "access_settings", isGranted: true },
      { role: "ti", permission: "access_reports", isGranted: true },
      // Company permissions
      { role: "ti", permission: "view_companies", isGranted: true },
      // Admin permissions
      { role: "ti", permission: "manage_users", isGranted: true },
      // Report permissions
      { role: "ti", permission: "view_reports", isGranted: true },
      { role: "ti", permission: "export_data", isGranted: true },

      // ========== DEPARTAMENTO PESSOAL ==========
      // Access permissions
      { role: "departamento_pessoal", permission: "access_dashboard", isGranted: true },
      { role: "departamento_pessoal", permission: "access_jobs", isGranted: true },
      { role: "departamento_pessoal", permission: "access_companies", isGranted: true },
      { role: "departamento_pessoal", permission: "access_clients", isGranted: true },
      { role: "departamento_pessoal", permission: "access_users", isGranted: true },
      { role: "departamento_pessoal", permission: "access_reports", isGranted: true },
      // Job permissions
      { role: "departamento_pessoal", permission: "view_jobs", isGranted: true },
      // Company permissions
      { role: "departamento_pessoal", permission: "view_companies", isGranted: true },
      { role: "departamento_pessoal", permission: "manage_cost_centers", isGranted: true },
      // Application permissions
      { role: "departamento_pessoal", permission: "view_applications", isGranted: true },
      { role: "departamento_pessoal", permission: "manage_applications", isGranted: true },
      { role: "departamento_pessoal", permission: "hire_candidates", isGranted: true },
      // Report permissions
      { role: "departamento_pessoal", permission: "view_reports", isGranted: true },
      { role: "departamento_pessoal", permission: "export_data", isGranted: true },
      // Admin permissions
      { role: "departamento_pessoal", permission: "manage_users", isGranted: true },

      // ========== APPROVER (Aprovador) ==========
      // Access permissions
      { role: "approver", permission: "access_dashboard", isGranted: true },
      { role: "approver", permission: "access_jobs", isGranted: true },
      { role: "approver", permission: "access_approvals", isGranted: true },
      { role: "approver", permission: "access_companies", isGranted: true },
      { role: "approver", permission: "access_reports", isGranted: true },
      // Job permissions
      { role: "approver", permission: "view_jobs", isGranted: true },
      { role: "approver", permission: "approve_jobs", isGranted: true },
      // Company permissions
      { role: "approver", permission: "view_companies", isGranted: true },
      // Application permissions
      { role: "approver", permission: "view_applications", isGranted: true },
      // Report permissions
      { role: "approver", permission: "view_reports", isGranted: true },

      // ========== MANAGER (Gestor) ==========
      // Access permissions
      { role: "manager", permission: "access_dashboard", isGranted: true },
      { role: "manager", permission: "access_jobs", isGranted: true },
      { role: "manager", permission: "access_approvals", isGranted: true },
      { role: "manager", permission: "access_companies", isGranted: true },
      { role: "manager", permission: "access_clients", isGranted: true },
      { role: "manager", permission: "access_reports", isGranted: true },
      // Job permissions
      { role: "manager", permission: "create_jobs", isGranted: true },
      { role: "manager", permission: "edit_jobs", isGranted: true },
      { role: "manager", permission: "view_jobs", isGranted: true },
      { role: "manager", permission: "approve_jobs", isGranted: true },
      // Company permissions
      { role: "manager", permission: "view_companies", isGranted: true },
      { role: "manager", permission: "manage_cost_centers", isGranted: true },
      // Application permissions
      { role: "manager", permission: "view_applications", isGranted: true },
      { role: "manager", permission: "manage_applications", isGranted: true },
      // Report permissions
      { role: "manager", permission: "view_reports", isGranted: true },
      { role: "manager", permission: "export_data", isGranted: true },
    ];

    // Insert permissions in batch
    if (defaultPermissions.length > 0) {
      await db
        .insert(rolePermissions)
        .values(defaultPermissions as any);
    }
  }

  async checkUserPermission(userId: string, companyId: string, permission: string): Promise<boolean> {
    // If AUTH_BYPASS is enabled, allow all permissions
    if (process.env.AUTH_BYPASS === 'true') {
      return true;
    }
    
    const userPermissions = await this.getUserPermissions(userId, companyId);
    return userPermissions.includes(permission);
  }

  async addRolePermission(role: string, permission: string): Promise<RolePermission> {
    // Check if permission already exists
    const existing = await db
      .select()
      .from(rolePermissions)
      .where(
        and(
          eq(rolePermissions.role, role as any),
          eq(rolePermissions.permission, permission as any)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      // Update to granted if it exists but is not granted
      const [updated] = await db
        .update(rolePermissions)
        .set({ isGranted: true })
        .where(eq(rolePermissions.id, existing[0].id))
        .returning();
      return updated;
    }

    // Create new permission
    const [newPermission] = await db
      .insert(rolePermissions)
      .values({
        role: role as any,
        permission: permission as any,
        isGranted: true,
      })
      .returning();
    return newPermission;
  }

  async removeRolePermission(role: string, permission: string): Promise<void> {
    await db
      .delete(rolePermissions)
      .where(
        and(
          eq(rolePermissions.role, role as any),
          eq(rolePermissions.permission, permission as any)
        )
      );
  }

  async toggleRolePermission(role: string, permission: string, isGranted: boolean): Promise<RolePermission> {
    // Check if it's a custom role - delegate to custom role permissions
    if (role.startsWith('custom_')) {
      const customRoleId = role.replace('custom_', '');
      const result = await this.toggleCustomRolePermission(customRoleId, permission, isGranted);
      // Convert to RolePermission format for compatibility
      return {
        id: result.id || '',
        role: role as any,
        permission: permission as any,
        isGranted: result.isGranted || false,
        createdAt: result.createdAt || new Date(),
        updatedAt: result.updatedAt || new Date()
      };
    }

    // Check if permission exists
    const existing = await db
      .select()
      .from(rolePermissions)
      .where(
        and(
          eq(rolePermissions.role, role as any),
          eq(rolePermissions.permission, permission as any)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      if (!isGranted) {
        // Delete if not granted
        await this.removeRolePermission(role, permission);
        return existing[0];
      } else {
        // Update to granted
        const [updated] = await db
          .update(rolePermissions)
          .set({ isGranted: true })
          .where(eq(rolePermissions.id, existing[0].id))
          .returning();
        return updated;
      }
    } else if (isGranted) {
      // Create new permission if granted
      return await this.addRolePermission(role, permission);
    }
    
    // If trying to revoke a non-existent permission, just return a dummy object
    // This is not an error - it just means the permission was never granted
    return {
      id: '',
      role: role as any,
      permission: permission as any,
      isGranted: false,
      createdAt: new Date(),
      updatedAt: new Date()
    };
  }

  async getCustomRolePermissions(customRoleId: string): Promise<any[]> {
    return await db
      .select()
      .from(customRolePermissions)
      .where(eq(customRolePermissions.customRoleId, customRoleId));
  }

  async getAllCustomRolePermissions(): Promise<any[]> {
    return await db.select().from(customRolePermissions);
  }

  async toggleCustomRolePermission(customRoleId: string, permission: string, isGranted: boolean): Promise<any> {
    // Check if permission exists
    const existing = await db
      .select()
      .from(customRolePermissions)
      .where(
        and(
          eq(customRolePermissions.customRoleId, customRoleId),
          eq(customRolePermissions.permission, permission as any)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      if (!isGranted) {
        // Delete if not granted
        await db
          .delete(customRolePermissions)
          .where(eq(customRolePermissions.id, existing[0].id));
        return existing[0];
      } else {
        // Update to granted
        const [updated] = await db
          .update(customRolePermissions)
          .set({ isGranted: true })
          .where(eq(customRolePermissions.id, existing[0].id))
          .returning();
        return updated;
      }
    } else if (isGranted) {
      // Create new permission if granted
      const [newPermission] = await db
        .insert(customRolePermissions)
        .values({
          customRoleId,
          permission: permission as any,
          isGranted: true,
        })
        .returning();
      return newPermission;
    }
    
    // If trying to revoke a non-existent permission, just return a dummy object
    return {
      id: '',
      customRoleId,
      permission: permission as any,
      isGranted: false,
      createdAt: new Date(),
      updatedAt: new Date()
    };
  }

  async getJobClosureReport(month?: string, organizationId?: string): Promise<any[]> {
    let query = sql`
      SELECT 
        u.id as recruiter_id,
        u.first_name as recruiter_first_name,
        u.last_name as recruiter_last_name,
        u.email as recruiter_email,
        COUNT(j.id) as closed_jobs_count,
        COALESCE(AVG(EXTRACT(EPOCH FROM (j.updated_at - j.created_at)) / 86400), 0) as avg_days_to_close,
        COALESCE(AVG(j.salary_min), 0) as avg_salary
      FROM jobs j
      INNER JOIN users u ON j.recruiter_id = u.id
      WHERE j.status = 'fechada'
    `;

    // MULTI-TENANCY: Filter by organization
    if (organizationId) {
      query = sql`${query} AND j.organization_id = ${organizationId}`;
    }

    if (month) {
      query = sql`${query} AND TO_CHAR(j.updated_at, 'YYYY-MM') = ${month}`;
    }

    query = sql`${query}
      GROUP BY u.id, u.first_name, u.last_name, u.email
      ORDER BY COUNT(j.id) DESC
    `;

    const queryResult = await db.execute(query);

    return queryResult.rows.map((row: any) => ({
      recruiterId: row.recruiter_id,
      recruiterName: row.recruiter_first_name && row.recruiter_last_name 
        ? `${row.recruiter_first_name} ${row.recruiter_last_name}` 
        : row.recruiter_email || '',
      recruiterEmail: row.recruiter_email || '',
      closedJobsCount: Number(row.closed_jobs_count),
      averageDaysToClose: Math.round(Number(row.avg_days_to_close)),
      averageSalary: Math.round(Number(row.avg_salary)),
    }));
  }

  async getClosedJobsByRecruiter(month?: string, organizationId?: string): Promise<any[]> {
    let query = sql`
      SELECT 
        u.id as recruiter_id,
        COALESCE(CONCAT(u.first_name, ' ', u.last_name), u.email) as recruiter_name,
        u.email as recruiter_email,
        j.id as job_id,
        j.job_code,
        p.name as profession_name,
        c.name as company_name,
        j.updated_at as closed_date,
        j.created_at as created_date,
        EXTRACT(EPOCH FROM (j.updated_at - j.created_at)) / 86400 as days_to_close,
        j.salary_min
      FROM jobs j
      INNER JOIN users u ON j.recruiter_id = u.id
      LEFT JOIN professions p ON j.profession_id = p.id
      LEFT JOIN companies c ON j.company_id = c.id
      WHERE j.status = 'fechada'
    `;

    // MULTI-TENANCY: Filter by organization
    if (organizationId) {
      query = sql`${query} AND j.organization_id = ${organizationId}`;
    }

    if (month) {
      query = sql`${query} AND TO_CHAR(j.updated_at, 'YYYY-MM') = ${month}`;
    }

    query = sql`${query}
      ORDER BY j.updated_at DESC
    `;

    const queryResult = await db.execute(query);

    return queryResult.rows.map((row: any) => ({
      recruiterId: row.recruiter_id,
      recruiterName: row.recruiter_name || '',
      recruiterEmail: row.recruiter_email || '',
      jobId: row.job_id,
      jobCode: row.job_code || '',
      professionName: row.profession_name || 'N/A',
      companyName: row.company_name || 'N/A',
      closedDate: row.closed_date ? new Date(row.closed_date).toISOString() : '',
      daysToClose: Math.round(Number(row.days_to_close || 0)),
      salary: Math.round(Number(row.salary_min || 0)),
    }));
  }

  // Menu permission operations
  async getUserMenuPermissions(userId: string): Promise<UserMenuPermission[]> {
    return await db
      .select()
      .from(userMenuPermissions)
      .where(eq(userMenuPermissions.userId, userId))
      .orderBy(userMenuPermissions.menuName);
  }

  async getUserAccessibleMenus(userId: string): Promise<string[] | null> {
    // Get user info
    const user = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    
    if (user.length === 0) {
      return [];
    }
    
    // Super admins and admins (with admin role) ALWAYS have full access
    // Return null = show all menus
    const isSuperAdmin = user[0].role === 'super_admin';
    const isAdmin = user[0].role === 'admin';
    
    if (isSuperAdmin || isAdmin) {
      return null;
    }
    
    // For regular users, first check if they have USER-SPECIFIC menu permissions configured
    const userSpecificPermissions = await db
      .select()
      .from(userMenuPermissions)
      .where(eq(userMenuPermissions.userId, userId));
    
    // If user has specific permissions configured, use those (they override role permissions)
    if (userSpecificPermissions.length > 0) {
      const accessiblePermissions = userSpecificPermissions.filter(p => p.canAccess);
      return accessiblePermissions.map(p => p.menuPath);
    }
    
    // No user-specific permissions, so check ROLE-BASED permissions
    // Mapping of permissions to menu paths (can be a single path or array of paths)
    const permissionToMenuMap: { [key: string]: string | string[] } = {
      'access_dashboard': '/dashboard',
      'access_jobs': '/jobs',
      'access_kanban': '/kanban',
      'access_approvals': '/approvals',
      'access_companies': '/companies',
      'access_clients': '/clients',
      'access_users': '/users',
      'access_permissions': '/permissions',
      'access_workflow': '/workflow',
      'access_settings': '/settings',
      'access_reports': ['/reports', '/reports/job-closure', '/reports/recruitment-audit'],
      'export_data': '/reports/job-closure'
    };
    
    // First, check if it's a CUSTOM ROLE (starts with 'custom_')
    if (user[0].role.startsWith('custom_')) {
      const customRoleId = user[0].role.replace('custom_', '');
      console.log(`[DEBUG] Custom role detected. Role ID: ${customRoleId}`);
      
      const customRole = await db
        .select()
        .from(customRoles)
        .where(eq(customRoles.id, customRoleId))
        .limit(1);
      
      console.log(`[DEBUG] Custom role found:`, customRole.length > 0 ? customRole[0].name : 'NOT FOUND');
      
      if (customRole.length > 0) {
        // First check for direct menu permissions in custom_role_menu_permissions table
        const customMenuPermissions = await db
          .select()
          .from(customRoleMenuPermissions)
          .where(eq(customRoleMenuPermissions.customRoleId, customRole[0].id));
        
        if (customMenuPermissions.length > 0) {
          const accessibleMenus = customMenuPermissions
            .filter(p => p.canAccess)
            .map(p => p.menuPath);
          console.log(`[DEBUG] Accessible menus from custom_role_menu_permissions:`, accessibleMenus);
          return accessibleMenus;
        }
        
        // Fall back to permission-based access
        const customPermissions = await db
          .select()
          .from(customRolePermissions)
          .where(eq(customRolePermissions.customRoleId, customRole[0].id));
        
        console.log(`[DEBUG] Custom role permissions found:`, customPermissions.length);
        
        const accessibleMenus = customPermissions
          .filter(p => p.isGranted)
          .flatMap(p => {
            const menuPath = permissionToMenuMap[p.permission as string];
            return Array.isArray(menuPath) ? menuPath : [menuPath];
          })
          .filter(Boolean);
        
        const uniqueMenus = [...new Set(accessibleMenus)];
        console.log(`[DEBUG] Accessible menus for custom role:`, uniqueMenus);
        
        return uniqueMenus.length > 0 ? uniqueMenus : [];
      }
      
      // Custom role ID not found
      console.log(`[DEBUG] Custom role not found in database`);
      return [];
    }
    
    // It's a STANDARD ROLE - get role permissions from database
    const rolePermissionsData = await db
      .select()
      .from(rolePermissions)
      .where(eq(rolePermissions.role, user[0].role as any));
    
    // Convert role permissions to accessible menus
    const accessibleMenus = rolePermissionsData
      .filter(p => p.isGranted)
      .flatMap(p => {
        const menuPath = permissionToMenuMap[p.permission as string];
        return Array.isArray(menuPath) ? menuPath : [menuPath];
      })
      .filter(Boolean); // Remove undefined values
    
    const uniqueMenus = [...new Set(accessibleMenus)];
    return uniqueMenus.length > 0 ? uniqueMenus : [];
  }

  async createUserMenuPermission(permission: InsertUserMenuPermission): Promise<UserMenuPermission> {
    const [newPermission] = await db
      .insert(userMenuPermissions)
      .values(permission)
      .returning();
    return newPermission;
  }

  async updateUserMenuPermission(id: string, canAccess: boolean): Promise<UserMenuPermission> {
    const [updated] = await db
      .update(userMenuPermissions)
      .set({ canAccess, updatedAt: new Date() })
      .where(eq(userMenuPermissions.id, id))
      .returning();
    return updated;
  }

  async deleteUserMenuPermission(id: string): Promise<void> {
    await db
      .delete(userMenuPermissions)
      .where(eq(userMenuPermissions.id, id));
  }

  async setDefaultMenuPermissions(userId: string): Promise<void> {
    const defaultMenus = [
      { menuPath: "/dashboard", menuName: "Dashboard" },
      { menuPath: "/jobs", menuName: "Vagas" },
      { menuPath: "/kanban", menuName: "Kanban" },
      { menuPath: "/companies", menuName: "Empresas" },
      { menuPath: "/clients", menuName: "Clientes" },
      { menuPath: "/users", menuName: "Usuários" },
      { menuPath: "/permissions", menuName: "Permissões" },
      { menuPath: "/reports/job-closure", menuName: "Fechamento de Vagas" },
      { menuPath: "/settings", menuName: "Configurações" },
      { menuPath: "/help", menuName: "Ajuda" },
      { menuPath: "/organizations", menuName: "Organizações" },
      { menuPath: "/plans", menuName: "Planos" },
      { menuPath: "/financial", menuName: "Financeiro" },
      { menuPath: "/approvals", menuName: "Aprovações" },
      { menuPath: "/blacklist", menuName: "Lista Negra" },
      { menuPath: "/cost-centers", menuName: "Centros de Custo" },
      { menuPath: "/work-scales", menuName: "Escalas" },
      { menuPath: "/divisions", menuName: "Divisões" },
      { menuPath: "/workflows", menuName: "Workflows" },
    ];

    const permissionsToInsert = defaultMenus.map(menu => ({
      userId,
      menuPath: menu.menuPath,
      menuName: menu.menuName,
      canAccess: true,
    }));

    await db.insert(userMenuPermissions).values(permissionsToInsert);
  }

  async bulkUpdateUserMenuPermissions(
    userId: string,
    menuPermissions: Array<{ menuPath: string; menuName: string; canAccess: boolean }>
  ): Promise<void> {
    await db.delete(userMenuPermissions).where(eq(userMenuPermissions.userId, userId));

    const permissionsToInsert = menuPermissions.map(menu => ({
      userId,
      menuPath: menu.menuPath,
      menuName: menu.menuName,
      canAccess: menu.canAccess,
    }));

    if (permissionsToInsert.length > 0) {
      await db.insert(userMenuPermissions).values(permissionsToInsert);
    }
  }

  async grantApprovalsAccessToUser(userId: string): Promise<void> {
    const permissionToMenuMap: { [key: string]: string | string[] } = {
      'access_dashboard': '/dashboard',
      'access_jobs': '/jobs',
      'access_kanban': '/kanban',
      'access_approvals': '/approvals',
      'access_companies': '/companies',
      'access_clients': '/clients',
      'access_users': '/users',
      'access_permissions': '/permissions',
      'access_workflow': '/workflow',
      'access_settings': '/settings',
      'access_reports': ['/reports', '/reports/job-closure', '/reports/recruitment-audit'],
      'export_data': '/reports/job-closure'
    };

    const menuNameMap: { [key: string]: string } = {
      '/dashboard': 'Dashboard',
      '/jobs': 'Vagas',
      '/kanban': 'Kanban',
      '/approvals': 'Aprovações',
      '/companies': 'Empresas',
      '/clients': 'Clientes',
      '/users': 'Usuários',
      '/permissions': 'Permissões',
      '/workflow': 'Workflows',
      '/settings': 'Configurações',
      '/reports': 'Relatórios',
      '/reports/job-closure': 'Fechamento de Vagas'
    };

    // Get user info
    const user = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    
    if (user.length === 0) {
      console.log(`❌ User ${userId} not found`);
      return;
    }

    // Admin users already have full access, no need to grant anything
    if (user[0].role === 'super_admin' || user[0].role === 'admin') {
      console.log(`ℹ️  User ${userId} is admin - already has full access`);
      return;
    }

    // Check if user already has user-specific permissions
    const existingUserPermissions = await db
      .select()
      .from(userMenuPermissions)
      .where(eq(userMenuPermissions.userId, userId));

    // If user has specific permissions, add Approvals to them
    if (existingUserPermissions.length > 0) {
      const hasApprovals = existingUserPermissions.some(p => p.menuPath === '/approvals');
      if (!hasApprovals) {
        await db.insert(userMenuPermissions).values({
          userId,
          menuPath: '/approvals',
          menuName: 'Aprovações',
          canAccess: true
        });
        console.log(`✅ Added Approvals access to user ${userId} (existing user-specific permissions)`);
      } else {
        console.log(`ℹ️  User ${userId} already has Approvals access`);
      }
      return;
    }

    // Get role permissions
    let roleMenuPaths: string[] = [];
    
    if (user[0].role.startsWith('custom_')) {
      const customRoleId = user[0].role.replace('custom_', '');
      const customPermissions = await db
        .select()
        .from(customRolePermissions)
        .where(eq(customRolePermissions.customRoleId, customRoleId));
      
      roleMenuPaths = customPermissions
        .filter(p => p.isGranted)
        .flatMap(p => {
          const menuPath = permissionToMenuMap[p.permission as string];
          return Array.isArray(menuPath) ? menuPath : [menuPath];
        })
        .filter(Boolean) as string[];
    } else {
      const rolePermissionsData = await db
        .select()
        .from(rolePermissions)
        .where(eq(rolePermissions.role, user[0].role as any));
      
      roleMenuPaths = rolePermissionsData
        .filter(p => p.isGranted)
        .flatMap(p => {
          const menuPath = permissionToMenuMap[p.permission as string];
          return Array.isArray(menuPath) ? menuPath : [menuPath];
        })
        .filter(Boolean) as string[];
    }

    // Deduplicate
    roleMenuPaths = [...new Set(roleMenuPaths)];

    // Check if role already has Approvals access
    if (roleMenuPaths.includes('/approvals')) {
      console.log(`[grantApprovals] User ${userId} role ${user[0].role} already has Approvals access`);
      return;
    }

    // Create user-specific permissions with role permissions + Approvals
    const uniqueMenuPaths = [...new Set([...roleMenuPaths, '/approvals'])];
    const newPermissions = uniqueMenuPaths.map(menuPath => ({
      userId,
      menuPath,
      menuName: menuNameMap[menuPath] || menuPath,
      canAccess: true
    }));

    await db.insert(userMenuPermissions).values(newPermissions);
    console.log(`✅ Granted Approvals access to user ${userId} (role: ${user[0].role})`);
  }

  // Role job status permission operations
  async getRoleJobStatusPermissions(role?: string): Promise<RoleJobStatusPermission[]> {
    // Using direct SQL due to ORM type coercion issues with enum
    let query;
    if (role) {
      query = await db.execute<RoleJobStatusPermission>(
        sql`SELECT id, role, job_status_id as "jobStatusId", can_view as "canView", can_edit as "canEdit", created_at as "createdAt", updated_at as "updatedAt" 
        FROM role_job_status_permissions 
        WHERE role = ${role}
        ORDER BY created_at`
      );
    } else {
      query = await db.execute<RoleJobStatusPermission>(
        sql`SELECT id, role, job_status_id as "jobStatusId", can_view as "canView", can_edit as "canEdit", created_at as "createdAt", updated_at as "updatedAt" 
        FROM role_job_status_permissions 
        ORDER BY role, created_at`
      );
    }
    return query.rows;
  }

  async createRoleJobStatusPermission(permission: InsertRoleJobStatusPermission): Promise<RoleJobStatusPermission> {
    const [newPermission] = await db
      .insert(roleJobStatusPermissions)
      .values(permission)
      .returning();
    return newPermission;
  }

  async updateRoleJobStatusPermission(
    id: string,
    permission: Partial<InsertRoleJobStatusPermission>
  ): Promise<RoleJobStatusPermission> {
    const [updated] = await db
      .update(roleJobStatusPermissions)
      .set({ ...permission, updatedAt: new Date() })
      .where(eq(roleJobStatusPermissions.id, id))
      .returning();
    return updated;
  }

  async deleteRoleJobStatusPermission(id: string): Promise<void> {
    await db
      .delete(roleJobStatusPermissions)
      .where(eq(roleJobStatusPermissions.id, id));
  }

  async bulkUpdateRoleJobStatusPermissions(
    role: string,
    permissions: Array<{ jobStatusId: string; canView: boolean; canEdit: boolean }>
  ): Promise<void> {
    await db
      .delete(roleJobStatusPermissions)
      .where(eq(roleJobStatusPermissions.role, role));

    const permissionsToInsert = permissions.map(perm => ({
      role,
      jobStatusId: perm.jobStatusId,
      canView: perm.canView,
      canEdit: perm.canEdit,
    }));

    if (permissionsToInsert.length > 0) {
      await db.insert(roleJobStatusPermissions).values(permissionsToInsert);
    }
  }

  // Kanban Board operations
  async getKanbanBoards(organizationId?: string | null): Promise<any[]> {
    const query = db
      .select()
      .from(kanbanBoards);
    
    if (organizationId) {
      return await query
        .where(eq(kanbanBoards.organizationId, organizationId))
        .orderBy(desc(kanbanBoards.isDefault), kanbanBoards.name);
    }
    
    return await query.orderBy(desc(kanbanBoards.isDefault), kanbanBoards.name);
  }

  async getKanbanBoard(id: string): Promise<any | undefined> {
    const [board] = await db
      .select()
      .from(kanbanBoards)
      .where(eq(kanbanBoards.id, id));
    return board;
  }

  async createKanbanBoard(board: any): Promise<any> {
    const [newBoard] = await db.insert(kanbanBoards).values(board).returning();
    return newBoard;
  }

  async updateKanbanBoard(id: string, board: Partial<any>): Promise<any> {
    const [updated] = await db
      .update(kanbanBoards)
      .set({ ...board, updatedAt: new Date() })
      .where(eq(kanbanBoards.id, id))
      .returning();
    return updated;
  }

  async deleteKanbanBoard(id: string): Promise<void> {
    await db.delete(kanbanBoards).where(eq(kanbanBoards.id, id));
  }

  async getKanbanStages(kanbanBoardId: string): Promise<any[]> {
    return await db
      .select()
      .from(kanbanStages)
      .where(eq(kanbanStages.kanbanBoardId, kanbanBoardId))
      .orderBy(kanbanStages.order);
  }

  async createKanbanStage(stage: any): Promise<any> {
    const [newStage] = await db.insert(kanbanStages).values(stage).returning();
    return newStage;
  }

  async updateKanbanStage(id: string, stage: Partial<any>): Promise<any> {
    const [updated] = await db
      .update(kanbanStages)
      .set(stage)
      .where(eq(kanbanStages.id, id))
      .returning();
    return updated;
  }

  async deleteKanbanStage(id: string): Promise<void> {
    await db.delete(kanbanStages).where(eq(kanbanStages.id, id));
  }

  async reorderKanbanStages(stageUpdates: Array<{ id: string; order: number }>): Promise<void> {
    for (const update of stageUpdates) {
      await db
        .update(kanbanStages)
        .set({ order: update.order })
        .where(eq(kanbanStages.id, update.id));
    }
  }

  // Real-time dashboard operations
  async getClientRealtimeData(clientId: string, organizationId?: string): Promise<any> {
    try {
      // Get client information
      const client = await this.getClient(clientId);
      if (!client) {
        throw new Error("Client not found");
      }
      
      // MULTI-TENANCY: Verify client belongs to organization
      if (organizationId && client.organizationId !== organizationId) {
        throw new Error("Client not found in this organization");
      }

      // Get all jobs for this client, excluding cancelled and completed (contract signed/hired)
      const allJobs = await db
        .select()
        .from(jobs)
        .where(
          and(
            eq(jobs.clientId, clientId),
            notInArray(jobs.status, ['cancelada', 'concluida'])
          )
        );

    // Get all status names in one query
    const allStatuses = await db.select().from(jobStatuses);
    const statusMap = new Map(allStatuses.map(s => [s.key, s.name]));
    
    // Count jobs by status name
    const statusCounts: Record<string, number> = {};
    
    for (const job of allJobs) {
      const statusName = job.status && statusMap.has(job.status) 
        ? statusMap.get(job.status)! 
        : 'Sem Status';
      statusCounts[statusName] = (statusCounts[statusName] || 0) + 1;
    }
    
    // Convert to array format
    const statusDistribution = Object.entries(statusCounts).map(([status, count]) => ({
      status,
      count
    }));

    // Get jobs by Kanban stages (for jobs with Kanban boards)
    const jobsWithKanban = allJobs.filter(j => j.kanbanBoardId);
    const kanbanDistribution = [];
    
    for (const job of jobsWithKanban) {
      if (job.kanbanBoardId) {
        const stages = await this.getKanbanStages(job.kanbanBoardId);
        for (const stage of stages) {
          // Count candidates in this stage for this job
          const candidateCount = await db
            .select({ count: sql<number>`count(*)` })
            .from(applications)
            .where(
              and(
                eq(applications.jobId, job.id),
                eq(applications.kanbanStageId, stage.id)
              )
            );
          
          kanbanDistribution.push({
            jobId: job.id,
            jobTitle: job.title,
            stageName: stage.name,
            stageColor: stage.color,
            candidateCount: Number(candidateCount[0]?.count) || 0,
          });
        }
      }
    }

    // Calculate metrics
    const totalJobs = allJobs.length;
    const openJobs = allJobs.filter(j => !j.admissionDate).length;
    const closedJobs = allJobs.filter(j => j.admissionDate).length;
    
    // Calculate average time to close (in days)
    const closedJobsWithDates = allJobs.filter(j => j.admissionDate && j.openingDate);
    let averageTimeToClose = 0;
    if (closedJobsWithDates.length > 0) {
      const totalDays = closedJobsWithDates.reduce((sum, job) => {
        const opening = new Date(job.openingDate!);
        const admission = new Date(job.admissionDate!);
        const days = Math.floor((admission.getTime() - opening.getTime()) / (1000 * 60 * 60 * 24));
        return sum + days;
      }, 0);
      averageTimeToClose = Math.round(totalDays / closedJobsWithDates.length);
    }

    // Get recent jobs (last 5)
    const recentJobs = allJobs
      .sort((a, b) => new Date(b.openingDate!).getTime() - new Date(a.openingDate!).getTime())
      .slice(0, 5);

      return {
        client,
        metrics: {
          totalJobs,
          openJobs,
          closedJobs,
          averageTimeToClose,
        },
        statusDistribution,
        kanbanDistribution,
        recentJobs,
        allJobs,
      };
    } catch (error) {
      console.error("Error in getClientRealtimeData:", error);
      throw error;
    }
  }

  // System Settings operations
  async getSystemSettings(): Promise<SystemSetting[]> {
    return await db.select().from(systemSettings).orderBy(systemSettings.key);
  }

  async getSystemSetting(key: string): Promise<SystemSetting | undefined> {
    const [setting] = await db.select().from(systemSettings).where(eq(systemSettings.key, key));
    return setting;
  }

  async upsertSystemSetting(setting: InsertSystemSetting): Promise<SystemSetting> {
    const existing = await this.getSystemSetting(setting.key);
    
    if (existing) {
      const [updated] = await db
        .update(systemSettings)
        .set({ 
          value: setting.value,
          label: setting.label,
          description: setting.description,
          minValue: setting.minValue,
          maxValue: setting.maxValue,
          updatedAt: new Date()
        })
        .where(eq(systemSettings.key, setting.key))
        .returning();
      return updated;
    } else {
      const [created] = await db.insert(systemSettings).values(setting).returning();
      return created;
    }
  }

  async updateSystemSettingValue(key: string, value: string): Promise<SystemSetting> {
    const [updated] = await db
      .update(systemSettings)
      .set({ value, updatedAt: new Date() })
      .where(eq(systemSettings.key, key))
      .returning();
    return updated;
  }

  // Divisions operations - MULTI-TENANCY: Filter by organizationId
  async getDivisions(organizationId?: string | null): Promise<Division[]> {
    const conditions = [eq(divisions.isActive, true)];
    if (organizationId) {
      conditions.push(eq(divisions.organizationId, organizationId));
    }
    const divisionsList = await db.select().from(divisions).where(and(...conditions)).orderBy(divisions.name);
    return divisionsList;
  }

  async createDivision(divisionData: { code: number; name: string; isActive: boolean }): Promise<Division> {
    const [division] = await db.insert(divisions).values(divisionData).returning();
    return division;
  }

  async updateDivisionName(id: string, name: string): Promise<Division> {
    const [division] = await db
      .update(divisions)
      .set({ name, updatedAt: new Date() })
      .where(eq(divisions.id, id))
      .returning();
    return division;
  }

  async updateDivision(id: string, data: { code?: number; name?: string; isActive?: boolean; managerId?: string | null; slaLimit?: number | null }): Promise<Division> {
    const updateData: any = { updatedAt: new Date() };
    if (data.code !== undefined) updateData.code = data.code;
    if (data.name !== undefined) updateData.name = data.name;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;
    if (data.managerId !== undefined) updateData.managerId = data.managerId;
    if (data.slaLimit !== undefined) updateData.slaLimit = data.slaLimit;

    const [division] = await db
      .update(divisions)
      .set(updateData)
      .where(eq(divisions.id, id))
      .returning();
    return division;
  }

  async getDivision(id: string): Promise<Division | undefined> {
    const [division] = await db.select().from(divisions).where(eq(divisions.id, id));
    return division;
  }

  async deleteDivision(id: string): Promise<void> {
    const hasJobs = await db.select({ id: jobs.id }).from(jobs).where(eq(jobs.divisionId, id)).limit(1);
    if (hasJobs.length > 0) {
      throw new Error('Esta divisão possui vagas vinculadas e não pode ser excluída. Remova ou altere as vagas primeiro.');
    }

    const hasWorkflows = await db.select({ id: approvalWorkflows.id }).from(approvalWorkflows).where(eq(approvalWorkflows.divisionId, id)).limit(1);
    if (hasWorkflows.length > 0) {
      throw new Error('Esta divisão possui fluxos de aprovação vinculados e não pode ser excluída. Remova os fluxos primeiro.');
    }

    await db.update(costCenters).set({ divisionId: null }).where(eq(costCenters.divisionId, id));
    await db.delete(userDivisions).where(eq(userDivisions.divisionId, id));
    await db.delete(divisions).where(eq(divisions.id, id));
  }

  async getApprovalWorkflows(organizationId?: string | null): Promise<ApprovalWorkflow[]> {
    // CRITICAL: Enforce multi-tenancy
    if (organizationId === undefined) {
      throw new Error("getApprovalWorkflows() requires explicit organizationId");
    }
    
    if (organizationId === null) {
      // Super Admin: all workflows
      return await db.select().from(approvalWorkflows).orderBy(desc(approvalWorkflows.createdAt));
    }
    
    // Organization: filter by organizationId
    return await db.select().from(approvalWorkflows)
      .where(eq(approvalWorkflows.organizationId, organizationId))
      .orderBy(desc(approvalWorkflows.createdAt));
  }

  async getApprovalWorkflow(id: string): Promise<ApprovalWorkflow | undefined> {
    const [workflow] = await db.select().from(approvalWorkflows).where(eq(approvalWorkflows.id, id));
    return workflow;
  }

  async createApprovalWorkflow(workflowData: InsertApprovalWorkflow): Promise<ApprovalWorkflow> {
    const [workflow] = await db.insert(approvalWorkflows).values(workflowData).returning();
    return workflow;
  }

  async updateApprovalWorkflow(id: string, workflowData: Partial<InsertApprovalWorkflow>): Promise<ApprovalWorkflow> {
    const [workflow] = await db
      .update(approvalWorkflows)
      .set({ ...workflowData, updatedAt: new Date() })
      .where(eq(approvalWorkflows.id, id))
      .returning();
    return workflow;
  }

  async deleteApprovalWorkflow(id: string): Promise<void> {
    await db.delete(approvalWorkflows).where(eq(approvalWorkflows.id, id));
  }

  // Approval Workflow Steps operations
  async getWorkflowSteps(workflowId: string): Promise<ApprovalWorkflowStep[]> {
    const steps = await db
      .select()
      .from(approvalWorkflowSteps)
      .where(eq(approvalWorkflowSteps.workflowId, workflowId))
      .orderBy(approvalWorkflowSteps.stepOrder);
    return steps;
  }

  async getWorkflowStep(id: string): Promise<ApprovalWorkflowStep | undefined> {
    const [step] = await db
      .select()
      .from(approvalWorkflowSteps)
      .where(eq(approvalWorkflowSteps.id, id));
    return step;
  }

  async createWorkflowStep(stepData: InsertApprovalWorkflowStep): Promise<ApprovalWorkflowStep> {
    const [step] = await db.insert(approvalWorkflowSteps).values(stepData).returning();
    return step;
  }

  async updateWorkflowStep(id: string, stepData: Partial<InsertApprovalWorkflowStep>): Promise<ApprovalWorkflowStep> {
    const [step] = await db
      .update(approvalWorkflowSteps)
      .set({ ...stepData, updatedAt: new Date() })
      .where(eq(approvalWorkflowSteps.id, id))
      .returning();
    return step;
  }

  async deleteWorkflowStep(id: string): Promise<void> {
    await db.delete(approvalWorkflowSteps).where(eq(approvalWorkflowSteps.id, id));
  }

  async deleteWorkflowStepsByWorkflowId(workflowId: string): Promise<void> {
    await db.delete(approvalWorkflowSteps).where(eq(approvalWorkflowSteps.workflowId, workflowId));
  }

  // Workflow Job Status Rules operations
  async getWorkflowJobStatusRules(workflowId: string): Promise<WorkflowJobStatusRule[]> {
    const rules = await db
      .select()
      .from(workflowJobStatusRules)
      .where(eq(workflowJobStatusRules.workflowId, workflowId));
    return rules;
  }

  async createWorkflowJobStatusRule(ruleData: InsertWorkflowJobStatusRule): Promise<WorkflowJobStatusRule> {
    const [rule] = await db.insert(workflowJobStatusRules).values(ruleData).returning();
    return rule;
  }

  async deleteWorkflowJobStatusRule(id: string): Promise<void> {
    await db.delete(workflowJobStatusRules).where(eq(workflowJobStatusRules.id, id));
  }

  async deleteWorkflowJobStatusRulesByWorkflow(workflowId: string): Promise<void> {
    await db.delete(workflowJobStatusRules).where(eq(workflowJobStatusRules.workflowId, workflowId));
  }

  // Job Approval History operations
  async getJobApprovalHistory(jobId: string): Promise<JobApprovalHistory[]> {
    const history = await db
      .select()
      .from(jobApprovalHistory)
      .where(eq(jobApprovalHistory.jobId, jobId))
      .orderBy(jobApprovalHistory.stepOrder);
    return history;
  }

  async createJobApprovalHistory(historyData: InsertJobApprovalHistory): Promise<JobApprovalHistory> {
    const [history] = await db.insert(jobApprovalHistory).values(historyData).returning();
    return history;
  }

  async updateJobApprovalHistory(id: string, historyData: Partial<InsertJobApprovalHistory>): Promise<JobApprovalHistory> {
    const [history] = await db
      .update(jobApprovalHistory)
      .set({ ...historyData, updatedAt: new Date() })
      .where(eq(jobApprovalHistory.id, id))
      .returning();
    return history;
  }

  async getOverdueApprovals(organizationId?: string): Promise<JobApprovalHistory[]> {
    const now = new Date();
    
    if (organizationId) {
      // Primeiro obter os IDs das vagas da organização
      const orgJobs = await db
        .select({ id: jobs.id })
        .from(jobs)
        .innerJoin(companies, eq(jobs.companyId, companies.id))
        .where(eq(companies.organizationId, organizationId));
      
      const jobIds = orgJobs.map(j => j.id);
      
      if (jobIds.length === 0) {
        return [];
      }
      
      // Buscar aprovações pendentes atrasadas apenas das vagas da organização
      const overdueApprovals = await db
        .select()
        .from(jobApprovalHistory)
        .where(
          and(
            eq(jobApprovalHistory.status, 'pending'),
            lt(jobApprovalHistory.deadline, now),
            inArray(jobApprovalHistory.jobId, jobIds)
          )
        )
        .orderBy(jobApprovalHistory.deadline);
      return overdueApprovals;
    }
    
    // Sem filtro de organização (não recomendado para multi-tenant)
    const overdueApprovals = await db
      .select()
      .from(jobApprovalHistory)
      .where(
        and(
          eq(jobApprovalHistory.status, 'pending'),
          lt(jobApprovalHistory.deadline, now)
        )
      )
      .orderBy(jobApprovalHistory.deadline);
    return overdueApprovals;
  }

  // Job Attachments operations
  async getJobAttachments(jobId: string): Promise<any[]> {
    const attachments = await db
      .select()
      .from(jobAttachments)
      .where(eq(jobAttachments.jobId, jobId))
      .orderBy(jobAttachments.createdAt);
    return attachments;
  }

  async createJobAttachment(attachment: { jobId: string; fileName: string; fileUrl: string; fileType?: string; fileSize?: number }): Promise<any> {
    const [created] = await db.insert(jobAttachments).values(attachment).returning();
    return created;
  }

  async deleteJobAttachment(id: string): Promise<void> {
    await db.delete(jobAttachments).where(eq(jobAttachments.id, id));
  }

  async deleteJobAttachments(jobId: string): Promise<void> {
    await db.delete(jobAttachments).where(eq(jobAttachments.jobId, jobId));
  }

  // Job Notes - Notas imutáveis da vaga
  async getJobNotes(jobId: string): Promise<any[]> {
    const notes = await db
      .select({
        id: jobNotes.id,
        jobId: jobNotes.jobId,
        content: jobNotes.content,
        createdBy: jobNotes.createdBy,
        createdAt: jobNotes.createdAt,
        createdByName: sql<string>`CONCAT(${users.firstName}, ' ', ${users.lastName})`,
      })
      .from(jobNotes)
      .leftJoin(users, eq(jobNotes.createdBy, users.id))
      .where(eq(jobNotes.jobId, jobId))
      .orderBy(desc(jobNotes.createdAt));
    return notes;
  }

  async createJobNote(jobId: string, content: string, createdBy: string): Promise<any> {
    const [created] = await db.insert(jobNotes).values({
      jobId,
      content,
      createdBy,
    }).returning();
    return created;
  }

  // Approvals operations (for Approvals menu)
  async getPendingApprovalsForUser(userId: string, organizationId: string, isAdmin: boolean = false): Promise<any[]> {
    // Get jobs that are pending approval - ALWAYS filter by organization for data isolation
    // Admins see all pending jobs in their organization, regular users only see jobs where they are an approver
    const pendingJobs = await db
      .select({
        job: jobs,
        company: companies,
        client: clients,
        profession: professions,
        workflow: approvalWorkflows,
        currentStep: approvalWorkflowSteps,
        approvalHistory: jobApprovalHistory,
      })
      .from(jobs)
      .leftJoin(companies, eq(jobs.companyId, companies.id))
      .leftJoin(clients, eq(jobs.clientId, clients.id))
      .leftJoin(professions, eq(jobs.professionId, professions.id))
      .leftJoin(approvalWorkflows, eq(jobs.approvalWorkflowId, approvalWorkflows.id))
      .leftJoin(approvalWorkflowSteps, and(
        eq(approvalWorkflowSteps.workflowId, jobs.approvalWorkflowId),
        eq(approvalWorkflowSteps.stepOrder, jobs.currentApprovalStep)
      ))
      .leftJoin(jobApprovalHistory, and(
        eq(jobApprovalHistory.jobId, jobs.id),
        eq(jobApprovalHistory.workflowStepId, approvalWorkflowSteps.id)
      ))
      .where(and(
        eq(jobs.approvalStatus, 'pending'),
        eq(jobs.organizationId, organizationId)
      ));
    
    // Get approver names for each step
    const enrichedJobs = await Promise.all(pendingJobs.map(async (approval) => {
      let approver1Name = null;
      let approver2Name = null;
      let substitute1Name = null;
      let substitute2Name = null;
      
      if (approval.currentStep?.userId) {
        const [user1] = await db.select({ firstName: users.firstName, lastName: users.lastName })
          .from(users).where(eq(users.id, approval.currentStep.userId));
        if (user1) approver1Name = `${user1.firstName} ${user1.lastName}`.trim();
      }
      if (approval.currentStep?.userId2) {
        const [user2] = await db.select({ firstName: users.firstName, lastName: users.lastName })
          .from(users).where(eq(users.id, approval.currentStep.userId2));
        if (user2) approver2Name = `${user2.firstName} ${user2.lastName}`.trim();
      }
      if (approval.currentStep?.substituteUserId) {
        const [sub1] = await db.select({ firstName: users.firstName, lastName: users.lastName })
          .from(users).where(eq(users.id, approval.currentStep.substituteUserId));
        if (sub1) substitute1Name = `${sub1.firstName} ${sub1.lastName}`.trim();
      }
      if (approval.currentStep?.substituteUserId2) {
        const [sub2] = await db.select({ firstName: users.firstName, lastName: users.lastName })
          .from(users).where(eq(users.id, approval.currentStep.substituteUserId2));
        if (sub2) substitute2Name = `${sub2.firstName} ${sub2.lastName}`.trim();
      }
      
      // Determine if current user can approve this job (includes substitutes)
      const canApprove = 
        approval.currentStep?.userId === userId || 
        approval.currentStep?.userId2 === userId ||
        approval.currentStep?.substituteUserId === userId ||
        approval.currentStep?.substituteUserId2 === userId;
      
      // Check if user is acting as substitute
      const isSubstitute = 
        (approval.currentStep?.substituteUserId === userId && approval.currentStep?.userId !== userId) ||
        (approval.currentStep?.substituteUserId2 === userId && approval.currentStep?.userId2 !== userId);
      
      return {
        ...approval,
        approver1Name,
        approver2Name,
        substitute1Name,
        substitute2Name,
        canApprove,
        isSubstitute,
        isAdmin
      };
    }));
    
    // If not admin, filter to only show jobs where user is an approver
    if (!isAdmin) {
      return enrichedJobs.filter(job => job.canApprove);
    }
    
    return enrichedJobs;
  }

  private async recalculateSlaFromApproval(job: any): Promise<Date> {
    let slaLimitDays = 14;

    if (job.divisionId) {
      const [division] = await db.select().from(divisions).where(eq(divisions.id, job.divisionId));
      if (division?.slaLimit) slaLimitDays = division.slaLimit;
    }
    if (slaLimitDays === 14 && job.clientId) {
      const client = await this.getClient(job.clientId);
      if (client?.slaLimit) slaLimitDays = client.slaLimit;
    }
    if (slaLimitDays === 14 && job.organizationId) {
      const org = await this.getOrganization(job.organizationId);
      if (org?.defaultSlaLimit) slaLimitDays = org.defaultSlaLimit;
    }

    const deadline = new Date();
    deadline.setDate(deadline.getDate() + slaLimitDays);
    return deadline;
  }

  async approveJob(jobId: string, userId: string, comments?: string): Promise<any> {
    // Get the job and current workflow step
    const [job] = await db
      .select()
      .from(jobs)
      .where(eq(jobs.id, jobId));

    if (!job) {
      throw new Error('Job not found');
    }

    if (job.approvalStatus !== 'pending') {
      throw new Error('Job is not pending approval');
    }

    // Resolve the post-approval status from the workflow configuration
    let postApprovalStatusKey = 'em_recrutamento';
    if (job.approvalWorkflowId) {
      const [wf] = await db
        .select()
        .from(approvalWorkflows)
        .where(eq(approvalWorkflows.id, job.approvalWorkflowId));
      if (wf?.postApprovalStatusId) {
        const [targetStatus] = await db
          .select()
          .from(jobStatuses)
          .where(eq(jobStatuses.id, wf.postApprovalStatusId));
        if (targetStatus) {
          postApprovalStatusKey = targetStatus.key;
        }
      }
    }

    // Get current workflow step
    const [currentStep] = await db
      .select()
      .from(approvalWorkflowSteps)
      .where(and(
        eq(approvalWorkflowSteps.workflowId, job.approvalWorkflowId!),
        eq(approvalWorkflowSteps.stepOrder, job.currentApprovalStep!)
      ));

    if (!currentStep) {
      throw new Error('Workflow step not found');
    }

    // Check if user is authorized to approve (main approver or substitute)
    const isMainApprover1 = currentStep.userId === userId;
    const isMainApprover2 = currentStep.userId2 === userId;
    const isSubstitute1 = currentStep.substituteUserId === userId;
    const isSubstitute2 = currentStep.substituteUserId2 === userId;
    
    const canUserApprove = isMainApprover1 || isMainApprover2 || isSubstitute1 || isSubstitute2;
    
    if (!canUserApprove) {
      throw new Error('You are not authorized to approve this job');
    }

    // Check if this is a dual approval step
    const isDualApproval = currentStep.stepType === 'dual';

    if (isDualApproval) {
      // Check if there's already a history record for this step
      const [existingHistory] = await db
        .select()
        .from(jobApprovalHistory)
        .where(and(
          eq(jobApprovalHistory.jobId, jobId),
          eq(jobApprovalHistory.workflowStepId, currentStep.id)
        ));

      if (existingHistory) {
        // There's already one approval - check if this is the second approver
        if (existingHistory.approvedBy === userId) {
          throw new Error('You have already approved this step');
        }

        // This is the second approval - update the existing record
        await db
          .update(jobApprovalHistory)
          .set({
            approvedBy2: userId,
            approvedAt2: new Date(),
            status: 'approved',
            updatedAt: new Date(),
          })
          .where(eq(jobApprovalHistory.id, existingHistory.id));

        // Both approvers have approved - proceed to next step or complete
        const allSteps = await db
          .select()
          .from(approvalWorkflowSteps)
          .where(eq(approvalWorkflowSteps.workflowId, job.approvalWorkflowId!))
          .orderBy(approvalWorkflowSteps.stepOrder);

        const isLastStep = currentStep.stepOrder === allSteps.length;

        if (isLastStep) {
          const newSlaDeadline = await this.recalculateSlaFromApproval(job);
          await db
            .update(jobs)
            .set({
              approvalStatus: 'approved',
              approvedBy: userId,
              approvedAt: new Date(),
              status: postApprovalStatusKey,
              slaDeadline: newSlaDeadline,
              updatedAt: new Date(),
            })
            .where(eq(jobs.id, jobId));

          return { success: true, message: 'Vaga aprovada com sucesso! Ambos aprovadores concordaram.', approved: true };
        } else {
          // Check if next step actually exists before advancing
          const nextStep = allSteps.find(s => s.stepOrder === currentStep.stepOrder + 1);
          if (!nextStep) {
            const newSlaDeadline = await this.recalculateSlaFromApproval(job);
            await db
              .update(jobs)
              .set({
                approvalStatus: 'approved',
                approvedBy: userId,
                approvedAt: new Date(),
                status: postApprovalStatusKey,
                slaDeadline: newSlaDeadline,
                updatedAt: new Date(),
              })
              .where(eq(jobs.id, jobId));
            return { success: true, message: 'Vaga aprovada com sucesso! Todas as etapas foram concluídas.', approved: true };
          }
          
          // Move to next step
          await db
            .update(jobs)
            .set({
              currentApprovalStep: currentStep.stepOrder + 1,
              updatedAt: new Date(),
            })
            .where(eq(jobs.id, jobId));

          return { success: true, message: 'Etapa aprovada! Ambos aprovadores concordaram. Avançando para próxima etapa.', approved: false };
        }
      } else {
        // This is the first approval - create a pending record
        await db.insert(jobApprovalHistory).values({
          jobId,
          workflowStepId: currentStep.id,
          stepName: `Etapa ${currentStep.stepOrder}`,
          stepOrder: currentStep.stepOrder,
          status: 'pending', // Still pending second approval
          approvedBy: userId,
          comments: comments || null,
          approvedAt: new Date(),
        });

        return { 
          success: true, 
          message: 'Sua aprovação foi registrada. Aguardando aprovação do segundo aprovador.', 
          approved: false,
          waitingSecondApproval: true
        };
      }
    } else {
      // Single approval - UPDATE existing pending record instead of creating a new one
      const [existingHistory] = await db
        .select()
        .from(jobApprovalHistory)
        .where(and(
          eq(jobApprovalHistory.jobId, jobId),
          eq(jobApprovalHistory.workflowStepId, currentStep.id),
          eq(jobApprovalHistory.status, 'pending')
        ));

      if (existingHistory) {
        // Update the existing pending record
        await db
          .update(jobApprovalHistory)
          .set({
            status: 'approved',
            approvedBy: userId,
            comments: comments || null,
            approvedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(jobApprovalHistory.id, existingHistory.id));
      } else {
        // No existing record found - create a new one (shouldn't happen but fallback)
        await db.insert(jobApprovalHistory).values({
          jobId,
          workflowStepId: currentStep.id,
          stepName: `Etapa ${currentStep.stepOrder}`,
          stepOrder: currentStep.stepOrder,
          status: 'approved',
          approvedBy: userId,
          comments: comments || null,
          approvedAt: new Date(),
        });
      }

      const allSteps = await db
        .select()
        .from(approvalWorkflowSteps)
        .where(eq(approvalWorkflowSteps.workflowId, job.approvalWorkflowId!))
        .orderBy(approvalWorkflowSteps.stepOrder);

      const isLastStep = currentStep.stepOrder === allSteps.length;

      if (isLastStep) {
        const newSlaDeadline = await this.recalculateSlaFromApproval(job);
        await db
          .update(jobs)
          .set({
            approvalStatus: 'approved',
            approvedBy: userId,
            approvedAt: new Date(),
            status: postApprovalStatusKey,
            slaDeadline: newSlaDeadline,
            updatedAt: new Date(),
          })
          .where(eq(jobs.id, jobId));

        return { success: true, message: 'Job approved successfully', approved: true };
      } else {
        // Check if next step actually exists before advancing
        const nextStep = allSteps.find(s => s.stepOrder === currentStep.stepOrder + 1);
        if (!nextStep) {
          const newSlaDeadline2 = await this.recalculateSlaFromApproval(job);
          await db
            .update(jobs)
            .set({
              approvalStatus: 'approved',
              approvedBy: userId,
              approvedAt: new Date(),
              status: postApprovalStatusKey,
              slaDeadline: newSlaDeadline2,
              updatedAt: new Date(),
            })
            .where(eq(jobs.id, jobId));
          return { success: true, message: 'Job approved successfully', approved: true };
        }
        
        await db
          .update(jobs)
          .set({
            currentApprovalStep: currentStep.stepOrder + 1,
            updatedAt: new Date(),
          })
          .where(eq(jobs.id, jobId));

        return { success: true, message: 'Approval recorded, moved to next step', approved: false };
      }
    }
  }

  async rejectJob(jobId: string, userId: string, reason: string): Promise<any> {
    // Get the job and current workflow step
    const [job] = await db
      .select()
      .from(jobs)
      .where(eq(jobs.id, jobId));

    if (!job) {
      throw new Error('Job not found');
    }

    if (job.approvalStatus !== 'pending') {
      throw new Error('Job is not pending approval');
    }

    // Get current workflow step
    const [currentStep] = await db
      .select()
      .from(approvalWorkflowSteps)
      .where(and(
        eq(approvalWorkflowSteps.workflowId, job.approvalWorkflowId!),
        eq(approvalWorkflowSteps.stepOrder, job.currentApprovalStep!)
      ));

    if (!currentStep) {
      throw new Error('Workflow step not found');
    }

    // Check if user is authorized to reject (main approver or substitute)
    const isMainApprover1 = currentStep.userId === userId;
    const isMainApprover2 = currentStep.userId2 === userId;
    const isSubstitute1 = currentStep.substituteUserId === userId;
    const isSubstitute2 = currentStep.substituteUserId2 === userId;
    
    const canUserReject = isMainApprover1 || isMainApprover2 || isSubstitute1 || isSubstitute2;
    
    if (!canUserReject) {
      throw new Error('You are not authorized to reject this job');
    }

    // UPDATE existing pending record instead of creating a new one
    const [existingHistory] = await db
      .select()
      .from(jobApprovalHistory)
      .where(and(
        eq(jobApprovalHistory.jobId, jobId),
        eq(jobApprovalHistory.workflowStepId, currentStep.id),
        eq(jobApprovalHistory.status, 'pending')
      ));

    if (existingHistory) {
      // Update the existing pending record
      await db
        .update(jobApprovalHistory)
        .set({
          status: 'rejected',
          approvedBy: userId,
          comments: reason,
          approvedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(jobApprovalHistory.id, existingHistory.id));
    } else {
      // No existing record found - create a new one (shouldn't happen but fallback)
      await db.insert(jobApprovalHistory).values({
        jobId,
        workflowStepId: currentStep.id,
        stepName: `Etapa ${currentStep.stepOrder}`,
        stepOrder: currentStep.stepOrder,
        status: 'rejected',
        approvedBy: userId,
        comments: reason,
        approvedAt: new Date(),
      });
    }

    // Mark all subsequent pending approval steps as rejected (since job was rejected)
    await db
      .update(jobApprovalHistory)
      .set({
        status: 'rejected',
        comments: 'Vaga reprovada em etapa anterior',
        updatedAt: new Date(),
      })
      .where(and(
        eq(jobApprovalHistory.jobId, jobId),
        eq(jobApprovalHistory.status, 'pending'),
        gt(jobApprovalHistory.stepOrder, currentStep.stepOrder)
      ));

    // Reject the job - update both approvalStatus and status
    await db
      .update(jobs)
      .set({
        approvalStatus: 'rejected',
        status: 'reprovada',
        approvedBy: userId,
        approvedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(jobs.id, jobId));

    return { success: true, message: 'Job rejected successfully' };
  }

  async getAllApprovalHistory(organizationId?: string | null): Promise<any[]> {
    // MULTI-TENANCY: Filter by organizationId through jobs table
    // null = super admin sees all, specific UUID = filter by org
    // undefined = error (should never happen)
    if (organizationId === undefined) {
      throw new Error('getAllApprovalHistory: organizationId is required (use null for super admin)');
    }
    
    let query = db
      .select({
        history: jobApprovalHistory,
        job: jobs,
        approver: users,
        company: companies,
        client: clients,
        profession: professions,
      })
      .from(jobApprovalHistory)
      .leftJoin(jobs, eq(jobApprovalHistory.jobId, jobs.id))
      .leftJoin(users, eq(jobApprovalHistory.approvedBy, users.id))
      .leftJoin(companies, eq(jobs.companyId, companies.id))
      .leftJoin(clients, eq(jobs.clientId, clients.id))
      .leftJoin(professions, eq(jobs.professionId, professions.id));
    
    // Apply organization filter if not super admin
    const conditions: any[] = [
      inArray(jobApprovalHistory.status, ['approved', 'rejected']),
    ];
    if (organizationId !== null) {
      conditions.push(eq(jobs.organizationId, organizationId));
    }
    query = query.where(and(...conditions));
    
    const history = await query.orderBy(desc(jobApprovalHistory.approvedAt));

    return history;
  }

  async getJobApprovalHistoryForJob(jobId: string): Promise<any[]> {
    const history = await db
      .select({
        id: jobApprovalHistory.id,
        stepName: jobApprovalHistory.stepName,
        stepOrder: jobApprovalHistory.stepOrder,
        status: jobApprovalHistory.status,
        comments: jobApprovalHistory.comments,
        approvedBy: jobApprovalHistory.approvedBy,
        approvedAt: jobApprovalHistory.approvedAt,
        approvedBy2: jobApprovalHistory.approvedBy2,
        approvedAt2: jobApprovalHistory.approvedAt2,
        approver1Name: sql<string>`u1.first_name || ' ' || u1.last_name`.as('approver1Name'),
        approver1Email: sql<string>`u1.email`.as('approver1Email'),
        approver2Name: sql<string>`u2.first_name || ' ' || u2.last_name`.as('approver2Name'),
        approver2Email: sql<string>`u2.email`.as('approver2Email'),
      })
      .from(jobApprovalHistory)
      .leftJoin(sql`users u1`, sql`${jobApprovalHistory.approvedBy} = u1.id`)
      .leftJoin(sql`users u2`, sql`${jobApprovalHistory.approvedBy2} = u2.id`)
      .where(eq(jobApprovalHistory.jobId, jobId))
      .orderBy(jobApprovalHistory.stepOrder);

    return history;
  }

  // Organization operations (Multi-tenant support)
  async getOrganizations(): Promise<Organization[]> {
    const allOrganizations = await db.select().from(organizations).orderBy(desc(organizations.createdAt));
    return allOrganizations;
  }

  async getOrganization(id: string): Promise<Organization | undefined> {
    const [organization] = await db.select().from(organizations).where(eq(organizations.id, id));
    return organization;
  }

  async createOrganization(organizationData: InsertOrganization): Promise<Organization> {
    const [organization] = await db.insert(organizations).values(organizationData).returning();
    return organization;
  }

  async updateOrganization(id: string, organizationData: Partial<InsertOrganization>): Promise<Organization> {
    const [organization] = await db
      .update(organizations)
      .set({ ...organizationData, updatedAt: new Date() })
      .where(eq(organizations.id, id))
      .returning();
    return organization;
  }

  async deleteOrganization(id: string): Promise<void> {
    await db.delete(organizations).where(eq(organizations.id, id));
  }

  // Financial operations (Invoices and Payments)
  async getInvoices(): Promise<Invoice[]> {
    const allInvoices = await db.select().from(invoices).orderBy(desc(invoices.createdAt));
    return allInvoices;
  }

  async getInvoicesByOrganization(organizationId: string): Promise<Invoice[]> {
    const orgInvoices = await db
      .select()
      .from(invoices)
      .where(eq(invoices.organizationId, organizationId))
      .orderBy(desc(invoices.createdAt));
    return orgInvoices;
  }

  async getInvoice(id: string): Promise<Invoice | undefined> {
    const [invoice] = await db.select().from(invoices).where(eq(invoices.id, id));
    return invoice;
  }

  async createInvoice(invoiceData: InsertInvoice): Promise<Invoice> {
    const [invoice] = await db.insert(invoices).values(invoiceData).returning();
    return invoice;
  }

  async updateInvoice(id: string, invoiceData: Partial<InsertInvoice>): Promise<Invoice> {
    const [invoice] = await db
      .update(invoices)
      .set({ ...invoiceData, updatedAt: new Date() })
      .where(eq(invoices.id, id))
      .returning();
    return invoice;
  }

  async deleteInvoice(id: string): Promise<void> {
    await db.delete(invoices).where(eq(invoices.id, id));
  }

  async markInvoiceAsPaid(id: string, paidDate: Date, paymentMethod: string): Promise<Invoice> {
    const [invoice] = await db
      .update(invoices)
      .set({ 
        status: 'paid',
        paidDate,
        paymentMethod,
        updatedAt: new Date()
      })
      .where(eq(invoices.id, id))
      .returning();
    return invoice;
  }

  // Payment History operations
  async getPaymentsByInvoice(invoiceId: string): Promise<PaymentHistory[]> {
    const payments = await db
      .select()
      .from(paymentHistory)
      .where(eq(paymentHistory.invoiceId, invoiceId))
      .orderBy(desc(paymentHistory.createdAt));
    return payments;
  }

  async createPayment(paymentData: InsertPaymentHistory): Promise<PaymentHistory> {
    const [payment] = await db.insert(paymentHistory).values(paymentData).returning();
    return payment;
  }

  // Plan operations
  async getPlans(): Promise<Plan[]> {
    const allPlans = await db
      .select()
      .from(plans)
      .orderBy(plans.displayOrder, desc(plans.createdAt));
    return allPlans;
  }

  async getPlan(id: string): Promise<Plan | undefined> {
    const [plan] = await db.select().from(plans).where(eq(plans.id, id));
    return plan;
  }

  async createPlan(planData: InsertPlan): Promise<Plan> {
    const [plan] = await db.insert(plans).values(planData).returning();
    return plan;
  }

  async updatePlan(id: string, planData: Partial<InsertPlan>): Promise<Plan> {
    const [plan] = await db
      .update(plans)
      .set({ ...planData, updatedAt: new Date() })
      .where(eq(plans.id, id))
      .returning();
    return plan;
  }

  async deletePlan(id: string): Promise<void> {
    await db.delete(plans).where(eq(plans.id, id));
  }

  // Blacklist Candidates operations
  async getBlacklistCandidates(organizationId?: string | null): Promise<BlacklistCandidate[]> {
    // CRITICAL: Enforce multi-tenancy
    if (organizationId === undefined) {
      throw new Error("getBlacklistCandidates() requires explicit organizationId");
    }
    
    if (organizationId === null) {
      // Super Admin: all blacklisted candidates
      return await db
        .select()
        .from(blacklistCandidates)
        .orderBy(desc(blacklistCandidates.createdAt));
    }
    
    // Organization: filter by organizationId
    return await db
      .select()
      .from(blacklistCandidates)
      .where(eq(blacklistCandidates.organizationId, organizationId))
      .orderBy(desc(blacklistCandidates.createdAt));
  }

  async getBlacklistCandidate(id: string): Promise<BlacklistCandidate | undefined> {
    const [candidate] = await db
      .select()
      .from(blacklistCandidates)
      .where(eq(blacklistCandidates.id, id));
    return candidate;
  }

  async getBlacklistCandidateByCPF(cpf: string): Promise<BlacklistCandidate | undefined> {
    const [candidate] = await db
      .select()
      .from(blacklistCandidates)
      .where(eq(blacklistCandidates.cpf, cpf));
    return candidate;
  }

  async createBlacklistCandidate(candidateData: InsertBlacklistCandidate): Promise<BlacklistCandidate> {
    const [candidate] = await db
      .insert(blacklistCandidates)
      .values(candidateData)
      .returning();
    return candidate;
  }

  async updateBlacklistCandidate(id: string, candidateData: Partial<InsertBlacklistCandidate>): Promise<BlacklistCandidate> {
    const [candidate] = await db
      .update(blacklistCandidates)
      .set({ ...candidateData, updatedAt: new Date() })
      .where(eq(blacklistCandidates.id, id))
      .returning();
    return candidate;
  }

  async deleteBlacklistCandidate(id: string): Promise<void> {
    await db.delete(blacklistCandidates).where(eq(blacklistCandidates.id, id));
  }

  // Senior HCM Integration operations
  async getSeniorIntegrationSettings(organizationId: string): Promise<SeniorIntegrationSetting | undefined> {
    const [settings] = await db
      .select()
      .from(seniorIntegrationSettings)
      .where(eq(seniorIntegrationSettings.organizationId, organizationId));
    return settings;
  }

  async createOrUpdateSeniorIntegrationSettings(
    organizationId: string,
    settingsData: InsertSeniorIntegrationSetting
  ): Promise<SeniorIntegrationSetting> {
    // Ensure sensitive data is encrypted before storage
    const encryptedData = { ...settingsData };
    if (settingsData.apiUrl && !isEncrypted(settingsData.apiUrl)) {
      encryptedData.apiUrl = encrypt(settingsData.apiUrl);
    }
    if (settingsData.apiKey && !isEncrypted(settingsData.apiKey)) {
      encryptedData.apiKey = encrypt(settingsData.apiKey);
    }

    const existing = await this.getSeniorIntegrationSettings(organizationId);
    
    if (existing) {
      // Update existing settings
      const [updated] = await db
        .update(seniorIntegrationSettings)
        .set({ ...encryptedData, updatedAt: new Date() })
        .where(eq(seniorIntegrationSettings.organizationId, organizationId))
        .returning();
      return updated;
    } else {
      // Create new settings
      const [created] = await db
        .insert(seniorIntegrationSettings)
        .values({
          organizationId,
          ...encryptedData,
        })
        .returning();
      return created;
    }
  }

  async testSeniorConnection(organizationId: string): Promise<{
    success: boolean;
    health: boolean;
    tablesCount: number;
    employeesCount: number;
    error?: string;
  }> {
    const settings = await this.getSeniorIntegrationSettings(organizationId);
    
    if (!settings) {
      return {
        success: false,
        health: false,
        tablesCount: 0,
        employeesCount: 0,
        error: "Integration settings not found",
      };
    }

    // Decrypt credentials before use
    const { apiUrl, apiKey } = decryptSeniorCredentials(settings);
    const service = createSeniorIntegrationService({
      apiUrl,
      apiKey,
    });

    const result = await service.testConnection();

    // Update last sync status
    await db
      .update(seniorIntegrationSettings)
      .set({
        lastSyncAt: new Date(),
        lastSyncStatus: result.success ? "success" : "error",
        lastSyncError: result.error || null,
        updatedAt: new Date(),
      })
      .where(eq(seniorIntegrationSettings.organizationId, organizationId));

    return result;
  }

  async updateSeniorIntegrationSyncStatus(
    organizationId: string,
    status: string,
    message: string | null,
    error: string | null
  ): Promise<void> {
    await db
      .update(seniorIntegrationSettings)
      .set({
        lastSyncAt: new Date(),
        lastSyncStatus: status,
        lastSyncError: error,
        updatedAt: new Date(),
      })
      .where(eq(seniorIntegrationSettings.organizationId, organizationId));
  }

  async getSeniorEmployees(organizationId: string): Promise<any[]> {
    const settings = await this.getSeniorIntegrationSettings(organizationId);
    
    if (!settings || !settings.isActive) {
      throw new Error("Senior integration is not configured or not active");
    }

    const { apiUrl, apiKey } = decryptSeniorCredentials(settings);
    const service = createSeniorIntegrationService({
      apiUrl,
      apiKey,
    });

    return await service.getActiveEmployees();
  }

  async getSeniorDepartments(organizationId: string): Promise<any[]> {
    const settings = await this.getSeniorIntegrationSettings(organizationId);
    
    if (!settings || !settings.isActive) {
      throw new Error("Senior integration is not configured or not active");
    }

    const { apiUrl, apiKey } = decryptSeniorCredentials(settings);
    const service = createSeniorIntegrationService({
      apiUrl,
      apiKey,
    });

    return await service.getDepartments();
  }

  async getSeniorPositions(organizationId: string): Promise<any[]> {
    const settings = await this.getSeniorIntegrationSettings(organizationId);
    
    if (!settings || !settings.isActive) {
      throw new Error("Senior integration is not configured or not active");
    }

    const { apiUrl, apiKey } = decryptSeniorCredentials(settings);
    const service = createSeniorIntegrationService({
      apiUrl,
      apiKey,
    });

    return await service.getPositions();
  }

  async executeSeniorQuery(organizationId: string, sqlText: string): Promise<any[]> {
    const settings = await this.getSeniorIntegrationSettings(organizationId);
    
    if (!settings || !settings.isActive) {
      throw new Error("Senior integration is not configured or not active");
    }

    const { apiUrl, apiKey } = decryptSeniorCredentials(settings);
    const service = createSeniorIntegrationService({
      apiUrl,
      apiKey,
    });

    return await service.executeQuery(sqlText);
  }

  async syncCompaniesFromSenior(organizationId: string): Promise<{ imported: number; skipped: number; errors: string[] }> {
    const settings = await this.getSeniorIntegrationSettings(organizationId);
    if (!settings || !settings.isActive) {
      throw new Error("Senior integration not configured or not active");
    }

    const { apiUrl, apiKey } = decryptSeniorCredentials(settings);
    const queryResponse = await fetch(`${apiUrl}/query`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      body: JSON.stringify({ 
        sqlText: 'SELECT numemp, nomemp, apeemp, sigemp, numtel, numfax, dddtel, dditel FROM r030emp ORDER BY numemp' 
      }),
    });

    if (!queryResponse.ok) {
      throw new Error(`Query failed: ${queryResponse.status}`);
    }

    const seniorCompanies = await queryResponse.json();
    let imported = 0;
    let skipped = 0;
    const errors: string[] = [];

    if (!Array.isArray(seniorCompanies) || seniorCompanies.length === 0) {
      return { imported: 0, skipped: 0, errors: [] };
    }

    // Get existing companies to check for duplicates
    const existingCompanies = await this.getCompanies(organizationId);

    // Import each company
    for (const seniorCompany of seniorCompanies) {
      try {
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

        // Create company
        const companyData = {
          organizationId,
          name: seniorCompany.nomemp || `Company ${seniorCompany.numemp}`,
          phone: phone,
          description: seniorCompany.apeemp || '',
          seniorId: seniorCompany.numemp.toString(),
          importedFromSenior: true,
          lastSyncedAt: new Date(),
        };

        await this.createCompany(companyData);
        imported++;
      } catch (error) {
        console.error(`Error importing company ${seniorCompany.nomemp}:`, error);
        errors.push(`${seniorCompany.nomemp}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    return { imported, skipped, errors };
  }

  async syncProfessionsFromSenior(organizationId: string): Promise<{ imported: number; skipped: number; errors: string[] }> {
    const settings = await this.getSeniorIntegrationSettings(organizationId);
    if (!settings || !settings.isActive) {
      throw new Error("Senior integration not configured or not active");
    }

    const { apiUrl, apiKey } = decryptSeniorCredentials(settings);
    const service = createSeniorIntegrationService({
      apiUrl,
      apiKey,
    });

    try {
      const seniorPositions = await service.getPositions();
      let imported = 0;
      let skipped = 0;
      const errors: string[] = [];

      if (!Array.isArray(seniorPositions) || seniorPositions.length === 0) {
        return { imported: 0, skipped: 0, errors: [] };
      }

      // Get ALL existing professions (no org filter) to check for duplicates globally
      const existingProfessions = await db.select().from(professions).where(eq(professions.isActive, true));
      const existingByName = new Set(existingProfessions.map(p => p.name?.trim().toUpperCase()));
      const existingBySeniorId = new Set(existingProfessions.filter(p => p.seniorId).map(p => p.seniorId));

      for (const seniorPosition of seniorPositions) {
        try {
          const name = (seniorPosition.positionName || '').trim();
          const seniorId = seniorPosition.positionCode?.toString();

          if (existingByName.has(name.toUpperCase()) || (seniorId && existingBySeniorId.has(seniorId))) {
            skipped++;
            continue;
          }

          const professionData = {
            name: name || `Position ${seniorPosition.positionCode}`,
            category: 'general',
            seniorId,
            organizationId,
            isActive: true,
          };

          await this.createProfession(professionData as any);
          existingByName.add(name.toUpperCase());
          if (seniorId) existingBySeniorId.add(seniorId);
          imported++;
        } catch (error) {
          console.error(`Error importing profession ${seniorPosition.positionName}:`, error);
          errors.push(`${seniorPosition.positionName}: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
      }

      return { imported, skipped, errors };
    } catch (error) {
      console.error("Error syncing professions from Senior:", error);
      throw error;
    }
  }

  async syncSeniorData(organizationId: string): Promise<{
    success: boolean;
    message: string;
    syncedAt?: Date;
    error?: string;
  }> {
    try {
      const settings = await this.getSeniorIntegrationSettings(organizationId);
      
      if (!settings || !settings.isActive) {
        return {
          success: false,
          message: "Senior integration is not configured or not active",
          error: "Integration not configured",
        };
      }

      const { apiUrl, apiKey } = decryptSeniorCredentials(settings);
      const service = createSeniorIntegrationService({
        apiUrl,
        apiKey,
      });

      // Test connection first
      const testResult = await service.testConnection();
      
      if (!testResult.success) {
        await db
          .update(seniorIntegrationSettings)
          .set({
            lastSyncAt: new Date(),
            lastSyncStatus: "error",
            lastSyncError: testResult.error || "Connection test failed",
            updatedAt: new Date(),
          })
          .where(eq(seniorIntegrationSettings.organizationId, organizationId));

        return {
          success: false,
          message: "Connection test failed",
          error: testResult.error,
        };
      }

      // Fetch data from Senior
      const employees = await service.getActiveEmployees();
      const departments = await service.getDepartments();
      const positions = await service.getPositions();
      const companiesSync = await this.syncCompaniesFromSenior(organizationId);
      const professionsSync = await this.syncProfessionsFromSenior(organizationId);

      // Update last sync status
      const syncedAt = new Date();
      await db
        .update(seniorIntegrationSettings)
        .set({
          lastSyncAt: syncedAt,
          lastSyncStatus: "success",
          lastSyncError: null,
          updatedAt: new Date(),
        })
        .where(eq(seniorIntegrationSettings.organizationId, organizationId));

      return {
        success: true,
        message: `Successfully synced ${employees.length} employees, ${departments.length} departments, ${positions.length} positions, ${companiesSync.imported} companies, and ${professionsSync.imported} professions from Senior`,
        syncedAt,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      await db
        .update(seniorIntegrationSettings)
        .set({
          lastSyncAt: new Date(),
          lastSyncStatus: "error",
          lastSyncError: errorMessage,
          updatedAt: new Date(),
        })
        .where(eq(seniorIntegrationSettings.organizationId, organizationId));

      return {
        success: false,
        message: "Failed to sync data from Senior",
        error: errorMessage,
      };
    }
  }
  
  // Custom Roles operations
  async getCustomRoles(organizationId?: string | null): Promise<CustomRole[]> {
    const query = db.select().from(customRoles).orderBy(desc(customRoles.createdAt));
    if (organizationId !== undefined) {
      return await query.where(eq(customRoles.organizationId, organizationId));
    }
    return await query;
  }
  
  async getCustomRole(id: string): Promise<CustomRole | undefined> {
    const [role] = await db.select().from(customRoles).where(eq(customRoles.id, id));
    return role;
  }
  
  async createCustomRole(role: InsertCustomRole): Promise<CustomRole> {
    const [newRole] = await db.insert(customRoles).values(role).returning();
    return newRole;
  }
  
  async updateCustomRole(id: string, role: Partial<InsertCustomRole>): Promise<CustomRole> {
    const [updated] = await db
      .update(customRoles)
      .set({ ...role, updatedAt: new Date() })
      .where(eq(customRoles.id, id))
      .returning();
    return updated;
  }
  
  async deleteCustomRole(id: string): Promise<void> {
    await db.delete(customRoles).where(eq(customRoles.id, id));
  }
  
  // API Keys operations
  async getApiKeys(organizationId: string): Promise<any[]> {
    const keys = await db
      .select({
        id: apiKeys.id,
        name: apiKeys.name,
        isActive: apiKeys.isActive,
        expiresAt: apiKeys.expiresAt,
        lastUsedAt: apiKeys.lastUsedAt,
        permissions: apiKeys.permissions,
        createdAt: apiKeys.createdAt,
      })
      .from(apiKeys)
      .where(eq(apiKeys.organizationId, organizationId))
      .orderBy(desc(apiKeys.createdAt));
    
    return keys;
  }
  
  async getApiKeyByHash(hashedKey: string): Promise<any | undefined> {
    const [key] = await db
      .select()
      .from(apiKeys)
      .where(eq(apiKeys.key, hashedKey));
    return key;
  }
  
  async createApiKey(organizationId: string, name: string, createdBy?: string, permissions?: string[], clientId?: string | null, companyId?: string | null): Promise<{ key: string; apiKey: any }> {
    const plainTextKey = generateApiKey();
    const hashedKey = hashApiKey(plainTextKey);
    
    const finalPermissions = permissions && permissions.length > 0 ? permissions : ['read:jobs', 'write:applications'];
    
    const [newKey] = await db
      .insert(apiKeys)
      .values({
        organizationId,
        name,
        key: hashedKey,
        permissions: finalPermissions,
        createdBy: createdBy || null,
        clientId: clientId || null,
        companyId: companyId || null,
        isActive: true,
      })
      .returning();
    
    return {
      key: plainTextKey,
      apiKey: newKey,
    };
  }
  
  async updateApiKeyLastUsed(id: string): Promise<void> {
    await db
      .update(apiKeys)
      .set({ lastUsedAt: new Date() })
      .where(eq(apiKeys.id, id));
  }
  
  async revokeApiKey(id: string): Promise<void> {
    await db
      .update(apiKeys)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(apiKeys.id, id));
  }
  
  async deleteApiKey(id: string): Promise<void> {
    await db.delete(apiKeys).where(eq(apiKeys.id, id));
  }

  async getApiKeyById(id: string): Promise<any | undefined> {
    const [key] = await db
      .select()
      .from(apiKeys)
      .where(eq(apiKeys.id, id));
    return key;
  }

  async listApprovedJobsForOrg(organizationId: string, filters: {
    status?: string;
    companyId?: string;
    clientId?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<{ jobs: any[]; total: number }> {
    const page = filters.page || 1;
    const limit = Math.min(filters.limit || 20, 100);
    const offset = (page - 1) * limit;

    let query = db
      .select({
        id: jobs.id,
        jobCode: jobs.jobCode,
        purchaseOrder: jobs.purchaseOrder,
        title: jobs.title,
        description: jobs.description,
        contractType: jobs.contractType,
        vacancyQuantity: jobs.vacancyQuantity,
        salaryMin: jobs.salaryMin,
        city: jobs.city,
        state: jobs.state,
        admissionDate: jobs.admissionDate,
        openingReason: jobs.openingReason,
        status: jobs.status,
        createdAt: jobs.createdAt,
        updatedAt: jobs.updatedAt,
        profession: {
          id: professions.id,
          name: professions.name,
        },
        company: {
          id: companies.id,
          name: companies.name,
        },
      })
      .from(jobs)
      .leftJoin(professions, eq(jobs.professionId, professions.id))
      .leftJoin(companies, eq(jobs.companyId, companies.id))
      .where(
        and(
          eq(jobs.organizationId, organizationId),
          or(
            isNull(jobs.approvalStatus),
            ne(jobs.approvalStatus, 'pending')
          ),
          filters.status ? eq(jobs.status, filters.status) : sql`1=1`,
          filters.companyId ? eq(jobs.companyId, filters.companyId) : sql`1=1`,
          filters.clientId ? eq(jobs.clientId, filters.clientId) : sql`1=1`
        )
      )
      .$dynamic();

    const [jobsList, [countResult]] = await Promise.all([
      query.limit(limit).offset(offset),
      db
        .select({ count: count() })
        .from(jobs)
        .where(
          and(
            eq(jobs.organizationId, organizationId),
            or(
              isNull(jobs.approvalStatus),
              ne(jobs.approvalStatus, 'pending')
            ),
            filters.status ? eq(jobs.status, filters.status) : sql`1=1`,
            filters.companyId ? eq(jobs.companyId, filters.companyId) : sql`1=1`,
            filters.clientId ? eq(jobs.clientId, filters.clientId) : sql`1=1`
          )
        ),
    ]);

    return {
      jobs: jobsList,
      total: countResult?.count || 0,
    };
  }

  async findCandidateByEmailForOrg(email: string, organizationId: string): Promise<Candidate | undefined> {
    const [candidate] = await db
      .select()
      .from(candidates)
      .where(
        and(
          eq(candidates.email, email),
          eq(candidates.organizationId, organizationId)
        )
      )
      .limit(1);
    return candidate;
  }

  async validateJobOwnership(jobId: string, organizationId: string): Promise<boolean> {
    const [job] = await db
      .select({ id: jobs.id })
      .from(jobs)
      .where(
        and(
          eq(jobs.id, jobId),
          eq(jobs.organizationId, organizationId)
        )
      )
      .limit(1);
    return !!job;
  }

  // Email Settings operations
  async getEmailSettings(organizationId: string): Promise<EmailSetting | undefined> {
    const [settings] = await db.select().from(emailSettings).where(eq(emailSettings.organizationId, organizationId));
    return settings;
  }

  async createOrUpdateEmailSettings(
    organizationId: string,
    settingsData: Partial<InsertEmailSetting>,
    apiKeyCipher?: string | null
  ): Promise<EmailSetting> {
    const existing = await this.getEmailSettings(organizationId);

    const dataToUpsert: any = {
      ...settingsData,
      organizationId,
      updatedAt: new Date(),
    };

    // Only update apiKeyCipher if explicitly provided
    if (apiKeyCipher !== undefined) {
      dataToUpsert.apiKeyCipher = apiKeyCipher;
    }

    if (existing) {
      const [updated] = await db
        .update(emailSettings)
        .set(dataToUpsert)
        .where(eq(emailSettings.organizationId, organizationId))
        .returning();
      return updated;
    }

    const [created] = await db
      .insert(emailSettings)
      .values(dataToUpsert)
      .returning();
    return created;
  }

  async updateEmailSettingsTestStatus(organizationId: string, success: boolean, error?: string | null): Promise<void> {
    await db
      .update(emailSettings)
      .set({
        lastTestedAt: new Date(),
        lastTestStatus: success ? 'success' : 'error',
        lastTestError: error || null,
        updatedAt: new Date(),
      })
      .where(eq(emailSettings.organizationId, organizationId));
  }

  async upsertEmailSettings(organizationId: string, settingsData: any): Promise<EmailSetting> {
    const existing = await this.getEmailSettings(organizationId);

    const dataToUpsert: any = {
      ...settingsData,
      organizationId,
      updatedAt: new Date(),
    };

    if (existing) {
      const [updated] = await db
        .update(emailSettings)
        .set(dataToUpsert)
        .where(eq(emailSettings.organizationId, organizationId))
        .returning();
      return updated;
    }

    const [created] = await db
      .insert(emailSettings)
      .values(dataToUpsert)
      .returning();
    return created;
  }

  async getAiReports(organizationId: string): Promise<AiReport[]> {
    return db.select().from(aiReports)
      .where(eq(aiReports.organizationId, organizationId))
      .orderBy(desc(aiReports.createdAt));
  }

  async getAiReport(id: string): Promise<AiReport | undefined> {
    const [report] = await db.select().from(aiReports).where(eq(aiReports.id, id));
    return report;
  }

  async createAiReport(report: InsertAiReport): Promise<AiReport> {
    const [created] = await db.insert(aiReports).values(report).returning();
    return created;
  }

  async updateAiReport(id: string, data: Partial<InsertAiReport>): Promise<AiReport> {
    const [updated] = await db.update(aiReports)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(aiReports.id, id))
      .returning();
    return updated;
  }

  async deleteAiReport(id: string): Promise<void> {
    await db.delete(aiReports).where(eq(aiReports.id, id));
  }

  async getAutomations(organizationId: string): Promise<Automation[]> {
    return db.select().from(automations)
      .where(eq(automations.organizationId, organizationId))
      .orderBy(desc(automations.createdAt));
  }

  async getAutomation(id: string): Promise<Automation | undefined> {
    const [automation] = await db.select().from(automations).where(eq(automations.id, id));
    return automation;
  }

  async getActiveAutomations(organizationId: string, triggerType: string): Promise<Automation[]> {
    return db.select().from(automations)
      .where(and(
        eq(automations.organizationId, organizationId),
        eq(automations.triggerType, triggerType),
        eq(automations.isActive, true)
      ));
  }

  async createAutomation(automation: InsertAutomation): Promise<Automation> {
    const [created] = await db.insert(automations).values(automation).returning();
    return created;
  }

  async updateAutomation(id: string, data: Partial<InsertAutomation>): Promise<Automation> {
    const [updated] = await db.update(automations)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(automations.id, id))
      .returning();
    return updated;
  }

  async deleteAutomation(id: string): Promise<void> {
    await db.delete(automations).where(eq(automations.id, id));
  }

  async incrementAutomationExecution(id: string): Promise<void> {
    await db.update(automations)
      .set({
        executionCount: sql`COALESCE(execution_count, 0) + 1`,
        lastExecutedAt: new Date(),
      })
      .where(eq(automations.id, id));
  }

  async getKanbanCustomFields(organizationId: string): Promise<KanbanCustomField[]> {
    return db.select().from(kanbanCustomFields)
      .where(and(eq(kanbanCustomFields.organizationId, organizationId), eq(kanbanCustomFields.isActive, true)))
      .orderBy(kanbanCustomFields.displayOrder);
  }

  async createKanbanCustomField(data: InsertKanbanCustomField): Promise<KanbanCustomField> {
    const [field] = await db.insert(kanbanCustomFields).values(data).returning();
    return field;
  }

  async updateKanbanCustomField(id: string, data: Partial<InsertKanbanCustomField>): Promise<KanbanCustomField> {
    const [field] = await db.update(kanbanCustomFields).set(data).where(eq(kanbanCustomFields.id, id)).returning();
    return field;
  }

  async deleteKanbanCustomField(id: string): Promise<void> {
    await db.update(kanbanCustomFields).set({ isActive: false }).where(eq(kanbanCustomFields.id, id));
  }

  async getApplicationCustomValues(applicationId: string): Promise<ApplicationCustomValue[]> {
    return db.select().from(applicationCustomValues).where(eq(applicationCustomValues.applicationId, applicationId));
  }

  async upsertApplicationCustomValue(applicationId: string, fieldId: string, value: string | null): Promise<ApplicationCustomValue> {
    const existing = await db.select().from(applicationCustomValues)
      .where(and(eq(applicationCustomValues.applicationId, applicationId), eq(applicationCustomValues.fieldId, fieldId)));
    if (existing.length > 0) {
      const [updated] = await db.update(applicationCustomValues)
        .set({ value, updatedAt: new Date() })
        .where(eq(applicationCustomValues.id, existing[0].id))
        .returning();
      return updated;
    }
    const [created] = await db.insert(applicationCustomValues).values({ applicationId, fieldId, value }).returning();
    return created;
  }

  async getApplicationsCustomValuesBulk(applicationIds: string[]): Promise<ApplicationCustomValue[]> {
    if (applicationIds.length === 0) return [];
    return db.select().from(applicationCustomValues).where(inArray(applicationCustomValues.applicationId, applicationIds));
  }
}

export const storage = new DatabaseStorage();
