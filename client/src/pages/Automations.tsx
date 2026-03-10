import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Zap, Plus, Trash2, Edit, Play, Clock, ArrowRight, ArrowDown,
  Briefcase, Users, KanbanSquare, CheckCircle, Mail, Bell,
  FileText, GitBranch, Calendar, AlertTriangle, Settings2
} from "lucide-react";
import type { Automation } from "@shared/schema";

interface KanbanStage {
  id: string;
  name: string;
  kanbanBoardId: string;
  order: number;
}

interface KanbanBoard {
  id: string;
  name: string;
  organizationId: string;
}

interface JobStatus {
  id: string;
  key: string;
  label: string;
  color: string;
}

const TRIGGER_TYPES = [
  {
    category: "Kanban",
    icon: KanbanSquare,
    items: [
      { value: "kanban_stage_change", label: "Candidato movido para etapa do Kanban", description: "Quando um candidato é movido para uma etapa específica" },
      { value: "kanban_any_stage_change", label: "Qualquer movimentação no Kanban", description: "Quando qualquer candidato é movido entre etapas" },
    ]
  },
  {
    category: "Vagas",
    icon: Briefcase,
    items: [
      { value: "job_status_change", label: "Status da vaga alterado", description: "Quando o status de uma vaga muda para um valor específico" },
      { value: "job_created", label: "Nova vaga criada", description: "Quando uma nova vaga é cadastrada no sistema" },
      { value: "job_positions_filled", label: "Todas as posições preenchidas", description: "Quando o número de candidatos contratados atinge o total de vagas" },
    ]
  },
  {
    category: "Candidatos",
    icon: Users,
    items: [
      { value: "application_created", label: "Candidato vinculado à vaga", description: "Quando um novo candidato é adicionado a uma vaga" },
      { value: "application_status_change", label: "Status da candidatura alterado", description: "Quando o status de uma candidatura muda" },
      { value: "candidate_created", label: "Novo candidato cadastrado", description: "Quando um candidato é cadastrado no banco de talentos" },
    ]
  },
  {
    category: "Aprovações",
    icon: CheckCircle,
    items: [
      { value: "approval_completed", label: "Aprovação concluída", description: "Quando todas as etapas de aprovação de uma vaga são concluídas" },
      { value: "approval_rejected", label: "Vaga reprovada", description: "Quando uma vaga é reprovada no fluxo de aprovação" },
    ]
  },
  {
    category: "Entrevistas",
    icon: Calendar,
    items: [
      { value: "interview_scheduled", label: "Entrevista agendada", description: "Quando uma nova entrevista é agendada" },
    ]
  },
];

const ACTION_TYPES = [
  {
    category: "Vagas",
    icon: Briefcase,
    items: [
      { value: "change_job_status", label: "Alterar status da vaga", description: "Muda o status da vaga automaticamente" },
      { value: "publish_job", label: "Publicar vaga no portal", description: "Publica a vaga automaticamente no portal público" },
      { value: "unpublish_job", label: "Despublicar vaga do portal", description: "Remove a vaga do portal público" },
    ]
  },
  {
    category: "Kanban",
    icon: KanbanSquare,
    items: [
      { value: "move_to_kanban_stage", label: "Mover candidato para etapa do Kanban", description: "Move o candidato para uma etapa específica do Kanban" },
    ]
  },
  {
    category: "Candidatos",
    icon: Users,
    items: [
      { value: "change_application_status", label: "Alterar status da candidatura", description: "Altera o status da candidatura do candidato" },
    ]
  },
  {
    category: "Notificações",
    icon: Bell,
    items: [
      { value: "send_notification", label: "Enviar notificação por e-mail", description: "Envia um e-mail de notificação para destinatários configurados" },
      { value: "add_job_note", label: "Adicionar observação na vaga", description: "Adiciona uma nota automática na vaga" },
    ]
  },
];

const APPLICATION_STATUSES = [
  { value: "novo", label: "Novo" },
  { value: "em_analise", label: "Em Análise" },
  { value: "entrevista_agendada", label: "Entrevista Agendada" },
  { value: "aprovado", label: "Aprovado" },
  { value: "reprovado", label: "Reprovado" },
  { value: "contratado", label: "Contratado" },
  { value: "desistente", label: "Desistente" },
];

const NOTIFICATION_RECIPIENTS = [
  { value: "recruiter", label: "Recrutador responsável" },
  { value: "hr_manager", label: "Gestor de RH" },
  { value: "admin", label: "Administradores" },
  { value: "custom_email", label: "E-mail personalizado" },
];

function getTriggerLabel(type: string): string {
  for (const cat of TRIGGER_TYPES) {
    const item = cat.items.find(i => i.value === type);
    if (item) return item.label;
  }
  return type;
}

function getActionLabel(type: string): string {
  for (const cat of ACTION_TYPES) {
    const item = cat.items.find(i => i.value === type);
    if (item) return item.label;
  }
  return type;
}

function getTriggerIcon(type: string) {
  for (const cat of TRIGGER_TYPES) {
    if (cat.items.find(i => i.value === type)) return cat.icon;
  }
  return Zap;
}

function getActionIcon(type: string) {
  for (const cat of ACTION_TYPES) {
    if (cat.items.find(i => i.value === type)) return cat.icon;
  }
  return Settings2;
}

interface TriggerConfig {
  kanbanStageId?: string;
  kanbanBoardId?: string;
  jobStatusKey?: string;
  applicationStatus?: string;
  [key: string]: any;
}

interface ActionConfig {
  type: string;
  jobStatusId?: string;
  kanbanStageId?: string;
  kanbanBoardId?: string;
  applicationStatus?: string;
  noteText?: string;
  notificationRecipient?: string;
  customEmail?: string;
  notificationSubject?: string;
  notificationMessage?: string;
  [key: string]: any;
}

export default function Automations() {
  const { toast } = useToast();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingAutomation, setEditingAutomation] = useState<Automation | null>(null);
  const [step, setStep] = useState<"trigger" | "action" | "details">("trigger");

  const [triggerType, setTriggerType] = useState("");
  const [triggerConfig, setTriggerConfig] = useState<TriggerConfig>({});
  const [actionType, setActionType] = useState("");
  const [actionConfig, setActionConfig] = useState<ActionConfig>({ type: "" });
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);

  const { data: automations = [], isLoading } = useQuery<Automation[]>({
    queryKey: ["/api/automations"],
  });

  const { data: kanbanBoards = [] } = useQuery<KanbanBoard[]>({
    queryKey: ["/api/kanban-boards"],
  });

  const { data: jobStatuses = [] } = useQuery<JobStatus[]>({
    queryKey: ["/api/job-statuses"],
  });

  const selectedBoardId = triggerConfig.kanbanBoardId || actionConfig.kanbanBoardId || (kanbanBoards.length > 0 ? kanbanBoards[0]?.id : "");

  const { data: kanbanStages = [] } = useQuery<KanbanStage[]>({
    queryKey: ["/api/kanban-boards", selectedBoardId, "stages"],
    enabled: !!selectedBoardId,
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/automations", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/automations"] });
      toast({ title: "Automação criada com sucesso" });
      resetForm();
    },
    onError: () => {
      toast({ title: "Erro ao criar automação", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await apiRequest("PUT", `/api/automations/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/automations"] });
      toast({ title: "Automação atualizada com sucesso" });
      resetForm();
    },
    onError: () => {
      toast({ title: "Erro ao atualizar automação", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/automations/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/automations"] });
      toast({ title: "Automação excluída com sucesso" });
    },
    onError: () => {
      toast({ title: "Erro ao excluir automação", variant: "destructive" });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const res = await apiRequest("PUT", `/api/automations/${id}`, { isActive });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/automations"] });
    },
  });

  const resetForm = () => {
    setTriggerType("");
    setTriggerConfig({});
    setActionType("");
    setActionConfig({ type: "" });
    setName("");
    setDescription("");
    setIsActive(true);
    setStep("trigger");
    setIsCreateOpen(false);
    setEditingAutomation(null);
  };

  const openEdit = (auto: Automation) => {
    const tc = auto.triggerConfig as TriggerConfig;
    const ac = auto.actionConfig as ActionConfig;
    setTriggerType(auto.triggerType);
    setTriggerConfig(tc || {});
    setActionType(auto.actionType);
    setActionConfig(ac || { type: "" });
    setName(auto.name);
    setDescription(auto.description || "");
    setIsActive(auto.isActive ?? true);
    setEditingAutomation(auto);
    setStep("details");
    setIsCreateOpen(true);
  };

  const handleSubmit = () => {
    if (!name || !triggerType || !actionType) {
      toast({ title: "Preencha todos os campos obrigatórios", variant: "destructive" });
      return;
    }

    const payload = {
      name,
      description: description || null,
      triggerType,
      triggerConfig,
      actionType,
      actionConfig: { ...actionConfig, type: actionType },
      isActive,
    };

    if (editingAutomation) {
      updateMutation.mutate({ id: editingAutomation.id, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const canProceedFromTrigger = () => {
    if (!triggerType) return false;
    if (triggerType === "kanban_stage_change" && !triggerConfig.kanbanStageId) return false;
    if (triggerType === "job_status_change" && !triggerConfig.jobStatusKey) return false;
    if (triggerType === "application_status_change" && !triggerConfig.applicationStatus) return false;
    return true;
  };

  const canProceedFromAction = () => {
    if (!actionType) return false;
    if (actionType === "change_job_status" && !actionConfig.jobStatusId) return false;
    if (actionType === "move_to_kanban_stage" && !actionConfig.kanbanStageId) return false;
    if (actionType === "change_application_status" && !actionConfig.applicationStatus) return false;
    if (actionType === "send_notification" && !actionConfig.notificationRecipient) return false;
    if (actionType === "add_job_note" && !actionConfig.noteText) return false;
    return true;
  };

  const renderTriggerConfig = () => {
    switch (triggerType) {
      case "kanban_stage_change":
        return (
          <div className="space-y-3 mt-3">
            {kanbanBoards.length > 1 && (
              <div className="space-y-1.5">
                <Label className="text-xs">Quadro Kanban</Label>
                <Select value={triggerConfig.kanbanBoardId || selectedBoardId} onValueChange={(val) => setTriggerConfig({ ...triggerConfig, kanbanBoardId: val, kanbanStageId: "" })}>
                  <SelectTrigger data-testid="select-trigger-board"><SelectValue placeholder="Selecione o quadro" /></SelectTrigger>
                  <SelectContent>{kanbanBoards.map((b) => (<SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>))}</SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1.5">
              <Label className="text-xs">Etapa do Kanban *</Label>
              <Select value={triggerConfig.kanbanStageId || ""} onValueChange={(val) => setTriggerConfig({ ...triggerConfig, kanbanStageId: val, kanbanBoardId: triggerConfig.kanbanBoardId || selectedBoardId })}>
                <SelectTrigger data-testid="select-trigger-stage"><SelectValue placeholder="Selecione a etapa" /></SelectTrigger>
                <SelectContent>{kanbanStages.map((s) => (<SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>))}</SelectContent>
              </Select>
            </div>
          </div>
        );
      case "job_status_change":
        return (
          <div className="space-y-1.5 mt-3">
            <Label className="text-xs">Quando o status mudar para *</Label>
            <Select value={triggerConfig.jobStatusKey || ""} onValueChange={(val) => setTriggerConfig({ ...triggerConfig, jobStatusKey: val })}>
              <SelectTrigger data-testid="select-trigger-job-status"><SelectValue placeholder="Selecione o status" /></SelectTrigger>
              <SelectContent>
                {jobStatuses.map((s) => (
                  <SelectItem key={s.id} value={s.key}>
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color || "#6b7280" }} />
                      {s.label}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        );
      case "application_status_change":
        return (
          <div className="space-y-1.5 mt-3">
            <Label className="text-xs">Quando o status da candidatura mudar para *</Label>
            <Select value={triggerConfig.applicationStatus || ""} onValueChange={(val) => setTriggerConfig({ ...triggerConfig, applicationStatus: val })}>
              <SelectTrigger data-testid="select-trigger-app-status"><SelectValue placeholder="Selecione o status" /></SelectTrigger>
              <SelectContent>{APPLICATION_STATUSES.map((s) => (<SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>))}</SelectContent>
            </Select>
          </div>
        );
      default:
        return null;
    }
  };

  const renderActionConfig = () => {
    switch (actionType) {
      case "change_job_status":
        return (
          <div className="space-y-1.5 mt-3">
            <Label className="text-xs">Novo status da vaga *</Label>
            <Select value={actionConfig.jobStatusId || ""} onValueChange={(val) => setActionConfig({ ...actionConfig, jobStatusId: val })}>
              <SelectTrigger data-testid="select-action-job-status"><SelectValue placeholder="Selecione o status" /></SelectTrigger>
              <SelectContent>
                {jobStatuses.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color || "#6b7280" }} />
                      {s.label}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        );
      case "move_to_kanban_stage":
        return (
          <div className="space-y-3 mt-3">
            {kanbanBoards.length > 1 && (
              <div className="space-y-1.5">
                <Label className="text-xs">Quadro Kanban</Label>
                <Select value={actionConfig.kanbanBoardId || selectedBoardId} onValueChange={(val) => setActionConfig({ ...actionConfig, kanbanBoardId: val, kanbanStageId: "" })}>
                  <SelectTrigger data-testid="select-action-board"><SelectValue placeholder="Selecione o quadro" /></SelectTrigger>
                  <SelectContent>{kanbanBoards.map((b) => (<SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>))}</SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1.5">
              <Label className="text-xs">Mover para a etapa *</Label>
              <Select value={actionConfig.kanbanStageId || ""} onValueChange={(val) => setActionConfig({ ...actionConfig, kanbanStageId: val, kanbanBoardId: actionConfig.kanbanBoardId || selectedBoardId })}>
                <SelectTrigger data-testid="select-action-stage"><SelectValue placeholder="Selecione a etapa" /></SelectTrigger>
                <SelectContent>{kanbanStages.map((s) => (<SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>))}</SelectContent>
              </Select>
            </div>
          </div>
        );
      case "change_application_status":
        return (
          <div className="space-y-1.5 mt-3">
            <Label className="text-xs">Novo status da candidatura *</Label>
            <Select value={actionConfig.applicationStatus || ""} onValueChange={(val) => setActionConfig({ ...actionConfig, applicationStatus: val })}>
              <SelectTrigger data-testid="select-action-app-status"><SelectValue placeholder="Selecione o status" /></SelectTrigger>
              <SelectContent>{APPLICATION_STATUSES.map((s) => (<SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>))}</SelectContent>
            </Select>
          </div>
        );
      case "send_notification":
        return (
          <div className="space-y-3 mt-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Destinatário *</Label>
              <Select value={actionConfig.notificationRecipient || ""} onValueChange={(val) => setActionConfig({ ...actionConfig, notificationRecipient: val })}>
                <SelectTrigger data-testid="select-action-recipient"><SelectValue placeholder="Selecione o destinatário" /></SelectTrigger>
                <SelectContent>{NOTIFICATION_RECIPIENTS.map((r) => (<SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>))}</SelectContent>
              </Select>
            </div>
            {actionConfig.notificationRecipient === "custom_email" && (
              <div className="space-y-1.5">
                <Label className="text-xs">E-mail *</Label>
                <Input
                  type="email"
                  placeholder="email@exemplo.com"
                  value={actionConfig.customEmail || ""}
                  onChange={(e) => setActionConfig({ ...actionConfig, customEmail: e.target.value })}
                  data-testid="input-action-email"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label className="text-xs">Assunto do e-mail</Label>
              <Input
                placeholder="Ex: Candidato movido para nova etapa"
                value={actionConfig.notificationSubject || ""}
                onChange={(e) => setActionConfig({ ...actionConfig, notificationSubject: e.target.value })}
                data-testid="input-action-subject"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Mensagem</Label>
              <Textarea
                placeholder="Mensagem do e-mail. Use {candidato}, {vaga}, {status}, {etapa} como variáveis."
                value={actionConfig.notificationMessage || ""}
                onChange={(e) => setActionConfig({ ...actionConfig, notificationMessage: e.target.value })}
                data-testid="input-action-message"
                rows={3}
              />
            </div>
          </div>
        );
      case "add_job_note":
        return (
          <div className="space-y-1.5 mt-3">
            <Label className="text-xs">Texto da observação *</Label>
            <Textarea
              placeholder="Ex: Candidato foi movido automaticamente para etapa de admissão. Use {candidato}, {vaga}, {status}, {etapa} como variáveis."
              value={actionConfig.noteText || ""}
              onChange={(e) => setActionConfig({ ...actionConfig, noteText: e.target.value })}
              data-testid="input-action-note"
              rows={3}
            />
          </div>
        );
      default:
        return null;
    }
  };

  const getTriggerSummary = (type: string, config: TriggerConfig): string => {
    switch (type) {
      case "kanban_stage_change": {
        const stage = kanbanStages.find(s => s.id === config.kanbanStageId);
        return stage ? `Kanban → ${stage.name}` : "Kanban → etapa";
      }
      case "kanban_any_stage_change":
        return "Qualquer movimentação Kanban";
      case "job_status_change": {
        const status = jobStatuses.find(s => s.key === config.jobStatusKey);
        return status ? `Vaga → ${status.label}` : "Vaga → status";
      }
      case "job_created":
        return "Nova vaga criada";
      case "job_positions_filled":
        return "Posições preenchidas";
      case "application_created":
        return "Candidato vinculado";
      case "application_status_change": {
        const appStatus = APPLICATION_STATUSES.find(s => s.value === config.applicationStatus);
        return appStatus ? `Candidatura → ${appStatus.label}` : "Candidatura → status";
      }
      case "candidate_created":
        return "Novo candidato";
      case "approval_completed":
        return "Aprovação concluída";
      case "approval_rejected":
        return "Vaga reprovada";
      case "interview_scheduled":
        return "Entrevista agendada";
      default:
        return getTriggerLabel(type);
    }
  };

  const getActionSummary = (type: string, config: ActionConfig): string => {
    switch (type) {
      case "change_job_status": {
        const status = jobStatuses.find(s => s.id === config.jobStatusId);
        return status ? `Status → ${status.label}` : "Alterar status";
      }
      case "move_to_kanban_stage": {
        const stage = kanbanStages.find(s => s.id === config.kanbanStageId);
        return stage ? `Kanban → ${stage.name}` : "Mover no Kanban";
      }
      case "change_application_status": {
        const appStatus = APPLICATION_STATUSES.find(s => s.value === config.applicationStatus);
        return appStatus ? `Candidatura → ${appStatus.label}` : "Alterar candidatura";
      }
      case "publish_job":
        return "Publicar vaga";
      case "unpublish_job":
        return "Despublicar vaga";
      case "send_notification":
        return "Enviar notificação";
      case "add_job_note":
        return "Adicionar observação";
      default:
        return getActionLabel(type);
    }
  };

  const getActionStatusColor = (type: string, config: ActionConfig): string => {
    if (type === "change_job_status") {
      const status = jobStatuses.find(s => s.id === config.jobStatusId);
      return status?.color || "#6b7280";
    }
    return "#6b7280";
  };

  return (
    <div className="p-6 space-y-6" data-testid="automations-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2" data-testid="text-page-title">
            <Zap className="h-6 w-6 text-yellow-500" />
            Automações
          </h1>
          <p className="text-muted-foreground mt-1">
            Configure regras automáticas para ações no sistema. Combine gatilhos e ações para automatizar fluxos de trabalho.
          </p>
        </div>
        <Button onClick={() => { resetForm(); setIsCreateOpen(true); }} data-testid="button-create-automation">
          <Plus className="h-4 w-4 mr-2" />
          Nova Automação
        </Button>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader><div className="h-5 bg-muted rounded w-3/4" /><div className="h-4 bg-muted rounded w-1/2 mt-2" /></CardHeader>
              <CardContent><div className="h-20 bg-muted rounded" /></CardContent>
            </Card>
          ))}
        </div>
      ) : automations.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <div className="bg-yellow-50 dark:bg-yellow-900/20 rounded-full p-4 mb-4">
              <Zap className="h-10 w-10 text-yellow-500" />
            </div>
            <h3 className="text-lg font-medium mb-2">Nenhuma automação configurada</h3>
            <p className="text-muted-foreground text-center max-w-lg mb-6">
              Crie regras automáticas como: quando um candidato for movido no Kanban, alterar o status da vaga; quando uma vaga for aprovada, publicar no portal; quando todas as posições forem preenchidas, concluir a vaga.
            </p>
            <div className="flex flex-wrap gap-2 justify-center mb-6 max-w-md">
              <Badge variant="outline" className="text-xs">Kanban → Status da Vaga</Badge>
              <Badge variant="outline" className="text-xs">Aprovação → Publicar Vaga</Badge>
              <Badge variant="outline" className="text-xs">Candidato → Notificação</Badge>
              <Badge variant="outline" className="text-xs">Status → Mover Kanban</Badge>
            </div>
            <Button onClick={() => { resetForm(); setIsCreateOpen(true); }} data-testid="button-create-first-automation">
              <Plus className="h-4 w-4 mr-2" />
              Criar Primeira Automação
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {automations.map((auto) => {
            const tc = auto.triggerConfig as TriggerConfig;
            const ac = auto.actionConfig as ActionConfig;
            const TriggerIconComp = getTriggerIcon(auto.triggerType);
            const ActionIconComp = getActionIcon(auto.actionType);
            return (
              <Card key={auto.id} className={`transition-all hover:shadow-md ${!auto.isActive ? 'opacity-60' : ''}`} data-testid={`card-automation-${auto.id}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2 pr-2">
                      <Zap className={`h-4 w-4 flex-shrink-0 ${auto.isActive ? 'text-yellow-500' : 'text-muted-foreground'}`} />
                      <span className="truncate">{auto.name}</span>
                    </CardTitle>
                    <Switch
                      checked={auto.isActive ?? false}
                      onCheckedChange={(checked) => toggleMutation.mutate({ id: auto.id, isActive: checked })}
                      data-testid={`switch-toggle-${auto.id}`}
                    />
                  </div>
                  {auto.description && (
                    <CardDescription className="text-xs line-clamp-2">{auto.description}</CardDescription>
                  )}
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="rounded-md border p-3 space-y-2 bg-muted/20">
                    <div className="flex items-center gap-2">
                      <TriggerIconComp className="h-3.5 w-3.5 text-blue-500 flex-shrink-0" />
                      <span className="text-xs font-medium text-muted-foreground">QUANDO</span>
                    </div>
                    <Badge variant="outline" className="bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 text-xs">
                      {getTriggerSummary(auto.triggerType, tc)}
                    </Badge>

                    <div className="flex justify-center">
                      <ArrowDown className="h-3 w-3 text-muted-foreground" />
                    </div>

                    <div className="flex items-center gap-2">
                      <ActionIconComp className="h-3.5 w-3.5 text-green-500 flex-shrink-0" />
                      <span className="text-xs font-medium text-muted-foreground">ENTÃO</span>
                    </div>
                    <Badge
                      variant="outline"
                      className="text-xs"
                      style={{
                        backgroundColor: `${getActionStatusColor(auto.actionType, ac)}15`,
                        color: getActionStatusColor(auto.actionType, ac),
                        borderColor: `${getActionStatusColor(auto.actionType, ac)}40`,
                      }}
                    >
                      {getActionSummary(auto.actionType, ac)}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Play className="h-3 w-3" />
                      {auto.executionCount || 0}x
                    </span>
                    {auto.lastExecutedAt && (
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {new Date(auto.lastExecutedAt).toLocaleDateString("pt-BR")}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t">
                    <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => openEdit(auto)} data-testid={`button-edit-${auto.id}`}>
                      <Edit className="h-3 w-3 mr-1" /> Editar
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs text-destructive hover:text-destructive"
                      onClick={() => { if (confirm("Tem certeza que deseja excluir esta automação?")) deleteMutation.mutate(auto.id); }}
                      data-testid={`button-delete-${auto.id}`}
                    >
                      <Trash2 className="h-3 w-3 mr-1" /> Excluir
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={isCreateOpen} onOpenChange={(open) => { if (!open) resetForm(); }}>
        <DialogContent className="sm:max-w-xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle data-testid="text-dialog-title">
              {editingAutomation ? "Editar Automação" : "Nova Automação"}
            </DialogTitle>
            <DialogDescription>
              {step === "trigger" && "Passo 1 de 3: Escolha o evento que dispara esta automação"}
              {step === "action" && "Passo 2 de 3: Escolha a ação que será executada"}
              {step === "details" && "Passo 3 de 3: Defina o nome e detalhes da automação"}
            </DialogDescription>
          </DialogHeader>

          <div className="flex items-center gap-2 px-1 mb-2">
            <div className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${step === "trigger" ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" : triggerType ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" : "bg-muted text-muted-foreground"}`}>
              <Zap className="h-3 w-3" /> Gatilho
            </div>
            <ArrowRight className="h-3 w-3 text-muted-foreground" />
            <div className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${step === "action" ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" : actionType ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" : "bg-muted text-muted-foreground"}`}>
              <Settings2 className="h-3 w-3" /> Ação
            </div>
            <ArrowRight className="h-3 w-3 text-muted-foreground" />
            <div className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${step === "details" ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" : name ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" : "bg-muted text-muted-foreground"}`}>
              <FileText className="h-3 w-3" /> Detalhes
            </div>
          </div>

          <ScrollArea className="flex-1 overflow-auto pr-2" style={{ maxHeight: "55vh" }}>
            {step === "trigger" && (
              <div className="space-y-4">
                {TRIGGER_TYPES.map((category) => {
                  const CatIcon = category.icon;
                  return (
                    <div key={category.category}>
                      <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5">
                        <CatIcon className="h-3.5 w-3.5" />
                        {category.category}
                      </h4>
                      <div className="space-y-1.5">
                        {category.items.map((item) => (
                          <div
                            key={item.value}
                            className={`p-3 rounded-lg border cursor-pointer transition-all hover:border-primary/50 hover:bg-accent/50 ${triggerType === item.value ? 'border-primary bg-primary/5 ring-1 ring-primary/20' : 'border-border'}`}
                            onClick={() => { setTriggerType(item.value); setTriggerConfig({}); }}
                            data-testid={`trigger-option-${item.value}`}
                          >
                            <div className="flex items-start gap-3">
                              <div className={`w-4 h-4 rounded-full border-2 mt-0.5 flex-shrink-0 flex items-center justify-center ${triggerType === item.value ? 'border-primary' : 'border-muted-foreground/30'}`}>
                                {triggerType === item.value && <div className="w-2 h-2 rounded-full bg-primary" />}
                              </div>
                              <div>
                                <p className="text-sm font-medium">{item.label}</p>
                                <p className="text-xs text-muted-foreground mt-0.5">{item.description}</p>
                              </div>
                            </div>
                            {triggerType === item.value && renderTriggerConfig()}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {step === "action" && (
              <div className="space-y-4">
                <div className="rounded-md border p-2.5 bg-muted/30 mb-3">
                  <div className="flex items-center gap-2 text-xs">
                    <Zap className="h-3.5 w-3.5 text-yellow-500" />
                    <span className="font-medium">Gatilho:</span>
                    <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                      {getTriggerSummary(triggerType, triggerConfig)}
                    </Badge>
                  </div>
                </div>

                {ACTION_TYPES.map((category) => {
                  const CatIcon = category.icon;
                  return (
                    <div key={category.category}>
                      <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5">
                        <CatIcon className="h-3.5 w-3.5" />
                        {category.category}
                      </h4>
                      <div className="space-y-1.5">
                        {category.items.map((item) => (
                          <div
                            key={item.value}
                            className={`p-3 rounded-lg border cursor-pointer transition-all hover:border-primary/50 hover:bg-accent/50 ${actionType === item.value ? 'border-primary bg-primary/5 ring-1 ring-primary/20' : 'border-border'}`}
                            onClick={() => { setActionType(item.value); setActionConfig({ type: item.value }); }}
                            data-testid={`action-option-${item.value}`}
                          >
                            <div className="flex items-start gap-3">
                              <div className={`w-4 h-4 rounded-full border-2 mt-0.5 flex-shrink-0 flex items-center justify-center ${actionType === item.value ? 'border-primary' : 'border-muted-foreground/30'}`}>
                                {actionType === item.value && <div className="w-2 h-2 rounded-full bg-primary" />}
                              </div>
                              <div>
                                <p className="text-sm font-medium">{item.label}</p>
                                <p className="text-xs text-muted-foreground mt-0.5">{item.description}</p>
                              </div>
                            </div>
                            {actionType === item.value && renderActionConfig()}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {step === "details" && (
              <div className="space-y-4">
                <div className="rounded-md border p-3 bg-muted/30 space-y-2">
                  <div className="flex items-center gap-2 text-xs">
                    <Zap className="h-3.5 w-3.5 text-yellow-500" />
                    <span className="font-medium">Gatilho:</span>
                    <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                      {getTriggerSummary(triggerType, triggerConfig)}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <ArrowRight className="h-3.5 w-3.5 text-green-500" />
                    <span className="font-medium">Ação:</span>
                    <Badge variant="outline" className="text-xs bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-300">
                      {getActionSummary(actionType, actionConfig)}
                    </Badge>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="auto-name">Nome da automação *</Label>
                  <Input
                    id="auto-name"
                    placeholder="Ex: Candidato em admissão → Vaga em DP"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    data-testid="input-automation-name"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="auto-desc">Descrição</Label>
                  <Textarea
                    id="auto-desc"
                    placeholder="Descreva o objetivo desta automação..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    data-testid="input-automation-description"
                    rows={2}
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg border">
                  <div>
                    <p className="text-sm font-medium">Ativar automação</p>
                    <p className="text-xs text-muted-foreground">A automação será executada automaticamente quando ativada</p>
                  </div>
                  <Switch checked={isActive} onCheckedChange={setIsActive} data-testid="switch-active" />
                </div>
              </div>
            )}
          </ScrollArea>

          <DialogFooter className="mt-4 flex-row gap-2">
            {step !== "trigger" && (
              <Button
                variant="outline"
                onClick={() => setStep(step === "details" ? "action" : "trigger")}
                data-testid="button-back"
              >
                Voltar
              </Button>
            )}
            <div className="flex-1" />
            <Button variant="outline" onClick={resetForm} data-testid="button-cancel">
              Cancelar
            </Button>
            {step === "trigger" && (
              <Button
                onClick={() => setStep("action")}
                disabled={!canProceedFromTrigger()}
                data-testid="button-next-trigger"
              >
                Próximo
              </Button>
            )}
            {step === "action" && (
              <Button
                onClick={() => setStep("details")}
                disabled={!canProceedFromAction()}
                data-testid="button-next-action"
              >
                Próximo
              </Button>
            )}
            {step === "details" && (
              <Button
                onClick={handleSubmit}
                disabled={!name || createMutation.isPending || updateMutation.isPending}
                data-testid="button-save-automation"
              >
                {(createMutation.isPending || updateMutation.isPending) ? "Salvando..." : editingAutomation ? "Salvar" : "Criar Automação"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
