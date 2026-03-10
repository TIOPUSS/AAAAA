import { useQuery } from "@tanstack/react-query";
import { useAuth } from "./useAuth";

export interface UserPermissions {
  permissions: string[];
  role: string;
  isAdmin: boolean;
  isSuperAdmin: boolean;
}

interface OrgSettings {
  dpKanbanAllowedStatuses: string[] | null;
}

async function fetchPermissions(userId: string): Promise<UserPermissions> {
  const res = await fetch(`/api/permissions/user/${userId}`, {
    credentials: "include",
  });
  if (!res.ok) {
    throw new Error("Failed to fetch permissions");
  }
  return res.json();
}

async function fetchOrgSettings(): Promise<OrgSettings> {
  const res = await fetch(`/api/organization/settings`, {
    credentials: "include",
  });
  if (!res.ok) {
    return { dpKanbanAllowedStatuses: null };
  }
  return res.json();
}

export function usePermissions() {
  const { user } = useAuth();

  const { data: permissionsData, isLoading } = useQuery<UserPermissions>({
    queryKey: ["/api/permissions/user", user?.id],
    queryFn: () => fetchPermissions(user!.id),
    enabled: !!user?.id,
    staleTime: 5 * 60 * 1000,
  });

  const { data: orgSettings } = useQuery<OrgSettings>({
    queryKey: ["/api/organization/settings"],
    queryFn: fetchOrgSettings,
    enabled: !!user?.id,
    staleTime: 5 * 60 * 1000,
  });

  const hasPermission = (permission: string): boolean => {
    if (!permissionsData) return false;
    
    // Super admins and admins have all permissions
    if (permissionsData.isSuperAdmin || permissionsData.isAdmin) {
      return true;
    }

    return permissionsData.permissions.includes(permission);
  };

  const hasAnyPermission = (permissions: string[]): boolean => {
    return permissions.some(p => hasPermission(p));
  };

  const hasAllPermissions = (permissions: string[]): boolean => {
    return permissions.every(p => hasPermission(p));
  };

  // Module-specific permission checks
  const canAccessJobs = () => hasPermission('access_jobs');
  const canViewJobs = () => hasPermission('view_jobs') || hasPermission('access_jobs');
  const canCreateJobs = () => hasPermission('create_jobs');
  const canEditJobs = () => hasPermission('edit_jobs');
  const canDeleteJobs = () => hasPermission('delete_jobs');
  const canApproveJobs = () => hasPermission('approve_jobs');
  const canAssignToJobs = () => hasPermission('assign_to_jobs');

  const canAccessKanban = () => true; // All users can view Kanban
  const privilegedRoles = ['hr_manager', 'recruiter', 'departamento_pessoal'];
  const isPrivilegedRole = () => !!(permissionsData && (permissionsData.isAdmin || permissionsData.isSuperAdmin || privilegedRoles.includes(permissionsData.role)));

  const isDPWithAccess = (jobStatus?: string | null) => {
    if (!permissionsData) return false;
    if (permissionsData.role !== 'departamento_pessoal') return true;
    const dpAllowedStatuses = orgSettings?.dpKanbanAllowedStatuses;
    if (!dpAllowedStatuses || dpAllowedStatuses.length === 0) return true;
    if (!jobStatus) return false;
    return dpAllowedStatuses.includes(jobStatus);
  };

  const canEditKanban = (jobStatus?: string | null) => {
    if (!permissionsData) return false;
    if (permissionsData.isAdmin || permissionsData.isSuperAdmin) return true;
    if (!hasPermission('manage_applications')) return false;
    if (!isPrivilegedRole()) return false;
    return isDPWithAccess(jobStatus);
  };
  const canAddCandidates = (jobStatus?: string | null) => {
    if (!permissionsData) return false;
    if (permissionsData.isAdmin || permissionsData.isSuperAdmin) return true;
    if (!hasPermission('manage_applications')) return false;
    if (!isPrivilegedRole()) return false;
    return isDPWithAccess(jobStatus);
  };
  const canMoveCandidates = (jobStatus?: string | null) => {
    if (!permissionsData) return false;
    if (permissionsData.isAdmin || permissionsData.isSuperAdmin) return true;
    if (!hasPermission('manage_applications')) return false;
    if (!isPrivilegedRole()) return false;
    return isDPWithAccess(jobStatus);
  };
  const canManageCandidates = (jobStatus?: string | null) => {
    if (!permissionsData) return false;
    if (permissionsData.isAdmin || permissionsData.isSuperAdmin) return true;
    if (!hasPermission('manage_applications')) return false;
    if (!isPrivilegedRole()) return false;
    return isDPWithAccess(jobStatus);
  };
  const canViewApplications = () => hasPermission('view_applications');
  const canManageApplications = () => hasPermission('manage_applications');
  const canInterviewCandidates = () => hasPermission('interview_candidates');
  const canHireCandidates = () => hasPermission('hire_candidates');

  const canAccessCompanies = () => hasPermission('access_companies');
  const canViewCompanies = () => hasPermission('view_companies') || hasPermission('access_companies');
  const canCreateCompanies = () => hasPermission('create_companies');
  const canEditCompanies = () => hasPermission('edit_companies');
  const canDeleteCompanies = () => hasPermission('delete_companies');

  const canAccessClients = () => hasPermission('access_clients');
  const canViewClients = () => hasPermission('view_clients') || hasPermission('access_clients');
  const canCreateClients = () => hasPermission('create_clients');
  const canEditClients = () => hasPermission('edit_clients');
  const canDeleteClients = () => hasPermission('delete_clients');

  const canAccessUsers = () => hasPermission('access_users');
  const canViewUsers = () => hasPermission('view_users') || hasPermission('access_users');
  const canCreateUsers = () => hasPermission('create_users');
  const canEditUsers = () => hasPermission('edit_users');
  const canDeleteUsers = () => hasPermission('delete_users');

  const canAccessReports = () => hasPermission('access_reports');
  const canViewReports = () => hasPermission('view_reports') || hasPermission('access_reports');
  const canExportData = () => hasPermission('export_data');

  const canAccessApprovals = () => hasPermission('access_approvals');
  const canAccessWorkflow = () => hasPermission('access_workflow');
  const canAccessPermissions = () => hasPermission('access_permissions');
  const canAccessSettings = () => hasPermission('access_settings');
  const canAccessDashboard = () => hasPermission('access_dashboard');

  return {
    permissions: permissionsData?.permissions || [],
    role: permissionsData?.role || '',
    isAdmin: permissionsData?.isAdmin || false,
    isSuperAdmin: permissionsData?.isSuperAdmin || false,
    isLoading,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    // Jobs
    canAccessJobs,
    canViewJobs,
    canCreateJobs,
    canEditJobs,
    canDeleteJobs,
    canApproveJobs,
    canAssignToJobs,
    // Kanban
    canAccessKanban,
    canEditKanban,
    canAddCandidates,
    canMoveCandidates,
    canManageCandidates,
    canViewApplications,
    canManageApplications,
    canInterviewCandidates,
    canHireCandidates,
    // Companies
    canAccessCompanies,
    canViewCompanies,
    canCreateCompanies,
    canEditCompanies,
    canDeleteCompanies,
    // Clients
    canAccessClients,
    canViewClients,
    canCreateClients,
    canEditClients,
    canDeleteClients,
    // Users
    canAccessUsers,
    canViewUsers,
    canCreateUsers,
    canEditUsers,
    canDeleteUsers,
    // Reports
    canAccessReports,
    canViewReports,
    canExportData,
    // Other modules
    canAccessApprovals,
    canAccessWorkflow,
    canAccessPermissions,
    canAccessSettings,
    canAccessDashboard,
  };
}
