import { useState, useEffect } from "react";
import React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertJobSchema, type InsertJob, type JobWithDetails, type CompaniesListResponse, type Profession, type Client, type WorkScale, type Employee, type SelectClientProfessionLimit, type Division, type ClientEmployee } from "@shared/schema";
import { useAllIBGECities } from "@/hooks/use-ibge-cities";
import { z } from "zod";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Check, ChevronsUpDown, RefreshCw, Briefcase, FileText, Clock, DollarSign, Settings, Building2, Users2, MapPin, Calendar as CalendarIcon, TrendingUp, Upload, Paperclip, X, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const jobFormBaseFields = {
  professionId: z.string(),
  description: z.string(),
  companyId: z.string(),
  divisionId: z.string(),
  costCenterId: z.string(),
  costCenterDescription: z.string().optional(),
  purchaseOrder: z.string().optional(),
  state: z.string().max(2).optional().default(""),
  admissionDate: z.string().optional().default(""),
  workPosition: z.string().optional(),
  department: z.string(),
  location: z.string(),
  contractType: z.enum(["clt", "pj", "freelancer", "estagio", "temporario", "intermitente", "aprendiz"]).default("clt"),
  jobType: z.enum(["produtiva", "improdutiva"]).default("produtiva"),
  status: z.string().default("aberto"),
  openingDate: z.string(),
  startDate: z.string(),
  openingReason: z.enum(["substituicao", "aumento_quadro"]).default("aumento_quadro"),
  replacementEmployeeName: z.string().optional(),
  terminationDate: z.string().optional(),
  terminationReasonId: z.string().optional(),
  ageRangeMin: z.string(),
  ageRangeMax: z.string(),
  specifications: z.string(),
  clientId: z.string(),
  vacancyQuantity: z.string(),
  gender: z.enum(["masculino", "feminino", "indiferente"]).default("indiferente"),
  workScaleId: z.string(),
  workHours: z.string(),
  experienceTime: z.string(),
  salaryMin: z.string(),
  salaryMax: z.string().optional().default(""),
  bonus: z.string(),
  hasHazardPay: z.boolean().default(false),
  unhealthinessLevel: z.enum(["nao", "10", "20", "30", "40"]).default("nao"),
  hasMealVoucher: z.boolean().default(false),
  mealVoucherValue: z.string().optional(),
  hasFoodVoucher: z.boolean().default(false),
  foodVoucherValue: z.string().optional(),
  hasTransportVoucher: z.boolean().default(false),
  transportVoucherValue: z.string().optional(),
  hasHealthInsurance: z.boolean().default(false),
  hasChartered: z.boolean().default(false),
  hasOnSiteMeal: z.boolean().default(false),
  hasBasicBasketVA: z.boolean().default(false),
  basicBasketVAValue: z.string().optional(),
  hasPhysicalBasicBasket: z.boolean().default(false),
  kanbanBoardId: z.string().optional(),
  approvalWorkflowId: z.string().optional(),
  managerId: z.string().optional(),
  hasNR: z.boolean().default(false),
  nrTypes: z.union([z.string(), z.array(z.string())]).optional().transform(val => Array.isArray(val) ? val.join(', ') : val),
  requiresCNH: z.boolean().default(false),
  cnhCategories: z.union([z.string(), z.array(z.string())]).optional().transform(val => Array.isArray(val) ? val.join(', ') : val),
  requiresCourse: z.boolean().default(false),
  courseDescription: z.string().optional(),
};

const jobFormRefinements = (schema: z.ZodObject<any>) => schema
  .refine((data) => {
    if (data.hasNR && (!data.nrTypes || data.nrTypes.trim() === '')) return false;
    return true;
  }, { message: "Informe quais NRs são necessárias", path: ["nrTypes"] })
  .refine((data) => {
    if (data.requiresCNH && (!data.cnhCategories || data.cnhCategories.trim() === '')) return false;
    return true;
  }, { message: "Informe qual categoria de CNH é necessária", path: ["cnhCategories"] })
  .refine((data) => {
    if (data.requiresCourse && (!data.courseDescription || data.courseDescription.trim() === '')) return false;
    return true;
  }, { message: "Informe qual curso ou formação é necessário", path: ["courseDescription"] })
  .refine((data) => {
    if (data.openingReason === "substituicao") {
      const quantity = parseInt(data.vacancyQuantity || "1");
      return quantity === 1;
    }
    return true;
  }, { message: "Para substituição, a quantidade de vagas deve ser 1", path: ["vacancyQuantity"] })
  .refine((data) => {
    if (data.openingReason === "substituicao") {
      return data.replacementEmployeeName && data.replacementEmployeeName.trim() !== '';
    }
    return true;
  }, { message: "Informe o colaborador a ser substituído", path: ["replacementEmployeeName"] });

const jobFormSchema = jobFormRefinements(z.object({
  ...jobFormBaseFields,
  professionId: z.string().min(1, "Profissão é obrigatória"),
  description: z.string().min(1, "Descrição é obrigatória"),
  companyId: z.string().min(1, "Empresa é obrigatória"),
  divisionId: z.string().min(1, "Diretoria / Divisão é obrigatória"),
  costCenterId: z.string().min(1, "Estabelecimento / Centro de Custo é obrigatório"),
  purchaseOrder: z.string().optional(),
  state: z.string().min(1, "Estado é obrigatório").max(2, "Estado deve ter 2 caracteres (ex: SP)"),
  admissionDate: z.string().min(1, "Data de admissão é obrigatória"),
  department: z.string().min(1, "Departamento é obrigatório"),
  location: z.string().min(1, "Cidade é obrigatória"),
  openingDate: z.string().min(1, "Data de abertura é obrigatória"),
  startDate: z.string().min(1, "Data de início é obrigatória"),
  ageRangeMin: z.string().min(1, "Idade mínima é obrigatória"),
  ageRangeMax: z.string().min(1, "Idade máxima é obrigatória"),
  specifications: z.string().min(1, "Especificações da vaga são obrigatórias"),
  clientId: z.string().min(1, "Cliente é obrigatório"),
  vacancyQuantity: z.string().min(1, "Quantidade de vagas é obrigatória"),
  workScaleId: z.string().min(1, "Escala de trabalho é obrigatória"),
  workHours: z.string().min(1, "Horário de trabalho é obrigatório"),
  experienceTime: z.string().min(1, "Tempo de experiência é obrigatório"),
  salaryMin: z.string().min(1, "Valor do salário é obrigatório"),
  bonus: z.string().min(1, "Variável (bonificação) é obrigatório"),
}));

const poJobFormSchema = jobFormRefinements(z.object({
  ...jobFormBaseFields,
}));

type JobFormData = z.infer<typeof jobFormSchema>;

interface JobModalProps {
  isOpen: boolean;
  onClose: () => void;
  jobId?: string;
  initialClientId?: string;
}

type CostCenter = {
  id: string;
  name: string;
  code: string;
  companyId: string | null;
  divisionId: string | null;
};

export default function JobModal({ isOpen, onClose, jobId, initialClientId }: JobModalProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isEditing = !!jobId;
  
  const { data: cities = [], isLoading: isLoadingCities } = useAllIBGECities();
  const [professionPopoverOpen, setProfessionPopoverOpen] = useState(false);
  const [clientPopoverOpen, setClientPopoverOpen] = useState(false);
  const [divisionPopoverOpen, setDivisionPopoverOpen] = useState(false);
  const [costCenterPopoverOpen, setCostCenterPopoverOpen] = useState(false);
  const [managerPopoverOpen, setManagerPopoverOpen] = useState(false);
  const [approvalWorkflowPopoverOpen, setApprovalWorkflowPopoverOpen] = useState(false);
  const [openingReasonPopoverOpen, setOpeningReasonPopoverOpen] = useState(false);
  const [terminationReasonPopoverOpen, setTerminationReasonPopoverOpen] = useState(false);
  const [genderPopoverOpen, setGenderPopoverOpen] = useState(false);
  const [contractTypePopoverOpen, setContractTypePopoverOpen] = useState(false);
  const [jobTypePopoverOpen, setJobTypePopoverOpen] = useState(false);
  const [experiencePopoverOpen, setExperiencePopoverOpen] = useState(false);
  const [unhealthinessPopoverOpen, setUnhealthinessPopoverOpen] = useState(false);
  const [statusPopoverOpen, setStatusPopoverOpen] = useState(false);
  const [kanbanPopoverOpen, setKanbanPopoverOpen] = useState(false);
  const [cityPopoverOpen, setCityPopoverOpen] = useState(false);
  const [citySearchTerm, setCitySearchTerm] = useState("");
  const [workScalePopoverOpen, setWorkScalePopoverOpen] = useState(false);
  const [clientHasNoPositions, setClientHasNoPositions] = useState(false);
  const [userAwareOfIrregularity, setUserAwareOfIrregularity] = useState(false);
  const [costCenters, setCostCenters] = useState<CostCenter[]>([]);
  const [activeTab, setActiveTab] = useState("basic");
  const [attachments, setAttachments] = useState<Array<{
    id?: string;
    fileName: string;
    fileUrl: string;
    fileType?: string;
    fileSize?: number;
  }>>([]);
  const [isUploadingAttachment, setIsUploadingAttachment] = useState(false);

  const isPoJob = isEditing && !!(jobData as any)?.purchaseOrder;

  // Funções de validação por aba
  const isBasicTabValid = () => {
    if (isPoJob) return true;
    const values = form.getValues();
    return !!(values.clientId && values.department && values.professionId && values.companyId && values.divisionId && values.costCenterId);
  };

  const isDetailsTabValid = () => {
    if (isPoJob) return true;
    const values = form.getValues();
    const basicValid = !!(
      values.openingDate && 
      values.startDate && 
      values.admissionDate &&
      values.openingReason && 
      values.vacancyQuantity && 
      values.gender &&
      values.ageRangeMin &&
      values.ageRangeMax &&
      values.specifications &&
      values.description?.trim()
    );
    
    if (values.hasNR && (!values.nrTypes || (Array.isArray(values.nrTypes) ? values.nrTypes.length === 0 : !values.nrTypes.trim()))) {
      return false;
    }
    
    if (values.requiresCNH && !values.cnhCategories) {
      return false;
    }
    
    if (values.requiresCourse && !values.courseDescription?.trim()) {
      return false;
    }
    
    if (values.openingReason === "substituicao" && !values.replacementEmployeeName?.trim()) {
      return false;
    }
    
    return basicValid;
  };

  const isWorkTabValid = () => {
    if (isPoJob) return true;
    const values = form.getValues();
    return !!(values.workScaleId && values.workHours && values.location && values.state && values.contractType && values.jobType && values.experienceTime);
  };

  const isSalaryTabValid = () => {
    if (isPoJob) return true;
    const values = form.getValues();
    return !!(values.salaryMin && values.bonus);
  };

  const canNavigateToTab = (targetTab: string) => {
    if (isPoJob) return true;
    const tabs = ["basic", "details", "work", "salary", "config"];
    const targetIndex = tabs.indexOf(targetTab);
    const currentIndex = tabs.indexOf(activeTab);
    
    if (targetIndex <= currentIndex) return true;
    
    for (let i = 0; i < targetIndex; i++) {
      const tab = tabs[i];
      if (tab === "basic" && !isBasicTabValid()) return false;
      if (tab === "details" && !isDetailsTabValid()) return false;
      if (tab === "work" && !isWorkTabValid()) return false;
      if (tab === "salary" && !isSalaryTabValid()) return false;
    }
    return true;
  };

  const canGoNext = () => {
    if (isPoJob) return true;
    if (activeTab === "basic") return isBasicTabValid();
    if (activeTab === "details") return isDetailsTabValid();
    if (activeTab === "work") return isWorkTabValid();
    if (activeTab === "salary") return isSalaryTabValid();
    return true;
  };

  // Handler para mudança de aba com validação
  const handleTabChange = (newTab: string) => {
    if (canNavigateToTab(newTab)) {
      setActiveTab(newTab);
    } else {
      toast({
        title: "Campos obrigatórios pendentes",
        description: "Preencha todos os campos obrigatórios antes de avançar.",
        variant: "destructive",
      });
    }
  };

  // Função para obter a data de hoje no formato YYYY-MM-DD
  const getTodayDate = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const getEffectiveSlaLimit = () => {
    const divId = form.getValues("divisionId");
    if (divId && divisions) {
      const div = divisions.find(d => d.id === divId);
      if (div?.slaLimit) return div.slaLimit;
    }
    if (selectedClient?.slaLimit) return selectedClient.slaLimit;
    return 14;
  };

  const getMinStartDate = (openingDate: string) => {
    if (!openingDate) return '';
    const slaLimit = getEffectiveSlaLimit();
    const opening = new Date(openingDate);
    opening.setDate(opening.getDate() + slaLimit);
    const year = opening.getFullYear();
    const month = String(opening.getMonth() + 1).padStart(2, '0');
    const day = String(opening.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Função para formatar valor em R$ (máscara de moeda brasileira)
  const formatCurrency = (value: string): string => {
    const numericValue = value.replace(/\D/g, '');
    if (!numericValue) return '';
    const number = parseInt(numericValue, 10) / 100;
    return number.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  };

  // Função para converter valor formatado para número decimal (para salvar no banco)
  const parseCurrencyToNumber = (value: string): string => {
    if (!value) return '';
    const cleanValue = value.replace(/\./g, '').replace(',', '.');
    return cleanValue;
  };

  const { data: companies } = useQuery<CompaniesListResponse>({
    queryKey: ["/api/companies"],
  });

  const { data: professions } = useQuery<Profession[]>({
    queryKey: ["/api/professions"],
  });

  const { data: clients } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const { data: workScales } = useQuery<WorkScale[]>({
    queryKey: ["/api/work-scales"],
  });

  const { data: terminationReasons = [] } = useQuery<{ id: string; name: string; description?: string; isActive: boolean }[]>({
    queryKey: ["/api/termination-reasons"],
  });

  const { data: divisions } = useQuery<Division[]>({
    queryKey: ["/api/user-divisions"],
  });

  type UserOption = {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
    role: string;
  };

  const { data: users = [] } = useQuery<UserOption[]>({
    queryKey: ["/api/users"],
  });

  const { data: workflows } = useQuery<any[]>({
    queryKey: ["/api/workflows"],
  });

  type KanbanBoard = {
    id: string;
    name: string;
    isDefault: boolean;
  };

  const { data: kanbanBoards = [] } = useQuery<KanbanBoard[]>({
    queryKey: ["/api/kanban-boards"],
  });

  const defaultKanban = kanbanBoards.find(board => board.isDefault) || kanbanBoards[0];

  type JobStatus = {
    id: string;
    key: string;
    label: string;
    variant: "default" | "secondary" | "destructive" | "outline";
    displayOrder: number;
    isDefault?: boolean;
    isActive: boolean;
  };

  const { data: jobStatuses = [] } = useQuery<JobStatus[]>({
    queryKey: ["/api/job-statuses"],
  });

  // Get default job status (the one with displayOrder = 0)
  const defaultJobStatus = jobStatuses.find(status => status.displayOrder === 0) || jobStatuses.find(status => status.key === "aberto");
  const defaultStatusKey = defaultJobStatus?.key || "aberto";

  // Mutation to sync professions from Senior API
  const syncProfessionsMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/senior-integration/import-professions");
      return response as unknown as {
        success: boolean;
        imported: number;
        updated: number;
        skipped: number;
        total: number;
        message: string;
      };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/professions"] });
      toast({
        title: "✅ Sincronização concluída",
        description: `${data.imported} profissões importadas, ${data.updated} atualizadas`,
      });
    },
    onError: (error: any) => {
      // Silently ignore if Senior is not configured - no toast for auto-sync failures
      const errorMsg = error?.message || '';
      if (errorMsg.includes('não está configurada') || errorMsg.includes('not configured')) {
        console.log('Senior integration not configured, skipping sync');
        return;
      }
      toast({
        title: "❌ Erro na sincronização",
        description: error.message || "Erro ao sincronizar profissões com Senior HCM",
        variant: "destructive",
      });
    },
  });

  // Mutation to sync divisions from Senior API
  const syncDivisionsMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/senior-integration/import-divisions");
      return response as unknown as {
        success: boolean;
        imported: number;
        updated: number;
        skipped: number;
        total: number;
        message: string;
      };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/user-divisions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/divisions"] });
      toast({
        title: "✅ Divisões sincronizadas",
        description: `${data.imported} divisões importadas, ${data.updated} atualizadas`,
      });
    },
    onError: (error: any) => {
      // Silently ignore if Senior is not configured
      const errorMsg = error?.message || '';
      if (errorMsg.includes('não está configurada') || errorMsg.includes('not configured')) {
        console.log('Senior integration not configured, skipping sync');
        return;
      }
      toast({
        title: "❌ Erro na sincronização",
        description: error.message || "Erro ao sincronizar divisões com Senior HCM",
        variant: "destructive",
      });
    },
  });

  // Mutation to sync cost centers from Senior API
  const syncCostCentersMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/senior-integration/import-cost-centers");
      return response as unknown as {
        success: boolean;
        imported: number;
        updated: number;
        skipped: number;
        total: number;
        message: string;
        cached?: boolean;
      };
    },
    onSuccess: async (data) => {
      // Reload cost centers after sync
      const costCentersData = await apiRequest("GET", "/api/cost-centers");
      setCostCenters(costCentersData as unknown as CostCenter[]);
      
      if (!data.cached) {
        toast({
          title: "✅ Centros de custo sincronizados",
          description: `${data.imported} centros importados, ${data.updated} atualizados`,
        });
      }
    },
    onError: (error: any) => {
      // Silently ignore if Senior is not configured
      const errorMsg = error?.message || '';
      if (errorMsg.includes('não está configurada') || errorMsg.includes('not configured')) {
        console.log('Senior integration not configured, skipping sync');
        return;
      }
      toast({
        title: "❌ Erro na sincronização",
        description: error.message || "Erro ao sincronizar centros de custo com Senior HCM",
        variant: "destructive",
      });
    },
  });

  const defaultStatusLabel = defaultJobStatus?.label || "ABERTO";

  // Fetch job creation quota policy
  type SystemSetting = {
    key: string;
    value: string;
  };

  const { data: quotaPolicy } = useQuery<SystemSetting>({
    queryKey: ["/api/settings", "job_creation_quota_policy"],
    queryFn: async () => {
      const res = await fetch("/api/settings/job_creation_quota_policy", {
        credentials: "include",
      });
      if (!res.ok) {
        return { key: "job_creation_quota_policy", value: "require_approval" };
      }
      return res.json();
    },
  });

  const { data: jobData } = useQuery<JobWithDetails>({
    queryKey: ["/api/jobs", jobId],
    enabled: isEditing,
  });

  const form = useForm<JobFormData>({
    resolver: async (values, context, options) => {
      const schema = isPoJob ? poJobFormSchema : jobFormSchema;
      return zodResolver(schema)(values, context, options);
    },
    defaultValues: {
      professionId: "",
      description: "",
      department: "",
      location: "",
      costCenterDescription: "",
      purchaseOrder: "",
      state: "",
      admissionDate: "",
      status: defaultStatusKey,
      vacancyQuantity: "1",
      unhealthinessLevel: "nao",
      hasHazardPay: false,
      hasMealVoucher: false,
      hasFoodVoucher: false,
      hasTransportVoucher: false,
      hasHealthInsurance: false,
      hasChartered: false,
      hasOnSiteMeal: false,
      hasBasicBasketVA: false,
      hasPhysicalBasicBasket: false,
      salaryMin: "",
      openingDate: getTodayDate(),
      kanbanBoardId: defaultKanban?.id || "",
      experienceTime: "",
      hasNR: false,
      nrTypes: "",
      requiresCNH: false,
      cnhCategories: "",
      requiresCourse: false,
      courseDescription: "",
    },
  });

  // CRITICAL: Reset form completely when opening modal for NEW job creation
  // This ensures the form is always clean and doesn't retain data from previously edited jobs
  React.useEffect(() => {
    if (isOpen && !isEditing) {
      form.reset({
        professionId: "",
        description: "",
        department: "",
        location: "",
        companyId: "",
        divisionId: "",
        costCenterId: "",
        costCenterDescription: "",
        purchaseOrder: "",
        state: "",
        admissionDate: "",
        workPosition: "",
        managerId: "",
        contractType: undefined,
        jobType: undefined,
        status: defaultStatusKey,
        salaryMin: "",
        salaryMax: "",
        openingDate: getTodayDate(),
        startDate: "",
        openingReason: undefined,
        replacementEmployeeName: "",
        terminationDate: "",
        terminationReasonId: "",
        ageRangeMin: "",
        ageRangeMax: "",
        specifications: "",
        clientId: initialClientId || "",
        vacancyQuantity: "1",
        gender: undefined,
        workScaleId: "",
        workHours: "",
        experienceTime: "",
        bonus: "",
        hasHazardPay: false,
        unhealthinessLevel: "nao",
        hasMealVoucher: false,
        mealVoucherValue: "",
        hasFoodVoucher: false,
        foodVoucherValue: "",
        hasTransportVoucher: false,
        transportVoucherValue: "",
        hasHealthInsurance: false,
        hasChartered: false,
        hasOnSiteMeal: false,
        hasBasicBasketVA: false,
        basicBasketVAValue: "",
        hasPhysicalBasicBasket: false,
        kanbanBoardId: defaultKanban?.id || "",
        approvalWorkflowId: "",
        hasNR: false,
        nrTypes: "",
        requiresCNH: false,
        cnhCategories: "",
        requiresCourse: false,
        courseDescription: "",
      });
      setAttachments([]);
      setActiveTab("basic");
      setClientHasNoPositions(false);
      setUserAwareOfIrregularity(false);
    }
  }, [isOpen, isEditing, defaultKanban, defaultStatusKey, initialClientId]);

  // Set default kanban when creating a new job
  React.useEffect(() => {
    if (!isEditing && defaultKanban && !form.getValues("kanbanBoardId")) {
      form.setValue("kanbanBoardId", defaultKanban.id);
    }
  }, [isEditing, defaultKanban, form]);

  // Set initial client when provided (from RealTime dashboard)
  React.useEffect(() => {
    if (!isEditing && initialClientId && !form.getValues("clientId")) {
      form.setValue("clientId", initialClientId);
    }
  }, [isEditing, initialClientId, form]);

  // Update form when job data is loaded
  React.useEffect(() => {
    if (isEditing && jobData && !form.formState.isDirty) {
      form.reset({
        professionId: jobData.professionId || "",
        divisionId: jobData.divisionId || "",
        description: jobData.description || "",
        department: jobData.department || "",
        location: jobData.location || "",
        companyId: jobData.companyId || "",
        costCenterId: jobData.costCenterId || "",
        costCenterDescription: jobData.costCenterDescription || "",
        purchaseOrder: (jobData as any).purchaseOrder || "",
        state: (jobData as any).state || "",
        admissionDate: (jobData as any).admissionDate ? new Date((jobData as any).admissionDate).toISOString().split('T')[0] : "",
        workPosition: (jobData as any).workPosition || "",
        managerId: (jobData as any).managerId || "",
        contractType: jobData.contractType || "clt",
        jobType: jobData.jobType || "produtiva",
        status: jobData.status || defaultStatusKey,
        salaryMin: jobData.salaryMin || "",
        salaryMax: (jobData as any).salaryMax || "",
        openingDate: jobData.openingDate ? new Date(jobData.openingDate).toISOString().split('T')[0] : getTodayDate(),
        startDate: jobData.startDate ? new Date(jobData.startDate).toISOString().split('T')[0] : "",
        openingReason: jobData.openingReason || "aumento_quadro",
        replacementEmployeeName: jobData.replacementEmployeeName || "",
        terminationDate: (jobData as any).terminationDate ? new Date((jobData as any).terminationDate).toISOString().split('T')[0] : "",
        terminationReasonId: (jobData as any).terminationReasonId || "",
        ageRangeMin: jobData.ageRangeMin?.toString() || "18",
        ageRangeMax: jobData.ageRangeMax?.toString() || "60",
        specifications: jobData.specifications || "",
        clientId: jobData.clientId || "",
        vacancyQuantity: jobData.vacancyQuantity?.toString() || "1",
        gender: jobData.gender || "indiferente",
        workScaleId: jobData.workScaleId || "",
        workHours: jobData.workHours || "",
        experienceTime: jobData.experienceTime || "",
        bonus: jobData.bonus || "",
        hasHazardPay: jobData.hasHazardPay || false,
        unhealthinessLevel: jobData.unhealthinessLevel || "nao",
        hasMealVoucher: (jobData as any).hasMealVoucher || false,
        mealVoucherValue: (jobData as any).mealVoucherValue ? parseFloat((jobData as any).mealVoucherValue).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "",
        hasFoodVoucher: (jobData as any).hasFoodVoucher || false,
        foodVoucherValue: (jobData as any).foodVoucherValue ? parseFloat((jobData as any).foodVoucherValue).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "",
        hasTransportVoucher: (jobData as any).hasTransportVoucher || false,
        transportVoucherValue: (jobData as any).transportVoucherValue ? parseFloat((jobData as any).transportVoucherValue).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "",
        hasHealthInsurance: (jobData as any).hasHealthInsurance || false,
        hasChartered: (jobData as any).hasChartered || false,
        hasOnSiteMeal: (jobData as any).hasOnSiteMeal || false,
        hasBasicBasketVA: (jobData as any).hasBasicBasketVA || false,
        basicBasketVAValue: (jobData as any).basicBasketVAValue ? parseFloat((jobData as any).basicBasketVAValue).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "",
        hasPhysicalBasicBasket: (jobData as any).hasPhysicalBasicBasket || false,
        kanbanBoardId: jobData.kanbanBoardId || defaultKanban?.id || "",
        approvalWorkflowId: (jobData as any).approvalWorkflowId || "",
        hasNR: (jobData as any).hasNR || false,
        nrTypes: (jobData as any).nrTypes || "",
        requiresCNH: (jobData as any).requiresCNH || false,
        cnhCategories: (jobData as any).cnhCategories || "",
        requiresCourse: (jobData as any).requiresCourse || false,
        courseDescription: (jobData as any).courseDescription || "",
      });
      
      // Load existing attachments from API
      if (jobId) {
        fetch(`/api/jobs/${jobId}/attachments`, { credentials: 'include' })
          .then(res => res.ok ? res.json() : [])
          .then(data => setAttachments(data))
          .catch(err => console.error('Error loading attachments:', err));
      }
    }
  }, [isEditing, jobData, form, defaultKanban, jobId]);

  // Watch form values
  const selectedCompanyId = form.watch("companyId");
  const selectedProfessionId = form.watch("professionId");
  const selectedClientId = form.watch("clientId");
  const openingReason = form.watch("openingReason");
  const selectedCostCenterId = form.watch("costCenterId");
  const watchedOpeningDate = form.watch("openingDate");
  const watchedDepartment = form.watch("department");
  const watchedDivisionId = form.watch("divisionId");

  const { data: employees = [] } = useQuery<Employee[]>({
    queryKey: ["/api/companies", selectedCompanyId, "employees"],
    enabled: !!selectedCompanyId && openingReason !== "substituicao",
  });

  // Fetch employees from Senior for replacement vacancies
  const { data: seniorEmployees = [], isLoading: isLoadingClientEmployees } = useQuery<any[]>({
    queryKey: ["/api/senior-integration/employees"],
    enabled: openingReason === "substituicao",
  });

  // State for employee search
  const [employeeSearchOpen, setEmployeeSearchOpen] = useState(false);
  const [employeeSearchValue, setEmployeeSearchValue] = useState("");

  // Filter active employees by cost center when available
  const activeClientEmployees = React.useMemo(() => {
    if (!seniorEmployees || seniorEmployees.length === 0) return [];
    
    // Filter by cost center if selected
    let filtered = seniorEmployees.filter((emp: any) => emp.sitafa === 'A' || emp.status === 'ativo');
    
    if (selectedCostCenterId) {
      // Find the cost center code to match with Senior data
      const selectedCC = costCenters.find(cc => cc.id === selectedCostCenterId);
      if (selectedCC?.code) {
        filtered = filtered.filter((emp: any) => 
          emp.codccu === selectedCC.code || emp.costCenterCode === selectedCC.code
        );
      }
    }
    
    return filtered.map((emp: any) => ({
      id: emp.numcad || emp.id || String(Math.random()),
      name: emp.nomfun || emp.name || 'Sem nome',
      position: emp.titcar || emp.position || '',
      status: 'ativo' as const,
    }));
  }, [seniorEmployees, selectedCostCenterId, costCenters]);

  // Load all cost centers once (filtered by division in the form)
  useEffect(() => {
    const loadCostCenters = async () => {
      try {
        // Load cost centers from cache only - no automatic Senior sync
        const response = await fetch('/api/cost-centers', {
          credentials: 'include',
        });
        if (response.ok) {
          const data = await response.json();
          setCostCenters(data);
        } else {
          setCostCenters([]);
        }
      } catch (error) {
        console.error('Error loading cost centers:', error);
        setCostCenters([]);
      }
    };
    
    loadCostCenters();
  }, []); // Load once when component mounts

  // Clear cost center selection when division changes
  React.useEffect(() => {
    const subscription = form.watch((value, { name }) => {
      if (name === "department") {
        const selectedDepartment = value.department;
        const selectedCostCenterId = value.costCenterId;
        
        const TELOS_ORG_ID = "ea411390-2cdd-42ba-8dca-f8a466f71e57";
        const effOrgId = (user as any)?.impersonatedOrganizationId || user?.organizationId;
        const isTelosOrg = effOrgId === TELOS_ORG_ID;

        if (!isTelosOrg && selectedDepartment && selectedCostCenterId && costCenters.length > 0 && divisions) {
          // Find the selected division
          const selectedDivision = divisions.find(d => d.name === selectedDepartment);
          // Find the selected cost center
          const selectedCostCenter = costCenters.find(cc => cc.id === selectedCostCenterId);
          
          // Clear if cost center doesn't belong to the selected division
          if (selectedDivision && selectedCostCenter && 
              selectedCostCenter.divisionId !== selectedDivision.id) {
            form.setValue("costCenterId", "");
          }
        }
      }
    });
    return () => subscription.unsubscribe();
  }, [costCenters, divisions, form]);

  // Fetch selected client data and its employees
  const { data: selectedClient } = useQuery<any>({
    queryKey: ["/api/clients", selectedClientId],
    enabled: !!selectedClientId,
  });

  // Get profession limits for selected client
  const { data: professionLimits = [] } = useQuery<SelectClientProfessionLimit[]>({
    queryKey: ["/api/clients", selectedClientId, "profession-limits"],
    enabled: !!selectedClientId && !isEditing,
  });

  // Get jobs for selected client and profession
  const { data: allJobs = [] } = useQuery<any[]>({
    queryKey: ["/api/jobs"],
    enabled: !!selectedClientId && !!selectedProfessionId && !isEditing,
  });

  // Get selected profession
  const selectedProfession = professions?.find(p => p.id === selectedProfessionId);

  // Check if selected profession has available positions for this client
  React.useEffect(() => {
    if (!isEditing && selectedClientId && selectedProfessionId && professionLimits && allJobs) {
      // Find the limit for this specific profession
      const professionLimit = professionLimits.find(
        (limit) => limit.professionId === selectedProfessionId
      );

      if (professionLimit) {
        // Count active jobs for this client and profession
        const activeJobsCount = allJobs.filter(
          (job: any) =>
            job.clientId === selectedClientId &&
            job.professionId === selectedProfessionId &&
            !['admitido', 'cancelada'].includes(job.status)
        ).length;

        const availablePositions = professionLimit.maxJobs - activeJobsCount;
        setClientHasNoPositions(availablePositions <= 0);
      } else {
        // No limit configured for this profession - allow creation
        setClientHasNoPositions(false);
      }
      
      // Reset awareness when client or profession changes
      setUserAwareOfIrregularity(false);
    } else {
      setClientHasNoPositions(false);
      setUserAwareOfIrregularity(false);
    }
  }, [isEditing, selectedClientId, selectedProfessionId, professionLimits, allJobs]);

  React.useEffect(() => {
    if (watchedOpeningDate) {
      const currentStartDate = form.getValues("startDate");
      if (currentStartDate) {
        const slaMin = getMinStartDate(watchedOpeningDate);
        if (slaMin && currentStartDate < slaMin) {
          form.setValue("startDate", slaMin);
        }
      }
    }
  }, [watchedOpeningDate, watchedDivisionId, selectedClient, divisions]);

  // Auto-adjust vacancy quantity when opening reason is "substituicao"
  React.useEffect(() => {
    if (openingReason === "substituicao") {
      form.setValue("vacancyQuantity", "1");
    }
  }, [openingReason, form]);

  // Auto-select workflow and manager when division changes
  React.useEffect(() => {
    const selectedDepartment = form.watch("department");
    
    if (selectedDepartment && workflows && divisions) {
      // Find the selected division
      const selectedDivision = divisions.find(d => d.name === selectedDepartment);
      
      if (selectedDivision) {
        // Set divisionId for the job
        form.setValue("divisionId", selectedDivision.id);
        
        // Auto-fill manager from division if division has a manager
        if (selectedDivision.managerId) {
          form.setValue("managerId", selectedDivision.managerId);
        }
        
        // Filter workflows by division
        const divisonWorkflows = workflows.filter(w => w.divisionId === selectedDivision.id);
        
        // If there are workflows for this division, auto-select the first one (or default)
        if (divisonWorkflows.length > 0) {
          const defaultWorkflow = divisonWorkflows.find(w => w.isDefault) || divisonWorkflows[0];
          form.setValue("approvalWorkflowId", defaultWorkflow.id);
        } else {
          // No workflows for this division - clear selection
          form.setValue("approvalWorkflowId", undefined);
        }
      }
    }
  }, [form.watch("department"), workflows, divisions, form]);

  // Auto-fill work hours when work scale is selected
  React.useEffect(() => {
    const selectedWorkScaleId = form.watch("workScaleId");
    
    if (selectedWorkScaleId && workScales) {
      const selectedWorkScale = workScales.find(ws => ws.id === selectedWorkScaleId);
      
      if (selectedWorkScale) {
        // Format work hours based on scale data
        let workHoursText = selectedWorkScale.name;
        
        // Add time range if available
        if (selectedWorkScale.startTime && selectedWorkScale.endTime) {
          workHoursText += ` (${selectedWorkScale.startTime} às ${selectedWorkScale.endTime})`;
          
          // Add break intervals if they exist
          if (selectedWorkScale.breakIntervals && selectedWorkScale.breakIntervals.trim() !== "") {
            workHoursText += ` - Intervalos: ${selectedWorkScale.breakIntervals}`;
          }
        } else if (selectedWorkScale.description && selectedWorkScale.description.trim() !== "") {
          // Add description if times are not defined
          workHoursText += ` - ${selectedWorkScale.description}`;
        }
        
        // Always update with the work scale name
        form.setValue("workHours", workHoursText);
      }
    }
  }, [form.watch("workScaleId"), workScales, form]);

  const createJobMutation = useMutation({
    mutationFn: async (data: JobFormData) => {
      // Convert form data to API format and remove invalid fields
      const apiData: any = {
        professionId: data.professionId,
        companyId: data.companyId,
        divisionId: data.divisionId || undefined,
        description: data.description || undefined,
        costCenterId: data.costCenterId || undefined,
        costCenterDescription: data.costCenterDescription || undefined,
        purchaseOrder: data.purchaseOrder || undefined,
        state: data.state || undefined,
        city: data.location ? data.location.split(" - ")[0]?.trim() : undefined,
        admissionDate: data.admissionDate ? new Date(data.admissionDate).toISOString() : undefined,
        managerId: data.managerId || undefined,
        department: data.department || undefined,
        location: data.location || undefined,
        contractType: data.contractType,
        jobType: data.jobType || undefined,
        salaryMin: data.salaryMin || undefined,
        status: data.status,
        clientId: data.clientId || undefined,
        vacancyQuantity: data.vacancyQuantity ? parseInt(data.vacancyQuantity) : 1,
        gender: data.gender || undefined,
        workScaleId: data.workScaleId || undefined,
        workHours: data.workHours || undefined,
        experienceTime: data.experienceTime || undefined,
        bonus: data.bonus || undefined,
        hasHazardPay: data.hasHazardPay || undefined,
        unhealthinessLevel: data.unhealthinessLevel || undefined,
        openingDate: data.openingDate ? new Date(data.openingDate).toISOString() : undefined,
        startDate: data.startDate ? new Date(data.startDate).toISOString() : undefined,
        openingReason: data.openingReason || undefined,
        replacementEmployeeName: data.replacementEmployeeName || undefined,
        terminationDate: data.terminationDate ? new Date(data.terminationDate).toISOString() : undefined,
        terminationReasonId: data.terminationReasonId || undefined,
        ageRangeMin: data.ageRangeMin ? parseInt(data.ageRangeMin) : undefined,
        ageRangeMax: data.ageRangeMax ? parseInt(data.ageRangeMax) : undefined,
        specifications: data.specifications || undefined,
        approvalWorkflowId: data.approvalWorkflowId || undefined, // 🔥 IMPORTANTE: Workflow de aprovação
        attachments: (data as any).attachments || [], // 🔥 IMPORTANTE: Anexos
        // 🔥 Campos de NR, CNH e Curso
        hasNR: data.hasNR,
        nrTypes: data.nrTypes || undefined,
        requiresCNH: data.requiresCNH,
        cnhCategories: data.cnhCategories || undefined,
        requiresCourse: data.requiresCourse,
        courseDescription: data.courseDescription || undefined,
        // 🔥 Campos de Benefícios
        hasMealVoucher: data.hasMealVoucher,
        mealVoucherValue: data.mealVoucherValue || undefined,
        hasFoodVoucher: data.hasFoodVoucher,
        foodVoucherValue: data.foodVoucherValue || undefined,
        hasTransportVoucher: data.hasTransportVoucher,
        transportVoucherValue: data.transportVoucherValue || undefined,
        hasHealthInsurance: data.hasHealthInsurance,
        hasBasicBasketVA: data.hasBasicBasketVA,
        basicBasketVAValue: data.basicBasketVAValue || undefined,
        hasChartered: data.hasChartered,
        hasOnSiteMeal: data.hasOnSiteMeal,
      };
      
      // Remove undefined values to keep payload clean (but keep attachments array)
      Object.keys(apiData).forEach(key => {
        if (key === 'attachments') return; // Always keep attachments array
        if (apiData[key] === undefined || apiData[key] === "" || apiData[key] === null) {
          delete apiData[key];
        }
      });
      
      const response = await apiRequest("POST", "/api/jobs", apiData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      // Invalidate all dashboard queries
      queryClient.invalidateQueries({ 
        predicate: (query) => {
          const queryKey = query.queryKey;
          return Array.isArray(queryKey) && 
                 typeof queryKey[0] === 'string' && 
                 queryKey[0].startsWith('/api/dashboard');
        }
      });
      toast({
        title: "Sucesso",
        description: "Vaga criada com sucesso!",
      });
      onClose();
    },
    onError: (error: Error) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao criar vaga. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const updateJobMutation = useMutation({
    mutationFn: async (data: Partial<JobFormData>) => {
      // Convert form data to API format and remove invalid fields
      const apiData: any = {
        professionId: data.professionId,
        divisionId: data.divisionId || undefined,
        description: data.description || undefined,
        costCenterId: data.costCenterId || undefined,
        costCenterDescription: data.costCenterDescription || undefined,
        purchaseOrder: data.purchaseOrder || undefined,
        state: data.state || undefined,
        city: data.location ? data.location.split(" - ")[0]?.trim() : undefined,
        admissionDate: data.admissionDate ? new Date(data.admissionDate).toISOString() : undefined,
        managerId: data.managerId || undefined,
        department: data.department || undefined,
        location: data.location || undefined,
        contractType: data.contractType,
        jobType: data.jobType || undefined,
        salaryMin: data.salaryMin || undefined,
        status: data.status,
        clientId: data.clientId || undefined,
        vacancyQuantity: data.vacancyQuantity ? parseInt(data.vacancyQuantity) : undefined,
        gender: data.gender || undefined,
        workScaleId: data.workScaleId || undefined,
        workHours: data.workHours || undefined,
        experienceTime: data.experienceTime || undefined,
        bonus: data.bonus || undefined,
        hasHazardPay: data.hasHazardPay || undefined,
        unhealthinessLevel: data.unhealthinessLevel || undefined,
        openingDate: data.openingDate ? new Date(data.openingDate).toISOString() : undefined,
        startDate: data.startDate ? new Date(data.startDate).toISOString() : undefined,
        openingReason: data.openingReason || undefined,
        replacementEmployeeName: data.replacementEmployeeName || undefined,
        terminationDate: data.terminationDate ? new Date(data.terminationDate).toISOString() : undefined,
        terminationReasonId: data.terminationReasonId || undefined,
        ageRangeMin: data.ageRangeMin ? parseInt(data.ageRangeMin) : undefined,
        ageRangeMax: data.ageRangeMax ? parseInt(data.ageRangeMax) : undefined,
        specifications: data.specifications || undefined,
        // 🔥 Campos de NR, CNH e Curso
        hasNR: data.hasNR,
        nrTypes: data.nrTypes || undefined,
        requiresCNH: data.requiresCNH,
        cnhCategories: data.cnhCategories || undefined,
        requiresCourse: data.requiresCourse,
        courseDescription: data.courseDescription || undefined,
        // 🔥 Campos de Benefícios
        hasMealVoucher: data.hasMealVoucher,
        mealVoucherValue: data.mealVoucherValue || undefined,
        hasFoodVoucher: data.hasFoodVoucher,
        foodVoucherValue: data.foodVoucherValue || undefined,
        hasTransportVoucher: data.hasTransportVoucher,
        transportVoucherValue: data.transportVoucherValue || undefined,
        hasHealthInsurance: data.hasHealthInsurance,
        hasBasicBasketVA: data.hasBasicBasketVA,
        basicBasketVAValue: data.basicBasketVAValue || undefined,
        hasChartered: data.hasChartered,
        hasOnSiteMeal: data.hasOnSiteMeal,
      };
      
      // Remove undefined, empty string, and null values (but keep boolean false values)
      Object.keys(apiData).forEach(key => {
        if (apiData[key] === undefined || apiData[key] === "" || apiData[key] === null) {
          delete apiData[key];
        }
      });
      
      const response = await apiRequest("PUT", `/api/jobs/${jobId}`, apiData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId] });
      // Invalidate all dashboard queries
      queryClient.invalidateQueries({ 
        predicate: (query) => {
          const queryKey = query.queryKey;
          return Array.isArray(queryKey) && 
                 typeof queryKey[0] === 'string' && 
                 queryKey[0].startsWith('/api/dashboard');
        }
      });
      toast({
        title: "Sucesso",
        description: "Vaga atualizada com sucesso!",
      });
      onClose();
    },
    onError: (error: Error) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao atualizar vaga. Tente novamente.",
        variant: "destructive",
      });
    },
  });


  const onSubmit = (data: JobFormData) => {
    if (data.openingDate && data.startDate) {
      const slaLimit = getEffectiveSlaLimit();
      const opening = new Date(data.openingDate);
      opening.setDate(opening.getDate() + slaLimit);
      const minAllowed = opening.toISOString().split('T')[0];
      if (data.startDate < minAllowed) {
        toast({
          title: "Data de Início Inválida",
          description: `A data de início deve ser no mínimo ${slaLimit} dias após a data de abertura (SLA). Mínimo permitido: ${new Date(minAllowed).toLocaleDateString('pt-BR')}`,
          variant: "destructive",
        });
        return;
      }
    }

    const policy = quotaPolicy?.value || "require_approval";

    // Check quota policy when client has no available positions
    if (!isEditing && clientHasNoPositions) {
      if (policy === "block") {
        // Block: Completely prevent job creation
        toast({
          title: "Criação Bloqueada",
          description: "O cliente atingiu o limite de vagas. A criação de novas vagas está bloqueada pela política do sistema.",
          variant: "destructive",
        });
        return;
      } else if (policy === "require_approval" && !userAwareOfIrregularity) {
        // Require approval: User must acknowledge before creating
        toast({
          title: "Confirmação Necessária",
          description: "Você precisa confirmar estar ciente da situação irregular antes de criar esta vaga.",
          variant: "destructive",
        });
        return;
      }
      // If policy === "allow", no checks needed - proceed normally
    }

    // Converter valores de moeda para formato decimal antes de enviar
    const processedData = {
      ...data,
      mealVoucherValue: data.mealVoucherValue ? parseCurrencyToNumber(data.mealVoucherValue) : undefined,
      foodVoucherValue: data.foodVoucherValue ? parseCurrencyToNumber(data.foodVoucherValue) : undefined,
      transportVoucherValue: data.transportVoucherValue ? parseCurrencyToNumber(data.transportVoucherValue) : undefined,
      basicBasketVAValue: data.basicBasketVAValue ? parseCurrencyToNumber(data.basicBasketVAValue) : undefined,
    };

    if (isEditing) {
      // For editing, attachments are already saved to database as they're uploaded
      updateJobMutation.mutate(processedData);
    } else {
      // Mark job as created with irregularity if user acknowledged it (only for require_approval policy)
      // Include attachments array for new job creation
      const jobData = {
        ...processedData,
        createdWithIrregularity: policy === "require_approval" && clientHasNoPositions && userAwareOfIrregularity,
        attachments: attachments.map(att => ({
          fileName: att.fileName,
          fileUrl: att.fileUrl,
          fileType: att.fileType,
          fileSize: att.fileSize,
        })),
      };
      createJobMutation.mutate(jobData);
    }
  };


  const handleClose = () => {
    form.reset();
    setUserAwareOfIrregularity(false);
    setClientHasNoPositions(false);
    setActiveTab("basic"); // Reset to first tab
    setAttachments([]);
    onClose();
  };

  const handleAttachmentUpload = async (file: File) => {
    setIsUploadingAttachment(true);
    try {
      const formData = new FormData();
      formData.append('attachment', file);
      
      // If editing, also send jobId to save to database immediately
      if (isEditing && jobId) {
        formData.append('jobId', jobId);
      }
      
      const response = await fetch('/api/jobs/upload-attachment', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Erro ao enviar arquivo');
      }
      
      const result = await response.json();
      
      // Add to attachments array
      const newAttachment = {
        id: result.attachment?.id,
        fileName: result.attachment?.fileName || result.attachmentName,
        fileUrl: result.attachment?.fileUrl || result.attachmentUrl,
        fileType: result.attachment?.fileType || result.fileType,
        fileSize: result.attachment?.fileSize || result.fileSize,
      };
      
      setAttachments(prev => [...prev, newAttachment]);
      
      toast({
        title: "Sucesso",
        description: "Arquivo anexado com sucesso!",
      });
    } catch (error: any) {
      toast({
        title: "Erro",
        description: error.message || "Erro ao enviar arquivo",
        variant: "destructive",
      });
    } finally {
      setIsUploadingAttachment(false);
    }
  };

  const removeAttachment = async (index: number) => {
    const attachment = attachments[index];
    
    // If editing and attachment has an ID, delete from database
    if (isEditing && attachment.id) {
      try {
        await fetch(`/api/job-attachments/${attachment.id}`, {
          method: 'DELETE',
          credentials: 'include',
        });
      } catch (error) {
        console.error('Error deleting attachment:', error);
      }
    }
    
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  // Ref para o container scrollável
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);

  // Reset to first tab when modal opens
  useEffect(() => {
    if (isOpen) {
      setActiveTab("basic");
    }
  }, [isOpen]);

  // Scroll to top when tab changes
  useEffect(() => {
    if (scrollContainerRef.current) {
      // Force immediate scroll to top
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  return (
    <>
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent 
        className="max-w-6xl max-h-[88vh] p-0 gap-0"
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader className="px-8 py-6 border-b border-slate-200 dark:border-slate-700 bg-gradient-to-r from-blue-50/90 via-indigo-50/60 to-purple-50/30 dark:from-blue-900/30 dark:via-indigo-900/20 dark:to-purple-900/10 shrink-0">
          <div className="flex items-center gap-5">
            <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-500/30 ring-4 ring-white dark:ring-slate-800">
              <Briefcase className="h-7 w-7" />
            </div>
            <div>
              <div className="flex items-center gap-3 mb-1">
                <DialogTitle className="text-2xl font-bold text-slate-800 dark:text-white tracking-tight">
                  {isEditing ? "Editar Vaga" : "Criar Nova Vaga"}
                </DialogTitle>
                <span className="px-2.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 text-[10px] font-bold uppercase tracking-wider border border-blue-200 dark:border-blue-800">
                  Passo {activeTab === 'basic' ? '1' : activeTab === 'details' ? '2' : activeTab === 'work' ? '3' : activeTab === 'salary' ? '4' : '5'} de 5
                </span>
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">
                {isEditing ? "Atualize as informações da vaga" : "Configure os detalhes iniciais da oportunidade"}
              </p>
            </div>
          </div>
        </DialogHeader>

        {isPoJob && (
          <div className="mx-6 mt-2 px-4 py-2.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg flex items-center gap-2">
            <i className="fas fa-file-invoice text-amber-600 dark:text-amber-400 text-sm"></i>
            <span className="text-sm text-amber-700 dark:text-amber-300 font-medium">
              Vaga via PO: <strong>{(jobData as any)?.purchaseOrder}</strong> — preencha os dados aos poucos e salve a qualquer momento
            </span>
          </div>
        )}

        <div ref={scrollContainerRef} className="overflow-y-auto px-6 py-4 scrollbar-thin" style={{ maxHeight: 'calc(88vh - 140px)' }}>
            <Form {...form}>
              <form 
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && activeTab !== 'config') {
                    e.preventDefault();
                  }
                }}
                onSubmit={form.handleSubmit(onSubmit, (errors) => {
                console.log("Erros de validação:", errors);
                const errorMessages = Object.entries(errors).map(([field, error]) => 
                  `${field}: ${error?.message || 'Erro desconhecido'}`
                ).join(', ');
                
                toast({
                  title: "Erro de Validação",
                  description: `Por favor, preencha todos os campos obrigatórios. Erros: ${errorMessages}`,
                  variant: "destructive",
                });
              })}>
                <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
                  <TabsList className="flex p-1.5 gap-1 bg-slate-100 dark:bg-slate-900/50 rounded-2xl border border-slate-200 dark:border-slate-800 mb-6">
                    <TabsTrigger 
                      value="basic" 
                      data-testid="tab-basic" 
                      className="flex-1 min-w-[100px] flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl transition-all data-[state=active]:bg-white data-[state=active]:dark:bg-slate-800 data-[state=active]:text-blue-600 data-[state=active]:shadow-sm data-[state=active]:ring-1 data-[state=active]:ring-black/5 data-[state=inactive]:text-slate-500 data-[state=inactive]:hover:bg-white/50 data-[state=inactive]:hover:text-slate-700"
                    >
                      <Building2 className="h-4 w-4" />
                      <span>Básico</span>
                    </TabsTrigger>
                    <TabsTrigger 
                      value="details" 
                      data-testid="tab-details" 
                      disabled={!canNavigateToTab("details")}
                      className={cn(
                        "flex-1 min-w-[100px] flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl transition-all data-[state=active]:bg-white data-[state=active]:dark:bg-slate-800 data-[state=active]:text-blue-600 data-[state=active]:shadow-sm data-[state=active]:ring-1 data-[state=active]:ring-black/5 data-[state=inactive]:text-slate-500 data-[state=inactive]:hover:bg-white/50 data-[state=inactive]:hover:text-slate-700",
                        !canNavigateToTab("details") && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      <FileText className="h-4 w-4" />
                      <span>Detalhes</span>
                    </TabsTrigger>
                    <TabsTrigger 
                      value="work" 
                      data-testid="tab-work" 
                      disabled={!canNavigateToTab("work")}
                      className={cn(
                        "flex-1 min-w-[100px] flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl transition-all data-[state=active]:bg-white data-[state=active]:dark:bg-slate-800 data-[state=active]:text-blue-600 data-[state=active]:shadow-sm data-[state=active]:ring-1 data-[state=active]:ring-black/5 data-[state=inactive]:text-slate-500 data-[state=inactive]:hover:bg-white/50 data-[state=inactive]:hover:text-slate-700",
                        !canNavigateToTab("work") && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      <Clock className="h-4 w-4" />
                      <span>Trabalho</span>
                    </TabsTrigger>
                    <TabsTrigger 
                      value="salary" 
                      data-testid="tab-salary" 
                      disabled={!canNavigateToTab("salary")}
                      className={cn(
                        "flex-1 min-w-[100px] flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl transition-all data-[state=active]:bg-white data-[state=active]:dark:bg-slate-800 data-[state=active]:text-blue-600 data-[state=active]:shadow-sm data-[state=active]:ring-1 data-[state=active]:ring-black/5 data-[state=inactive]:text-slate-500 data-[state=inactive]:hover:bg-white/50 data-[state=inactive]:hover:text-slate-700",
                        !canNavigateToTab("salary") && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      <DollarSign className="h-4 w-4" />
                      <span>Salário</span>
                    </TabsTrigger>
                    <TabsTrigger 
                      value="config" 
                      data-testid="tab-config" 
                      disabled={!canNavigateToTab("config")}
                      className={cn(
                        "flex-1 min-w-[100px] flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl transition-all data-[state=active]:bg-white data-[state=active]:dark:bg-slate-800 data-[state=active]:text-blue-600 data-[state=active]:shadow-sm data-[state=active]:ring-1 data-[state=active]:ring-black/5 data-[state=inactive]:text-slate-500 data-[state=inactive]:hover:bg-white/50 data-[state=inactive]:hover:text-slate-700",
                        !canNavigateToTab("config") && "opacity-50 cursor-not-allowed"
                      )}
                    >
                      <Paperclip className="h-4 w-4" />
                      <span>Anexos</span>
                    </TabsTrigger>
                  </TabsList>

                  {/* ABA 1: BÁSICO */}
                  <TabsContent value="basic" className="space-y-6 mt-0">
                    <div className="relative bg-white/70 dark:bg-slate-900/50 backdrop-blur-sm rounded-2xl border border-slate-200/80 dark:border-slate-700/50 overflow-hidden shadow-sm">
                      <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-blue-500 rounded-l-2xl" />
                      <div className="px-6 py-5 border-b border-slate-200/80 dark:border-slate-700/50">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-md shadow-blue-500/20">
                            <Building2 className="h-5 w-5 text-white" />
                          </div>
                          <div>
                            <h3 className="text-base font-semibold text-slate-800 dark:text-white">
                              Informações Organizacionais
                            </h3>
                            <p className="text-sm text-slate-500 dark:text-slate-400">
                              Defina o cliente, divisão e centro de custo
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="p-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* 1. Cliente */}
                <FormField
                  control={form.control}
                  name="clientId"
                  render={({ field }) => {
                    const selectedClient = clients?.find((c) => c.id === field.value);
                    return (
                      <FormItem className="flex flex-col">
                        <FormLabel>Cliente</FormLabel>
                        <Popover open={clientPopoverOpen} onOpenChange={setClientPopoverOpen}>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant="outline"
                                role="combobox"
                                data-testid="select-client"
                                className={cn(
                                  "w-full justify-between font-normal",
                                  !field.value && "text-muted-foreground"
                                )}
                              >
                                {selectedClient ? selectedClient.name : "Selecione o cliente"}
                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                            <Command>
                              <CommandInput placeholder="Buscar cliente..." data-testid="input-search-client" />
                              <CommandList>
                                <CommandEmpty>Nenhum cliente encontrado.</CommandEmpty>
                                <CommandGroup>
                                  {clients?.map((client) => (
                                    <CommandItem
                                      key={client.id}
                                      value={client.name}
                                      onSelect={() => {
                                        field.onChange(client.id);
                                        setClientPopoverOpen(false);
                                      }}
                                    >
                                      <Check className={cn("mr-2 h-4 w-4", field.value === client.id ? "opacity-100" : "opacity-0")} />
                                      {client.name}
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

                {/* ID da Vaga (PO) - aparece logo apos selecionar cliente FEMSA */}
                {(selectedClient?.allowCustomJobCode || isPoJob) && (
                  <FormField
                    control={form.control}
                    name="purchaseOrder"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center gap-2">
                          ID da Vaga (PO)
                          {!field.value && (
                            <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 px-1.5 py-0.5 rounded">
                              Preencher
                            </span>
                          )}
                        </FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            placeholder="Ex: 67562"
                            className={!field.value ? "border-amber-400 dark:border-amber-600 focus:border-amber-500" : ""}
                            data-testid="input-purchase-order"
                          />
                        </FormControl>
                        <p className="text-xs text-muted-foreground mt-1">
                          Numero da PO que identifica esta vaga
                        </p>
                      </FormItem>
                    )}
                  />
                )}

                {/* 2. Divisão */}
                <FormField
                  control={form.control}
                  name="department"
                  render={({ field }) => {
                    const hasDivisions = divisions && divisions.length > 0;
                    
                    return (
                      <FormItem>
                        <div className="flex items-center justify-between">
                          <FormLabel>Divisão <span className="text-destructive">*</span></FormLabel>
                          {!hasDivisions && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => syncDivisionsMutation.mutate()}
                              disabled={syncDivisionsMutation.isPending}
                              className="h-6 text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300"
                              data-testid="button-sync-divisions"
                            >
                              {syncDivisionsMutation.isPending ? (
                                <>
                                  <RefreshCw className="h-3 w-3 mr-1 animate-spin" />
                                  Sincronizando...
                                </>
                              ) : (
                                <>
                                  <RefreshCw className="h-3 w-3 mr-1" />
                                  Sincronizar com Senior
                                </>
                              )}
                            </Button>
                          )}
                        </div>
                        {!hasDivisions && (
                          <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-md mb-2">
                            <div className="flex items-start gap-2">
                              <i className="fas fa-exclamation-triangle text-amber-600 dark:text-amber-400 text-sm mt-0.5"></i>
                              <div>
                                <p className="text-sm text-amber-800 dark:text-amber-200 font-medium">
                                  Nenhuma divisão cadastrada
                                </p>
                                <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">
                                  Clique em "Sincronizar com Senior" para importar divisões
                                </p>
                              </div>
                            </div>
                          </div>
                        )}
                        <Popover open={divisionPopoverOpen} onOpenChange={setDivisionPopoverOpen}>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant="outline"
                                role="combobox"
                                data-testid="select-department"
                                className={cn(
                                  "w-full justify-between font-normal",
                                  !field.value && "text-muted-foreground"
                                )}
                              >
                                {field.value || "Selecione uma divisão"}
                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                            <Command>
                              <CommandInput placeholder="Buscar divisão..." data-testid="input-search-division" />
                              <CommandList>
                                <CommandEmpty>Nenhuma divisão encontrada.</CommandEmpty>
                                <CommandGroup>
                                  {divisions?.map((division) => (
                                    <CommandItem
                                      key={division.id}
                                      value={division.name}
                                      onSelect={() => {
                                        field.onChange(division.name);
                                        setDivisionPopoverOpen(false);
                                      }}
                                    >
                                      <Check className={cn("mr-2 h-4 w-4", field.value === division.name ? "opacity-100" : "opacity-0")} />
                                      {division.name}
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

                {/* 3. Centro de Custo */}
                <FormField
                  control={form.control}
                  name="costCenterId"
                  render={({ field }) => {
                    const selectedDepartment = form.watch("department");
                    
                    // Find division ID by name
                    const selectedDivision = divisions?.find(d => d.name === selectedDepartment);
                    
                    // Filter cost centers by division
                    // For Telos: show all cost centers (including those without division)
                    // For other orgs: show only cost centers matching the selected division
                    const TELOS_ORG_ID = "ea411390-2cdd-42ba-8dca-f8a466f71e57";
                    const effectiveOrgId = (user as any)?.impersonatedOrganizationId || user?.organizationId;
                    const isTelos = effectiveOrgId === TELOS_ORG_ID;
                    const filteredCostCenters = isTelos
                      ? costCenters
                      : selectedDivision
                        ? costCenters.filter(cc => cc.divisionId === selectedDivision.id)
                        : [];

                    const isDisabled = !selectedDepartment;

                    // Auto-fill company when cost center is selected
                    const handleCostCenterChange = (costCenterId: string) => {
                      field.onChange(costCenterId);
                      
                      // Find the selected cost center and auto-fill the company
                      const selectedCostCenter = costCenters.find(cc => cc.id === costCenterId);
                      if (selectedCostCenter && selectedCostCenter.companyId) {
                        form.setValue('companyId', selectedCostCenter.companyId);
                      }
                    };

                    return (
                      <FormItem>
                        <FormLabel>Centro de Custo (Estabelecimento) <span className="text-destructive">*</span></FormLabel>
                        {costCenters.length === 0 && syncCostCentersMutation.isPending && (
                          <div className="p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-md mb-2">
                            <div className="flex items-start gap-2">
                              <i className="fas fa-spinner text-blue-600 dark:text-blue-400 text-sm mt-0.5 animate-spin"></i>
                              <div>
                                <p className="text-sm text-blue-800 dark:text-blue-200 font-medium">
                                  Sincronizando centros de custo...
                                </p>
                                <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                                  Sincronização automática 1x por dia. Aguarde...
                                </p>
                              </div>
                            </div>
                          </div>
                        )}
                        <Popover open={costCenterPopoverOpen} onOpenChange={setCostCenterPopoverOpen}>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant="outline"
                                role="combobox"
                                disabled={isDisabled}
                                data-testid="select-cost-center"
                                className={cn(
                                  "w-full justify-between font-normal",
                                  !field.value && "text-muted-foreground"
                                )}
                              >
                                {field.value
                                  ? (() => {
                                      const cc = filteredCostCenters.find(c => c.id === field.value);
                                      return cc ? `${cc.code} - ${cc.name}` : "Selecione um centro de custo";
                                    })()
                                  : !selectedDepartment 
                                    ? "Selecione primeiro uma divisão"
                                    : filteredCostCenters.length === 0
                                      ? "Nenhum centro de custo disponível"
                                      : "Selecione um centro de custo"}
                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                            <Command>
                              <CommandInput placeholder="Buscar centro de custo..." data-testid="input-search-cost-center" />
                              <CommandList>
                                <CommandEmpty>Nenhum centro de custo encontrado.</CommandEmpty>
                                <CommandGroup>
                                  {filteredCostCenters.map((costCenter) => (
                                    <CommandItem
                                      key={costCenter.id}
                                      value={`${costCenter.code} ${costCenter.name}`}
                                      onSelect={() => {
                                        handleCostCenterChange(costCenter.id);
                                        setCostCenterPopoverOpen(false);
                                      }}
                                    >
                                      <Check className={cn("mr-2 h-4 w-4", field.value === costCenter.id ? "opacity-100" : "opacity-0")} />
                                      {costCenter.code} - {costCenter.name}
                                    </CommandItem>
                                  ))}
                                </CommandGroup>
                              </CommandList>
                            </Command>
                          </PopoverContent>
                        </Popover>
                        {isDisabled && (
                          <p className="text-xs text-muted-foreground mt-1">
                            Selecione uma divisão para ver os centros de custo
                          </p>
                        )}
                        {!isDisabled && filteredCostCenters.length === 0 && (
                          <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                            ⚠️ Não há centros de custo cadastrados para a divisão {selectedDepartment}
                          </p>
                        )}
                        {!isDisabled && filteredCostCenters.length > 0 && (
                          <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                            💡 A empresa será preenchida automaticamente ao selecionar o centro de custo
                          </p>
                        )}
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />

                {/* 4. Empresa */}
                <FormField
                  control={form.control}
                  name="companyId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Empresa</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value} disabled>
                        <FormControl>
                          <SelectTrigger data-testid="select-company">
                            <SelectValue placeholder="Selecione um centro de custo para preencher automaticamente" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {Array.isArray(companies) && companies.map((company: any) => (
                            <SelectItem key={company.id} value={company.id}>
                              {company.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground mt-1">
                        Este campo é preenchido automaticamente ao selecionar o centro de custo
                      </p>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* 5. Profissão */}
                <FormField
                  control={form.control}
                  name="professionId"
                  render={({ field }) => {
                    const activeProfessions = Array.isArray(professions) 
                      ? professions.filter(p => p.isActive).sort((a, b) => 
                          (a.category || "").localeCompare(b.category || "") || a.name.localeCompare(b.name)
                        )
                      : [];
                    
                    const selectedProfession = activeProfessions.find(p => p.id === field.value);
                    
                    return (
                      <FormItem className="flex flex-col">
                        <div className="flex items-center justify-between">
                          <FormLabel>Profissão *</FormLabel>
                          {activeProfessions.length === 0 && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => syncProfessionsMutation.mutate()}
                              disabled={syncProfessionsMutation.isPending}
                              className="h-6 text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300"
                              data-testid="button-sync-professions"
                            >
                              {syncProfessionsMutation.isPending ? (
                                <>
                                  <RefreshCw className="h-3 w-3 mr-1 animate-spin" />
                                  Sincronizando...
                                </>
                              ) : (
                                <>
                                  <RefreshCw className="h-3 w-3 mr-1" />
                                  Sincronizar com Senior
                                </>
                              )}
                            </Button>
                          )}
                        </div>
                        {activeProfessions.length === 0 && (
                          <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-md mb-2">
                            <div className="flex items-start gap-2">
                              <i className="fas fa-exclamation-triangle text-amber-600 dark:text-amber-400 text-sm mt-0.5"></i>
                              <div>
                                <p className="text-sm text-amber-800 dark:text-amber-200 font-medium">
                                  Nenhuma profissão cadastrada
                                </p>
                                <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">
                                  Clique em "Sincronizar com Senior" para importar profissões da API Senior HCM
                                </p>
                              </div>
                            </div>
                          </div>
                        )}
                        <Popover open={professionPopoverOpen} onOpenChange={setProfessionPopoverOpen}>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant="outline"
                                role="combobox"
                                data-testid="select-profession"
                                className={cn(
                                  "w-full justify-between",
                                  !field.value && "text-muted-foreground"
                                )}
                              >
                                {selectedProfession ? (
                                  <>
                                    <span className="text-xs text-muted-foreground mr-2">
                                      {selectedProfession.category}
                                    </span>
                                    {selectedProfession.name}
                                  </>
                                ) : (
                                  "Digite para buscar uma profissão..."
                                )}
                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-[400px] p-0">
                            <Command>
                              <CommandInput 
                                placeholder="Buscar profissão..." 
                                data-testid="input-search-profession"
                              />
                              <CommandList className="max-h-[300px] overflow-y-auto">
                                <CommandEmpty>Nenhuma profissão encontrada.</CommandEmpty>
                                <CommandGroup>
                                  {activeProfessions.map((profession) => (
                                    <CommandItem
                                      key={profession.id}
                                      value={`${profession.category} ${profession.name}`}
                                      onSelect={() => {
                                        form.setValue("professionId", profession.id);
                                        setProfessionPopoverOpen(false);
                                      }}
                                      data-testid={`profession-option-${profession.id}`}
                                    >
                                      <Check
                                        className={cn(
                                          "mr-2 h-4 w-4",
                                          profession.id === field.value
                                            ? "opacity-100"
                                            : "opacity-0"
                                        )}
                                      />
                                      <span className="text-xs text-muted-foreground mr-2">
                                        {profession.category}
                                      </span>
                                      {profession.name}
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

                {selectedProfession?.union && (
                  <FormItem>
                    <FormLabel>Sindicato</FormLabel>
                    <FormControl>
                      <Input value={selectedProfession.union} disabled className="bg-muted" />
                    </FormControl>
                  </FormItem>
                )}

                {/* 6. Gestor */}
                <FormField
                  control={form.control}
                  name="managerId"
                  render={({ field }) => {
                    const managerUsers = users.filter(u => u.role === 'manager' || u.role === 'hr_manager' || u.role === 'admin');
                    const selectedManager = managerUsers.find(u => u.id === field.value);
                    return (
                      <FormItem className="flex flex-col">
                        <FormLabel>Gestor da Vaga</FormLabel>
                        <Popover open={managerPopoverOpen} onOpenChange={setManagerPopoverOpen}>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant="outline"
                                role="combobox"
                                data-testid="select-manager"
                                className={cn(
                                  "w-full justify-between font-normal",
                                  !field.value && "text-muted-foreground"
                                )}
                              >
                                {selectedManager
                                  ? (selectedManager.firstName && selectedManager.lastName
                                      ? `${selectedManager.firstName} ${selectedManager.lastName}`
                                      : selectedManager.email)
                                  : "Selecione o gestor responsável..."}
                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                            <Command>
                              <CommandInput placeholder="Buscar gestor..." data-testid="input-search-manager" />
                              <CommandList>
                                <CommandEmpty>Nenhum gestor encontrado.</CommandEmpty>
                                <CommandGroup>
                                  {managerUsers.map((u) => (
                                    <CommandItem
                                      key={u.id}
                                      value={`${u.firstName || ""} ${u.lastName || ""} ${u.email}`}
                                      onSelect={() => {
                                        field.onChange(u.id);
                                        setManagerPopoverOpen(false);
                                      }}
                                    >
                                      <Check className={cn("mr-2 h-4 w-4", field.value === u.id ? "opacity-100" : "opacity-0")} />
                                      {u.firstName && u.lastName ? `${u.firstName} ${u.lastName}` : u.email}
                                    </CommandItem>
                                  ))}
                                </CommandGroup>
                              </CommandList>
                            </Command>
                          </PopoverContent>
                        </Popover>
                        <p className="text-xs text-muted-foreground mt-1">
                          O gestor responsável por acompanhar e aprovar esta vaga
                        </p>
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />
              </div>

              {/* Warning when client has no available positions - Shown immediately after selection */}
              {clientHasNoPositions && (() => {
                const policy = quotaPolicy?.value || "require_approval";
                
                // Policy: BLOCK - Show blocking message with no option to proceed
                if (policy === "block") {
                  return (
                    <div className="mt-4 p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-lg">
                      <div className="flex items-start gap-3">
                        <div className="flex-shrink-0 mt-0.5">
                          <i className="fas fa-ban text-red-600 dark:text-red-400 text-lg"></i>
                        </div>
                        <div className="flex-1">
                          <h4 className="font-semibold text-red-900 dark:text-red-200 mb-1">
                            🚫 Criação de Vaga Bloqueada
                          </h4>
                          <p className="text-sm text-red-800 dark:text-red-300">
                            O cliente selecionado já atingiu o número máximo de vagas para a profissão <strong>{selectedProfession?.name}</strong>.
                          </p>
                          <p className="text-sm text-red-800 dark:text-red-300 mt-2">
                            A <strong>política do sistema</strong> impede a criação de novas vagas quando o limite é atingido. 
                            Para prosseguir, é necessário <strong>aumentar o limite desta profissão no contrato do cliente</strong> ou <strong>selecionar outro cliente/profissão</strong>.
                          </p>
                          <p className="text-xs text-red-700 dark:text-red-400 mt-3 italic">
                            💡 Para alterar esta política, acesse Configurações → Política de Criação de Vagas
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                }
                
                // Policy: REQUIRE_APPROVAL - Show warning with acknowledgment button
                if (policy === "require_approval") {
                  if (!userAwareOfIrregularity) {
                    return (
                      <div className="mt-4 p-4 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-lg space-y-3">
                        <div className="flex items-start gap-3">
                          <div className="flex-shrink-0 mt-0.5">
                            <i className="fas fa-exclamation-triangle text-red-600 dark:text-red-400 text-lg"></i>
                          </div>
                          <div className="flex-1">
                            <h4 className="font-semibold text-red-900 dark:text-red-200 mb-1">
                              ⚠️ Cliente Atingiu Limite para esta Profissão
                            </h4>
                            <p className="text-sm text-red-800 dark:text-red-300">
                              O cliente selecionado já atingiu o número máximo de vagas para a profissão <strong>{selectedProfession?.name}</strong>.
                            </p>
                            <p className="text-sm text-red-800 dark:text-red-300 mt-2">
                              Você pode criar esta vaga, mas ela será marcada como <strong>pré-reprovada</strong> e 
                              exigirá aprovação do gestor do contrato.
                            </p>
                          </div>
                        </div>
                        
                        <div className="pt-2 border-t border-red-200 dark:border-red-800">
                          <Button
                            type="button"
                            variant="outline"
                            className="w-full border-red-300 dark:border-red-700 text-red-900 dark:text-red-200 hover:bg-red-100 dark:hover:bg-red-900/50"
                            onClick={() => setUserAwareOfIrregularity(true)}
                            data-testid="button-aware-irregularity"
                          >
                            <i className="fas fa-check-circle mr-2"></i>
                            Estou Ciente e Desejo Criar Vaga Mesmo Assim
                          </Button>
                          <p className="text-xs text-red-700 dark:text-red-400 mt-2 text-center">
                            A vaga será criada como <strong>pré-reprovada</strong> para aprovação do gestor
                          </p>
                        </div>
                      </div>
                    );
                  } else {
                    return (
                      <div className="mt-4 p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg">
                        <div className="flex items-start gap-3">
                          <div className="flex-shrink-0 mt-0.5">
                            <i className="fas fa-check-circle text-amber-600 dark:text-amber-400 text-lg"></i>
                          </div>
                          <div className="flex-1">
                            <h4 className="font-semibold text-amber-900 dark:text-amber-200 mb-1">
                              ✓ Confirmação Registrada
                            </h4>
                            <p className="text-sm text-amber-800 dark:text-amber-300">
                              Você confirmou estar ciente de que esta vaga excede o limite contratual. 
                              A vaga será marcada como <strong>pré-reprovada</strong> e o gestor receberá uma notificação automática.
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  }
                }
                
                // Policy: ALLOW - Show informational message only (no blocking)
                if (policy === "allow") {
                  return (
                    <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg">
                      <div className="flex items-start gap-3">
                        <div className="flex-shrink-0 mt-0.5">
                          <i className="fas fa-info-circle text-blue-600 dark:text-blue-400 text-lg"></i>
                        </div>
                        <div className="flex-1">
                          <h4 className="font-semibold text-blue-900 dark:text-blue-200 mb-1">
                            ℹ️ Informação sobre Limite de Vagas
                          </h4>
                          <p className="text-sm text-blue-800 dark:text-blue-300">
                            O cliente selecionado já atingiu o número máximo de vagas para a profissão <strong>{selectedProfession?.name}</strong>.
                          </p>
                          <p className="text-sm text-blue-800 dark:text-blue-300 mt-2">
                            A vaga pode ser criada normalmente de acordo com a política do sistema.
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                }
                
                return null;
              })()}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* 6. Workflow de Aprovação */}
                <FormField
                  control={form.control}
                  name="approvalWorkflowId"
                  render={({ field }) => {
                    // Get selected division name from form
                    const selectedDepartment = form.watch("department");
                    
                    // Find division ID by name
                    const selectedDivision = divisions?.find(d => d.name === selectedDepartment);
                    
                    // Filter workflows by division - only show workflows for the selected division
                    const filteredWorkflows = Array.isArray(workflows) && selectedDivision
                      ? workflows.filter(w => w.divisionId === selectedDivision.id)
                      : [];

                    // Sort workflows - default workflow first
                    const sortedWorkflows = filteredWorkflows.sort((a, b) => {
                      if (a.isDefault && !b.isDefault) return -1;
                      if (!a.isDefault && b.isDefault) return 1;
                      return a.name.localeCompare(b.name);
                    });

                    const hasWorkflows = sortedWorkflows.length > 0;
                    const isDisabled = !selectedDepartment || hasWorkflows; // Disabled if no department or if auto-selected

                    return (
                      <FormItem>
                        <FormLabel>
                          Workflow de Aprovação {hasWorkflows ? "(Obrigatório)" : "(Nenhum configurado)"}
                        </FormLabel>
                        <Popover open={approvalWorkflowPopoverOpen} onOpenChange={setApprovalWorkflowPopoverOpen}>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant="outline"
                                role="combobox"
                                disabled={isDisabled}
                                className={cn(
                                  "w-full justify-between",
                                  !field.value && "text-muted-foreground"
                                )}
                                data-testid="select-approval-workflow"
                              >
                                {field.value
                                  ? sortedWorkflows.find(w => w.id === field.value)?.name + (sortedWorkflows.find(w => w.id === field.value)?.isDefault ? " (Padrão)" : "")
                                  : !selectedDepartment
                                    ? "Selecione primeiro uma divisão"
                                    : sortedWorkflows.length === 0
                                      ? "Nenhum workflow - vaga vai direto"
                                      : "Workflow selecionado automaticamente"}
                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                            <Command>
                              <CommandInput placeholder="Buscar workflow..." />
                              <CommandList>
                                <CommandEmpty>Nenhum workflow cadastrado para esta divisão</CommandEmpty>
                                <CommandGroup>
                                  {sortedWorkflows.map((workflow) => (
                                    <CommandItem
                                      key={workflow.id}
                                      value={`${workflow.name} ${workflow.isDefault ? "(Padrão)" : ""}`}
                                      onSelect={() => {
                                        field.onChange(workflow.id);
                                        setApprovalWorkflowPopoverOpen(false);
                                      }}
                                    >
                                      <Check className={cn("mr-2 h-4 w-4", field.value === workflow.id ? "opacity-100" : "opacity-0")} />
                                      {workflow.name} {workflow.isDefault ? "(Padrão)" : ""}
                                    </CommandItem>
                                  ))}
                                </CommandGroup>
                              </CommandList>
                            </Command>
                          </PopoverContent>
                        </Popover>
                        {!selectedDepartment && (
                          <p className="text-xs text-muted-foreground mt-1">
                            Selecione uma divisão para verificar workflows
                          </p>
                        )}
                        {selectedDepartment && sortedWorkflows.length === 0 && (
                          <p className="text-xs text-green-600 dark:text-green-400 mt-1">
                            ✓ Vaga será criada diretamente sem necessidade de aprovação
                          </p>
                        )}
                        {selectedDepartment && sortedWorkflows.length > 0 && (
                          <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                            🔒 Workflow obrigatório: {sortedWorkflows.find(w => w.id === field.value)?.name || 'Carregando...'}
                          </p>
                        )}
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />
                        </div>
                      </div>
                    </div>
                  </TabsContent>

                  {/* ABA 2: DETALHES */}
                  <TabsContent value="details" className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="openingDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Data de Abertura</FormLabel>
                      <FormControl>
                        <Input 
                          type="date" 
                          {...field} 
                          disabled 
                          className="bg-muted cursor-not-allowed"
                          data-testid="input-opening-date" 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="startDate"
                  render={({ field }) => {
                    const slaMin = getMinStartDate(watchedOpeningDate || "");
                    const todayMin = getTodayDate();
                    const minDate = slaMin && slaMin > todayMin ? slaMin : todayMin;
                    const slaLimit = getEffectiveSlaLimit();
                    return (
                      <FormItem>
                        <FormLabel>Data de Início</FormLabel>
                        <FormControl>
                          <Input 
                            type="date" 
                            {...field} 
                            min={minDate}
                            onChange={(e) => {
                              field.onChange(e);
                              if (e.target.value && minDate && e.target.value < minDate) {
                                form.setError("startDate", {
                                  type: "manual",
                                  message: `Data deve ser no mínimo ${slaLimit} dias após a abertura (SLA). Mínimo: ${new Date(minDate + 'T00:00:00').toLocaleDateString('pt-BR')}`,
                                });
                              } else {
                                form.clearErrors("startDate");
                              }
                            }}
                            data-testid="input-start-date" 
                          />
                        </FormControl>
                        <p className="text-xs text-muted-foreground">
                          Minimo: {slaLimit} dias apos a abertura (SLA)
                        </p>
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />

                <FormField
                  control={form.control}
                  name="admissionDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Data de Admissão <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input 
                          type="date" 
                          {...field} 
                          data-testid="input-admission-date" 
                        />
                      </FormControl>
                      <p className="text-xs text-muted-foreground">
                        Data prevista para admissão do candidato
                      </p>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="openingReason"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Motivo da Abertura <span className="text-destructive">*</span></FormLabel>
                      <Popover open={openingReasonPopoverOpen} onOpenChange={setOpeningReasonPopoverOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              role="combobox"
                              className={cn(
                                "w-full justify-between",
                                !field.value && "text-muted-foreground"
                              )}
                              data-testid="select-opening-reason"
                            >
                              {field.value
                                ? ({ substituicao: "Substituição", aumento_quadro: "Aumento de Quadro" } as Record<string, string>)[field.value] || field.value
                                : "Selecione o motivo"}
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                          <Command>
                            <CommandInput placeholder="Buscar motivo..." />
                            <CommandList>
                              <CommandEmpty>Nenhum motivo encontrado.</CommandEmpty>
                              <CommandGroup>
                                {[
                                  { value: "substituicao", label: "Substituição" },
                                  { value: "aumento_quadro", label: "Aumento de Quadro" },
                                ].map((option) => (
                                  <CommandItem
                                    key={option.value}
                                    value={option.label}
                                    onSelect={() => {
                                      field.onChange(option.value);
                                      setOpeningReasonPopoverOpen(false);
                                    }}
                                  >
                                    <Check className={cn("mr-2 h-4 w-4", field.value === option.value ? "opacity-100" : "opacity-0")} />
                                    {option.label}
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {openingReason === "substituicao" && (
                  <FormField
                    control={form.control}
                    name="replacementEmployeeName"
                    render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <FormLabel>Colaborador a Substituir</FormLabel>
                        {!selectedClientId ? (
                          <p className="text-sm text-muted-foreground">
                            Selecione um cliente primeiro para ver os colaboradores
                          </p>
                        ) : isLoadingClientEmployees ? (
                          <p className="text-sm text-muted-foreground">
                            Carregando colaboradores...
                          </p>
                        ) : activeClientEmployees.length === 0 ? (
                          <div>
                            <FormControl>
                              <Input
                                placeholder="Digite o nome do colaborador"
                                {...field}
                                data-testid="input-replacement-employee"
                              />
                            </FormControl>
                            <p className="text-xs text-muted-foreground mt-1">
                              Nenhum colaborador encontrado. Digite o nome manualmente.
                            </p>
                          </div>
                        ) : (
                          <Popover open={employeeSearchOpen} onOpenChange={setEmployeeSearchOpen}>
                            <PopoverTrigger asChild>
                              <FormControl>
                                <Button
                                  variant="outline"
                                  role="combobox"
                                  aria-expanded={employeeSearchOpen}
                                  className={cn(
                                    "w-full justify-between",
                                    !field.value && "text-muted-foreground"
                                  )}
                                  data-testid="select-replacement-employee"
                                >
                                  {field.value || "Selecione o colaborador"}
                                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                </Button>
                              </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-[400px] p-0" align="start">
                              <Command>
                                <CommandInput 
                                  placeholder="Buscar colaborador..." 
                                  value={employeeSearchValue}
                                  onValueChange={setEmployeeSearchValue}
                                />
                                <CommandList className="max-h-[300px] overflow-y-auto">
                                  <CommandEmpty>Nenhum colaborador encontrado.</CommandEmpty>
                                  <CommandGroup>
                                    {activeClientEmployees.map((employee) => (
                                      <CommandItem
                                        key={employee.id}
                                        value={employee.name}
                                        onSelect={() => {
                                          field.onChange(employee.name);
                                          setEmployeeSearchOpen(false);
                                          setEmployeeSearchValue("");
                                        }}
                                      >
                                        <Check
                                          className={cn(
                                            "mr-2 h-4 w-4",
                                            field.value === employee.name ? "opacity-100" : "opacity-0"
                                          )}
                                        />
                                        <div className="flex flex-col">
                                          <span>{employee.name}</span>
                                          {employee.position && (
                                            <span className="text-xs text-muted-foreground">
                                              {employee.position}
                                            </span>
                                          )}
                                        </div>
                                      </CommandItem>
                                    ))}
                                  </CommandGroup>
                                </CommandList>
                              </Command>
                            </PopoverContent>
                          </Popover>
                        )}
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                {openingReason === "substituicao" && (
                  <>
                    <FormField
                      control={form.control}
                      name="terminationDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Data de Demissão</FormLabel>
                          <FormControl>
                            <Input 
                              type="date" 
                              {...field} 
                              data-testid="input-termination-date" 
                            />
                          </FormControl>
                          <p className="text-xs text-muted-foreground">
                            Data prevista de demissão do colaborador substituído
                          </p>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="terminationReasonId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Motivo do Desligamento</FormLabel>
                          <Popover open={terminationReasonPopoverOpen} onOpenChange={setTerminationReasonPopoverOpen}>
                            <PopoverTrigger asChild>
                              <FormControl>
                                <Button
                                  variant="outline"
                                  role="combobox"
                                  className={cn(
                                    "w-full justify-between",
                                    !field.value && "text-muted-foreground"
                                  )}
                                  data-testid="select-termination-reason"
                                >
                                  {field.value
                                    ? terminationReasons.find(r => r.id === field.value)?.name || field.value
                                    : "Selecione o motivo"}
                                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                </Button>
                              </FormControl>
                            </PopoverTrigger>
                            <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                              <Command>
                                <CommandInput placeholder="Buscar motivo..." />
                                <CommandList>
                                  <CommandEmpty>Nenhum motivo encontrado.</CommandEmpty>
                                  <CommandGroup>
                                    {terminationReasons.filter(r => r.isActive).map((reason) => (
                                      <CommandItem
                                        key={reason.id}
                                        value={reason.name}
                                        onSelect={() => {
                                          field.onChange(reason.id);
                                          setTerminationReasonPopoverOpen(false);
                                        }}
                                      >
                                        <Check className={cn("mr-2 h-4 w-4", field.value === reason.id ? "opacity-100" : "opacity-0")} />
                                        {reason.name}
                                      </CommandItem>
                                    ))}
                                  </CommandGroup>
                                </CommandList>
                              </Command>
                            </PopoverContent>
                          </Popover>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </>
                )}

                <FormField
                  control={form.control}
                  name="vacancyQuantity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Quantidade de Vagas</FormLabel>
                      <FormControl>
                        <Input 
                          type="number" 
                          min="1" 
                          max={openingReason === "substituicao" ? "1" : undefined}
                          placeholder="1" 
                          {...field} 
                          disabled={openingReason === "substituicao"}
                          data-testid="input-vacancy-quantity" 
                        />
                      </FormControl>
                      {openingReason === "substituicao" && (
                        <p className="text-xs text-muted-foreground">
                          Para substituição, apenas 1 vaga é permitida
                        </p>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="ageRangeMin"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Idade Mínima</FormLabel>
                      <FormControl>
                        <Input type="number" placeholder="18" {...field} data-testid="input-age-min" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="ageRangeMax"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Idade Máxima</FormLabel>
                      <FormControl>
                        <Input type="number" placeholder="65" {...field} data-testid="input-age-max" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="gender"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Sexo</FormLabel>
                      <Popover open={genderPopoverOpen} onOpenChange={setGenderPopoverOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              role="combobox"
                              className={cn(
                                "w-full justify-between",
                                !field.value && "text-muted-foreground"
                              )}
                              data-testid="select-gender"
                            >
                              {field.value
                                ? ({ masculino: "Masculino", feminino: "Feminino", indiferente: "Indiferente" } as Record<string, string>)[field.value] || field.value
                                : "Selecione o sexo"}
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                          <Command>
                            <CommandInput placeholder="Buscar..." />
                            <CommandList>
                              <CommandEmpty>Nenhuma opção encontrada.</CommandEmpty>
                              <CommandGroup>
                                {[
                                  { value: "masculino", label: "Masculino" },
                                  { value: "feminino", label: "Feminino" },
                                  { value: "indiferente", label: "Indiferente" },
                                ].map((option) => (
                                  <CommandItem
                                    key={option.value}
                                    value={option.label}
                                    onSelect={() => {
                                      field.onChange(option.value);
                                      setGenderPopoverOpen(false);
                                    }}
                                  >
                                    <Check className={cn("mr-2 h-4 w-4", field.value === option.value ? "opacity-100" : "opacity-0")} />
                                    {option.label}
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="location"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>Cidade</FormLabel>
                      <Popover open={cityPopoverOpen} onOpenChange={setCityPopoverOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              role="combobox"
                              disabled={isLoadingCities}
                              className={cn(
                                "justify-between",
                                !field.value && "text-muted-foreground"
                              )}
                              data-testid="select-location"
                            >
                              {field.value || (isLoadingCities ? "Carregando cidades..." : "Digite para buscar uma cidade...")}
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[400px] p-0">
                          <Command shouldFilter={false}>
                            <CommandInput 
                              placeholder="Digite pelo menos 2 letras para buscar..." 
                              data-testid="input-search-city"
                              value={citySearchTerm}
                              onValueChange={setCitySearchTerm}
                            />
                            <CommandList className="max-h-[300px] overflow-y-auto">
                              {citySearchTerm.length < 2 ? (
                                <div className="py-6 text-center text-sm text-muted-foreground">
                                  Digite pelo menos 2 letras para buscar cidades
                                </div>
                              ) : (
                                <>
                                  <CommandEmpty>Nenhuma cidade encontrada.</CommandEmpty>
                                  <CommandGroup>
                                    {cities
                                      .filter((city) => 
                                        city.toLowerCase().includes(citySearchTerm.toLowerCase())
                                      )
                                      .sort((a, b) => {
                                        const searchLower = citySearchTerm.toLowerCase();
                                        const aLower = a.toLowerCase();
                                        const bLower = b.toLowerCase();
                                        // Correspondência exata primeiro
                                        if (aLower === searchLower) return -1;
                                        if (bLower === searchLower) return 1;
                                        // Depois cidades que começam com o termo
                                        const aStarts = aLower.startsWith(searchLower);
                                        const bStarts = bLower.startsWith(searchLower);
                                        if (aStarts && !bStarts) return -1;
                                        if (!aStarts && bStarts) return 1;
                                        // Por último, ordem alfabética
                                        return a.localeCompare(b, 'pt-BR');
                                      })
                                      .slice(0, 50)
                                      .map((city) => (
                                        <CommandItem
                                          key={city}
                                          value={city}
                                          onSelect={() => {
                                            form.setValue("location", city);
                                            const parts = city.split(" - ");
                                            if (parts.length >= 2) {
                                              form.setValue("state", parts[parts.length - 1].trim());
                                            }
                                            setCityPopoverOpen(false);
                                            setCitySearchTerm("");
                                          }}
                                          data-testid={`city-option-${city}`}
                                        >
                                          <Check
                                            className={cn(
                                              "mr-2 h-4 w-4",
                                              city === field.value
                                                ? "opacity-100"
                                                : "opacity-0"
                                            )}
                                          />
                                          {city}
                                        </CommandItem>
                                      ))}
                                  </CommandGroup>
                                </>
                              )}
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="state"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Estado <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Ex: SP"
                          maxLength={2}
                          {...field}
                          value={field.value?.toUpperCase() || ""}
                          onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                          disabled
                          className="bg-muted cursor-not-allowed"
                          data-testid="input-state"
                        />
                      </FormControl>
                      <p className="text-xs text-muted-foreground mt-1">
                        Preenchido automaticamente ao selecionar a cidade
                      </p>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="contractType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tipo de Contrato</FormLabel>
                      <Popover open={contractTypePopoverOpen} onOpenChange={setContractTypePopoverOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              role="combobox"
                              className={cn(
                                "w-full justify-between",
                                !field.value && "text-muted-foreground"
                              )}
                              data-testid="select-contract-type"
                            >
                              {field.value
                                ? ({ clt: "CLT", pj: "PJ", freelancer: "Freelancer", estagio: "Estágio", temporario: "Temporário", intermitente: "Intermitente", aprendiz: "Aprendiz" } as Record<string, string>)[field.value] || field.value
                                : "Selecione o tipo de contrato"}
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                          <Command>
                            <CommandInput placeholder="Buscar tipo de contrato..." />
                            <CommandList>
                              <CommandEmpty>Nenhum tipo encontrado.</CommandEmpty>
                              <CommandGroup>
                                {[
                                  { value: "clt", label: "CLT" },
                                  { value: "pj", label: "PJ" },
                                  { value: "freelancer", label: "Freelancer" },
                                  { value: "estagio", label: "Estágio" },
                                  { value: "temporario", label: "Temporário" },
                                  { value: "intermitente", label: "Intermitente" },
                                  { value: "aprendiz", label: "Aprendiz" },
                                ].map((option) => (
                                  <CommandItem
                                    key={option.value}
                                    value={option.label}
                                    onSelect={() => {
                                      field.onChange(option.value);
                                      setContractTypePopoverOpen(false);
                                    }}
                                  >
                                    <Check className={cn("mr-2 h-4 w-4", field.value === option.value ? "opacity-100" : "opacity-0")} />
                                    {option.label}
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="jobType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tipo de Vaga</FormLabel>
                      <Popover open={jobTypePopoverOpen} onOpenChange={setJobTypePopoverOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              role="combobox"
                              className={cn(
                                "w-full justify-between",
                                !field.value && "text-muted-foreground"
                              )}
                              data-testid="select-job-type"
                            >
                              {field.value
                                ? ({ produtiva: "PRODUTIVA - Vaga faturada, perco dinheiro", improdutiva: "IMPRODUTIVA - Vaga não faturada" } as Record<string, string>)[field.value] || field.value
                                : "Selecione o tipo"}
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                          <Command>
                            <CommandInput placeholder="Buscar tipo de vaga..." />
                            <CommandList>
                              <CommandEmpty>Nenhum tipo encontrado.</CommandEmpty>
                              <CommandGroup>
                                {[
                                  { value: "produtiva", label: "PRODUTIVA - Vaga faturada, perco dinheiro" },
                                  { value: "improdutiva", label: "IMPRODUTIVA - Vaga não faturada" },
                                ].map((option) => (
                                  <CommandItem
                                    key={option.value}
                                    value={option.label}
                                    onSelect={() => {
                                      field.onChange(option.value);
                                      setJobTypePopoverOpen(false);
                                    }}
                                  >
                                    <Check className={cn("mr-2 h-4 w-4", field.value === option.value ? "opacity-100" : "opacity-0")} />
                                    {option.label}
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="mt-4">
                <FormField
                  control={form.control}
                  name="specifications"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Especificações da Vaga</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Descreva as especificações detalhadas da vaga..."
                          className="min-h-[100px]"
                          {...field}
                          data-testid="input-specifications"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="mt-4">
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Descrição</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Descreva as responsabilidades e requisitos da vaga..."
                          className="min-h-[100px]"
                          {...field}
                          data-testid="input-description"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="mt-4 p-4 border rounded-lg bg-muted/30">
                <FormField
                  control={form.control}
                  name="hasNR"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center gap-4">
                        <FormLabel className="text-base font-semibold">Exige NR (Norma Regulamentadora)?</FormLabel>
                        <div className="flex items-center gap-4">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="hasNR"
                              checked={!field.value}
                              onChange={() => {
                                field.onChange(false);
                                form.setValue("nrTypes", "");
                              }}
                              className="w-4 h-4 text-primary"
                            />
                            <span>Não</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="hasNR"
                              checked={field.value}
                              onChange={() => field.onChange(true)}
                              className="w-4 h-4 text-primary"
                            />
                            <span>Sim</span>
                          </label>
                        </div>
                      </div>
                    </FormItem>
                  )}
                />

                {form.watch("hasNR") && (
                  <FormField
                    control={form.control}
                    name="nrTypes"
                    render={({ field }) => (
                      <FormItem className="mt-4">
                        <FormLabel>Quais NRs são necessárias?</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Ex: NR-10, NR-33, NR-35"
                            {...field}
                            data-testid="input-nr-types"
                          />
                        </FormControl>
                        <p className="text-xs text-muted-foreground mt-1">
                          Informe as NRs separadas por vírgula (ex: NR-10, NR-33, NR-35)
                        </p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </div>

              <div className="mt-4 p-4 border rounded-lg bg-muted/30">
                <FormField
                  control={form.control}
                  name="requiresCNH"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center gap-4">
                        <FormLabel className="text-base font-semibold">Indispensável CNH?</FormLabel>
                        <div className="flex items-center gap-4">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="requiresCNH"
                              checked={!field.value}
                              onChange={() => {
                                field.onChange(false);
                                form.setValue("cnhCategories", "");
                              }}
                              className="w-4 h-4 text-primary"
                            />
                            <span>Não</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="requiresCNH"
                              checked={field.value}
                              onChange={() => field.onChange(true)}
                              className="w-4 h-4 text-primary"
                            />
                            <span>Sim</span>
                          </label>
                        </div>
                      </div>
                    </FormItem>
                  )}
                />

                {form.watch("requiresCNH") && (
                  <FormField
                    control={form.control}
                    name="cnhCategories"
                    render={({ field }) => {
                      const cnhOptions = [
                        { value: "A", label: "A - Motos" },
                        { value: "B", label: "B - Carros" },
                        { value: "AB", label: "AB - Motos e Carros" },
                        { value: "C", label: "C - Caminhões" },
                        { value: "D", label: "D - Ônibus" },
                        { value: "E", label: "E - Veículos articulados" },
                        { value: "AC", label: "AC - Motos e Caminhões" },
                        { value: "AD", label: "AD - Motos e Ônibus" },
                        { value: "AE", label: "AE - Motos e Articulados" },
                      ];
                      const selectedCategories = field.value 
                        ? (Array.isArray(field.value) ? field.value : field.value.split(",")).filter(Boolean) 
                        : [];
                      
                      const toggleCategory = (category: string) => {
                        const current = selectedCategories;
                        const newSelection = current.includes(category)
                          ? current.filter((c: string) => c !== category)
                          : [...current, category];
                        field.onChange(newSelection.join(","));
                      };
                      
                      return (
                        <FormItem className="mt-4">
                          <FormLabel>Quais categorias de CNH?</FormLabel>
                          <div className="grid grid-cols-3 gap-2 mt-2">
                            {cnhOptions.map((option) => (
                              <label
                                key={option.value}
                                className={cn(
                                  "flex items-center gap-2 p-2 rounded-md border cursor-pointer transition-colors",
                                  selectedCategories.includes(option.value)
                                    ? "bg-primary/10 border-primary"
                                    : "hover:bg-muted"
                                )}
                              >
                                <input
                                  type="checkbox"
                                  checked={selectedCategories.includes(option.value)}
                                  onChange={() => toggleCategory(option.value)}
                                  className="w-4 h-4 text-primary rounded"
                                />
                                <span className="text-sm">{option.label}</span>
                              </label>
                            ))}
                          </div>
                          {selectedCategories.length > 0 && (
                            <p className="text-xs text-muted-foreground mt-2">
                              Selecionadas: {selectedCategories.join(", ")}
                            </p>
                          )}
                          <FormMessage />
                        </FormItem>
                      );
                    }}
                  />
                )}
              </div>

              <div className="mt-4 p-4 border rounded-lg bg-muted/30">
                <FormField
                  control={form.control}
                  name="requiresCourse"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center gap-4">
                        <FormLabel className="text-base font-semibold">Curso ou Formação Indispensável?</FormLabel>
                        <div className="flex items-center gap-4">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="requiresCourse"
                              checked={!field.value}
                              onChange={() => {
                                field.onChange(false);
                                form.setValue("courseDescription", "");
                              }}
                              className="w-4 h-4 text-primary"
                            />
                            <span>Não</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="requiresCourse"
                              checked={field.value}
                              onChange={() => field.onChange(true)}
                              className="w-4 h-4 text-primary"
                            />
                            <span>Sim</span>
                          </label>
                        </div>
                      </div>
                    </FormItem>
                  )}
                />

                {form.watch("requiresCourse") && (
                  <FormField
                    control={form.control}
                    name="courseDescription"
                    render={({ field }) => (
                      <FormItem className="mt-4">
                        <FormLabel>Qual curso ou formação?</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Ex: Técnico em Enfermagem, Ensino Superior em Administração"
                            {...field}
                            data-testid="input-course-description"
                          />
                        </FormControl>
                        <p className="text-xs text-muted-foreground mt-1">
                          Informe o curso, formação ou certificação necessária
                        </p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </div>
              </TabsContent>

              {/* ABA 3: TRABALHO */}
              <TabsContent value="work" className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="workScaleId"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>Escala de Trabalho</FormLabel>
                      <Popover open={workScalePopoverOpen} onOpenChange={setWorkScalePopoverOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              role="combobox"
                              className={cn(
                                "justify-between",
                                !field.value && "text-muted-foreground"
                              )}
                              data-testid="select-work-scale"
                            >
                              {field.value
                                ? workScales?.find((scale: any) => scale.id === field.value)?.name
                                : "Selecione a escala"}
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[400px] p-0" align="start">
                          <Command>
                            <CommandInput placeholder="Buscar escala..." />
                            <CommandList className="max-h-[300px] overflow-y-auto">
                              <CommandEmpty>Nenhuma escala encontrada.</CommandEmpty>
                              <CommandGroup>
                                {workScales?.map((scale: any) => (
                                  <CommandItem
                                    key={scale.id}
                                    value={`${scale.name} ${scale.description || ''} ${scale.startTime || ''} ${scale.endTime || ''}`}
                                    onSelect={() => {
                                      form.setValue("workScaleId", scale.id);
                                      setWorkScalePopoverOpen(false);
                                    }}
                                  >
                                    <Check
                                      className={cn(
                                        "mr-2 h-4 w-4",
                                        scale.id === field.value
                                          ? "opacity-100"
                                          : "opacity-0"
                                      )}
                                    />
                                    <div className="flex flex-col">
                                      <span className="font-medium">{scale.name}</span>
                                      {(scale.description || scale.startTime) && (
                                        <span className="text-xs text-muted-foreground">
                                          {scale.description}
                                          {scale.startTime && scale.endTime && ` (${scale.startTime} às ${scale.endTime})`}
                                        </span>
                                      )}
                                    </div>
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="workHours"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Horário de Trabalho</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="Selecione uma escala de trabalho" 
                          {...field} 
                          readOnly 
                          className="bg-muted cursor-not-allowed"
                          data-testid="input-work-hours" 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="experienceTime"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tempo de Experiência</FormLabel>
                      <Popover open={experiencePopoverOpen} onOpenChange={setExperiencePopoverOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              role="combobox"
                              className={cn(
                                "w-full justify-between",
                                !field.value && "text-muted-foreground"
                              )}
                              data-testid="select-experience-time"
                            >
                              {field.value || "Selecione o tempo de experiência"}
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                          <Command>
                            <CommandInput placeholder="Buscar tempo de experiência..." />
                            <CommandList>
                              <CommandEmpty>Nenhuma opção encontrada.</CommandEmpty>
                              <CommandGroup>
                                {[
                                  "Sem tempo de experiência",
                                  "45 dias de contrato inicial + 45 dias de prorrogação",
                                  "30 dias de contrato inicial + 30 dias de prorrogação",
                                  "30 dias de contrato inicial + 60 dias de prorrogação",
                                ].map((option) => (
                                  <CommandItem
                                    key={option}
                                    value={option}
                                    onSelect={() => {
                                      field.onChange(option);
                                      setExperiencePopoverOpen(false);
                                    }}
                                  >
                                    <Check className={cn("mr-2 h-4 w-4", field.value === option ? "opacity-100" : "opacity-0")} />
                                    {option}
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              </TabsContent>

              {/* ABA 4: REMUNERAÇÃO */}
              <TabsContent value="salary" className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="salaryMin"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Valor Salário <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <CurrencyInput
                          placeholder="0,00"
                          value={field.value || ""}
                          onChange={field.onChange}
                          data-testid="input-salary-min"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="bonus"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Variável (Bonificação) <span className="text-destructive">*</span></FormLabel>
                      <FormControl>
                        <CurrencyInput
                          placeholder="0,00"
                          value={field.value || ""}
                          onChange={field.onChange}
                          data-testid="input-bonus"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="hasHazardPay"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            data-testid="checkbox-hazard-pay"
                          />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                          <FormLabel>Periculosidade</FormLabel>
                        </div>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="unhealthinessLevel"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Insalubridade</FormLabel>
                        <Popover open={unhealthinessPopoverOpen} onOpenChange={setUnhealthinessPopoverOpen}>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant="outline"
                                role="combobox"
                                className={cn(
                                  "w-full justify-between",
                                  !field.value && "text-muted-foreground"
                                )}
                                data-testid="select-unhealthiness"
                              >
                                {field.value
                                  ? ({ nao: "Não", "10": "10%", "20": "20%", "30": "30%", "40": "40%" } as Record<string, string>)[field.value] || field.value
                                  : "Selecione"}
                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                            <Command>
                              <CommandInput placeholder="Buscar..." />
                              <CommandList>
                                <CommandEmpty>Nenhuma opção encontrada.</CommandEmpty>
                                <CommandGroup>
                                  {[
                                    { value: "nao", label: "Não" },
                                    { value: "10", label: "10%" },
                                    { value: "20", label: "20%" },
                                    { value: "30", label: "30%" },
                                    { value: "40", label: "40%" },
                                  ].map((option) => (
                                    <CommandItem
                                      key={option.value}
                                      value={option.label}
                                      onSelect={() => {
                                        field.onChange(option.value);
                                        setUnhealthinessPopoverOpen(false);
                                      }}
                                    >
                                      <Check className={cn("mr-2 h-4 w-4", field.value === option.value ? "opacity-100" : "opacity-0")} />
                                      {option.label}
                                    </CommandItem>
                                  ))}
                                </CommandGroup>
                              </CommandList>
                            </Command>
                          </PopoverContent>
                        </Popover>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="space-y-3">
                  <p className="text-sm font-medium">Benefícios</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-2">
                      <FormField
                        control={form.control}
                        name="hasMealVoucher"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-center space-x-3 space-y-0">
                            <FormControl>
                              <Checkbox
                                checked={field.value}
                                onCheckedChange={field.onChange}
                                data-testid="checkbox-meal-voucher"
                              />
                            </FormControl>
                            <div className="flex items-center gap-2 flex-1">
                              <FormLabel className="whitespace-nowrap">Vale Alimentação</FormLabel>
                              {field.value && (
                                <FormField
                                  control={form.control}
                                  name="mealVoucherValue"
                                  render={({ field: valueField }) => (
                                    <FormItem className="flex-1 space-y-0">
                                      <FormControl>
                                        <div className="relative">
                                          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">R$</span>
                                          <Input
                                            placeholder="0,00"
                                            className="pl-8 h-8 text-sm"
                                            value={valueField.value || ''}
                                            onChange={(e) => valueField.onChange(formatCurrency(e.target.value))}
                                          />
                                        </div>
                                      </FormControl>
                                    </FormItem>
                                  )}
                                />
                              )}
                            </div>
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <FormField
                        control={form.control}
                        name="hasFoodVoucher"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-center space-x-3 space-y-0">
                            <FormControl>
                              <Checkbox
                                checked={field.value}
                                onCheckedChange={field.onChange}
                                data-testid="checkbox-food-voucher"
                              />
                            </FormControl>
                            <div className="flex items-center gap-2 flex-1">
                              <FormLabel className="whitespace-nowrap">Vale Refeição</FormLabel>
                              {field.value && (
                                <FormField
                                  control={form.control}
                                  name="foodVoucherValue"
                                  render={({ field: valueField }) => (
                                    <FormItem className="flex-1 space-y-0">
                                      <FormControl>
                                        <div className="relative">
                                          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">R$</span>
                                          <Input
                                            placeholder="0,00"
                                            className="pl-8 h-8 text-sm"
                                            value={valueField.value || ''}
                                            onChange={(e) => valueField.onChange(formatCurrency(e.target.value))}
                                          />
                                        </div>
                                      </FormControl>
                                    </FormItem>
                                  )}
                                />
                              )}
                            </div>
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <FormField
                        control={form.control}
                        name="hasTransportVoucher"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-center space-x-3 space-y-0">
                            <FormControl>
                              <Checkbox
                                checked={field.value}
                                onCheckedChange={field.onChange}
                                data-testid="checkbox-transport-voucher"
                              />
                            </FormControl>
                            <div className="flex items-center gap-2 flex-1">
                              <FormLabel className="whitespace-nowrap">Vale Transporte</FormLabel>
                              {field.value && (
                                <FormField
                                  control={form.control}
                                  name="transportVoucherValue"
                                  render={({ field: valueField }) => (
                                    <FormItem className="flex-1 space-y-0">
                                      <FormControl>
                                        <div className="relative">
                                          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">R$</span>
                                          <Input
                                            placeholder="0,00"
                                            className="pl-8 h-8 text-sm"
                                            value={valueField.value || ''}
                                            onChange={(e) => valueField.onChange(formatCurrency(e.target.value))}
                                          />
                                        </div>
                                      </FormControl>
                                    </FormItem>
                                  )}
                                />
                              )}
                            </div>
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={form.control}
                      name="hasHealthInsurance"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                              data-testid="checkbox-health-insurance"
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel>Plano de Saúde</FormLabel>
                          </div>
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="hasChartered"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                              data-testid="checkbox-chartered"
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel>Fretado</FormLabel>
                          </div>
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="hasOnSiteMeal"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                              data-testid="checkbox-on-site-meal"
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel>Refeição no Local</FormLabel>
                          </div>
                        </FormItem>
                      )}
                    />

                    <div className="flex flex-col gap-2">
                      <FormField
                        control={form.control}
                        name="hasBasicBasketVA"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-center space-x-3 space-y-0">
                            <FormControl>
                              <Checkbox
                                checked={field.value}
                                onCheckedChange={field.onChange}
                                data-testid="checkbox-basic-basket-va"
                              />
                            </FormControl>
                            <div className="flex items-center gap-2 flex-1">
                              <FormLabel className="whitespace-nowrap">Cesta Básica pelo VA</FormLabel>
                              {field.value && (
                                <FormField
                                  control={form.control}
                                  name="basicBasketVAValue"
                                  render={({ field: valueField }) => (
                                    <FormItem className="flex-1 space-y-0">
                                      <FormControl>
                                        <div className="relative">
                                          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">R$</span>
                                          <Input
                                            placeholder="0,00"
                                            className="pl-8 h-8 text-sm"
                                            value={valueField.value || ''}
                                            onChange={(e) => valueField.onChange(formatCurrency(e.target.value))}
                                          />
                                        </div>
                                      </FormControl>
                                    </FormItem>
                                  )}
                                />
                              )}
                            </div>
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={form.control}
                      name="hasPhysicalBasicBasket"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                              data-testid="checkbox-physical-basic-basket"
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel>Cesta Básica Física</FormLabel>
                          </div>
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
              </div>
              </TabsContent>

              {/* ABA 5: CONFIGURAÇÕES */}
              <TabsContent value="config" className="space-y-6">
                
                {/* Status - Apenas visível ao editar vaga */}
                {isEditing && (
                  <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Status</FormLabel>
                        <Popover open={statusPopoverOpen} onOpenChange={setStatusPopoverOpen}>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant="outline"
                                role="combobox"
                                className={cn(
                                  "w-full justify-between",
                                  !field.value && "text-muted-foreground"
                                )}
                                data-testid="select-status"
                              >
                                {field.value
                                  ? jobStatuses.find(s => s.key === field.value)?.label || field.value
                                  : "Selecione o status"}
                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                            <Command>
                              <CommandInput placeholder="Buscar status..." />
                              <CommandList>
                                <CommandEmpty>Nenhum status encontrado.</CommandEmpty>
                                <CommandGroup>
                                  {jobStatuses
                                    .sort((a, b) => a.displayOrder - b.displayOrder)
                                    .map((status) => (
                                      <CommandItem
                                        key={status.id}
                                        value={status.label}
                                        onSelect={() => {
                                          field.onChange(status.key);
                                          setStatusPopoverOpen(false);
                                        }}
                                      >
                                        <Check className={cn("mr-2 h-4 w-4", field.value === status.key ? "opacity-100" : "opacity-0")} />
                                        {status.label}
                                      </CommandItem>
                                    ))}
                                </CommandGroup>
                              </CommandList>
                            </Command>
                          </PopoverContent>
                        </Popover>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                <div className="grid grid-cols-1 gap-4">
                <FormField
                  control={form.control}
                  name="kanbanBoardId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Kanban</FormLabel>
                      <Popover open={kanbanPopoverOpen} onOpenChange={setKanbanPopoverOpen}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              role="combobox"
                              className={cn(
                                "w-full justify-between",
                                !field.value && "text-muted-foreground"
                              )}
                              data-testid="select-kanban-board"
                            >
                              {field.value
                                ? (kanbanBoards.find(b => b.id === field.value)?.name || "") + (kanbanBoards.find(b => b.id === field.value)?.isDefault ? " (Padrão)" : "")
                                : "Selecione um kanban"}
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
                          <Command>
                            <CommandInput placeholder="Buscar kanban..." />
                            <CommandList>
                              <CommandEmpty>Nenhum kanban encontrado.</CommandEmpty>
                              <CommandGroup>
                                {kanbanBoards.map((board) => (
                                  <CommandItem
                                    key={board.id}
                                    value={`${board.name} ${board.isDefault ? "(Padrão)" : ""}`}
                                    onSelect={() => {
                                      field.onChange(board.id);
                                      setKanbanPopoverOpen(false);
                                    }}
                                  >
                                    <Check className={cn("mr-2 h-4 w-4", field.value === board.id ? "opacity-100" : "opacity-0")} />
                                    {board.name} {board.isDefault && "(Padrão)"}
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

                {/* Anexos de Autorização */}
                <div className="space-y-2">
                  <Label>Anexos (E-mail de autorização, AC, etc.)</Label>
                  <div className="border rounded-md p-4 space-y-3">
                    {/* List of attached files */}
                    {attachments.length > 0 && (
                      <div className="space-y-2">
                        {attachments.map((att, index) => (
                          <div key={index} className="flex items-center justify-between bg-muted/50 p-3 rounded-md">
                            <div className="flex items-center gap-2">
                              <Paperclip className="h-4 w-4 text-muted-foreground" />
                              <span className="text-sm font-medium truncate max-w-[300px]">{att.fileName}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => window.open(att.fileUrl, '_blank')}
                                title="Visualizar anexo"
                                data-testid={`button-view-attachment-${index}`}
                              >
                                <ExternalLink className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => removeAttachment(index)}
                                title="Remover anexo"
                                data-testid={`button-remove-attachment-${index}`}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    
                    {/* Upload button */}
                    <div className="flex flex-col items-center justify-center py-4 space-y-2">
                      <input
                        type="file"
                        id="attachment-upload"
                        accept=".pdf,.jpg,.jpeg,.png,.gif"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            handleAttachmentUpload(file);
                            e.target.value = ''; // Reset input to allow uploading the same file again
                          }
                        }}
                        data-testid="input-attachment"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => document.getElementById('attachment-upload')?.click()}
                        disabled={isUploadingAttachment}
                        data-testid="button-upload-attachment"
                      >
                        {isUploadingAttachment ? (
                          <>
                            <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                            Enviando...
                          </>
                        ) : (
                          <>
                            <Upload className="h-4 w-4 mr-2" />
                            {attachments.length > 0 ? 'Anexar Mais Arquivos' : 'Anexar Arquivo'}
                          </>
                        )}
                      </Button>
                      <p className="text-xs text-muted-foreground text-center">
                        Formatos aceitos: PDF, JPG, PNG, GIF (máx. 10MB)
                      </p>
                    </div>
                  </div>
                </div>

                {/* Mensagem informativa quando criar nova vaga */}
                {!isEditing && (
                  <div className="text-sm text-muted-foreground bg-blue-50 dark:bg-blue-950 p-3 rounded-md border border-blue-200 dark:border-blue-800">
                    Ao criar uma vaga, o status será automaticamente definido como <strong>{defaultStatusLabel}</strong>
                  </div>
                )}
              </TabsContent>
            </Tabs>

            <div className="flex items-center justify-end pt-6 mt-6 border-t">
              <div className="flex items-center space-x-3">
                {/* Botão Anterior - aparece em todas as abas exceto a primeira */}
                {activeTab !== "basic" && (
                  <Button 
                    type="button" 
                    variant="outline" 
                    onClick={() => {
                      const tabs = ["basic", "details", "work", "salary", "config"];
                      const currentIndex = tabs.indexOf(activeTab);
                      if (currentIndex > 0) {
                        setActiveTab(tabs[currentIndex - 1]);
                      }
                    }}
                    data-testid="button-previous"
                  >
                    Anterior
                  </Button>
                )}

                <Button type="button" variant="outline" onClick={handleClose} data-testid="button-cancel">
                  Cancelar
                </Button>

                {/* Botão Próximo - aparece em todas as abas exceto a última */}
                {activeTab !== "config" && (
                  <Button 
                    type="button"
                    disabled={!canGoNext()}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (!canGoNext()) {
                        toast({
                          title: "Campos obrigatórios pendentes",
                          description: "Preencha todos os campos obrigatórios antes de avançar.",
                          variant: "destructive",
                        });
                        return;
                      }
                      const tabs = ["basic", "details", "work", "salary", "config"];
                      const currentIndex = tabs.indexOf(activeTab);
                      if (currentIndex < tabs.length - 1) {
                        setActiveTab(tabs[currentIndex + 1]);
                      }
                    }}
                    data-testid="button-next"
                  >
                    Próximo
                  </Button>
                )}
                
                {/* Botão Criar/Atualizar - aparece apenas na última aba */}
                {activeTab === "config" && (
                  <Button
                    type="submit"
                    disabled={(() => {
                      if (createJobMutation.isPending || updateJobMutation.isPending) return true;
                      if (isEditing) return false;
                      
                      const policy = quotaPolicy?.value || "require_approval";
                      if (!clientHasNoPositions) return false;
                      
                      // Block policy: always disabled when quota exceeded
                      if (policy === "block") return true;
                      
                      // Require approval: disabled until user acknowledges
                      if (policy === "require_approval" && !userAwareOfIrregularity) return true;
                      
                      // Allow policy: never disabled
                      return false;
                    })()}
                    data-testid="button-save"
                  >
                    {(createJobMutation.isPending || updateJobMutation.isPending) && (
                      <i className="fas fa-spinner fa-spin mr-2"></i>
                    )}
                    {isEditing ? "Atualizar Vaga" : "Criar Vaga"}
                  </Button>
                )}
              </div>
            </div>
              </form>
            </Form>
        </div>
      </DialogContent>
    </Dialog>

    </>
  );
}
