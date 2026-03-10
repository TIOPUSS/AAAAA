import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getJobDisplayId } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";

function parseDateLocal(dateValue: string | Date | null | undefined): Date | undefined {
  if (!dateValue) return undefined;
  const str = typeof dateValue === 'string' ? dateValue : dateValue.toISOString();
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return undefined;
  return new Date(parseInt(match[1]), parseInt(match[2]) - 1, parseInt(match[3]));
}
import TopBar from "@/components/TopBar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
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
import { PhoneInput } from "@/components/ui/phone-input";
import { CpfInput } from "@/components/ui/cpf-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { usePermissions } from "@/hooks/usePermissions";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Users, Mail, Phone, Briefcase, Clock, Plus, Filter, FileText, ChevronLeft, ChevronRight, IdCard, Calendar as CalendarIcon, Trash2, Pencil, Search, MoreHorizontal, Inbox, UserPlus, CheckCircle, Loader2, ArrowRightLeft, Copy, Check } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();
  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast({ title: `${label} copiado!`, description: value });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const el = document.createElement('textarea');
      el.value = value;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      toast({ title: `${label} copiado!`, description: value });
      setTimeout(() => setCopied(false), 2000);
    }
  };
  return (
    <button
      onClick={handleCopy}
      className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
      title={`Copiar ${label}`}
      data-testid={`button-copy-${label.toLowerCase()}`}
    >
      {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5 text-slate-400 hover:text-slate-600" />}
    </button>
  );
}

interface KanbanStage {
  id: string;
  kanbanBoardId: string;
  name: string;
  order: number;
  color: string;
  createdAt: string;
}

interface Candidate {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  cpf?: string | null;
  birthDate?: Date | string | null;
}

interface Application {
  id: string;
  jobId: string;
  candidateId: string;
  kanbanStageId: string;
  appliedAt: string;
  notes?: string;
  asoDate?: string | null;
  admissionDate?: string | null;
  integrationDate?: string | null;
  candidate?: Candidate;
  job?: {
    profession?: {
      name: string;
    };
    company?: {
      name: string;
    };
  };
}

const candidateFormSchema = z.object({
  candidateType: z.enum(["new", "existing"]),
  existingCandidateId: z.string().optional(),
  candidateName: z.string().optional(),
  candidateEmail: z.string().optional(),
  candidatePhone: z.string().optional(),
  candidateDocument: z.string().optional(),
  candidateBirthDate: z.string().optional(),
  jobId: z.string().min(1, "Vaga é obrigatória"),
}).refine((data) => {
  if (data.candidateType === "new") {
    return data.candidateName && data.candidateName.length >= 3 && 
           data.candidateEmail && data.candidateEmail.includes("@");
  }
  return data.existingCandidateId && data.existingCandidateId.length > 0;
}, {
  message: "Preencha os campos obrigatórios",
  path: ["candidateType"],
});

type CandidateFormData = z.infer<typeof candidateFormSchema>;

const stageFormSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório"),
  color: z.string().min(1, "Cor é obrigatória"),
});

type StageFormData = z.infer<typeof stageFormSchema>;

const editCandidateFormSchema = z.object({
  name: z.string().min(3, "Nome deve ter pelo menos 3 caracteres"),
  email: z.string().email("E-mail inválido"),
  phone: z.string().optional(),
  document: z.string().optional(),
  birthDate: z.string().optional(),
});

type EditCandidateFormData = z.infer<typeof editCandidateFormSchema>;

export default function Kanban() {
  const { toast } = useToast();
  const { user } = useAuth();
  const { canAccessKanban, canEditKanban, canAddCandidates, canMoveCandidates, canManageCandidates, isLoading: permissionsLoading } = usePermissions();
  const queryClient = useQueryClient();
  const [draggedItem, setDraggedItem] = useState<Application | null>(null);
  const [dragOverStage, setDragOverStage] = useState<string | null>(null);
  const [showCandidateModal, setShowCandidateModal] = useState(false);
  const [location, setLocation] = useLocation();
  const [selectedJobFilter, setSelectedJobFilter] = useState<string>("");
  const [jobSearchQuery, setJobSearchQuery] = useState<string>("");
  const [jobDropdownOpen, setJobDropdownOpen] = useState(false);
  const [jobSearchResults, setJobSearchResults] = useState<any[] | null>(null);
  const jobSearchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const jobDropdownRef = useRef<HTMLDivElement>(null);
  const [selectedApplication, setSelectedApplication] = useState<Application | null>(null);
  const [notes, setNotes] = useState("");
  const [showNotesReport, setShowNotesReport] = useState(false);
  const [showNewStageModal, setShowNewStageModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showEditCandidateModal, setShowEditCandidateModal] = useState(false);
  const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);
  const [editingStage, setEditingStage] = useState<KanbanStage | null>(null);
  const [editingStageName, setEditingStageName] = useState("");
  const [showEditStageModal, setShowEditStageModal] = useState(false);
  const [openCalendar, setOpenCalendar] = useState<'asoDate' | 'admissionDate' | 'integrationDate' | null>(null);

  const { data: applications = [], isLoading } = useQuery<Application[]>({
    queryKey: ["/api/applications", selectedJobFilter],
    enabled: !!selectedJobFilter,
    queryFn: async () => {
      const queryParams = new URLSearchParams();
      if (selectedJobFilter) {
        queryParams.set('jobId', selectedJobFilter);
      }
      const queryString = queryParams.toString();
      const applicationsUrl = `/api/applications${queryString ? `?${queryString}` : ''}`;
      
      const response = await fetch(applicationsUrl, { credentials: "include" });
      if (!response.ok) {
        throw new Error(`${response.status}: ${response.statusText}`);
      }
      return await response.json();
    },
  });

  const { data: orgSettings } = useQuery<{ kanbanCardFields: string[] | null; kanbanModalFields: string[] | null; kanbanRequiredFields: string[] | null }>({
    queryKey: ["/api/organization/settings"],
    queryFn: async () => {
      const res = await fetch("/api/organization/settings", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch settings");
      return res.json();
    },
  });
  const cardFields = orgSettings?.kanbanCardFields || ["candidate_name", "candidate_email", "job_status", "job_division", "job_cost_center", "application_notes", "application_time"];
  const showField = (key: string) => cardFields.includes(key);

  const allModalFieldKeys = ["candidate_name","candidate_email","candidate_phone","candidate_document","candidate_birth_date","candidate_city","candidate_desired_salary","job_status","job_company","job_client","job_division","job_cost_center","job_profession","job_location","job_purchase_order","job_sector","job_work_schedule","job_salary","job_benefits","application_notes","application_time","application_admission_date","application_status"];
  const modalFields = orgSettings?.kanbanModalFields || allModalFieldKeys;
  const showModalField = (key: string) => modalFields.includes(key);
  const requiredFields = orgSettings?.kanbanRequiredFields || [];
  const isFieldRequired = (key: string) => requiredFields.includes(key);

  const { data: customFields = [] } = useQuery<any[]>({
    queryKey: ["/api/kanban-custom-fields"],
  });

  const applicationIds = applications.map((a: any) => a.id);
  const { data: allCustomValues = [] } = useQuery<any[]>({
    queryKey: ["/api/applications/custom-values/bulk", applicationIds.join(",")],
    enabled: applicationIds.length > 0 && customFields.length > 0,
    queryFn: async () => {
      const res = await fetch(`/api/applications/custom-values/bulk?ids=${applicationIds.join(",")}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const getCustomValue = (applicationId: string, fieldId: string) => {
    return allCustomValues.find((v: any) => v.applicationId === applicationId && v.fieldId === fieldId)?.value || "";
  };

  const updateCustomValueMutation = useMutation({
    mutationFn: async ({ applicationId, fieldId, value }: { applicationId: string; fieldId: string; value: string }) => {
      const res = await apiRequest("PUT", `/api/applications/${applicationId}/custom-values/${fieldId}`, { value });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ predicate: (query) => {
        const key = query.queryKey;
        return Array.isArray(key) && key[0] === "/api/applications/custom-values/bulk";
      }});
    },
  });

  const { data: jobsData } = useQuery<any>({
    queryKey: ["/api/jobs", "kanban-all"],
    queryFn: async () => {
      const response = await fetch("/api/jobs?limit=1000", { credentials: "include" });
      if (!response.ok) throw new Error("Failed to fetch jobs");
      return response.json();
    },
  });
  
  // API returns {jobs: [...]} so extract the array
  const jobs = jobsData?.jobs || [];

  const handleJobSearch = useCallback((query: string) => {
    setJobSearchQuery(query);
    if (jobSearchTimeoutRef.current) clearTimeout(jobSearchTimeoutRef.current);
    if (!query || query.length < 2) {
      setJobSearchResults(null);
      return;
    }
    jobSearchTimeoutRef.current = setTimeout(async () => {
      try {
        const response = await fetch(`/api/jobs?limit=50&search=${encodeURIComponent(query)}`, { credentials: "include" });
        if (response.ok) {
          const data = await response.json();
          setJobSearchResults(data.jobs || []);
        }
      } catch {}
    }, 300);
  }, []);

  const { data: jobStatuses = [] } = useQuery<any[]>({
    queryKey: ["/api/job-statuses"],
  });

  // Fetch Kanban boards
  const { data: kanbanBoards = [] } = useQuery<any[]>({
    queryKey: ["/api/kanban-boards"],
  });

  // Get the selected job's kanban board, or use default
  const kanbanBoardsArray = Array.isArray(kanbanBoards) ? kanbanBoards : [];
  const selectedJob = jobs.find((job: any) => job.id === selectedJobFilter);
  const selectedJobKanbanId = selectedJob?.kanbanBoardId;
  const defaultKanban = kanbanBoardsArray.find((board) => board.isDefault) || kanbanBoardsArray[0];
  const activeKanbanId = selectedJobKanbanId || defaultKanban?.id;

  // Fetch stages for the job's Kanban board
  const { data: kanbanStages = [], isLoading: isLoadingStages } = useQuery<KanbanStage[]>({
    queryKey: ["/api/kanban-boards", activeKanbanId, "stages"],
    enabled: !!activeKanbanId,
  });

  const { data: candidates = [] } = useQuery<Candidate[]>({
    queryKey: ["/api/candidates"],
  });

  // Buscar blacklist de candidatos
  const { data: blacklistCandidates = [] } = useQuery<any[]>({
    queryKey: ["/api/blacklist-candidates"],
  });

  // Check permission and redirect if not allowed
  useEffect(() => {
    if (!permissionsLoading && !canAccessKanban()) {
      toast({
        title: "Acesso negado",
        description: "Você não tem permissão para acessar o Kanban.",
        variant: "destructive",
      });
      setLocation("/dashboard");
    }
  }, [permissionsLoading, canAccessKanban, setLocation, toast]);

  // Set job filter from URL or default to first job
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const jobIdFromUrl = urlParams.get('jobId');
    
    if (jobIdFromUrl) {
      setSelectedJobFilter(jobIdFromUrl);
    } else if (jobs.length > 0 && !selectedJobFilter) {
      setSelectedJobFilter(jobs[0].id);
    }
  }, [location, jobs]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (jobDropdownRef.current && !jobDropdownRef.current.contains(e.target as Node)) {
        setJobDropdownOpen(false);
        setJobSearchResults(null);
      }
    };
    if (jobDropdownOpen) {
      document.addEventListener('mousedown', handler);
    }
    return () => document.removeEventListener('mousedown', handler);
  }, [jobDropdownOpen]);

  const form = useForm<CandidateFormData>({
    resolver: zodResolver(candidateFormSchema),
    defaultValues: {
      candidateType: "new",
      existingCandidateId: "",
      candidateName: "",
      candidateEmail: "",
      candidatePhone: "",
      candidateDocument: "",
      candidateBirthDate: "",
      jobId: "",
    },
  });

  // Update form jobId when selectedJobFilter changes
  useEffect(() => {
    if (selectedJobFilter) {
      form.setValue("jobId", selectedJobFilter);
    }
  }, [selectedJobFilter, form]);

  const stageForm = useForm<StageFormData>({
    resolver: zodResolver(stageFormSchema),
    defaultValues: {
      name: "",
      color: "bg-blue-500",
    },
  });

  const createStageMutation = useMutation({
    mutationFn: async (data: StageFormData) => {
      if (!activeKanbanId) {
        throw new Error("Nenhum Kanban selecionado");
      }
      
      const nextOrder = kanbanStages.length > 0 ? Math.max(...kanbanStages.map(s => s.order)) + 1 : 1;
      
      const response = await apiRequest("POST", "/api/kanban-stages", {
        kanbanBoardId: activeKanbanId,
        name: data.name,
        color: data.color,
        order: nextOrder,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban-boards", activeKanbanId, "stages"] });
      toast({
        title: "Sucesso",
        description: "Nova etapa criada com sucesso!",
      });
      setShowNewStageModal(false);
      stageForm.reset();
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Erro ao criar nova etapa. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const reorderStageMutation = useMutation({
    mutationFn: async (stages: { id: string; order: number }[]) => {
      const response = await apiRequest("POST", "/api/kanban-stages/reorder", { stageUpdates: stages });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban-boards", activeKanbanId, "stages"] });
      toast({
        title: "Sucesso",
        description: "Etapas reorganizadas com sucesso!",
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Erro ao reorganizar etapas. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const createCandidateMutation = useMutation({
    mutationFn: async (data: CandidateFormData) => {
      let candidateId: string;

      if (data.candidateType === "new") {
        // Create a new candidate
        const candidateResponse = await apiRequest("POST", "/api/candidates", {
          name: data.candidateName!,
          email: data.candidateEmail!,
          phone: data.candidatePhone || "",
          document: data.candidateDocument || "",
          birthDate: data.candidateBirthDate ? new Date(data.candidateBirthDate).toISOString() : undefined,
        });
        const candidate = await candidateResponse.json();
        candidateId = candidate.id;
      } else {
        // Use existing candidate
        candidateId = data.existingCandidateId!;
      }
      
      // Create the application linking candidate to job
      // Use the first stage from the kanban board
      const firstStage = kanbanStages[0]?.id || "entrevista_inicial";
      const applicationResponse = await apiRequest("POST", "/api/applications", {
        jobId: data.jobId,
        candidateId: candidateId,
        kanbanStageId: firstStage,
      });
      return applicationResponse.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/applications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      toast({
        title: "Sucesso",
        description: "Candidato adicionado ao Kanban com sucesso!",
      });
      setShowCandidateModal(false);
      form.reset();
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Erro ao adicionar candidato. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const updateStageMutation = useMutation({
    mutationFn: async ({ id, stage }: { id: string; stage: string }) => {
      await apiRequest("PATCH", `/api/applications/${id}`, { kanbanStageId: stage });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/applications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      toast({
        title: "Sucesso",
        description: "Candidato movido para nova etapa!",
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Erro ao mover candidato. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const updateNotesMutation = useMutation({
    mutationFn: async ({ id, notes }: { id: string; notes: string }) => {
      console.log('[DEBUG] Saving notes:', { id, notesLength: notes.length, notes });
      await apiRequest("PATCH", `/api/applications/${id}`, { notes });
    },
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: ["/api/applications"] });
      
      if (selectedApplication && selectedApplication.id === variables.id) {
        setSelectedApplication({
          ...selectedApplication,
          notes: variables.notes
        });
      }
    },
    onSuccess: async (_data, variables) => {
      console.log('[DEBUG] Notes saved successfully:', { id: variables.id, notesLength: variables.notes.length });
      
      await queryClient.refetchQueries({ queryKey: ["/api/applications"] });
      
      toast({
        title: "Sucesso",
        description: "Comentários salvos!",
      });
    },
    onError: (_error, variables, _context) => {
      console.error('[DEBUG] Error saving notes:', { id: variables.id });
      toast({
        title: "Erro",
        description: "Erro ao salvar. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  // Mutation para atualizar datas da application (ASO, Admissão, Integração)
  const updateApplicationDatesMutation = useMutation({
    mutationFn: async ({ id, field, value, jobId }: { id: string; field: 'asoDate' | 'admissionDate' | 'integrationDate'; value: string | null; jobId?: string }) => {
      await apiRequest("PATCH", `/api/applications/${id}`, { [field]: value });
      if (field === 'admissionDate' && jobId) {
        await fetch(`/api/jobs/${jobId}/admission`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ admissionDate: value }),
          credentials: 'include',
        });
      }
    },
    onSuccess: async (_data, variables) => {
      await queryClient.refetchQueries({ queryKey: ["/api/applications"] });
      if (variables.field === 'admissionDate') {
        await queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      }
      
      if (selectedApplication && selectedApplication.id === variables.id) {
        setSelectedApplication({
          ...selectedApplication,
          [variables.field]: variables.value ? new Date(variables.value) : null
        });
      }
      
      toast({
        title: "Sucesso",
        description: "Data atualizada!",
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Erro ao salvar data. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const editCandidateForm = useForm<EditCandidateFormData>({
    resolver: zodResolver(editCandidateFormSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      document: "",
      birthDate: "",
    },
  });

  const updateCandidateMutation = useMutation({
    mutationFn: async (data: EditCandidateFormData & { id: string }) => {
      const response = await fetch(`/api/candidates/${data.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: data.name,
          email: data.email,
          phone: data.phone || null,
          document: data.document || null,
          birthDate: data.birthDate || null,
        }),
      });
      if (!response.ok) throw new Error("Failed to update candidate");
      return response.json();
    },
    onSuccess: (updatedCandidate, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/applications"] });
      queryClient.invalidateQueries({ queryKey: ["/api/candidates"] });
      
      if (selectedApplication?.candidate?.id === variables.id) {
        setSelectedApplication({
          ...selectedApplication,
          candidate: {
            ...selectedApplication.candidate,
            name: variables.name,
            email: variables.email,
            phone: variables.phone || null,
            cpf: variables.document || null,
            birthDate: variables.birthDate ? new Date(variables.birthDate) : null,
          }
        });
      }
      
      setShowEditCandidateModal(false);
      toast({
        title: "Sucesso",
        description: "Candidato atualizado com sucesso!",
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Erro ao atualizar candidato. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const handleOpenEditCandidate = () => {
    if (selectedApplication?.candidate) {
      const candidate = selectedApplication.candidate;
      editCandidateForm.reset({
        name: candidate.name || "",
        email: candidate.email || "",
        phone: candidate.phone || "",
        document: candidate.cpf || "",
        birthDate: candidate.birthDate ? new Date(candidate.birthDate).toISOString().split('T')[0] : "",
      });
      setShowEditCandidateModal(true);
    }
  };

  const onEditCandidateSubmit = (data: EditCandidateFormData) => {
    if (selectedApplication?.candidate?.id) {
      const missingRequired: string[] = [];
      const fieldLabels: Record<string, string> = {
        candidate_phone: "Telefone",
        candidate_document: "CPF",
        candidate_birth_date: "Data de Nascimento",
      };
      if (isFieldRequired("candidate_phone") && !data.phone?.trim()) missingRequired.push(fieldLabels.candidate_phone);
      if (isFieldRequired("candidate_document") && !data.document?.trim()) missingRequired.push(fieldLabels.candidate_document);
      if (isFieldRequired("candidate_birth_date") && !data.birthDate?.trim()) missingRequired.push(fieldLabels.candidate_birth_date);

      if (missingRequired.length > 0) {
        toast({
          title: "Campos obrigatórios",
          description: `Preencha: ${missingRequired.join(", ")}`,
          variant: "destructive",
        });
        return;
      }

      updateCandidateMutation.mutate({
        ...data,
        id: selectedApplication.candidate.id,
      });
    }
  };

  const deleteApplicationMutation = useMutation({
    mutationFn: async (applicationId: string) => {
      const response = await fetch(`/api/applications/${applicationId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to delete application");
    },
    onSuccess: async () => {
      await queryClient.refetchQueries({ queryKey: ["/api/applications", selectedJobFilter] });
      setShowDeleteConfirmModal(false);
      setShowDetailsModal(false);
      setSelectedApplication(null);
      toast({
        title: "Sucesso",
        description: "Candidatura removida com sucesso!",
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Erro ao remover candidatura. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const renameStageMutation = useMutation({
    mutationFn: async ({ stageId, name }: { stageId: string; name: string }) => {
      const response = await apiRequest("PATCH", `/api/kanban-stages/${stageId}`, { name });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban-boards", activeKanbanId, "stages"] });
      toast({
        title: "Sucesso",
        description: "Etapa renomeada com sucesso!",
      });
      setShowEditStageModal(false);
      setEditingStage(null);
      setEditingStageName("");
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Erro ao renomear etapa. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const deleteStageMutation = useMutation({
    mutationFn: async (stageId: string) => {
      await apiRequest("DELETE", `/api/kanban-stages/${stageId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/kanban-boards", activeKanbanId, "stages"] });
      toast({
        title: "Sucesso",
        description: "Etapa removida com sucesso!",
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Erro ao remover etapa. Verifique se não há candidatos nesta etapa.",
        variant: "destructive",
      });
    },
  });

  const handleDeleteApplication = () => {
    if (selectedApplication?.id) {
      deleteApplicationMutation.mutate(selectedApplication.id);
    }
  };

  const handleRenameStage = (stage: KanbanStage) => {
    setEditingStage(stage);
    setEditingStageName(stage.name);
    setShowEditStageModal(true);
  };

  const handleDeleteStage = (stage: KanbanStage) => {
    const stageApps = applications.filter(a => a.kanbanStageId === stage.id);
    if (stageApps.length > 0) {
      toast({
        title: "Não é possível excluir",
        description: `Esta etapa possui ${stageApps.length} candidato(s). Mova-os antes de excluir.`,
        variant: "destructive",
      });
      return;
    }
    if (window.confirm(`Tem certeza que deseja excluir a etapa "${stage.name}"?`)) {
      deleteStageMutation.mutate(stage.id);
    }
  };

  const handleDragStart = (application: Application) => {
    setDraggedItem(application);
  };

  const handleDragOver = (e: React.DragEvent, stageId: string) => {
    e.preventDefault();
    setDragOverStage(stageId);
  };

  const handleDragLeave = () => {
    setDragOverStage(null);
  };

  const handleDrop = (stageId: string) => {
    setDragOverStage(null);
    if (draggedItem && draggedItem.kanbanStageId !== stageId) {
      updateStageMutation.mutate({ id: draggedItem.id, stage: stageId });
    }
    setDraggedItem(null);
  };

  const getApplicationsByStage = (stageId: string, isFirstStage: boolean = false) => {
    return applications.filter((app) => {
      // Se o candidato tem kanbanStageId, verifica se corresponde
      if (app.kanbanStageId) {
        return app.kanbanStageId === stageId;
      }
      // Se não tem kanbanStageId (é null/undefined), mostra na primeira coluna
      return isFirstStage;
    });
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .substring(0, 2);
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "short",
    });
  };

  const onSubmit = (data: CandidateFormData) => {
    // Se for um novo candidato, verificar se o CPF está na blacklist
    if (data.candidateType === "new" && data.candidateDocument) {
      // Normalizar CPF removendo pontos e traços para comparação
      const normalizedCPF = data.candidateDocument.replace(/[.-]/g, '');
      
      // Verificar se existe na blacklist
      const isBlacklisted = blacklistCandidates.some((blacklisted: any) => {
        const blacklistedCPF = blacklisted.cpf.replace(/[.-]/g, '');
        return blacklistedCPF === normalizedCPF;
      });
      
      if (isBlacklisted) {
        toast({
          title: "Candidato Bloqueado",
          description: "Este candidato não pode ser cadastrado pois está na lista de banimento (blacklist). Verifique o motivo na aba de Configurações > Blacklist.",
          variant: "destructive",
        });
        return; // Bloquear o cadastro
      }
    }
    
    // Se não estiver na blacklist, prosseguir com o cadastro normalmente
    createCandidateMutation.mutate(data);
  };

  const handleOpenModal = (initialStage?: string) => {
    if (selectedJobFilter) {
      form.setValue("jobId", selectedJobFilter);
    }
    setShowCandidateModal(true);
  };

  const handleCloseModal = () => {
    setShowCandidateModal(false);
    form.reset();
  };

  const handleOpenDetails = (application: Application) => {
    setSelectedApplication(application);
    setNotes(""); // Campo de novo comentário sempre vazio
    setShowDetailsModal(true);
  };

  const handleMoveStageLeft = (currentIndex: number) => {
    if (currentIndex === 0) return; // Already at the start
    
    const newStages = [...kanbanStages];
    const temp = newStages[currentIndex - 1];
    newStages[currentIndex - 1] = newStages[currentIndex];
    newStages[currentIndex] = temp;
    
    const reorderedStages = newStages.map((stage, index) => ({
      id: stage.id,
      order: index + 1,
    }));
    
    reorderStageMutation.mutate(reorderedStages);
  };

  const handleMoveStageRight = (currentIndex: number) => {
    if (currentIndex === kanbanStages.length - 1) return; // Already at the end
    
    const newStages = [...kanbanStages];
    const temp = newStages[currentIndex + 1];
    newStages[currentIndex + 1] = newStages[currentIndex];
    newStages[currentIndex] = temp;
    
    const reorderedStages = newStages.map((stage, index) => ({
      id: stage.id,
      order: index + 1,
    }));
    
    reorderStageMutation.mutate(reorderedStages);
  };

  return (
    <>
      <TopBar 
        title="Kanban de Candidatos"
        showCreateButton={canAddCandidates(selectedJob?.status)}
        onCreateClick={handleOpenModal}
        createButtonText="Novo Candidato"
      />

      {/* Filter Bar - New Modern Style */}
      <div className="px-4 py-4 bg-slate-50/80 dark:bg-slate-900/50 flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 dark:border-slate-700">
        <div className="relative flex-1 max-w-lg group">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-slate-400 group-focus-within:text-primary" />
          </div>
          <input 
            className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-slate-800 dark:text-slate-200 placeholder-slate-400 shadow-sm"
            placeholder="Buscar candidato..."
            type="text"
          />
        </div>
        
        {jobs.length === 0 ? (
          <div className="text-sm text-slate-500">
            Nenhuma vaga cadastrada. Crie uma vaga primeiro para usar o Kanban.
          </div>
        ) : (
          <div className="relative" ref={jobDropdownRef}>
            <button
              type="button"
              onClick={() => { setJobDropdownOpen(!jobDropdownOpen); setJobSearchQuery(""); }}
              className="flex items-center justify-between min-w-[320px] h-10 px-3 py-2 rounded-md border bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 shadow-sm text-sm text-left hover:bg-slate-50 dark:hover:bg-slate-700"
              data-testid="select-job-filter"
            >
              <span className="truncate">
                {selectedJobFilter ? (() => {
                  const job = jobs.find((j: any) => j.id === selectedJobFilter);
                  return job ? `[${getJobDisplayId(job)}] ${job.profession?.name || job.title} - ${job.company?.name}` : 'Selecione uma vaga';
                })() : 'Selecione uma vaga'}
              </span>
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="ml-2 opacity-50 shrink-0"><path d="m6 9 6 6 6-6"/></svg>
            </button>
            {jobDropdownOpen && (
              <div className="absolute z-50 mt-1 w-full min-w-[400px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md shadow-lg">
                <div className="p-2 border-b border-slate-200 dark:border-slate-700">
                  <div className="flex items-center gap-2 px-2 py-1 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <Search className="h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={jobSearchQuery}
                      onChange={(e) => handleJobSearch(e.target.value)}
                      placeholder="Buscar vaga por código, cargo, empresa, cliente..."
                      className="flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
                      autoFocus
                      data-testid="input-job-search"
                    />
                  </div>
                </div>
                <div className="max-h-[300px] overflow-y-auto">
                  {(() => {
                    const localFiltered = jobs.filter((job: any) => {
                      if (!jobSearchQuery) return true;
                      const q = jobSearchQuery.toLowerCase();
                      const label = `${getJobDisplayId(job)} ${job.purchaseOrder || ''} ${job.profession?.name || job.title || ''} ${job.company?.name || ''} ${job.client?.name || ''} ${job.location || ''}`.toLowerCase();
                      return label.includes(q);
                    });
                    const apiResults = jobSearchResults || [];
                    const localIds = new Set(localFiltered.map((j: any) => j.id));
                    const extraFromApi = apiResults.filter((j: any) => !localIds.has(j.id));
                    const combined = [...localFiltered, ...extraFromApi];

                    if (combined.length === 0) {
                      return <div className="px-3 py-4 text-sm text-slate-400 text-center">Nenhuma vaga encontrada</div>;
                    }

                    return combined.map((job: any) => (
                      <button
                        key={job.id}
                        type="button"
                        onClick={() => {
                          setSelectedJobFilter(job.id);
                          setJobDropdownOpen(false);
                          setJobSearchQuery("");
                          setJobSearchResults(null);
                        }}
                        className={`w-full text-left px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2 ${selectedJobFilter === job.id ? 'bg-amber-500 text-white hover:bg-amber-600' : ''}`}
                        data-testid={`option-job-${job.id}`}
                      >
                        {selectedJobFilter === job.id && <span>✓</span>}
                        [{getJobDisplayId(job)}] {job.profession?.name || job.title} - {job.company?.name}{job.client?.name ? ` (${job.client.name})` : ''}
                      </button>
                    ));
                  })()}
                </div>
              </div>
            )}
          </div>
        )}
        
        <Button
          variant="outline"
          size="default"
          onClick={() => setShowNotesReport(true)}
          className="ml-auto bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-700"
          data-testid="button-notes-report"
        >
          <FileText className="h-4 w-4 mr-2" />
          Relatório de Notas
        </Button>
        
        <Button
          variant="outline"
          size="icon"
          className="bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 shadow-sm hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-primary"
        >
          <Filter className="h-4 w-4" />
        </Button>
      </div>

      {/* Kanban Board - New Modern Style */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden px-2 pb-6 mt-4">
        <div className="h-full flex gap-5 min-w-max">
          {kanbanStages.map((stage, index) => {
            const stageApplications = getApplicationsByStage(stage.id, index === 0);
            const isDropTarget = dragOverStage === stage.id;
            
            const getColorHex = (colorString: string) => {
              if (colorString.startsWith('#')) return colorString;
              const map: Record<string, string> = {
                'bg-blue-500': '#3B82F6', 'bg-purple-500': '#A855F7', 'bg-orange-500': '#F97316',
                'bg-green-500': '#22C55E', 'bg-red-500': '#EF4444', 'bg-yellow-500': '#EAB308',
                'bg-pink-500': '#EC4899', 'bg-emerald-600': '#059669',
              };
              if (map[colorString]) return map[colorString];
              if (colorString.includes('blue')) return '#3B82F6';
              if (colorString.includes('yellow') || colorString.includes('amber')) return '#EAB308';
              if (colorString.includes('purple')) return '#A855F7';
              if (colorString.includes('green') || colorString.includes('emerald')) return '#22C55E';
              if (colorString.includes('red')) return '#EF4444';
              if (colorString.includes('orange')) return '#F97316';
              if (colorString.includes('pink')) return '#EC4899';
              return '#3B82F6';
            };
            
            return (
              <div
                key={stage.id}
                className="flex-shrink-0 w-[300px] flex flex-col h-[calc(100vh-280px)] min-h-[400px]"
                onDragOver={(e) => handleDragOver(e, stage.id)}
                onDragLeave={handleDragLeave}
                onDrop={() => handleDrop(stage.id)}
              >
                <div className={`flex flex-col h-full rounded-xl border transition-all duration-200 overflow-hidden ${
                  isDropTarget 
                    ? 'bg-blue-50 dark:bg-blue-950/30 border-blue-400 border-2 border-dashed shadow-lg' 
                    : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                }`}>
                  <div className="h-1.5 w-full shrink-0" style={{ backgroundColor: getColorHex(stage.color) }} />
                  {/* Column Header */}
                  <div className="p-3 flex-shrink-0">
                    <div className="flex items-center justify-between mb-3 px-1">
                      <div className="flex items-center gap-2">
                        <div className="h-3 w-3 rounded-full" style={{ backgroundColor: getColorHex(stage.color) }}></div>
                        <h3 className="font-semibold text-slate-800 dark:text-slate-200">{stage.name}</h3>
                        <span className="bg-slate-200 dark:bg-slate-700 text-xs px-2 py-0.5 rounded-full font-medium text-slate-500 dark:text-slate-400">
                          {stageApplications.length}
                        </span>
                      </div>
                      {canEditKanban(selectedJob?.status) && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button className="text-slate-400 hover:text-primary transition-colors" data-testid={`button-stage-menu-${stage.id}`}>
                              <MoreHorizontal className="h-5 w-5" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleRenameStage(stage)} data-testid={`menu-rename-stage-${stage.id}`}>
                              <Pencil className="h-4 w-4 mr-2" />
                              Renomear Etapa
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => handleDeleteStage(stage)} className="text-red-600 focus:text-red-600" data-testid={`menu-delete-stage-${stage.id}`}>
                              <Trash2 className="h-4 w-4 mr-2" />
                              Excluir Etapa
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                    
                    {/* Add Button */}
                    {canAddCandidates(selectedJob?.status) && (
                      <button
                        onClick={() => handleOpenModal()}
                        disabled={!selectedJobFilter}
                        className="w-full py-2 mb-2 border border-dashed border-slate-300 dark:border-slate-600 hover:border-primary text-slate-500 dark:text-slate-400 hover:text-primary rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 bg-white dark:bg-slate-800/50 disabled:opacity-50 disabled:cursor-not-allowed"
                        data-testid={`button-add-${stage.id}`}
                      >
                        <Plus className="h-4 w-4" />
                        Adicionar
                      </button>
                    )}
                  </div>
                  
                  {/* Cards Container - Scrollable */}
                  <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
                    {isLoading ? (
                      <div className="text-center text-slate-500 py-8 text-sm">Carregando...</div>
                    ) : stageApplications.length === 0 ? (
                      <div className="flex flex-col items-center justify-center h-full text-slate-400 opacity-60 py-8">
                        <div className="p-4 rounded-full bg-slate-100 dark:bg-slate-800 mb-3">
                          <Inbox className="h-8 w-8" />
                        </div>
                        <p className="text-sm font-medium">Nenhum candidato</p>
                      </div>
                    ) : (
                      stageApplications.map((application) => {
                        const isDragging = draggedItem?.id === application.id;
                        const timeSinceApplied = (() => {
                          const applied = new Date(application.appliedAt);
                          const now = new Date();
                          const diffHours = Math.floor((now.getTime() - applied.getTime()) / (1000 * 60 * 60));
                          if (diffHours < 1) return 'Agora';
                          if (diffHours < 24) return `${diffHours}h`;
                          const diffDays = Math.floor(diffHours / 24);
                          if (diffDays === 0) return 'Hoje';
                          return `${diffDays}d`;
                        })();
                        
                        return (
                          <div
                            key={application.id}
                            draggable={canMoveCandidates(selectedJob?.status)}
                            onDragStart={canMoveCandidates(selectedJob?.status) ? () => handleDragStart(application) : undefined}
                            onClick={() => handleOpenDetails(application)}
                            className={`bg-white dark:bg-slate-800 p-3 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 hover:shadow-lg hover:border-blue-400 dark:hover:border-blue-500 transition-all cursor-pointer group ${
                              isDragging ? 'opacity-30 scale-95' : ''
                            }`}
                            data-testid={`card-application-${application.id}`}
                          >
                            {/* Header with Avatar and Name */}
                            <div className="flex items-start gap-3">
                              <div className={`h-10 w-10 rounded-full text-white text-sm flex items-center justify-center font-semibold shrink-0 ${
                                ['bg-indigo-500', 'bg-emerald-500', 'bg-cyan-600', 'bg-pink-500', 'bg-orange-500'][Math.abs(application.candidate?.name?.charCodeAt(0) || 0) % 5]
                              }`}>
                                {getInitials(application.candidate?.name || "?")}
                              </div>
                              <div className="flex-1 min-w-0">
                                <h4 className="font-semibold text-slate-800 dark:text-slate-200 text-sm truncate">
                                  {application.candidate?.name || "Candidato"}
                                </h4>
                                {showField("candidate_email") && (
                                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                    {application.candidate?.email || 'Sem email'}
                                  </p>
                                )}
                                {showField("candidate_phone") && application.candidate?.phone && (
                                  <div className="flex items-center gap-1">
                                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate select-all cursor-text">
                                      {application.candidate.phone}
                                    </p>
                                    <CopyButton value={application.candidate.phone} label="Telefone" />
                                  </div>
                                )}
                                {showField("candidate_document") && application.candidate?.document && (
                                  <div className="flex items-center gap-1">
                                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate select-all cursor-text">
                                      {application.candidate.document}
                                    </p>
                                    <CopyButton value={application.candidate.document} label="CPF" />
                                  </div>
                                )}
                                {showField("candidate_birth_date") && application.candidate?.birthDate && (
                                  <p className="text-xs text-slate-500 dark:text-slate-400">
                                    {new Date(application.candidate.birthDate).toLocaleDateString("pt-BR")}
                                  </p>
                                )}
                                {showField("candidate_city") && application.candidate?.city && (
                                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                    {application.candidate.city}{application.candidate?.state ? ` - ${application.candidate.state}` : ''}
                                  </p>
                                )}
                                {showField("candidate_desired_salary") && application.candidate?.desiredSalary && (
                                  <p className="text-xs text-slate-500 dark:text-slate-400">
                                    R$ {Number(application.candidate.desiredSalary).toLocaleString("pt-BR")}
                                  </p>
                                )}
                                {showField("job_status") && selectedJob?.status && (() => {
                                  const st = jobStatuses.find((s: any) => s.key === selectedJob.status);
                                  const label = st?.label || selectedJob.status;
                                  const color = st?.color || '#6b7280';
                                  return (
                                    <span
                                      className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold text-white"
                                      style={{ backgroundColor: color }}
                                      data-testid={`badge-job-status-${application.id}`}
                                    >
                                      {label}
                                    </span>
                                  );
                                })()}
                                {showField("application_status") && application.status && (
                                  <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300">
                                    {application.status}
                                  </span>
                                )}
                              </div>
                              <button 
                                className="opacity-0 group-hover:opacity-100 transition-opacity text-slate-400 hover:text-primary p-1 shrink-0"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenDetails(application);
                                }}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            
                            {/* Configurable Tags */}
                            {(() => {
                              const tags: { label: string; className: string; testId: string }[] = [];
                              if (showField("job_division") && selectedJob?.division?.name) {
                                tags.push({ label: selectedJob.division.name, className: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300", testId: `badge-division-${application.id}` });
                              }
                              if (showField("job_cost_center") && selectedJob?.costCenter?.name) {
                                tags.push({ label: `${selectedJob.costCenter.code ? selectedJob.costCenter.code + ' - ' : ''}${selectedJob.costCenter.name}`, className: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300", testId: `badge-cost-center-${application.id}` });
                              }
                              if (showField("job_company") && selectedJob?.company?.name) {
                                tags.push({ label: selectedJob.company.name, className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300", testId: `badge-company-${application.id}` });
                              }
                              if (showField("job_client") && selectedJob?.client?.name) {
                                tags.push({ label: selectedJob.client.name, className: "bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300", testId: `badge-client-${application.id}` });
                              }
                              if (showField("job_profession") && (selectedJob?.profession?.name || selectedJob?.title)) {
                                tags.push({ label: selectedJob?.profession?.name || selectedJob?.title || '', className: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300", testId: `badge-profession-${application.id}` });
                              }
                              if (showField("job_location") && selectedJob?.location) {
                                tags.push({ label: selectedJob.location, className: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300", testId: `badge-location-${application.id}` });
                              }
                              if (showField("job_purchase_order") && selectedJob?.purchaseOrder) {
                                tags.push({ label: `PO: ${selectedJob.purchaseOrder}`, className: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300", testId: `badge-po-${application.id}` });
                              }
                              if (showField("job_sector") && (selectedJob as any)?.sector) {
                                tags.push({ label: (selectedJob as any).sector, className: "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300", testId: `badge-sector-${application.id}` });
                              }
                              if (showField("job_work_schedule") && (selectedJob as any)?.workSchedule) {
                                tags.push({ label: (selectedJob as any).workSchedule, className: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300", testId: `badge-schedule-${application.id}` });
                              }
                              if (showField("job_salary") && selectedJob?.salary) {
                                tags.push({ label: `R$ ${Number(selectedJob.salary).toLocaleString("pt-BR")}`, className: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300", testId: `badge-salary-${application.id}` });
                              }
                              if (showField("job_benefits") && (selectedJob as any)?.benefits) {
                                tags.push({ label: (selectedJob as any).benefits, className: "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300", testId: `badge-benefits-${application.id}` });
                              }
                              if (showField("application_admission_date") && application.admissionDate) {
                                tags.push({ label: `Admissão: ${format(parseDateLocal(application.admissionDate) || new Date(), "dd/MM/yyyy")}`, className: "bg-lime-100 text-lime-700 dark:bg-lime-900/30 dark:text-lime-300", testId: `badge-admission-${application.id}` });
                              }
                              customFields.filter((f: any) => f.showOnCard).forEach((field: any) => {
                                const val = getCustomValue(application.id, field.id);
                                if (val) {
                                  let displayVal = val;
                                  if (field.fieldType === "boolean") displayVal = val === "true" ? "Sim" : "Não";
                                  if (field.fieldType === "date" && val) {
                                    try { displayVal = new Date(val).toLocaleDateString("pt-BR"); } catch {}
                                  }
                                  tags.push({
                                    label: `${field.name}: ${displayVal}`,
                                    className: "bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300",
                                    testId: `badge-custom-${field.id}-${application.id}`,
                                  });
                                }
                              });
                              if (tags.length === 0) return null;
                              return (
                                <div className="flex flex-wrap gap-1 mt-2">
                                  {tags.map((tag, i) => (
                                    <span key={i} className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${tag.className}`} data-testid={tag.testId}>
                                      {tag.label}
                                    </span>
                                  ))}
                                </div>
                              );
                            })()}

                            {/* Footer with Tags and Time */}
                            <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 dark:border-slate-700">
                              <div className="flex gap-1.5">
                                {showField("application_notes") && application.notes && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                                    Notas
                                  </span>
                                )}
                                {showField("candidate_phone") && application.candidate?.phone && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                                    Tel
                                  </span>
                                )}
                              </div>
                              {showField("application_time") && (
                                <span className="text-[10px] text-slate-400 flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  {timeSinceApplied}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Candidate Modal - Redesigned */}
      <Dialog open={showCandidateModal} onOpenChange={handleCloseModal}>
        <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col overflow-hidden p-0 gap-0 rounded-[20px]">
          {/* Header */}
          <div className="flex items-center justify-between px-8 py-6 border-b border-slate-100 dark:border-slate-800 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
                <UserPlus className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">Adicionar Candidato</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">Preencha as informações para registrar um novo perfil</p>
              </div>
            </div>
          </div>

          {/* Form Content */}
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="flex-1 overflow-y-auto p-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                {/* Tipo de Candidato - Full Width */}
                <div className="md:col-span-2">
                  <FormField
                    control={form.control}
                    name="candidateType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                          Tipo de Candidato <span className="text-red-500">*</span>
                        </FormLabel>
                        <FormControl>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <SelectTrigger 
                              className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 h-auto"
                              data-testid="select-candidate-type"
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="new">Novo Candidato</SelectItem>
                              <SelectItem value="existing">Candidato Existente</SelectItem>
                            </SelectContent>
                          </Select>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {form.watch("candidateType") === "existing" ? (
                  <div className="md:col-span-2">
                    <FormField
                      control={form.control}
                      name="existingCandidateId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                            Selecione o Candidato <span className="text-red-500">*</span>
                          </FormLabel>
                          <FormControl>
                            <Select onValueChange={field.onChange} value={field.value}>
                              <SelectTrigger 
                                className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 h-auto"
                                data-testid="select-existing-candidate"
                              >
                                <SelectValue placeholder="Escolha um candidato" />
                              </SelectTrigger>
                              <SelectContent>
                                {candidates.map((candidate) => (
                                  <SelectItem key={candidate.id} value={candidate.id}>
                                    {candidate.name} - {candidate.email}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                ) : (
                  <>
                    {/* Nome Completo - Full Width */}
                    <div className="md:col-span-2">
                      <FormField
                        control={form.control}
                        name="candidateName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                              Nome Completo <span className="text-red-500">*</span>
                            </FormLabel>
                            <FormControl>
                              <Input 
                                placeholder="Ex: João da Silva" 
                                className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 h-auto"
                                {...field} 
                                data-testid="input-candidate-name" 
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    {/* Email */}
                    <FormField
                      control={form.control}
                      name="candidateEmail"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                            E-mail <span className="text-red-500">*</span>
                          </FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                              <Input 
                                type="email" 
                                placeholder="joao@exemplo.com" 
                                className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl pl-11 pr-4 py-3 h-auto"
                                {...field} 
                                data-testid="input-candidate-email" 
                              />
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Telefone */}
                    <FormField
                      control={form.control}
                      name="candidatePhone"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                            Telefone
                          </FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 z-10" />
                              <PhoneInput 
                                placeholder="(11) 99999-9999" 
                                className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl pl-11 pr-4 py-3 h-auto"
                                value={field.value}
                                onChange={field.onChange}
                                data-testid="input-candidate-phone" 
                              />
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* CPF */}
                    <FormField
                      control={form.control}
                      name="candidateDocument"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                            CPF
                          </FormLabel>
                          <FormControl>
                            <CpfInput 
                              placeholder="000.000.000-00" 
                              className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 h-auto"
                              value={field.value}
                              onChange={field.onChange}
                              data-testid="input-candidate-document" 
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Data de Nascimento */}
                    <FormField
                      control={form.control}
                      name="candidateBirthDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                            Data de Nascimento
                          </FormLabel>
                          <FormControl>
                            <Input 
                              type="date" 
                              className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 h-auto"
                              {...field} 
                              data-testid="input-candidate-birthdate" 
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </>
                )}

                {/* Vaga - Full Width */}
                <div className="md:col-span-2">
                  <FormField
                    control={form.control}
                    name="jobId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                          Vaga <span className="text-red-500">*</span>
                        </FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger 
                              className="w-full bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 h-auto"
                              data-testid="select-job"
                            >
                              <SelectValue placeholder="Selecione a vaga" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {jobs.map((job: any) => (
                              <SelectItem key={job.id} value={job.id}>
                                [{getJobDisplayId(job)}] {job.profession?.name || job.title} - {job.company?.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              {/* Buttons */}
              <div className="mt-10 flex flex-col-reverse sm:flex-row items-center justify-end gap-3">
                <Button 
                  type="button" 
                  variant="ghost" 
                  onClick={handleCloseModal} 
                  className="w-full sm:w-auto px-6 py-3 rounded-xl font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  data-testid="button-cancel"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={createCandidateMutation.isPending}
                  className="w-full sm:w-auto px-8 py-3 rounded-xl font-semibold bg-primary text-white hover:bg-blue-700 shadow-lg shadow-primary/20 flex items-center justify-center gap-2"
                  data-testid="button-save"
                >
                  {createCandidateMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle className="w-4 h-4" />
                  )}
                  {form.watch("candidateType") === "existing" ? "Adicionar ao Kanban" : "Criar e Adicionar"}
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Candidate Details Modal */}
      <Dialog open={showDetailsModal} onOpenChange={setShowDetailsModal}>
        <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col overflow-hidden p-0 gap-0 rounded-[20px]">
          {/* Header */}
          <div className="flex items-center justify-between px-8 py-5 border-b border-slate-200 dark:border-slate-800 shrink-0 bg-white dark:bg-slate-900">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                <Avatar className="h-10 w-10">
                  <AvatarFallback className="bg-primary text-primary-foreground font-semibold text-lg">
                    {getInitials(selectedApplication?.candidate?.name || "?")}
                  </AvatarFallback>
                </Avatar>
              </div>
              <div>
                <DialogHeader className="p-0 space-y-0">
                  <DialogTitle className="text-xl font-bold text-slate-800 dark:text-white" data-testid="text-candidate-name">
                    {selectedApplication?.candidate?.name}
                  </DialogTitle>
                </DialogHeader>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  {showModalField("candidate_email") && selectedApplication?.candidate?.email && (
                    <span>{selectedApplication.candidate.email}</span>
                  )}
                  {showModalField("candidate_phone") && selectedApplication?.candidate?.phone && (
                    <span> · {selectedApplication.candidate.phone}</span>
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 mr-6">
              {canManageCandidates(selectedJob?.status) && selectedApplication?.candidate?.id && (
                <Button
                  onClick={handleOpenEditCandidate}
                  className="flex items-center gap-2 bg-primary text-white font-medium hover:bg-primary/90 shadow-lg shadow-primary/20"
                  data-testid="button-edit-candidate"
                >
                  <Pencil className="w-4 h-4" />
                  Editar Candidato
                </Button>
              )}
            </div>
          </div>

          {selectedApplication && (
            <div className="flex-1 overflow-y-auto p-8 bg-slate-50 dark:bg-slate-950/50">
              <div className="space-y-6">

                {/* Informações do Candidato */}
                <section className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                  <div className="flex items-center gap-2 mb-6 text-slate-800 dark:text-slate-100">
                    <Users className="w-5 h-5 text-primary" />
                    <h2 className="text-lg font-bold">Dados do Candidato</h2>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-y-5 gap-x-4">
                    {showModalField("candidate_email") && selectedApplication.candidate?.email && (
                      <div className="min-w-0">
                        <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">E-mail</label>
                        <div className="flex items-center gap-2 mt-1 min-w-0">
                          <Mail className="w-4 h-4 text-slate-400 flex-shrink-0" />
                          <p className="text-slate-700 dark:text-slate-200 font-medium truncate">{selectedApplication.candidate.email}</p>
                        </div>
                      </div>
                    )}
                    {showModalField("candidate_phone") && selectedApplication.candidate?.phone && (
                      <div className="min-w-0">
                        <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Telefone</label>
                        <div className="flex items-center gap-2 mt-1 min-w-0">
                          <Phone className="w-4 h-4 text-slate-400 flex-shrink-0" />
                          <p className="text-slate-700 dark:text-slate-200 font-medium select-all cursor-text truncate">{selectedApplication.candidate.phone}</p>
                          <CopyButton value={selectedApplication.candidate.phone} label="Telefone" />
                        </div>
                      </div>
                    )}
                    {showModalField("candidate_document") && selectedApplication.candidate?.cpf && (
                      <div className="min-w-0">
                        <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">CPF</label>
                        <div className="flex items-center gap-2 mt-1 min-w-0">
                          <IdCard className="w-4 h-4 text-slate-400 flex-shrink-0" />
                          <p className="text-slate-700 dark:text-slate-200 font-medium select-all cursor-text truncate">{selectedApplication.candidate.cpf}</p>
                          <CopyButton value={selectedApplication.candidate.cpf} label="CPF" />
                        </div>
                      </div>
                    )}
                    {showModalField("candidate_birth_date") && selectedApplication.candidate?.birthDate && (
                      <div>
                        <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Data de Nascimento</label>
                        <div className="flex items-center gap-2 mt-1">
                          <CalendarIcon className="w-4 h-4 text-slate-400" />
                          <p className="text-slate-700 dark:text-slate-200 font-medium">{parseDateLocal(selectedApplication.candidate.birthDate) ? format(parseDateLocal(selectedApplication.candidate.birthDate)!, 'dd/MM/yyyy') : ''}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </section>

                {/* Etapa do Kanban */}
                <section className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                  <div className="flex items-center gap-2 mb-4 text-slate-800 dark:text-slate-100">
                    <ArrowRightLeft className="w-5 h-5 text-primary" />
                    <h2 className="text-lg font-bold">Etapa do Processo</h2>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {kanbanStages.map((stage: KanbanStage) => {
                      const isCurrentStage = selectedApplication.kanbanStageId === stage.id;
                      return (
                        <button
                          key={stage.id}
                          onClick={() => {
                            if (!isCurrentStage && canMoveCandidates(selectedJob?.status)) {
                              updateStageMutation.mutate({ id: selectedApplication.id, stage: stage.id });
                              setSelectedApplication({ ...selectedApplication, kanbanStageId: stage.id });
                            }
                          }}
                          disabled={!canMoveCandidates(selectedJob?.status) || updateStageMutation.isPending}
                          className={`px-4 py-2 rounded-xl text-sm font-medium transition-all border ${
                            isCurrentStage
                              ? 'ring-2 ring-offset-2 ring-primary shadow-md'
                              : 'hover:shadow-sm cursor-pointer opacity-60 hover:opacity-100'
                          } ${!canMoveCandidates(selectedJob?.status) ? 'cursor-not-allowed opacity-40' : ''}`}
                          style={{
                            backgroundColor: isCurrentStage ? (stage.color || '#3b82f6') : 'transparent',
                            color: isCurrentStage ? '#fff' : (stage.color || '#3b82f6'),
                            borderColor: stage.color || '#3b82f6',
                          }}
                          data-testid={`button-stage-${stage.id}`}
                        >
                          {stage.name}
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Informações da Vaga */}
                {selectedApplication.job && (
                  <section className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                    <div className="flex items-center gap-2 mb-6 text-slate-800 dark:text-slate-100">
                      <Briefcase className="w-5 h-5 text-primary" />
                      <h2 className="text-lg font-bold">Informações da Vaga</h2>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-y-5 gap-x-4">
                      {showModalField("job_profession") && selectedApplication.job.profession && (
                        <div>
                          <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Profissão</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">{selectedApplication.job.profession.name}</p>
                        </div>
                      )}
                      {showModalField("job_company") && selectedApplication.job.company && (
                        <div>
                          <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Empresa</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">{selectedApplication.job.company.name}</p>
                        </div>
                      )}
                      {showModalField("job_division") && selectedJob?.division?.name && (
                        <div>
                          <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Divisão</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">{selectedJob.division.name}</p>
                        </div>
                      )}
                      {showModalField("job_cost_center") && selectedJob?.costCenter?.name && (
                        <div>
                          <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Centro de Custo</label>
                          <p className="text-slate-700 dark:text-slate-200 font-medium mt-1">{selectedJob.costCenter.code ? `${selectedJob.costCenter.code} - ` : ''}{selectedJob.costCenter.name}</p>
                        </div>
                      )}
                      <div>
                        <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Data de Aplicação</label>
                        <div className="flex items-center gap-2 mt-1">
                          <Clock className="w-4 h-4 text-slate-400" />
                          <p className="text-slate-700 dark:text-slate-200 font-medium">{formatDate(selectedApplication.appliedAt)}</p>
                        </div>
                      </div>
                    </div>
                  </section>
                )}

                {/* Datas do Processo */}
                <section className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                  <div className="flex items-center gap-2 mb-6 text-slate-800 dark:text-slate-100">
                    <CalendarIcon className="w-5 h-5 text-primary" />
                    <h2 className="text-lg font-bold">Datas do Processo</h2>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div>
                      <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Data do ASO</label>
                      <Popover open={openCalendar === 'asoDate'} onOpenChange={(v) => setOpenCalendar(v ? 'asoDate' : null)}>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className="w-full justify-start text-left font-medium mt-1 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 h-auto"
                            disabled={!canEditKanban(selectedJob?.status) || updateApplicationDatesMutation.isPending}
                            data-testid="button-aso-date"
                          >
                            <CalendarIcon className="mr-2 h-4 w-4 text-slate-400" />
                            {selectedApplication.asoDate
                              ? format(parseDateLocal(selectedApplication.asoDate) || new Date(), "dd/MM/yyyy", { locale: ptBR })
                              : <span className="text-slate-400">Selecionar data...</span>}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={parseDateLocal(selectedApplication.asoDate)}
                            onSelect={(date) => {
                              if (canEditKanban(selectedJob?.status)) {
                                updateApplicationDatesMutation.mutate({
                                  id: selectedApplication.id,
                                  field: 'asoDate',
                                  value: date ? format(date, 'yyyy-MM-dd') : null
                                });
                                setOpenCalendar(null);
                              }
                            }}
                            locale={ptBR}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                    </div>

                    {showModalField("application_admission_date") && (
                    <div>
                      <label className={`text-xs font-semibold uppercase tracking-wider ${isFieldRequired("application_admission_date") && !selectedApplication.admissionDate ? 'text-red-500' : 'text-slate-400 dark:text-slate-500'}`}>
                        Data de Admissão{isFieldRequired("application_admission_date") ? " *" : ""}
                      </label>
                      <Popover open={openCalendar === 'admissionDate'} onOpenChange={(v) => setOpenCalendar(v ? 'admissionDate' : null)}>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className={`w-full justify-start text-left font-medium mt-1 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 h-auto ${isFieldRequired("application_admission_date") && !selectedApplication.admissionDate ? 'border-red-300 dark:border-red-800' : ''}`}
                            disabled={!canEditKanban(selectedJob?.status) || updateApplicationDatesMutation.isPending}
                            data-testid="button-admission-date"
                          >
                            <CalendarIcon className="mr-2 h-4 w-4 text-slate-400" />
                            {selectedApplication.admissionDate
                              ? format(parseDateLocal(selectedApplication.admissionDate) || new Date(), "dd/MM/yyyy", { locale: ptBR })
                              : <span className="text-slate-400">Selecionar data...</span>}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={parseDateLocal(selectedApplication.admissionDate)}
                            onSelect={(date) => {
                              if (canEditKanban(selectedJob?.status)) {
                                updateApplicationDatesMutation.mutate({
                                  id: selectedApplication.id,
                                  field: 'admissionDate',
                                  value: date ? format(date, 'yyyy-MM-dd') : null,
                                  jobId: selectedApplication.jobId
                                });
                                setOpenCalendar(null);
                              }
                            }}
                            locale={ptBR}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                    )}

                    <div>
                      <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Data de Integração</label>
                      <Popover open={openCalendar === 'integrationDate'} onOpenChange={(v) => setOpenCalendar(v ? 'integrationDate' : null)}>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className="w-full justify-start text-left font-medium mt-1 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 h-auto"
                            disabled={!canEditKanban(selectedJob?.status) || updateApplicationDatesMutation.isPending}
                            data-testid="button-integration-date"
                          >
                            <CalendarIcon className="mr-2 h-4 w-4 text-slate-400" />
                            {selectedApplication.integrationDate
                              ? format(parseDateLocal(selectedApplication.integrationDate) || new Date(), "dd/MM/yyyy", { locale: ptBR })
                              : <span className="text-slate-400">Selecionar data...</span>}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={parseDateLocal(selectedApplication.integrationDate)}
                            onSelect={(date) => {
                              if (canEditKanban(selectedJob?.status)) {
                                updateApplicationDatesMutation.mutate({
                                  id: selectedApplication.id,
                                  field: 'integrationDate',
                                  value: date ? format(date, 'yyyy-MM-dd') : null
                                });
                                setOpenCalendar(null);
                              }
                            }}
                            locale={ptBR}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                  </div>
                </section>

                {/* Campos Personalizados */}
                {customFields.filter((f: any) => f.showOnModal !== false).length > 0 && (
                  <section className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                    <div className="flex items-center gap-2 mb-6 text-slate-800 dark:text-slate-100">
                      <Briefcase className="w-5 h-5 text-primary" />
                      <h2 className="text-lg font-bold">Campos Personalizados</h2>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {customFields.filter((f: any) => f.showOnModal !== false).map((field: any) => {
                        const currentVal = getCustomValue(selectedApplication.id, field.id);
                        return (
                          <div key={field.id}>
                            <label className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">{field.name}</label>
                            {field.fieldType === "boolean" ? (
                              <select
                                className="w-full mt-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-primary focus:outline-none"
                                value={currentVal || ""}
                                onChange={(e) => {
                                  if (canEditKanban(selectedJob?.status)) {
                                    updateCustomValueMutation.mutate({
                                      applicationId: selectedApplication.id,
                                      fieldId: field.id,
                                      value: e.target.value,
                                    });
                                  }
                                }}
                                disabled={!canEditKanban(selectedJob?.status)}
                                data-testid={`custom-field-${field.id}`}
                              >
                                <option value="">-</option>
                                <option value="true">Sim</option>
                                <option value="false">Não</option>
                              </select>
                            ) : field.fieldType === "date" ? (
                              <input
                                type="date"
                                className="w-full mt-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-primary focus:outline-none"
                                value={currentVal ? (currentVal.includes('T') ? currentVal.split('T')[0] : currentVal) : ''}
                                onChange={(e) => {
                                  if (canEditKanban(selectedJob?.status)) {
                                    updateCustomValueMutation.mutate({
                                      applicationId: selectedApplication.id,
                                      fieldId: field.id,
                                      value: e.target.value || "",
                                    });
                                  }
                                }}
                                disabled={!canEditKanban(selectedJob?.status)}
                                data-testid={`custom-field-${field.id}`}
                              />
                            ) : (
                              <input
                                type={field.fieldType === "number" ? "number" : "text"}
                                className="w-full mt-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-primary focus:outline-none"
                                defaultValue={currentVal}
                                key={`${selectedApplication.id}-${field.id}-${currentVal}`}
                                placeholder={`Preencher ${field.name.toLowerCase()}...`}
                                onBlur={(e) => {
                                  if (canEditKanban(selectedJob?.status) && e.target.value !== currentVal) {
                                    updateCustomValueMutation.mutate({
                                      applicationId: selectedApplication.id,
                                      fieldId: field.id,
                                      value: e.target.value,
                                    });
                                  }
                                }}
                                disabled={!canEditKanban(selectedJob?.status)}
                                data-testid={`custom-field-${field.id}`}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Comentários */}
                <section className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                  <div className="flex items-center gap-2 mb-4 text-slate-800 dark:text-slate-100">
                    <FileText className="w-5 h-5 text-primary" />
                    <h2 className="text-lg font-bold">Comentários</h2>
                  </div>

                  {selectedApplication.notes && selectedApplication.notes.trim() !== "" && (
                    <div className="space-y-2 max-h-[200px] overflow-y-auto mb-4">
                      {selectedApplication.notes.split('\n\n').filter(comment => comment.trim()).map((comment, idx) => (
                        <div
                          key={idx}
                          className="bg-slate-50 dark:bg-slate-800 p-3 rounded-xl border border-slate-200 dark:border-slate-700"
                        >
                          <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                            {comment}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {canEditKanban(selectedJob?.status) && (
                    <>
                      <Textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Escreva um novo comentário..."
                        className="min-h-[80px] resize-none bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl"
                        data-testid="textarea-notes-inline"
                      />
                      <div className="flex items-center justify-end mt-3">
                        <Button
                          onClick={() => {
                            if (selectedApplication && notes.trim() && user) {
                              const timestamp = new Date().toLocaleString('pt-BR', {
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              });
                              const userName = `${user.firstName} ${user.lastName}`.trim() || user.email;
                              const newComment = `[${timestamp} - ${userName}] ${notes.trim()}`;
                              const updatedNotes = selectedApplication.notes
                                ? `${selectedApplication.notes}\n\n${newComment}`
                                : newComment;
                              updateNotesMutation.mutate({
                                id: selectedApplication.id,
                                notes: updatedNotes
                              });
                              setNotes("");
                            }
                          }}
                          disabled={updateNotesMutation.isPending || !notes.trim()}
                          className="bg-primary text-white font-medium hover:bg-primary/90"
                          data-testid="button-save-notes-inline"
                        >
                          {updateNotesMutation.isPending ? "Salvando..." : "Adicionar Comentário"}
                        </Button>
                      </div>
                    </>
                  )}
                </section>

              </div>
            </div>
          )}

          {/* Footer */}
          {selectedApplication && (
            <div className="flex items-center justify-between px-8 py-4 border-t border-slate-200 dark:border-slate-800 shrink-0 bg-white dark:bg-slate-900">
              <div>
                {canManageCandidates(selectedJob?.status) && (
                  <Button
                    variant="destructive"
                    onClick={() => setShowDeleteConfirmModal(true)}
                    className="flex items-center gap-2"
                    data-testid="button-delete-application"
                  >
                    <Trash2 className="h-4 w-4" />
                    Excluir
                  </Button>
                )}
              </div>
              <Button
                variant="outline"
                onClick={() => setShowDetailsModal(false)}
                data-testid="button-close-details"
              >
                Fechar
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Candidate Modal */}
      <Dialog open={showEditCandidateModal} onOpenChange={setShowEditCandidateModal}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Editar Candidato</DialogTitle>
          </DialogHeader>

          <Form {...editCandidateForm}>
            <form onSubmit={editCandidateForm.handleSubmit(onEditCandidateSubmit)} className="space-y-4">
              <FormField
                control={editCandidateForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome Completo *</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="João da Silva" data-testid="input-edit-candidate-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={editCandidateForm.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>E-mail *</FormLabel>
                    <FormControl>
                      <Input {...field} type="email" placeholder="joao@example.com" data-testid="input-edit-candidate-email" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={editCandidateForm.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Telefone{isFieldRequired("candidate_phone") ? " *" : ""}</FormLabel>
                    <FormControl>
                      <PhoneInput 
                        placeholder="(11) 99999-9999" 
                        value={field.value}
                        onChange={field.onChange}
                        data-testid="input-edit-candidate-phone" 
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={editCandidateForm.control}
                name="document"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>CPF{isFieldRequired("candidate_document") ? " *" : ""}</FormLabel>
                    <FormControl>
                      <CpfInput 
                        placeholder="000.000.000-00" 
                        value={field.value}
                        onChange={field.onChange}
                        data-testid="input-edit-candidate-cpf" 
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={editCandidateForm.control}
                name="birthDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Data de Nascimento{isFieldRequired("candidate_birth_date") ? " *" : ""}</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} data-testid="input-edit-candidate-birthdate" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex items-center justify-end space-x-4 pt-4">
                <Button type="button" variant="outline" onClick={() => setShowEditCandidateModal(false)} data-testid="button-cancel-edit">
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={updateCandidateMutation.isPending}
                  data-testid="button-save-edit"
                >
                  {updateCandidateMutation.isPending && (
                    <i className="fas fa-spinner fa-spin mr-2"></i>
                  )}
                  Salvar Alterações
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={showDeleteConfirmModal} onOpenChange={setShowDeleteConfirmModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Confirmar Exclusão</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-muted-foreground">
              Tem certeza que deseja excluir esta candidatura? 
              Esta ação não pode ser desfeita.
            </p>
            {selectedApplication?.candidate && (
              <div className="mt-4 p-3 bg-muted rounded-lg">
                <p className="font-medium">{selectedApplication.candidate.name}</p>
                <p className="text-sm text-muted-foreground">{selectedApplication.candidate.email}</p>
              </div>
            )}
          </div>
          <div className="flex items-center justify-end gap-3">
            <Button
              variant="outline"
              onClick={() => setShowDeleteConfirmModal(false)}
              data-testid="button-cancel-delete"
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteApplication}
              disabled={deleteApplicationMutation.isPending}
              data-testid="button-confirm-delete"
            >
              {deleteApplicationMutation.isPending ? "Excluindo..." : "Excluir"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Notes Report Modal */}
      <Dialog open={showNotesReport} onOpenChange={setShowNotesReport}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Relatório de Notas dos Candidatos</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {applications.filter(app => app.notes && app.notes.trim() !== "").length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <FileText className="h-16 w-16 mx-auto mb-4 opacity-50" />
                <p className="text-lg font-medium">Nenhuma nota registrada</p>
                <p className="text-sm">Adicione notas aos candidatos para vê-las aqui.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {applications
                  .filter(app => app.notes && app.notes.trim() !== "")
                  .map((application) => (
                    <Card key={application.id} className="border-l-4 border-l-primary">
                      <CardContent className="p-4">
                        <div className="space-y-3">
                          {/* Candidate Header */}
                          <div className="flex items-start justify-between">
                            <div className="flex items-start gap-3">
                              <Avatar className="h-10 w-10">
                                <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                                  {getInitials(application.candidate?.name || "?")}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <h4 className="font-semibold text-base">
                                  {application.candidate?.name || "Candidato"}
                                </h4>
                                <div className="flex items-center gap-2 mt-1">
                                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                    <Mail className="h-3 w-3" />
                                    <span>{application.candidate?.email || "N/A"}</span>
                                  </div>
                                  {application.candidate?.phone && (
                                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                      <Phone className="h-3 w-3" />
                                      <span>{application.candidate.phone}</span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                            <Badge variant="outline">
                              {kanbanStages.find((s: KanbanStage) => s.id === application.kanbanStageId)?.name || application.kanbanStageId}
                            </Badge>
                          </div>

                          {/* Job Info */}
                          {application.job && (
                            <div className="flex items-center gap-4 text-sm bg-muted/50 p-2 rounded">
                              {application.job.profession && (
                                <div className="flex items-center gap-1">
                                  <Briefcase className="h-3 w-3 text-muted-foreground" />
                                  <span className="font-medium">{application.job.profession.name}</span>
                                </div>
                              )}
                              {application.job.company && (
                                <div className="flex items-center gap-1 text-muted-foreground">
                                  <Users className="h-3 w-3" />
                                  <span>{application.job.company.name}</span>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Notes */}
                          <div className="bg-amber-50 dark:bg-amber-950/20 p-3 rounded-lg border border-amber-200 dark:border-amber-800">
                            <div className="flex items-start gap-2">
                              <FileText className="h-4 w-4 text-amber-600 dark:text-amber-500 mt-0.5 flex-shrink-0" />
                              <div className="flex-1">
                                <p className="text-sm font-medium text-amber-900 dark:text-amber-100 mb-1">Notas:</p>
                                <p className="text-sm text-amber-800 dark:text-amber-200 whitespace-pre-wrap">
                                  {application.notes}
                                </p>
                              </div>
                            </div>
                          </div>

                          {/* Footer */}
                          <div className="flex items-center justify-between pt-2 border-t text-xs text-muted-foreground">
                            <div className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              <span>Aplicado em {formatDate(application.appliedAt)}</span>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                handleOpenDetails(application);
                                setShowNotesReport(false);
                              }}
                              className="h-7"
                              data-testid="button-edit-notes-from-report"
                            >
                              Editar Notas
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* New Stage Modal */}
      <Dialog open={showNewStageModal} onOpenChange={setShowNewStageModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Nova Etapa do Kanban</DialogTitle>
          </DialogHeader>

          <Form {...stageForm}>
            <form onSubmit={stageForm.handleSubmit((data) => createStageMutation.mutate(data))} className="space-y-4">
              <FormField
                control={stageForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome da Etapa *</FormLabel>
                    <FormControl>
                      <Input 
                        {...field} 
                        placeholder="Ex: Entrevista Final, Aprovação Gerencial..." 
                        data-testid="input-stage-name" 
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={stageForm.control}
                name="color"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Cor da Etapa *</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-stage-color">
                          <SelectValue placeholder="Selecione a cor" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="bg-blue-500">
                          <div className="flex items-center gap-2">
                            <div className="w-4 h-4 rounded bg-blue-500"></div>
                            <span>Azul</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="bg-purple-500">
                          <div className="flex items-center gap-2">
                            <div className="w-4 h-4 rounded bg-purple-500"></div>
                            <span>Roxo</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="bg-orange-500">
                          <div className="flex items-center gap-2">
                            <div className="w-4 h-4 rounded bg-orange-500"></div>
                            <span>Laranja</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="bg-green-500">
                          <div className="flex items-center gap-2">
                            <div className="w-4 h-4 rounded bg-green-500"></div>
                            <span>Verde</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="bg-red-500">
                          <div className="flex items-center gap-2">
                            <div className="w-4 h-4 rounded bg-red-500"></div>
                            <span>Vermelho</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="bg-yellow-500">
                          <div className="flex items-center gap-2">
                            <div className="w-4 h-4 rounded bg-yellow-500"></div>
                            <span>Amarelo</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="bg-pink-500">
                          <div className="flex items-center gap-2">
                            <div className="w-4 h-4 rounded bg-pink-500"></div>
                            <span>Rosa</span>
                          </div>
                        </SelectItem>
                        <SelectItem value="bg-emerald-600">
                          <div className="flex items-center gap-2">
                            <div className="w-4 h-4 rounded bg-emerald-600"></div>
                            <span>Esmeralda</span>
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex items-center justify-end space-x-4 pt-4">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => setShowNewStageModal(false)}
                  data-testid="button-cancel-stage"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={createStageMutation.isPending}
                  data-testid="button-save-stage"
                >
                  {createStageMutation.isPending && (
                    <i className="fas fa-spinner fa-spin mr-2"></i>
                  )}
                  Criar Etapa
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={showEditStageModal} onOpenChange={(open) => { if (!open) { setShowEditStageModal(false); setEditingStage(null); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Renomear Etapa</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Nome da Etapa</label>
              <Input
                value={editingStageName}
                onChange={(e) => setEditingStageName(e.target.value)}
                placeholder="Nome da etapa..."
                data-testid="input-edit-stage-name"
              />
            </div>
            <div className="flex items-center justify-end space-x-4 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => { setShowEditStageModal(false); setEditingStage(null); }}
                data-testid="button-cancel-edit-stage"
              >
                Cancelar
              </Button>
              <Button
                onClick={() => {
                  if (editingStage && editingStageName.trim()) {
                    renameStageMutation.mutate({ stageId: editingStage.id, name: editingStageName.trim() });
                  }
                }}
                disabled={renameStageMutation.isPending || !editingStageName.trim()}
                data-testid="button-save-edit-stage"
              >
                {renameStageMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Salvar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
