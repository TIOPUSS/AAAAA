import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { JobWithDetails } from "@shared/schema";
import { getJobDisplayId } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  CheckCircle, Clock, UserCheck, XCircle, StickyNote, Calendar, User, 
  FileText, Briefcase, MapPin, Phone, CreditCard, Cake, Paperclip, 
  ExternalLink, Plus, X, Pencil, Info, Users, Mail, ChevronRight
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useState, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";

interface JobNote {
  id: string;
  jobId: string;
  content: string;
  createdBy: string;
  createdAt: string;
  createdByName: string;
}

interface JobDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  jobId?: string;
  onEditJob?: (job: any) => void;
}

type TabType = 'about' | 'timeline' | 'candidates' | 'info' | 'admission';

export default function JobDetailsModal({ isOpen, onClose, jobId, onEditJob }: JobDetailsModalProps) {
  const [activeTab, setActiveTab] = useState<TabType>('about');
  const [isAddingNote, setIsAddingNote] = useState(false);
  const [newNoteText, setNewNoteText] = useState("");
  const [isEditingAdmission, setIsEditingAdmission] = useState(false);
  const [admissionDate, setAdmissionDate] = useState("");
  const [hiredCandidateId, setHiredCandidateId] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: job, isLoading } = useQuery<any>({
    queryKey: [`/api/jobs/${jobId}`],
    enabled: !!jobId && isOpen,
  });

  const { data: applications = [] } = useQuery<any[]>({
    queryKey: [`/api/applications/job/${jobId}`],
    enabled: !!jobId && isOpen,
  });

  const { data: statusHistory = [] } = useQuery<any[]>({
    queryKey: [`/api/jobs/${jobId}/status-history`],
    enabled: !!jobId && isOpen,
  });

  const { data: jobNotes = [] } = useQuery<JobNote[]>({
    queryKey: [`/api/jobs/${jobId}/notes`],
    enabled: !!jobId && isOpen,
  });

  const { user: currentUser } = useAuth();

  const { data: kanbanBoards = [] } = useQuery<any[]>({
    queryKey: [`/api/kanban-boards`],
    enabled: isOpen,
  });

  const defaultBoard = kanbanBoards.find((b: any) => b.isDefault);

  const { data: kanbanStages = [] } = useQuery<any[]>({
    queryKey: [`/api/kanban-boards/${defaultBoard?.id}/stages`],
    enabled: isOpen && !!defaultBoard,
  });

  const { data: jobStatuses = [] } = useQuery<any[]>({
    queryKey: [`/api/job-statuses`],
    enabled: isOpen,
  });

  const { data: attachments = [] } = useQuery<any[]>({
    queryKey: [`/api/jobs/${jobId}/attachments`],
    enabled: !!jobId && isOpen,
  });

  const canAddNotes = currentUser?.role && ['admin', 'super_admin', 'hr_manager', 'recruiter'].includes(currentUser.role);
  const isAdmin = currentUser?.role && ['admin', 'super_admin'].includes(currentUser.role);

  const getKanbanStageName = (stageId: string) => {
    const stage = kanbanStages.find((s: any) => s.id === stageId);
    return stage?.name || 'Sem estágio';
  };

  const addNoteMutation = useMutation({
    mutationFn: async (content: string) => {
      await apiRequest("POST", `/api/jobs/${jobId}/notes`, { content });
    },
    onSuccess: async () => {
      toast({
        title: "Nota adicionada",
        description: "A nota foi adicionada com sucesso",
      });
      await queryClient.refetchQueries({ queryKey: [`/api/jobs/${jobId}/notes`] });
      setNewNoteText("");
      setIsAddingNote(false);
    },
    onError: (error: any) => {
      console.error("Error adding note:", error);
      toast({
        title: "Erro",
        description: error?.message || "Falha ao adicionar a nota",
        variant: "destructive",
      });
    }
  });

  const updateAdmissionMutation = useMutation({
    mutationFn: async ({ admissionDate, hiredCandidateId }: { admissionDate: string; hiredCandidateId: string }) => {
      const response = await apiRequest("PATCH", `/api/jobs/${jobId}/admission`, {
        admissionDate,
        hiredCandidateId,
      });
      return response.json();
    },
    onSuccess: async () => {
      toast({
        title: "Dados de Admissão Salvos",
        description: "Os dados de admissão foram salvos com sucesso",
      });
      await queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      await queryClient.refetchQueries({ queryKey: [`/api/jobs/${jobId}`] });
      setIsEditingAdmission(false);
    },
    onError: (error) => {
      console.error("Error updating admission data:", error);
      toast({
        title: "Erro",
        description: "Falha ao salvar dados de admissão",
        variant: "destructive",
      });
    }
  });

  const handleAddNote = () => {
    if (newNoteText.trim()) {
      addNoteMutation.mutate(newNoteText.trim());
    }
  };

  const handleCancelAddNote = () => {
    setNewNoteText("");
    setIsAddingNote(false);
  };

  const handleSaveAdmission = () => {
    if (!admissionDate || !hiredCandidateId) {
      toast({
        title: "Erro",
        description: "Selecione a data de admissão e o candidato contratado",
        variant: "destructive",
      });
      return;
    }
    updateAdmissionMutation.mutate({ admissionDate, hiredCandidateId });
  };

  const handleCancelAdmission = () => {
    setAdmissionDate(job?.admissionDate || "");
    setHiredCandidateId(job?.hiredCandidateId || "");
    setIsEditingAdmission(false);
  };

  const handleEditAdmission = () => {
    setAdmissionDate(job?.admissionDate?.split('T')[0] || "");
    setHiredCandidateId(job?.hiredCandidateId || "");
    setIsEditingAdmission(true);
  };

  const formatDateTime = (date: string | Date) => {
    return new Date(date).toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatDate = (date: string | Date) => {
    return new Date(date).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  };

  const getStatusLabel = (statusId: string) => {
    const statusObj = jobStatuses.find((s: any) => s.id === statusId);
    return statusObj?.label || statusId;
  };

  const getStatusColor = (status: string) => {
    const statusLower = status?.toLowerCase();
    if (statusLower === 'aberto') return 'bg-blue-500';
    if (statusLower === 'em_andamento' || statusLower === 'em andamento') return 'bg-yellow-500';
    if (statusLower === 'fechada' || statusLower === 'concluida') return 'bg-green-500';
    if (statusLower === 'cancelada') return 'bg-red-500';
    if (statusLower === 'pendente') return 'bg-orange-500';
    return 'bg-slate-500';
  };

  const getStatusBgColor = (status: string) => {
    const statusLower = status?.toLowerCase();
    if (statusLower === 'aberto') return 'bg-blue-500/10 text-blue-600 border-blue-500/20';
    if (statusLower === 'em_andamento' || statusLower === 'em andamento') return 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20';
    if (statusLower === 'fechada' || statusLower === 'concluida') return 'bg-green-500/10 text-green-600 border-green-500/20';
    if (statusLower === 'cancelada') return 'bg-red-500/10 text-red-600 border-red-500/20';
    if (statusLower === 'pendente') return 'bg-orange-500/10 text-orange-600 border-orange-500/20';
    return 'bg-slate-500/10 text-slate-600 border-slate-500/20';
  };

  const slaInfo = useMemo(() => {
    if (!job) return null;
    
    const startDate = job.approvedAt || job.createdAt;
    if (!startDate) return null;
    
    const start = new Date(startDate);
    const now = new Date();
    const diffTime = now.getTime() - start.getTime();
    const daysElapsed = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    
    const slaDays = job.slaDays || 15;
    const daysRemaining = Math.max(0, slaDays - daysElapsed);
    const progress = Math.min(100, (daysElapsed / slaDays) * 100);
    
    return {
      daysElapsed,
      slaDays,
      daysRemaining,
      progress,
      isOverdue: daysElapsed > slaDays
    };
  }, [job]);

  const candidatesCount = applications.length;
  const newCandidatesToday = applications.filter((app: any) => {
    const today = new Date().toDateString();
    return new Date(app.createdAt).toDateString() === today;
  }).length;

  const tabs: { id: TabType; label: string }[] = [
    { id: 'about', label: 'Sobre a vaga' },
    { id: 'timeline', label: 'Timeline' },
    { id: 'candidates', label: 'Candidatos' },
    { id: 'info', label: 'Informações Extras' },
    { id: 'admission', label: 'Admissão' },
  ];

  const [timelinePage, setTimelinePage] = useState(0);
  const TIMELINE_PAGE_SIZE = 5;

  // Helper to safely parse date
  const safeParseDate = (dateValue: any): Date | null => {
    if (!dateValue) return null;
    const date = new Date(dateValue);
    return isNaN(date.getTime()) ? null : date;
  };

  // Helper to get user display name (ignores UUIDs)
  const getUserDisplayName = (user: any): string => {
    if (!user) return '';
    // If it's a string that looks like a UUID, return empty
    if (typeof user === 'string') {
      // UUID pattern check
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user)) {
        return '';
      }
      return user;
    }
    if (user.firstName) {
      return user.lastName && user.lastName !== user.firstName 
        ? `${user.firstName} ${user.lastName}` 
        : user.firstName;
    }
    return user.email || user.name || '';
  };

  // Unified timeline events combining all occurrences
  const allTimelineEvents = useMemo(() => {
    if (!job) return [];
    
    const events: Array<{
      id: string;
      type: 'created' | 'approved' | 'status_change' | 'recruiter_assigned' | 'candidate_added' | 'edited' | 'closed' | 'note_added';
      date: Date;
      title: string;
      description?: string;
      user?: string;
      details?: any;
    }> = [];
    
    // Job created
    const createdDate = safeParseDate(job.createdAt);
    if (createdDate) {
      const creatorName = getUserDisplayName(job.creator) || getUserDisplayName(job.recruiter) || '';
      events.push({
        id: 'created',
        type: 'created',
        date: createdDate,
        title: 'Vaga criada',
        user: creatorName || undefined,
      });
    }
    
    // Job approved
    const approvedDate = safeParseDate(job.approvedAt);
    if (approvedDate) {
      const approverName = getUserDisplayName(job.approver) || '';
      events.push({
        id: 'approved',
        type: 'approved',
        date: approvedDate,
        title: 'Vaga aprovada',
        user: approverName || undefined,
      });
    }
    
    // Job closed
    const closedDate = safeParseDate(job.closingDate);
    if (closedDate) {
      events.push({
        id: 'closed',
        type: 'closed',
        date: closedDate,
        title: 'Vaga fechada',
      });
    }
    
    // Recruiter assigned
    if (job.recruiter && job.recruiterId) {
      const recruiterName = getUserDisplayName(job.recruiter);
      const recruiterDate = safeParseDate(job.updatedAt) || safeParseDate(job.createdAt);
      if (recruiterDate && recruiterName) {
        events.push({
          id: 'recruiter-' + job.recruiterId,
          type: 'recruiter_assigned',
          date: recruiterDate,
          title: 'Recrutador atribuído',
          description: recruiterName,
        });
      }
    }
    
    // Status history
    statusHistory.forEach((history: any) => {
      const historyDate = safeParseDate(history.changedAt);
      if (historyDate) {
        const userName = history.changerName || getUserDisplayName(history.changedBy) || '';
        events.push({
          id: 'status-' + history.id,
          type: 'status_change',
          date: historyDate,
          title: `Status alterado para "${getStatusLabel(history.newStatus)}"`,
          description: history.previousStatus 
            ? `De "${getStatusLabel(history.previousStatus)}" para "${getStatusLabel(history.newStatus)}"`
            : undefined,
          user: userName || undefined,
          details: history.reason || history.notes || undefined,
        });
      }
    });
    
    // Approval history - cada etapa de aprovação
    if (job.approvalHistory && Array.isArray(job.approvalHistory)) {
      job.approvalHistory.forEach((approval: any) => {
        const approvalDate = safeParseDate(approval.approvedAt);
        if (approvalDate && approval.status === 'approved') {
          const approverName = approval.approver1FirstName 
            ? `${approval.approver1FirstName} ${approval.approver1LastName || ''}`.trim()
            : '';
          events.push({
            id: 'approval-step-' + approval.id,
            type: 'approved',
            date: approvalDate,
            title: `Etapa "${approval.stepName}" aprovada`,
            user: approverName || undefined,
            details: approval.comments,
          });
        }
        // Second approver if exists
        const approval2Date = safeParseDate(approval.approvedAt2);
        if (approval2Date && approval.approvedBy2) {
          const approver2Name = approval.approver2FirstName 
            ? `${approval.approver2FirstName} ${approval.approver2LastName || ''}`.trim()
            : '';
          events.push({
            id: 'approval-step2-' + approval.id,
            type: 'approved',
            date: approval2Date,
            title: `Etapa "${approval.stepName}" aprovada (2º aprovador)`,
            user: approver2Name || undefined,
          });
        }
      });
    }
    
    // Candidates added
    applications.forEach((app: any) => {
      const appDate = safeParseDate(app.createdAt);
      if (appDate) {
        const candidateName = app.candidate?.name || app.candidateName || 'Candidato';
        events.push({
          id: 'candidate-' + app.id,
          type: 'candidate_added',
          date: appDate,
          title: 'Candidato inscrito',
          description: candidateName,
        });
      }
    });

    // Notes added
    jobNotes.forEach((note: any) => {
      const noteDate = safeParseDate(note.createdAt);
      if (noteDate) {
        events.push({
          id: 'note-' + note.id,
          type: 'note_added',
          date: noteDate,
          title: 'Nota adicionada',
          description: note.content?.length > 80 ? note.content.substring(0, 80) + '...' : note.content,
          user: note.createdByName || undefined,
        });
      }
    });
    
    // Sort by date (most recent first), filter out any with invalid dates
    events.sort((a, b) => b.date.getTime() - a.date.getTime());
    
    return events;
  }, [job, statusHistory, applications, jobNotes]);

  // Paginated events
  const paginatedEvents = useMemo(() => {
    const start = timelinePage * TIMELINE_PAGE_SIZE;
    return allTimelineEvents.slice(start, start + TIMELINE_PAGE_SIZE);
  }, [allTimelineEvents, timelinePage]);

  const totalTimelinePages = Math.ceil(allTimelineEvents.length / TIMELINE_PAGE_SIZE);

  const getEventIcon = (type: string) => {
    switch (type) {
      case 'created': return <Plus className="w-4 h-4 text-white" />;
      case 'approved': return <CheckCircle className="w-4 h-4 text-white" />;
      case 'status_change': return <Clock className="w-4 h-4 text-white" />;
      case 'recruiter_assigned': return <UserCheck className="w-4 h-4 text-white" />;
      case 'candidate_added': return <Users className="w-4 h-4 text-white" />;
      case 'closed': return <XCircle className="w-4 h-4 text-white" />;
      case 'note_added': return <StickyNote className="w-4 h-4 text-white" />;
      default: return <Info className="w-4 h-4 text-white" />;
    }
  };

  const getEventColor = (type: string) => {
    switch (type) {
      case 'created': return 'bg-blue-500';
      case 'approved': return 'bg-green-500';
      case 'status_change': return 'bg-amber-500';
      case 'recruiter_assigned': return 'bg-purple-500';
      case 'candidate_added': return 'bg-emerald-500';
      case 'closed': return 'bg-slate-500';
      case 'note_added': return 'bg-yellow-500';
      default: return 'bg-slate-400';
    }
  };

  const handleEditClick = () => {
    if (onEditJob && job) {
      onClose();
      onEditJob(job);
    }
  };

  const creatorName = job?.creator 
    ? (job.creator.firstName && job.creator.lastName 
        ? (job.creator.firstName === job.creator.lastName 
            ? job.creator.firstName 
            : `${job.creator.firstName} ${job.creator.lastName}`)
        : job.creator.email)
    : 'Sistema';

  const managerName = job?.manager 
    ? (job.manager.firstName && job.manager.lastName 
        ? (job.manager.firstName === job.manager.lastName 
            ? job.manager.firstName 
            : `${job.manager.firstName} ${job.manager.lastName}`)
        : job.manager.email)
    : null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-hidden p-0 gap-0 border-slate-200 dark:border-slate-800">
        {isLoading ? (
          <div className="p-8 space-y-4">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : job ? (
          <div className="flex flex-col h-full max-h-[90vh]">
            {/* Header */}
            <header className="px-8 py-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                  <Briefcase className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-slate-800 dark:text-white">
                    Detalhes da Vaga <span className="text-primary">{getJobDisplayId(job)}</span>
                  </h1>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Publicado em {formatDate(job.createdAt)} • Por {creatorName}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 mr-6">
                {isAdmin && onEditJob && (
                  <Button 
                    onClick={handleEditClick}
                    className="flex items-center gap-2 bg-primary text-white font-medium hover:bg-primary/90 shadow-lg shadow-primary/20"
                  >
                    <Pencil className="w-4 h-4" />
                    Editar Vaga
                  </Button>
                )}
              </div>
            </header>

            {/* Tabs Navigation */}
            <div className="px-8 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
              <nav className="flex gap-8">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`py-4 border-b-2 font-medium text-sm transition-all ${
                      activeTab === tab.id
                        ? 'border-primary text-primary font-semibold'
                        : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </nav>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-8 grid grid-cols-12 gap-6 bg-slate-50 dark:bg-slate-950/50">
              {/* Main Content - Left Side */}
              <div className="col-span-12 lg:col-span-8 space-y-6">
                {activeTab === 'about' && (
                  <>
                    {/* Informações Básicas */}
                    <section className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                      <div className="flex items-center gap-2 mb-6 text-slate-800 dark:text-slate-100">
                        <Info className="w-5 h-5 text-primary" />
                        <h2 className="text-lg font-bold">Informações Básicas</h2>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-y-6 gap-x-4">
                        <div>
                          <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Profissão</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                            {job.profession?.name || job.title || 'Não informado'}
                          </p>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Empresa</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                            {job.company?.name || 'Não informado'}
                          </p>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Cliente</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                            {job.client?.name || 'Não informado'}
                          </p>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Divisão</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                            {job.division?.name || 'Não informado'}
                          </p>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Departamento</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                            {job.department || 'Não informado'}
                          </p>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Localização</label>
                          <div className="flex items-center gap-1 mt-1">
                            <MapPin className="w-4 h-4 text-slate-400" />
                            <p className="text-slate-700 dark:text-slate-200 font-medium">
                              {job.location || 'Não informado'}
                            </p>
                          </div>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Tipo de Vaga</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                            {job.jobType === 'produtiva' ? 'Produtiva (faturar)' : job.jobType === 'improdutiva' ? 'Improdutiva (sem faturar)' : 'Não informado'}
                          </p>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Tipo de Contrato</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                            {job.contractType === 'clt' ? 'CLT' : 
                             job.contractType === 'pj' ? 'PJ' : 
                             job.contractType === 'freelancer' ? 'Freelancer' : 
                             job.contractType === 'estagio' ? 'Estágio' : 
                             job.contractType === 'temporario' ? 'Temporário' : 
                             job.contractType === 'intermitente' ? 'Intermitente' : 
                             job.contractType === 'aprendiz' ? 'Aprendiz' : 
                             job.contractType || 'Não informado'}
                          </p>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Qtd. de Vagas</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                            {job.vacancyQuantity || 1}
                          </p>
                        </div>
                      </div>
                    </section>

                    {/* Motivo da Abertura e Datas */}
                    <section className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                      <div className="flex items-center gap-2 mb-6 text-slate-800 dark:text-slate-100">
                        <Calendar className="w-5 h-5 text-amber-500" />
                        <h2 className="text-lg font-bold">Motivo e Datas</h2>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-y-6 gap-x-4">
                        <div className="md:col-span-2">
                          <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Motivo da Abertura</label>
                          <div className="mt-1">
                            {job.openingReason === 'substituicao' ? (
                              <span className="inline-flex items-center gap-2 px-3 py-1.5 bg-orange-50 text-orange-700 text-sm font-medium rounded-full border border-orange-200">
                                <span className="w-2 h-2 rounded-full bg-orange-500"></span>
                                Substituição
                              </span>
                            ) : job.openingReason === 'aumento_quadro' ? (
                              <span className="inline-flex items-center gap-2 px-3 py-1.5 bg-green-50 text-green-700 text-sm font-medium rounded-full border border-green-200">
                                <span className="w-2 h-2 rounded-full bg-green-500"></span>
                                Aumento de Quadro
                              </span>
                            ) : (
                              <span className="text-slate-500">Não informado</span>
                            )}
                          </div>
                        </div>
                        {job.openingReason === 'substituicao' && job.replacementEmployeeName && (
                          <div className="md:col-span-2">
                            <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Colaborador Substituído</label>
                            <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                              {job.replacementEmployeeName}
                            </p>
                          </div>
                        )}
                        {job.openingReason === 'substituicao' && job.terminationDate && (
                          <div>
                            <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Data de Desligamento</label>
                            <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                              {new Date(job.terminationDate).toLocaleDateString('pt-BR')}
                            </p>
                          </div>
                        )}
                        {job.openingReason === 'substituicao' && job.terminationReasonName && (
                          <div>
                            <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Motivo do Desligamento</label>
                            <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                              {job.terminationReasonName}
                            </p>
                          </div>
                        )}
                        <div>
                          <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Data de Abertura</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                            {job.openingDate ? new Date(job.openingDate).toLocaleDateString('pt-BR') : 'Não informado'}
                          </p>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Data de Início Prevista</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                            {job.startDate ? new Date(job.startDate).toLocaleDateString('pt-BR') : 'Não informado'}
                          </p>
                        </div>
                      </div>
                    </section>

                    {/* Perfil do Candidato */}
                    <section className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                      <div className="flex items-center gap-2 mb-6 text-slate-800 dark:text-slate-100">
                        <User className="w-5 h-5 text-violet-500" />
                        <h2 className="text-lg font-bold">Perfil do Candidato</h2>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-y-6 gap-x-4">
                        <div>
                          <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Gênero</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                            {job.gender === 'masculino' ? 'Masculino' : 
                             job.gender === 'feminino' ? 'Feminino' : 
                             job.gender === 'indiferente' ? 'Indiferente' : 'Não informado'}
                          </p>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Faixa Etária</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                            {job.ageRangeMin && job.ageRangeMax 
                              ? `${job.ageRangeMin} a ${job.ageRangeMax} anos`
                              : job.ageRangeMin 
                                ? `Mínimo ${job.ageRangeMin} anos`
                                : job.ageRangeMax 
                                  ? `Máximo ${job.ageRangeMax} anos`
                                  : 'Não informado'}
                          </p>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Tempo de Experiência</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                            {job.experienceTime || 'Não informado'}
                          </p>
                        </div>
                      </div>
                    </section>

                    {/* Recrutador e Gestor */}
                    <section className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                      <div className="flex items-center gap-2 mb-6 text-slate-800 dark:text-slate-100">
                        <Users className="w-5 h-5 text-blue-500" />
                        <h2 className="text-lg font-bold">Responsáveis</h2>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-y-6 gap-x-4">
                        <div>
                          <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Recrutador</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                            {job.recruiter 
                              ? (job.recruiter.firstName 
                                  ? `${job.recruiter.firstName}${job.recruiter.lastName ? ' ' + job.recruiter.lastName : ''}`
                                  : job.recruiter.email)
                              : 'Não atribuído'}
                          </p>
                        </div>
                        <div>
                          <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Gestor</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                            {job.manager 
                              ? (job.manager.firstName 
                                  ? `${job.manager.firstName}${job.manager.lastName ? ' ' + job.manager.lastName : ''}`
                                  : job.manager.email)
                              : 'Não atribuído'}
                          </p>
                        </div>
                      </div>
                    </section>

                    {/* Descrição e Requisitos */}
                    <section className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                      <div className="flex items-center gap-2 mb-6 text-slate-800 dark:text-slate-100">
                        <FileText className="w-5 h-5 text-purple-500" />
                        <h2 className="text-lg font-bold">Descrição e Requisitos</h2>
                      </div>
                      <div className="prose prose-slate dark:prose-invert max-w-none">
                        {job.description && (
                          <div className="mb-6">
                            <h3 className="text-base font-semibold mb-2">Responsabilidades</h3>
                            <div className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                              {job.description.split('\n').map((line: string, i: number) => (
                                <div key={i} className="flex items-start gap-2 mb-1">
                                  {line.trim() && (
                                    <>
                                      <span className="text-slate-400 mt-1">•</span>
                                      <span>{line.trim()}</span>
                                    </>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        {job.requirements && (
                          <div>
                            <h3 className="text-base font-semibold mb-2">Requisitos Necessários</h3>
                            <div className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                              {job.requirements.split('\n').map((line: string, i: number) => (
                                <div key={i} className="flex items-start gap-2 mb-1">
                                  {line.trim() && (
                                    <>
                                      <span className="text-slate-400 mt-1">•</span>
                                      <span>{line.trim()}</span>
                                    </>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        {!job.description && !job.requirements && (
                          <p className="text-slate-400 italic">Nenhuma descrição ou requisito informado.</p>
                        )}
                      </div>
                    </section>

                    {/* Centro de Custo */}
                    {(job.costCenter || job.workPosition) && (
                      <section className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <div className="flex items-center gap-2 mb-6 text-slate-800 dark:text-slate-100">
                          <Briefcase className="w-5 h-5 text-green-500" />
                          <h2 className="text-lg font-bold">Centro de Custo</h2>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {job.costCenter?.code && (
                            <div>
                              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Código</label>
                              <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">{job.costCenter.code}</p>
                            </div>
                          )}
                          {job.costCenter?.name && (
                            <div>
                              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Nome</label>
                              <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">{job.costCenter.name}</p>
                            </div>
                          )}
                          {job.workPosition && (
                            <div className="md:col-span-2">
                              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Posto de Trabalho</label>
                              <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">{job.workPosition}</p>
                            </div>
                          )}
                        </div>
                      </section>
                    )}

                    {/* Horário e Salário */}
                    <section className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                      <div className="flex items-center gap-2 mb-6 text-slate-800 dark:text-slate-100">
                        <Clock className="w-5 h-5 text-orange-500" />
                        <h2 className="text-lg font-bold">Horário e Remuneração</h2>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {job.workScale && (
                          <div>
                            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Escala</label>
                            <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">{job.workScale.name}</p>
                          </div>
                        )}
                        {job.workHours && (
                          <div>
                            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Horário</label>
                            <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">{job.workHours}</p>
                          </div>
                        )}
                        <div>
                          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Faixa Salarial</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                            {job.salaryMin && job.salaryMax 
                              ? `R$ ${Number(job.salaryMin).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} - R$ ${Number(job.salaryMax).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                              : job.salaryMin 
                                ? `R$ ${Number(job.salaryMin).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                                : 'Não informado'}
                          </p>
                        </div>
                        {job.bonus && (
                          <div>
                            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Gratificação</label>
                            <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                              R$ {Number(job.bonus).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </p>
                          </div>
                        )}
                        {job.salaryMin && (
                          <div className="p-3 bg-primary/10 rounded-lg border border-primary/20">
                            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Salário Total (Base + Gratificação)</label>
                            <p className="text-primary font-bold mt-1">
                              R$ {(Number(job.salaryMin) + Number(job.bonus || 0)).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                              {job.salaryMax && ` - R$ ${(Number(job.salaryMax) + Number(job.bonus || 0)).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
                            </p>
                          </div>
                        )}
                      </div>
                    </section>

                    {/* Benefícios */}
                    <section className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                      <div className="flex items-center gap-2 mb-6 text-slate-800 dark:text-slate-100">
                        <CreditCard className="w-5 h-5 text-cyan-500" />
                        <h2 className="text-lg font-bold">Benefícios</h2>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {job.hasMealVoucher && (
                          <span className="px-3 py-1.5 bg-emerald-50 text-emerald-700 text-sm font-medium rounded-full border border-emerald-200">
                            Vale Refeição {job.mealVoucherValue && `(R$ ${Number(job.mealVoucherValue).toLocaleString('pt-BR', { minimumFractionDigits: 2 })})`}
                          </span>
                        )}
                        {job.hasFoodVoucher && (
                          <span className="px-3 py-1.5 bg-emerald-50 text-emerald-700 text-sm font-medium rounded-full border border-emerald-200">
                            Vale Alimentação {job.foodVoucherValue && `(R$ ${Number(job.foodVoucherValue).toLocaleString('pt-BR', { minimumFractionDigits: 2 })})`}
                          </span>
                        )}
                        {job.hasTransportVoucher && (
                          <span className="px-3 py-1.5 bg-emerald-50 text-emerald-700 text-sm font-medium rounded-full border border-emerald-200">
                            Vale Transporte {job.transportVoucherValue && `(R$ ${Number(job.transportVoucherValue).toLocaleString('pt-BR', { minimumFractionDigits: 2 })})`}
                          </span>
                        )}
                        {job.hasBasicBasketVA && (
                          <span className="px-3 py-1.5 bg-emerald-50 text-emerald-700 text-sm font-medium rounded-full border border-emerald-200">
                            Cesta Básica VA {job.basicBasketVAValue && `(R$ ${Number(job.basicBasketVAValue).toLocaleString('pt-BR', { minimumFractionDigits: 2 })})`}
                          </span>
                        )}
                        {job.hasHealthInsurance && (
                          <span className="px-3 py-1.5 bg-blue-50 text-blue-700 text-sm font-medium rounded-full border border-blue-200">
                            Plano de Saúde
                          </span>
                        )}
                        {job.hasDentalPlan && (
                          <span className="px-3 py-1.5 bg-blue-50 text-blue-700 text-sm font-medium rounded-full border border-blue-200">
                            Plano Odontológico
                          </span>
                        )}
                        {job.hasLifeInsurance && (
                          <span className="px-3 py-1.5 bg-purple-50 text-purple-700 text-sm font-medium rounded-full border border-purple-200">
                            Seguro de Vida
                          </span>
                        )}
                        {job.hasChartered && (
                          <span className="px-3 py-1.5 bg-indigo-50 text-indigo-700 text-sm font-medium rounded-full border border-indigo-200">
                            Fretado
                          </span>
                        )}
                        {job.hasOnSiteMeal && (
                          <span className="px-3 py-1.5 bg-amber-50 text-amber-700 text-sm font-medium rounded-full border border-amber-200">
                            Refeição no Local
                          </span>
                        )}
                        {job.hasHazardPay && (
                          <span className="px-3 py-1.5 bg-orange-50 text-orange-700 text-sm font-medium rounded-full border border-orange-200">
                            Periculosidade
                          </span>
                        )}
                        {(job.hasUnhealthyPay || (job.unhealthinessLevel && job.unhealthinessLevel !== 'nao')) && (
                          <span className="px-3 py-1.5 bg-orange-50 text-orange-700 text-sm font-medium rounded-full border border-orange-200">
                            Insalubridade ({job.unhealthinessLevel || job.unhealthyPayPercentage || '20'}%)
                          </span>
                        )}
                        {!job.hasMealVoucher && !job.hasFoodVoucher && !job.hasTransportVoucher && 
                         !job.hasHealthInsurance && !job.hasDentalPlan && !job.hasLifeInsurance && 
                         !job.hasHazardPay && !job.hasUnhealthyPay && !job.hasChartered && 
                         !job.hasOnSiteMeal && !job.hasBasicBasketVA && 
                         (!job.unhealthinessLevel || job.unhealthinessLevel === 'nao') && (
                          <span className="text-slate-400 italic">Nenhum benefício informado</span>
                        )}
                      </div>
                    </section>

                    {/* Especificações */}
                    {job.specifications && (
                      <section className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <div className="flex items-center gap-2 mb-6 text-slate-800 dark:text-slate-100">
                          <FileText className="w-5 h-5 text-pink-500" />
                          <h2 className="text-lg font-bold">Especificações da Vaga</h2>
                        </div>
                        <div className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                          {job.specifications}
                        </div>
                      </section>
                    )}
                  </>
                )}

                {activeTab === 'timeline' && (
                  <section className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                    <div className="flex items-center justify-between mb-6">
                      <div className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
                        <Clock className="w-5 h-5 text-primary" />
                        <h2 className="text-lg font-bold">Timeline Completa</h2>
                      </div>
                      <span className="text-sm text-slate-500">{allTimelineEvents.length} ocorrências</span>
                    </div>

                    {/* Resumo das Datas */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6 p-4 bg-slate-50 dark:bg-slate-800 rounded-lg">
                      <div className="text-center p-3 border-r border-slate-200 dark:border-slate-700">
                        <p className="text-xs font-semibold text-slate-400 uppercase mb-1">Criado em</p>
                        <p className="text-lg font-bold text-slate-700 dark:text-slate-200">
                          {safeParseDate(job.createdAt)?.toLocaleDateString('pt-BR') || '-'}
                        </p>
                        {(() => {
                          const name = job.createdByName || getUserDisplayName(job.createdBy);
                          return name ? (
                            <p className="text-xs text-slate-500 mt-1">Por: {name}</p>
                          ) : null;
                        })()}
                      </div>
                      <div className="text-center p-3 border-r border-slate-200 dark:border-slate-700">
                        <p className="text-xs font-semibold text-slate-400 uppercase mb-1">Aprovado em</p>
                        <p className="text-lg font-bold text-green-600 dark:text-green-400">
                          {safeParseDate(job.approvedAt)?.toLocaleDateString('pt-BR') || '-'}
                        </p>
                        {(() => {
                          if (!job.approvedAt) return null;
                          const name = job.approvedByName || getUserDisplayName(job.approvedBy);
                          return name ? (
                            <p className="text-xs text-green-600 mt-1">Por: {name}</p>
                          ) : null;
                        })()}
                      </div>
                      <div className="text-center p-3">
                        <p className="text-xs font-semibold text-slate-400 uppercase mb-1">Dias em Aberto</p>
                        <p className="text-lg font-bold text-primary">
                          {(() => {
                            const created = safeParseDate(job.createdAt);
                            if (!created) return '-';
                            return Math.floor((new Date().getTime() - created.getTime()) / (1000 * 60 * 60 * 24));
                          })()}
                        </p>
                      </div>
                    </div>

                    {/* Timeline Events */}
                    {allTimelineEvents.length > 0 ? (
                      <>
                        <div className="relative">
                          <div className="absolute left-[18px] top-0 bottom-0 w-0.5 bg-gradient-to-b from-primary/50 via-slate-200 to-slate-200 dark:via-slate-700 dark:to-slate-700"></div>
                          <div className="space-y-4">
                            {paginatedEvents.map((event, index) => (
                              <div key={event.id} className="relative pl-12">
                                <div className={`absolute left-2 w-8 h-8 rounded-full border-2 border-white dark:border-slate-900 shadow-md flex items-center justify-center ${getEventColor(event.type)}`}>
                                  {getEventIcon(event.type)}
                                </div>
                                <div className={`p-4 rounded-xl border transition-all ${
                                  index === 0 && timelinePage === 0
                                    ? 'bg-primary/5 border-primary/20 shadow-sm' 
                                    : 'bg-slate-50 dark:bg-slate-800 border-slate-100 dark:border-slate-700'
                                }`}>
                                  <div className="flex items-start justify-between gap-4">
                                    <div className="flex-1">
                                      <div className="flex items-center gap-2 mb-1">
                                        <span className={`font-semibold ${index === 0 && timelinePage === 0 ? 'text-primary' : 'text-slate-800 dark:text-slate-200'}`}>
                                          {event.title}
                                        </span>
                                        {index === 0 && timelinePage === 0 && (
                                          <span className="px-2 py-0.5 text-xs font-medium bg-primary text-white rounded-full">Mais recente</span>
                                        )}
                                      </div>
                                      {event.description && (
                                        <p className="text-sm text-slate-500">{event.description}</p>
                                      )}
                                      {event.user && (
                                        <p className="text-sm text-slate-500 mt-1 flex items-center gap-1">
                                          <User className="w-3 h-3" /> {event.user}
                                        </p>
                                      )}
                                      {event.details && (
                                        <div className="mt-2 p-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-100 dark:border-slate-700">
                                          <p className="text-sm text-slate-600 dark:text-slate-400 italic">
                                            "{event.details}"
                                          </p>
                                        </div>
                                      )}
                                    </div>
                                    <div className="text-right shrink-0">
                                      <p className="text-xs font-medium text-slate-500">
                                        {event.date.toLocaleDateString('pt-BR')}
                                      </p>
                                      <p className="text-xs text-slate-400">
                                        {event.date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Pagination */}
                        {totalTimelinePages > 1 && (
                          <div className="flex items-center justify-between mt-6 pt-4 border-t border-slate-200 dark:border-slate-700">
                            <span className="text-sm text-slate-500">
                              Mostrando {timelinePage * TIMELINE_PAGE_SIZE + 1} - {Math.min((timelinePage + 1) * TIMELINE_PAGE_SIZE, allTimelineEvents.length)} de {allTimelineEvents.length}
                            </span>
                            <div className="flex gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setTimelinePage(p => Math.max(0, p - 1))}
                                disabled={timelinePage === 0}
                              >
                                Anterior
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setTimelinePage(p => Math.min(totalTimelinePages - 1, p + 1))}
                                disabled={timelinePage >= totalTimelinePages - 1}
                              >
                                Próximo
                              </Button>
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="text-center py-8 text-slate-400">
                        <Clock className="w-12 h-12 mx-auto mb-3 opacity-50" />
                        <p className="italic">Nenhuma ocorrência registrada.</p>
                      </div>
                    )}
                  </section>
                )}

                {activeTab === 'candidates' && (
                  <section className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                    <div className="flex items-center justify-between mb-6">
                      <div className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
                        <Users className="w-5 h-5 text-primary" />
                        <h2 className="text-lg font-bold">Candidatos ({candidatesCount})</h2>
                      </div>
                    </div>
                    {applications.length > 0 ? (
                      <div className="space-y-3">
                        {applications.map((app: any) => (
                          <div key={app.id} className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800 rounded-lg">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                                <User className="w-5 h-5 text-primary" />
                              </div>
                              <div>
                                <p className="font-medium text-slate-800 dark:text-slate-200">
                                  {app.candidate?.name || 'Candidato'}
                                </p>
                                <p className="text-sm text-slate-500">{app.candidate?.email}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`px-3 py-1 text-xs font-medium rounded-full ${
                                app.status === 'approved' ? 'bg-green-100 text-green-700' :
                                app.status === 'rejected' ? 'bg-red-100 text-red-700' :
                                'bg-slate-100 text-slate-700'
                              }`}>
                                {getKanbanStageName(app.kanbanStageId)}
                              </span>
                              <ChevronRight className="w-4 h-4 text-slate-400" />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-slate-400 italic">Nenhum candidato inscrito ainda.</p>
                    )}
                  </section>
                )}

                {activeTab === 'info' && (
                  <>
                    {/* Requisitos Especiais */}
                    <section className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                      <div className="flex items-center gap-2 mb-6 text-slate-800 dark:text-slate-100">
                        <FileText className="w-5 h-5 text-primary" />
                        <h2 className="text-lg font-bold">Requisitos Especiais</h2>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg">
                          <label className="text-xs font-semibold text-slate-400 uppercase">NR (Norma Regulamentadora)</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                            {job.hasNR ? (
                              <span className="text-green-600">Sim - {Array.isArray(job.nrTypes) ? job.nrTypes.join(', ') : job.nrTypes || 'Não especificado'}</span>
                            ) : (
                              <span className="text-slate-500">Não</span>
                            )}
                          </p>
                        </div>
                        <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg">
                          <label className="text-xs font-semibold text-slate-400 uppercase">CNH</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                            {job.requiresCNH ? (
                              <span className="text-green-600">Sim - {Array.isArray(job.cnhCategories) ? job.cnhCategories.join(', ') : job.cnhCategories || 'Não especificado'}</span>
                            ) : (
                              <span className="text-slate-500">Não</span>
                            )}
                          </p>
                        </div>
                        <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg">
                          <label className="text-xs font-semibold text-slate-400 uppercase">Curso/Formação</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                            {job.requiresCourse ? (
                              <span className="text-green-600">Sim - {job.courseDescription || 'Não especificado'}</span>
                            ) : (
                              <span className="text-slate-500">Não</span>
                            )}
                          </p>
                        </div>
                      </div>
                    </section>

                    {/* Anexos */}
                    <section className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                      <div className="flex items-center gap-2 mb-6 text-slate-800 dark:text-slate-100">
                        <Paperclip className="w-5 h-5 text-primary" />
                        <h2 className="text-lg font-bold">Anexos</h2>
                      </div>
                      {attachments.length > 0 ? (
                        <div className="space-y-2">
                          {attachments.map((att: any) => (
                            <a
                              key={att.id}
                              href={att.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                            >
                              <Paperclip className="w-4 h-4 text-slate-400" />
                              <span className="text-sm font-medium text-slate-700 dark:text-slate-200 flex-1">
                                {att.fileName}
                              </span>
                              <ExternalLink className="w-4 h-4 text-slate-400" />
                            </a>
                          ))}
                        </div>
                      ) : (
                        <p className="text-slate-400 italic">Nenhum anexo.</p>
                      )}
                    </section>

                    {/* Notas */}
                    <section className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                      <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
                          <StickyNote className="w-5 h-5 text-yellow-500" />
                          <h2 className="text-lg font-bold">Notas</h2>
                        </div>
                        {canAddNotes && !isAddingNote && (
                          <Button size="sm" variant="outline" onClick={() => setIsAddingNote(true)}>
                            <Plus className="w-4 h-4 mr-1" /> Adicionar Nota
                          </Button>
                        )}
                      </div>
                      
                      {isAddingNote && (
                        <div className="mb-4 p-4 bg-slate-50 dark:bg-slate-800 rounded-lg">
                          <Textarea
                            placeholder="Digite sua nota..."
                            value={newNoteText}
                            onChange={(e) => setNewNoteText(e.target.value)}
                            className="mb-3"
                          />
                          <div className="flex gap-2">
                            <Button size="sm" onClick={handleAddNote} disabled={addNoteMutation.isPending}>
                              Salvar
                            </Button>
                            <Button size="sm" variant="outline" onClick={handleCancelAddNote}>
                              Cancelar
                            </Button>
                          </div>
                        </div>
                      )}

                      {jobNotes.length > 0 ? (
                        <div className="space-y-3">
                          {jobNotes.map((note) => (
                            <div key={note.id} className="p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-100 dark:border-yellow-800/50">
                              <p className="text-slate-700 dark:text-slate-200">{note.content}</p>
                              <div className="flex items-center gap-2 mt-2 text-xs text-slate-500">
                                <span>{note.createdByName}</span>
                                <span>•</span>
                                <span>{formatDateTime(note.createdAt)}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-slate-400 italic">Nenhuma nota.</p>
                      )}
                    </section>
                  </>
                )}

                {activeTab === 'admission' && (
                  <section className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                    <div className="flex items-center justify-between mb-6">
                      <div className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
                        <UserCheck className="w-5 h-5 text-green-500" />
                        <h2 className="text-lg font-bold">Dados de Admissão</h2>
                      </div>
                      {isAdmin && !isEditingAdmission && (
                        <Button size="sm" variant="outline" onClick={handleEditAdmission}>
                          <Pencil className="w-4 h-4 mr-1" /> Editar
                        </Button>
                      )}
                    </div>

                    {isEditingAdmission ? (
                      <div className="space-y-4">
                        <div>
                          <label className="text-sm font-medium mb-1 block">Data de Admissão</label>
                          <Input
                            type="date"
                            value={admissionDate}
                            onChange={(e) => setAdmissionDate(e.target.value)}
                          />
                        </div>
                        <div>
                          <label className="text-sm font-medium mb-1 block">Candidato Contratado</label>
                          <Select value={hiredCandidateId} onValueChange={setHiredCandidateId}>
                            <SelectTrigger>
                              <SelectValue placeholder="Selecione o candidato" />
                            </SelectTrigger>
                            <SelectContent>
                              {applications.map((app: any) => (
                                <SelectItem key={app.candidateId} value={app.candidateId}>
                                  {app.candidate?.name || 'Candidato'}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="flex gap-2">
                          <Button onClick={handleSaveAdmission} disabled={updateAdmissionMutation.isPending}>
                            Salvar
                          </Button>
                          <Button variant="outline" onClick={handleCancelAdmission}>
                            Cancelar
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg">
                          <label className="text-xs font-semibold text-slate-400 uppercase">Data de Admissão</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                            {job.admissionDate ? new Date(job.admissionDate).toLocaleDateString('pt-BR') : 'Não definida'}
                          </p>
                        </div>
                        <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg">
                          <label className="text-xs font-semibold text-slate-400 uppercase">Candidato Contratado</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">
                            {job.hiredCandidate?.name || 'Não definido'}
                          </p>
                        </div>
                      </div>
                    )}
                  </section>
                )}

              </div>

              {/* Sidebar - Right Side */}
              <aside className="col-span-12 lg:col-span-4 space-y-6">
                {/* Status & Performance */}
                <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-4">
                    Status & Performance
                  </h3>
                  <div className="space-y-4">
                    {/* SLA Card */}
                    {slaInfo && (
                      <div className={`p-4 rounded-lg border ${slaInfo.isOverdue ? 'bg-red-50 dark:bg-red-900/20 border-red-100 dark:border-red-800/50' : 'bg-blue-50 dark:bg-blue-900/20 border-blue-100 dark:border-blue-800/50'}`}>
                        <div className="flex justify-between items-center mb-1">
                          <span className={`text-sm font-medium ${slaInfo.isOverdue ? 'text-red-700 dark:text-red-300' : 'text-blue-700 dark:text-blue-300'}`}>
                            SLA de Fechamento
                          </span>
                          <span className={`text-sm font-bold ${slaInfo.isOverdue ? 'text-red-800 dark:text-red-200' : 'text-blue-800 dark:text-blue-200'}`}>
                            {slaInfo.daysElapsed} / {slaInfo.slaDays} dias
                          </span>
                        </div>
                        <div className={`w-full h-2 rounded-full overflow-hidden ${slaInfo.isOverdue ? 'bg-red-200 dark:bg-red-800' : 'bg-blue-200 dark:bg-blue-800'}`}>
                          <div 
                            className={`h-full rounded-full ${slaInfo.isOverdue ? 'bg-red-500' : 'bg-blue-500'}`}
                            style={{ width: `${Math.min(100, slaInfo.progress)}%` }}
                          ></div>
                        </div>
                        <p className={`text-xs mt-2 ${slaInfo.isOverdue ? 'text-red-600/80 dark:text-red-400/80' : 'text-blue-600/80 dark:text-blue-400/80'}`}>
                          {slaInfo.isOverdue 
                            ? `Atrasado em ${slaInfo.daysElapsed - slaInfo.slaDays} dias`
                            : `Faltam ${slaInfo.daysRemaining} dias para o prazo limite`
                          }
                        </p>
                      </div>
                    )}

                    {/* Candidates Card */}
                    <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800/50">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold">
                          {candidatesCount}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-emerald-800 dark:text-emerald-200">Candidatos Inscritos</p>
                          <p className="text-xs text-emerald-600/80 dark:text-emerald-400/80">
                            {newCandidatesToday > 0 ? `${newCandidatesToday} novos hoje` : 'Nenhum novo hoje'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Status Badge */}
                    <div className="p-4 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Status Atual</span>
                      <span className={`px-3 py-1 text-xs font-bold rounded-full border flex items-center gap-1 ${getStatusBgColor(job.status)}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${getStatusColor(job.status)} animate-pulse`}></span>
                        {job.status === 'aberto' ? 'Aberto' : 
                         job.status === 'em_andamento' ? 'Em Andamento' :
                         job.status === 'fechada' ? 'Fechada' :
                         job.status === 'cancelada' ? 'Cancelada' :
                         job.status === 'pendente' ? 'Pendente' : job.status}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Detalhes da Contratação */}
                <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-4">
                    Detalhes da Contratação
                  </h3>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-500">Contrato</span>
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                        {job.contractType === 'clt' ? 'CLT' : 
                         job.contractType === 'pj' ? 'PJ' : 
                         job.contractType === 'freelancer' ? 'Freelancer' :
                         job.contractType === 'estagio' ? 'Estágio' :
                         job.contractType === 'temporario' ? 'Temporário' :
                         job.contractType === 'intermitente' ? 'Intermitente' :
                         job.contractType === 'aprendiz' ? 'Aprendiz' :
                         job.contractType === 'terceiro' ? 'Terceiro' : 'Não informado'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-500">Gênero</span>
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                        {job.gender === 'masculino' ? 'Masculino' : 
                         job.gender === 'feminino' ? 'Feminino' : 'Indiferente'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-500">Faixa Etária</span>
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                        {job.ageRangeMin && job.ageRangeMax 
                          ? `${job.ageRangeMin} - ${job.ageRangeMax} anos` 
                          : 'Não informado'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-500">Vagas Totais</span>
                      <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                        {String(job.vacancyQuantity || 1).padStart(2, '0')}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Gestor Responsável */}
                {managerName && (
                  <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                    <h3 className="text-sm font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-4">
                      Gestor Responsável
                    </h3>
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center overflow-hidden">
                        <User className="w-6 h-6 text-slate-500" />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{managerName}</p>
                        <p className="text-xs text-slate-500">Gestor de Divisão</p>
                      </div>
                      {job.manager?.email && (
                        <a 
                          href={`mailto:${job.manager.email}`}
                          className="p-2 text-primary hover:bg-primary/10 rounded-full transition-colors"
                        >
                          <Mail className="w-5 h-5" />
                        </a>
                      )}
                    </div>
                  </div>
                )}

                {/* Solicitante */}
                <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-4">
                    Solicitante
                  </h3>
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden">
                      <User className="w-6 h-6 text-primary" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{creatorName}</p>
                      <p className="text-xs text-slate-500">Criador da Vaga</p>
                    </div>
                    {job.creator?.email && (
                      <a 
                        href={`mailto:${job.creator.email}`}
                        className="p-2 text-primary hover:bg-primary/10 rounded-full transition-colors"
                      >
                        <Mail className="w-5 h-5" />
                      </a>
                    )}
                  </div>
                </div>
              </aside>
            </div>

            {/* Footer */}
            <footer className="px-8 py-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex justify-end gap-3">
              <Button variant="ghost" onClick={onClose}>
                Fechar
              </Button>
              <Button 
                className="bg-blue-500 hover:bg-blue-600 text-white shadow-md shadow-blue-500/20"
                onClick={() => setActiveTab('candidates')}
              >
                Visualizar Candidatos
              </Button>
            </footer>
          </div>
        ) : (
          <div className="p-8 text-center text-slate-500">
            Vaga não encontrada
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
