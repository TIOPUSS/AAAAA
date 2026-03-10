import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertCustomRoleSchema, type CustomRole } from "@shared/schema";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Shield, CheckCircle2, XCircle, Settings, Briefcase, Building2, Users,
  FileText, BarChart3, Download, UserCog, Lock, CheckSquare, Edit, Trash2,
  Eye, UserCheck, FolderKanban, CreditCard, ClipboardList, UserPlus,
  LayoutDashboard, Workflow, Plus, AlertCircle, ChevronRight, RotateCcw, Info
} from "lucide-react";

const roleLabels: Record<string, string> = {
  admin: "Administrador",
  hr_manager: "Gerente RH",
  recruiter: "Recrutador",
  interviewer: "Entrevistador",
  viewer: "Visualizador",
  approver: "Aprovador",
  manager: "Gestor",
  ti: "TI",
  departamento_pessoal: "Depto. Pessoal",
  requester: "Solicitante"
};

const roleIcons: Record<string, any> = {
  admin: Shield,
  hr_manager: UserCog,
  recruiter: Users,
  interviewer: UserCheck,
  viewer: Eye,
  approver: CheckSquare,
  manager: Briefcase,
  ti: Settings,
  departamento_pessoal: ClipboardList,
  requester: UserPlus,
};

const availableRoles = [
  "admin", "hr_manager", "recruiter", "interviewer", "viewer",
  "approver", "manager", "ti", "departamento_pessoal", "requester"
];

const permissionCategories = {
  "Acesso aos Modulos": {
    icon: LayoutDashboard,
    gradient: "from-blue-500 to-cyan-500",
    lightBg: "bg-blue-50/50 dark:bg-blue-950/20",
    permissions: [
      { key: "access_dashboard", label: "Dashboard", icon: LayoutDashboard, description: "Acessar dashboard com metricas e graficos" },
      { key: "access_jobs", label: "Vagas", icon: Briefcase, description: "Acessar modulo de gestao de vagas" },
      { key: "access_kanban", label: "Kanban", icon: FolderKanban, description: "Visualizar e gerenciar Kanban de vagas" },
      { key: "access_approvals", label: "Aprovacoes", icon: CheckSquare, description: "Acessar aprovacoes de vagas" },
      { key: "access_companies", label: "Empresas", icon: Building2, description: "Acessar cadastro de empresas" },
      { key: "access_clients", label: "Clientes", icon: Users, description: "Acessar cadastro de clientes" },
      { key: "access_users", label: "Usuarios", icon: UserCog, description: "Acessar cadastro de usuarios" },
      { key: "access_permissions", label: "Permissoes", icon: Lock, description: "Acessar gestao de permissoes" },
      { key: "access_workflow", label: "Workflow", icon: Workflow, description: "Acessar workflows de aprovacao" },
      { key: "access_settings", label: "Configuracoes", icon: Settings, description: "Acessar configuracoes do sistema" },
      { key: "access_reports", label: "Relatorios", icon: BarChart3, description: "Acessar relatorios do sistema" },
    ]
  },
  "Gestao de Vagas": {
    icon: Briefcase,
    gradient: "from-indigo-500 to-violet-500",
    lightBg: "bg-indigo-50/50 dark:bg-indigo-950/20",
    permissions: [
      { key: "create_jobs", label: "Criar Vagas", icon: Plus, description: "Criar novas vagas" },
      { key: "edit_jobs", label: "Editar Vagas", icon: Edit, description: "Editar vagas existentes" },
      { key: "delete_jobs", label: "Excluir Vagas", icon: Trash2, description: "Excluir vagas (restrito)" },
      { key: "view_jobs", label: "Visualizar Vagas", icon: Eye, description: "Visualizar detalhes das vagas" },
      { key: "approve_jobs", label: "Aprovar Vagas", icon: CheckCircle2, description: "Aprovar vagas no workflow" },
      { key: "assign_to_jobs", label: "Atribuir Vagas", icon: UserPlus, description: "Atribuir responsaveis as vagas" },
    ]
  },
  "Gestao de Empresas": {
    icon: Building2,
    gradient: "from-purple-500 to-pink-500",
    lightBg: "bg-purple-50/50 dark:bg-purple-950/20",
    permissions: [
      { key: "create_companies", label: "Criar Empresas", icon: Plus, description: "Criar novas empresas" },
      { key: "edit_companies", label: "Editar Empresas", icon: Edit, description: "Editar empresas existentes" },
      { key: "delete_companies", label: "Excluir Empresas", icon: Trash2, description: "Excluir empresas" },
      { key: "view_companies", label: "Visualizar Empresas", icon: Eye, description: "Visualizar detalhes das empresas" },
      { key: "manage_cost_centers", label: "Centros de Custo", icon: CreditCard, description: "Gerenciar centros de custo" },
    ]
  },
  "Gestao de Candidatos": {
    icon: Users,
    gradient: "from-cyan-500 to-teal-500",
    lightBg: "bg-cyan-50/50 dark:bg-cyan-950/20",
    permissions: [
      { key: "view_applications", label: "Ver Candidaturas", icon: Eye, description: "Visualizar candidaturas" },
      { key: "manage_applications", label: "Gerenciar Candidaturas", icon: ClipboardList, description: "Gerenciar candidaturas" },
      { key: "interview_candidates", label: "Entrevistar", icon: UserCheck, description: "Realizar entrevistas com candidatos" },
      { key: "hire_candidates", label: "Contratar", icon: UserPlus, description: "Aprovar contratacao de candidatos" },
    ]
  },
  "Administracao": {
    icon: Settings,
    gradient: "from-orange-500 to-amber-500",
    lightBg: "bg-orange-50/50 dark:bg-orange-950/20",
    permissions: [
      { key: "manage_users", label: "Gerenciar Usuarios", icon: Users, description: "Criar e editar usuarios" },
      { key: "manage_permissions", label: "Gerenciar Permissoes", icon: Lock, description: "Configurar permissoes e funcoes" },
    ]
  },
  "Relatorios": {
    icon: BarChart3,
    gradient: "from-emerald-500 to-green-500",
    lightBg: "bg-emerald-50/50 dark:bg-emerald-950/20",
    permissions: [
      { key: "view_reports", label: "Visualizar Relatorios", icon: FileText, description: "Visualizar relatorios do sistema" },
      { key: "export_data", label: "Exportar Dados", icon: Download, description: "Exportar dados em diversos formatos" },
    ]
  }
};

type CustomRoleFormData = {
  name: string;
  description?: string;
};

export default function Permissions() {
  const [selectedRole, setSelectedRole] = useState<string>("admin");
  const [isCustomRoleModalOpen, setIsCustomRoleModalOpen] = useState(false);
  const [editingCustomRole, setEditingCustomRole] = useState<CustomRole | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const customRoleForm = useForm<CustomRoleFormData>({
    resolver: zodResolver(insertCustomRoleSchema),
    defaultValues: { name: "", description: "" },
  });

  const { data: rolePermissions = [], isLoading: rolePermsLoading } = useQuery<any[]>({
    queryKey: ["/api/permissions/roles/permissions"],
  });

  const { data: customRoles = [] } = useQuery<CustomRole[]>({
    queryKey: ["/api/custom-roles"],
  });

  const { data: disabledSystemRoles = [] } = useQuery<string[]>({
    queryKey: ["/api/system-roles/disabled"],
  });

  const { data: orgSettings } = useQuery<any>({
    queryKey: ["/api/organization/settings"],
  });

  const { data: jobStatuses = [] } = useQuery<any[]>({
    queryKey: ["/api/job-statuses"],
  });

  const saveDpStatusesMutation = useMutation({
    mutationFn: async (statuses: string[] | null) => {
      const res = await apiRequest("PUT", "/api/organization/settings", { dpKanbanAllowedStatuses: statuses });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organization/settings"] });
      toast({ title: "Restricao de status do DP atualizada" });
    },
    onError: () => {
      toast({ title: "Erro ao salvar restricao de status", variant: "destructive" });
    }
  });

  const disableSystemRoleMutation = useMutation({
    mutationFn: async (roleId: string) => {
      const response = await apiRequest("POST", `/api/system-roles/disable/${roleId}`, {});
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/system-roles/disabled"] });
      toast({ title: "Funcao removida com sucesso!" });
      if (!selectedRole.startsWith('custom_') && selectedRole !== 'admin') {
        setSelectedRole('admin');
      }
    },
    onError: (error: any) => {
      toast({ title: "Erro", description: error.message || "Erro ao remover funcao.", variant: "destructive" });
    },
  });

  const enableSystemRoleMutation = useMutation({
    mutationFn: async (roleId: string) => {
      const response = await apiRequest("POST", `/api/system-roles/enable/${roleId}`, {});
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/system-roles/disabled"] });
      toast({ title: "Funcao restaurada com sucesso!" });
    },
    onError: (error: any) => {
      toast({ title: "Erro", description: error.message || "Erro ao restaurar funcao.", variant: "destructive" });
    },
  });

  const setupDefaultsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/permissions/setup-defaults", {});
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Permissoes padrao configuradas com sucesso" });
      queryClient.invalidateQueries({ queryKey: ["/api/permissions/roles/permissions"] });
    },
    onError: () => {
      toast({ title: "Erro ao configurar permissoes padrao", variant: "destructive" });
    }
  });

  const toggleRolePermissionMutation = useMutation({
    mutationFn: async (data: { role: string; permission: string; isGranted: boolean }) => {
      const res = await apiRequest("POST", "/api/permissions/roles/permissions/toggle", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/permissions/roles/permissions"] });
    },
    onError: () => {
      toast({ title: "Erro ao atualizar permissao", variant: "destructive" });
    }
  });

  const createCustomRoleMutation = useMutation({
    mutationFn: async (data: CustomRoleFormData) => {
      const response = await apiRequest("POST", "/api/custom-roles", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/custom-roles"] });
      toast({ title: "Funcao criada com sucesso!" });
      setIsCustomRoleModalOpen(false);
      customRoleForm.reset();
    },
    onError: (error: any) => {
      toast({ title: "Erro", description: error.message || "Erro ao criar funcao.", variant: "destructive" });
    },
  });

  const updateCustomRoleMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: CustomRoleFormData }) => {
      const response = await apiRequest("PUT", `/api/custom-roles/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/custom-roles"] });
      toast({ title: "Funcao atualizada com sucesso!" });
      setIsCustomRoleModalOpen(false);
      customRoleForm.reset();
      setEditingCustomRole(null);
    },
    onError: (error: any) => {
      toast({ title: "Erro", description: error.message || "Erro ao atualizar funcao.", variant: "destructive" });
    },
  });

  const deleteCustomRoleMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/custom-roles/${id}`, {});
      return { success: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/custom-roles"] });
      queryClient.invalidateQueries({ queryKey: ["/api/permissions/roles/permissions"] });
      toast({ title: "Funcao excluida com sucesso!" });
      if (selectedRole.startsWith('custom_')) {
        setSelectedRole(availableRoles[0]);
      }
    },
    onError: (error: any) => {
      toast({ title: "Erro", description: error.message || "Erro ao excluir funcao.", variant: "destructive" });
    },
  });

  const onSubmitCustomRole = (data: CustomRoleFormData) => {
    if (editingCustomRole) {
      updateCustomRoleMutation.mutate({ id: editingCustomRole.id, data });
    } else {
      createCustomRoleMutation.mutate(data);
    }
  };

  const handleCloseCustomRoleModal = () => {
    setIsCustomRoleModalOpen(false);
    setEditingCustomRole(null);
    customRoleForm.reset({ name: "", description: "" });
  };

  const allAvailableRoles = useMemo(() => {
    const enabledSystemRoles = availableRoles.filter(role => !disabledSystemRoles.includes(role));
    const customRoleIds = customRoles.map(cr => `custom_${cr.id}`);
    return [...enabledSystemRoles, ...customRoleIds];
  }, [customRoles, disabledSystemRoles]);

  const getRoleLabel = (roleId: string): string => {
    if (roleId.startsWith('custom_')) {
      const customRoleId = roleId.replace('custom_', '');
      const customRole = customRoles.find(cr => cr.id === customRoleId);
      return customRole?.name || roleId;
    }
    return roleLabels[roleId] || roleId;
  };

  const getRoleIcon = (roleId: string) => {
    if (roleId.startsWith('custom_')) return UserCog;
    return roleIcons[roleId] || Shield;
  };

  const hasPermission = (role: string, permission: string): boolean => {
    if (role === 'admin') return true;
    const perm = rolePermissions.find(
      (p: any) => p.role === role && p.permission === permission
    );
    return perm?.isGranted ?? false;
  };

  const handleTogglePermission = (role: string, permission: string, currentValue: boolean) => {
    toggleRolePermissionMutation.mutate({ role, permission, isGranted: !currentValue });
  };

  const permissionStats = useMemo(() => {
    let total = 0;
    let active = 0;
    Object.values(permissionCategories).forEach((category) => {
      category.permissions.forEach((perm) => {
        total++;
        if (hasPermission(selectedRole, perm.key)) active++;
      });
    });
    return { total, active, percentage: total > 0 ? Math.round((active / total) * 100) : 0 };
  }, [selectedRole, rolePermissions]);

  const handleToggleCategory = (categoryName: string, enable: boolean) => {
    const category = permissionCategories[categoryName as keyof typeof permissionCategories];
    category.permissions.forEach((perm: any) => {
      const currentValue = hasPermission(selectedRole, perm.key);
      if (currentValue !== enable) {
        handleTogglePermission(selectedRole, perm.key, currentValue);
      }
    });
  };

  if (rolePermsLoading) {
    return (
      <div className="flex-1 flex flex-col min-h-0">
        <div className="h-32 bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 animate-pulse" />
        <div className="p-6 space-y-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-20 bg-muted rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="relative overflow-hidden border-b bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950">
        <div className="absolute inset-0">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl" />
          <div className="absolute bottom-0 right-1/4 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl" />
        </div>
        <div className="relative z-10 px-6 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center shadow-2xl shadow-purple-500/30">
                <Shield className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white tracking-tight">Gestao de Permissoes</h1>
                <p className="text-sm text-blue-200/60">Configure acessos e permissoes por funcao</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden md:flex items-center gap-5 mr-4">
                <div className="text-center">
                  <div className="text-xl font-bold text-white">{allAvailableRoles.length}</div>
                  <div className="text-[10px] text-blue-300/60 uppercase tracking-wider font-medium">Funcoes</div>
                </div>
                <div className="w-px h-8 bg-white/10" />
                <div className="text-center">
                  <div className="text-xl font-bold text-white">{permissionStats.active}/{permissionStats.total}</div>
                  <div className="text-[10px] text-blue-300/60 uppercase tracking-wider font-medium">Permissoes</div>
                </div>
              </div>
              <Dialog open={isCustomRoleModalOpen} onOpenChange={setIsCustomRoleModalOpen}>
                <DialogTrigger asChild>
                  <Button
                    size="sm"
                    className="bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white border-0 shadow-lg shadow-purple-500/25 h-9 px-4 text-xs font-medium"
                    data-testid="button-new-custom-role"
                    onClick={() => {
                      setEditingCustomRole(null);
                      customRoleForm.reset({ name: "", description: "" });
                    }}
                  >
                    <Plus className="h-3.5 w-3.5 mr-1.5" />
                    Nova Funcao
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{editingCustomRole ? "Editar Funcao" : "Nova Funcao"}</DialogTitle>
                  </DialogHeader>
                  <Form {...customRoleForm}>
                    <form onSubmit={customRoleForm.handleSubmit(onSubmitCustomRole)} className="space-y-4">
                      <FormField
                        control={customRoleForm.control}
                        name="name"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Nome da Funcao</FormLabel>
                            <FormControl>
                              <Input {...field} placeholder="Ex: Supervisor de Vendas" data-testid="input-custom-role-name" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={customRoleForm.control}
                        name="description"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Descricao (opcional)</FormLabel>
                            <FormControl>
                              <Textarea {...field} placeholder="Descreva as responsabilidades..." data-testid="textarea-custom-role-description" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={handleCloseCustomRoleModal} data-testid="button-cancel-custom-role">
                          Cancelar
                        </Button>
                        <Button type="submit" disabled={createCustomRoleMutation.isPending || updateCustomRoleMutation.isPending} data-testid="button-save-custom-role">
                          {editingCustomRole ? "Atualizar" : "Criar"}
                        </Button>
                      </div>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setupDefaultsMutation.mutate()}
                disabled={setupDefaultsMutation.isPending}
                className="text-white/70 hover:text-white hover:bg-white/10 h-9 px-3 text-xs"
                data-testid="button-setup-defaults"
              >
                <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                Restaurar Padroes
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        <div className="px-6 py-5">
          <div className="flex flex-wrap gap-2 mb-6">
            {allAvailableRoles.map((role) => {
              const isSelected = selectedRole === role;
              const isCustomRole = role.startsWith('custom_');
              const isAdminRole = role === 'admin';
              const customRoleId = isCustomRole ? role.replace('custom_', '') : null;
              const customRoleData = customRoleId ? customRoles.find(cr => cr.id === customRoleId) : null;
              const RoleIcon = getRoleIcon(role);

              return (
                <div key={role} className="relative group">
                  <button
                    onClick={() => setSelectedRole(role)}
                    className={`flex items-center gap-2 h-9 px-4 rounded-lg text-xs font-medium transition-all ${
                      isSelected
                        ? 'bg-primary text-primary-foreground shadow-md'
                        : 'bg-muted/50 hover:bg-muted text-foreground border border-transparent hover:border-border'
                    }`}
                    data-testid={`button-role-${role}`}
                  >
                    <RoleIcon className="h-3.5 w-3.5" />
                    {getRoleLabel(role)}
                    {isAdminRole && <Shield className="h-3 w-3 ml-0.5 opacity-60" />}
                  </button>
                  {!isAdminRole && (
                    <div className="absolute -top-1 -right-1 flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                      {isCustomRole && customRoleData && (
                        <button
                          className="w-5 h-5 rounded-full bg-background border shadow-sm flex items-center justify-center hover:bg-muted"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingCustomRole(customRoleData);
                            customRoleForm.reset({ name: customRoleData.name, description: customRoleData.description || "" });
                            setIsCustomRoleModalOpen(true);
                          }}
                          data-testid={`button-edit-role-${role}`}
                        >
                          <Edit className="h-2.5 w-2.5" />
                        </button>
                      )}
                      <button
                        className="w-5 h-5 rounded-full bg-background border border-red-200 shadow-sm flex items-center justify-center hover:bg-red-50 text-red-500"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (window.confirm(`Tem certeza que deseja excluir a funcao "${getRoleLabel(role)}"?`)) {
                            if (isCustomRole && customRoleId) {
                              deleteCustomRoleMutation.mutate(customRoleId);
                            } else {
                              disableSystemRoleMutation.mutate(role);
                            }
                          }
                        }}
                        data-testid={`button-delete-role-${role}`}
                      >
                        <Trash2 className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {disabledSystemRoles.length > 0 && (
            <div className="mb-6 flex items-center gap-2 flex-wrap">
              <span className="text-xs text-muted-foreground">Removidas:</span>
              {disabledSystemRoles.map((roleId) => (
                <Button
                  key={roleId}
                  size="sm"
                  variant="outline"
                  className="h-7 text-[11px] text-muted-foreground border-dashed"
                  onClick={() => enableSystemRoleMutation.mutate(roleId)}
                  data-testid={`button-restore-role-${roleId}`}
                >
                  <RotateCcw className="h-3 w-3 mr-1" />
                  {roleLabels[roleId] || roleId}
                </Button>
              ))}
            </div>
          )}

          {selectedRole === 'admin' && (
            <div className="mb-6 rounded-xl bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/30 border border-amber-200/50 dark:border-amber-800/50 p-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center flex-shrink-0">
                  <Shield className="h-4 w-4 text-white" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm">Administrador tem Acesso Total</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    A funcao Administrador possui automaticamente TODAS as permissoes do sistema. Estas permissoes nao podem ser editadas.
                  </p>
                </div>
              </div>
            </div>
          )}

          {selectedRole === 'departamento_pessoal' && (
            <div className="mb-6 rounded-xl border bg-card overflow-hidden">
              <div className="px-4 py-3 border-b bg-muted/20 flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center">
                  <FolderKanban className="h-4 w-4 text-white" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold">Restricao de Acesso ao Kanban por Status da Vaga</h3>
                  <p className="text-[10px] text-muted-foreground">
                    Selecione em quais status de vaga o Depto. Pessoal pode editar, mover e adicionar candidatos no Kanban
                  </p>
                </div>
              </div>
              <div className="p-4">
                {(() => {
                  const dpAllowed: string[] = orgSettings?.dpKanbanAllowedStatuses || [];
                  const hasRestriction = orgSettings?.dpKanbanAllowedStatuses !== null && orgSettings?.dpKanbanAllowedStatuses !== undefined;
                  const sortedStatuses = [...jobStatuses].sort((a: any, b: any) => (a.displayOrder || 0) - (b.displayOrder || 0));
                  
                  return (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 mb-2">
                        <Checkbox
                          id="dp-restrict-toggle"
                          checked={hasRestriction}
                          onCheckedChange={(checked) => {
                            if (!checked) {
                              saveDpStatusesMutation.mutate(null);
                            } else {
                              const defaultStatuses = sortedStatuses
                                .filter((s: any) => (s.displayOrder || 0) >= 3)
                                .map((s: any) => s.key);
                              saveDpStatusesMutation.mutate(defaultStatuses.length > 0 ? defaultStatuses : []);
                            }
                          }}
                        />
                        <label htmlFor="dp-restrict-toggle" className="text-xs font-medium cursor-pointer">
                          Restringir acesso do DP por status da vaga
                        </label>
                      </div>
                      
                      {hasRestriction && (
                        <>
                          <div className="flex items-start gap-2 p-2 rounded-lg bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/50 dark:border-blue-800/50">
                            <Info className="h-3.5 w-3.5 text-blue-500 mt-0.5 flex-shrink-0" />
                            <p className="text-[10px] text-muted-foreground">
                              O DP so podera editar candidatos no Kanban quando a vaga estiver em um dos status selecionados abaixo. Vagas em outros status serao somente leitura para o DP.
                            </p>
                          </div>
                          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                            {sortedStatuses.map((status: any) => {
                              const isChecked = dpAllowed.includes(status.key);
                              const handleToggle = () => {
                                const newStatuses = isChecked
                                  ? dpAllowed.filter(s => s !== status.key)
                                  : [...dpAllowed, status.key];
                                saveDpStatusesMutation.mutate(newStatuses.length > 0 ? newStatuses : null);
                              };
                              return (
                                <label
                                  key={status.key}
                                  className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition-colors ${
                                    isChecked 
                                      ? 'bg-green-50/50 dark:bg-green-950/10 border-green-200 dark:border-green-800' 
                                      : 'bg-muted/20 border-transparent hover:border-muted-foreground/20'
                                  }`}
                                >
                                  <Checkbox
                                    checked={isChecked}
                                    onCheckedChange={handleToggle}
                                  />
                                  <div className="flex items-center gap-1.5">
                                    {status.color && (
                                      <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: status.color }} />
                                    )}
                                    <span className="text-xs font-medium">{status.label}</span>
                                  </div>
                                </label>
                              );
                            })}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-semibold">
                Permissoes de <span className="text-primary">{getRoleLabel(selectedRole)}</span>
              </h2>
              <Badge variant="outline" className="text-[10px] h-5">
                {permissionStats.active}/{permissionStats.total} ativas ({permissionStats.percentage}%)
              </Badge>
            </div>
            <div className="w-32 bg-muted rounded-full h-1.5">
              <div
                className="bg-primary h-1.5 rounded-full transition-all duration-300"
                style={{ width: `${permissionStats.percentage}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {Object.entries(permissionCategories).map(([categoryName, category]) => {
              const categoryActive = category.permissions.filter(p => hasPermission(selectedRole, p.key)).length;
              const categoryTotal = category.permissions.length;
              const allActive = categoryActive === categoryTotal;
              const CategoryIcon = category.icon;

              return (
                <div key={categoryName} className="rounded-xl border bg-card overflow-hidden">
                  <div className="px-4 py-3 border-b bg-muted/20 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${category.gradient} flex items-center justify-center`}>
                        <CategoryIcon className="h-4 w-4 text-white" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold">{categoryName}</h3>
                        <p className="text-[10px] text-muted-foreground">
                          {categoryActive}/{categoryTotal} ativas
                        </p>
                      </div>
                    </div>
                    {selectedRole !== 'admin' && (
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleToggleCategory(categoryName, true)}
                          className="h-6 px-2 text-[10px]"
                        >
                          Todas
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleToggleCategory(categoryName, false)}
                          className="h-6 px-2 text-[10px]"
                        >
                          Nenhuma
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="divide-y">
                    {category.permissions.map((perm) => {
                      const hasAccess = hasPermission(selectedRole, perm.key);
                      const PermIcon = perm.icon;

                      return (
                        <div
                          key={perm.key}
                          className={`px-4 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                            hasAccess ? 'bg-green-50/50 dark:bg-green-950/10' : ''
                          }`}
                          data-testid={`permission-row-${perm.key}`}
                        >
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            <PermIcon className={`h-3.5 w-3.5 flex-shrink-0 ${hasAccess ? 'text-green-600' : 'text-muted-foreground/50'}`} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className={`text-xs font-medium ${hasAccess ? '' : 'text-muted-foreground'}`}>{perm.label}</span>
                                {hasAccess && <CheckCircle2 className="h-3 w-3 text-green-500 flex-shrink-0" />}
                              </div>
                              <p className="text-[10px] text-muted-foreground truncate">{perm.description}</p>
                            </div>
                          </div>
                          <Switch
                            checked={hasAccess}
                            onCheckedChange={() => handleTogglePermission(selectedRole, perm.key, hasAccess)}
                            disabled={selectedRole === 'admin'}
                            data-testid={`switch-permission-${perm.key}`}
                            className="flex-shrink-0"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
