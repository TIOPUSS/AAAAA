import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getJobDisplayId } from "@/lib/utils";
import type { JobsListResponse } from "@shared/schema";
import TopBar from "@/components/TopBar";
import JobModal from "@/components/JobModal";
import JobDetailsModal from "@/components/JobDetailsModal";
import JobStatusSelect from "@/components/JobStatusSelect";
import IntegrationFieldsCell from "@/components/IntegrationFieldsCell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { JOB_STATUS_CONFIG, getStatusLabel } from "@shared/constants";
import {
  Search,
  Filter,
  Download,
  Upload,
  FileSpreadsheet,
  MapPin,
  Users,
  User,
  Eye,
  Briefcase,
  Plus,
  LayoutDashboard,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  FileText,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Building2,
  UserCircle2,
  Clock,
  Layers,
  Tag,
  List,
  Pencil,
  Check,
  X,
  AlertCircle,
  CheckCircle2,
  Loader2,
  CalendarDays,
  Plug
} from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { usePermissions } from "@/hooks/usePermissions";

const statusLabels: Record<string, string> = {
  closed: "Fechada",
  aberto: "Aberto",
  em_recrutamento: "Em Recrutamento",
  em_documentacao: "Em Documentação"
};

// Calculate SLA based on approval date (or creation date) until today
// Returns null for jobs that shouldn't show SLA (canceled, rejected, finalized)
const calculateSLA = (
  startDate: string | null, 
  admissionDate: string | null, 
  createdAt: string | null,
  status: string,
  slaLimit: number = 14,
  approvedAt: string | null = null
) => {
  // Statuses that should NOT show SLA (finalized, canceled, rejected, etc)
  const excludedStatuses = [
    'cliente', 'fechada', 'cancelado', 'reprovada', 'concluida', 
    'cancelada', 'admissão concluída', 'finalizada', 'encerrada'
  ];
  
  const statusLower = status?.toLowerCase() || '';
  if (excludedStatuses.some(s => statusLower.includes(s))) {
    return null;
  }
  
  // Priority: approvedAt (when job was approved) > createdAt (when job was created)
  // SLA starts counting from when the job was APPROVED or CREATED, NOT from start_date
  // start_date is the work start date, not related to recruitment SLA
  const referenceDate = approvedAt || createdAt;
  if (!referenceDate) {
    return null;
  }
  
  const start = new Date(referenceDate);
  const today = new Date();
  
  const daysTaken = Math.floor((today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  const isWithinSLA = daysTaken <= slaLimit;
  const daysRemaining = slaLimit - daysTaken;
  
  return {
    daysTaken: Math.max(0, daysTaken),
    slaLimit,
    isWithinSLA,
    daysRemaining
  };
};

const JOBS_FILTERS_KEY_PREFIX = 'vagaspro_jobs_filters';

interface JobsFilters {
  search: string;
  statusFilter: string[];
  companyFilter: string[];
  recruiterFilter: string[];
  slaFilter: "all" | "within" | "outside";
  monthFilter: string[];
  activeFilter: boolean | null;
  productivityFilter: "all" | "productive" | "unproductive";
  workPositionFilter: string;
  clientFilter: string[];
  divisionFilter: string[];
  admissionDateFilter: string[];
  integrationFilter: string[];
  currentPage: number;
  pageSize: number;
}

const getFiltersKey = (orgId?: string | null) => {
  return orgId ? `${JOBS_FILTERS_KEY_PREFIX}_${orgId}` : JOBS_FILTERS_KEY_PREFIX;
};

const getStoredFilters = (orgId?: string | null): Partial<JobsFilters> => {
  try {
    const stored = localStorage.getItem(getFiltersKey(orgId));
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (e) {
    console.error('Error loading filters from localStorage:', e);
  }
  return {};
};

const saveFiltersToStorage = (filters: JobsFilters, orgId?: string | null) => {
  try {
    localStorage.setItem(getFiltersKey(orgId), JSON.stringify(filters));
  } catch (e) {
    console.error('Error saving filters to localStorage:', e);
  }
};

const clearStoredFilters = (orgId?: string | null) => {
  try {
    localStorage.removeItem(getFiltersKey(orgId));
  } catch (e) {
    console.error('Error clearing filters from localStorage:', e);
  }
};

export default function Jobs() {
  const [location] = useLocation();
  const { user: currentUser } = useAuth();
  const { canCreateJobs, canEditJobs, canExportData, canAccessKanban, isLoading: permissionsLoading } = usePermissions();
  const [showJobModal, setShowJobModal] = useState(false);
  const [editingJobId, setEditingJobId] = useState<string | undefined>();
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [detailsJobId, setDetailsJobId] = useState<string | undefined>();
  const [showCandidatesPopup, setShowCandidatesPopup] = useState(false);
  const [selectedJobForCandidates, setSelectedJobForCandidates] = useState<any>(null);
  const [initialClientId, setInitialClientId] = useState<string | undefined>();
  
  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'super_admin';

  // Fetch candidates when popup opens
  const { data: jobCandidates, isLoading: loadingCandidates } = useQuery({
    queryKey: ["/api/jobs", selectedJobForCandidates?.id, "applications"],
    queryFn: async () => {
      if (!selectedJobForCandidates?.id) return [];
      const response = await fetch(`/api/jobs/${selectedJobForCandidates.id}/applications`, { credentials: "include" });
      if (!response.ok) throw new Error("Failed to fetch candidates");
      return response.json();
    },
    enabled: !!selectedJobForCandidates?.id && showCandidatesPopup,
  });
  
  const currentOrgId = (currentUser as any)?.impersonatedOrganizationId || currentUser?.organizationId || null;
  if (localStorage.getItem('vagaspro_jobs_filters')) {
    localStorage.removeItem('vagaspro_jobs_filters');
  }
  const storedFilters = getStoredFilters(currentOrgId);
  const [search, setSearch] = useState(storedFilters.search || "");
  const [statusFilter, setStatusFilter] = useState<string[]>(storedFilters.statusFilter || []);
  const [companyFilter, setCompanyFilter] = useState<string[]>(storedFilters.companyFilter || []);
  const [recruiterFilter, setRecruiterFilter] = useState<string[]>(storedFilters.recruiterFilter || []);
  const [slaFilter, setSlaFilter] = useState<"all" | "within" | "outside">(storedFilters.slaFilter || "all");
  const [showCompleted, setShowCompleted] = useState<boolean | null>(null);
  const [currentPage, setCurrentPage] = useState(storedFilters.currentPage || 0);
  const [showFilters, setShowFilters] = useState(true);
  const [monthFilter, setMonthFilter] = useState<string[]>(storedFilters.monthFilter || []);
  const [activeFilter, setActiveFilter] = useState<boolean | null>(storedFilters.activeFilter ?? null);
  const [productivityFilter, setProductivityFilter] = useState<"all" | "productive" | "unproductive">(storedFilters.productivityFilter || "all");
  const [workPositionFilter, setWorkPositionFilter] = useState<string>(storedFilters.workPositionFilter || "all");
  const [clientFilter, setClientFilter] = useState<string[]>(storedFilters.clientFilter || []);
  const [divisionFilter, setDivisionFilter] = useState<string[]>(storedFilters.divisionFilter || []);
  const [admissionDateFilter, setAdmissionDateFilter] = useState<string[]>(storedFilters.admissionDateFilter || []);
  const [integrationFilter, setIntegrationFilter] = useState<string[]>(storedFilters.integrationFilter || []);
  const [creatorFilter, setCreatorFilter] = useState<string[]>([]);
  const [prevOrgId, setPrevOrgId] = useState<string | null>(currentOrgId);

  useEffect(() => {
    if (currentOrgId !== prevOrgId) {
      setPrevOrgId(currentOrgId);
      const orgFilters = getStoredFilters(currentOrgId);
      setSearch(orgFilters.search || "");
      setStatusFilter(orgFilters.statusFilter || []);
      setCompanyFilter(orgFilters.companyFilter || []);
      setRecruiterFilter(orgFilters.recruiterFilter || []);
      setSlaFilter(orgFilters.slaFilter || "all");
      setMonthFilter(orgFilters.monthFilter || []);
      setActiveFilter(orgFilters.activeFilter ?? null);
      setProductivityFilter(orgFilters.productivityFilter || "all");
      setWorkPositionFilter(orgFilters.workPositionFilter || "all");
      setClientFilter(orgFilters.clientFilter || []);
      setDivisionFilter(orgFilters.divisionFilter || []);
      setAdmissionDateFilter(orgFilters.admissionDateFilter || []);
      setIntegrationFilter(orgFilters.integrationFilter || []);
      setCreatorFilter([]);
      setCurrentPage(0);
      setPageSize(orgFilters.pageSize || 10);
    }
  }, [currentOrgId, prevOrgId]);
  
  // Estados de busca para filtros dropdown
  const [clientSearch, setClientSearch] = useState("");
  const [divisionSearch, setDivisionSearch] = useState("");
  const [recruiterSearch, setRecruiterSearch] = useState("");
  const [companySearch, setCompanySearch] = useState("");
  const [statusSearch, setStatusSearch] = useState("");
  const [integrationSearch, setIntegrationSearch] = useState("");
  const [admissionDateSearch, setAdmissionDateSearch] = useState("");
  const [expandedMonths, setExpandedMonths] = useState<Set<string>>(new Set());
  const [pageSize, setPageSize] = useState(storedFilters.pageSize || 10);
  
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [importStep, setImportStep] = useState<'upload' | 'preview' | 'result'>('upload');
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importParsedJobs, setImportParsedJobs] = useState<any[]>([]);
  const [importNotes, setImportNotes] = useState("");
  const [importLoading, setImportLoading] = useState(false);
  const [importResult, setImportResult] = useState<any>(null);
  const [importSelectedRows, setImportSelectedRows] = useState<Set<number>>(new Set());

  // Verificar permissões granulares do usuário
  const canCreate = canCreateJobs();
  const canEdit = canEditJobs();
  const canExport = canExportData();
  
  // Apenas recrutadora, gerente de RH ou admin pode marcar integração como feita
  const canToggleIntegration = currentUser?.role && ['admin', 'super_admin', 'hr_manager', 'recruiter'].includes(currentUser.role);

  // Check for URL params (from Dashboard navigation)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const clientIdParam = params.get('clientId');
    const statusParam = params.get('status');
    const slaParam = params.get('sla');
    const monthParam = params.get('month');
    const activeParam = params.get('active');
    const productivityParam = params.get('productivity');
    const recruiterIdParam = params.get('recruiterId');
    const companyIdParam = params.get('companyId');
    const workPositionParam = params.get('workPosition');
    const creatorIdParam = params.get('creatorId');
    
    // Check if any filter param is present (coming from Dashboard)
    const hasFilterParams = statusParam || slaParam || monthParam || activeParam || 
      productivityParam || recruiterIdParam || companyIdParam || workPositionParam || creatorIdParam;
    
    // If coming from Dashboard with filters, clear all existing filters first
    if (hasFilterParams) {
      setSearch("");
      setStatusFilter([]);
      setCompanyFilter([]);
      setRecruiterFilter([]);
      setSlaFilter("all");
      setMonthFilter([]);
      setActiveFilter(null);
      setProductivityFilter("all");
      setWorkPositionFilter("all");
      setClientFilter([]);
      setDivisionFilter([]);
      setAdmissionDateFilter([]);
      setIntegrationFilter([]);
      setCreatorFilter([]);
      setCurrentPage(0);
      clearStoredFilters(currentOrgId);
    }
    
    if (clientIdParam) {
      setInitialClientId(clientIdParam);
      setShowJobModal(true);
    }
    
    if (statusParam) {
      setStatusFilter([statusParam]);
    }
    
    if (slaParam === 'within' || slaParam === 'outside') {
      setSlaFilter(slaParam);
    }
    
    const monthParams = params.getAll('month');
    if (monthParams.length > 0) {
      setMonthFilter(monthParams);
    }
    
    if (activeParam === 'true') {
      setActiveFilter(true);
    }
    
    if (productivityParam === 'productive' || productivityParam === 'unproductive') {
      setProductivityFilter(productivityParam);
    }
    
    if (recruiterIdParam) {
      setRecruiterFilter([recruiterIdParam]);
    }
    
    if (companyIdParam) {
      setCompanyFilter([companyIdParam]);
    }
    
    if (workPositionParam) {
      setWorkPositionFilter(workPositionParam);
    }
    
    // Handle creatorId filter
    if (creatorIdParam) {
      setCreatorFilter([creatorIdParam]);
    }
    
    // Clean up URL without reloading
    if (clientIdParam || hasFilterParams) {
      window.history.replaceState({}, '', '/jobs');
    }
  }, []);

  useEffect(() => {
    saveFiltersToStorage({
      search,
      statusFilter,
      companyFilter,
      recruiterFilter,
      slaFilter,
      monthFilter,
      activeFilter,
      productivityFilter,
      workPositionFilter,
      clientFilter,
      divisionFilter,
      admissionDateFilter,
      integrationFilter,
      currentPage,
      pageSize
    }, currentOrgId);
  }, [search, statusFilter, companyFilter, recruiterFilter, slaFilter, monthFilter, activeFilter, productivityFilter, workPositionFilter, clientFilter, divisionFilter, admissionDateFilter, integrationFilter, currentPage, pageSize, currentOrgId]);

  const handleClearFilters = () => {
    setSearch("");
    setStatusFilter([]);
    setCompanyFilter([]);
    setRecruiterFilter([]);
    setSlaFilter("all");
    setMonthFilter([]);
    setActiveFilter(null);
    setProductivityFilter("all");
    setWorkPositionFilter("all");
    setClientFilter([]);
    setDivisionFilter([]);
    setAdmissionDateFilter([]);
    setIntegrationFilter([]);
    setCurrentPage(0);
    clearStoredFilters(currentOrgId);
    toast({
      title: "Filtros limpos",
      description: "Todos os filtros foram removidos.",
    });
  };

  const handleImportUpload = async () => {
    if (!importFile) return;
    setImportLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', importFile);
      const response = await fetch('/api/jobs/import-spreadsheet', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      const data = await response.json();
      if (!response.ok) {
        toast({ title: data.message || "Erro ao processar planilha", variant: "destructive" });
        return;
      }
      setImportParsedJobs(data.parsedJobs || []);
      setImportNotes(data.notes || "");
      setImportSelectedRows(new Set(data.parsedJobs?.map((_: any, i: number) => i) || []));
      setImportStep('preview');
    } catch (err: any) {
      toast({ title: "Erro ao enviar planilha", variant: "destructive" });
    } finally {
      setImportLoading(false);
    }
  };

  const handleImportConfirm = async () => {
    const selectedJobs = importParsedJobs.filter((_, i) => importSelectedRows.has(i));
    if (selectedJobs.length === 0) {
      toast({ title: "Selecione pelo menos uma vaga", variant: "destructive" });
      return;
    }
    setImportLoading(true);
    try {
      const response = await fetch('/api/jobs/import-confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobs: selectedJobs }),
        credentials: 'include',
      });
      const data = await response.json();
      if (!response.ok) {
        toast({ title: data.message || "Erro ao importar", variant: "destructive" });
        return;
      }
      setImportResult(data);
      setImportStep('result');
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
    } catch {
      toast({ title: "Erro ao importar vagas", variant: "destructive" });
    } finally {
      setImportLoading(false);
    }
  };

  const resetImportDialog = () => {
    setShowImportDialog(false);
    setImportStep('upload');
    setImportFile(null);
    setImportParsedJobs([]);
    setImportNotes("");
    setImportLoading(false);
    setImportResult(null);
    setImportSelectedRows(new Set());
  };

  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [, setLocation] = useLocation();

  const STATIC_CACHE = { staleTime: 5 * 60 * 1000, gcTime: 30 * 60 * 1000 };

  const { data: companies } = useQuery<any[]>({
    queryKey: ["/api/companies"],
    ...STATIC_CACHE,
  });

  const { data: recruiters } = useQuery<any[]>({
    queryKey: ["/api/recruiters"],
    ...STATIC_CACHE,
  });

  type JobStatus = {
    id: string;
    key: string;
    label: string;
    color: string;
    displayOrder: number;
    isActive: boolean;
  };

  const { data: jobStatuses = [] } = useQuery<JobStatus[]>({
    queryKey: ["/api/job-statuses"],
    ...STATIC_CACHE,
  });

  const { data: clients } = useQuery<any[]>({
    queryKey: ["/api/clients"],
    ...STATIC_CACHE,
  });

  const { data: divisions } = useQuery<any[]>({
    queryKey: ["/api/user-divisions"],
    ...STATIC_CACHE,
  });

  const { data: integrationFields = [] } = useQuery<any[]>({
    queryKey: ["/api/integration-fields"],
    ...STATIC_CACHE,
  });

  const { data: admissionDatesData } = useQuery<{ dates: string[], dateCounts: Record<string, number>, withoutDateCount: number }>({
    queryKey: ["/api/jobs/admission-dates"],
    ...STATIC_CACHE,
  });

  const jobsQueryKey = ["/api/jobs", { limit: pageSize, offset: currentPage * pageSize, search, statusFilter, companyFilter, recruiterFilter, slaFilter, monthFilter, activeFilter, productivityFilter, workPositionFilter, clientFilter, divisionFilter, creatorFilter, admissionDateFilter, integrationFilter }] as const;
  
  const { data: jobs, isLoading } = useQuery<JobsListResponse>({
    queryKey: jobsQueryKey,
    queryFn: async ({ queryKey }) => {
      const params = queryKey[1] as any;
      const queryParams = new URLSearchParams();
      queryParams.set('limit', String(params.limit));
      queryParams.set('offset', String(params.offset));
      if (params.search?.trim()) {
        queryParams.set('search', params.search.trim());
      }
      if (params.statusFilter?.length > 0) {
        params.statusFilter.forEach((s: string) => queryParams.append('status', s));
      }
      if (params.companyFilter?.length > 0) {
        params.companyFilter.forEach((c: string) => queryParams.append('companyId', c));
      }
      if (params.recruiterFilter?.length > 0) {
        params.recruiterFilter.forEach((r: string) => queryParams.append('recruiterId', r));
      }
      if (params.slaFilter && params.slaFilter !== 'all') {
        queryParams.set('sla', params.slaFilter);
      }
      if (params.monthFilter?.length > 0) {
        params.monthFilter.forEach((m: string) => queryParams.append('month', m));
      }
      if (params.activeFilter === true) {
        queryParams.set('active', 'true');
      }
      if (params.productivityFilter && params.productivityFilter !== 'all') {
        queryParams.set('productivity', params.productivityFilter);
      }
      if (params.workPositionFilter && params.workPositionFilter !== 'all') {
        queryParams.set('workPosition', params.workPositionFilter);
      }
      if (params.clientFilter?.length > 0) {
        params.clientFilter.forEach((c: string) => queryParams.append('clientId', c));
      }
      if (params.divisionFilter?.length > 0) {
        params.divisionFilter.forEach((d: string) => queryParams.append('divisionId', d));
      }
      if (params.creatorFilter?.length > 0) {
        params.creatorFilter.forEach((c: string) => queryParams.append('creatorId', c));
      }
      if (params.admissionDateFilter?.length > 0) {
        params.admissionDateFilter.forEach((d: string) => queryParams.append('admissionDate', d));
      }
      if (params.integrationFilter?.length > 0) {
        params.integrationFilter.forEach((i: string) => queryParams.append('integrationStatus', i));
      }
      const queryString = queryParams.toString();
      const jobsUrl = `/api/jobs${queryString ? `?${queryString}` : ''}`;
      
      const response = await fetch(jobsUrl, { credentials: "include" });
      if (!response.ok) {
        throw new Error(`${response.status}: ${response.statusText}`);
      }
      return await response.json();
    },
    staleTime: 5 * 1000,
    gcTime: 2 * 60 * 1000,
  });

  const assignRecruiterMutation = useMutation({
    mutationFn: async ({ jobId, userId }: { jobId: string; userId: string }) => {
      const response = await apiRequest("PUT", `/api/jobs/${jobId}`, { recruiterId: userId });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] === "/api/jobs" });
      toast({
        title: "Sucesso",
        description: "Vaga atribuída com sucesso!",
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Erro ao atribuir vaga. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const statusVariants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
    closed: "destructive"
  };

  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  const [isExporting, setIsExporting] = useState(false);

  const handleExportToExcel = async () => {
    if (isExporting) return;
    
    setIsExporting(true);
    
    try {
      const queryParams = new URLSearchParams();
      queryParams.set('limit', '50000');
      queryParams.set('offset', '0');
      if (search.trim()) {
        queryParams.set('search', search.trim());
      }
      if (statusFilter && statusFilter.length > 0) {
        statusFilter.forEach(s => queryParams.append('status', s));
      }
      if (companyFilter && companyFilter.length > 0) {
        companyFilter.forEach(c => queryParams.append('companyId', c));
      }
      if (recruiterFilter && recruiterFilter.length > 0) {
        recruiterFilter.forEach(r => queryParams.append('recruiterId', r));
      }
      if (slaFilter && slaFilter !== 'all') {
        queryParams.set('sla', slaFilter);
      }
      if (monthFilter && monthFilter.length > 0) {
        monthFilter.forEach(m => queryParams.append('month', m));
      }
      if (activeFilter === true) {
        queryParams.set('active', 'true');
      }
      if (productivityFilter && productivityFilter !== 'all') {
        queryParams.set('productivity', productivityFilter);
      }
      if (workPositionFilter && workPositionFilter !== 'all') {
        queryParams.set('workPosition', workPositionFilter);
      }
      if (clientFilter && clientFilter.length > 0) {
        clientFilter.forEach(c => queryParams.append('clientId', c));
      }
      if (divisionFilter && divisionFilter.length > 0) {
        divisionFilter.forEach(d => queryParams.append('divisionId', d));
      }
      if (admissionDateFilter && admissionDateFilter.length > 0) {
        admissionDateFilter.forEach(d => queryParams.append('admissionDate', d));
      }
      if (integrationFilter && integrationFilter.length > 0) {
        integrationFilter.forEach(i => queryParams.append('integrationStatus', i));
      }
      
      const queryString = queryParams.toString();
      const jobsUrl = `/api/jobs${queryString ? `?${queryString}` : ''}`;
      
      const response = await fetch(jobsUrl, { credentials: "include" });
      if (!response.ok) {
        throw new Error(`${response.status}: ${response.statusText}`);
      }
      
      const allJobsData = await response.json();
      let allJobs = allJobsData.jobs || [];
      
      const isCompleted = (job: any) => job.completedAt || job.status === 'concluido' || job.status === 'cancelado';
      if (showCompleted !== null) {
        allJobs = showCompleted 
          ? allJobs.filter((job: any) => isCompleted(job))
          : allJobs.filter((job: any) => !isCompleted(job));
      }

      if (!allJobs || allJobs.length === 0) {
        toast({
          title: "Nenhuma vaga para exportar",
          description: "Não há vagas disponíveis com os filtros atuais.",
          variant: "destructive",
        });
        return;
      }

      const headers = [
        "ID Vaga",
        "Profissão",
        "Categoria",
        "Localização",
        "Empresa",
        "Cliente",
        "Divisão",
        "Status",
        "Candidatos",
        "Salário Mín",
        "Salário Máx",
        "SLA (dias)",
        "Dentro do SLA",
        "Recrutador",
        "Gestor",
        "Aprovado em",
        "Data Criação"
      ];

      const rows = allJobs.map((job: any) => {
        const sla = calculateSLA(job.startDate, job.admissionDate, job.createdAt, job.status, job.slaLimit || 14, job.approvedAt);
        
        return {
          "ID Vaga": getJobDisplayId(job),
          "Profissão": job.profession?.name || job.title || "N/A",
          "Categoria": job.profession?.category || "",
          "Localização": job.location || "",
          "Empresa": job.company?.name || "N/A",
          "Cliente": job.client?.name || "N/A",
          "Divisão": job.division?.name || "N/A",
          "Status": getStatusLabel(job.status) || "N/A",
          "Candidatos": job.applicationsCount || 0,
          "Salário Mín": job.salaryMin || 0,
          "Salário Máx": job.salaryMax || 0,
          "SLA (dias)": sla ? sla.daysTaken : "N/A",
          "Dentro do SLA": sla ? (sla.isWithinSLA ? "Sim" : "Não") : "N/A",
          "Recrutador": job.recruiter ? (job.recruiter.firstName 
            ? (job.recruiter.lastName && job.recruiter.firstName !== job.recruiter.lastName ? `${job.recruiter.firstName} ${job.recruiter.lastName}` : job.recruiter.firstName)
            : job.recruiter.email) : "Não atribuído",
          "Gestor": job.manager ? (job.manager.firstName 
            ? (job.manager.lastName && job.manager.firstName !== job.manager.lastName ? `${job.manager.firstName} ${job.manager.lastName}` : job.manager.firstName)
            : job.manager.email) : "N/A",
          "Aprovado em": job.approvedAt ? new Date(job.approvedAt).toLocaleDateString('pt-BR') : "-",
          "Data Criação": job.createdAt ? new Date(job.createdAt).toLocaleDateString('pt-BR') : "-"
        };
      });

      const ExcelJSModule = await import('exceljs');
      const ExcelJS = (ExcelJSModule as any).default || ExcelJSModule;
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet("Vagas");

      const today = new Date().toISOString().split('T')[0];

      if (rows.length > 0) {
        worksheet.columns = headers.map((header: string) => {
          const maxLength = Math.max(
            header.length,
            ...rows.map((row: any) => String(row[header] || "").length)
          );
          return { header, key: header, width: Math.min(Math.max(maxLength + 2, 10), 40) };
        });
        rows.forEach((row: any) => worksheet.addRow(row));
      }

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vagas_${today}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({
        title: "Exportação concluída",
        description: `${allJobs.length} vaga(s) exportada(s) para Excel com sucesso!`,
      });
    } catch (error) {
      console.error("Error exporting jobs:", error);
      toast({
        title: "Erro na exportação",
        description: "Ocorreu um erro ao exportar as vagas. Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setIsExporting(false);
    }
  };

  const getSortedJobs = () => {
    if (!jobs || !jobs.jobs) return [];

    // Filter completed jobs based on showCompleted state
    // Vagas concluídas = tem completedAt OU status é "concluido" ou "cancelado"
    const isCompleted = (job: any) => job.completedAt || job.status === 'concluido' || job.status === 'cancelado';
    let filteredJobs = showCompleted === null 
      ? jobs.jobs // Show all jobs when null
      : showCompleted 
        ? jobs.jobs.filter((job: any) => isCompleted(job))
        : jobs.jobs.filter((job: any) => !isCompleted(job));

    if (!sortColumn) return filteredJobs;

    const sorted = [...filteredJobs].sort((a: any, b: any) => {
      let aValue: any;
      let bValue: any;

      switch (sortColumn) {
        case 'jobCode':
          aValue = a.jobCode || '';
          bValue = b.jobCode || '';
          break;
        case 'profession':
          aValue = a.profession?.name || a.title || '';
          bValue = b.profession?.name || b.title || '';
          break;
        case 'company':
          aValue = a.company?.name || '';
          bValue = b.company?.name || '';
          break;
        case 'client':
          aValue = a.client?.name || '';
          bValue = b.client?.name || '';
          break;
        case 'status':
          aValue = a.status || '';
          bValue = b.status || '';
          break;
        case 'applicationsCount':
          aValue = a.applicationsCount || 0;
          bValue = b.applicationsCount || 0;
          break;
        case 'salary':
          aValue = parseFloat(a.salaryMin || '0');
          bValue = parseFloat(b.salaryMin || '0');
          break;
        case 'sla':
          const aSLA = calculateSLA(a.startDate, a.admissionDate, a.createdAt, a.status, a.slaLimit || 14, a.approvedAt);
          const bSLA = calculateSLA(b.startDate, b.admissionDate, b.createdAt, b.status, b.slaLimit || 14, b.approvedAt);
          aValue = aSLA ? aSLA.daysTaken : 999;
          bValue = bSLA ? bSLA.daysTaken : 999;
          break;
        case 'approvedAt':
          aValue = a.approvedAt ? new Date(a.approvedAt).getTime() : 0;
          bValue = b.approvedAt ? new Date(b.approvedAt).getTime() : 0;
          break;
        case 'recruiter':
          aValue = a.recruiter?.email || '';
          bValue = b.recruiter?.email || '';
          break;
        case 'manager':
          aValue = a.manager?.email || a.manager?.firstName || '';
          bValue = b.manager?.email || b.manager?.firstName || '';
          break;
        default:
          return 0;
      }

      if (typeof aValue === 'string' && typeof bValue === 'string') {
        return sortDirection === 'asc' 
          ? aValue.localeCompare(bValue)
          : bValue.localeCompare(aValue);
      } else {
        return sortDirection === 'asc' 
          ? aValue - bValue
          : bValue - aValue;
      }
    });

    return sorted;
  };

  const sortedJobs = getSortedJobs();

  const formatSalary = (min?: string, max?: string) => {
    const formatValue = (value: string) => {
      return parseFloat(value).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };
    if (!min && !max) return "Não informado";
    if (!min) return `Até R$ ${formatValue(max!)}`;
    if (!max) return `R$ ${formatValue(min)}`;
    return `R$ ${formatValue(min)} - ${formatValue(max)}`;
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString("pt-BR");
  };

  const handleCloseModal = () => {
    setShowJobModal(false);
    setEditingJobId(undefined); // Clear editing job ID when closing modal
    setInitialClientId(undefined); // Clear initial client when closing modal
  };
  
  const handleEditJob = (jobId: string) => {
    setEditingJobId(jobId);
    setShowJobModal(true);
  };

  const handleViewDetails = (jobId: string) => {
    setDetailsJobId(jobId);
    setShowDetailsModal(true);
  };

  const handleCloseDetailsModal = () => {
    setShowDetailsModal(false);
    setDetailsJobId(undefined);
  };

  const handleAssignToMe = (jobId: string) => {
    if (currentUser?.id) {
      assignRecruiterMutation.mutate({ jobId, userId: currentUser.id });
    }
  };

  const handleGoToKanban = (jobId: string) => {
    setLocation(`/kanban?jobId=${jobId}`);
  };

  const toggleIntegrationMutation = useMutation({
    mutationFn: async ({ jobId, integrationDone }: { jobId: string; integrationDone: boolean }) => {
      const response = await fetch(`/api/jobs/${jobId}/integration`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ integrationDone }),
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Falha ao atualizar integração');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
    },
  });

  const handleToggleIntegration = (jobId: string, currentValue: boolean) => {
    toggleIntegrationMutation.mutate({ jobId, integrationDone: !currentValue });
  };

  const toggleIntegrationFieldMutation = useMutation({
    mutationFn: async ({ jobId, fieldId, checkboxValue }: { jobId: string; fieldId: string; checkboxValue: boolean }) => {
      const response = await fetch(`/api/jobs/${jobId}/integration-values/${fieldId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ checkboxValue }),
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Falha ao atualizar campo');
      return response.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", variables.jobId, "integration-values"] });
    },
  });

  const canEditAdmissionDate = currentUser?.role && ['admin', 'super_admin', 'hr_manager', 'recruiter'].includes(currentUser.role);

  const updateAdmissionDateMutation = useMutation({
    mutationFn: async ({ jobId, admissionDate }: { jobId: string; admissionDate: string | null }) => {
      const response = await fetch(`/api/jobs/${jobId}/admission`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ admissionDate }),
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Falha ao atualizar data de admissão');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      toast({ title: "Data de admissão atualizada" });
    },
    onError: () => {
      toast({ title: "Erro ao atualizar data", variant: "destructive" });
    },
  });

  return (
    <>
      <TopBar
        title="Gerenciar Vagas"
        showCreateButton={canCreate}
        onCreateClick={() => setShowJobModal(true)}
        createButtonText="Nova Vaga"
      />

      <div className="space-y-6">
        {/* Filters and Search */}
        <div className="bg-card rounded-lg border border-border shadow-sm">
          {/* Search Bar and Action Buttons */}
          <div className="p-5 bg-gradient-to-r from-blue-50 to-blue-100 dark:from-slate-900 dark:to-blue-950 border-b">
            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
              <div className="relative flex-1 max-w-xl">
                <Input
                  placeholder="Buscar por ID, profissão, empresa, cliente, candidato, recrutador, gestor..."
                  className="pl-10 h-11 text-base bg-background"
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setCurrentPage(0); }}
                  data-testid="input-search"
                />
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-5 w-5" />
              </div>
              <div className="flex gap-2">
                {(search.trim() !== "" || statusFilter.length > 0 || companyFilter.length > 0 || recruiterFilter.length > 0 || slaFilter !== "all" || workPositionFilter !== "all" || clientFilter.length > 0 || divisionFilter.length > 0 || monthFilter.length > 0 || activeFilter !== null || productivityFilter !== "all") && (
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={handleClearFilters}
                    data-testid="button-clear-filters"
                    className="bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50 hover:text-red-700 dark:hover:text-red-300 border border-red-200 dark:border-red-800"
                  >
                    Limpar Filtros
                  </Button>
                )}
                {workPositionFilter !== "all" && (
                  <div className="flex items-center gap-2 bg-cyan-100 dark:bg-cyan-900/50 text-cyan-700 dark:text-cyan-300 px-3 py-1 rounded-full text-sm font-medium">
                    <span>Cargo: {workPositionFilter}</span>
                    <button 
                      onClick={() => setWorkPositionFilter("all")}
                      className="hover:text-cyan-900 dark:hover:text-cyan-100"
                    >
                      ×
                    </button>
                  </div>
                )}
                {canCreate && (
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => setShowImportDialog(true)}
                    data-testid="button-import-spreadsheet"
                    className="bg-background"
                  >
                    <Upload className="h-4 w-4 mr-2" />
                    Importar Planilha
                  </Button>
                )}
                {canExport && (
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={handleExportToExcel}
                    disabled={isExporting}
                    data-testid="button-export"
                    className="bg-background"
                  >
                    <Download className="h-4 w-4 mr-2" />
                    {isExporting ? "Exportando..." : "Exportar Excel"}
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Collapsible Filters - Modern Design */}
          {showFilters && (
            <Card className="relative border-t-4 border-t-violet-500 rounded-none rounded-b-lg shadow-none border-0 border-t">
              <CardContent className="pt-6 relative">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {/* Filtro por Status */}
                  <div className="group p-4 rounded-xl bg-gradient-to-br from-blue-50/50 to-indigo-50/50 dark:from-blue-950/20 dark:to-indigo-950/20 border border-blue-100/50 dark:border-blue-900/30 hover:border-blue-200 dark:hover:border-blue-800 transition-all">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-sm">
                        <Filter className="h-4 w-4 text-white" />
                      </div>
                      <span className="text-sm font-semibold text-foreground">Status</span>
                      {statusFilter.length > 0 && (
                        <Badge variant="secondary" className="ml-auto bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300">
                          {statusFilter.length}
                        </Badge>
                      )}
                    </div>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className="w-full h-10 justify-between rounded-lg border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-700 bg-white dark:bg-slate-900 shadow-sm"
                        >
                          <span className="truncate text-sm">
                            {statusFilter.length === 0 
                              ? "Todos os status" 
                              : statusFilter.length === 1 
                                ? jobStatuses.find(s => s.key === statusFilter[0])?.label || statusFilter[0]
                                : `${statusFilter.length} selecionados`}
                          </span>
                          <ChevronDown className="h-4 w-4 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[280px] p-0 rounded-xl shadow-xl border-slate-200 dark:border-slate-700" align="start">
                        <div className="flex items-center justify-between border-b px-4 py-3 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/50 dark:to-indigo-950/50 rounded-t-xl">
                          <span className="text-sm font-semibold">Status</span>
                          {statusFilter.length > 0 && (
                            <Button variant="ghost" size="sm" className="h-7 px-3 text-xs text-blue-600 hover:text-blue-700 hover:bg-blue-100/50" onClick={() => { setStatusFilter([]); setCurrentPage(0); }}>
                              Limpar
                            </Button>
                          )}
                        </div>
                        <div className="px-3 py-2 border-b">
                          <Input
                            placeholder="Buscar status..."
                            value={statusSearch}
                            onChange={(e) => setStatusSearch(e.target.value)}
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="p-2 max-h-[250px] overflow-y-auto">
                          {jobStatuses
                            .filter(status => status.label.toLowerCase().includes(statusSearch.toLowerCase()))
                            .sort((a, b) => a.displayOrder - b.displayOrder)
                            .map((status) => (
                              <label key={status.key} className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/50 cursor-pointer transition-colors">
                                <Checkbox
                                  checked={statusFilter.includes(status.key)}
                                  onCheckedChange={(checked) => {
                                    if (checked) {
                                      setStatusFilter([...statusFilter, status.key]);
                                    } else {
                                      setStatusFilter(statusFilter.filter(s => s !== status.key));
                                    }
                                    setCurrentPage(0);
                                  }}
                                  className="border-blue-300 data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600"
                                />
                                <span className="text-sm font-medium">{status.label}</span>
                              </label>
                            ))}
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>

                  {/* Filtro por Empresa */}
                  <div className="group p-4 rounded-xl bg-gradient-to-br from-amber-50/50 to-orange-50/50 dark:from-amber-950/20 dark:to-orange-950/20 border border-amber-100/50 dark:border-amber-900/30 hover:border-amber-200 dark:hover:border-amber-800 transition-all">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-sm">
                        <Building2 className="h-4 w-4 text-white" />
                      </div>
                      <span className="text-sm font-semibold text-foreground">Empresa</span>
                      {companyFilter.length > 0 && (
                        <Badge variant="secondary" className="ml-auto bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300">
                          {companyFilter.length}
                        </Badge>
                      )}
                    </div>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className="w-full h-10 justify-between rounded-lg border-slate-200 dark:border-slate-700 hover:border-amber-300 dark:hover:border-amber-700 bg-white dark:bg-slate-900 shadow-sm"
                        >
                          <span className="truncate text-sm">
                            {companyFilter.length === 0 
                              ? "Todas as empresas" 
                              : companyFilter.length === 1 
                                ? companies?.find((c: any) => c.id === companyFilter[0])?.name || companyFilter[0]
                                : `${companyFilter.length} selecionadas`}
                          </span>
                          <ChevronDown className="h-4 w-4 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[280px] p-0 rounded-xl shadow-xl border-slate-200 dark:border-slate-700" align="start">
                        <div className="flex items-center justify-between border-b px-4 py-3 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/50 dark:to-orange-950/50 rounded-t-xl">
                          <span className="text-sm font-semibold">Empresas</span>
                          {companyFilter.length > 0 && (
                            <Button variant="ghost" size="sm" className="h-7 px-3 text-xs text-amber-600 hover:text-amber-700 hover:bg-amber-100/50" onClick={() => { setCompanyFilter([]); setCurrentPage(0); }}>
                              Limpar
                            </Button>
                          )}
                        </div>
                        <div className="px-3 py-2 border-b">
                          <Input
                            placeholder="Buscar empresa..."
                            value={companySearch}
                            onChange={(e) => setCompanySearch(e.target.value)}
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="p-2 max-h-[250px] overflow-y-auto">
                          {companies?.filter((company: any) => 
                            company.name.toLowerCase().includes(companySearch.toLowerCase())
                          ).map((company: any) => (
                            <label key={company.id} className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/50 cursor-pointer transition-colors">
                              <Checkbox
                                checked={companyFilter.includes(company.id)}
                                onCheckedChange={(checked) => {
                                  if (checked) {
                                    setCompanyFilter([...companyFilter, company.id]);
                                  } else {
                                    setCompanyFilter(companyFilter.filter(c => c !== company.id));
                                  }
                                  setCurrentPage(0);
                                }}
                                className="border-amber-300 data-[state=checked]:bg-amber-600 data-[state=checked]:border-amber-600"
                              />
                              <span className="text-sm font-medium">{company.name}</span>
                            </label>
                          ))}
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>

                  {/* Filtro por Cliente */}
                  <div className="group p-4 rounded-xl bg-gradient-to-br from-emerald-50/50 to-teal-50/50 dark:from-emerald-950/20 dark:to-teal-950/20 border border-emerald-100/50 dark:border-emerald-900/30 hover:border-emerald-200 dark:hover:border-emerald-800 transition-all">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-sm">
                        <Tag className="h-4 w-4 text-white" />
                      </div>
                      <span className="text-sm font-semibold text-foreground">Cliente</span>
                      {clientFilter.length > 0 && (
                        <Badge variant="secondary" className="ml-auto bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300">
                          {clientFilter.length}
                        </Badge>
                      )}
                    </div>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className="w-full h-10 justify-between rounded-lg border-slate-200 dark:border-slate-700 hover:border-emerald-300 dark:hover:border-emerald-700 bg-white dark:bg-slate-900 shadow-sm"
                        >
                          <span className="truncate text-sm">
                            {clientFilter.length === 0 
                              ? "Todos os clientes" 
                              : clientFilter.length === 1 
                                ? clients?.find((c: any) => c.id === clientFilter[0])?.name || clientFilter[0]
                                : `${clientFilter.length} selecionados`}
                          </span>
                          <ChevronDown className="h-4 w-4 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[280px] p-0 rounded-xl shadow-xl border-slate-200 dark:border-slate-700" align="start">
                        <div className="flex items-center justify-between border-b px-4 py-3 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/50 dark:to-teal-950/50 rounded-t-xl">
                          <span className="text-sm font-semibold">Clientes</span>
                          {clientFilter.length > 0 && (
                            <Button variant="ghost" size="sm" className="h-7 px-3 text-xs text-emerald-600 hover:text-emerald-700 hover:bg-emerald-100/50" onClick={() => { setClientFilter([]); setCurrentPage(0); }}>
                              Limpar
                            </Button>
                          )}
                        </div>
                        <div className="px-3 py-2 border-b">
                          <Input
                            placeholder="Buscar cliente..."
                            value={clientSearch}
                            onChange={(e) => setClientSearch(e.target.value)}
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="p-2 max-h-[250px] overflow-y-auto">
                          {clients?.filter((client: any) => 
                            client.name.toLowerCase().includes(clientSearch.toLowerCase())
                          ).map((client: any) => (
                            <label key={client.id} className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/50 cursor-pointer transition-colors">
                              <Checkbox
                                checked={clientFilter.includes(client.id)}
                                onCheckedChange={(checked) => {
                                  if (checked) {
                                    setClientFilter([...clientFilter, client.id]);
                                  } else {
                                    setClientFilter(clientFilter.filter(c => c !== client.id));
                                  }
                                  setCurrentPage(0);
                                }}
                                className="border-emerald-300 data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600"
                              />
                              <span className="text-sm font-medium">{client.name}</span>
                            </label>
                          ))}
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>

                  {/* Filtro por Divisão */}
                  <div className="group p-4 rounded-xl bg-gradient-to-br from-cyan-50/50 to-sky-50/50 dark:from-cyan-950/20 dark:to-sky-950/20 border border-cyan-100/50 dark:border-cyan-900/30 hover:border-cyan-200 dark:hover:border-cyan-800 transition-all">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500 to-sky-600 flex items-center justify-center shadow-sm">
                        <Layers className="h-4 w-4 text-white" />
                      </div>
                      <span className="text-sm font-semibold text-foreground">Divisão</span>
                      {divisionFilter.length > 0 && (
                        <Badge variant="secondary" className="ml-auto bg-cyan-100 text-cyan-700 dark:bg-cyan-900 dark:text-cyan-300">
                          {divisionFilter.length}
                        </Badge>
                      )}
                    </div>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className="w-full h-10 justify-between rounded-lg border-slate-200 dark:border-slate-700 hover:border-cyan-300 dark:hover:border-cyan-700 bg-white dark:bg-slate-900 shadow-sm"
                        >
                          <span className="truncate text-sm">
                            {divisionFilter.length === 0 
                              ? "Todas as divisões" 
                              : divisionFilter.length === 1 
                                ? divisions?.find((d: any) => d.id === divisionFilter[0])?.name || divisionFilter[0]
                                : `${divisionFilter.length} selecionadas`}
                          </span>
                          <ChevronDown className="h-4 w-4 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[280px] p-0 rounded-xl shadow-xl border-slate-200 dark:border-slate-700" align="start">
                        <div className="flex items-center justify-between border-b px-4 py-3 bg-gradient-to-r from-cyan-50 to-sky-50 dark:from-cyan-950/50 dark:to-sky-950/50 rounded-t-xl">
                          <span className="text-sm font-semibold">Divisões</span>
                          {divisionFilter.length > 0 && (
                            <Button variant="ghost" size="sm" className="h-7 px-3 text-xs text-cyan-600 hover:text-cyan-700 hover:bg-cyan-100/50" onClick={() => { setDivisionFilter([]); setCurrentPage(0); }}>
                              Limpar
                            </Button>
                          )}
                        </div>
                        <div className="px-3 py-2 border-b">
                          <Input
                            placeholder="Buscar divisão..."
                            value={divisionSearch}
                            onChange={(e) => setDivisionSearch(e.target.value)}
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="p-2 max-h-[250px] overflow-y-auto">
                          {divisions?.filter((division: any) => 
                            division.name.toLowerCase().includes(divisionSearch.toLowerCase())
                          ).map((division: any) => (
                            <label key={division.id} className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-cyan-50 dark:hover:bg-cyan-950/50 cursor-pointer transition-colors">
                              <Checkbox
                                checked={divisionFilter.includes(division.id)}
                                onCheckedChange={(checked) => {
                                  if (checked) {
                                    setDivisionFilter([...divisionFilter, division.id]);
                                  } else {
                                    setDivisionFilter(divisionFilter.filter(d => d !== division.id));
                                  }
                                  setCurrentPage(0);
                                }}
                                className="border-cyan-300 data-[state=checked]:bg-cyan-600 data-[state=checked]:border-cyan-600"
                              />
                              <span className="text-sm font-medium">{division.name}</span>
                            </label>
                          ))}
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>

                  {/* Filtro por Recrutador */}
                  <div className="group p-4 rounded-xl bg-gradient-to-br from-violet-50/50 to-purple-50/50 dark:from-violet-950/20 dark:to-purple-950/20 border border-violet-100/50 dark:border-violet-900/30 hover:border-violet-200 dark:hover:border-violet-800 transition-all">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-sm">
                          <Users className="h-4 w-4 text-white" />
                        </div>
                        <span className="text-sm font-semibold text-foreground">Recrutador</span>
                        {recruiterFilter.length > 0 && (
                          <Badge variant="secondary" className="ml-auto bg-violet-100 text-violet-700 dark:bg-violet-900 dark:text-violet-300">
                            {recruiterFilter.length}
                          </Badge>
                        )}
                      </div>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className="w-full h-10 justify-between rounded-lg border-slate-200 dark:border-slate-700 hover:border-violet-300 dark:hover:border-violet-700 bg-white dark:bg-slate-900 shadow-sm"
                          >
                            <span className="truncate text-sm">
                              {recruiterFilter.length === 0 
                                ? "Todos os recrutadores" 
                                : recruiterFilter.length === 1 
                                  ? (() => {
                                      if (recruiterFilter[0] === "unassigned") return "Não atribuído";
                                      const r = recruiters?.find((u: any) => u.id === recruiterFilter[0]);
                                      return r?.firstName ? (r?.lastName ? `${r.firstName} ${r.lastName}` : r.firstName) : r?.email || recruiterFilter[0];
                                    })()
                                  : `${recruiterFilter.length} selecionados`}
                            </span>
                            <ChevronDown className="h-4 w-4 opacity-50" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-[280px] p-0 rounded-xl shadow-xl border-slate-200 dark:border-slate-700" align="start">
                          <div className="flex items-center justify-between border-b px-4 py-3 bg-gradient-to-r from-violet-50 to-purple-50 dark:from-violet-950/50 dark:to-purple-950/50 rounded-t-xl">
                            <span className="text-sm font-semibold">Recrutadores</span>
                            {recruiterFilter.length > 0 && (
                              <Button variant="ghost" size="sm" className="h-7 px-3 text-xs text-violet-600 hover:text-violet-700 hover:bg-violet-100/50" onClick={() => { setRecruiterFilter([]); setCurrentPage(0); }}>
                                Limpar
                              </Button>
                            )}
                          </div>
                          <div className="px-3 py-2 border-b">
                            <Input
                              placeholder="Buscar recrutador..."
                              value={recruiterSearch}
                              onChange={(e) => setRecruiterSearch(e.target.value)}
                              className="h-8 text-sm"
                            />
                          </div>
                          <div className="p-2 max-h-[250px] overflow-y-auto">
                            {!recruiterSearch && (
                              <label className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-violet-50 dark:hover:bg-violet-950/50 cursor-pointer transition-colors border-b border-violet-100 dark:border-violet-900 mb-1">
                                <Checkbox
                                  checked={recruiterFilter.includes("unassigned")}
                                  onCheckedChange={(checked) => {
                                    if (checked) {
                                      setRecruiterFilter([...recruiterFilter, "unassigned"]);
                                    } else {
                                      setRecruiterFilter(recruiterFilter.filter(r => r !== "unassigned"));
                                    }
                                    setCurrentPage(0);
                                  }}
                                  className="border-violet-300 data-[state=checked]:bg-violet-600 data-[state=checked]:border-violet-600"
                                />
                                <span className="text-sm font-medium italic text-slate-500 dark:text-slate-400">
                                  Não atribuído
                                </span>
                              </label>
                            )}
                            {recruiters?.filter((u: any) => {
                              const fullName = u.firstName ? (u.lastName ? `${u.firstName} ${u.lastName}` : u.firstName) : u.email;
                              return fullName.toLowerCase().includes(recruiterSearch.toLowerCase());
                            }).map((u: any) => (
                              <label key={u.id} className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-violet-50 dark:hover:bg-violet-950/50 cursor-pointer transition-colors">
                                <Checkbox
                                  checked={recruiterFilter.includes(u.id)}
                                  onCheckedChange={(checked) => {
                                    if (checked) {
                                      setRecruiterFilter([...recruiterFilter, u.id]);
                                    } else {
                                      setRecruiterFilter(recruiterFilter.filter(r => r !== u.id));
                                    }
                                    setCurrentPage(0);
                                  }}
                                  className="border-violet-300 data-[state=checked]:bg-violet-600 data-[state=checked]:border-violet-600"
                                />
                                <span className="text-sm font-medium">
                                  {u.firstName 
                                    ? (u.lastName ? `${u.firstName} ${u.lastName}` : u.firstName)
                                    : u.email}
                                </span>
                              </label>
                            ))}
                          </div>
                        </PopoverContent>
                      </Popover>
                  </div>

                  {/* Filtro por SLA */}
                  <div className="group p-4 rounded-xl bg-gradient-to-br from-rose-50/50 to-pink-50/50 dark:from-rose-950/20 dark:to-pink-950/20 border border-rose-100/50 dark:border-rose-900/30 hover:border-rose-200 dark:hover:border-rose-800 transition-all">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-rose-500 to-pink-600 flex items-center justify-center shadow-sm">
                        <Clock className="h-4 w-4 text-white" />
                      </div>
                      <span className="text-sm font-semibold text-foreground">SLA</span>
                    </div>
                    <Select value={slaFilter} onValueChange={(v) => setSlaFilter(v as "all" | "within" | "outside")}>
                      <SelectTrigger data-testid="select-sla-filter" className="w-full h-10 rounded-lg border-slate-200 dark:border-slate-700 hover:border-rose-300 dark:hover:border-rose-700 bg-white dark:bg-slate-900 shadow-sm">
                        <SelectValue placeholder="Todos" />
                      </SelectTrigger>
                      <SelectContent className="max-h-80 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-[9999]">
                        <SelectItem value="all" className="py-3 pl-10 pr-4 text-sm font-medium hover:bg-rose-50 dark:hover:bg-rose-950 cursor-pointer rounded-lg mx-1 my-0.5">Todos</SelectItem>
                        <SelectItem value="within" className="py-3 pl-10 pr-4 text-sm hover:bg-rose-50 dark:hover:bg-rose-950 cursor-pointer rounded-lg mx-1 my-0.5">Dentro do Prazo</SelectItem>
                        <SelectItem value="outside" className="py-3 pl-10 pr-4 text-sm hover:bg-rose-50 dark:hover:bg-rose-950 cursor-pointer rounded-lg mx-1 my-0.5">Fora do Prazo</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Filtro por Data de Admissão */}
                  <div className="group p-4 rounded-xl bg-gradient-to-br from-fuchsia-50/50 to-pink-50/50 dark:from-fuchsia-950/20 dark:to-pink-950/20 border border-fuchsia-100/50 dark:border-fuchsia-900/30 hover:border-fuchsia-200 dark:hover:border-fuchsia-800 transition-all">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-fuchsia-500 to-pink-600 flex items-center justify-center shadow-sm">
                        <CalendarDays className="h-4 w-4 text-white" />
                      </div>
                      <span className="text-sm font-semibold text-foreground">Dt. Admissão</span>
                      {admissionDateFilter.length > 0 && (
                        <Badge variant="secondary" className="ml-auto bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-900 dark:text-fuchsia-300">
                          {admissionDateFilter.length}
                        </Badge>
                      )}
                    </div>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className="w-full h-10 justify-between rounded-lg border-slate-200 dark:border-slate-700 hover:border-fuchsia-300 dark:hover:border-fuchsia-700 bg-white dark:bg-slate-900 shadow-sm"
                        >
                          <span className="truncate text-sm">
                            {admissionDateFilter.length === 0 
                              ? "Todas as datas" 
                              : admissionDateFilter.length === 1 
                                ? (admissionDateFilter[0] === "empty" ? "Sem data" : new Date(admissionDateFilter[0] + "T12:00:00").toLocaleDateString('pt-BR'))
                                : `${admissionDateFilter.length} selecionadas`}
                          </span>
                          <ChevronDown className="h-4 w-4 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[300px] p-0 rounded-xl shadow-xl border-slate-200 dark:border-slate-700" align="start">
                        <div className="flex items-center justify-between border-b px-4 py-3 bg-gradient-to-r from-fuchsia-50 to-pink-50 dark:from-fuchsia-950/50 dark:to-pink-950/50 rounded-t-xl">
                          <span className="text-sm font-semibold">Dt. Admissão</span>
                          {admissionDateFilter.length > 0 && (
                            <Button variant="ghost" size="sm" className="h-7 px-3 text-xs text-fuchsia-600 hover:text-fuchsia-700 hover:bg-fuchsia-100/50" onClick={() => { setAdmissionDateFilter([]); setCurrentPage(0); }}>
                              Limpar
                            </Button>
                          )}
                        </div>
                        <div className="px-3 py-2 border-b">
                          <Input
                            placeholder="Buscar data (ex: 03/2026, 15/03)..."
                            value={admissionDateSearch}
                            onChange={(e) => setAdmissionDateSearch(e.target.value)}
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="p-2 max-h-[350px] overflow-y-auto">
                          {!admissionDateSearch && (
                            <label className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-fuchsia-50 dark:hover:bg-fuchsia-950/50 cursor-pointer transition-colors border-b border-fuchsia-100 dark:border-fuchsia-900 mb-1">
                              <Checkbox
                                checked={admissionDateFilter.includes("empty")}
                                onCheckedChange={(checked) => {
                                  if (checked) {
                                    setAdmissionDateFilter(prev => [...prev, "empty"]);
                                  } else {
                                    setAdmissionDateFilter(prev => prev.filter(d => d !== "empty"));
                                  }
                                  setCurrentPage(0);
                                }}
                                className="border-fuchsia-300 data-[state=checked]:bg-fuchsia-600 data-[state=checked]:border-fuchsia-600"
                              />
                              <span className="text-sm font-medium italic text-slate-500 dark:text-slate-400">
                                Sem data de admissão ({admissionDatesData?.withoutDateCount || 0})
                              </span>
                            </label>
                          )}
                          {(() => {
                            const allDates = admissionDatesData?.dates || [];
                            const monthNames = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
                            const filteredDates = admissionDateSearch
                              ? allDates.filter(dateStr => {
                                  const formatted = new Date(dateStr + "T12:00:00").toLocaleDateString('pt-BR');
                                  const d = new Date(dateStr + "T12:00:00");
                                  const monthYear = `${monthNames[d.getMonth()]} ${d.getFullYear()}`.toLowerCase();
                                  const searchLower = admissionDateSearch.toLowerCase();
                                  return formatted.includes(searchLower) || monthYear.includes(searchLower) || dateStr.includes(searchLower);
                                })
                              : allDates;
                            const grouped: Record<string, string[]> = {};
                            for (const dateStr of filteredDates) {
                              const d = new Date(dateStr + "T12:00:00");
                              const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
                              if (!grouped[key]) grouped[key] = [];
                              grouped[key].push(dateStr);
                            }
                            const sortedMonths = Object.keys(grouped).sort((a, b) => b.localeCompare(a));
                            if (filteredDates.length === 0 && admissionDateSearch) {
                              return <div className="px-3 py-4 text-center text-sm text-slate-400">Nenhuma data encontrada</div>;
                            }
                            return sortedMonths.map((monthKey) => {
                              const [year, month] = monthKey.split('-');
                              const monthLabel = `${monthNames[parseInt(month) - 1]} ${year}`;
                              const monthDates = grouped[monthKey];
                              const allMonthSelected = monthDates.every(d => admissionDateFilter.includes(d));
                              const someMonthSelected = monthDates.some(d => admissionDateFilter.includes(d));
                              const isExpanded = expandedMonths.has(monthKey) || !!admissionDateSearch;
                              return (
                                <div key={monthKey} className="mb-0.5">
                                  <div className="flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-fuchsia-50/80 dark:hover:bg-fuchsia-950/30 transition-colors">
                                    <button
                                      type="button"
                                      className="p-0.5 rounded hover:bg-fuchsia-100 dark:hover:bg-fuchsia-900/50 transition-colors"
                                      onClick={() => {
                                        const next = new Set(expandedMonths);
                                        if (next.has(monthKey)) { next.delete(monthKey); } else { next.add(monthKey); }
                                        setExpandedMonths(next);
                                      }}
                                    >
                                      {isExpanded 
                                        ? <ChevronDown className="h-3.5 w-3.5 text-fuchsia-500" />
                                        : <ChevronRight className="h-3.5 w-3.5 text-fuchsia-400" />
                                      }
                                    </button>
                                    <label className="flex items-center gap-2 cursor-pointer flex-1">
                                      <Checkbox
                                        checked={allMonthSelected}
                                        className={`border-fuchsia-300 data-[state=checked]:bg-fuchsia-600 data-[state=checked]:border-fuchsia-600 ${someMonthSelected && !allMonthSelected ? 'opacity-60' : ''}`}
                                        onCheckedChange={(checked) => {
                                          if (checked) {
                                            setAdmissionDateFilter(prev => [...new Set([...prev, ...monthDates])]);
                                          } else {
                                            setAdmissionDateFilter(prev => prev.filter(d => !monthDates.includes(d)));
                                          }
                                          setCurrentPage(0);
                                        }}
                                      />
                                      <span className="text-xs font-bold uppercase tracking-wider text-fuchsia-600 dark:text-fuchsia-400">{monthLabel} ({monthDates.reduce((sum, d) => sum + (admissionDatesData?.dateCounts?.[d] || 0), 0)})</span>
                                    </label>
                                  </div>
                                  {isExpanded && (
                                    <div className="ml-6 border-l-2 border-fuchsia-100 dark:border-fuchsia-900/50 pl-1">
                                      {monthDates.map((dateStr) => (
                                        <label key={dateStr} className="flex items-center gap-3 px-3 py-1.5 rounded-lg hover:bg-fuchsia-50 dark:hover:bg-fuchsia-950/50 cursor-pointer transition-colors">
                                          <Checkbox
                                            checked={admissionDateFilter.includes(dateStr)}
                                            onCheckedChange={(checked) => {
                                              if (checked) {
                                                setAdmissionDateFilter(prev => [...prev, dateStr]);
                                              } else {
                                                setAdmissionDateFilter(prev => prev.filter(d => d !== dateStr));
                                              }
                                              setCurrentPage(0);
                                            }}
                                            className="border-fuchsia-300 data-[state=checked]:bg-fuchsia-600 data-[state=checked]:border-fuchsia-600"
                                          />
                                          <span className="text-sm">{new Date(dateStr + "T12:00:00").toLocaleDateString('pt-BR')} ({admissionDatesData?.dateCounts?.[dateStr] || 0})</span>
                                        </label>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            });
                          })()}
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>

                  {/* Filtro por Status de Integração */}
                  <div className="group p-4 rounded-xl bg-gradient-to-br from-slate-50/50 to-zinc-50/50 dark:from-slate-950/20 dark:to-zinc-950/20 border border-slate-100/50 dark:border-slate-900/30 hover:border-slate-200 dark:hover:border-slate-800 transition-all">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-slate-500 to-zinc-600 flex items-center justify-center shadow-sm">
                        <Plug className="h-4 w-4 text-white" />
                      </div>
                      <span className="text-sm font-semibold text-foreground">Integração</span>
                      {integrationFilter.length > 0 && (
                        <Badge variant="secondary" className="ml-auto bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {integrationFilter.length}
                        </Badge>
                      )}
                    </div>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className="w-full h-10 justify-between rounded-lg border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900 shadow-sm"
                        >
                          <span className="truncate text-sm">
                            {integrationFilter.length === 0 
                              ? "Todos" 
                              : integrationFilter.length === 1 
                                ? (integrationFilter[0] === "pending" ? "Pendente" : integrationFields.find((f: any) => f.id === integrationFilter[0])?.name || integrationFilter[0])
                                : `${integrationFilter.length} selecionados`}
                          </span>
                          <ChevronDown className="h-4 w-4 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[280px] p-0 rounded-xl shadow-xl border-slate-200 dark:border-slate-700" align="start">
                        <div className="flex items-center justify-between border-b px-4 py-3 bg-gradient-to-r from-slate-50 to-zinc-50 dark:from-slate-950/50 dark:to-zinc-950/50 rounded-t-xl">
                          <span className="text-sm font-semibold">Integração</span>
                          {integrationFilter.length > 0 && (
                            <Button variant="ghost" size="sm" className="h-7 px-3 text-xs text-slate-600 hover:text-slate-700 hover:bg-slate-100/50" onClick={() => { setIntegrationFilter([]); setCurrentPage(0); }}>
                              Limpar
                            </Button>
                          )}
                        </div>
                        {integrationFields.length > 3 && (
                          <div className="px-3 py-2 border-b">
                            <Input
                              placeholder="Buscar..."
                              value={integrationSearch}
                              onChange={(e) => setIntegrationSearch(e.target.value)}
                              className="h-8 text-sm"
                            />
                          </div>
                        )}
                        <div className="p-2 max-h-[300px] overflow-y-auto">
                          <label className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-950/50 cursor-pointer transition-colors border-b border-slate-100 dark:border-slate-800 mb-1">
                            <Checkbox
                              checked={integrationFilter.includes("pending")}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  setIntegrationFilter(prev => [...prev, "pending"]);
                                } else {
                                  setIntegrationFilter(prev => prev.filter(i => i !== "pending"));
                                }
                                setCurrentPage(0);
                              }}
                              className="border-slate-300 data-[state=checked]:bg-slate-600 data-[state=checked]:border-slate-600"
                            />
                            <span className="text-sm font-medium italic text-slate-500 dark:text-slate-400">
                              Pendente
                            </span>
                          </label>
                          {integrationFields
                            .filter((f: any) => f.isActive)
                            .filter((f: any) => f.name.toLowerCase().includes(integrationSearch.toLowerCase()))
                            .sort((a: any, b: any) => a.displayOrder - b.displayOrder)
                            .map((field: any) => (
                              <label key={field.id} className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-950/50 cursor-pointer transition-colors">
                                <Checkbox
                                  checked={integrationFilter.includes(field.id)}
                                  onCheckedChange={(checked) => {
                                    if (checked) {
                                      setIntegrationFilter(prev => [...prev, field.id]);
                                    } else {
                                      setIntegrationFilter(prev => prev.filter(i => i !== field.id));
                                    }
                                    setCurrentPage(0);
                                  }}
                                  className="border-slate-300 data-[state=checked]:bg-slate-600 data-[state=checked]:border-slate-600"
                                />
                                <div className="flex items-center gap-2">
                                  {field.color && (
                                    <div className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: field.color }} />
                                  )}
                                  <span className="text-sm font-medium">{field.name}</span>
                                </div>
                              </label>
                            ))}
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Jobs Table - Modern Design */}
        <div className="bg-card rounded-xl border border-border shadow-lg overflow-hidden">
          {isLoading ? (
            <div className="p-6">
              <div className="space-y-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full rounded-lg" />
                ))}
              </div>
            </div>
          ) : (
            <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-gradient-to-r from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
                  <TableRow className="border-b-2 border-slate-200 dark:border-slate-700">
                    <TableHead 
                      className="cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 select-none py-4 font-bold text-slate-700 dark:text-slate-200"
                      onClick={() => handleSort('jobCode')}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs uppercase tracking-wider">ID</span>
                        {sortColumn === 'jobCode' ? (
                          sortDirection === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-40" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead 
                      className="cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 select-none py-4 font-bold text-slate-700 dark:text-slate-200"
                      onClick={() => handleSort('profession')}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs uppercase tracking-wider">Profissão</span>
                        {sortColumn === 'profession' ? (
                          sortDirection === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-40" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead 
                      className="cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 select-none py-4 font-bold text-slate-700 dark:text-slate-200"
                      onClick={() => handleSort('company')}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs uppercase tracking-wider">Empresa</span>
                        {sortColumn === 'company' ? (
                          sortDirection === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-40" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead 
                      className="cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 select-none py-4 font-bold text-slate-700 dark:text-slate-200"
                      onClick={() => handleSort('client')}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs uppercase tracking-wider">Cliente</span>
                        {sortColumn === 'client' ? (
                          sortDirection === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-40" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead 
                      className="cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 select-none py-4 font-bold text-slate-700 dark:text-slate-200"
                      onClick={() => handleSort('status')}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs uppercase tracking-wider">Status</span>
                        {sortColumn === 'status' ? (
                          sortDirection === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-40" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead 
                      className="cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 select-none py-4 font-bold text-slate-700 dark:text-slate-200"
                      onClick={() => handleSort('applicationsCount')}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs uppercase tracking-wider">Candidatos</span>
                        {sortColumn === 'applicationsCount' ? (
                          sortDirection === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-40" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead className="py-4 font-bold text-slate-700 dark:text-slate-200">
                      <span className="text-xs uppercase tracking-wider">Data Admissão</span>
                    </TableHead>
                    <TableHead 
                      className="cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 select-none py-4 font-bold text-slate-700 dark:text-slate-200"
                      onClick={() => handleSort('sla')}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs uppercase tracking-wider">SLA</span>
                        {sortColumn === 'sla' ? (
                          sortDirection === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-40" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead 
                      className="cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 select-none py-4 font-bold text-slate-700 dark:text-slate-200"
                      onClick={() => handleSort('recruiter')}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs uppercase tracking-wider">Recrutador</span>
                        {sortColumn === 'recruiter' ? (
                          sortDirection === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-40" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead 
                      className="cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 select-none py-4 font-bold text-slate-700 dark:text-slate-200"
                      onClick={() => handleSort('manager')}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs uppercase tracking-wider">Gestor</span>
                        {sortColumn === 'manager' ? (
                          sortDirection === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-40" />
                        )}
                      </div>
                    </TableHead>
                    <TableHead className="py-4 font-bold text-slate-700 dark:text-slate-200 text-center">
                      <span className="text-xs uppercase tracking-wider">Integração</span>
                    </TableHead>
                    <TableHead className="py-4 font-bold text-slate-700 dark:text-slate-200">
                      <span className="text-xs uppercase tracking-wider">Ações</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedJobs && sortedJobs.length > 0 ? (
                    sortedJobs.map((job: any, index: number) => (
                      <TableRow 
                        key={job.id} 
                        data-testid={`row-job-${job.id}`}
                        className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors ${index % 2 === 0 ? 'bg-white dark:bg-slate-950' : 'bg-slate-50/50 dark:bg-slate-900/50'}`}
                      >
                        <TableCell className="py-4">
                          <div 
                            className="font-bold text-blue-600 dark:text-blue-400 cursor-pointer hover:underline text-sm" 
                            data-testid={`text-job-code-${job.id}`}
                            onClick={() => handleViewDetails(job.id)}
                            title="Clique para ver detalhes da vaga"
                          >
                            {getJobDisplayId(job)}
                          </div>
                        </TableCell>
                        <TableCell className="py-4">
                          <div>
                            <div className="font-semibold text-slate-800 dark:text-slate-200 text-sm flex items-center gap-2">
                              <span>{job.profession?.name || job.title || "Profissão não definida"}</span>
                              {job.createdWithIrregularity && (
                                <span 
                                  className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700"
                                  title="Vaga criada com irregularidade (excedendo limite de vagas do cliente)"
                                  data-testid="badge-irregularity"
                                >
                                  Irregularidade
                                </span>
                              )}
                            </div>
                            {job.location && (
                              <div className="flex items-center text-xs text-muted-foreground mt-1">
                                <MapPin className="h-3 w-3 mr-1" />
                                {job.location}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="py-4">
                          <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                            {job.company?.name || "N/A"}
                          </div>
                        </TableCell>
                        <TableCell className="py-4">
                          <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                            {job.client?.name || "N/A"}
                          </div>
                        </TableCell>
                        <TableCell className="py-4">
                          <JobStatusSelect
                            jobId={job.id}
                            currentStatus={job.status}
                            userRole={currentUser?.role || undefined}
                          />
                        </TableCell>
                        <TableCell className="py-4">
                          <button
                            onClick={() => {
                              setSelectedJobForCandidates(job);
                              setShowCandidatesPopup(true);
                            }}
                            className="inline-flex items-center justify-center min-w-[40px] h-8 px-3 rounded-full font-bold text-sm transition-all cursor-pointer hover:scale-105"
                            style={{
                              backgroundColor: job.selectedCandidateName ? '#10b981' : (job.applicationsCount || 0) > 0 ? '#3b82f6' : '#94a3b8',
                              color: 'white'
                            }}
                            title={job.selectedCandidateName ? `Candidato Selecionado: ${job.selectedCandidateName}` : "Clique para ver candidatos"}
                          >
                            {job.selectedCandidateName ? (
                              <span className="truncate max-w-[150px]" title={job.selectedCandidateName}>
                                {job.selectedCandidateName.split(' ').slice(0, 2).join(' ')}
                              </span>
                            ) : (
                              job.applicationsCount || 0
                            )}
                          </button>
                        </TableCell>
                        <TableCell className="py-4">
                          {canEditAdmissionDate ? (
                            <input
                              type="date"
                              className="text-sm bg-transparent border border-transparent hover:border-muted-foreground/30 focus:border-primary rounded px-1.5 py-1 w-[130px] cursor-pointer outline-none transition-colors"
                              value={job.admissionDate ? new Date(job.admissionDate).toISOString().split('T')[0] : ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateAdmissionDateMutation.mutate({
                                  jobId: job.id,
                                  admissionDate: val || null,
                                });
                              }}
                            />
                          ) : (
                            job.admissionDate ? (
                              <span className="text-sm text-foreground">
                                {new Date(job.admissionDate).toLocaleDateString('pt-BR')}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">-</span>
                            )
                          )}
                        </TableCell>
                        <TableCell className="py-4">
                          {(() => {
                            const sla = calculateSLA(job.startDate, job.admissionDate, job.createdAt, job.status, job.slaLimit || 14, job.approvedAt);
                            if (!sla) {
                              return <span className="text-xs text-muted-foreground">-</span>;
                            }
                            const percentage = Math.min(100, (sla.daysTaken / sla.slaLimit) * 100);
                            const isUrgent = sla.daysRemaining <= 3 && sla.daysRemaining > 0;
                            const isOverdue = sla.daysRemaining < 0;
                            
                            return (
                              <TooltipProvider delayDuration={100}>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <div className="flex items-center gap-2 min-w-[100px] cursor-help">
                                      <div className={`
                                        flex items-center justify-center h-8 px-2 rounded-lg font-bold text-sm
                                        ${isOverdue 
                                          ? 'bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-400 animate-pulse' 
                                          : isUrgent 
                                            ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400'
                                            : 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-400'
                                        }
                                      `}>
                                        <Clock className="h-3.5 w-3.5 mr-1" />
                                        <span>{sla.daysTaken}d</span>
                                      </div>
                                      <div className="flex-1 flex flex-col gap-0.5">
                                        <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                          <div 
                                            className={`h-full rounded-full transition-all ${
                                              isOverdue 
                                                ? 'bg-red-500' 
                                                : isUrgent 
                                                  ? 'bg-amber-500' 
                                                  : 'bg-blue-500'
                                            }`}
                                            style={{ width: `${Math.min(100, percentage)}%` }}
                                          />
                                        </div>
                                      </div>
                                    </div>
                                  </TooltipTrigger>
                                  <TooltipContent side="top" className="max-w-[200px]">
                                    <div className="text-xs space-y-1">
                                      <p><strong>Dias corridos:</strong> {sla.daysTaken} de {sla.slaLimit}</p>
                                      {isOverdue ? (
                                        <p className="text-red-500">Atrasada em {Math.abs(sla.daysRemaining)} dias</p>
                                      ) : (
                                        <p className={isUrgent ? 'text-amber-500' : 'text-blue-500'}>
                                          {sla.daysRemaining} dias restantes
                                        </p>
                                      )}
                                    </div>
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            );
                          })()}
                        </TableCell>
                        <TableCell className="py-4">
                          <div className="text-sm text-slate-600 dark:text-slate-400">
                            {job.recruiter ? (
                              <span className="font-medium">
                                {job.recruiter.firstName 
                                  ? (job.recruiter.lastName && job.recruiter.firstName !== job.recruiter.lastName 
                                      ? `${job.recruiter.firstName} ${job.recruiter.lastName}` 
                                      : job.recruiter.firstName)
                                  : job.recruiter.email}
                              </span>
                            ) : (
                              <span className="text-slate-400 dark:text-slate-500 italic">Não atribuído</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="py-4">
                          <div className="text-sm text-slate-600 dark:text-slate-400">
                            {job.manager ? (
                              <span className="font-medium">
                                {job.manager.firstName 
                                  ? (job.manager.lastName && job.manager.firstName !== job.manager.lastName 
                                      ? `${job.manager.firstName} ${job.manager.lastName}` 
                                      : job.manager.firstName)
                                  : job.manager.email}
                              </span>
                            ) : (
                              <span className="text-slate-400 dark:text-slate-500">-</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="py-4 text-center">
                          <IntegrationFieldsCell
                            jobId={job.id}
                            fields={integrationFields}
                            canToggle={canToggleIntegration}
                            integrationDone={job.integrationDone}
                            onToggleLegacy={handleToggleIntegration}
                          />
                        </TableCell>
                        <TableCell>
                          <TooltipProvider delayDuration={100}>
                            <div className="flex items-center gap-1">
                              {isAdmin && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button 
                                      variant="outline" 
                                      size="icon"
                                      className="h-8 w-8 border-amber-200 dark:border-amber-800 hover:bg-amber-50 dark:hover:bg-amber-950/50"
                                      onClick={() => handleEditJob(job.id)}
                                      data-testid={`button-edit-${job.id}`}
                                    >
                                      <Pencil className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent side="top">
                                    <p>Editar vaga</p>
                                  </TooltipContent>
                                </Tooltip>
                              )}
                              {job.hasDpCandidate && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button 
                                      variant="outline" 
                                      size="icon"
                                      className="h-8 w-8 border-red-200 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/50"
                                      onClick={() => window.open(`/api/jobs/${job.id}/pdf`, '_blank')}
                                      data-testid={`button-pdf-${job.id}`}
                                    >
                                      <FileText className="h-4 w-4 text-red-600 dark:text-red-400" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent side="top">
                                    <p>Baixar PDF do candidato</p>
                                  </TooltipContent>
                                </Tooltip>
                              )}
                              {job.status === 'aberto' ? (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button 
                                      variant="outline" 
                                      size="icon"
                                      className="h-8 w-8 border-blue-200 dark:border-blue-800 hover:bg-blue-50 dark:hover:bg-blue-950/50"
                                      onClick={() => {
                                        toast({
                                          title: "Enviando...",
                                          description: "Solicitando aprovação por e-mail.",
                                        });
                                        apiRequest("POST", `/api/jobs/${job.id}/notify-approver`)
                                          .then(() => {
                                            toast({
                                              title: "Sucesso",
                                              description: "Solicitação enviada ao responsável.",
                                            });
                                          })
                                          .catch(() => {
                                            toast({
                                              title: "Erro",
                                              description: "Falha ao enviar notificação.",
                                              variant: "destructive",
                                            });
                                          });
                                      }}
                                      data-testid={`button-notify-${job.id}`}
                                    >
                                      <FileText className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent side="top">
                                    <p>Notificar Aprovador</p>
                                  </TooltipContent>
                                </Tooltip>
                              ) : (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button 
                                      variant="outline" 
                                      size="icon"
                                      className="h-8 w-8 border-green-200 dark:border-green-800 hover:bg-green-50 dark:hover:bg-green-950/50"
                                      onClick={() => handleAssignToMe(job.id)}
                                      data-testid={`button-assign-${job.id}`}
                                    >
                                      <Users className="h-4 w-4 text-green-600 dark:text-green-400" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent side="top">
                                    <p>Assumir esta vaga</p>
                                  </TooltipContent>
                                </Tooltip>
                              )}
                              {canAccessKanban() && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button 
                                      variant="outline" 
                                      size="icon"
                                      className="h-8 w-8 border-purple-200 dark:border-purple-800 hover:bg-purple-50 dark:hover:bg-purple-950/50"
                                      onClick={() => handleGoToKanban(job.id)}
                                      data-testid={`button-kanban-${job.id}`}
                                    >
                                      <LayoutDashboard className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent side="top">
                                    <p>Ver Kanban desta vaga</p>
                                  </TooltipContent>
                                </Tooltip>
                              )}
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="outline"
                                    size="icon"
                                    className="h-8 w-8 border-blue-200 dark:border-blue-800 hover:bg-blue-50 dark:hover:bg-blue-950/50"
                                    onClick={() => handleViewDetails(job.id)}
                                    data-testid={`button-details-${job.id}`}
                                  >
                                    <Eye className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent side="top">
                                  <p>Ver detalhes da vaga</p>
                                </TooltipContent>
                              </Tooltip>
                            </div>
                          </TooltipProvider>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={10} className="text-center py-12">
                        <div className="flex flex-col items-center justify-center text-muted-foreground">
                          <Briefcase className="h-16 w-16 mb-4" />
                          <p className="text-lg font-medium mb-2">Nenhuma vaga encontrada</p>
                          <p className="text-sm">
                            {search
                              ? "Tente ajustar os filtros de busca"
                              : "Comece criando sua primeira vaga"}
                          </p>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Pagination Controls */}
            {jobs && jobs.total > 0 && (() => {
              const totalPages = Math.ceil(jobs.total / pageSize);
              const startItem = currentPage * pageSize + 1;
              const endItem = Math.min((currentPage + 1) * pageSize, jobs.total);
              
              const getPageNumbers = () => {
                const pages: (number | string)[] = [];
                if (totalPages <= 7) {
                  for (let i = 0; i < totalPages; i++) pages.push(i);
                } else {
                  pages.push(0);
                  if (currentPage > 3) pages.push('...');
                  const start = Math.max(1, currentPage - 2);
                  const end = Math.min(totalPages - 2, currentPage + 2);
                  for (let i = start; i <= end; i++) pages.push(i);
                  if (currentPage < totalPages - 4) pages.push('...');
                  pages.push(totalPages - 1);
                }
                return pages;
              };
              
              return (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-6 py-5 border-t bg-gradient-to-r from-slate-50 to-white dark:from-slate-900 dark:to-slate-800">
                  {/* Contador de Vagas */}
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 px-4 py-2 bg-blue-50 dark:bg-blue-950/30 rounded-xl border border-blue-200 dark:border-blue-800">
                      <List className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                      <span className="text-sm font-semibold text-blue-700 dark:text-blue-300">
                        {jobs.total.toLocaleString('pt-BR')} {jobs.total === 1 ? 'vaga' : 'vagas'}
                      </span>
                    </div>
                    <span className="text-sm text-muted-foreground">
                      Mostrando <span className="font-medium text-foreground">{startItem}</span> a <span className="font-medium text-foreground">{endItem}</span>
                    </span>
                  </div>
                  
                  {/* Controles de Paginação */}
                  <div className="flex items-center gap-2">
                    {/* Seletor de itens por página */}
                    <div className="flex items-center gap-2 mr-4">
                      <span className="text-sm text-muted-foreground hidden sm:inline">Por página:</span>
                      <Select 
                        value={pageSize.toString()} 
                        onValueChange={(val) => { 
                          setPageSize(Number(val)); 
                          setCurrentPage(0); 
                        }}
                      >
                        <SelectTrigger className="w-[70px] h-9 text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="10">10</SelectItem>
                          <SelectItem value="25">25</SelectItem>
                          <SelectItem value="50">50</SelectItem>
                          <SelectItem value="100">100</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Botão Primeira Página */}
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => setCurrentPage(0)}
                      disabled={currentPage === 0}
                      className="h-9 w-9 border-slate-300 dark:border-slate-600 disabled:opacity-40"
                      title="Primeira página"
                    >
                      <ChevronsLeft className="h-4 w-4" />
                    </Button>
                    
                    {/* Botão Anterior */}
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => setCurrentPage(p => Math.max(0, p - 1))}
                      disabled={currentPage === 0}
                      className="h-9 w-9 border-slate-300 dark:border-slate-600 disabled:opacity-40"
                      title="Página anterior"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    
                    {/* Números de Página */}
                    <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 rounded-lg p-1">
                      {getPageNumbers().map((page, idx) => (
                        typeof page === 'number' ? (
                          <Button
                            key={idx}
                            variant={currentPage === page ? "default" : "ghost"}
                            size="sm"
                            onClick={() => setCurrentPage(page)}
                            className={currentPage === page 
                              ? "bg-blue-600 text-white hover:bg-blue-700 min-w-[36px] h-8 shadow-sm" 
                              : "text-slate-600 dark:text-slate-300 hover:text-foreground hover:bg-slate-200 dark:hover:bg-slate-700 min-w-[36px] h-8"}
                          >
                            {page + 1}
                          </Button>
                        ) : (
                          <span key={idx} className="px-1 text-muted-foreground select-none">•••</span>
                        )
                      ))}
                    </div>
                    
                    {/* Botão Próximo */}
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => setCurrentPage(p => p + 1)}
                      disabled={currentPage >= totalPages - 1}
                      className="h-9 w-9 border-slate-300 dark:border-slate-600 disabled:opacity-40"
                      title="Próxima página"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                    
                    {/* Botão Última Página */}
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => setCurrentPage(totalPages - 1)}
                      disabled={currentPage >= totalPages - 1}
                      className="h-9 w-9 border-slate-300 dark:border-slate-600 disabled:opacity-40"
                      title="Última página"
                    >
                      <ChevronsRight className="h-4 w-4" />
                    </Button>

                    {/* Indicador de Página */}
                    <div className="hidden sm:flex items-center gap-1 ml-3 text-sm text-muted-foreground">
                      <span>Página</span>
                      <span className="font-semibold text-foreground">{currentPage + 1}</span>
                      <span>de</span>
                      <span className="font-semibold text-foreground">{totalPages}</span>
                    </div>
                  </div>
                </div>
              );
            })()}
          </>
          )}
        </div>
      </div>

      {/* Job Modal */}
      <JobModal
        isOpen={showJobModal}
        onClose={handleCloseModal}
        jobId={editingJobId}
        initialClientId={initialClientId}
      />

      {/* Job Details Modal */}
      <JobDetailsModal
        isOpen={showDetailsModal}
        onClose={handleCloseDetailsModal}
        jobId={detailsJobId}
        onEditJob={(job: any) => {
          handleCloseDetailsModal();
          handleEditJob(job.id);
        }}
      />

      {/* Candidates Popup */}
      <Dialog open={showCandidatesPopup} onOpenChange={setShowCandidatesPopup}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader className="pb-4 border-b">
            <DialogTitle className="flex items-center gap-3 text-xl">
              <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                <Users className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <span>Candidatos da Vaga</span>
                {selectedJobForCandidates && (
                  <p className="text-sm font-normal text-muted-foreground mt-1">
                    {getJobDisplayId(selectedJobForCandidates)} - {selectedJobForCandidates.profession?.name || selectedJobForCandidates.title}
                  </p>
                )}
              </div>
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto py-4">
            {loadingCandidates ? (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mb-4" />
                <p className="text-sm">Carregando candidatos...</p>
              </div>
            ) : jobCandidates && jobCandidates.length > 0 ? (
              <div className="space-y-3">
                {jobCandidates.map((app: any) => (
                  <div 
                    key={app.id} 
                    className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-700 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-lg shrink-0">
                          {app.candidate?.name?.charAt(0)?.toUpperCase() || "?"}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800 dark:text-slate-200 text-base">
                            {app.candidate?.name || "Nome não informado"}
                          </p>
                          <div className="mt-2 space-y-1.5">
                            {app.candidate?.document && (
                              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                                </svg>
                                <span className="font-medium">CPF:</span> {app.candidate.document}
                              </div>
                            )}
                            {app.candidate?.email && (
                              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                </svg>
                                <span className="truncate">{app.candidate.email}</span>
                              </div>
                            )}
                            {app.candidate?.phone && (
                              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                                </svg>
                                <span>{app.candidate.phone}</span>
                              </div>
                            )}
                            {app.candidate?.linkedinUrl && (
                              <div className="flex items-center gap-2 text-sm">
                                <svg className="w-4 h-4 shrink-0 text-blue-600" fill="currentColor" viewBox="0 0 24 24">
                                  <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                                </svg>
                                <a href={app.candidate.linkedinUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline truncate">
                                  LinkedIn
                                </a>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="shrink-0">
                        <span 
                          className="px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap"
                          style={{
                            backgroundColor: app.kanbanStage?.color ? `${app.kanbanStage.color}25` :
                                           app.status === 'hired' ? '#dcfce7' :
                                           app.status === 'rejected' ? '#fee2e2' :
                                           app.status === 'interview' ? '#dbeafe' :
                                           app.status === 'dp' ? '#fef3c7' :
                                           '#f3f4f6',
                            color: app.kanbanStage?.color || 
                                   (app.status === 'hired' ? '#166534' :
                                   app.status === 'rejected' ? '#991b1b' :
                                   app.status === 'interview' ? '#1e40af' :
                                   app.status === 'dp' ? '#92400e' :
                                   '#374151'),
                            border: app.kanbanStage?.color ? `1px solid ${app.kanbanStage.color}50` : undefined
                          }}
                        >
                          {app.kanbanStage?.name || 
                           (app.status === 'hired' ? 'Contratado' :
                           app.status === 'rejected' ? 'Reprovado' :
                           app.status === 'interview' ? 'Entrevista' :
                           app.status === 'dp' ? 'Dept. Pessoal' :
                           app.status === 'new' ? 'Novo' :
                           app.status === 'screening' ? 'Triagem' :
                           app.status === 'applied' ? 'Candidatou-se' :
                           app.status || 'Pendente')}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <Users className="h-16 w-16 mb-4 opacity-40" />
                <p className="text-lg font-medium">Nenhum candidato vinculado</p>
                <p className="text-sm">Esta vaga ainda não possui candidatos.</p>
              </div>
            )}
          </div>
          <DialogFooter className="pt-4 border-t">
            <Button 
              variant="outline" 
              onClick={() => setShowCandidatesPopup(false)}
              className="w-full sm:w-auto"
            >
              Fechar
            </Button>
            {selectedJobForCandidates && canAccessKanban() && (
              <Button 
                onClick={() => {
                  setShowCandidatesPopup(false);
                  handleGoToKanban(selectedJobForCandidates.id);
                }}
                className="w-full sm:w-auto bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
              >
                <LayoutDashboard className="h-4 w-4 mr-2" />
                Ver Kanban
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showImportDialog} onOpenChange={(open) => { if (!open) resetImportDialog(); }}>
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-green-600" />
              Importar Vagas via Planilha
            </DialogTitle>
            <DialogDescription>
              {importStep === 'upload' && "Envie uma planilha Excel ou CSV com os dados das vagas. A IA irá analisar e mapear os campos automaticamente."}
              {importStep === 'preview' && "Revise os dados identificados pela IA antes de importar."}
              {importStep === 'result' && "Resultado da importação."}
            </DialogDescription>
          </DialogHeader>

          {importStep === 'upload' && (
            <div className="space-y-6 py-4">
              <div
                className="border-2 border-dashed rounded-xl p-10 text-center cursor-pointer hover:border-green-400 hover:bg-green-50/50 dark:hover:bg-green-950/20 transition-all"
                onClick={() => document.getElementById('import-file-input')?.click()}
                onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const file = e.dataTransfer.files[0];
                  if (file) setImportFile(file);
                }}
                data-testid="import-drop-zone"
              >
                <input
                  id="import-file-input"
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => { if (e.target.files?.[0]) setImportFile(e.target.files[0]); }}
                  data-testid="import-file-input"
                />
                {importFile ? (
                  <div className="flex flex-col items-center gap-3">
                    <FileSpreadsheet className="h-12 w-12 text-green-500" />
                    <div>
                      <p className="font-semibold text-lg" data-testid="import-file-name">{importFile.name}</p>
                      <p className="text-sm text-muted-foreground">{(importFile.size / 1024).toFixed(1)} KB</p>
                    </div>
                    <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); setImportFile(null); }}>
                      Trocar arquivo
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-3">
                    <Upload className="h-12 w-12 text-muted-foreground/50" />
                    <div>
                      <p className="font-semibold">Arraste uma planilha aqui ou clique para selecionar</p>
                      <p className="text-sm text-muted-foreground mt-1">Formatos aceitos: Excel (.xlsx, .xls) ou CSV</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-blue-50 dark:bg-blue-950/30 rounded-lg p-4 text-sm">
                <p className="font-medium text-blue-700 dark:text-blue-300 mb-2">Como funciona:</p>
                <ul className="space-y-1 text-blue-600 dark:text-blue-400">
                  <li>1. Envie qualquer planilha com dados de vagas (sem formato específico)</li>
                  <li>2. A IA analisa os cabeçalhos e dados para identificar cada campo</li>
                  <li>3. Revise e selecione quais vagas importar</li>
                  <li>4. As vagas são criadas automaticamente no sistema</li>
                </ul>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={resetImportDialog}>Cancelar</Button>
                <Button
                  onClick={handleImportUpload}
                  disabled={!importFile || importLoading}
                  data-testid="button-import-analyze"
                  className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700"
                >
                  {importLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Analisando com IA...
                    </>
                  ) : (
                    <>
                      <FileSpreadsheet className="h-4 w-4 mr-2" />
                      Analisar Planilha
                    </>
                  )}
                </Button>
              </DialogFooter>
            </div>
          )}

          {importStep === 'preview' && (
            <div className="space-y-4 py-2">
              {importNotes && (
                <div className="bg-amber-50 dark:bg-amber-950/30 rounded-lg p-3 text-sm text-amber-700 dark:text-amber-300 flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                  <span>{importNotes}</span>
                </div>
              )}

              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  {importSelectedRows.size} de {importParsedJobs.length} vagas selecionadas
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setImportSelectedRows(new Set(importParsedJobs.map((_, i) => i)))}
                  >
                    Selecionar Todas
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setImportSelectedRows(new Set())}
                  >
                    Desmarcar Todas
                  </Button>
                </div>
              </div>

              <div className="border rounded-lg overflow-hidden max-h-[45vh] overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead className="w-10"></TableHead>
                      <TableHead>Título / Cargo</TableHead>
                      <TableHead>Empresa</TableHead>
                      <TableHead>Cliente</TableHead>
                      <TableHead>Cidade</TableHead>
                      <TableHead>Salário</TableHead>
                      <TableHead>PO</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {importParsedJobs.map((job, index) => (
                      <TableRow
                        key={index}
                        className={importSelectedRows.has(index) ? "" : "opacity-50"}
                        data-testid={`import-row-${index}`}
                      >
                        <TableCell>
                          <Checkbox
                            checked={importSelectedRows.has(index)}
                            onCheckedChange={(checked) => {
                              const next = new Set(importSelectedRows);
                              if (checked) next.add(index); else next.delete(index);
                              setImportSelectedRows(next);
                            }}
                            data-testid={`import-checkbox-${index}`}
                          />
                        </TableCell>
                        <TableCell className="font-medium">{job.title || job.profession || "-"}</TableCell>
                        <TableCell>{job.company || "-"}</TableCell>
                        <TableCell>{job.client || "-"}</TableCell>
                        <TableCell>{job.city ? `${job.city}${job.state ? ` - ${job.state}` : ""}` : "-"}</TableCell>
                        <TableCell>{job.salaryMin ? `R$ ${job.salaryMin}` : "-"}</TableCell>
                        <TableCell>{job.purchaseOrder || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <DialogFooter className="gap-2">
                <Button variant="outline" onClick={() => { setImportStep('upload'); setImportParsedJobs([]); }}>
                  Voltar
                </Button>
                <Button
                  onClick={handleImportConfirm}
                  disabled={importSelectedRows.size === 0 || importLoading}
                  data-testid="button-import-confirm"
                  className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700"
                >
                  {importLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Importando...
                    </>
                  ) : (
                    <>
                      <Check className="h-4 w-4 mr-2" />
                      Importar {importSelectedRows.size} Vaga{importSelectedRows.size !== 1 ? "s" : ""}
                    </>
                  )}
                </Button>
              </DialogFooter>
            </div>
          )}

          {importStep === 'result' && importResult && (
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-green-50 dark:bg-green-950/30 rounded-xl p-5 text-center">
                  <CheckCircle2 className="h-10 w-10 text-green-500 mx-auto mb-2" />
                  <p className="text-3xl font-bold text-green-700 dark:text-green-300">{importResult.created}</p>
                  <p className="text-sm text-green-600 dark:text-green-400">Vagas importadas</p>
                </div>
                {importResult.errors > 0 && (
                  <div className="bg-red-50 dark:bg-red-950/30 rounded-xl p-5 text-center">
                    <AlertCircle className="h-10 w-10 text-red-500 mx-auto mb-2" />
                    <p className="text-3xl font-bold text-red-700 dark:text-red-300">{importResult.errors}</p>
                    <p className="text-sm text-red-600 dark:text-red-400">Erros</p>
                  </div>
                )}
              </div>

              {importResult.details?.errors?.length > 0 && (
                <div className="border rounded-lg overflow-hidden max-h-[30vh] overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-red-50 dark:bg-red-950/30">
                        <TableHead>Linha</TableHead>
                        <TableHead>Vaga</TableHead>
                        <TableHead>Erro</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {importResult.details.errors.map((err: any, i: number) => (
                        <TableRow key={i}>
                          <TableCell>{err.row}</TableCell>
                          <TableCell>{err.title}</TableCell>
                          <TableCell className="text-red-600 dark:text-red-400">{err.error}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              <DialogFooter>
                <Button onClick={resetImportDialog} data-testid="button-import-close">
                  Fechar
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

    </>
  );
}
