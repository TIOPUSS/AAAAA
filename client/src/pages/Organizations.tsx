import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PhoneInput } from "@/components/ui/phone-input";
import { CnpjInput } from "@/components/ui/cnpj-input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertOrganizationSchema, insertOrganizationWithAdminSchema, type InsertOrganization, type InsertOrganizationWithAdmin, type Organization } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { Building2, Edit, Trash2, Plus, LogIn, Search, Users, Crown, Shield, Mail, Phone, MapPin, Globe, Hash, Loader2, CheckCircle2, XCircle, MoreVertical, Eye, EyeOff, Settings2, Key, AlertCircle } from "lucide-react";
import { useLocation } from "wouter";
import { z } from "zod";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";

const createOrganizationFormSchema = insertOrganizationWithAdminSchema.extend({
  confirmPassword: z.string().min(6, { message: "Confirmação de senha obrigatória" }),
}).refine((data) => data.adminPassword === data.confirmPassword, {
  message: "As senhas não coincidem",
  path: ["confirmPassword"],
});

type CreateOrganizationForm = z.infer<typeof createOrganizationFormSchema>;

interface OrgEmailSettings {
  provider: "sendgrid" | "azure" | "smtp" | "office365" | null;
  fromEmail: string | null;
  fromName: string | null;
  replyTo: string | null;
  isActive: boolean;
  apiKeyCipher: string | null;
  smtpHost: string | null;
  smtpPort: number | null;
  smtpUser: string | null;
  smtpPasswordCipher: string | null;
  smtpSecure: boolean | null;
  office365TenantId: string | null;
  office365ClientId: string | null;
  office365ClientSecretCipher: string | null;
}

export default function Organizations() {
  const [showModal, setShowModal] = useState(false);
  const [editingOrg, setEditingOrg] = useState<Organization | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const [emailSettingsOrg, setEmailSettingsOrg] = useState<Organization | null>(null);
  const [emailProvider, setEmailProvider] = useState<"sendgrid" | "azure" | "smtp" | "office365">("sendgrid");
  const [emailFromEmail, setEmailFromEmail] = useState("");
  const [emailFromName, setEmailFromName] = useState("");
  const [emailReplyTo, setEmailReplyTo] = useState("");
  const [emailIsActive, setEmailIsActive] = useState(false);
  const [emailApiKey, setEmailApiKey] = useState("");
  const [emailSmtpHost, setEmailSmtpHost] = useState("");
  const [emailSmtpPort, setEmailSmtpPort] = useState("587");
  const [emailSmtpUser, setEmailSmtpUser] = useState("");
  const [emailSmtpPassword, setEmailSmtpPassword] = useState("");
  const [emailSmtpSecure, setEmailSmtpSecure] = useState(false);
  const [emailTenantId, setEmailTenantId] = useState("");
  const [emailClientId, setEmailClientId] = useState("");
  const [emailClientSecret, setEmailClientSecret] = useState("");
  const [showEmailSecret, setShowEmailSecret] = useState(false);

  const { data: orgEmailSettings, isLoading: emailSettingsLoading } = useQuery<OrgEmailSettings | null>({
    queryKey: ["/api/email-settings", emailSettingsOrg?.id],
    queryFn: async () => {
      if (!emailSettingsOrg) return null;
      const res = await fetch(`/api/email-settings?orgId=${emailSettingsOrg.id}`, { credentials: "include" });
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!emailSettingsOrg,
    staleTime: 0,
  });

  useEffect(() => {
    if (orgEmailSettings) {
      setEmailProvider(orgEmailSettings.provider || "sendgrid");
      setEmailFromEmail(orgEmailSettings.fromEmail || "");
      setEmailFromName(orgEmailSettings.fromName || "");
      setEmailReplyTo(orgEmailSettings.replyTo || "");
      setEmailIsActive(orgEmailSettings.isActive ?? false);
      setEmailSmtpHost(orgEmailSettings.smtpHost || "");
      setEmailSmtpPort(String(orgEmailSettings.smtpPort || 587));
      setEmailSmtpUser(orgEmailSettings.smtpUser || "");
      setEmailSmtpSecure(orgEmailSettings.smtpSecure ?? false);
      setEmailTenantId(orgEmailSettings.office365TenantId || "");
      setEmailClientId(orgEmailSettings.office365ClientId || "");
      setEmailApiKey("");
      setEmailSmtpPassword("");
      setEmailClientSecret("");
    } else if (emailSettingsOrg && orgEmailSettings === null) {
      setEmailProvider("sendgrid");
      setEmailFromEmail("");
      setEmailFromName("");
      setEmailReplyTo("");
      setEmailIsActive(false);
      setEmailApiKey("");
      setEmailSmtpHost("");
      setEmailSmtpPort("587");
      setEmailSmtpUser("");
      setEmailSmtpPassword("");
      setEmailSmtpSecure(false);
      setEmailTenantId("");
      setEmailClientId("");
      setEmailClientSecret("");
    }
  }, [orgEmailSettings, emailSettingsOrg]);

  const saveEmailSettingsMutation = useMutation({
    mutationFn: async () => {
      if (!emailSettingsOrg) return;
      const payload: any = {
        orgId: emailSettingsOrg.id,
        provider: emailProvider,
        fromEmail: emailFromEmail,
        fromName: emailFromName || null,
        replyTo: emailReplyTo || null,
        isActive: emailIsActive,
      };
      if (emailProvider === "sendgrid" && emailApiKey) payload.apiKey = emailApiKey;
      if (emailProvider === "azure" && emailApiKey) payload.apiKey = emailApiKey;
      if (emailProvider === "smtp") {
        payload.smtpHost = emailSmtpHost;
        payload.smtpPort = parseInt(emailSmtpPort) || 587;
        payload.smtpUser = emailSmtpUser || null;
        payload.smtpPassword = emailSmtpPassword || null;
        payload.smtpSecure = emailSmtpSecure;
      }
      if (emailProvider === "office365") {
        payload.office365TenantId = emailTenantId || null;
        payload.office365ClientId = emailClientId || null;
        payload.office365ClientSecret = emailClientSecret || null;
      }
      const res = await apiRequest("POST", "/api/email-settings", payload);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/email-settings", emailSettingsOrg?.id] });
      setEmailApiKey("");
      setEmailSmtpPassword("");
      setEmailClientSecret("");
      toast({ title: "Configurações salvas", description: `E-mail de ${emailSettingsOrg?.name} atualizado com sucesso.` });
    },
    onError: (error: any) => {
      toast({ title: "Erro ao salvar", description: error.message || "Não foi possível salvar as configurações.", variant: "destructive" });
    },
  });

  const enterOrgMutation = useMutation({
    mutationFn: async (organizationId: string) => {
      const res = await apiRequest("POST", "/api/auth/impersonate-organization", { organizationId });
      return res;
    },
    onSuccess: (data: any) => {
      toast({
        title: "Sucesso",
        description: `Entrou na organização ${data.organization?.name || ''}`,
      });
      queryClient.clear();
      setLocation("/dashboard");
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Não foi possível entrar na organização",
        variant: "destructive",
      });
    },
  });

  const { data: organizations, isLoading } = useQuery<Organization[]>({
    queryKey: ["/api/organizations"],
  });

  const form = useForm<CreateOrganizationForm | Partial<InsertOrganization>>({
    resolver: zodResolver(editingOrg ? insertOrganizationSchema : createOrganizationFormSchema),
    defaultValues: {
      name: "",
      slug: "",
      cnpj: "",
      contactName: "",
      contactEmail: "",
      contactPhone: "",
      address: "",
      logo: "",
      isActive: true,
      maxUsers: 50,
      planType: "basic",
      adminEmail: "",
      adminPassword: "",
      confirmPassword: "",
      adminFirstName: "",
      adminLastName: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: InsertOrganization) => {
      return await apiRequest("POST", "/api/organizations", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations"] });
      toast({
        title: "Sucesso",
        description: "Organização criada com sucesso!",
      });
      handleCloseModal();
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Falha ao criar organização.",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<InsertOrganization> }) => {
      return await apiRequest("PUT", `/api/organizations/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations"] });
      toast({
        title: "Sucesso",
        description: "Organização atualizada com sucesso!",
      });
      handleCloseModal();
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Falha ao atualizar organização.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/organizations/${id}`, undefined);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations"] });
      toast({
        title: "Sucesso",
        description: "Organização excluída com sucesso!",
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Falha ao excluir organização.",
        variant: "destructive",
      });
    },
  });

  const handleOpenModal = (org?: Organization) => {
    if (org) {
      setEditingOrg(org);
      form.reset({
        name: org.name,
        slug: org.slug,
        cnpj: org.cnpj || "",
        contactName: org.contactName || "",
        contactEmail: org.contactEmail || "",
        contactPhone: org.contactPhone || "",
        address: org.address || "",
        logo: org.logo || "",
        isActive: org.isActive ?? true,
        maxUsers: org.maxUsers ?? 50,
        planType: org.planType || "basic",
      });
    } else {
      setEditingOrg(null);
      form.reset({
        name: "",
        slug: "",
        cnpj: "",
        contactName: "",
        contactEmail: "",
        contactPhone: "",
        address: "",
        logo: "",
        isActive: true,
        maxUsers: 50,
        planType: "basic",
        adminEmail: "",
        adminPassword: "",
        confirmPassword: "",
        adminFirstName: "",
        adminLastName: "",
      });
    }
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingOrg(null);
    form.reset();
  };

  const handleSubmit = (data: any) => {
    if (editingOrg) {
      updateMutation.mutate({ id: editingOrg.id, data });
    } else {
      const { confirmPassword, ...createData } = data;
      createMutation.mutate(createData);
    }
  };

  const handleDelete = (id: string, name: string) => {
    if (confirm(`Tem certeza que deseja excluir a organização "${name}"? Esta ação é irreversível.`)) {
      deleteMutation.mutate(id);
    }
  };

  const getPlanConfig = (planType: string | null) => {
    switch (planType) {
      case "enterprise":
        return { label: "Enterprise", gradient: "from-purple-500 to-indigo-600", bg: "bg-purple-50 dark:bg-purple-950/30", text: "text-purple-700 dark:text-purple-300", icon: Crown };
      case "professional":
        return { label: "Professional", gradient: "from-blue-500 to-cyan-600", bg: "bg-blue-50 dark:bg-blue-950/30", text: "text-blue-700 dark:text-blue-300", icon: Shield };
      default:
        return { label: "Basic", gradient: "from-slate-400 to-slate-500", bg: "bg-slate-50 dark:bg-slate-800/50", text: "text-slate-600 dark:text-slate-400", icon: Building2 };
    }
  };

  const filteredOrgs = (organizations || []).filter(org =>
    org.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (org.contactName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (org.contactEmail || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (org.cnpj || '').includes(searchTerm)
  );

  const totalOrgs = organizations?.length || 0;
  const activeOrgs = organizations?.filter(o => o.isActive).length || 0;
  const totalUsers = organizations?.reduce((sum, o) => sum + (o.maxUsers || 50), 0) || 0;

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-[1400px] mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-slate-900 to-slate-600 dark:from-white dark:to-slate-400 bg-clip-text text-transparent">
            Organizações
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Gerencie as organizações clientes do sistema
          </p>
        </div>
        <Button
          onClick={() => handleOpenModal()}
          className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-lg shadow-blue-500/25 transition-all hover:shadow-blue-500/40"
          data-testid="button-new-organization"
        >
          <Plus className="h-4 w-4 mr-2" />
          Nova Organização
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-0 shadow-md bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/30">
              <Building2 className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900 dark:text-white" data-testid="text-total-orgs">{totalOrgs}</p>
              <p className="text-xs text-muted-foreground">Organizações</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-md bg-gradient-to-br from-emerald-50 to-green-50 dark:from-emerald-950/20 dark:to-green-950/20">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-green-600 flex items-center justify-center shadow-lg shadow-emerald-500/30">
              <CheckCircle2 className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900 dark:text-white" data-testid="text-active-orgs">{activeOrgs}</p>
              <p className="text-xs text-muted-foreground">Ativas</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-md bg-gradient-to-br from-violet-50 to-purple-50 dark:from-violet-950/20 dark:to-purple-950/20">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-lg shadow-violet-500/30">
              <Users className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900 dark:text-white" data-testid="text-total-users">{totalUsers}</p>
              <p className="text-xs text-muted-foreground">Licenças totais</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar por nome, contato, email ou CNPJ..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10 h-11 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 shadow-sm"
          data-testid="input-search-organizations"
        />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map(i => (
            <Card key={i} className="border-0 shadow-md">
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  <Skeleton className="w-14 h-14 rounded-xl" />
                  <div className="flex-1 space-y-3">
                    <Skeleton className="h-5 w-40" />
                    <Skeleton className="h-4 w-60" />
                    <Skeleton className="h-4 w-32" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredOrgs.length === 0 ? (
        <Card className="border-0 shadow-md">
          <CardContent className="p-12 text-center">
            <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-4">
              <Building2 className="h-8 w-8 text-slate-400" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              {searchTerm ? 'Nenhuma organização encontrada' : 'Nenhuma organização cadastrada'}
            </h3>
            <p className="text-sm text-muted-foreground mt-1">
              {searchTerm ? 'Tente buscar por outro termo' : 'Crie a primeira organização clicando no botão acima'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredOrgs.map((org) => {
            const plan = getPlanConfig(org.planType);
            const PlanIcon = plan.icon;

            return (
              <Card
                key={org.id}
                className={`border-0 shadow-md hover:shadow-lg transition-all duration-200 overflow-hidden ${!org.isActive ? 'opacity-60' : ''}`}
                data-testid={`card-organization-${org.id}`}
              >
                <div className={`h-1 bg-gradient-to-r ${plan.gradient}`} />
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-4 flex-1 min-w-0">
                      <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${plan.gradient} flex items-center justify-center shadow-md shrink-0`}>
                        {org.logo ? (
                          <img src={org.logo} alt={org.name} className="w-8 h-8 rounded-lg object-cover" />
                        ) : (
                          <span className="text-white font-bold text-lg">{org.name.charAt(0).toUpperCase()}</span>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-slate-900 dark:text-white text-base truncate" data-testid={`text-org-name-${org.id}`}>
                            {org.name}
                          </h3>
                          {org.isActive ? (
                            <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 border-0 text-[10px] px-1.5 py-0 font-medium">
                              Ativa
                            </Badge>
                          ) : (
                            <Badge className="bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border-0 text-[10px] px-1.5 py-0 font-medium">
                              Inativa
                            </Badge>
                          )}
                        </div>

                        <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                          <span className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${plan.bg} ${plan.text}`}>
                            <PlanIcon className="h-3 w-3" />
                            {plan.label}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                            <Users className="h-3 w-3" />
                            {org.maxUsers || 50} usuários
                          </span>
                          {org.cnpj && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                              <Hash className="h-3 w-3" />
                              {org.cnpj}
                            </span>
                          )}
                        </div>

                        <div className="mt-3 space-y-1">
                          {org.contactName && (
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <Users className="h-3 w-3 shrink-0" />
                              <span className="truncate">{org.contactName}</span>
                            </div>
                          )}
                          {org.contactEmail && (
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <Mail className="h-3 w-3 shrink-0" />
                              <span className="truncate">{org.contactEmail}</span>
                            </div>
                          )}
                          {org.contactPhone && (
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <Phone className="h-3 w-3 shrink-0" />
                              <span>{org.contactPhone}</span>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1 mt-1.5">
                          <code className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-1.5 py-0.5 rounded font-mono">
                            {org.slug}
                          </code>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <TooltipProvider delayDuration={100}>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              size="sm"
                              onClick={() => enterOrgMutation.mutate(org.id)}
                              disabled={enterOrgMutation.isPending}
                              className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-md shadow-blue-500/20 h-9 px-3"
                              data-testid={`button-enter-organization-${org.id}`}
                            >
                              <LogIn className="h-4 w-4 mr-1.5" />
                              Entrar
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Acessar como esta organização</TooltipContent>
                        </Tooltip>
                      </TooltipProvider>

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-9 w-9 p-0" data-testid={`button-menu-organization-${org.id}`}>
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48">
                          <DropdownMenuItem onClick={() => handleOpenModal(org)} data-testid={`button-edit-organization-${org.id}`}>
                            <Edit className="h-4 w-4 mr-2" />
                            Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setEmailSettingsOrg(org)} data-testid={`button-email-settings-organization-${org.id}`}>
                            <Mail className="h-4 w-4 mr-2" />
                            Configurar E-mail
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-red-600 focus:text-red-600"
                            onClick={() => handleDelete(org.id, org.name)}
                            data-testid={`button-delete-organization-${org.id}`}
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Excluir
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
                <Building2 className="h-4 w-4 text-white" />
              </div>
              {editingOrg ? "Editar Organização" : "Nova Organização"}
            </DialogTitle>
            <DialogDescription>
              {editingOrg
                ? "Atualize as informações da organização"
                : "Preencha os dados para criar uma nova organização com seu administrador"}
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-5">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Dados da Organização</p>
                <div className="h-px bg-gradient-to-r from-blue-200 to-transparent dark:from-blue-800" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nome *</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Acme Corp" data-testid="input-organization-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="slug"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Slug *</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="acme-corp" data-testid="input-organization-slug" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="cnpj"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>CNPJ</FormLabel>
                      <FormControl>
                        <CnpjInput 
                          value={field.value || ""}
                          onChange={field.onChange}
                          placeholder="00.000.000/0000-00" 
                          data-testid="input-organization-cnpj" 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="planType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tipo de Plano</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || "basic"}>
                        <FormControl>
                          <SelectTrigger data-testid="select-plan-type">
                            <SelectValue placeholder="Selecione o plano" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="basic">Basic</SelectItem>
                          <SelectItem value="professional">Professional</SelectItem>
                          <SelectItem value="enterprise">Enterprise</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="contactName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nome do Contato</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="João Silva" data-testid="input-contact-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="contactEmail"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email do Contato</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          type="email"
                          placeholder="contato@acme.com"
                          data-testid="input-contact-email"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="contactPhone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Telefone</FormLabel>
                      <FormControl>
                        <PhoneInput 
                          value={field.value || ""}
                          onChange={field.onChange}
                          placeholder="(11) 99999-9999" 
                          data-testid="input-contact-phone" 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Endereço</FormLabel>
                    <FormControl>
                      <Textarea {...field} placeholder="Rua, número, bairro, cidade" className="resize-none" rows={2} data-testid="input-address" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="maxUsers"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Máximo de Usuários</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          type="number"
                          onChange={(e) => field.onChange(parseInt(e.target.value))}
                          data-testid="input-max-users"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="logo"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>URL do Logo</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="https://..." data-testid="input-logo" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {!editingOrg && (
                <>
                  <div className="space-y-1.5 pt-2">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Administrador da Organização</p>
                    <div className="h-px bg-gradient-to-r from-emerald-200 to-transparent dark:from-emerald-800" />
                    <p className="text-xs text-muted-foreground">
                      Crie o login e senha do primeiro administrador
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="adminFirstName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Nome do Admin</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="João" data-testid="input-admin-first-name" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="adminLastName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Sobrenome do Admin</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="Silva" data-testid="input-admin-last-name" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="adminEmail"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email de Login do Admin *</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            type="email"
                            placeholder="admin@acme.com"
                            data-testid="input-admin-email"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="adminPassword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Senha *</FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              type="password"
                              placeholder="Mínimo 6 caracteres"
                              data-testid="input-admin-password"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="confirmPassword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Confirmar Senha *</FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              type="password"
                              placeholder="Digite a senha novamente"
                              data-testid="input-confirm-password"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </>
              )}

              <DialogFooter className="pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCloseModal}
                  data-testid="button-cancel"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
                  data-testid="button-submit"
                >
                  {(createMutation.isPending || updateMutation.isPending) && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  {editingOrg ? "Atualizar" : "Criar Organização"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!emailSettingsOrg} onOpenChange={(open) => { if (!open) setEmailSettingsOrg(null); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center">
                <Mail className="h-4 w-4 text-white" />
              </div>
              Configurações de E-mail — {emailSettingsOrg?.name}
            </DialogTitle>
            <DialogDescription>
              Configure o provedor de e-mail para envio de notificações desta organização
            </DialogDescription>
          </DialogHeader>

          {emailSettingsLoading ? (
            <div className="space-y-4 py-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <div className="space-y-5 py-2">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Provedor</Label>
                  <Select value={emailProvider} onValueChange={(v) => setEmailProvider(v as any)}>
                    <SelectTrigger data-testid="select-email-provider">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sendgrid">SendGrid</SelectItem>
                      <SelectItem value="azure">Azure Communication Services</SelectItem>
                      <SelectItem value="smtp">SMTP</SelectItem>
                      <SelectItem value="office365">Office 365 (OAuth)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    Status
                    <Badge variant={emailIsActive ? "default" : "secondary"} className="gap-1 text-xs">
                      {emailIsActive ? <><CheckCircle2 className="h-3 w-3" />Ativo</> : <><XCircle className="h-3 w-3" />Inativo</>}
                    </Badge>
                  </Label>
                  <div className="flex items-center gap-2 pt-2">
                    <Switch checked={emailIsActive} onCheckedChange={setEmailIsActive} data-testid="switch-email-active" />
                    <span className="text-sm text-muted-foreground">{emailIsActive ? "Envio habilitado" : "Envio desabilitado"}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>E-mail de Origem *</Label>
                  <Input
                    type="email"
                    value={emailFromEmail}
                    onChange={(e) => setEmailFromEmail(e.target.value)}
                    placeholder="noreply@empresa.com"
                    data-testid="input-email-from"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Nome do Remetente</Label>
                  <Input
                    value={emailFromName}
                    onChange={(e) => setEmailFromName(e.target.value)}
                    placeholder="Sistema de Vagas"
                    data-testid="input-email-from-name"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>E-mail de Resposta (Reply-To)</Label>
                <Input
                  type="email"
                  value={emailReplyTo}
                  onChange={(e) => setEmailReplyTo(e.target.value)}
                  placeholder="suporte@empresa.com"
                  data-testid="input-email-reply-to"
                />
              </div>

              {(emailProvider === "sendgrid" || emailProvider === "azure") && (
                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Key className="h-4 w-4" />
                    {emailProvider === "sendgrid" ? "Chave de API SendGrid" : "Connection String Azure"}
                    {orgEmailSettings?.apiKeyCipher && orgEmailSettings.apiKeyCipher !== null && (
                      <Badge variant="outline" className="gap-1 text-xs">
                        <CheckCircle2 className="h-3 w-3 text-green-600" />Configurada
                      </Badge>
                    )}
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      type={showEmailSecret ? "text" : "password"}
                      value={emailApiKey}
                      onChange={(e) => setEmailApiKey(e.target.value)}
                      placeholder={orgEmailSettings?.apiKeyCipher ? "••••••••  (deixe vazio para manter atual)" : emailProvider === "sendgrid" ? "SG.xxxxxxxx..." : "endpoint=https://..."}
                      data-testid="input-email-api-key"
                    />
                    <Button type="button" size="icon" variant="outline" onClick={() => setShowEmailSecret(!showEmailSecret)}>
                      {showEmailSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
              )}

              {emailProvider === "smtp" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-2 space-y-2">
                      <Label>Servidor SMTP</Label>
                      <Input value={emailSmtpHost} onChange={(e) => setEmailSmtpHost(e.target.value)} placeholder="smtp.gmail.com" data-testid="input-smtp-host" />
                    </div>
                    <div className="space-y-2">
                      <Label>Porta</Label>
                      <Input value={emailSmtpPort} onChange={(e) => setEmailSmtpPort(e.target.value)} placeholder="587" data-testid="input-smtp-port" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label>Usuário SMTP</Label>
                      <Input value={emailSmtpUser} onChange={(e) => setEmailSmtpUser(e.target.value)} placeholder="usuario@empresa.com" data-testid="input-smtp-user" />
                    </div>
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">
                        Senha SMTP
                        {orgEmailSettings?.smtpPasswordCipher && (
                          <Badge variant="outline" className="gap-1 text-xs"><CheckCircle2 className="h-3 w-3 text-green-600" />Configurada</Badge>
                        )}
                      </Label>
                      <div className="flex gap-2">
                        <Input
                          type={showEmailSecret ? "text" : "password"}
                          value={emailSmtpPassword}
                          onChange={(e) => setEmailSmtpPassword(e.target.value)}
                          placeholder={orgEmailSettings?.smtpPasswordCipher ? "••••••••  (deixe vazio para manter)" : "Senha"}
                          data-testid="input-smtp-password"
                        />
                        <Button type="button" size="icon" variant="outline" onClick={() => setShowEmailSecret(!showEmailSecret)}>
                          {showEmailSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </Button>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch checked={emailSmtpSecure} onCheckedChange={setEmailSmtpSecure} data-testid="switch-smtp-secure" />
                    <Label>Usar TLS/SSL (porta 465)</Label>
                  </div>
                </div>
              )}

              {emailProvider === "office365" && (
                <div className="space-y-4">
                  <div className="p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-md">
                    <p className="text-xs text-blue-800 dark:text-blue-300">
                      Configure um App Registration no Azure AD com permissão <strong>Mail.Send</strong> e adicione as credenciais abaixo.
                    </p>
                  </div>
                  <div className="space-y-3">
                    <div className="space-y-2">
                      <Label>Tenant ID (Directory ID)</Label>
                      <Input
                        value={emailTenantId}
                        onChange={(e) => setEmailTenantId(e.target.value)}
                        placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                        data-testid="input-office365-tenant-id"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Client ID (Application ID)</Label>
                      <Input
                        value={emailClientId}
                        onChange={(e) => setEmailClientId(e.target.value)}
                        placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                        data-testid="input-office365-client-id"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">
                        Client Secret
                        {orgEmailSettings?.office365ClientSecretCipher && (
                          <Badge variant="outline" className="gap-1 text-xs"><CheckCircle2 className="h-3 w-3 text-green-600" />Configurado</Badge>
                        )}
                      </Label>
                      <div className="flex gap-2">
                        <Input
                          type={showEmailSecret ? "text" : "password"}
                          value={emailClientSecret}
                          onChange={(e) => setEmailClientSecret(e.target.value)}
                          placeholder={orgEmailSettings?.office365ClientSecretCipher ? "••••••••  (deixe vazio para manter)" : "Client secret value"}
                          data-testid="input-office365-client-secret"
                        />
                        <Button type="button" size="icon" variant="outline" onClick={() => setShowEmailSecret(!showEmailSecret)}>
                          {showEmailSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setEmailSettingsOrg(null)} data-testid="button-cancel-email-settings">
              Cancelar
            </Button>
            <Button
              onClick={() => saveEmailSettingsMutation.mutate()}
              disabled={saveEmailSettingsMutation.isPending || !emailFromEmail}
              className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white"
              data-testid="button-save-email-settings"
            >
              {saveEmailSettingsMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Salvar Configurações
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
