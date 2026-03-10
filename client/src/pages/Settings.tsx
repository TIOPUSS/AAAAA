import { useState, useEffect } from "react";
import { Link } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Plus, Settings2, Edit, Trash2, Clock, Tag, Bell, ChevronRight, LayoutGrid, Plug, Monitor, Ban, Database, CheckCircle2, XCircle, Loader2, Briefcase, RefreshCw, Download, Users, Search, Building2, Pencil, Key, Bot, Eye, EyeOff, Zap, Check, Save, ChevronsUpDown, CheckSquare, Type, Calendar, Layers, ArrowUp, ArrowDown, GripVertical, LayoutTemplate, Maximize2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { z } from "zod";
import { ClientDashboardSettings } from "@/components/ClientDashboardSettings";
import { BlacklistManager } from "@/components/BlacklistManager";
import { SeniorIntegrationSettings } from "@/components/SeniorIntegrationSettings";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import type { Profession } from "@shared/schema";

const workScaleFormSchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  description: z.string().optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  breakIntervals: z.string().optional(),
});

const jobStatusFormSchema = z.object({
  key: z.string().min(2, "Chave deve ter pelo menos 2 caracteres").regex(/^[a-z_]+$/, "Use apenas letras minúsculas e underscores"),
  label: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  variant: z.enum(["default", "secondary", "destructive", "outline"]),
  color: z.string().optional(),
  description: z.string().optional(),
  displayOrder: z.number().min(0).optional(),
  isFinal: z.boolean().optional(),
});

const kanbanBoardFormSchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  description: z.string().optional(),
});

const kanbanStageFormSchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  color: z.string().min(1, "Cor é obrigatória"),
  order: z.number().min(1),
  isSelectedStage: z.boolean().default(false),
});

const systemSettingFormSchema = z.object({
  value: z.string().min(1, "Valor é obrigatório"),
});

const seniorIntegrationFormSchema = z.object({
  apiUrl: z.string().url("URL da API deve ser válida"),
  apiKey: z.string().min(10, "API Key deve ter no mínimo 10 caracteres"),
  isActive: z.boolean().default(true),
  autoSync: z.boolean().default(false),
  syncInterval: z.number().min(5, "Intervalo mínimo é de 5 minutos").max(1440, "Intervalo máximo é de 24 horas").default(60),
});

const customRoleFormSchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  description: z.string().optional(),
});

const divisionFormSchema = z.object({
  code: z.coerce.number().min(1, "Código deve ser maior que 0"),
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  managerId: z.string().optional(),
  isActive: z.boolean().default(true),
  slaLimit: z.number().min(1).max(365).optional().nullable(),
});

const costCenterFormSchema = z.object({
  code: z.string().min(1, "Código é obrigatório"),
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  divisionId: z.string().optional(),
});

type WorkScaleFormData = z.infer<typeof workScaleFormSchema>;
type JobStatusFormData = z.infer<typeof jobStatusFormSchema>;
type KanbanBoardFormData = z.infer<typeof kanbanBoardFormSchema>;
type KanbanStageFormData = z.infer<typeof kanbanStageFormSchema>;
type SystemSettingFormData = z.infer<typeof systemSettingFormSchema>;
type SeniorIntegrationFormData = z.infer<typeof seniorIntegrationFormSchema>;
type CustomRoleFormData = z.infer<typeof customRoleFormSchema>;
type DivisionFormData = z.infer<typeof divisionFormSchema>;
type CostCenterFormData = z.infer<typeof costCenterFormSchema>;

type CustomRole = {
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
};

type SystemSetting = {
  id: string;
  key: string;
  value: string;
  label: string;
  description?: string;
  minValue?: number;
  maxValue?: number;
  updatedAt: string;
};

type WorkScale = {
  id: string;
  name: string;
  description?: string;
  startTime?: string;
  endTime?: string;
  breakIntervals?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

type JobStatus = {
  id: string;
  key: string;
  label: string;
  variant: "default" | "secondary" | "destructive" | "outline";
  color?: string;
  description?: string;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

type KanbanBoard = {
  id: string;
  name: string;
  description?: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
};

type KanbanStage = {
  id: string;
  kanbanBoardId: string;
  name: string;
  order: number;
  color: string;
  isSelectedStage: boolean;
  createdAt: string;
};

type SeniorIntegrationSetting = {
  id: string;
  organizationId: string;
  apiUrl: string;
  apiKey: string;
  isActive: boolean;
  autoSync: boolean;
  syncInterval: number;
  lastSyncAt?: string;
  lastSyncStatus?: string;
  lastSyncError?: string;
  createdAt: string;
  updatedAt: string;
};

function SlaSettings() {
  const { toast } = useToast();
  const [defaultSla, setDefaultSla] = useState<number>(14);
  const [isSaving, setIsSaving] = useState(false);

  const { data: organization, isLoading } = useQuery({
    queryKey: ["/api/organization/settings"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/organization/settings");
      return res.json();
    },
  });

  useEffect(() => {
    if (organization?.defaultSlaLimit) {
      setDefaultSla(organization.defaultSlaLimit);
    }
  }, [organization]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await apiRequest("PUT", "/api/organization/settings", { defaultSlaLimit: defaultSla });
      toast({
        title: "Sucesso",
        description: "SLA padrão atualizado com sucesso!",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/organization/settings"] });
    } catch (error) {
      toast({
        title: "Erro",
        description: "Falha ao salvar configuração de SLA.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-72 mt-2" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-10 w-32" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card className="relative overflow-hidden border-l-4 border-l-sky-500 rounded-xl shadow-sm">
        <div className="absolute top-0 right-0 w-32 h-32 -mr-10 -mt-10 rounded-full bg-gradient-to-br from-sky-500/10 to-sky-500/5" />
        <CardHeader className="relative">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-500 to-sky-600 flex items-center justify-center shadow-lg shadow-sky-500/20">
              <Clock className="h-5 w-5 text-white" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">Configuração de SLA</CardTitle>
              <CardDescription>
                Defina o prazo padrão (em dias) para o recrutamento de vagas. 
                Clientes e divisões podem ter SLAs específicos que sobrepõem este valor.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-4">
            <div className="flex flex-col space-y-2">
              <Label htmlFor="defaultSla" className="text-sm font-medium">
                SLA Padrão (dias)
              </Label>
              <div className="flex items-center gap-4">
                <Input
                  id="defaultSla"
                  type="number"
                  min={1}
                  max={365}
                  value={defaultSla}
                  onChange={(e) => setDefaultSla(parseInt(e.target.value) || 14)}
                  className="w-32"
                />
                <span className="text-sm text-muted-foreground">
                  dias para concluir o recrutamento
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Este é o prazo padrão usado quando não há SLA específico definido para o cliente ou divisão.
              </p>
            </div>

            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  Salvar Configuração
                </>
              )}
            </Button>
          </div>

          <div className="border-t pt-6">
            <h3 className="text-lg font-semibold mb-2">Hierarquia de SLA</h3>
            <p className="text-sm text-muted-foreground mb-4">
              O sistema usa a seguinte prioridade para determinar o SLA de uma vaga:
            </p>
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <span className="bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 px-2 py-1 rounded text-xs font-medium">1º</span>
                <span>SLA do Cliente (se definido)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="bg-purple-100 dark:bg-purple-900 text-purple-700 dark:text-purple-300 px-2 py-1 rounded text-xs font-medium">2º</span>
                <span>SLA da Divisão (se definido)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2 py-1 rounded text-xs font-medium">3º</span>
                <span>SLA Padrão da Organização ({defaultSla} dias)</span>
              </div>
            </div>
          </div>

          <div className="border-t pt-6">
            <h3 className="text-lg font-semibold mb-2">Onde configurar SLAs específicos</h3>
            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-3 p-3 bg-slate-50 dark:bg-slate-900 rounded-lg">
                <Building2 className="h-5 w-5 text-blue-500 mt-0.5" />
                <div>
                  <p className="font-medium">SLA por Cliente</p>
                  <p className="text-muted-foreground">
                    Acesse Cadastros {">"} Clientes {">"} Editar cliente {">"} Campo "SLA (dias)"
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 bg-slate-50 dark:bg-slate-900 rounded-lg">
                <Users className="h-5 w-5 text-purple-500 mt-0.5" />
                <div>
                  <p className="font-medium">SLA por Divisão</p>
                  <p className="text-muted-foreground">
                    Acesse Configurações {">"} Divisões {">"} Editar divisão {">"} Campo "SLA (dias)"
                  </p>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

const profileFormSchema = z.object({
  firstName: z.string().min(1, "Nome é obrigatório"),
  lastName: z.string().optional(),
  email: z.string().email("Email inválido"),
  currentPassword: z.string().optional(),
  newPassword: z.string().optional(),
  confirmNewPassword: z.string().optional(),
}).refine((data) => {
  if (data.newPassword && !data.currentPassword) {
    return false;
  }
  return true;
}, {
  message: "Senha atual é obrigatória para alterar a senha",
  path: ["currentPassword"],
}).refine((data) => {
  if (data.newPassword && data.newPassword.length < 6) {
    return false;
  }
  return true;
}, {
  message: "Nova senha deve ter pelo menos 6 caracteres",
  path: ["newPassword"],
}).refine((data) => {
  if (data.newPassword !== data.confirmNewPassword) {
    return false;
  }
  return true;
}, {
  message: "As senhas não conferem",
  path: ["confirmNewPassword"],
});

type ProfileFormData = z.infer<typeof profileFormSchema>;

function MyAccountSection() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
  const form = useForm<ProfileFormData>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      firstName: user?.firstName || "",
      lastName: user?.lastName || "",
      email: user?.email || "",
      currentPassword: "",
      newPassword: "",
      confirmNewPassword: "",
    },
  });

  useEffect(() => {
    if (user) {
      form.reset({
        firstName: user.firstName || "",
        lastName: user.lastName || "",
        email: user.email || "",
        currentPassword: "",
        newPassword: "",
        confirmNewPassword: "",
      });
    }
  }, [user, form]);

  const updateProfileMutation = useMutation({
    mutationFn: async (data: ProfileFormData) => {
      const payload: any = {
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
      };
      
      if (data.newPassword) {
        payload.currentPassword = data.currentPassword;
        payload.newPassword = data.newPassword;
      }
      
      const res = await apiRequest("PUT", "/api/auth/profile", payload);
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Erro ao atualizar perfil");
      }
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Sucesso",
        description: "Perfil atualizado com sucesso!",
      });
      form.reset({
        ...form.getValues(),
        currentPassword: "",
        newPassword: "",
        confirmNewPassword: "",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Erro",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: ProfileFormData) => {
    updateProfileMutation.mutate(data);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Minha Conta
          </CardTitle>
          <CardDescription>
            Atualize seus dados pessoais e senha
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="firstName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nome</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Seu nome" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="lastName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Sobrenome</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Seu sobrenome" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input {...field} type="email" placeholder="seu@email.com" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="border-t pt-6">
                <h3 className="text-lg font-semibold mb-4">Alterar Senha</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Deixe em branco se não deseja alterar a senha
                </p>
                
                <div className="space-y-4">
                  <FormField
                    control={form.control}
                    name="currentPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Senha Atual</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Input 
                              {...field} 
                              type={showCurrentPassword ? "text" : "password"} 
                              placeholder="Digite sua senha atual" 
                            />
                            <button
                              type="button"
                              onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                            >
                              {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="newPassword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Nova Senha</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Input 
                                {...field} 
                                type={showNewPassword ? "text" : "password"} 
                                placeholder="Digite a nova senha" 
                              />
                              <button
                                type="button"
                                onClick={() => setShowNewPassword(!showNewPassword)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                              >
                                {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                              </button>
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="confirmNewPassword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Confirmar Nova Senha</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Input 
                                {...field} 
                                type={showConfirmPassword ? "text" : "password"} 
                                placeholder="Confirme a nova senha" 
                              />
                              <button
                                type="button"
                                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                              >
                                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                              </button>
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={updateProfileMutation.isPending}>
                  {updateProfileMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4 mr-2" />
                      Salvar Alterações
                    </>
                  )}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}

function CustomFieldsManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [newFieldName, setNewFieldName] = useState("");
  const [newFieldType, setNewFieldType] = useState("text");
  const [newShowOnCard, setNewShowOnCard] = useState(true);
  const [newShowOnModal, setNewShowOnModal] = useState(true);

  const { data: customFields = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/kanban-custom-fields"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/kanban-custom-fields", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban-custom-fields"] });
      setNewFieldName("");
      setNewFieldType("text");
      toast({ title: "Campo criado com sucesso!" });
    },
    onError: () => {
      toast({ title: "Erro ao criar campo", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await apiRequest("PUT", `/api/kanban-custom-fields/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban-custom-fields"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/kanban-custom-fields/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban-custom-fields"] });
      toast({ title: "Campo removido" });
    },
  });

  const fieldTypeLabels: Record<string, string> = {
    text: "Texto",
    date: "Data",
    boolean: "Sim/Não",
    number: "Número",
  };

  return (
    <div className="space-y-4">
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <label className="text-xs font-medium text-muted-foreground mb-1 block">Nome do Campo</label>
          <Input
            value={newFieldName}
            onChange={(e) => setNewFieldName(e.target.value)}
            placeholder="Ex: Camiseta, Calçado, Gestor..."
            data-testid="input-custom-field-name"
          />
        </div>
        <div className="w-32">
          <label className="text-xs font-medium text-muted-foreground mb-1 block">Tipo</label>
          <Select value={newFieldType} onValueChange={setNewFieldType}>
            <SelectTrigger data-testid="select-custom-field-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="text">Texto</SelectItem>
              <SelectItem value="date">Data</SelectItem>
              <SelectItem value="boolean">Sim/Não</SelectItem>
              <SelectItem value="number">Número</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-3 pb-0.5">
          <label className="flex items-center gap-1.5 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={newShowOnCard}
              onChange={(e) => setNewShowOnCard(e.target.checked)}
              className="rounded border-slate-300"
            />
            No card
          </label>
          <label className="flex items-center gap-1.5 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={newShowOnModal}
              onChange={(e) => setNewShowOnModal(e.target.checked)}
              className="rounded border-slate-300"
            />
            No modal
          </label>
        </div>
        <Button
          onClick={() => {
            if (!newFieldName.trim()) return;
            createMutation.mutate({
              name: newFieldName.trim(),
              fieldType: newFieldType,
              showOnCard: newShowOnCard,
              showOnModal: newShowOnModal,
              displayOrder: customFields.length,
            });
          }}
          disabled={!newFieldName.trim() || createMutation.isPending}
          size="sm"
          data-testid="button-add-custom-field"
        >
          <Plus className="h-4 w-4 mr-1" />
          Adicionar
        </Button>
      </div>

      {isLoading ? (
        <div className="text-center py-4 text-sm text-muted-foreground">Carregando...</div>
      ) : customFields.length === 0 ? (
        <div className="text-center py-6 text-sm text-muted-foreground border rounded-lg bg-muted/20">
          Nenhum campo personalizado criado ainda.
        </div>
      ) : (
        <div className="space-y-1.5">
          {customFields.map((field: any) => (
            <div
              key={field.id}
              className="flex items-center gap-3 p-2.5 rounded-lg border bg-card hover:border-teal-300 transition-colors"
              data-testid={`custom-field-row-${field.id}`}
            >
              <div className="flex-1 min-w-0">
                <span className="font-medium text-sm">{field.name}</span>
                <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                  {fieldTypeLabels[field.fieldType] || field.fieldType}
                </span>
              </div>
              <label className="flex items-center gap-1.5 text-xs cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={field.showOnCard ?? true}
                  onChange={(e) => updateMutation.mutate({ id: field.id, data: { showOnCard: e.target.checked } })}
                  className="rounded border-slate-300"
                />
                Card
              </label>
              <label className="flex items-center gap-1.5 text-xs cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={field.showOnModal ?? true}
                  onChange={(e) => updateMutation.mutate({ id: field.id, data: { showOnModal: e.target.checked } })}
                  className="rounded border-slate-300"
                />
                Modal
              </label>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 text-red-500 hover:text-red-700 hover:bg-red-50 shrink-0"
                onClick={() => deleteMutation.mutate(field.id)}
                data-testid={`button-delete-custom-field-${field.id}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Settings() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'super_admin';
  const hasOrganization = !!(user?.organizationId || (user as any)?.impersonatedOrganizationId);
  const effectiveOrgId = (user as any)?.impersonatedOrganizationId || user?.organizationId;
  const TELOS_ORG_ID = "ea411390-2cdd-42ba-8dca-f8a466f71e57";
  const isTelos = effectiveOrgId === TELOS_ORG_ID;
  
  const [selectedSecretProvider, setSelectedSecretProvider] = useState<string>("openai");
  const [providerApiKey, setProviderApiKey] = useState("");
  const [showProviderApiKey, setShowProviderApiKey] = useState(false);
  const [providerModel, setProviderModel] = useState("");
  const [isSavingSecrets, setIsSavingSecrets] = useState(false);
  const [isTestingAI, setIsTestingAI] = useState(false);

  const { data: aiConfig } = useQuery<{ providers: Record<string, { configured: boolean; maskedKey: string; model: string }>; activeProvider: string }>({
    queryKey: ["/api/settings/ai-config"],
    enabled: isSuperAdmin,
  });
  
  // Work Scale state
  const [isWorkScaleModalOpen, setIsWorkScaleModalOpen] = useState(false);
  const [editingWorkScale, setEditingWorkScale] = useState<WorkScale | null>(null);
  const [deletingWorkScaleId, setDeletingWorkScaleId] = useState<string | undefined>();
  const [workScaleSearchTerm, setWorkScaleSearchTerm] = useState("");

  // Termination Reason state
  const [isTerminationReasonModalOpen, setIsTerminationReasonModalOpen] = useState(false);
  const [editingTerminationReason, setEditingTerminationReason] = useState<any | null>(null);
  const [deletingTerminationReasonId, setDeletingTerminationReasonId] = useState<string | undefined>();
  const [terminationReasonSearchTerm, setTerminationReasonSearchTerm] = useState("");
  const [isCancellationReasonModalOpen, setIsCancellationReasonModalOpen] = useState(false);
  const [editingCancellationReason, setEditingCancellationReason] = useState<any | null>(null);
  const [deletingCancellationReasonId, setDeletingCancellationReasonId] = useState<string | undefined>();
  const [cancellationReasonSearchTerm, setCancellationReasonSearchTerm] = useState("");
  
  // Integration fields state
  const [isIntegrationFieldModalOpen, setIsIntegrationFieldModalOpen] = useState(false);
  const [editingIntegrationField, setEditingIntegrationField] = useState<any | null>(null);
  const [integrationFieldSearchTerm, setIntegrationFieldSearchTerm] = useState("");
  const [integrationFieldForm, setIntegrationFieldForm] = useState({ name: "", fieldType: "checkbox" as string, color: "#3B82F6", displayOrder: 0 });

  // Delete states for other entities
  const [deletingDivisionId, setDeletingDivisionId] = useState<string | undefined>();
  const [deletingCostCenterId, setDeletingCostCenterId] = useState<string | undefined>();
  const [deletingProfessionId, setDeletingProfessionId] = useState<string | undefined>();
  
  // Job Status state
  const [isJobStatusModalOpen, setIsJobStatusModalOpen] = useState(false);
  const [editingJobStatus, setEditingJobStatus] = useState<JobStatus | null>(null);
  const [deletingJobStatusId, setDeletingJobStatusId] = useState<string | undefined>();
  
  // Kanban Board state
  const [isKanbanBoardModalOpen, setIsKanbanBoardModalOpen] = useState(false);
  const [editingKanbanBoard, setEditingKanbanBoard] = useState<KanbanBoard | null>(null);
  const [deletingKanbanBoardId, setDeletingKanbanBoardId] = useState<string | undefined>();
  const [managingStagesKanbanId, setManagingStagesKanbanId] = useState<string | undefined>();
  const [dragStageId, setDragStageId] = useState<string | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [kanbanCardFields, setKanbanCardFields] = useState<string[]>([]);
  const [kanbanModalFields, setKanbanModalFields] = useState<string[]>([]);
  const [kanbanRequiredFields, setKanbanRequiredFields] = useState<string[]>([]);
  const [isSavingCardFields, setIsSavingCardFields] = useState(false);
  
  // Senior Integration state
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [connectionTestResult, setConnectionTestResult] = useState<any>(null);
  const [isStageModalOpen, setIsStageModalOpen] = useState(false);
  const [editingStage, setEditingStage] = useState<KanbanStage | null>(null);
  
  // Temporary stages for new kanban creation
  const [tempStages, setTempStages] = useState<Array<{ name: string; color: string; order: number }>>([]);
  
  // Custom Roles state
  const [isCustomRoleModalOpen, setIsCustomRoleModalOpen] = useState(false);
  const [editingCustomRole, setEditingCustomRole] = useState<CustomRole | null>(null);
  const [deletingCustomRoleId, setDeletingCustomRoleId] = useState<string | undefined>();
  
  const { toast } = useToast();

  const systemSettingForm = useForm<SystemSettingFormData>({
    resolver: zodResolver(systemSettingFormSchema),
    defaultValues: {
      value: "",
    },
  });

  const workScaleForm = useForm<WorkScaleFormData>({
    resolver: zodResolver(workScaleFormSchema),
    defaultValues: {
      name: "",
      description: "",
    },
  });
  
  const customRoleForm = useForm<CustomRoleFormData>({
    resolver: zodResolver(customRoleFormSchema),
    defaultValues: {
      name: "",
      description: "",
    },
  });

  const divisionForm = useForm<DivisionFormData>({
    resolver: zodResolver(divisionFormSchema),
    defaultValues: {
      code: 1,
      name: "",
      isActive: true,
    },
  });

  const costCenterForm = useForm<CostCenterFormData>({
    resolver: zodResolver(costCenterFormSchema),
    defaultValues: {
      code: "",
      name: "",
      divisionId: "",
    },
  });

  const jobStatusForm = useForm<JobStatusFormData>({
    resolver: zodResolver(jobStatusFormSchema),
    defaultValues: {
      key: "",
      label: "",
      variant: "default",
      color: "",
      description: "",
      displayOrder: 0,
      isFinal: false,
    },
  });

  const kanbanBoardForm = useForm<KanbanBoardFormData>({
    resolver: zodResolver(kanbanBoardFormSchema),
    defaultValues: {
      name: "",
      description: "",
    },
  });

  const kanbanStageForm = useForm<KanbanStageFormData>({
    resolver: zodResolver(kanbanStageFormSchema),
    defaultValues: {
      name: "",
      color: "bg-blue-500",
      order: 1,
      isSelectedStage: false,
    },
  });

  const seniorIntegrationForm = useForm<SeniorIntegrationFormData>({
    resolver: zodResolver(seniorIntegrationFormSchema),
    defaultValues: {
      apiUrl: "https://senior-sql.acelera-it.io",
      apiKey: "",
      isActive: true,
      autoSync: false,
      syncInterval: 60,
    },
  });

  // Work Scale queries
  const { data: workScales = [], isLoading: isLoadingWorkScales } = useQuery<WorkScale[]>({
    queryKey: ["/api/work-scales?includeInactive=true"],
  });

  // Termination Reason queries
  const { data: terminationReasons = [], isLoading: isLoadingTerminationReasons } = useQuery<any[]>({
    queryKey: ["/api/termination-reasons?includeInactive=true"],
  });

  // Cancellation reasons queries
  const { data: cancellationReasons = [], isLoading: isLoadingCancellationReasons } = useQuery<any[]>({
    queryKey: ["/api/cancellation-reasons?includeInactive=true"],
  });

  const createCancellationReasonMutation = useMutation({
    mutationFn: async (data: { name: string }) => {
      const response = await apiRequest("POST", "/api/cancellation-reasons", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cancellation-reasons?includeInactive=true"] });
      queryClient.invalidateQueries({ queryKey: ["/api/cancellation-reasons"] });
      setIsCancellationReasonModalOpen(false);
      setEditingCancellationReason(null);
      toast({ title: "Motivo de cancelamento criado com sucesso" });
    },
    onError: () => {
      toast({ title: "Erro ao criar motivo de cancelamento", variant: "destructive" });
    }
  });

  const updateCancellationReasonMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const response = await apiRequest("PUT", `/api/cancellation-reasons/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cancellation-reasons?includeInactive=true"] });
      queryClient.invalidateQueries({ queryKey: ["/api/cancellation-reasons"] });
      setIsCancellationReasonModalOpen(false);
      setEditingCancellationReason(null);
      toast({ title: "Motivo de cancelamento atualizado com sucesso" });
    },
    onError: () => {
      toast({ title: "Erro ao atualizar motivo de cancelamento", variant: "destructive" });
    }
  });

  const deactivateCancellationReasonMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("PUT", `/api/cancellation-reasons/${id}`, { isActive: false });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cancellation-reasons?includeInactive=true"] });
      queryClient.invalidateQueries({ queryKey: ["/api/cancellation-reasons"] });
      setDeletingCancellationReasonId(undefined);
      toast({ title: "Motivo de cancelamento desativado" });
    },
    onError: () => {
      toast({ title: "Erro ao desativar motivo de cancelamento", variant: "destructive" });
    }
  });

  // Integration fields queries
  const { data: integrationFieldsList = [], isLoading: isLoadingIntegrationFields } = useQuery<any[]>({
    queryKey: ["/api/integration-fields?includeInactive=true"],
  });

  const createIntegrationFieldMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", "/api/integration-fields", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/integration-fields?includeInactive=true"] });
      toast({ title: "Sucesso", description: "Campo de integração criado com sucesso!" });
      setIsIntegrationFieldModalOpen(false);
      setIntegrationFieldForm({ name: "", fieldType: "checkbox", color: "#3B82F6", displayOrder: 0 });
    },
    onError: () => {
      toast({ title: "Erro", description: "Erro ao criar campo de integração.", variant: "destructive" });
    },
  });

  const updateIntegrationFieldMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const response = await apiRequest("PUT", `/api/integration-fields/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/integration-fields?includeInactive=true"] });
      toast({ title: "Sucesso", description: "Campo de integração atualizado!" });
      setIsIntegrationFieldModalOpen(false);
      setEditingIntegrationField(null);
      setIntegrationFieldForm({ name: "", fieldType: "checkbox", color: "#3B82F6", displayOrder: 0 });
    },
    onError: () => {
      toast({ title: "Erro", description: "Erro ao atualizar campo de integração.", variant: "destructive" });
    },
  });

  const deleteIntegrationFieldMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/integration-fields/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/integration-fields?includeInactive=true"] });
      toast({ title: "Sucesso", description: "Campo de integração removido!" });
    },
    onError: () => {
      toast({ title: "Erro", description: "Erro ao remover campo de integração.", variant: "destructive" });
    },
  });

  // Job Status queries  
  const { data: jobStatuses = [], isLoading: isLoadingJobStatuses } = useQuery<JobStatus[]>({
    queryKey: ["/api/job-statuses", "includeInactive=true"],
    queryFn: async () => {
      const res = await fetch("/api/job-statuses?includeInactive=true", {
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error("Failed to fetch job statuses");
      }
      return res.json();
    },
  });

  // Kanban Board queries
  const { data: kanbanBoards = [], isLoading: isLoadingKanbanBoards } = useQuery<KanbanBoard[]>({
    queryKey: ["/api/kanban-boards"],
  });

  const { data: kanbanStages = [] } = useQuery<KanbanStage[]>({
    queryKey: ["/api/kanban-boards", managingStagesKanbanId, "stages"],
    enabled: !!managingStagesKanbanId,
  });

  // System Settings queries
  const { data: systemSettings = [], isLoading: isLoadingSettings } = useQuery<SystemSetting[]>({
    queryKey: ["/api/settings"],
  });

  // Professions queries - busca do cadastro local
  const { data: professions = [], isLoading: isLoadingProfessions } = useQuery<Profession[]>({
    queryKey: ["/api/professions"],
  });

  // Cost Centers queries
  const { data: costCenters = [], isLoading: isLoadingCostCenters } = useQuery<any[]>({
    queryKey: ["/api/cost-centers"],
  });

  // Divisions queries
  const { data: divisions = [], isLoading: isLoadingDivisions } = useQuery<any[]>({
    queryKey: ["/api/divisions"],
  });

  // Users query - para seleção de gestor
  const { data: users = [] } = useQuery<any[]>({
    queryKey: ["/api/users"],
  });

  // Senior Integration settings query - para verificar se a integração está ativa
  const { data: seniorSettings } = useQuery<SeniorIntegrationSetting | null>({
    queryKey: ["/api/senior-integration/settings"],
  });
  
  // Verificar se a integração Senior está ativa
  const isSeniorIntegrationActive = seniorSettings?.isActive === true;

  const [professionsSearch, setProfessionsSearch] = useState("");
  const [costCentersSearch, setCostCentersSearch] = useState("");
  const [divisionsSearch, setDivisionsSearch] = useState("");
  const [workScalesPage, setWorkScalesPage] = useState(1);
  const [professionsPage, setProfessionsPage] = useState(1);
  const [costCentersPage, setCostCentersPage] = useState(1);
  const [divisionsPage, setDivisionsPage] = useState(1);
  const ITEMS_PER_PAGE = 10;
  
  // Division modal state
  const [isDivisionModalOpen, setIsDivisionModalOpen] = useState(false);
  const [managerPopoverOpen, setManagerPopoverOpen] = useState(false);
  const [editingDivision, setEditingDivision] = useState<any | null>(null);
  
  // Cost Center modal state
  const [isCostCenterModalOpen, setIsCostCenterModalOpen] = useState(false);
  const [editingCostCenter, setEditingCostCenter] = useState<any | null>(null);
  
  // Profession modal state
  const [isProfessionModalOpen, setIsProfessionModalOpen] = useState(false);
  const [newProfessionName, setNewProfessionName] = useState("");
  const [newProfessionCboCode, setNewProfessionCboCode] = useState("");
  const [newProfessionCategory, setNewProfessionCategory] = useState("");
  
  // Custom Roles queries
  const { data: customRoles = [], isLoading: isLoadingCustomRoles } = useQuery<CustomRole[]>({
    queryKey: ["/api/custom-roles"],
  });

  const { data: orgSettings } = useQuery<{ kanbanCardFields: string[] | null; kanbanModalFields: string[] | null; kanbanRequiredFields: string[] | null }>({
    queryKey: ["/api/organization/settings"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/organization/settings");
      return res.json();
    },
  });

  useEffect(() => {
    if (orgSettings?.kanbanCardFields) {
      setKanbanCardFields(orgSettings.kanbanCardFields);
    }
    if (orgSettings?.kanbanModalFields) {
      setKanbanModalFields(orgSettings.kanbanModalFields);
    }
    if (orgSettings?.kanbanRequiredFields) {
      setKanbanRequiredFields(orgSettings.kanbanRequiredFields);
    }
  }, [orgSettings]);

  const saveProductiveValueMutation = useMutation({
    mutationFn: async (value: string) => {
      const response = await apiRequest("POST", "/api/settings", {
        key: 'productive_job_value',
        value,
        label: 'Valor de Vaga Produtiva',
        description: 'Valor monetário por vaga produtiva usado nos cálculos de faturamento',
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({ title: "Sucesso", description: "Valor de vaga produtiva atualizado" });
    },
    onError: (error: Error) => {
      toast({ title: "Erro", description: error.message || "Erro ao atualizar valor", variant: "destructive" });
    },
  });

  // System Settings mutations
  const updateSystemSettingMutation = useMutation({
    mutationFn: async ({ key, value }: { key: string; value: string }) => {
      const response = await apiRequest("PATCH", `/api/settings/${key}`, { value });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({
        title: "Sucesso",
        description: "Configuração atualizada com sucesso",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao atualizar configuração",
        variant: "destructive",
      });
    },
  });

  // Work Scale mutations
  const createWorkScaleMutation = useMutation({
    mutationFn: async (data: WorkScaleFormData) => {
      const response = await apiRequest("POST", "/api/work-scales", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/work-scales?includeInactive=true"] });
      toast({
        title: "Sucesso",
        description: "Escala de trabalho criada com sucesso!",
      });
      setIsWorkScaleModalOpen(false);
      workScaleForm.reset();
      setEditingWorkScale(null);
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao criar escala de trabalho. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const updateWorkScaleMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: WorkScaleFormData }) => {
      const response = await apiRequest("PUT", `/api/work-scales/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/work-scales?includeInactive=true"] });
      toast({
        title: "Sucesso",
        description: "Escala de trabalho atualizada com sucesso!",
      });
      setIsWorkScaleModalOpen(false);
      workScaleForm.reset();
      setEditingWorkScale(null);
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao atualizar escala de trabalho. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const deleteWorkScaleMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("PUT", `/api/work-scales/${id}`, { isActive: false });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/work-scales?includeInactive=true"] });
      toast({
        title: "Sucesso",
        description: "Escala de trabalho desativada com sucesso!",
      });
      setDeletingWorkScaleId(undefined);
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao desativar escala de trabalho. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const syncWorkScalesMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/senior-integration/import-work-scales", {});
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/work-scales?includeInactive=true"] });
      toast({
        title: "✅ Escalas sincronizadas com sucesso",
        description: `${data.imported} escalas importadas, ${data.updated} atualizadas, ${data.skipped} já existentes`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erro ao sincronizar escalas",
        description: error.message || "Erro ao importar escalas da Senior HCM",
        variant: "destructive",
      });
    },
  });

  // Termination Reason mutations
  const createTerminationReasonMutation = useMutation({
    mutationFn: async (data: { name: string; description?: string }) => {
      const response = await apiRequest("POST", "/api/termination-reasons", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/termination-reasons?includeInactive=true"] });
      toast({
        title: "Sucesso",
        description: "Motivo de desligamento criado com sucesso!",
      });
      setIsTerminationReasonModalOpen(false);
      setEditingTerminationReason(null);
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao criar motivo de desligamento. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const updateTerminationReasonMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: { name: string; description?: string } }) => {
      const response = await apiRequest("PUT", `/api/termination-reasons/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/termination-reasons?includeInactive=true"] });
      toast({
        title: "Sucesso",
        description: "Motivo de desligamento atualizado com sucesso!",
      });
      setIsTerminationReasonModalOpen(false);
      setEditingTerminationReason(null);
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao atualizar motivo de desligamento. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const deleteTerminationReasonMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("PUT", `/api/termination-reasons/${id}`, { isActive: false });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/termination-reasons?includeInactive=true"] });
      toast({
        title: "Sucesso",
        description: "Motivo de desligamento desativado com sucesso!",
      });
      setDeletingTerminationReasonId(undefined);
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao desativar motivo de desligamento. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  // Delete mutations for divisions, cost centers, professions
  const deleteDivisionMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/divisions/${id}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/divisions"] });
      toast({
        title: "Sucesso",
        description: "Divisão excluída com sucesso!",
      });
      setDeletingDivisionId(undefined);
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao excluir divisão. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const deleteCostCenterMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/cost-centers/${id}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cost-centers"] });
      toast({
        title: "Sucesso",
        description: "Centro de custo excluído com sucesso!",
      });
      setDeletingCostCenterId(undefined);
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao excluir centro de custo. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const deleteProfessionMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/professions/${id}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/professions"] });
      toast({
        title: "Sucesso",
        description: "Profissão excluída com sucesso!",
      });
      setDeletingProfessionId(undefined);
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao excluir profissão. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  // Job Status mutations
  const createJobStatusMutation = useMutation({
    mutationFn: async (data: JobStatusFormData) => {
      const response = await apiRequest("POST", "/api/job-statuses", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/job-statuses"] });
      toast({
        title: "Sucesso",
        description: "Status de vaga criado com sucesso!",
      });
      setIsJobStatusModalOpen(false);
      jobStatusForm.reset();
      setEditingJobStatus(null);
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao criar status de vaga. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const updateJobStatusMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: JobStatusFormData }) => {
      const response = await apiRequest("PUT", `/api/job-statuses/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/job-statuses"] });
      toast({
        title: "Sucesso",
        description: "Status de vaga atualizado com sucesso!",
      });
      setIsJobStatusModalOpen(false);
      jobStatusForm.reset();
      setEditingJobStatus(null);
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao atualizar status de vaga. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const deleteJobStatusMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/job-statuses/${id}`);
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/job-statuses"] });
      toast({
        title: "Sucesso",
        description: "Status de vaga excluído com sucesso!",
      });
      setDeletingJobStatusId(undefined);
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao excluir status de vaga. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  // Kanban Board mutations
  const createKanbanBoardMutation = useMutation({
    mutationFn: async (data: KanbanBoardFormData) => {
      const response = await apiRequest("POST", "/api/kanban-boards", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban-boards"] });
      toast({
        title: "Sucesso",
        description: "Kanban criado com sucesso!",
      });
      setIsKanbanBoardModalOpen(false);
      kanbanBoardForm.reset();
      setEditingKanbanBoard(null);
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao criar Kanban. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const updateKanbanBoardMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: KanbanBoardFormData }) => {
      const response = await apiRequest("PATCH", `/api/kanban-boards/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban-boards"] });
      toast({
        title: "Sucesso",
        description: "Kanban atualizado com sucesso!",
      });
      setIsKanbanBoardModalOpen(false);
      kanbanBoardForm.reset();
      setEditingKanbanBoard(null);
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao atualizar Kanban. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const deleteKanbanBoardMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/kanban-boards/${id}`, {});
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban-boards"] });
      toast({
        title: "Sucesso",
        description: "Kanban excluído com sucesso!",
      });
      setDeletingKanbanBoardId(undefined);
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao excluir Kanban. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const setDefaultKanbanMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("PATCH", `/api/kanban-boards/${id}/set-default`, {});
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban-boards"] });
      toast({
        title: "Sucesso",
        description: "Kanban definido como padrão!",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao definir Kanban como padrão. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const createKanbanStageMutation = useMutation({
    mutationFn: async (data: KanbanStageFormData & { kanbanBoardId: string }) => {
      const response = await apiRequest("POST", "/api/kanban-stages", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban-boards", managingStagesKanbanId, "stages"] });
      toast({
        title: "Sucesso",
        description: "Etapa criada com sucesso!",
      });
      setIsStageModalOpen(false);
      kanbanStageForm.reset();
      setEditingStage(null);
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao criar etapa. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const updateKanbanStageMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<KanbanStageFormData> }) => {
      const response = await apiRequest("PATCH", `/api/kanban-stages/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban-boards", managingStagesKanbanId, "stages"] });
      toast({
        title: "Sucesso",
        description: "Etapa atualizada com sucesso!",
      });
      setIsStageModalOpen(false);
      kanbanStageForm.reset();
      setEditingStage(null);
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao atualizar etapa. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const deleteKanbanStageMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/kanban-stages/${id}`, {});
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban-boards", managingStagesKanbanId, "stages"] });
      toast({
        title: "Sucesso",
        description: "Etapa excluída com sucesso!",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao excluir etapa. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  // Professions mutations
  const importProfessionsMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/senior-integration/import-professions");
      return response.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/professions"] });
      toast({
        title: "Importação concluída",
        description: data.message,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erro na importação",
        description: error.message || "Erro ao importar profissões da Senior HCM",
        variant: "destructive",
      });
    },
  });

  // Create profession manually mutation
  const createProfessionMutation = useMutation({
    mutationFn: async (data: { name: string; cboCode: string; category: string }) => {
      const response = await apiRequest("POST", "/api/professions", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/professions"] });
      setIsProfessionModalOpen(false);
      setNewProfessionName("");
      setNewProfessionCboCode("");
      setNewProfessionCategory("");
      toast({
        title: "Profissão criada",
        description: "Profissão cadastrada com sucesso!",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erro ao criar profissão",
        description: error.message || "Erro ao criar profissão",
        variant: "destructive",
      });
    },
  });

  // Cost Centers mutations
  const syncCostCentersMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/senior-integration/import-cost-centers");
      return response.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/cost-centers"] });
      toast({
        title: "Centros de custo sincronizados",
        description: `${data.imported} centros importados, ${data.updated} atualizados`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erro ao sincronizar centros de custo",
        description: error.message || "Erro ao importar centros de custo da Senior HCM",
        variant: "destructive",
      });
    },
  });

  // Divisions sync mutation
  const syncDivisionsMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/senior-integration/import-divisions");
      return response.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/divisions"] });
      toast({
        title: "Divisões sincronizadas",
        description: `${data.imported} divisões importadas, ${data.updated} atualizadas`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erro ao sincronizar divisões",
        description: error.message || "Erro ao importar divisões da Senior HCM",
        variant: "destructive",
      });
    },
  });

  // Division mutations
  const createDivisionMutation = useMutation({
    mutationFn: async (data: DivisionFormData) => {
      const response = await apiRequest("POST", "/api/divisions", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/divisions"] });
      setIsDivisionModalOpen(false);
      divisionForm.reset();
      toast({
        title: "Sucesso",
        description: "Divisão criada com sucesso",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao criar divisão",
        variant: "destructive",
      });
    },
  });

  const updateDivisionMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: DivisionFormData }) => {
      const response = await apiRequest("PATCH", `/api/divisions/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/divisions"] });
      setIsDivisionModalOpen(false);
      setEditingDivision(null);
      divisionForm.reset();
      toast({
        title: "Sucesso",
        description: "Divisão atualizada com sucesso",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao atualizar divisão",
        variant: "destructive",
      });
    },
  });

  // Cost Center mutations
  const createCostCenterMutation = useMutation({
    mutationFn: async (data: CostCenterFormData) => {
      const response = await apiRequest("POST", "/api/cost-centers", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cost-centers"] });
      setIsCostCenterModalOpen(false);
      costCenterForm.reset();
      toast({
        title: "Sucesso",
        description: "Centro de custo criado com sucesso",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao criar centro de custo",
        variant: "destructive",
      });
    },
  });

  const updateCostCenterMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: CostCenterFormData }) => {
      const response = await apiRequest("PATCH", `/api/cost-centers/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cost-centers"] });
      setIsCostCenterModalOpen(false);
      setEditingCostCenter(null);
      costCenterForm.reset();
      toast({
        title: "Sucesso",
        description: "Centro de custo atualizado com sucesso",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao atualizar centro de custo",
        variant: "destructive",
      });
    },
  });

  // Custom Roles mutations
  const createCustomRoleMutation = useMutation({
    mutationFn: async (data: CustomRoleFormData) => {
      const response = await apiRequest("POST", "/api/custom-roles", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/custom-roles"] });
      toast({
        title: "Sucesso",
        description: "Função customizada criada com sucesso!",
      });
      setIsCustomRoleModalOpen(false);
      customRoleForm.reset();
      setEditingCustomRole(null);
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao criar função customizada. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const updateCustomRoleMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: CustomRoleFormData }) => {
      const response = await apiRequest("PUT", `/api/custom-roles/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/custom-roles"] });
      toast({
        title: "Sucesso",
        description: "Função customizada atualizada com sucesso!",
      });
      setIsCustomRoleModalOpen(false);
      customRoleForm.reset();
      setEditingCustomRole(null);
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao atualizar função customizada. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const deleteCustomRoleMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/custom-roles/${id}`, {});
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/custom-roles"] });
      toast({
        title: "Sucesso",
        description: "Função customizada excluída com sucesso!",
      });
      setDeletingCustomRoleId(undefined);
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao excluir função customizada. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const toggleCustomRoleActiveMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const response = await apiRequest("PUT", `/api/custom-roles/${id}`, { isActive });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/custom-roles"] });
      toast({
        title: "Sucesso",
        description: "Status da função customizada atualizado com sucesso!",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao atualizar status da função customizada. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const onSubmitWorkScale = (data: WorkScaleFormData) => {
    if (editingWorkScale) {
      updateWorkScaleMutation.mutate({ id: editingWorkScale.id, data });
    } else {
      createWorkScaleMutation.mutate(data);
    }
  };

  const onSubmitJobStatus = (data: JobStatusFormData) => {
    if (editingJobStatus) {
      updateJobStatusMutation.mutate({ id: editingJobStatus.id, data });
    } else {
      createJobStatusMutation.mutate(data);
    }
  };

  const onSubmitCustomRole = (data: CustomRoleFormData) => {
    if (editingCustomRole) {
      updateCustomRoleMutation.mutate({ id: editingCustomRole.id, data });
    } else {
      createCustomRoleMutation.mutate(data);
    }
  };

  const handleEditWorkScale = (workScale: WorkScale) => {
    setEditingWorkScale(workScale);
    workScaleForm.reset({
      name: workScale.name,
      description: workScale.description || "",
      startTime: workScale.startTime || "",
      endTime: workScale.endTime || "",
      breakIntervals: workScale.breakIntervals || "",
    });
    setIsWorkScaleModalOpen(true);
  };

  const handleEditJobStatus = (jobStatus: JobStatus) => {
    setEditingJobStatus(jobStatus);
    jobStatusForm.reset({
      key: jobStatus.key,
      label: jobStatus.label,
      variant: jobStatus.variant,
      color: jobStatus.color || "",
      description: jobStatus.description || "",
      displayOrder: jobStatus.displayOrder || 0,
      isFinal: jobStatus.isFinal || false,
    });
    setIsJobStatusModalOpen(true);
  };

  const handleDeleteWorkScale = (id: string) => {
    deleteWorkScaleMutation.mutate(id);
  };

  const handleDeleteJobStatus = (id: string) => {
    deleteJobStatusMutation.mutate(id);
  };

  const handleDeleteDivision = (id: string) => {
    deleteDivisionMutation.mutate(id);
  };

  const handleDeleteCostCenter = (id: string) => {
    deleteCostCenterMutation.mutate(id);
  };

  const handleDeleteProfession = (id: string) => {
    deleteProfessionMutation.mutate(id);
  };

  const handleCloseWorkScaleModal = () => {
    setIsWorkScaleModalOpen(false);
    setEditingWorkScale(null);
    workScaleForm.reset({
      name: "",
      description: "",
      startTime: "",
      endTime: "",
      breakIntervals: "",
    });
  };

  const handleSyncWorkScales = () => {
    syncWorkScalesMutation.mutate();
  };

  const handleSyncCostCenters = () => {
    syncCostCentersMutation.mutate();
  };

  const handleSyncDivisions = () => {
    syncDivisionsMutation.mutate();
  };

  // Division handlers
  const handleOpenDivisionModal = (division?: any) => {
    if (division) {
      setEditingDivision(division);
      divisionForm.reset({
        code: division.code,
        name: division.name,
        managerId: division.managerId || "",
        isActive: division.isActive ?? true,
        slaLimit: division.slaLimit || null,
      });
    } else {
      setEditingDivision(null);
      divisionForm.reset({
        code: 1,
        name: "",
        managerId: "",
        isActive: true,
        slaLimit: null,
      });
    }
    setIsDivisionModalOpen(true);
  };

  const handleSubmitDivision = (data: DivisionFormData) => {
    if (editingDivision) {
      updateDivisionMutation.mutate({ id: editingDivision.id, data });
    } else {
      createDivisionMutation.mutate(data);
    }
  };

  // Cost Center handlers
  const handleOpenCostCenterModal = (costCenter?: any) => {
    if (costCenter) {
      setEditingCostCenter(costCenter);
      costCenterForm.reset({
        code: costCenter.code,
        name: costCenter.name,
        divisionId: costCenter.divisionId || "",
      });
    } else {
      setEditingCostCenter(null);
      costCenterForm.reset({
        code: "",
        name: "",
        divisionId: "",
      });
    }
    setIsCostCenterModalOpen(true);
  };

  const handleSubmitCostCenter = (data: CostCenterFormData) => {
    if (editingCostCenter) {
      updateCostCenterMutation.mutate({ id: editingCostCenter.id, data });
    } else {
      createCostCenterMutation.mutate(data);
    }
  };

  const handleCloseJobStatusModal = () => {
    setIsJobStatusModalOpen(false);
    setEditingJobStatus(null);
    jobStatusForm.reset({
      key: "",
      label: "",
      variant: "default",
      color: "",
      description: "",
      displayOrder: 0,
    });
  };

  const handleEditCustomRole = (customRole: CustomRole) => {
    setEditingCustomRole(customRole);
    customRoleForm.reset({
      name: customRole.name,
      description: customRole.description || "",
    });
    setIsCustomRoleModalOpen(true);
  };

  const handleDeleteCustomRole = (id: string) => {
    deleteCustomRoleMutation.mutate(id);
  };

  const handleCloseCustomRoleModal = () => {
    setIsCustomRoleModalOpen(false);
    setEditingCustomRole(null);
    customRoleForm.reset({
      name: "",
      description: "",
    });
  };

  // Reset form when editing work scale changes
  useEffect(() => {
    if (editingWorkScale) {
      workScaleForm.reset({
        name: editingWorkScale.name,
        description: editingWorkScale.description || "",
        startTime: editingWorkScale.startTime || "",
        endTime: editingWorkScale.endTime || "",
        breakIntervals: editingWorkScale.breakIntervals || "",
      });
    }
  }, [editingWorkScale]);

  // Reset form when editing custom role changes
  useEffect(() => {
    if (editingCustomRole) {
      customRoleForm.reset({
        name: editingCustomRole.name,
        description: editingCustomRole.description || "",
      });
    }
  }, [editingCustomRole]);

  // Kanban Board handlers
  const onSubmitKanbanBoard = async (data: KanbanBoardFormData) => {
    if (editingKanbanBoard) {
      // Update kanban - stages are managed separately via "Gerenciar Etapas"
      updateKanbanBoardMutation.mutate({ id: editingKanbanBoard.id, data });
      setTempStages([]);
    } else {
      // Create kanban with stages
      try {
        const boardResponse = await apiRequest("POST", "/api/kanban-boards", data);
        const newBoard = await boardResponse.json();
        
        // Create all temp stages for the new board
        if (tempStages.length > 0) {
          await Promise.all(
            tempStages.map((stage) =>
              apiRequest("POST", "/api/kanban-stages", {
                ...stage,
                kanbanBoardId: newBoard.id,
              })
            )
          );
        }
        
        queryClient.invalidateQueries({ queryKey: ["/api/kanban-boards"] });
        toast({
          title: "Sucesso",
          description: `Kanban criado com ${tempStages.length} etapa(s)!`,
        });
        setIsKanbanBoardModalOpen(false);
        kanbanBoardForm.reset();
        setTempStages([]);
        setEditingKanbanBoard(null);
      } catch (error: any) {
        toast({
          title: "Erro",
          description: error.message || "Erro ao criar Kanban. Tente novamente.",
          variant: "destructive",
        });
      }
    }
  };

  // Temp stage handlers
  const addTempStage = (name: string, color: string) => {
    const nextOrder = tempStages.length + 1;
    setTempStages([...tempStages, { name, color, order: nextOrder }]);
  };

  const removeTempStage = (index: number) => {
    setTempStages(tempStages.filter((_, i) => i !== index));
  };

  const onSubmitKanbanStage = (data: KanbanStageFormData) => {
    if (!managingStagesKanbanId) return;
    
    if (editingStage) {
      updateKanbanStageMutation.mutate({ id: editingStage.id, data });
    } else {
      const nextOrder = kanbanStages.length > 0 ? Math.max(...kanbanStages.map(s => s.order)) + 1 : 1;
      createKanbanStageMutation.mutate({ ...data, kanbanBoardId: managingStagesKanbanId, order: nextOrder });
    }
  };

  const handleEditKanbanBoard = async (board: KanbanBoard) => {
    setEditingKanbanBoard(board);
    kanbanBoardForm.reset({
      name: board.name,
      description: board.description || "",
    });
    
    // Load stages for this kanban when editing
    try {
      const response = await fetch(`/api/kanban-boards/${board.id}/stages`);
      if (response.ok) {
        const stages = await response.json();
        setTempStages(stages);
      }
    } catch (error) {
      console.error("Error loading kanban stages:", error);
    }
    
    setIsKanbanBoardModalOpen(true);
  };

  const handleManageStages = (kanbanId: string) => {
    setManagingStagesKanbanId(kanbanId);
  };

  const handleEditStage = (stage: KanbanStage) => {
    setEditingStage(stage);
    kanbanStageForm.reset({
      name: stage.name,
      color: stage.color,
      order: stage.order,
      isSelectedStage: stage.isSelectedStage || false,
    });
    setIsStageModalOpen(true);
  };

  if (isLoadingWorkScales || isLoadingJobStatuses || isLoadingKanbanBoards) {
    return (
      <div className="p-6">
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-24 bg-gray-100 dark:bg-gray-800 rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-600 to-slate-800 p-8 text-white shadow-xl">
        <div className="absolute top-0 right-0 w-64 h-64 -mr-20 -mt-20 rounded-full bg-white/5" />
        <div className="absolute bottom-0 left-0 w-48 h-48 -ml-16 -mb-16 rounded-full bg-white/5" />
        <div className="relative flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-white/10 backdrop-blur-sm flex items-center justify-center shadow-lg">
            <Settings2 className="h-7 w-7 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Configurações</h1>
            <p className="text-slate-300 text-sm mt-0.5">Gerencie as configurações do sistema</p>
          </div>
        </div>
      </div>

      <Tabs defaultValue={isSuperAdmin && !hasOrganization ? "secrets" : "general"} className="space-y-6">
        <div className="bg-card rounded-xl border shadow-sm p-1.5">
          <TabsList className="flex flex-wrap gap-1 h-auto p-0 bg-transparent w-full">
            {(!isSuperAdmin || hasOrganization) && (
              <>
                <TabsTrigger value="general" className="flex items-center gap-2 rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-slate-600 data-[state=active]:to-slate-700 data-[state=active]:text-white data-[state=active]:shadow-md px-4 py-2.5 transition-all" data-testid="tab-general">
                  <Settings2 className="h-4 w-4" />
                  <span className="hidden sm:inline text-sm font-medium">Geral</span>
                </TabsTrigger>
                <TabsTrigger value="status" className="flex items-center gap-2 rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-amber-500 data-[state=active]:to-orange-600 data-[state=active]:text-white data-[state=active]:shadow-md px-4 py-2.5 transition-all" data-testid="tab-status">
                  <Tag className="h-4 w-4" />
                  <span className="hidden sm:inline text-sm font-medium">Status</span>
                </TabsTrigger>
                <TabsTrigger value="scales" className="flex items-center gap-2 rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-blue-600 data-[state=active]:text-white data-[state=active]:shadow-md px-4 py-2.5 transition-all" data-testid="tab-scales">
                  <Clock className="h-4 w-4" />
                  <span className="hidden sm:inline text-sm font-medium">Escalas</span>
                </TabsTrigger>
                <TabsTrigger value="termination-reasons" className="flex items-center gap-2 rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-red-500 data-[state=active]:to-red-600 data-[state=active]:text-white data-[state=active]:shadow-md px-4 py-2.5 transition-all" data-testid="tab-termination-reasons">
                  <Ban className="h-4 w-4" />
                  <span className="hidden sm:inline text-sm font-medium">Desligamento</span>
                </TabsTrigger>
                <TabsTrigger value="cancellation-reasons" className="flex items-center gap-2 rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-orange-500 data-[state=active]:to-orange-600 data-[state=active]:text-white data-[state=active]:shadow-md px-4 py-2.5 transition-all" data-testid="tab-cancellation-reasons">
                  <XCircle className="h-4 w-4" />
                  <span className="hidden sm:inline">Motivos de Cancelamento</span>
                </TabsTrigger>
                <TabsTrigger value="professions" className="flex items-center gap-2 rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-emerald-500 data-[state=active]:to-emerald-600 data-[state=active]:text-white data-[state=active]:shadow-md px-4 py-2.5 transition-all" data-testid="tab-professions">
                  <Briefcase className="h-4 w-4" />
                  <span className="hidden sm:inline text-sm font-medium">Profissões</span>
                </TabsTrigger>
                <TabsTrigger value="cost-centers" className="flex items-center gap-2 rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-teal-500 data-[state=active]:to-teal-600 data-[state=active]:text-white data-[state=active]:shadow-md px-4 py-2.5 transition-all" data-testid="tab-cost-centers">
                  <Building2 className="h-4 w-4" />
                  <span className="hidden sm:inline text-sm font-medium">Centros</span>
                </TabsTrigger>
                <TabsTrigger value="divisions" className="flex items-center gap-2 rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-500 data-[state=active]:to-purple-600 data-[state=active]:text-white data-[state=active]:shadow-md px-4 py-2.5 transition-all" data-testid="tab-divisions">
                  <Users className="h-4 w-4" />
                  <span className="hidden sm:inline text-sm font-medium">Divisões</span>
                </TabsTrigger>
                <TabsTrigger value="kanban" className="flex items-center gap-2 rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-500 data-[state=active]:to-indigo-600 data-[state=active]:text-white data-[state=active]:shadow-md px-4 py-2.5 transition-all" data-testid="tab-kanban">
                  <LayoutGrid className="h-4 w-4" />
                  <span className="hidden sm:inline text-sm font-medium">Kanban</span>
                </TabsTrigger>
                <TabsTrigger value="integration-fields" className="flex items-center gap-2 rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-sky-500 data-[state=active]:to-sky-600 data-[state=active]:text-white data-[state=active]:shadow-md px-4 py-2.5 transition-all" data-testid="tab-integration-fields">
                  <CheckSquare className="h-4 w-4" />
                  <span className="hidden sm:inline text-sm font-medium">Campos Integração</span>
                </TabsTrigger>
                <TabsTrigger value="integrations" className="flex items-center gap-2 rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-cyan-500 data-[state=active]:to-cyan-600 data-[state=active]:text-white data-[state=active]:shadow-md px-4 py-2.5 transition-all" data-testid="tab-integrations">
                  <Database className="h-4 w-4" />
                  <span className="hidden sm:inline text-sm font-medium">Integrações</span>
                </TabsTrigger>
                <TabsTrigger value="dashboards" className="flex items-center gap-2 rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-violet-500 data-[state=active]:to-violet-600 data-[state=active]:text-white data-[state=active]:shadow-md px-4 py-2.5 transition-all" data-testid="tab-dashboards">
                  <Monitor className="h-4 w-4" />
                  <span className="hidden sm:inline text-sm font-medium">Dashboards</span>
                </TabsTrigger>
                <TabsTrigger value="blacklist" className="flex items-center gap-2 rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-rose-500 data-[state=active]:to-rose-600 data-[state=active]:text-white data-[state=active]:shadow-md px-4 py-2.5 transition-all" data-testid="tab-blacklist">
                  <Ban className="h-4 w-4" />
                  <span className="hidden sm:inline text-sm font-medium">Blacklist</span>
                </TabsTrigger>
                <TabsTrigger value="sla" className="flex items-center gap-2 rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-sky-500 data-[state=active]:to-sky-600 data-[state=active]:text-white data-[state=active]:shadow-md px-4 py-2.5 transition-all" data-testid="tab-sla">
                  <Clock className="h-4 w-4" />
                  <span className="hidden sm:inline text-sm font-medium">SLA</span>
                </TabsTrigger>
              </>
            )}
            {isSuperAdmin && !hasOrganization && (
              <TabsTrigger value="secrets" className="flex items-center gap-2 rounded-lg data-[state=active]:bg-gradient-to-r data-[state=active]:from-yellow-500 data-[state=active]:to-amber-600 data-[state=active]:text-white data-[state=active]:shadow-md px-4 py-2.5 transition-all" data-testid="tab-secrets">
                <Key className="h-4 w-4" />
                <span className="hidden sm:inline text-sm font-medium">SecretsKeys</span>
              </TabsTrigger>
            )}
          </TabsList>
        </div>

        {/* Aba Geral */}
        <TabsContent value="general" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Link href="/settings/notifications">
              <Card className="relative overflow-hidden border-l-4 border-l-blue-500 rounded-xl shadow-sm hover:shadow-lg transition-all cursor-pointer group" data-testid="link-notifications-settings">
                <div className="absolute top-0 right-0 w-24 h-24 -mr-8 -mt-8 rounded-full bg-gradient-to-br from-blue-500/10 to-blue-500/5 group-hover:scale-110 transition-transform" />
                <CardContent className="p-5 relative">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/20 group-hover:scale-105 transition-transform">
                        <Bell className="h-6 w-6 text-white" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-base">Notificações</h3>
                        <p className="text-sm text-muted-foreground">Configurar alertas de email</p>
                      </div>
                    </div>
                    <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:text-blue-500 group-hover:translate-x-1 transition-all" />
                  </div>
                </CardContent>
              </Card>
            </Link>

          </div>

          {/* Job Creation Policy */}
          <Card className="relative overflow-hidden border-l-4 border-l-amber-500 rounded-xl shadow-sm hover:shadow-md transition-shadow">
            <div className="absolute top-0 right-0 w-32 h-32 -mr-10 -mt-10 rounded-full bg-gradient-to-br from-amber-500/10 to-orange-500/10" />
            <CardHeader className="relative">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-500/20">
                  <Settings2 className="h-5 w-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">Política de Criação de Vagas</CardTitle>
                  <CardDescription>Defina o comportamento quando um cliente atingir o limite de vagas contratadas</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {isLoadingSettings ? (
                <p className="text-gray-500 text-center py-8">Carregando...</p>
              ) : (() => {
                const quotaPolicySetting = systemSettings.find(s => s.key === 'job_creation_quota_policy');
                if (!quotaPolicySetting) return null;
                
                return (
                  <div className="space-y-4">
                    <div className="p-4 border rounded-lg">
                      <div className="grid gap-4">
                        <div>
                          <h3 className="font-semibold text-gray-900 dark:text-white mb-2">
                            {quotaPolicySetting.label}
                          </h3>
                          <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">
                            {quotaPolicySetting.description}
                          </p>
                        </div>
                        
                        <div>
                          <Select 
                            value={quotaPolicySetting.value}
                            onValueChange={(value) => {
                              updateSystemSettingMutation.mutate({
                                key: 'job_creation_quota_policy',
                                value: value,
                              });
                            }}
                          >
                            <SelectTrigger className="w-full" data-testid="select-quota-policy">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="allow">
                                <div className="flex items-start gap-2 py-1">
                                  <div className="flex-1">
                                    <div className="font-semibold">Permitir Sempre</div>
                                    <div className="text-xs text-muted-foreground">
                                      Vagas podem ser criadas livremente, mesmo quando o cliente atingir o limite
                                    </div>
                                  </div>
                                </div>
                              </SelectItem>
                              <SelectItem value="block">
                                <div className="flex items-start gap-2 py-1">
                                  <div className="flex-1">
                                    <div className="font-semibold">Barrar Criação</div>
                                    <div className="text-xs text-muted-foreground">
                                      Impede completamente a criação de vagas quando o limite for atingido
                                    </div>
                                  </div>
                                </div>
                              </SelectItem>
                              <SelectItem value="require_approval">
                                <div className="flex items-start gap-2 py-1">
                                  <div className="flex-1">
                                    <div className="font-semibold">Exigir Aprovação do Gestor</div>
                                    <div className="text-xs text-muted-foreground">
                                      Permite criação, mas marca a vaga como pré-reprovada para aprovação do gestor
                                    </div>
                                  </div>
                                </div>
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="mt-2 p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-md">
                          <div className="flex items-start gap-2">
                            <i className="fas fa-info-circle text-blue-600 dark:text-blue-400 mt-0.5"></i>
                            <div className="text-sm text-blue-800 dark:text-blue-300">
                              {quotaPolicySetting.value === 'allow' && (
                                <p><strong>Modo Atual:</strong> Vagas serão criadas sem restrições, mesmo quando o cliente exceder o limite contratual.</p>
                              )}
                              {quotaPolicySetting.value === 'block' && (
                                <p><strong>Modo Atual:</strong> O sistema bloqueará a criação de novas vagas quando o cliente atingir seu limite contratual.</p>
                              )}
                              {quotaPolicySetting.value === 'require_approval' && (
                                <p><strong>Modo Atual:</strong> Vagas podem ser criadas, mas serão marcadas como pré-reprovadas e exigirão aprovação do gestor quando excederem o limite.</p>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </CardContent>
          </Card>

          <Card className="relative overflow-hidden border-l-4 border-l-emerald-500 rounded-xl shadow-sm hover:shadow-md transition-shadow">
            <div className="absolute top-0 right-0 w-32 h-32 -mr-10 -mt-10 rounded-full bg-gradient-to-br from-emerald-500/10 to-green-500/10" />
            <CardHeader className="relative">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-green-600 flex items-center justify-center shadow-lg shadow-emerald-500/20">
                  <Briefcase className="h-5 w-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">Valor de Vaga Produtiva</CardTitle>
                  <CardDescription>Defina o valor monetário utilizado nos cálculos de faturamento e receita perdida por vaga produtiva em aberto</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {isLoadingSettings ? (
                <p className="text-gray-500 text-center py-8">Carregando...</p>
              ) : (() => {
                const productiveValueSetting = systemSettings.find(s => s.key === 'productive_job_value');
                const currentValue = productiveValueSetting?.value || '5000';

                return (
                  <div className="space-y-4">
                    <div className="p-4 border rounded-lg">
                      <div className="grid gap-4">
                        <div>
                          <h3 className="font-semibold text-gray-900 dark:text-white mb-1">
                            Valor por Vaga Produtiva (R$)
                          </h3>
                          <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">
                            Este valor é usado nos relatórios e dashboards para calcular a receita perdida enquanto vagas produtivas estão em aberto.
                          </p>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="relative flex-1 max-w-xs">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm font-medium">R$</span>
                            <Input
                              type="number"
                              min="0"
                              step="100"
                              defaultValue={currentValue}
                              className="pl-10"
                              onBlur={(e) => {
                                const val = e.target.value;
                                if (val && val !== currentValue) {
                                  saveProductiveValueMutation.mutate(val);
                                }
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  const val = (e.target as HTMLInputElement).value;
                                  if (val && val !== currentValue) {
                                    saveProductiveValueMutation.mutate(val);
                                  }
                                }
                              }}
                              data-testid="input-productive-job-value"
                            />
                          </div>
                          <span className="text-sm text-muted-foreground">por vaga/mês</span>
                        </div>

                        <div className="mt-2 p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-md">
                          <div className="text-sm text-emerald-800 dark:text-emerald-300">
                            <p><strong>Valor atual:</strong> R$ {parseFloat(currentValue).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} por vaga produtiva. Este valor impacta o cálculo de receita perdida nos relatórios e dashboards.</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </CardContent>
          </Card>

        </TabsContent>

        {/* Aba Status */}
        <TabsContent value="status">
      <Card className="relative overflow-hidden border-l-4 border-l-amber-500 rounded-xl shadow-sm">
        <div className="absolute top-0 right-0 w-32 h-32 -mr-10 -mt-10 rounded-full bg-gradient-to-br from-amber-500/10 to-orange-500/10" />
        <CardHeader className="flex flex-row items-center justify-between relative">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-500/20">
              <Tag className="h-5 w-5 text-white" />
            </div>
            <CardTitle className="text-base font-semibold">Status de Vagas</CardTitle>
          </div>
          <Dialog open={isJobStatusModalOpen} onOpenChange={setIsJobStatusModalOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-new-job-status" onClick={() => setEditingJobStatus(null)}>
                <Plus className="h-4 w-4 mr-2" />
                Novo Status
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  {editingJobStatus ? "Editar Status de Vaga" : "Novo Status de Vaga"}
                </DialogTitle>
              </DialogHeader>
              <Form {...jobStatusForm}>
                <form onSubmit={jobStatusForm.handleSubmit(onSubmitJobStatus)} className="space-y-4">
                  <FormField
                    control={jobStatusForm.control}
                    name="key"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Chave (ID único)</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            placeholder="Ex: aberto, em_recrutamento, fechada"
                            disabled={!!editingJobStatus}
                            data-testid="input-job-status-key"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={jobStatusForm.control}
                    name="label"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nome de Exibição</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            placeholder="Ex: Aberto, Em Recrutamento, Fechada"
                            data-testid="input-job-status-label"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={jobStatusForm.control}
                    name="variant"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Variante Visual</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-job-status-variant">
                              <SelectValue placeholder="Selecione a variante" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="default">Padrão (azul)</SelectItem>
                            <SelectItem value="secondary">Secundário (cinza)</SelectItem>
                            <SelectItem value="destructive">Destrutivo (vermelho)</SelectItem>
                            <SelectItem value="outline">Contorno</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={jobStatusForm.control}
                    name="color"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Cor do Status</FormLabel>
                        <div className="flex gap-2 items-center">
                          <div className="relative">
                            <input
                              type="color"
                              value={field.value || "#3B82F6"}
                              onChange={(e) => field.onChange(e.target.value)}
                              className="h-10 w-20 rounded border border-input cursor-pointer"
                              data-testid="color-picker-job-status"
                            />
                          </div>
                          <FormControl className="flex-1">
                            <Input
                              {...field}
                              placeholder="Ex: #3B82F6"
                              data-testid="input-job-status-color"
                              className="font-mono"
                            />
                          </FormControl>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Escolha uma cor usando o seletor ou digite o código hexadecimal
                        </p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={jobStatusForm.control}
                    name="displayOrder"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Ordem de Exibição</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            type="number"
                            onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                            placeholder="Ex: 0, 1, 2..."
                            data-testid="input-job-status-order"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={jobStatusForm.control}
                    name="isFinal"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            data-testid="checkbox-job-status-is-final"
                          />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                          <FormLabel>
                            Etapa de Conclusão
                          </FormLabel>
                          <p className="text-sm text-muted-foreground">
                            Vagas com este status não aparecerão no grid principal de vagas
                          </p>
                        </div>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={jobStatusForm.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Descrição (opcional)</FormLabel>
                        <FormControl>
                          <Textarea
                            {...field}
                            placeholder="Descreva o significado deste status..."
                            rows={3}
                            data-testid="input-job-status-description"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="flex gap-2 justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleCloseJobStatusModal}
                      data-testid="button-cancel-job-status"
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="submit"
                      disabled={createJobStatusMutation.isPending || updateJobStatusMutation.isPending}
                      data-testid="button-save-job-status"
                    >
                      {createJobStatusMutation.isPending || updateJobStatusMutation.isPending
                        ? "Salvando..."
                        : editingJobStatus
                        ? "Atualizar"
                        : "Criar"}
                    </Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent>
          {jobStatuses.length === 0 ? (
            <p className="text-gray-500 text-center py-8" data-testid="text-no-job-statuses">
              Nenhum status de vaga cadastrado
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Chave</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead>Variante</TableHead>
                  <TableHead>Ordem</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Etapa Final</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobStatuses.map((jobStatus) => (
                  <TableRow key={jobStatus.id} data-testid={`job-status-row-${jobStatus.id}`}>
                    <TableCell className="font-mono text-sm" data-testid={`text-job-status-key-${jobStatus.id}`}>
                      {jobStatus.key}
                    </TableCell>
                    <TableCell className="font-medium" data-testid={`text-job-status-label-${jobStatus.id}`}>
                      <Badge 
                        variant={jobStatus.variant}
                        style={jobStatus.color ? {
                          backgroundColor: jobStatus.color,
                          color: '#ffffff',
                          borderColor: jobStatus.color
                        } : undefined}
                      >
                        {jobStatus.label}
                      </Badge>
                    </TableCell>
                    <TableCell data-testid={`text-job-status-variant-${jobStatus.id}`}>
                      {jobStatus.variant}
                    </TableCell>
                    <TableCell data-testid={`text-job-status-order-${jobStatus.id}`}>
                      {jobStatus.displayOrder}
                    </TableCell>
                    <TableCell data-testid={`text-job-status-description-${jobStatus.id}`}>
                      {jobStatus.description || "-"}
                    </TableCell>
                    <TableCell>
                      {jobStatus.isFinal ? (
                        <Badge variant="destructive" data-testid={`badge-job-status-is-final-${jobStatus.id}`}>
                          Sim
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">Não</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={jobStatus.isActive ? "default" : "secondary"}
                        data-testid={`badge-job-status-status-${jobStatus.id}`}
                      >
                        {jobStatus.isActive ? "Ativo" : "Inativo"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-2 justify-end">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEditJobStatus(jobStatus)}
                          data-testid={`button-edit-job-status-${jobStatus.id}`}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeletingJobStatusId(jobStatus.id)}
                          data-testid={`button-delete-job-status-${jobStatus.id}`}
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
        </TabsContent>

        {/* Aba Escalas */}
        <TabsContent value="scales">
      <Card className="relative overflow-hidden border-l-4 border-l-blue-500 rounded-xl shadow-sm">
        <div className="absolute top-0 right-0 w-32 h-32 -mr-10 -mt-10 rounded-full bg-gradient-to-br from-blue-500/10 to-blue-500/5" />
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 relative">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Clock className="h-5 w-5 text-white" />
            </div>
            <CardTitle className="text-base font-semibold">Escalas de Trabalho</CardTitle>
          </div>
          <div className="flex gap-2">
            {isSeniorIntegrationActive && (
              <Button 
                variant="outline"
                onClick={handleSyncWorkScales}
                disabled={syncWorkScalesMutation.isPending}
                data-testid="button-sync-work-scales"
              >
                {syncWorkScalesMutation.isPending ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Sincronizando...
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Sincronizar com Senior
                  </>
                )}
              </Button>
            )}
            <Dialog open={isWorkScaleModalOpen} onOpenChange={setIsWorkScaleModalOpen}>
              <DialogTrigger asChild>
                <Button data-testid="button-new-work-scale" onClick={() => setEditingWorkScale(null)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Nova Escala
                </Button>
              </DialogTrigger>
              <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  {editingWorkScale ? "Editar Escala de Trabalho" : "Nova Escala de Trabalho"}
                </DialogTitle>
              </DialogHeader>
              <Form {...workScaleForm}>
                <form onSubmit={workScaleForm.handleSubmit(onSubmitWorkScale)} className="space-y-4">
                  <FormField
                    control={workScaleForm.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nome da Escala</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            placeholder="Ex: 5x1, 5x2, 6x1, 12x36"
                            data-testid="input-work-scale-name"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={workScaleForm.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Descrição (opcional)</FormLabel>
                        <FormControl>
                          <Textarea
                            {...field}
                            placeholder="Descreva os detalhes da escala de trabalho..."
                            rows={3}
                            data-testid="input-work-scale-description"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={workScaleForm.control}
                      name="startTime"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Horário de Entrada</FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              type="time"
                              placeholder="08:00"
                              data-testid="input-work-scale-start-time"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={workScaleForm.control}
                      name="endTime"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Horário de Saída</FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              type="time"
                              placeholder="17:00"
                              data-testid="input-work-scale-end-time"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={workScaleForm.control}
                    name="breakIntervals"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Intervalos (opcional)</FormLabel>
                        <FormControl>
                          <Textarea
                            {...field}
                            placeholder="Ex: 12:00-13:00, 15:00-15:15"
                            rows={2}
                            data-testid="input-work-scale-break-intervals"
                          />
                        </FormControl>
                        <p className="text-xs text-muted-foreground">
                          Digite os intervalos no formato HH:MM-HH:MM, separados por vírgula
                        </p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="flex gap-2 justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleCloseWorkScaleModal}
                      data-testid="button-cancel"
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="submit"
                      disabled={createWorkScaleMutation.isPending || updateWorkScaleMutation.isPending}
                      data-testid="button-save-work-scale"
                    >
                      {createWorkScaleMutation.isPending || updateWorkScaleMutation.isPending
                        ? "Salvando..."
                        : editingWorkScale
                        ? "Atualizar"
                        : "Criar"}
                    </Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {workScales.length === 0 ? (
            <p className="text-gray-500 text-center py-8" data-testid="text-no-work-scales">
              Nenhuma escala de trabalho cadastrada
            </p>
          ) : (
            <>
              {/* Campo de Busca */}
              <div className="mb-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="text"
                    placeholder="Buscar escalas por nome, descrição, horários ou intervalos..."
                    value={workScaleSearchTerm}
                    onChange={(e) => setWorkScaleSearchTerm(e.target.value)}
                    className="pl-10"
                    data-testid="input-search-work-scales"
                  />
                </div>
                {workScaleSearchTerm && (() => {
                  const filteredWorkScales = workScales.filter(ws => 
                    ws.name.toLowerCase().includes(workScaleSearchTerm.toLowerCase()) ||
                    (ws.description && ws.description.toLowerCase().includes(workScaleSearchTerm.toLowerCase())) ||
                    (ws.startTime && ws.startTime.includes(workScaleSearchTerm)) ||
                    (ws.endTime && ws.endTime.includes(workScaleSearchTerm)) ||
                    (ws.breakIntervals && ws.breakIntervals.toLowerCase().includes(workScaleSearchTerm.toLowerCase()))
                  );
                  return (
                    <p className="text-xs text-muted-foreground mt-2">
                      Mostrando {filteredWorkScales.length} de {workScales.length} escalas
                    </p>
                  );
                })()}
              </div>

              <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Horários</TableHead>
                  <TableHead>Intervalos</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(() => {
                  const filtered = workScales.filter(ws => {
                    if (!workScaleSearchTerm) return true;
                    const searchLower = workScaleSearchTerm.toLowerCase();
                    return (
                      ws.name.toLowerCase().includes(searchLower) ||
                      (ws.description && ws.description.toLowerCase().includes(searchLower)) ||
                      (ws.startTime && ws.startTime.includes(searchLower)) ||
                      (ws.endTime && ws.endTime.includes(searchLower)) ||
                      (ws.breakIntervals && ws.breakIntervals.toLowerCase().includes(searchLower))
                    );
                  });
                  const start = (workScalesPage - 1) * ITEMS_PER_PAGE;
                  const end = start + ITEMS_PER_PAGE;
                  const paginated = filtered.slice(start, end);
                  return paginated.map((workScale) => (
                  <TableRow key={workScale.id} data-testid={`work-scale-row-${workScale.id}`}>
                    <TableCell className="font-medium" data-testid={`text-work-scale-name-${workScale.id}`}>
                      <div>
                        <div className="font-semibold">{workScale.name}</div>
                        {workScale.description && (
                          <div className="text-sm text-muted-foreground">{workScale.description}</div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell data-testid={`text-work-scale-hours-${workScale.id}`}>
                      {workScale.startTime && workScale.endTime ? (
                        <div className="text-sm">
                          {workScale.startTime} - {workScale.endTime}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell data-testid={`text-work-scale-breaks-${workScale.id}`}>
                      {workScale.breakIntervals ? (
                        <div className="text-sm">{workScale.breakIntervals}</div>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={workScale.isActive ? "default" : "secondary"}
                        data-testid={`badge-work-scale-status-${workScale.id}`}
                      >
                        {workScale.isActive ? "Ativa" : "Inativa"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-2 justify-end">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEditWorkScale(workScale)}
                          data-testid={`button-edit-work-scale-${workScale.id}`}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        {workScale.isActive && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeletingWorkScaleId(workScale.id)}
                            data-testid={`button-delete-work-scale-${workScale.id}`}
                          >
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                  ));
                })()}
              </TableBody>
            </Table>
            {(() => {
              const filtered = workScales.filter(ws => {
                if (!workScaleSearchTerm) return true;
                const searchLower = workScaleSearchTerm.toLowerCase();
                return (
                  ws.name.toLowerCase().includes(searchLower) ||
                  (ws.description && ws.description.toLowerCase().includes(searchLower)) ||
                  (ws.startTime && ws.startTime.includes(searchLower)) ||
                  (ws.endTime && ws.endTime.includes(searchLower)) ||
                  (ws.breakIntervals && ws.breakIntervals.toLowerCase().includes(searchLower))
                );
              });
              const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
              return totalPages > 1 ? (
                <div className="flex items-center justify-between gap-2 mt-4">
                  <p className="text-sm text-muted-foreground">
                    Página {workScalesPage} de {totalPages}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setWorkScalesPage(Math.max(1, workScalesPage - 1))}
                      disabled={workScalesPage === 1}
                    >
                      Anterior
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setWorkScalesPage(Math.min(totalPages, workScalesPage + 1))}
                      disabled={workScalesPage === totalPages}
                    >
                      Próxima
                    </Button>
                  </div>
                </div>
              ) : null;
            })()}
            </>
          )}
        </CardContent>
      </Card>
        </TabsContent>

        {/* Aba Motivos de Desligamento */}
        <TabsContent value="termination-reasons">
          <Card className="relative overflow-hidden border-l-4 border-l-red-500 rounded-xl shadow-sm">
            <div className="absolute top-0 right-0 w-32 h-32 -mr-10 -mt-10 rounded-full bg-gradient-to-br from-red-500/10 to-red-500/5" />
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 relative">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-500 to-red-600 flex items-center justify-center shadow-lg shadow-red-500/20">
                  <Ban className="h-5 w-5 text-white" />
                </div>
                <CardTitle className="text-base font-semibold">Motivos de Desligamento</CardTitle>
              </div>
              <Dialog open={isTerminationReasonModalOpen} onOpenChange={setIsTerminationReasonModalOpen}>
                <DialogTrigger asChild>
                  <Button data-testid="button-new-termination-reason" onClick={() => setEditingTerminationReason(null)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Novo Motivo
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>
                      {editingTerminationReason ? "Editar Motivo de Desligamento" : "Novo Motivo de Desligamento"}
                    </DialogTitle>
                  </DialogHeader>
                  <form 
                    onSubmit={(e) => {
                      e.preventDefault();
                      const formData = new FormData(e.currentTarget);
                      const name = formData.get('name') as string;
                      const description = formData.get('description') as string;
                      if (editingTerminationReason) {
                        updateTerminationReasonMutation.mutate({ 
                          id: editingTerminationReason.id, 
                          data: { name, description } 
                        });
                      } else {
                        createTerminationReasonMutation.mutate({ name, description });
                      }
                    }} 
                    className="space-y-4"
                  >
                    <div className="space-y-2">
                      <Label htmlFor="termination-reason-name">Nome do Motivo</Label>
                      <Input
                        id="termination-reason-name"
                        name="name"
                        defaultValue={editingTerminationReason?.name || ""}
                        placeholder="Ex: Pedido de demissão, Demissão sem justa causa"
                        required
                        data-testid="input-termination-reason-name"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="termination-reason-description">Descrição (opcional)</Label>
                      <Textarea
                        id="termination-reason-description"
                        name="description"
                        defaultValue={editingTerminationReason?.description || ""}
                        placeholder="Descreva detalhes sobre este motivo de desligamento..."
                        rows={3}
                        data-testid="input-termination-reason-description"
                      />
                    </div>
                    <div className="flex gap-2 justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setIsTerminationReasonModalOpen(false);
                          setEditingTerminationReason(null);
                        }}
                        data-testid="button-cancel-termination-reason"
                      >
                        Cancelar
                      </Button>
                      <Button
                        type="submit"
                        disabled={createTerminationReasonMutation.isPending || updateTerminationReasonMutation.isPending}
                        data-testid="button-save-termination-reason"
                      >
                        {createTerminationReasonMutation.isPending || updateTerminationReasonMutation.isPending
                          ? "Salvando..."
                          : editingTerminationReason
                          ? "Atualizar"
                          : "Criar"}
                      </Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {terminationReasons.length === 0 ? (
                <p className="text-gray-500 text-center py-8" data-testid="text-no-termination-reasons">
                  Nenhum motivo de desligamento cadastrado
                </p>
              ) : (
                <>
                  <div className="mb-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        type="text"
                        placeholder="Buscar motivos por nome ou descrição..."
                        value={terminationReasonSearchTerm}
                        onChange={(e) => setTerminationReasonSearchTerm(e.target.value)}
                        className="pl-10"
                        data-testid="input-search-termination-reasons"
                      />
                    </div>
                  </div>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Nome</TableHead>
                        <TableHead>Descrição</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {terminationReasons
                        .filter(reason => 
                          reason.name.toLowerCase().includes(terminationReasonSearchTerm.toLowerCase()) ||
                          (reason.description && reason.description.toLowerCase().includes(terminationReasonSearchTerm.toLowerCase()))
                        )
                        .map((reason) => (
                          <TableRow key={reason.id} className={!reason.isActive ? "opacity-50" : ""}>
                            <TableCell className="font-medium">{reason.name}</TableCell>
                            <TableCell>{reason.description || "-"}</TableCell>
                            <TableCell>
                              <Badge variant={reason.isActive ? "default" : "secondary"}>
                                {reason.isActive ? "Ativo" : "Inativo"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-2">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => {
                                    setEditingTerminationReason(reason);
                                    setIsTerminationReasonModalOpen(true);
                                  }}
                                  data-testid={`button-edit-termination-reason-${reason.id}`}
                                >
                                  <Edit className="h-4 w-4" />
                                </Button>
                                {reason.isActive && (
                                  <AlertDialog
                                    open={deletingTerminationReasonId === reason.id}
                                    onOpenChange={(open) => setDeletingTerminationReasonId(open ? reason.id : undefined)}
                                  >
                                    <AlertDialogTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        data-testid={`button-delete-termination-reason-${reason.id}`}
                                      >
                                        <Trash2 className="h-4 w-4 text-destructive" />
                                      </Button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent>
                                      <AlertDialogHeader>
                                        <AlertDialogTitle>Desativar motivo de desligamento?</AlertDialogTitle>
                                        <AlertDialogDescription>
                                          Este motivo será desativado e não estará mais disponível para seleção em novas vagas.
                                        </AlertDialogDescription>
                                      </AlertDialogHeader>
                                      <AlertDialogFooter>
                                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                        <AlertDialogAction
                                          onClick={() => deleteTerminationReasonMutation.mutate(reason.id)}
                                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                        >
                                          Desativar
                                        </AlertDialogAction>
                                      </AlertDialogFooter>
                                    </AlertDialogContent>
                                  </AlertDialog>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="cancellation-reasons">
          <Card className="relative overflow-hidden border-l-4 border-l-orange-500 rounded-xl shadow-sm">
            <div className="absolute top-0 right-0 w-32 h-32 -mr-10 -mt-10 rounded-full bg-gradient-to-br from-orange-500/10 to-orange-500/5" />
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 relative">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-lg shadow-orange-500/20">
                  <XCircle className="h-5 w-5 text-white" />
                </div>
                <CardTitle className="text-base font-semibold">Motivos de Cancelamento de Vagas</CardTitle>
              </div>
              <Dialog open={isCancellationReasonModalOpen} onOpenChange={setIsCancellationReasonModalOpen}>
                <DialogTrigger asChild>
                  <Button data-testid="button-new-cancellation-reason" onClick={() => setEditingCancellationReason(null)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Novo Motivo
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>
                      {editingCancellationReason ? "Editar Motivo de Cancelamento" : "Novo Motivo de Cancelamento"}
                    </DialogTitle>
                  </DialogHeader>
                  <form 
                    onSubmit={(e) => {
                      e.preventDefault();
                      const formData = new FormData(e.currentTarget);
                      const name = formData.get('name') as string;
                      if (editingCancellationReason) {
                        updateCancellationReasonMutation.mutate({ 
                          id: editingCancellationReason.id, 
                          data: { name } 
                        });
                      } else {
                        createCancellationReasonMutation.mutate({ name });
                      }
                    }} 
                    className="space-y-4"
                  >
                    <div className="space-y-2">
                      <Label htmlFor="cancellation-reason-name">Nome do Motivo</Label>
                      <Input
                        id="cancellation-reason-name"
                        name="name"
                        defaultValue={editingCancellationReason?.name || ""}
                        placeholder="Ex: Vaga preenchida internamente, Corte de orçamento, Cliente desistiu"
                        required
                        data-testid="input-cancellation-reason-name"
                      />
                    </div>
                    <div className="flex gap-2 justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setIsCancellationReasonModalOpen(false);
                          setEditingCancellationReason(null);
                        }}
                        data-testid="button-cancel-cancellation-reason"
                      >
                        Cancelar
                      </Button>
                      <Button
                        type="submit"
                        disabled={createCancellationReasonMutation.isPending || updateCancellationReasonMutation.isPending}
                        data-testid="button-save-cancellation-reason"
                      >
                        {createCancellationReasonMutation.isPending || updateCancellationReasonMutation.isPending
                          ? "Salvando..."
                          : editingCancellationReason
                          ? "Atualizar"
                          : "Criar"}
                      </Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {cancellationReasons.length === 0 ? (
                <p className="text-gray-500 text-center py-8" data-testid="text-no-cancellation-reasons">
                  Nenhum motivo de cancelamento cadastrado. Cadastre motivos para que apareçam ao cancelar uma vaga.
                </p>
              ) : (
                <>
                  <div className="mb-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        type="text"
                        placeholder="Buscar motivos..."
                        value={cancellationReasonSearchTerm}
                        onChange={(e) => setCancellationReasonSearchTerm(e.target.value)}
                        className="pl-10"
                        data-testid="input-search-cancellation-reasons"
                      />
                    </div>
                  </div>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Nome</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {cancellationReasons
                        .filter((reason: any) => 
                          reason.name.toLowerCase().includes(cancellationReasonSearchTerm.toLowerCase())
                        )
                        .map((reason: any) => (
                          <TableRow key={reason.id} className={!reason.isActive ? "opacity-50" : ""}>
                            <TableCell className="font-medium">{reason.name}</TableCell>
                            <TableCell>
                              <Badge variant={reason.isActive ? "default" : "secondary"}>
                                {reason.isActive ? "Ativo" : "Inativo"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-2">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => {
                                    setEditingCancellationReason(reason);
                                    setIsCancellationReasonModalOpen(true);
                                  }}
                                  data-testid={`button-edit-cancellation-reason-${reason.id}`}
                                >
                                  <Edit className="h-4 w-4" />
                                </Button>
                                {reason.isActive && (
                                  <AlertDialog
                                    open={deletingCancellationReasonId === reason.id}
                                    onOpenChange={(open) => setDeletingCancellationReasonId(open ? reason.id : undefined)}
                                  >
                                    <AlertDialogTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        data-testid={`button-delete-cancellation-reason-${reason.id}`}
                                      >
                                        <Trash2 className="h-4 w-4 text-destructive" />
                                      </Button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent>
                                      <AlertDialogHeader>
                                        <AlertDialogTitle>Desativar motivo de cancelamento?</AlertDialogTitle>
                                        <AlertDialogDescription>
                                          Este motivo será desativado e não estará mais disponível para seleção ao cancelar vagas.
                                        </AlertDialogDescription>
                                      </AlertDialogHeader>
                                      <AlertDialogFooter>
                                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                        <AlertDialogAction
                                          onClick={() => deactivateCancellationReasonMutation.mutate(reason.id)}
                                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                        >
                                          Desativar
                                        </AlertDialogAction>
                                      </AlertDialogFooter>
                                    </AlertDialogContent>
                                  </AlertDialog>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Aba Kanban */}
        <TabsContent value="kanban">
      <Card className="relative overflow-hidden border-l-4 border-l-indigo-500 rounded-xl shadow-sm">
        <div className="absolute top-0 right-0 w-32 h-32 -mr-10 -mt-10 rounded-full bg-gradient-to-br from-indigo-500/10 to-indigo-500/5" />
        <CardHeader className="flex flex-row items-center justify-between relative">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <LayoutGrid className="h-5 w-5 text-white" />
            </div>
            <CardTitle className="text-base font-semibold">Quadros Kanban</CardTitle>
          </div>
          <Dialog open={isKanbanBoardModalOpen} onOpenChange={setIsKanbanBoardModalOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-new-kanban" onClick={() => setEditingKanbanBoard(null)}>
                <Plus className="h-4 w-4 mr-2" />
                Novo Kanban
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  {editingKanbanBoard ? "Editar Kanban" : "Novo Processo Kanban"}
                </DialogTitle>
              </DialogHeader>
              <Form {...kanbanBoardForm}>
                <form onSubmit={kanbanBoardForm.handleSubmit(onSubmitKanbanBoard)} className="space-y-6">
                  <div className="space-y-4">
                    <FormField
                      control={kanbanBoardForm.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Nome do Kanban</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="Ex: Processo Seletivo Padrão" data-testid="input-kanban-name" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={kanbanBoardForm.control}
                      name="description"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Descrição (opcional)</FormLabel>
                          <FormControl>
                            <Textarea {...field} placeholder="Descreva o propósito deste Kanban..." rows={3} data-testid="input-kanban-description" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  {/* Stages Section */}
                  <div className="border-t pt-4">
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="font-semibold text-lg">Etapas do Kanban</h3>
                      <p className="text-sm text-muted-foreground">
                        {tempStages.length} etapa(s) {editingKanbanBoard ? '' : 'adicionada(s)'}
                      </p>
                    </div>

                    {editingKanbanBoard ? (
                      /* Show stages in read-only mode when editing */
                      (<div className="space-y-2">
                        {tempStages.length === 0 ? (
                          <p className="text-sm text-muted-foreground text-center py-4">
                            Nenhuma etapa cadastrada. Use "Gerenciar Etapas" para adicionar.
                          </p>
                        ) : (
                          tempStages.map((stage, index) => (
                            <div
                              key={index}
                              className="flex items-center gap-3 p-3 bg-card border rounded-lg"
                              data-testid={`existing-stage-${index}`}
                            >
                              <Badge variant="outline">{stage.order || index + 1}</Badge>
                              <div className="w-4 h-4 rounded" style={{ backgroundColor: stage.color?.startsWith('#') ? stage.color : ({'bg-blue-500':'#3B82F6','bg-purple-500':'#A855F7','bg-orange-500':'#F97316','bg-green-500':'#22C55E','bg-red-500':'#EF4444','bg-yellow-500':'#EAB308','bg-pink-500':'#EC4899','bg-emerald-600':'#059669'}[stage.color] || '#3B82F6') }}></div>
                              <span className="font-medium">{stage.name}</span>
                            </div>
                          ))
                        )}
                        <p className="text-xs text-muted-foreground mt-2">
                          Para editar as etapas, use o botão "Gerenciar Etapas" na tabela.
                        </p>
                      </div>)
                    ) : (
                      /* Add Stage Form - Only for new kanban */
                      (<>
                        <div className="bg-muted/30 p-4 rounded-lg mb-4">
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-sm font-medium mb-1 block">Nome da Etapa</label>
                            <Input
                              id="temp-stage-name"
                              placeholder="Ex: Triagem"
                              data-testid="input-temp-stage-name"
                            />
                          </div>
                          <div>
                            <label className="text-sm font-medium mb-1 block">Cor</label>
                            <Select
                              onValueChange={(value) => {
                                const colorSelect = document.getElementById('temp-stage-color') as HTMLSelectElement;
                                if (colorSelect) colorSelect.setAttribute('data-value', value);
                              }}
                            >
                              <SelectTrigger id="temp-stage-color" data-testid="select-temp-stage-color">
                                <SelectValue placeholder="Selecione" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="bg-blue-500">Azul</SelectItem>
                                <SelectItem value="bg-purple-500">Roxo</SelectItem>
                                <SelectItem value="bg-orange-500">Laranja</SelectItem>
                                <SelectItem value="bg-green-500">Verde</SelectItem>
                                <SelectItem value="bg-red-500">Vermelho</SelectItem>
                                <SelectItem value="bg-yellow-500">Amarelo</SelectItem>
                                <SelectItem value="bg-pink-500">Rosa</SelectItem>
                                <SelectItem value="bg-emerald-600">Esmeralda</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          className="mt-3"
                          onClick={() => {
                            const nameInput = document.getElementById('temp-stage-name') as HTMLInputElement;
                            const colorSelect = document.getElementById('temp-stage-color') as HTMLElement;
                            const color = colorSelect?.getAttribute('data-value') || '';
                            
                            if (nameInput?.value && color) {
                              addTempStage(nameInput.value, color);
                              nameInput.value = '';
                              colorSelect.setAttribute('data-value', '');
                            } else {
                              toast({
                                title: "Campos obrigatórios",
                                description: "Preencha nome e cor da etapa",
                                variant: "destructive",
                              });
                            }
                          }}
                          data-testid="button-add-temp-stage"
                        >
                          <Plus className="h-4 w-4 mr-2" />
                          Adicionar Etapa
                        </Button>
                      </div>
                        {/* Temp Stages List */}
                        {tempStages.length > 0 && (
                          <div className="space-y-2">
                            {tempStages.map((stage, index) => (
                              <div
                                key={index}
                                className="flex items-center justify-between p-3 bg-card border rounded-lg"
                                data-testid={`temp-stage-${index}`}
                              >
                                <div className="flex items-center gap-3">
                                  <Badge variant="outline">{index + 1}</Badge>
                                  <div className="w-4 h-4 rounded" style={{ backgroundColor: stage.color?.startsWith('#') ? stage.color : ({'bg-blue-500':'#3B82F6','bg-purple-500':'#A855F7','bg-orange-500':'#F97316','bg-green-500':'#22C55E','bg-red-500':'#EF4444','bg-yellow-500':'#EAB308','bg-pink-500':'#EC4899','bg-emerald-600':'#059669'}[stage.color] || '#3B82F6') }}></div>
                                  <span className="font-medium">{stage.name}</span>
                                </div>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => removeTempStage(index)}
                                  data-testid={`button-remove-temp-stage-${index}`}
                                >
                                  <Trash2 className="h-4 w-4 text-red-500" />
                                </Button>
                              </div>
                            ))}
                          </div>
                        )}
                      </>)
                    )}
                  </div>

                  <div className="flex gap-2 justify-end border-t pt-4">
                    <Button type="button" variant="outline" onClick={() => {
                      setIsKanbanBoardModalOpen(false);
                      setTempStages([]);
                    }}>
                      Cancelar
                    </Button>
                    <Button type="submit" disabled={createKanbanBoardMutation.isPending || updateKanbanBoardMutation.isPending} data-testid="button-save-kanban">
                      {createKanbanBoardMutation.isPending || updateKanbanBoardMutation.isPending ? "Salvando..." : editingKanbanBoard ? "Atualizar" : "Criar Kanban"}
                    </Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent>
          {kanbanBoards.length === 0 ? (
            <p className="text-gray-500 text-center py-8" data-testid="text-no-kanbans">Nenhum Kanban cadastrado</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {kanbanBoards.map((board) => (
                  <TableRow key={board.id} data-testid={`kanban-row-${board.id}`}>
                    <TableCell className="font-medium">{board.name}</TableCell>
                    <TableCell>{board.description || "-"}</TableCell>
                    <TableCell>
                      <Badge variant={board.isDefault ? "default" : "secondary"}>
                        {board.isDefault ? "Padrão" : "Personalizado"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-2 justify-end">
                        {!board.isDefault && (
                          <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={() => setDefaultKanbanMutation.mutate(board.id)} 
                            data-testid={`button-set-default-${board.id}`}
                          >
                            Definir como Padrão
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" onClick={() => handleManageStages(board.id)} data-testid={`button-manage-stages-${board.id}`}>
                          <Edit className="h-4 w-4" />
                          Gerenciar Etapas
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => handleEditKanbanBoard(board)} data-testid={`button-edit-kanban-${board.id}`}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        {!board.isDefault && (
                          <Button variant="ghost" size="sm" onClick={() => setDeletingKanbanBoardId(board.id)} data-testid={`button-delete-kanban-${board.id}`}>
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Unified Kanban Fields Configuration */}
      <Card className="relative overflow-hidden border-l-4 border-l-violet-500 rounded-xl shadow-sm mt-6">
        <div className="absolute top-0 right-0 w-40 h-40 -mr-12 -mt-12 rounded-full bg-gradient-to-br from-violet-500/10 to-teal-500/5 pointer-events-none" />
        <CardHeader className="relative pb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-teal-500 flex items-center justify-center shadow-lg shadow-violet-500/20 shrink-0">
              <Eye className="h-5 w-5 text-white" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">Campos do Kanban</CardTitle>
              <p className="text-sm text-muted-foreground mt-0.5">
                Escolha quais campos aparecem no card e quais aparecem ao abrir o candidato. Cada organização configura os seus.
              </p>
            </div>
          </div>
          {/* Column legend */}
          <div className="flex items-center justify-end gap-4 mt-3 pr-1">
            <div className="flex items-center gap-1.5">
              <div className="w-6 h-6 rounded-md bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center">
                <LayoutTemplate className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
              </div>
              <span className="text-xs font-medium text-muted-foreground">Card</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-6 h-6 rounded-md bg-teal-100 dark:bg-teal-900/30 flex items-center justify-center">
                <Maximize2 className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              </div>
              <span className="text-xs font-medium text-muted-foreground">Modal</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-6 h-6 rounded-md bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <span className="text-red-600 dark:text-red-400 text-xs font-bold">*</span>
              </div>
              <span className="text-xs font-medium text-muted-foreground">Obrigatório</span>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {(() => {
            const allFields = [
              { key: "candidate_name", label: "Nome do Candidato", group: "Candidato", alwaysOn: true, fieldType: "texto", editable: true },
              { key: "candidate_email", label: "E-mail", group: "Candidato", fieldType: "texto", editable: true },
              { key: "candidate_phone", label: "Telefone", group: "Candidato", fieldType: "texto", editable: true },
              { key: "candidate_document", label: "CPF / RG", group: "Candidato", fieldType: "texto", editable: true },
              { key: "candidate_birth_date", label: "Data de Nascimento", group: "Candidato", fieldType: "data", editable: true },
              { key: "candidate_city", label: "Cidade", group: "Candidato", fieldType: "texto", editable: false },
              { key: "candidate_desired_salary", label: "Pretensão Salarial", group: "Candidato", fieldType: "número", editable: false },
              { key: "job_status", label: "Status da Vaga", group: "Vaga", fieldType: "status", editable: false },
              { key: "job_company", label: "Empresa", group: "Vaga", fieldType: "texto", editable: false },
              { key: "job_client", label: "Cliente", group: "Vaga", fieldType: "texto", editable: false },
              { key: "job_division", label: "Divisão", group: "Vaga", fieldType: "texto", editable: false },
              { key: "job_cost_center", label: "Centro de Custo", group: "Vaga", fieldType: "texto", editable: false },
              { key: "job_profession", label: "Função / Cargo", group: "Vaga", fieldType: "texto", editable: false },
              { key: "job_location", label: "Cidade de Atuação", group: "Vaga", fieldType: "texto", editable: false },
              { key: "job_purchase_order", label: "PO (ID)", group: "Vaga", fieldType: "texto", editable: false },
              { key: "job_sector", label: "Setor", group: "Vaga", fieldType: "texto", editable: false },
              { key: "job_work_schedule", label: "Horário / Escala", group: "Vaga", fieldType: "texto", editable: false },
              { key: "job_salary", label: "Salário", group: "Vaga", fieldType: "número", editable: false },
              { key: "job_benefits", label: "Benefícios", group: "Vaga", fieldType: "texto", editable: false },
              { key: "application_notes", label: "Indicador de Notas", group: "Candidatura", fieldType: "número", editable: false },
              { key: "application_time", label: "Tempo desde Candidatura", group: "Candidatura", fieldType: "data", editable: false },
              { key: "application_admission_date", label: "Data de Admissão", group: "Candidatura", fieldType: "data", editable: true },
              { key: "application_status", label: "Status da Candidatura", group: "Candidatura", fieldType: "status", editable: false },
            ];

            const fieldTypeConfig: Record<string, { label: string; color: string; icon: string }> = {
              texto:  { label: "Texto",   color: "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400",  icon: "T" },
              data:   { label: "Data",    color: "bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-400",   icon: "📅" },
              número: { label: "Número",  color: "bg-orange-100 text-orange-600 dark:bg-orange-900/40 dark:text-orange-400", icon: "#" },
              status: { label: "Status",  color: "bg-violet-100 text-violet-600 dark:bg-violet-900/40 dark:text-violet-400", icon: "●" },
            };

            const defaultCardFields = ["candidate_name", "candidate_email", "job_status", "job_division", "job_cost_center", "application_notes", "application_time"];
            const defaultModalFields = allFields.map(f => f.key);

            const activeCardFields = kanbanCardFields.length > 0 ? kanbanCardFields : defaultCardFields;
            const activeModalFields = kanbanModalFields.length > 0 ? kanbanModalFields : defaultModalFields;

            const toggleCardField = (key: string) => {
              const field = allFields.find(f => f.key === key);
              if (field?.alwaysOn) return;
              setKanbanCardFields(prev => {
                const current = prev.length > 0 ? prev : activeCardFields;
                return current.includes(key) ? current.filter(k => k !== key) : [...current, key];
              });
            };

            const toggleModalField = (key: string) => {
              setKanbanModalFields(prev => {
                const current = prev.length > 0 ? prev : activeModalFields;
                return current.includes(key) ? current.filter(k => k !== key) : [...current, key];
              });
            };

            const activeRequiredFields = kanbanRequiredFields;
            const isFieldRequired = (key: string) => activeRequiredFields.includes(key);

            const toggleRequiredField = (key: string) => {
              const field = allFields.find(f => f.key === key);
              if (field?.alwaysOn) return;
              setKanbanRequiredFields(prev => {
                return prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key];
              });
            };

            const saveAllFields = async () => {
              setIsSavingCardFields(true);
              try {
                const cardToSave = kanbanCardFields.length > 0 ? kanbanCardFields : activeCardFields;
                const modalToSave = kanbanModalFields.length > 0 ? kanbanModalFields : activeModalFields;
                await apiRequest("PUT", "/api/organization/settings", {
                  kanbanCardFields: cardToSave,
                  kanbanModalFields: modalToSave,
                  kanbanRequiredFields: kanbanRequiredFields,
                });
                queryClient.invalidateQueries({ queryKey: ["/api/organization/settings"] });
                toast({ title: "Sucesso", description: "Configuração do Kanban salva!" });
              } catch {
                toast({ title: "Erro", description: "Falha ao salvar configuração", variant: "destructive" });
              } finally {
                setIsSavingCardFields(false);
              }
            };

            const groups = [...new Set(allFields.map(f => f.group))];
            const groupColors: Record<string, string> = {
              Candidato: "from-blue-500 to-blue-600",
              Vaga: "from-amber-500 to-amber-600",
              Candidatura: "from-emerald-500 to-emerald-600",
            };
            const groupBg: Record<string, string> = {
              Candidato: "bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800",
              Vaga: "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800",
              Candidatura: "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800",
            };
            const groupTextColor: Record<string, string> = {
              Candidato: "text-blue-700 dark:text-blue-300",
              Vaga: "text-amber-700 dark:text-amber-300",
              Candidatura: "text-emerald-700 dark:text-emerald-300",
            };

            return (
              <div className="space-y-5">
                {/* Explanation banner */}
                <div className="flex gap-3 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800">
                  <div className="shrink-0 w-5 h-5 rounded-full bg-amber-400 flex items-center justify-center mt-0.5">
                    <span className="text-white text-[10px] font-bold">i</span>
                  </div>
                  <div className="text-xs text-amber-800 dark:text-amber-300 space-y-1">
                    <p className="font-semibold">Como funciona esta configuração?</p>
                    <p><span className="font-medium">Campos do sistema</span> (abaixo): são dados que já existem no sistema — nome, data, status, etc. O tipo é fixo e não pode ser alterado. Você decide <span className="font-medium">onde cada um aparece</span> (card, modal ou ambos) e se é <span className="font-medium text-red-600">obrigatório</span> — campos obrigatórios precisam ser preenchidos antes de salvar no Kanban.</p>
                    <p><span className="font-medium">Campos Personalizados</span> (ao final): são campos novos que você cria do zero. Aí sim você define o nome e o tipo (Texto, Data, Sim/Não, Número).</p>
                  </div>
                </div>
                {groups.map(group => (
                  <div key={group}>
                    <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold mb-3 ${groupBg[group]} ${groupTextColor[group]} border`}>
                      <div className={`w-1.5 h-1.5 rounded-full bg-gradient-to-br ${groupColors[group]}`} />
                      {group}
                    </div>
                    <div className="rounded-xl border overflow-hidden bg-card">
                      {allFields.filter(f => f.group === group).map((field, idx, arr) => {
                        const isCardActive = field.alwaysOn || activeCardFields.includes(field.key);
                        const isModalActive = field.alwaysOn || activeModalFields.includes(field.key);
                        return (
                          <div
                            key={field.key}
                            className={`flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted/30 ${idx < arr.length - 1 ? 'border-b border-dashed border-muted' : ''}`}
                          >
                            <div className="flex-1 flex items-center gap-2 min-w-0">
                              <span className="text-sm text-foreground truncate">{field.label}</span>
                              {field.fieldType && (() => {
                                const tc = fieldTypeConfig[field.fieldType];
                                return tc ? (
                                  <span className={`shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium ${tc.color}`}>
                                    <span className="font-bold">{tc.icon}</span>
                                    {tc.label}
                                  </span>
                                ) : null;
                              })()}
                            </div>
                            {field.alwaysOn && (
                              <span className="text-[10px] text-muted-foreground px-2 py-0.5 rounded-full bg-muted shrink-0">fixo</span>
                            )}
                            {/* Card toggle */}
                            <button
                              type="button"
                              disabled={!!field.alwaysOn}
                              onClick={() => toggleCardField(field.key)}
                              data-testid={`toggle-card-${field.key}`}
                              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all border ${
                                isCardActive
                                  ? 'bg-violet-100 border-violet-300 text-violet-700 dark:bg-violet-900/40 dark:border-violet-600 dark:text-violet-300'
                                  : 'bg-muted/50 border-transparent text-muted-foreground hover:border-violet-200 hover:text-violet-600'
                              } ${field.alwaysOn ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                            >
                              <LayoutTemplate className="h-3 w-3" />
                              Card
                            </button>
                            {/* Modal toggle */}
                            <button
                              type="button"
                              disabled={!!field.alwaysOn}
                              onClick={() => toggleModalField(field.key)}
                              data-testid={`toggle-modal-${field.key}`}
                              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all border ${
                                isModalActive
                                  ? 'bg-teal-100 border-teal-300 text-teal-700 dark:bg-teal-900/40 dark:border-teal-600 dark:text-teal-300'
                                  : 'bg-muted/50 border-transparent text-muted-foreground hover:border-teal-200 hover:text-teal-600'
                              } ${field.alwaysOn ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                            >
                              <Maximize2 className="h-3 w-3" />
                              Modal
                            </button>
                            {/* Required toggle */}
                            <button
                              type="button"
                              disabled={!!field.alwaysOn}
                              onClick={() => toggleRequiredField(field.key)}
                              data-testid={`toggle-required-${field.key}`}
                              title={!field.editable ? 'Campo preenchido na criação da vaga' : ''}
                              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all border ${
                                isFieldRequired(field.key)
                                  ? 'bg-red-100 border-red-300 text-red-700 dark:bg-red-900/40 dark:border-red-600 dark:text-red-300'
                                  : 'bg-muted/50 border-transparent text-muted-foreground hover:border-red-200 hover:text-red-600'
                              } ${field.alwaysOn ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer'}`}
                            >
                              <span className="text-xs font-bold">*</span>
                              Obrigatório
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {/* Custom Fields Section — integrated */}
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold mb-3 bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-300">
                    <div className="w-1.5 h-1.5 rounded-full bg-gradient-to-br from-teal-500 to-teal-600" />
                    Campos Personalizados — criados por você
                  </div>
                  <div className="rounded-xl border bg-card p-4">
                    <p className="text-xs text-muted-foreground mb-4">
                      Aqui você cria campos <span className="font-semibold text-foreground">novos</span>, do zero. Defina o nome, escolha o tipo (Texto, Data, Sim/Não ou Número) e decida se o campo aparece no card, no modal ou em ambos. Esses campos não são do sistema — você controla tudo.
                    </p>
                    <CustomFieldsManager />
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <Button
                    onClick={saveAllFields}
                    disabled={isSavingCardFields}
                    className="bg-gradient-to-r from-violet-600 to-teal-600 hover:from-violet-700 hover:to-teal-700 text-white shadow-md"
                    data-testid="button-save-card-fields"
                  >
                    {isSavingCardFields ? (
                      <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Salvando...</>
                    ) : (
                      <><Save className="h-4 w-4 mr-2" />Salvar Configuração</>
                    )}
                  </Button>
                </div>
              </div>
            );
          })()}
        </CardContent>
      </Card>

      {/* Manage Stages Dialog */}
      <Dialog open={!!managingStagesKanbanId} onOpenChange={() => setManagingStagesKanbanId(undefined)}>
        <DialogContent className="max-w-lg max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Layers className="h-5 w-5" />
              Gerenciar Etapas do Kanban
            </DialogTitle>
            <p className="text-sm text-muted-foreground">Arraste as etapas para reorganizar a ordem</p>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto space-y-1 pr-1">
            {kanbanStages.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Layers className="h-10 w-10 mx-auto mb-2 opacity-30" />
                <p className="text-sm">Nenhuma etapa cadastrada</p>
              </div>
            ) : (
              kanbanStages.map((stage, index) => {
                const colorMap: Record<string, string> = {
                  'bg-blue-500': '#3B82F6', 'bg-purple-500': '#A855F7', 'bg-orange-500': '#F97316',
                  'bg-green-500': '#22C55E', 'bg-red-500': '#EF4444', 'bg-yellow-500': '#EAB308',
                  'bg-pink-500': '#EC4899', 'bg-emerald-600': '#059669',
                };
                const hexColor = colorMap[stage.color] || stage.color || '#3B82F6';
                const isDragging = dragStageId === stage.id;
                const isOver = dragOverIndex === index && dragStageId !== stage.id;
                return (
                  <div
                    key={stage.id}
                    draggable
                    onDragStart={(e) => {
                      setDragStageId(stage.id);
                      e.dataTransfer.effectAllowed = 'move';
                      if (e.currentTarget instanceof HTMLElement) {
                        e.currentTarget.style.opacity = '0.5';
                      }
                    }}
                    onDragEnd={(e) => {
                      setDragStageId(null);
                      setDragOverIndex(null);
                      if (e.currentTarget instanceof HTMLElement) {
                        e.currentTarget.style.opacity = '1';
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      setDragOverIndex(index);
                    }}
                    onDragLeave={() => {
                      setDragOverIndex(null);
                    }}
                    onDrop={async (e) => {
                      e.preventDefault();
                      if (!dragStageId || dragStageId === stage.id) return;
                      const fromIdx = kanbanStages.findIndex(s => s.id === dragStageId);
                      if (fromIdx === -1) return;
                      const reordered = [...kanbanStages];
                      const [moved] = reordered.splice(fromIdx, 1);
                      reordered.splice(index, 0, moved);
                      const updates = reordered.map((s, i) => ({ id: s.id, order: i + 1 }));
                      setDragStageId(null);
                      setDragOverIndex(null);
                      await apiRequest('POST', '/api/kanban-stages/reorder', { stageUpdates: updates });
                      queryClient.invalidateQueries({ queryKey: ['/api/kanban-boards', managingStagesKanbanId, 'stages'] });
                    }}
                    className={cn(
                      "flex items-center gap-2 p-2.5 rounded-lg border bg-card transition-all cursor-grab active:cursor-grabbing select-none",
                      isDragging && "opacity-50 border-dashed",
                      isOver && "border-primary border-2 shadow-md"
                    )}
                    data-testid={`stage-row-${stage.id}`}
                  >
                    <GripVertical className="h-4 w-4 text-muted-foreground/50 shrink-0 hover:text-muted-foreground" />
                    <div
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: hexColor }}
                    />
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="text-sm font-medium truncate">{stage.name}</span>
                      {stage.isSelectedStage && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 shrink-0">
                          Selecionado
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleEditStage(stage)} data-testid={`edit-stage-${stage.id}`}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                        onClick={() => {
                          if (window.confirm(`Deseja excluir a etapa "${stage.name}"?`)) {
                            deleteKanbanStageMutation.mutate(stage.id);
                          }
                        }}
                        data-testid={`delete-stage-${stage.id}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <div className="pt-3 border-t flex justify-between items-center">
            <Button size="sm" onClick={() => setIsStageModalOpen(true)} data-testid="button-add-stage">
              <Plus className="h-4 w-4 mr-1" />
              Nova Etapa
            </Button>
            <Button variant="outline" size="sm" onClick={() => setManagingStagesKanbanId(undefined)}>
              Fechar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Stage Modal */}
      <Dialog open={isStageModalOpen} onOpenChange={setIsStageModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingStage ? "Editar Etapa" : "Nova Etapa"}</DialogTitle>
          </DialogHeader>
          <Form {...kanbanStageForm}>
            <form onSubmit={kanbanStageForm.handleSubmit(onSubmitKanbanStage)} className="space-y-4">
              <FormField
                control={kanbanStageForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome da Etapa</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Ex: Entrevista Inicial" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={kanbanStageForm.control}
                name="color"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Cor</FormLabel>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { value: '#3B82F6', label: 'Azul' },
                        { value: '#A855F7', label: 'Roxo' },
                        { value: '#F97316', label: 'Laranja' },
                        { value: '#22C55E', label: 'Verde' },
                        { value: '#EF4444', label: 'Vermelho' },
                        { value: '#EAB308', label: 'Amarelo' },
                        { value: '#EC4899', label: 'Rosa' },
                        { value: '#059669', label: 'Esmeralda' },
                        { value: '#10B981', label: 'Menta' },
                        { value: '#F59E0B', label: 'Âmbar' },
                        { value: '#6366F1', label: 'Índigo' },
                        { value: '#14B8A6', label: 'Teal' },
                      ].map((color) => (
                        <button
                          key={color.value}
                          type="button"
                          onClick={() => field.onChange(color.value)}
                          className={`w-8 h-8 rounded-full border-2 transition-all ${field.value === color.value ? 'scale-110 ring-2 ring-offset-2 ring-primary' : 'border-transparent hover:scale-105'}`}
                          style={{ backgroundColor: color.value }}
                          title={color.label}
                          data-testid={`color-option-${color.value}`}
                        />
                      ))}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={kanbanStageForm.control}
                name="isSelectedStage"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                    <div className="space-y-0.5">
                      <FormLabel>Etapa de Candidato Selecionado</FormLabel>
                      <p className="text-xs text-muted-foreground">
                        Marque se esta etapa indica que o candidato foi selecionado para a vaga
                      </p>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              <div className="flex gap-2 justify-end">
                <Button type="button" variant="outline" onClick={() => { setIsStageModalOpen(false); setEditingStage(null); }}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={createKanbanStageMutation.isPending || updateKanbanStageMutation.isPending}>
                  {createKanbanStageMutation.isPending || updateKanbanStageMutation.isPending ? "Salvando..." : editingStage ? "Atualizar" : "Criar"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Delete Kanban Dialog */}
      <AlertDialog open={!!deletingKanbanBoardId} onOpenChange={() => setDeletingKanbanBoardId(undefined)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir Kanban</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir este Kanban? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => deletingKanbanBoardId && deleteKanbanBoardMutation.mutate(deletingKanbanBoardId)}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>


      {/* Delete Work Scale Dialog */}
      <AlertDialog open={!!deletingWorkScaleId} onOpenChange={() => setDeletingWorkScaleId(undefined)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desativar Escala de Trabalho</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja desativar esta escala de trabalho? Ela será marcada como inativa
              e não aparecerá mais nas opções de seleção.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingWorkScaleId && handleDeleteWorkScale(deletingWorkScaleId)}
              data-testid="button-confirm-delete"
            >
              Desativar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>


        </TabsContent>

        {/* Aba Centros de Custo */}
        <TabsContent value="cost-centers">
          <Card className="relative overflow-hidden border-l-4 border-l-teal-500 rounded-xl shadow-sm">
            <div className="absolute top-0 right-0 w-32 h-32 -mr-10 -mt-10 rounded-full bg-gradient-to-br from-teal-500/10 to-teal-500/5" />
            <CardHeader className="flex flex-row items-center justify-between gap-4 relative">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-500 to-teal-600 flex items-center justify-center shadow-lg shadow-teal-500/20">
                  <Building2 className="h-5 w-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">Centros de Custo</CardTitle>
                  <CardDescription>
                    {costCenters.length} centros de custo cadastrados ({costCenters.filter(cc => cc.importedFromSenior).length} importados da Senior HCM)
                  </CardDescription>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => handleOpenCostCenterModal()}
                  data-testid="button-new-cost-center"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Novo Centro de Custo
                </Button>
                {isSeniorIntegrationActive && (
                  <Button
                    variant="outline"
                    onClick={handleSyncCostCenters}
                    disabled={syncCostCentersMutation.isPending}
                    data-testid="button-sync-cost-centers"
                  >
                    {syncCostCentersMutation.isPending ? (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        Sincronizando...
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4 mr-2" />
                        Sincronizar com Senior HCM
                      </>
                    )}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="mb-4">
                <Input
                  placeholder="Buscar centros de custo..."
                  value={costCentersSearch}
                  onChange={(e) => setCostCentersSearch(e.target.value)}
                  data-testid="input-search-cost-centers"
                />
              </div>

              {isLoadingCostCenters ? (
                <div className="space-y-4">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : (() => {
                const filteredCostCenters = costCenters.filter((cc) =>
                  cc.name?.toLowerCase().includes(costCentersSearch.toLowerCase()) ||
                  cc.code?.toLowerCase().includes(costCentersSearch.toLowerCase())
                );

                return filteredCostCenters.length > 0 ? (
                  <>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[300px]">Centro de Custo</TableHead>
                        <TableHead className="w-[150px]">Código</TableHead>
                        <TableHead className="w-[150px]">Divisão</TableHead>
                        <TableHead className="w-[120px]">Origem</TableHead>
                        <TableHead className="w-[80px] text-right">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(() => {
                        const start = (costCentersPage - 1) * ITEMS_PER_PAGE;
                        const end = start + ITEMS_PER_PAGE;
                        return filteredCostCenters.slice(start, end).map((cc) => (
                        <TableRow key={cc.id} data-testid={`row-cost-center-${cc.id}`}>
                          <TableCell>
                            <div className="font-medium" data-testid={`text-cost-center-name-${cc.id}`}>
                              {cc.name}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="font-mono">
                              {cc.code}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {cc.divisionId ? (
                              <Badge variant="secondary">
                                {divisions.find((d: any) => d.id === cc.divisionId)?.name || cc.divisionId.substring(0, 8) + "..."}
                              </Badge>
                            ) : (
                              <span className="text-sm text-muted-foreground italic">-</span>
                            )}
                          </TableCell>
                          <TableCell>
                            {cc.importedFromSenior ? (
                              <Badge variant="default" className="bg-purple-600">
                                Senior HCM
                              </Badge>
                            ) : (
                              <Badge variant="secondary">
                                Manual
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleOpenCostCenterModal(cc)}
                                data-testid={`button-edit-cost-center-${cc.id}`}
                              >
                                <Pencil className="h-4 w-4 text-blue-500" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  if (window.confirm("Tem certeza que deseja excluir este centro de custo? Esta ação não pode ser desfeita.")) {
                                    deleteCostCenterMutation.mutate(cc.id);
                                  }
                                }}
                                disabled={deleteCostCenterMutation.isPending}
                              >
                                <Trash2 className="h-4 w-4 text-red-500" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                        ));
                      })()}
                    </TableBody>
                  </Table>
                  {Math.ceil(filteredCostCenters.length / ITEMS_PER_PAGE) > 1 && (
                    <div className="flex items-center justify-between gap-2 mt-4">
                      <p className="text-sm text-muted-foreground">
                        Página {costCentersPage} de {Math.ceil(filteredCostCenters.length / ITEMS_PER_PAGE)}
                      </p>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setCostCentersPage(Math.max(1, costCentersPage - 1))}
                          disabled={costCentersPage === 1}
                        >
                          Anterior
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setCostCentersPage(Math.min(Math.ceil(filteredCostCenters.length / ITEMS_PER_PAGE), costCentersPage + 1))}
                          disabled={costCentersPage === Math.ceil(filteredCostCenters.length / ITEMS_PER_PAGE)}
                        >
                          Próxima
                        </Button>
                      </div>
                    </div>
                  )}
                  </>
                ) : (
                  <div className="p-12 text-center">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-muted mb-4">
                      <Briefcase className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <h3 className="text-lg font-semibold mb-2">Nenhum centro de custo encontrado</h3>
                    <p className="text-muted-foreground mb-4">
                      {costCentersSearch
                        ? "Nenhum centro de custo corresponde à sua busca"
                        : divisions.length === 0
                        ? "Crie pelo menos uma divisão primeiro para poder adicionar centros de custo"
                        : "Crie um novo centro de custo ou sincronize com a Senior HCM"}
                    </p>
                    {!costCentersSearch && (
                      <div className="flex gap-2 justify-center">
                        <Button
                          variant="default"
                          onClick={() => handleOpenCostCenterModal()}
                        >
                          <Plus className="h-4 w-4 mr-2" />
                          Novo Centro de Custo
                        </Button>
                        {isSeniorIntegrationActive && (
                          <Button
                            variant="outline"
                            onClick={handleSyncCostCenters}
                            disabled={syncCostCentersMutation.isPending}
                          >
                            <Download className="h-4 w-4 mr-2" />
                            Sincronizar com Senior HCM
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Aba Divisões */}
        <TabsContent value="divisions">
          <Card className="relative overflow-hidden border-l-4 border-l-purple-500 rounded-xl shadow-sm">
            <div className="absolute top-0 right-0 w-32 h-32 -mr-10 -mt-10 rounded-full bg-gradient-to-br from-purple-500/10 to-purple-500/5" />
            <CardHeader className="flex flex-row items-center justify-between gap-4 relative">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-purple-600 flex items-center justify-center shadow-lg shadow-purple-500/20">
                  <Users className="h-5 w-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">Divisões</CardTitle>
                  <CardDescription>
                    {divisions.length} divisões cadastradas
                  </CardDescription>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => handleOpenDivisionModal()}
                  data-testid="button-new-division"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Nova Divisão
                </Button>
                {isSeniorIntegrationActive && (
                  <Button
                    variant="outline"
                    onClick={handleSyncDivisions}
                    disabled={syncDivisionsMutation.isPending}
                    data-testid="button-sync-divisions"
                  >
                    {syncDivisionsMutation.isPending ? (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        Sincronizando...
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4 mr-2" />
                        Sincronizar com Senior HCM
                      </>
                    )}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="mb-4">
                <Input
                  placeholder="Buscar divisões..."
                  value={divisionsSearch}
                  onChange={(e) => setDivisionsSearch(e.target.value)}
                  data-testid="input-search-divisions"
                />
              </div>

              {isLoadingDivisions ? (
                <div className="space-y-4">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : (() => {
                const filteredDivisions = divisions.filter((div) =>
                  div.name?.toLowerCase().includes(divisionsSearch.toLowerCase()) ||
                  div.code?.toString().includes(divisionsSearch)
                );

                return filteredDivisions.length > 0 ? (
                  <>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[250px]">Divisão</TableHead>
                        <TableHead className="w-[80px]">Código</TableHead>
                        <TableHead className="w-[180px]">Gestor</TableHead>
                        <TableHead className="w-[100px]">SLA (dias)</TableHead>
                        <TableHead className="w-[80px]">Status</TableHead>
                        <TableHead className="w-[100px] text-right">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(() => {
                        const start = (divisionsPage - 1) * ITEMS_PER_PAGE;
                        const end = start + ITEMS_PER_PAGE;
                        return filteredDivisions.slice(start, end).map((div) => {
                          const manager = users.find((u: any) => u.id === div.managerId);
                          return (
                            <TableRow key={div.id} data-testid={`row-division-${div.id}`}>
                              <TableCell>
                                <div className="font-medium" data-testid={`text-division-name-${div.id}`}>
                                  {div.name}
                                </div>
                              </TableCell>
                              <TableCell>
                                <Badge variant="outline" className="font-mono">
                                  {div.code}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                {manager ? (
                                  <span className="text-sm">
                                    {manager.firstName} {manager.lastName}
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground text-sm">Não definido</span>
                                )}
                              </TableCell>
                              <TableCell>
                                {div.slaLimit ? (
                                  <Badge variant="outline" className="font-mono bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-700">
                                    {div.slaLimit} dias
                                  </Badge>
                                ) : (
                                  <span className="text-muted-foreground text-xs">Padrão</span>
                                )}
                              </TableCell>
                              <TableCell>
                                {div.isActive ? (
                                  <Badge variant="default" className="bg-green-600">
                                    Ativa
                                  </Badge>
                                ) : (
                                  <Badge variant="secondary">
                                    Inativa
                                  </Badge>
                                )}
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="flex gap-1 justify-end">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleOpenDivisionModal(div)}
                                    data-testid={`button-edit-division-${div.id}`}
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      if (window.confirm("Tem certeza que deseja excluir esta divisão? Esta ação não pode ser desfeita.")) {
                                        deleteDivisionMutation.mutate(div.id);
                                      }
                                    }}
                                    disabled={deleteDivisionMutation.isPending}
                                    data-testid={`button-delete-division-${div.id}`}
                                  >
                                    <Trash2 className="h-4 w-4 text-red-500" />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        });
                      })()}
                    </TableBody>
                  </Table>
                  {Math.ceil(filteredDivisions.length / ITEMS_PER_PAGE) > 1 && (
                    <div className="flex items-center justify-between gap-2 mt-4">
                      <p className="text-sm text-muted-foreground">
                        Página {divisionsPage} de {Math.ceil(filteredDivisions.length / ITEMS_PER_PAGE)}
                      </p>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDivisionsPage(Math.max(1, divisionsPage - 1))}
                          disabled={divisionsPage === 1}
                        >
                          Anterior
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDivisionsPage(Math.min(Math.ceil(filteredDivisions.length / ITEMS_PER_PAGE), divisionsPage + 1))}
                          disabled={divisionsPage === Math.ceil(filteredDivisions.length / ITEMS_PER_PAGE)}
                        >
                          Próxima
                        </Button>
                      </div>
                    </div>
                  )}
                  </>
                ) : (
                  <div className="p-12 text-center">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-muted mb-4">
                      <Building2 className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <h3 className="text-lg font-semibold mb-2">Nenhuma divisão encontrada</h3>
                    <p className="text-muted-foreground mb-4">
                      {divisionsSearch
                        ? "Nenhuma divisão corresponde à sua busca"
                        : "Crie uma nova divisão ou sincronize com a Senior HCM"}
                    </p>
                    {!divisionsSearch && (
                      <div className="flex gap-2 justify-center">
                        <Button
                          variant="default"
                          onClick={() => handleOpenDivisionModal()}
                        >
                          <Plus className="h-4 w-4 mr-2" />
                          Nova Divisão
                        </Button>
                        {isSeniorIntegrationActive && (
                          <Button
                            variant="outline"
                            onClick={handleSyncDivisions}
                            disabled={syncDivisionsMutation.isPending}
                          >
                            <Download className="h-4 w-4 mr-2" />
                            Sincronizar com Senior HCM
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Aba Profissões */}
        <TabsContent value="professions">
          <Card className="relative overflow-hidden border-l-4 border-l-emerald-500 rounded-xl shadow-sm">
            <div className="absolute top-0 right-0 w-32 h-32 -mr-10 -mt-10 rounded-full bg-gradient-to-br from-emerald-500/10 to-emerald-500/5" />
            <CardHeader className="flex flex-row items-center justify-between gap-4 relative">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center shadow-lg shadow-emerald-500/20">
                  <Briefcase className="h-5 w-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">Cadastro de Profissões</CardTitle>
                  <CardDescription>
                    {professions.length} profissões cadastradas ({professions.filter(p => p.importedFromSenior).length} importadas da Senior HCM)
                  </CardDescription>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => setIsProfessionModalOpen(true)}
                  variant="outline"
                  data-testid="button-new-profession"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Nova Profissão
                </Button>
                {isSeniorIntegrationActive && (
                  <Button
                    onClick={() => importProfessionsMutation.mutate()}
                    disabled={importProfessionsMutation.isPending}
                    data-testid="button-import-professions"
                  >
                    {importProfessionsMutation.isPending ? (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        Sincronizando...
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4 mr-2" />
                        Sincronizar com Senior HCM
                      </>
                    )}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="mb-4">
                <Input
                  placeholder="Buscar profissões ou código CBO..."
                  value={professionsSearch}
                  onChange={(e) => setProfessionsSearch(e.target.value)}
                  data-testid="input-search-professions"
                />
              </div>

              {isLoadingProfessions ? (
                <div className="space-y-4">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : (() => {
                const filteredProfessions = professions.filter((profession) =>
                  profession.name.toLowerCase().includes(professionsSearch.toLowerCase()) ||
                  profession.cboCode?.toLowerCase().includes(professionsSearch.toLowerCase())
                );

                return filteredProfessions.length > 0 ? (
                  <>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[400px]">Profissão</TableHead>
                        <TableHead className="w-[150px]">Código CBO</TableHead>
                        <TableHead className="w-[150px]">Categoria</TableHead>
                        <TableHead className="w-[120px]">Origem</TableHead>
                        <TableHead className="text-center w-[100px]">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(() => {
                        const start = (professionsPage - 1) * ITEMS_PER_PAGE;
                        const end = start + ITEMS_PER_PAGE;
                        return filteredProfessions.slice(start, end).map((profession) => (
                        <TableRow key={profession.id} data-testid={`row-profession-${profession.id}`}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center flex-shrink-0">
                                <Briefcase className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                              </div>
                              <div className="min-w-0">
                                <div className="font-medium" data-testid={`text-profession-name-${profession.id}`}>
                                  {profession.name}
                                </div>
                                {profession.description && (
                                  <div className="text-xs text-muted-foreground line-clamp-1">
                                    {profession.description}
                                  </div>
                                )}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            {profession.cboCode ? (
                              <Badge variant="outline" className="font-mono">
                                {profession.cboCode}
                              </Badge>
                            ) : (
                              <span className="text-sm text-muted-foreground italic">-</span>
                            )}
                          </TableCell>
                          <TableCell>
                            {profession.category ? (
                              <Badge variant="secondary">
                                {profession.category}
                              </Badge>
                            ) : (
                              <span className="text-sm text-muted-foreground italic">-</span>
                            )}
                          </TableCell>
                          <TableCell>
                            {profession.importedFromSenior ? (
                              <Badge variant="default" className="bg-purple-600">
                                Senior HCM
                              </Badge>
                            ) : (
                              <Badge variant="secondary">
                                Manual
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-center">
                            {profession.isActive ? (
                              <Badge variant="default" className="bg-green-600">
                                Ativo
                              </Badge>
                            ) : (
                              <Badge variant="secondary">
                                Inativo
                              </Badge>
                            )}
                          </TableCell>
                        </TableRow>
                        ));
                      })()}
                    </TableBody>
                  </Table>
                  {Math.ceil(filteredProfessions.length / ITEMS_PER_PAGE) > 1 && (
                    <div className="flex items-center justify-between gap-2 mt-4">
                      <p className="text-sm text-muted-foreground">
                        Página {professionsPage} de {Math.ceil(filteredProfessions.length / ITEMS_PER_PAGE)}
                      </p>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setProfessionsPage(Math.max(1, professionsPage - 1))}
                          disabled={professionsPage === 1}
                        >
                          Anterior
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setProfessionsPage(Math.min(Math.ceil(filteredProfessions.length / ITEMS_PER_PAGE), professionsPage + 1))}
                          disabled={professionsPage === Math.ceil(filteredProfessions.length / ITEMS_PER_PAGE)}
                        >
                          Próxima
                        </Button>
                      </div>
                    </div>
                  )}
                  </>
                ) : (
                  <div className="p-12 text-center">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-muted mb-4">
                      <Briefcase className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <h3 className="text-lg font-semibold mb-2">Nenhuma profissão encontrada</h3>
                    <p className="text-muted-foreground mb-4">
                      {professionsSearch
                        ? "Nenhuma profissão corresponde à sua busca"
                        : "Comece sincronizando profissões da Senior HCM"}
                    </p>
                    {!professionsSearch && (
                      <Button
                        variant="default"
                        onClick={() => importProfessionsMutation.mutate()}
                        disabled={importProfessionsMutation.isPending}
                      >
                        <Download className="h-4 w-4 mr-2" />
                        Sincronizar com Senior HCM
                      </Button>
                    )}
                  </div>
                );
              })()}
            </CardContent>
          </Card>
          
          {/* Modal Nova Profissão */}
          <Dialog open={isProfessionModalOpen} onOpenChange={setIsProfessionModalOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Nova Profissão</DialogTitle>
                <DialogDescription>
                  Cadastre uma nova profissão manualmente
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="professionName">Nome da Profissão *</Label>
                  <Input
                    id="professionName"
                    placeholder="Ex: AUXILIAR ADMINISTRATIVO"
                    value={newProfessionName}
                    onChange={(e) => setNewProfessionName(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="professionCboCode">Código CBO</Label>
                  <Input
                    id="professionCboCode"
                    placeholder="Ex: 411005"
                    value={newProfessionCboCode}
                    onChange={(e) => setNewProfessionCboCode(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="professionCategory">Categoria</Label>
                  <Input
                    id="professionCategory"
                    placeholder="Ex: Administrativo"
                    value={newProfessionCategory}
                    onChange={(e) => setNewProfessionCategory(e.target.value)}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsProfessionModalOpen(false)}>
                  Cancelar
                </Button>
                <Button
                  onClick={() => createProfessionMutation.mutate({
                    name: newProfessionName,
                    cboCode: newProfessionCboCode,
                    category: newProfessionCategory,
                  })}
                  disabled={!newProfessionName.trim() || createProfessionMutation.isPending}
                >
                  {createProfessionMutation.isPending ? "Salvando..." : "Salvar"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </TabsContent>

        {/* Aba Dashboards */}
        <TabsContent value="dashboards">
          <ClientDashboardSettings />
        </TabsContent>

        {/* Aba Campos de Integração */}
        <TabsContent value="integration-fields">
          <Card className="relative overflow-hidden border-l-4 border-l-emerald-500 rounded-xl shadow-sm">
            <div className="absolute top-0 right-0 w-32 h-32 -mr-10 -mt-10 rounded-full bg-gradient-to-br from-emerald-500/10 to-emerald-500/5" />
            <CardHeader className="flex flex-row items-center justify-between relative">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center shadow-lg shadow-emerald-500/20">
                  <Layers className="h-5 w-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">Etapas de Integração</CardTitle>
                  <p className="text-xs text-muted-foreground mt-0.5">Defina as etapas que compõem o fluxo de integração de cada vaga</p>
                </div>
              </div>
              <Button onClick={() => {
                setEditingIntegrationField(null);
                setIntegrationFieldForm({ name: "", fieldType: "checkbox", color: "#3B82F6", displayOrder: integrationFieldsList.length });
                setIsIntegrationFieldModalOpen(true);
              }} className="bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white shadow-md shadow-emerald-500/20" data-testid="button-new-integration-field">
                <Plus className="h-4 w-4 mr-2" />
                Nova Etapa
              </Button>
            </CardHeader>
            <CardContent>
              {integrationFieldsList.length > 3 && (
                <div className="mb-4">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Buscar etapas..."
                      value={integrationFieldSearchTerm}
                      onChange={(e) => setIntegrationFieldSearchTerm(e.target.value)}
                      className="pl-10"
                      data-testid="input-search-integration-fields"
                    />
                  </div>
                </div>
              )}

              {isLoadingIntegrationFields ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-emerald-500" />
                </div>
              ) : integrationFieldsList.filter(f => f.name.toLowerCase().includes(integrationFieldSearchTerm.toLowerCase())).length === 0 ? (
                <div className="text-center py-12 border-2 border-dashed rounded-xl">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-100 to-emerald-50 dark:from-emerald-900/30 dark:to-emerald-950/20 flex items-center justify-center mx-auto mb-4">
                    <Layers className="h-8 w-8 text-emerald-500" />
                  </div>
                  <h3 className="text-sm font-semibold mb-1">Nenhuma etapa configurada</h3>
                  <p className="text-xs text-muted-foreground mb-4 max-w-sm mx-auto">
                    Crie etapas como "1ª Chamada", "Exame ASO", "Admissão" para acompanhar o progresso de integração de cada vaga.
                  </p>
                  <Button variant="outline" size="sm" onClick={() => {
                    setEditingIntegrationField(null);
                    setIntegrationFieldForm({ name: "", fieldType: "checkbox", color: "#3B82F6", displayOrder: 0 });
                    setIsIntegrationFieldModalOpen(true);
                  }}>
                    <Plus className="h-4 w-4 mr-1" />
                    Criar primeira etapa
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  {integrationFieldsList
                    .filter(f => f.name.toLowerCase().includes(integrationFieldSearchTerm.toLowerCase()))
                    .map((field: any, idx: number) => {
                      const color = field.color || '#3B82F6';
                      return (
                        <div
                          key={field.id}
                          className={`group relative flex items-center gap-4 p-4 rounded-xl border transition-all hover:shadow-md ${
                            !field.isActive ? 'opacity-50 bg-slate-50 dark:bg-slate-900/50' : 'bg-card hover:border-emerald-200 dark:hover:border-emerald-800'
                          }`}
                          data-testid={`row-integration-field-${field.id}`}
                        >
                          <div className="flex items-center gap-3 shrink-0">
                            <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-bold shadow-sm" style={{ backgroundColor: color }}>
                              {field.displayOrder}
                            </div>
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-semibold text-sm">{field.name}</span>
                              {field.isActive ? (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">Ativo</span>
                              ) : (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400">Inativo</span>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                {field.fieldType === 'checkbox' && <><CheckSquare className="h-3 w-3" /> Checkbox</>}
                                {field.fieldType === 'text' && <><Type className="h-3 w-3" /> Texto</>}
                                {field.fieldType === 'date' && <><Calendar className="h-3 w-3" /> Data</>}
                              </span>
                              <div className="w-3 h-3 rounded-full border-2" style={{ backgroundColor: color, borderColor: color }} />
                            </div>
                          </div>

                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/30" onClick={() => {
                              setEditingIntegrationField(field);
                              setIntegrationFieldForm({
                                name: field.name,
                                fieldType: field.fieldType,
                                color: field.color || '#3B82F6',
                                displayOrder: field.displayOrder || 0,
                              });
                              setIsIntegrationFieldModalOpen(true);
                            }} data-testid={`button-edit-integration-field-${field.id}`}>
                              <Pencil className="h-3.5 w-3.5 text-emerald-600" />
                            </Button>
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30" onClick={() => {
                              if (window.confirm(`Desativar a etapa "${field.name}"?`)) {
                                deleteIntegrationFieldMutation.mutate(field.id);
                              }
                            }} data-testid={`button-delete-integration-field-${field.id}`}>
                              <Trash2 className="h-3.5 w-3.5 text-red-500" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </CardContent>
          </Card>

          <Dialog open={isIntegrationFieldModalOpen} onOpenChange={(open) => {
            if (!open) {
              setIsIntegrationFieldModalOpen(false);
              setEditingIntegrationField(null);
              setIntegrationFieldForm({ name: "", fieldType: "checkbox", color: "#3B82F6", displayOrder: 0 });
            }
          }}>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center shadow-lg shadow-emerald-500/20">
                    <Layers className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <DialogTitle>{editingIntegrationField ? 'Editar Etapa' : 'Nova Etapa de Integração'}</DialogTitle>
                    <p className="text-xs text-muted-foreground mt-0.5">Defina como será rastreado o progresso desta etapa</p>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-5 mt-2">
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <label className="text-sm font-medium">Nome da Etapa *</label>
                    <Input
                      value={integrationFieldForm.name}
                      onChange={(e) => setIntegrationFieldForm(p => ({ ...p, name: e.target.value }))}
                      placeholder="Ex: 1ª Chamada, Admissão, Exame ASO..."
                      className="mt-1.5"
                      data-testid="input-integration-field-name"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium">Ordem</label>
                    <Input
                      type="number"
                      value={integrationFieldForm.displayOrder}
                      onChange={(e) => setIntegrationFieldForm(p => ({ ...p, displayOrder: parseInt(e.target.value) || 0 }))}
                      className="mt-1.5"
                      data-testid="input-integration-field-order"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium">Cor</label>
                    <div className="flex items-center gap-2 mt-1.5">
                      <input
                        type="color"
                        value={integrationFieldForm.color}
                        onChange={(e) => setIntegrationFieldForm(p => ({ ...p, color: e.target.value }))}
                        className="w-10 h-10 rounded-lg cursor-pointer border-0 p-0"
                      />
                      <Input
                        value={integrationFieldForm.color}
                        onChange={(e) => setIntegrationFieldForm(p => ({ ...p, color: e.target.value }))}
                        className="flex-1"
                        data-testid="input-integration-field-color"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium mb-2 block">Tipo de Controle *</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { value: 'checkbox', icon: CheckSquare, label: 'Checkbox', desc: 'Marcar feito' },
                      { value: 'date', icon: Calendar, label: 'Data', desc: 'Calendário' },
                      { value: 'text', icon: Type, label: 'Texto', desc: 'Campo livre' },
                    ].map(opt => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setIntegrationFieldForm(p => ({ ...p, fieldType: opt.value }))}
                        className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all ${
                          integrationFieldForm.fieldType === opt.value
                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 shadow-sm'
                            : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                        }`}
                        data-testid={`button-type-${opt.value}`}
                      >
                        <div className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
                          integrationFieldForm.fieldType === opt.value
                            ? 'bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-sm'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                        }`}>
                          <opt.icon className="h-4 w-4" />
                        </div>
                        <span className="text-xs font-medium">{opt.label}</span>
                        <span className="text-[10px] text-muted-foreground">{opt.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-4 border">
                  <p className="text-[10px] font-semibold text-muted-foreground mb-2 uppercase tracking-wider">Preview</p>
                  <div className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded-lg flex items-center justify-center text-white text-xs font-bold" style={{ backgroundColor: integrationFieldForm.color }}>
                      {integrationFieldForm.displayOrder}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium">{integrationFieldForm.name || 'Nome da etapa'}</p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400">
                          {integrationFieldForm.fieldType === 'checkbox' && <><CheckSquare className="h-2.5 w-2.5" /> Checkbox</>}
                          {integrationFieldForm.fieldType === 'date' && <><Calendar className="h-2.5 w-2.5" /> Data</>}
                          {integrationFieldForm.fieldType === 'text' && <><Type className="h-2.5 w-2.5" /> Texto</>}
                        </span>
                        <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: integrationFieldForm.color }} />
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium" style={{ color: integrationFieldForm.color, border: `1.5px solid ${integrationFieldForm.color}` }}>
                        Pendente
                      </span>
                      <span className="text-[10px] text-muted-foreground">→</span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium text-white" style={{ backgroundColor: integrationFieldForm.color }}>
                        <Check className="h-2.5 w-2.5" />
                        {integrationFieldForm.fieldType === 'checkbox' ? 'Feito' : integrationFieldForm.fieldType === 'date' ? '25/02' : 'Info'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-1 border-t">
                  <Button variant="outline" onClick={() => { setIsIntegrationFieldModalOpen(false); setEditingIntegrationField(null); }} data-testid="button-cancel-integration-field">
                    Cancelar
                  </Button>
                  <Button
                    disabled={!integrationFieldForm.name.trim() || createIntegrationFieldMutation.isPending || updateIntegrationFieldMutation.isPending}
                    className="bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white"
                    onClick={() => {
                      const data = {
                        name: integrationFieldForm.name.trim(),
                        fieldType: integrationFieldForm.fieldType,
                        color: integrationFieldForm.color,
                        displayOrder: integrationFieldForm.displayOrder,
                      };
                      if (editingIntegrationField) {
                        updateIntegrationFieldMutation.mutate({ id: editingIntegrationField.id, data });
                      } else {
                        createIntegrationFieldMutation.mutate(data);
                      }
                    }}
                    data-testid="button-save-integration-field"
                  >
                    {(createIntegrationFieldMutation.isPending || updateIntegrationFieldMutation.isPending) && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    {editingIntegrationField ? 'Atualizar' : 'Criar Etapa'}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </TabsContent>

        {/* Aba Integrações */}
        <TabsContent value="integrations">
          <SeniorIntegrationSettings />
        </TabsContent>

        {/* Aba Blacklist */}
        <TabsContent value="blacklist">
          <BlacklistManager />
        </TabsContent>

        {/* Aba SLA */}
        <TabsContent value="sla" className="space-y-6">
          <SlaSettings />
        </TabsContent>

        {/* Aba SecretsKeys - Apenas para Super Admin sem organizacao */}
        {isSuperAdmin && !hasOrganization && (
          <TabsContent value="secrets" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Link href="/settings/integrations">
                <Card className="relative overflow-hidden border-l-4 border-l-purple-500 rounded-xl shadow-sm hover:shadow-lg transition-all cursor-pointer group" data-testid="link-integrations-settings-admin">
                  <div className="absolute top-0 right-0 w-24 h-24 -mr-8 -mt-8 rounded-full bg-gradient-to-br from-purple-500/10 to-purple-500/5 group-hover:scale-110 transition-transform" />
                  <CardContent className="p-5 relative">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-purple-600 flex items-center justify-center shadow-lg shadow-purple-500/20 group-hover:scale-105 transition-transform">
                          <Plug className="h-6 w-6 text-white" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-base">Integrações de Email</h3>
                          <p className="text-sm text-muted-foreground">Provedores de email e OAuth</p>
                        </div>
                      </div>
                      <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:text-purple-500 group-hover:translate-x-1 transition-all" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </div>

            <Card className="relative overflow-hidden border-l-4 border-l-yellow-500 rounded-xl shadow-sm">
              <div className="absolute top-0 right-0 w-32 h-32 -mr-10 -mt-10 rounded-full bg-gradient-to-br from-yellow-500/10 to-amber-500/5" />
              <CardHeader className="relative">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-yellow-500 to-amber-600 flex items-center justify-center shadow-lg shadow-yellow-500/20">
                    <Key className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <CardTitle className="text-base font-semibold">Integrações Secretas</CardTitle>
                    <CardDescription>
                      Configure integrações sensíveis do sistema. Apenas super administradores têm acesso a esta seção.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {/* Provider Selection Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                      { id: "openai", name: "ChatGPT", sub: "OpenAI API", color: "green", placeholder: "sk-...", helpUrl: "platform.openai.com", models: [
                        { value: "gpt-4o", label: "GPT-4o (Recomendado)" },
                        { value: "gpt-4o-mini", label: "GPT-4o Mini (Economico)" },
                        { value: "gpt-4-turbo", label: "GPT-4 Turbo" },
                        { value: "gpt-4", label: "GPT-4" },
                        { value: "gpt-3.5-turbo", label: "GPT-3.5 Turbo" },
                      ]},
                      { id: "google", name: "Gemini", sub: "Google AI", color: "blue", placeholder: "AIza...", helpUrl: "aistudio.google.com", models: [
                        { value: "gemini-2.0-flash", label: "Gemini 2.0 Flash (Recomendado)" },
                        { value: "gemini-2.0-flash-lite", label: "Gemini 2.0 Flash Lite" },
                        { value: "gemini-1.5-pro", label: "Gemini 1.5 Pro" },
                        { value: "gemini-1.5-flash", label: "Gemini 1.5 Flash" },
                      ]},
                      { id: "anthropic", name: "Claude", sub: "Anthropic API", color: "orange", placeholder: "sk-ant-...", helpUrl: "console.anthropic.com", models: [
                        { value: "claude-sonnet-4-20250514", label: "Claude Sonnet 4 (Recomendado)" },
                        { value: "claude-3-5-sonnet-20241022", label: "Claude 3.5 Sonnet" },
                        { value: "claude-3-5-haiku-20241022", label: "Claude 3.5 Haiku (Economico)" },
                      ]},
                      { id: "groq", name: "Groq", sub: "Groq Cloud", color: "purple", placeholder: "gsk_...", helpUrl: "console.groq.com", models: [
                        { value: "llama-3.3-70b-versatile", label: "Llama 3.3 70B (Recomendado)" },
                        { value: "llama-3.1-8b-instant", label: "Llama 3.1 8B (Rapido)" },
                        { value: "mixtral-8x7b-32768", label: "Mixtral 8x7B" },
                        { value: "gemma2-9b-it", label: "Gemma 2 9B" },
                      ]},
                    ].map(prov => {
                      const isActive = aiConfig?.activeProvider === prov.id;
                      const isConfigured = aiConfig?.providers?.[prov.id]?.configured;
                      const isSelected = selectedSecretProvider === prov.id;
                      const colorMap: Record<string, { border: string; bg: string; icon: string; text: string }> = {
                        green: { border: "border-green-500", bg: "bg-green-50 dark:bg-green-900/20", icon: "bg-green-500", text: "text-green-600" },
                        blue: { border: "border-blue-500", bg: "bg-blue-50 dark:bg-blue-900/20", icon: "bg-blue-500", text: "text-blue-600" },
                        orange: { border: "border-orange-500", bg: "bg-orange-50 dark:bg-orange-900/20", icon: "bg-orange-500", text: "text-orange-600" },
                        purple: { border: "border-purple-500", bg: "bg-purple-50 dark:bg-purple-900/20", icon: "bg-purple-500", text: "text-purple-600" },
                      };
                      const colors = colorMap[prov.color];
                      return (
                        <div
                          key={prov.id}
                          onClick={() => { setSelectedSecretProvider(prov.id); setProviderApiKey(""); setShowProviderApiKey(false); setProviderModel(prov.models[0].value); }}
                          className={`relative cursor-pointer rounded-lg border-2 p-6 text-center transition-all hover:shadow-md ${
                            isSelected ? `${colors.border} ${colors.bg}` : "border-gray-200 dark:border-gray-700 hover:border-gray-300"
                          }`}
                          data-testid={`card-provider-${prov.id}`}
                        >
                          <div className={`mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-lg ${
                            isSelected ? `${colors.icon} text-white` : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400"
                          }`}>
                            <Bot className="h-6 w-6" />
                          </div>
                          <h3 className="font-semibold">{prov.name}</h3>
                          <p className="text-xs text-muted-foreground mt-1">{prov.sub}</p>
                          {isActive && (
                            <div className={`absolute top-2 right-2 flex items-center gap-1 text-xs ${colors.text}`}>
                              <Check className="h-3 w-3" />
                              Ativo
                            </div>
                          )}
                          {isConfigured && !isActive && (
                            <div className="absolute top-2 right-2 flex items-center gap-1 text-xs text-muted-foreground">
                              <Check className="h-3 w-3" />
                              Configurado
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Provider Configuration Form */}
                  {(() => {
                    const providerDefs: Record<string, { name: string; sub: string; color: string; placeholder: string; helpUrl: string; models: { value: string; label: string }[] }> = {
                      openai: { name: "ChatGPT", sub: "OpenAI API", color: "green", placeholder: "sk-...", helpUrl: "platform.openai.com", models: [
                        { value: "gpt-4o", label: "GPT-4o (Recomendado)" }, { value: "gpt-4o-mini", label: "GPT-4o Mini (Economico)" }, { value: "gpt-4-turbo", label: "GPT-4 Turbo" }, { value: "gpt-4", label: "GPT-4" }, { value: "gpt-3.5-turbo", label: "GPT-3.5 Turbo" },
                      ]},
                      google: { name: "Gemini", sub: "Google AI", color: "blue", placeholder: "AIza...", helpUrl: "aistudio.google.com", models: [
                        { value: "gemini-2.0-flash", label: "Gemini 2.0 Flash (Recomendado)" }, { value: "gemini-2.0-flash-lite", label: "Gemini 2.0 Flash Lite" }, { value: "gemini-1.5-pro", label: "Gemini 1.5 Pro" }, { value: "gemini-1.5-flash", label: "Gemini 1.5 Flash" },
                      ]},
                      anthropic: { name: "Claude", sub: "Anthropic API", color: "orange", placeholder: "sk-ant-...", helpUrl: "console.anthropic.com", models: [
                        { value: "claude-sonnet-4-20250514", label: "Claude Sonnet 4 (Recomendado)" }, { value: "claude-3-5-sonnet-20241022", label: "Claude 3.5 Sonnet" }, { value: "claude-3-5-haiku-20241022", label: "Claude 3.5 Haiku (Economico)" },
                      ]},
                      groq: { name: "Groq", sub: "Groq Cloud", color: "purple", placeholder: "gsk_...", helpUrl: "console.groq.com", models: [
                        { value: "llama-3.3-70b-versatile", label: "Llama 3.3 70B (Recomendado)" }, { value: "llama-3.1-8b-instant", label: "Llama 3.1 8B (Rapido)" }, { value: "mixtral-8x7b-32768", label: "Mixtral 8x7B" }, { value: "gemma2-9b-it", label: "Gemma 2 9B" },
                      ]},
                    };
                    const prov = providerDefs[selectedSecretProvider];
                    if (!prov) return null;
                    const provConfig = aiConfig?.providers?.[selectedSecretProvider];
                    const colorBg: Record<string, string> = { green: "bg-green-500", blue: "bg-blue-500", orange: "bg-orange-500", purple: "bg-purple-500" };

                    return (
                      <div className="space-y-6" data-testid={`form-provider-${selectedSecretProvider}`}>
                        <div className="flex items-center gap-3">
                          <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${colorBg[prov.color]} text-white`}>
                            <Bot className="h-5 w-5" />
                          </div>
                          <div>
                            <h3 className="text-lg font-semibold">Configurar {prov.name}</h3>
                            <p className="text-sm text-muted-foreground">{prov.sub}</p>
                          </div>
                        </div>

                        <div className="space-y-4">
                          <div className="space-y-2">
                            <Label>API Key</Label>
                            <div className="relative">
                              <Input
                                type={showProviderApiKey ? "text" : "password"}
                                placeholder={prov.placeholder}
                                value={providerApiKey}
                                onChange={(e) => setProviderApiKey(e.target.value)}
                                className="pr-10"
                                data-testid={`input-api-key-${selectedSecretProvider}`}
                              />
                              <button
                                type="button"
                                onClick={() => setShowProviderApiKey(!showProviderApiKey)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                              >
                                {showProviderApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                              </button>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              Obtenha sua chave em {prov.helpUrl}
                            </p>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <Label>Modelo</Label>
                              <select
                                value={providerModel || prov.models[0].value}
                                onChange={(e) => setProviderModel(e.target.value)}
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                data-testid={`select-model-${selectedSecretProvider}`}
                              >
                                {prov.models.map(m => (
                                  <option key={m.value} value={m.value}>{m.label}</option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </div>

                        {provConfig?.configured && (
                          <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                            <Check className="h-4 w-4 text-green-600" />
                            <span className="text-sm text-green-700 dark:text-green-400">
                              {prov.name} configurado: {provConfig.maskedKey} {provConfig.model ? `| Modelo: ${provConfig.model}` : ''}
                              {aiConfig?.activeProvider === selectedSecretProvider ? ' | ATIVO' : ''}
                            </span>
                          </div>
                        )}

                        <div className="flex items-center justify-between pt-4 border-t">
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={isTestingAI || (!providerApiKey && !provConfig?.configured)}
                              onClick={async () => {
                                setIsTestingAI(true);
                                try {
                                  if (providerApiKey) {
                                    await apiRequest("POST", "/api/settings/ai-config", { provider: selectedSecretProvider, apiKey: providerApiKey, model: providerModel || prov.models[0].value });
                                  }
                                  const res = await apiRequest("POST", "/api/settings/ai-test", { provider: selectedSecretProvider });
                                  const result = await res.json();
                                  toast({ title: "Teste de conexao", description: result.message });
                                } catch (error: any) {
                                  toast({ title: "Erro no teste", description: error.message || "Falha na conexao", variant: "destructive" });
                                } finally {
                                  setIsTestingAI(false);
                                  queryClient.invalidateQueries({ queryKey: ["/api/settings/ai-config"] });
                                }
                              }}
                              data-testid={`button-test-${selectedSecretProvider}`}
                            >
                              {isTestingAI ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Zap className="h-4 w-4 mr-2" />}
                              Testar Conexao
                            </Button>
                          </div>
                          <Button
                            size="sm"
                            disabled={isSavingSecrets || !providerApiKey}
                            onClick={async () => {
                              setIsSavingSecrets(true);
                              try {
                                await apiRequest("POST", "/api/settings/ai-config", { provider: selectedSecretProvider, apiKey: providerApiKey, model: providerModel || prov.models[0].value });
                                toast({ title: "Configuracao salva", description: `As credenciais do ${prov.name} foram salvas. Este provedor agora esta ativo.` });
                                setProviderApiKey("");
                                queryClient.invalidateQueries({ queryKey: ["/api/settings/ai-config"] });
                              } catch (error: any) {
                                toast({ title: "Erro", description: error.message || "Falha ao salvar", variant: "destructive" });
                              } finally {
                                setIsSavingSecrets(false);
                              }
                            }}
                            data-testid={`button-save-${selectedSecretProvider}`}
                          >
                            {isSavingSecrets ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                            Salvar e Ativar
                          </Button>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
      {/* Modal de Divisão */}
      <Dialog open={isDivisionModalOpen} onOpenChange={setIsDivisionModalOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingDivision ? "Editar Divisão" : "Nova Divisão"}
            </DialogTitle>
          </DialogHeader>
          <Form {...divisionForm}>
            <form onSubmit={divisionForm.handleSubmit(handleSubmitDivision)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={divisionForm.control}
                  name="code"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Código</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          placeholder="Ex: 1, 2, 3..."
                          {...field}
                          data-testid="input-division-code"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={divisionForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nome da Divisão</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Ex: Administrativo, Facilities..."
                          {...field}
                          data-testid="input-division-name"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={divisionForm.control}
                name="managerId"
                render={({ field }) => {
                  const selectedUser = users.find((u: any) => u.id === field.value);
                  return (
                    <FormItem className="flex flex-col">
                      <FormLabel>Gestor/Responsável da Divisão</FormLabel>
                      <Popover open={managerPopoverOpen} onOpenChange={setManagerPopoverOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              role="combobox"
                              data-testid="select-division-manager"
                              className={cn(
                                "w-full justify-between font-normal",
                                !field.value && "text-muted-foreground"
                              )}
                            >
                              {selectedUser
                                ? `${selectedUser.firstName} ${selectedUser.lastName}`
                                : "Selecione o gestor responsável"}
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                          <Command>
                            <CommandInput placeholder="Buscar por nome ou email..." data-testid="input-search-manager" />
                            <CommandList>
                              <CommandEmpty>Nenhum usuário encontrado.</CommandEmpty>
                              <CommandGroup>
                                <CommandItem
                                  value="__nenhum__"
                                  onSelect={() => {
                                    field.onChange("");
                                    setManagerPopoverOpen(false);
                                  }}
                                >
                                  <Check className={cn("mr-2 h-4 w-4", !field.value ? "opacity-100" : "opacity-0")} />
                                  Nenhum
                                </CommandItem>
                                {users.filter((user: any) => user.id).map((user: any) => (
                                  <CommandItem
                                    key={user.id}
                                    value={`${user.firstName} ${user.lastName} ${user.email}`}
                                    onSelect={() => {
                                      field.onChange(user.id);
                                      setManagerPopoverOpen(false);
                                    }}
                                  >
                                    <Check className={cn("mr-2 h-4 w-4", field.value === user.id ? "opacity-100" : "opacity-0")} />
                                    {user.firstName} {user.lastName} ({user.email})
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  );
                }}
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={divisionForm.control}
                  name="slaLimit"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Prazo de SLA (dias)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={1}
                          max={365}
                          placeholder="Padrão geral"
                          {...field}
                          value={field.value ?? ""}
                          onChange={(e) => {
                            const value = e.target.value;
                            field.onChange(value === "" ? null : parseInt(value, 10));
                          }}
                          data-testid="input-division-sla"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={divisionForm.control}
                  name="isActive"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 mt-auto">
                      <FormLabel>Ativa</FormLabel>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          data-testid="switch-division-active"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsDivisionModalOpen(false)}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={createDivisionMutation.isPending || updateDivisionMutation.isPending}
                  data-testid="button-submit-division"
                >
                  {(createDivisionMutation.isPending || updateDivisionMutation.isPending) ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    "Salvar"
                  )}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
      {/* Modal de Centro de Custo */}
      <Dialog open={isCostCenterModalOpen} onOpenChange={setIsCostCenterModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingCostCenter ? "Editar Centro de Custo" : "Novo Centro de Custo"}
            </DialogTitle>
          </DialogHeader>
          <Form {...costCenterForm}>
            <form onSubmit={costCenterForm.handleSubmit(handleSubmitCostCenter)} className="space-y-4">
              <FormField
                control={costCenterForm.control}
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Código</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Ex: CC001, CC002..."
                        {...field}
                        data-testid="input-cost-center-code"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={costCenterForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome do Centro de Custo</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Ex: Departamento Financeiro..."
                        {...field}
                        data-testid="input-cost-center-name"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={costCenterForm.control}
                name="divisionId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Divisão</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-cost-center-division">
                          <SelectValue placeholder="Selecione uma divisão" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {divisions.map((div) => (
                          <SelectItem key={div.id} value={div.id}>
                            {div.name} ({div.code})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsCostCenterModalOpen(false)}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={createCostCenterMutation.isPending || updateCostCenterMutation.isPending}
                  data-testid="button-submit-cost-center"
                >
                  {(createCostCenterMutation.isPending || updateCostCenterMutation.isPending) ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    "Salvar"
                  )}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
      {/* Delete Job Status Dialog */}
      <AlertDialog open={!!deletingJobStatusId} onOpenChange={(open) => { if (!open) setDeletingJobStatusId(undefined); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir Status de Vaga</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir este status de vaga? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete-job-status">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                if (deletingJobStatusId) {
                  handleDeleteJobStatus(deletingJobStatusId);
                }
              }}
              data-testid="button-confirm-delete-job-status"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
