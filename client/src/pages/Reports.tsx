import type { ReactNode } from "react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getJobDisplayId } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar } from "@/components/ui/calendar";
import { Progress } from "@/components/ui/progress";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { 
  Download, 
  Briefcase, 
  Users, 
  Building2, 
  UserX, 
  ChevronDown,
  CalendarIcon,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  X,
  FileText,
  SlidersHorizontal,
  TrendingUp,
  Clock,
  Target,
  AlertTriangle,
  Trophy,
  MapPin,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
  Timer,
  CheckCircle2,
  XCircle,
  Minus,
  GitBranch,
} from "lucide-react";

const ITEMS_PER_PAGE = 15;

function Pagination({ 
  currentPage, 
  totalPages, 
  totalItems, 
  onPageChange 
}: { 
  currentPage: number; 
  totalPages: number; 
  totalItems: number; 
  onPageChange: (page: number) => void;
}) {
  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push("...");
      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);
      for (let i = start; i <= end; i++) {
        if (!pages.includes(i)) pages.push(i);
      }
      if (currentPage < totalPages - 2) pages.push("...");
      if (!pages.includes(totalPages)) pages.push(totalPages);
    }
    return pages;
  };

  if (totalPages <= 1) return null;

  const startItem = (currentPage - 1) * ITEMS_PER_PAGE + 1;
  const endItem = Math.min(currentPage * ITEMS_PER_PAGE, totalItems);

  return (
    <div className="flex items-center justify-between py-4 border-t">
      <span className="text-xs text-muted-foreground">
        {startItem}-{endItem} de {totalItems}
      </span>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="sm" onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 1} className="h-8 w-8 p-0">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        {getPageNumbers().map((page, idx) => (
          page === "..." ? (
            <span key={`ellipsis-${idx}`} className="px-1 text-xs text-muted-foreground">...</span>
          ) : (
            <Button key={page} variant={currentPage === page ? "default" : "ghost"} size="sm" onClick={() => onPageChange(page as number)} className={`h-8 w-8 p-0 text-xs ${currentPage === page ? "bg-primary text-primary-foreground" : ""}`}>
              {page}
            </Button>
          )
        ))}
        <Button variant="ghost" size="sm" onClick={() => onPageChange(currentPage + 1)} disabled={currentPage === totalPages} className="h-8 w-8 p-0">
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function KpiCard({ title, value, subtitle, icon: Icon, color = "blue", trend }: { 
  title: string; value: string | number; subtitle?: string; icon: any; color?: string; trend?: { value: number; label: string } 
}) {
  const colorMap: Record<string, string> = {
    blue: "from-blue-500 to-blue-600",
    green: "from-emerald-500 to-emerald-600",
    amber: "from-amber-500 to-amber-600",
    red: "from-red-500 to-red-600",
    purple: "from-purple-500 to-purple-600",
    cyan: "from-cyan-500 to-cyan-600",
    indigo: "from-indigo-500 to-indigo-600",
    rose: "from-rose-500 to-rose-600",
  };
  return (
    <Card className="overflow-hidden">
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">{title}</p>
            <p className="text-2xl font-bold tracking-tight">{value}</p>
            {subtitle && <p className="text-[11px] text-muted-foreground">{subtitle}</p>}
            {trend && (
              <div className={`flex items-center gap-1 text-[11px] font-medium ${trend.value >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                {trend.value >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                {Math.abs(trend.value)}% {trend.label}
              </div>
            )}
          </div>
          <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${colorMap[color] || colorMap.blue} flex items-center justify-center flex-shrink-0`}>
            <Icon className="h-5 w-5 text-white" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function BarChart({ data, labelKey, valueKey, maxValue, color = "#3b82f6" }: { data: any[]; labelKey: string; valueKey: string; maxValue?: number; color?: string }) {
  const max = maxValue || Math.max(...data.map(d => d[valueKey]), 1);
  return (
    <div className="space-y-2">
      {data.map((item, i) => (
        <div key={i} className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground w-24 truncate text-right flex-shrink-0">{item[labelKey]}</span>
          <div className="flex-1 h-6 bg-muted/50 rounded-full overflow-hidden">
            <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.max((item[valueKey] / max) * 100, 2)}%`, background: color }} />
          </div>
          <span className="text-xs font-semibold w-10 text-right flex-shrink-0">{item[valueKey]}</span>
        </div>
      ))}
    </div>
  );
}

export default function Reports() {
  const [activeTab, setActiveTab] = useState("vagas");
  const [selectedCompanies, setSelectedCompanies] = useState<string[]>([]);
  const [selectedDivisions, setSelectedDivisions] = useState<string[]>([]);
  const [selectedRecruiters, setSelectedRecruiters] = useState<string[]>([]);
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
  const [selectedClients, setSelectedClients] = useState<string[]>([]);
  const [dateFrom, setDateFrom] = useState<Date | undefined>();
  const [dateTo, setDateTo] = useState<Date | undefined>();
  const [jobsPage, setJobsPage] = useState(1);
  const [candidatesPage, setCandidatesPage] = useState(1);
  const [withdrawalsPage, setWithdrawalsPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);

  const { data: companiesList } = useQuery<any[]>({ queryKey: ["/api/companies"] });
  const { data: divisionsList } = useQuery<any[]>({ queryKey: ["/api/divisions"] });
  const { data: recruitersList } = useQuery<any[]>({ queryKey: ["/api/recruiters"] });
  const { data: clientsList } = useQuery<any[]>({ queryKey: ["/api/clients"] });
  const { data: jobStatuses } = useQuery<any[]>({ queryKey: ["/api/job-statuses"] });

  const { data: advancedReport, isLoading: advancedLoading } = useQuery<any>({
    queryKey: ["/api/reports/advanced"],
  });

  const buildQueryParams = () => {
    const params = new URLSearchParams();
    selectedCompanies.forEach(c => params.append("companyId", c));
    selectedDivisions.forEach(d => params.append("division", d));
    selectedRecruiters.forEach(r => params.append("recruiterId", r));
    selectedStatuses.forEach(s => params.append("status", s));
    selectedClients.forEach(c => params.append("clientId", c));
    if (dateFrom) params.append("dateFrom", dateFrom.toISOString());
    if (dateTo) params.append("dateTo", dateTo.toISOString());
    return params.toString();
  };

  const { data: jobs, isLoading: jobsLoading } = useQuery<any[]>({
    queryKey: ["/api/reports/jobs", selectedCompanies, selectedDivisions, selectedRecruiters, selectedStatuses, selectedClients, dateFrom, dateTo],
    queryFn: async () => {
      const params = buildQueryParams();
      const res = await fetch(`/api/jobs?limit=1000&${params}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch jobs");
      const data = await res.json();
      return Array.isArray(data) ? data : data.jobs || [];
    },
  });

  const { data: applications, isLoading: applicationsLoading } = useQuery<any[]>({
    queryKey: ["/api/reports/applications", selectedCompanies, selectedClients, dateFrom, dateTo],
    queryFn: async () => {
      const res = await fetch(`/api/applications?limit=1000`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch applications");
      return await res.json();
    },
  });

  const formatDate = (date: string | null | undefined) => {
    if (!date) return "-";
    return new Date(date).toLocaleDateString("pt-BR");
  };

  const formatCurrency = (value: number | null | undefined) => {
    if (!value) return "-";
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
  };

  const exportToExcel = async (data: any[], filename: string, headers: string[], fields: string[]) => {
    if (!data || data.length === 0) {
      alert("Nenhum dado para exportar");
      return;
    }
    const excelData = data.map((row) => {
      const rowData: Record<string, any> = {};
      fields.forEach((field, index) => {
        let value = field.split(".").reduce((obj: any, key: string) => obj?.[key], row);
        if (value === null || value === undefined) value = "";
        rowData[headers[index]] = value;
      });
      return rowData;
    });

    const ExcelJSModule = await import('exceljs');
    const ExcelJS = (ExcelJSModule as any).default || ExcelJSModule;
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Relatorio");
    worksheet.columns = headers.map((h: string) => ({ header: h, key: h, width: Math.max(h.length + 2, 15) }));
    excelData.forEach((row: any) => worksheet.addRow(row));
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}_${format(new Date(), "yyyy-MM-dd")}.xlsx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const exportJobsReport = () => {
    if (!jobs) return;
    const headers = ["ID Vaga", "Profissao", "Empresa", "Cliente", "Divisao", "Status", "Recrutador", "Data Abertura", "Data Admissao", "Integracao"];
    const formattedJobs = jobs.map((job: any) => ({
      jobCode: getJobDisplayId(job),
      professionName: job.profession?.name || job.title,
      companyName: job.company?.name || "",
      clientName: job.client?.name || "",
      divisionName: job.division?.name || "",
      status: job.statusLabel || job.status,
      recruiterName: job.recruiter?.firstName && job.recruiter?.lastName ? `${job.recruiter.firstName} ${job.recruiter.lastName}` : job.recruiter?.email || "",
      openingDate: formatDate(job.openingDate || job.createdAt),
      admissionDate: formatDate(job.admissionDate),
      integrationDone: job.integrationDone ? "Sim" : "Nao",
    }));
    exportToExcel(formattedJobs, "relatorio_vagas", headers, ["jobCode", "professionName", "companyName", "clientName", "divisionName", "status", "recruiterName", "openingDate", "admissionDate", "integrationDone"]);
  };

  const exportCandidatesReport = () => {
    if (!applications) return;
    const headers = ["Nome", "Email", "Telefone", "Vaga", "Status", "Data Candidatura"];
    const formatted = applications.map((app: any) => ({
      candidateName: app.candidate?.name || "",
      candidateEmail: app.candidate?.email || "",
      candidatePhone: app.candidate?.phone || "",
      jobTitle: app.job?.profession?.name || "",
      status: app.status,
      appliedAt: formatDate(app.appliedAt),
    }));
    exportToExcel(formatted, "relatorio_candidatos", headers, ["candidateName", "candidateEmail", "candidatePhone", "jobTitle", "status", "appliedAt"]);
  };

  const exportWithdrawalsReport = () => {
    if (!jobs) return;
    const withdrawals = jobs.filter((j: any) => j.status === "cancelado" || j.status === "reprovada").map((job: any) => ({
      jobCode: getJobDisplayId(job),
      professionName: job.profession?.name || job.title,
      companyName: job.company?.name || "",
      clientName: job.client?.name || "",
      status: job.statusLabel || job.status,
      withdrawalReason: job.withdrawalReason || job.cancelReason || "",
      recruiterName: job.recruiter?.firstName && job.recruiter?.lastName ? `${job.recruiter.firstName} ${job.recruiter.lastName}` : job.recruiter?.email || "",
    }));
    exportToExcel(withdrawals, "relatorio_desistencias", ["ID Vaga", "Profissao", "Empresa", "Cliente", "Status", "Motivo", "Recrutador"], ["jobCode", "professionName", "companyName", "clientName", "status", "withdrawalReason", "recruiterName"]);
  };

  const exportRecruiterReport = () => {
    if (!advancedReport?.recruiterProductivity) return;
    const headers = ["Recrutador", "Total Vagas", "Ativas", "Concluidas", "Canceladas", "Vagas Preenchidas", "Taxa Preenchimento %", "Tempo Medio (dias)"];
    const data = advancedReport.recruiterProductivity.map((r: any) => ({
      name: r.name, totalJobs: r.totalJobs, activeJobs: r.activeJobs, completedJobs: r.completedJobs,
      cancelledJobs: r.cancelledJobs, filledVacancies: r.filledVacancies, fillRate: r.fillRate,
      avgDays: r.avgDaysToComplete || "-",
    }));
    exportToExcel(data, "relatorio_produtividade", headers, ["name", "totalJobs", "activeJobs", "completedJobs", "cancelledJobs", "filledVacancies", "fillRate", "avgDays"]);
  };

  const exportClientReport = () => {
    if (!advancedReport?.clientPerformance) return;
    const headers = ["Cliente", "Total Vagas", "Ativas", "Concluidas", "Canceladas", "Vagas Preenchidas", "Taxa %", "Tempo Medio (dias)"];
    const data = advancedReport.clientPerformance.map((c: any) => ({
      name: c.name, totalJobs: c.totalJobs, activeJobs: c.activeJobs, completedJobs: c.completedJobs,
      cancelledJobs: c.cancelledJobs, filledVacancies: c.filledVacancies, fillRate: c.fillRate,
      avgDays: c.avgDaysToComplete || "-",
    }));
    exportToExcel(data, "relatorio_clientes", headers, ["name", "totalJobs", "activeJobs", "completedJobs", "cancelledJobs", "filledVacancies", "fillRate", "avgDays"]);
  };

  const exportAgingReport = () => {
    if (!advancedReport?.aging?.details) return;
    const headers = ["Vaga", "Empresa", "Cliente", "Recrutador", "Dias Aberta", "Qtd Vagas", "Status"];
    exportToExcel(advancedReport.aging.details, "relatorio_aging", headers, ["title", "company", "client", "recruiter", "daysOpen", "vacancyQuantity", "status"]);
  };

  const exportProfessionReport = () => {
    if (!advancedReport?.professionDemand) return;
    const headers = ["Profissao", "Total Vagas", "Ativas", "Concluidas", "Total Posicoes", "Preenchidas", "Taxa %", "Salario Medio"];
    const data = advancedReport.professionDemand.map((p: any) => ({
      ...p, avgSalaryFormatted: p.avgSalary ? formatCurrency(p.avgSalary) : "-",
    }));
    exportToExcel(data, "relatorio_profissoes", headers, ["name", "totalJobs", "activeJobs", "completedJobs", "totalVacancies", "filledVacancies", "fillRate", "avgSalaryFormatted"]);
  };

  const exportForecastReport = () => {
    if (!advancedReport?.admissionForecast) return;
    const headers = ["Vaga", "Empresa", "Cliente", "Recrutador", "Data Admissao", "Qtd", "Status"];
    const data = advancedReport.admissionForecast.map((f: any) => ({ ...f, admissionDateFmt: formatDate(f.admissionDate) }));
    exportToExcel(data, "relatorio_previsao_admissao", headers, ["title", "company", "client", "recruiter", "admissionDateFmt", "vacancyQuantity", "status"]);
  };

  const clearFilters = () => {
    setSelectedCompanies([]); setSelectedDivisions([]); setSelectedRecruiters([]); setSelectedStatuses([]); setSelectedClients([]); setDateFrom(undefined); setDateTo(undefined);
  };

  const hasFilters = selectedCompanies.length > 0 || selectedDivisions.length > 0 || selectedRecruiters.length > 0 || selectedStatuses.length > 0 || selectedClients.length > 0 || !!dateFrom || !!dateTo;
  const filterCount = selectedCompanies.length + selectedDivisions.length + selectedRecruiters.length + selectedStatuses.length + selectedClients.length + (dateFrom ? 1 : 0) + (dateTo ? 1 : 0);
  const withdrawals = jobs?.filter((j: any) => j.status === "cancelado" || j.status === "reprovada") || [];

  const getExportFn = () => {
    const map: Record<string, () => void> = {
      vagas: exportJobsReport, candidatos: exportCandidatesReport, desistencias: exportWithdrawalsReport,
      produtividade: exportRecruiterReport, clientes: exportClientReport, aging: exportAgingReport,
      profissoes: exportProfessionReport, previsao: exportForecastReport,
    };
    return map[activeTab] || exportJobsReport;
  };

  const showFiltersForTab = ["vagas", "candidatos", "desistencias"].includes(activeTab);

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="relative overflow-hidden border-b bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950">
        <div className="absolute inset-0">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl" />
          <div className="absolute bottom-0 right-1/4 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl" />
        </div>
        <div className="relative z-10 px-6 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-600 flex items-center justify-center shadow-2xl shadow-blue-500/30">
                <FileText className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white tracking-tight">Relatorios</h1>
                <p className="text-sm text-blue-200/60">Dados, analytics e inteligencia do recrutamento</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden md:flex items-center gap-6 mr-4">
                <div className="text-center">
                  <div className="text-xl font-bold text-white">{advancedReport?.summary?.totalJobs || jobs?.length || 0}</div>
                  <div className="text-[10px] text-blue-300/60 uppercase tracking-wider font-medium">Vagas</div>
                </div>
                <div className="w-px h-8 bg-white/10" />
                <div className="text-center">
                  <div className="text-xl font-bold text-white">{advancedReport?.summary?.totalApplications || applications?.length || 0}</div>
                  <div className="text-[10px] text-blue-300/60 uppercase tracking-wider font-medium">Candidaturas</div>
                </div>
                <div className="w-px h-8 bg-white/10" />
                <div className="text-center">
                  <div className="text-xl font-bold text-emerald-400">{advancedReport?.summary?.globalFillRate || 0}%</div>
                  <div className="text-[10px] text-blue-300/60 uppercase tracking-wider font-medium">Taxa Geral</div>
                </div>
              </div>
              {showFiltersForTab && (
                <Button variant="ghost" size="sm" onClick={() => setShowFilters(!showFilters)}
                  className={`text-white/70 hover:text-white hover:bg-white/10 h-9 px-3 text-xs ${showFilters ? 'bg-white/10 text-white' : ''}`}>
                  <SlidersHorizontal className="h-3.5 w-3.5 mr-1.5" />
                  Filtros
                  {filterCount > 0 && (
                    <span className="ml-1.5 bg-blue-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] font-bold">{filterCount}</span>
                  )}
                </Button>
              )}
              <Button size="sm" onClick={getExportFn()}
                className="bg-gradient-to-r from-emerald-500 to-cyan-600 hover:from-emerald-600 hover:to-cyan-700 text-white border-0 shadow-lg shadow-emerald-500/25 h-9 px-4 text-xs font-medium">
                <Download className="h-3.5 w-3.5 mr-1.5" />
                Exportar Excel
              </Button>
            </div>
          </div>
        </div>
      </div>

      {showFilters && showFiltersForTab && (
        <div className="border-b bg-muted/30 px-6 py-4 animate-in slide-in-from-top-2 duration-200">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">Filtros</span>
              {hasFilters && <Badge variant="secondary" className="text-[10px] h-5">{filterCount} ativo{filterCount !== 1 ? 's' : ''}</Badge>}
            </div>
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="h-7 text-xs text-muted-foreground">
                <X className="h-3 w-3 mr-1" /> Limpar
              </Button>
            )}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
            <FilterPopover label="Empresa" icon={Building2} items={companiesList || []} selected={selectedCompanies} onSelect={setSelectedCompanies} labelKey="name" valueKey="id" />
            <FilterPopover label="Cliente" icon={Users} items={clientsList || []} selected={selectedClients} onSelect={setSelectedClients} labelKey="name" valueKey="id" />
            <FilterPopover label="Divisao" icon={BarChart3} items={(divisionsList || []).filter((d: any) => d.isActive !== false)} selected={selectedDivisions} onSelect={setSelectedDivisions} labelKey="name" valueKey="name" />
            <FilterPopover label="Recrutador" icon={Users} items={(recruitersList || []).map((r: any) => ({ ...r, displayName: r.firstName ? (r.lastName ? `${r.firstName} ${r.lastName}` : r.firstName) : r.email }))} selected={selectedRecruiters} onSelect={setSelectedRecruiters} labelKey="displayName" valueKey="id" />
            <FilterPopover label="Status" icon={Briefcase} items={jobStatuses || []} selected={selectedStatuses} onSelect={setSelectedStatuses} labelKey="label" valueKey="key" />
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-1"><CalendarIcon className="h-3 w-3" />Data Inicio</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" className="w-full justify-start h-8 text-xs font-normal">{dateFrom ? format(dateFrom, "dd/MM/yy", { locale: ptBR }) : "Selecionar"}</Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={dateFrom} onSelect={setDateFrom} locale={ptBR} /></PopoverContent>
              </Popover>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-1"><CalendarIcon className="h-3 w-3" />Data Fim</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" className="w-full justify-start h-8 text-xs font-normal">{dateTo ? format(dateTo, "dd/MM/yy", { locale: ptBR }) : "Selecionar"}</Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={dateTo} onSelect={setDateTo} locale={ptBR} /></PopoverContent>
              </Popover>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-h-0 overflow-auto">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col min-h-0">
          <div className="px-6 pt-4">
            <TabsList className="bg-muted/50 p-1 h-10 rounded-lg flex-wrap gap-0.5">
              <TabsTrigger value="vagas" className="rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm text-xs font-medium gap-1.5 px-3">
                <Briefcase className="h-3.5 w-3.5" /> Vagas
              </TabsTrigger>
              <TabsTrigger value="candidatos" className="rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm text-xs font-medium gap-1.5 px-3">
                <Users className="h-3.5 w-3.5" /> Candidatos
              </TabsTrigger>
              <TabsTrigger value="desistencias" className="rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm text-xs font-medium gap-1.5 px-3">
                <UserX className="h-3.5 w-3.5" /> Desistencias
              </TabsTrigger>
              <div className="w-px h-5 bg-border mx-1" />
              <TabsTrigger value="produtividade" className="rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm text-xs font-medium gap-1.5 px-3">
                <Trophy className="h-3.5 w-3.5" /> Produtividade
              </TabsTrigger>
              <TabsTrigger value="clientes" className="rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm text-xs font-medium gap-1.5 px-3">
                <Building2 className="h-3.5 w-3.5" /> Clientes
              </TabsTrigger>
              <TabsTrigger value="aging" className="rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm text-xs font-medium gap-1.5 px-3">
                <Clock className="h-3.5 w-3.5" /> SLA & Aging
              </TabsTrigger>
              <TabsTrigger value="profissoes" className="rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm text-xs font-medium gap-1.5 px-3">
                <Layers className="h-3.5 w-3.5" /> Profissoes
              </TabsTrigger>
              <TabsTrigger value="pipeline" className="rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm text-xs font-medium gap-1.5 px-3">
                <GitBranch className="h-3.5 w-3.5" /> Pipeline
              </TabsTrigger>
              <TabsTrigger value="previsao" className="rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm text-xs font-medium gap-1.5 px-3">
                <CalendarIcon className="h-3.5 w-3.5" /> Previsao
              </TabsTrigger>
            </TabsList>
          </div>

          {/* TAB: Vagas */}
          <TabsContent value="vagas" className="flex-1 px-6 pb-6 mt-4">
            {jobsLoading ? <LoadingSkeleton /> : (
              <DataTable
                columns={[
                  { header: "ID", render: (j: any) => <span className="font-mono text-xs text-muted-foreground">{getJobDisplayId(j)}</span> },
                  { header: "Profissao", render: (j: any) => <span className="text-xs font-medium">{j.profession?.name || j.title}</span> },
                  { header: "Empresa", render: (j: any) => <span className="text-xs">{j.company?.name || "-"}</span> },
                  { header: "Cliente", render: (j: any) => <span className="text-xs">{j.client?.name || "-"}</span> },
                  { header: "Divisao", render: (j: any) => <span className="text-xs">{j.division?.name || "-"}</span> },
                  { header: "Status", render: (j: any) => <Badge variant="outline" className="text-[10px] font-medium">{j.statusLabel || j.status}</Badge> },
                  { header: "Recrutador", render: (j: any) => <span className="text-xs">{j.recruiter?.firstName && j.recruiter?.lastName ? `${j.recruiter.firstName} ${j.recruiter.lastName}` : j.recruiter?.email || "-"}</span> },
                  { header: "Abertura", render: (j: any) => <span className="text-xs text-muted-foreground">{formatDate(j.openingDate || j.createdAt)}</span> },
                  { header: "Admissao", render: (j: any) => <span className="text-xs text-muted-foreground">{formatDate(j.admissionDate)}</span> },
                ]}
                data={jobs || []}
                page={jobsPage}
                onPageChange={setJobsPage}
              />
            )}
          </TabsContent>

          {/* TAB: Candidatos */}
          <TabsContent value="candidatos" className="flex-1 px-6 pb-6 mt-4">
            {applicationsLoading ? <LoadingSkeleton /> : applications && applications.length > 0 ? (
              <DataTable
                columns={[
                  { header: "Nome", render: (a: any) => <span className="text-xs font-medium">{a.candidate?.name || "-"}</span> },
                  { header: "Email", render: (a: any) => <span className="text-xs">{a.candidate?.email || "-"}</span> },
                  { header: "Telefone", render: (a: any) => <span className="text-xs">{a.candidate?.phone || "-"}</span> },
                  { header: "Vaga", render: (a: any) => <span className="text-xs">{a.job?.profession?.name || "-"}</span> },
                  { header: "Status", render: (a: any) => <Badge variant="outline" className="text-[10px] font-medium">{a.status}</Badge> },
                  { header: "Data", render: (a: any) => <span className="text-xs text-muted-foreground">{formatDate(a.appliedAt)}</span> },
                ]}
                data={applications}
                page={candidatesPage}
                onPageChange={setCandidatesPage}
              />
            ) : (
              <EmptyState message="Nenhuma candidatura encontrada" />
            )}
          </TabsContent>

          {/* TAB: Desistencias */}
          <TabsContent value="desistencias" className="flex-1 px-6 pb-6 mt-4">
            {jobsLoading ? <LoadingSkeleton /> : withdrawals.length > 0 ? (
              <DataTable
                columns={[
                  { header: "ID", render: (j: any) => <span className="font-mono text-xs text-muted-foreground">{getJobDisplayId(j)}</span> },
                  { header: "Profissao", render: (j: any) => <span className="text-xs font-medium">{j.profession?.name || j.title}</span> },
                  { header: "Empresa", render: (j: any) => <span className="text-xs">{j.company?.name || "-"}</span> },
                  { header: "Cliente", render: (j: any) => <span className="text-xs">{j.client?.name || "-"}</span> },
                  { header: "Status", render: (j: any) => <Badge variant="outline" className="text-[10px] font-medium text-red-600">{j.statusLabel || j.status}</Badge> },
                  { header: "Motivo", render: (j: any) => <span className="text-xs">{j.withdrawalReason || j.cancelReason || "-"}</span> },
                  { header: "Recrutador", render: (j: any) => <span className="text-xs">{j.recruiter?.firstName && j.recruiter?.lastName ? `${j.recruiter.firstName} ${j.recruiter.lastName}` : j.recruiter?.email || "-"}</span> },
                ]}
                data={withdrawals}
                page={withdrawalsPage}
                onPageChange={setWithdrawalsPage}
              />
            ) : (
              <EmptyState message="Nenhuma desistencia encontrada" />
            )}
          </TabsContent>

          {/* TAB: Produtividade */}
          <TabsContent value="produtividade" className="flex-1 px-6 pb-6 mt-4 space-y-6">
            {advancedLoading ? <LoadingSkeleton /> : advancedReport ? (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <KpiCard title="Recrutadores Ativos" value={advancedReport.recruiterProductivity?.length || 0} icon={Users} color="blue" />
                  <KpiCard title="Media Vagas/Recrutador" value={advancedReport.recruiterProductivity?.length > 0 ? Math.round(advancedReport.summary.totalJobs / advancedReport.recruiterProductivity.length) : 0} icon={Briefcase} color="purple" />
                  <KpiCard title="Melhor Taxa Preenchimento" value={`${Math.max(...(advancedReport.recruiterProductivity?.map((r: any) => r.fillRate) || [0]))}%`} icon={Trophy} color="green" />
                  <KpiCard title="Menor Tempo Medio" value={`${Math.min(...(advancedReport.recruiterProductivity?.filter((r: any) => r.avgDaysToComplete).map((r: any) => r.avgDaysToComplete) || [0]))} dias`} icon={Timer} color="cyan" />
                </div>
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-semibold">Ranking de Produtividade dos Recrutadores</CardTitle>
                    <CardDescription className="text-xs">Ordenado por vagas concluidas. Taxa = posicoes preenchidas / total de posicoes.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <DataTable
                      columns={[
                        { header: "#", render: (_: any, i: number) => <span className="text-xs font-bold text-muted-foreground">{i + 1}</span> },
                        { header: "Recrutador", render: (r: any) => <span className="text-xs font-medium">{r.name}</span> },
                        { header: "Total", render: (r: any) => <span className="text-xs font-semibold">{r.totalJobs}</span> },
                        { header: "Ativas", render: (r: any) => <Badge variant="outline" className="text-[10px]">{r.activeJobs}</Badge> },
                        { header: "Concluidas", render: (r: any) => <Badge className="text-[10px] bg-emerald-100 text-emerald-700 border-emerald-200">{r.completedJobs}</Badge> },
                        { header: "Canceladas", render: (r: any) => <Badge variant="outline" className="text-[10px] text-red-500">{r.cancelledJobs}</Badge> },
                        { header: "Taxa", render: (r: any) => (
                          <div className="flex items-center gap-2 min-w-[100px]">
                            <Progress value={r.fillRate} className="h-2 flex-1" />
                            <span className="text-[10px] font-semibold w-8 text-right">{r.fillRate}%</span>
                          </div>
                        )},
                        { header: "Tempo Medio", render: (r: any) => <span className="text-xs">{r.avgDaysToComplete ? `${r.avgDaysToComplete}d` : "-"}</span> },
                      ]}
                      data={advancedReport.recruiterProductivity || []}
                      pageSize={10}
                    />
                  </CardContent>
                </Card>
              </>
            ) : <EmptyState message="Sem dados para exibir" />}
          </TabsContent>

          {/* TAB: Clientes */}
          <TabsContent value="clientes" className="flex-1 px-6 pb-6 mt-4 space-y-6">
            {advancedLoading ? <LoadingSkeleton /> : advancedReport ? (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <KpiCard title="Total Clientes" value={advancedReport.clientPerformance?.length || 0} icon={Building2} color="blue" />
                  <KpiCard title="Vagas Ativas (Clientes)" value={advancedReport.clientPerformance?.reduce((s: number, c: any) => s + c.activeJobs, 0) || 0} icon={Briefcase} color="amber" />
                  <KpiCard title="Taxa Media Preenchimento" value={`${advancedReport.clientPerformance?.length > 0 ? Math.round(advancedReport.clientPerformance.reduce((s: number, c: any) => s + c.fillRate, 0) / advancedReport.clientPerformance.length) : 0}%`} icon={Target} color="green" />
                  <KpiCard title="Empresas Ativas" value={advancedReport.companyPerformance?.length || 0} icon={Building2} color="purple" />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-semibold">Performance por Cliente</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <DataTable
                        columns={[
                          { header: "Cliente", render: (c: any) => <span className="text-xs font-medium">{c.name}</span> },
                          { header: "Total", render: (c: any) => <span className="text-xs font-semibold">{c.totalJobs}</span> },
                          { header: "Ativas", render: (c: any) => <span className="text-xs">{c.activeJobs}</span> },
                          { header: "Concluidas", render: (c: any) => <Badge className="text-[10px] bg-emerald-100 text-emerald-700 border-emerald-200">{c.completedJobs}</Badge> },
                          { header: "Taxa", render: (c: any) => (
                            <div className="flex items-center gap-2 min-w-[80px]">
                              <Progress value={c.fillRate} className="h-2 flex-1" />
                              <span className="text-[10px] font-semibold w-8 text-right">{c.fillRate}%</span>
                            </div>
                          )},
                          { header: "Tempo", render: (c: any) => <span className="text-xs">{c.avgDaysToComplete ? `${c.avgDaysToComplete}d` : "-"}</span> },
                        ]}
                        data={advancedReport.clientPerformance || []}
                        pageSize={8}
                      />
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-semibold">Performance por Empresa</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <DataTable
                        columns={[
                          { header: "Empresa", render: (c: any) => <span className="text-xs font-medium">{c.name}</span> },
                          { header: "Total", render: (c: any) => <span className="text-xs font-semibold">{c.totalJobs}</span> },
                          { header: "Ativas", render: (c: any) => <span className="text-xs">{c.activeJobs}</span> },
                          { header: "Concluidas", render: (c: any) => <Badge className="text-[10px] bg-emerald-100 text-emerald-700 border-emerald-200">{c.completedJobs}</Badge> },
                          { header: "Taxa", render: (c: any) => (
                            <div className="flex items-center gap-2 min-w-[80px]">
                              <Progress value={c.fillRate} className="h-2 flex-1" />
                              <span className="text-[10px] font-semibold w-8 text-right">{c.fillRate}%</span>
                            </div>
                          )},
                        ]}
                        data={advancedReport.companyPerformance || []}
                        pageSize={8}
                      />
                    </CardContent>
                  </Card>
                </div>

                {advancedReport.divisionPerformance?.length > 0 && (
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-semibold">Performance por Divisao/Diretoria</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <DataTable
                        columns={[
                          { header: "Divisao", render: (d: any) => <span className="text-xs font-medium">{d.name}</span> },
                          { header: "Total Vagas", render: (d: any) => <span className="text-xs font-semibold">{d.totalJobs}</span> },
                          { header: "Ativas", render: (d: any) => <span className="text-xs">{d.activeJobs}</span> },
                          { header: "Concluidas", render: (d: any) => <span className="text-xs">{d.completedJobs}</span> },
                          { header: "Posicoes", render: (d: any) => <span className="text-xs">{d.totalVacancies}</span> },
                          { header: "Preenchidas", render: (d: any) => <span className="text-xs">{d.filledVacancies}</span> },
                          { header: "Taxa", render: (d: any) => (
                            <div className="flex items-center gap-2 min-w-[80px]">
                              <Progress value={d.fillRate} className="h-2 flex-1" />
                              <span className="text-[10px] font-semibold w-8 text-right">{d.fillRate}%</span>
                            </div>
                          )},
                        ]}
                        data={advancedReport.divisionPerformance}
                        pageSize={10}
                      />
                    </CardContent>
                  </Card>
                )}
              </>
            ) : <EmptyState message="Sem dados para exibir" />}
          </TabsContent>

          {/* TAB: SLA & Aging */}
          <TabsContent value="aging" className="flex-1 px-6 pb-6 mt-4 space-y-6">
            {advancedLoading ? <LoadingSkeleton /> : advancedReport ? (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <KpiCard title="Dentro do SLA" value={advancedReport.sla?.within || 0} subtitle="Vagas no prazo" icon={CheckCircle2} color="green" />
                  <KpiCard title="Fora do SLA" value={advancedReport.sla?.outside || 0} subtitle="Vagas em atraso" icon={AlertTriangle} color="red" />
                  <KpiCard title="Sem SLA Definido" value={advancedReport.sla?.noDeadline || 0} icon={Minus} color="amber" />
                  <KpiCard title="Vagas Criticas (>15d)" value={advancedReport.aging?.details?.length || 0} subtitle="Abertas ha mais de 15 dias" icon={Clock} color="rose" />
                </div>

                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-semibold">Distribuicao por Tempo de Abertura (Aging)</CardTitle>
                    <CardDescription className="text-xs">Vagas ativas agrupadas por dias em aberto</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-5 gap-3">
                      {Object.entries(advancedReport.aging?.buckets || {}).map(([bucket, count]) => {
                        const colors: Record<string, string> = { '0-7': 'bg-emerald-500', '8-15': 'bg-blue-500', '16-30': 'bg-amber-500', '31-60': 'bg-orange-500', '60+': 'bg-red-500' };
                        const labels: Record<string, string> = { '0-7': '0-7 dias', '8-15': '8-15 dias', '16-30': '16-30 dias', '31-60': '31-60 dias', '60+': '60+ dias' };
                        return (
                          <div key={bucket} className="text-center p-4 rounded-xl bg-muted/50 border">
                            <div className={`w-3 h-3 rounded-full ${colors[bucket]} mx-auto mb-2`} />
                            <div className="text-2xl font-bold">{count as number}</div>
                            <div className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">{labels[bucket]}</div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>

                {advancedReport.aging?.details?.length > 0 && (
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-semibold flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-amber-500" />
                        Vagas Criticas (abertas ha mais de 15 dias)
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <DataTable
                        columns={[
                          { header: "Vaga", render: (a: any) => <span className="text-xs font-medium">{a.title}</span> },
                          { header: "Empresa", render: (a: any) => <span className="text-xs">{a.company || "-"}</span> },
                          { header: "Cliente", render: (a: any) => <span className="text-xs">{a.client || "-"}</span> },
                          { header: "Recrutador", render: (a: any) => <span className="text-xs">{a.recruiter || "-"}</span> },
                          { header: "Dias Aberta", render: (a: any) => (
                            <Badge variant={a.daysOpen > 60 ? "destructive" : a.daysOpen > 30 ? "default" : "secondary"} className="text-[10px]">
                              {a.daysOpen}d
                            </Badge>
                          )},
                          { header: "Qtd", render: (a: any) => <span className="text-xs">{a.vacancyQuantity}</span> },
                          { header: "Status", render: (a: any) => <Badge variant="outline" className="text-[10px]">{a.status}</Badge> },
                        ]}
                        data={advancedReport.aging.details}
                        pageSize={10}
                      />
                    </CardContent>
                  </Card>
                )}
              </>
            ) : <EmptyState message="Sem dados para exibir" />}
          </TabsContent>

          {/* TAB: Profissoes */}
          <TabsContent value="profissoes" className="flex-1 px-6 pb-6 mt-4 space-y-6">
            {advancedLoading ? <LoadingSkeleton /> : advancedReport ? (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <KpiCard title="Profissoes Distintas" value={advancedReport.professionDemand?.length || 0} icon={Layers} color="indigo" />
                  <KpiCard title="Mais Demandada" value={advancedReport.professionDemand?.[0]?.name || "-"} subtitle={`${advancedReport.professionDemand?.[0]?.totalJobs || 0} vagas`} icon={TrendingUp} color="blue" />
                  <KpiCard title="Melhor Taxa" value={`${Math.max(...(advancedReport.professionDemand?.map((p: any) => p.fillRate) || [0]))}%`} icon={Target} color="green" />
                  <KpiCard title="Maior Salario Medio" value={formatCurrency(Math.max(...(advancedReport.professionDemand?.filter((p: any) => p.avgSalary).map((p: any) => p.avgSalary) || [0])))} icon={TrendingUp} color="amber" />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-semibold">Top 10 Profissoes mais Demandadas</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <BarChart data={advancedReport.professionDemand?.slice(0, 10) || []} labelKey="name" valueKey="totalJobs" color="#6366f1" />
                    </CardContent>
                  </Card>

                  {advancedReport.distributions?.topCities?.length > 0 && (
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-sm font-semibold flex items-center gap-2">
                          <MapPin className="h-4 w-4" /> Top Cidades
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <BarChart data={advancedReport.distributions.topCities} labelKey="city" valueKey="count" color="#0ea5e9" />
                      </CardContent>
                    </Card>
                  )}
                </div>

                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-semibold">Detalhamento por Profissao</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <DataTable
                      columns={[
                        { header: "Profissao", render: (p: any) => <span className="text-xs font-medium">{p.name}</span> },
                        { header: "Total Vagas", render: (p: any) => <span className="text-xs font-semibold">{p.totalJobs}</span> },
                        { header: "Ativas", render: (p: any) => <span className="text-xs">{p.activeJobs}</span> },
                        { header: "Concluidas", render: (p: any) => <Badge className="text-[10px] bg-emerald-100 text-emerald-700">{p.completedJobs}</Badge> },
                        { header: "Posicoes", render: (p: any) => <span className="text-xs">{p.totalVacancies}</span> },
                        { header: "Preenchidas", render: (p: any) => <span className="text-xs">{p.filledVacancies}</span> },
                        { header: "Taxa", render: (p: any) => (
                          <div className="flex items-center gap-2 min-w-[80px]">
                            <Progress value={p.fillRate} className="h-2 flex-1" />
                            <span className="text-[10px] font-semibold w-8 text-right">{p.fillRate}%</span>
                          </div>
                        )},
                        { header: "Salario Medio", render: (p: any) => <span className="text-xs">{p.avgSalary ? formatCurrency(p.avgSalary) : "-"}</span> },
                      ]}
                      data={advancedReport.professionDemand || []}
                      pageSize={10}
                    />
                  </CardContent>
                </Card>
              </>
            ) : <EmptyState message="Sem dados para exibir" />}
          </TabsContent>

          {/* TAB: Pipeline */}
          <TabsContent value="pipeline" className="flex-1 px-6 pb-6 mt-4 space-y-6">
            {advancedLoading ? <LoadingSkeleton /> : advancedReport ? (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <KpiCard title="Total Candidaturas" value={advancedReport.pipeline?.total || 0} icon={Users} color="blue" />
                  <KpiCard title="Contratados" value={advancedReport.pipeline?.byStatus?.hired || 0} icon={CheckCircle2} color="green" />
                  <KpiCard title="Taxa de Conversao" value={`${advancedReport.pipeline?.conversionRate || 0}%`} subtitle="Candidatura -> Contratacao" icon={TrendingUp} color="purple" />
                  <KpiCard title="Rejeitados" value={advancedReport.pipeline?.byStatus?.rejected || 0} icon={XCircle} color="red" />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-semibold">Funil de Candidaturas</CardTitle>
                      <CardDescription className="text-xs">Distribuicao de candidatos por status no processo</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {advancedReport.pipeline?.byStatus && (
                        <div className="space-y-3">
                          {Object.entries(advancedReport.pipeline.byStatus)
                            .sort(([,a], [,b]) => (b as number) - (a as number))
                            .map(([status, count]) => {
                              const total = advancedReport.pipeline.total || 1;
                              const pct = Math.round(((count as number) / total) * 100);
                              const statusLabels: Record<string, string> = {
                                applied: "Candidatou", screening: "Triagem", interview: "Entrevista",
                                selected: "Selecionado", hired: "Contratado", rejected: "Rejeitado",
                                withdrawn: "Desistiu",
                              };
                              return (
                                <div key={status} className="space-y-1">
                                  <div className="flex items-center justify-between">
                                    <span className="text-xs font-medium">{statusLabels[status] || status}</span>
                                    <span className="text-xs text-muted-foreground">{count as number} ({pct}%)</span>
                                  </div>
                                  <div className="h-3 bg-muted/50 rounded-full overflow-hidden">
                                    <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-500" style={{ width: `${pct}%` }} />
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm font-semibold">Distribuicoes Gerais</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div>
                        <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Motivo de Abertura</h4>
                        <div className="grid grid-cols-3 gap-3">
                          <div className="text-center p-3 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800">
                            <div className="text-lg font-bold text-blue-600">{advancedReport.distributions?.openingReason?.substituicao || 0}</div>
                            <div className="text-[10px] text-muted-foreground">Substituicao</div>
                          </div>
                          <div className="text-center p-3 rounded-lg bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800">
                            <div className="text-lg font-bold text-purple-600">{advancedReport.distributions?.openingReason?.aumento_quadro || 0}</div>
                            <div className="text-[10px] text-muted-foreground">Aumento Quadro</div>
                          </div>
                          <div className="text-center p-3 rounded-lg bg-gray-50 dark:bg-gray-800/30 border">
                            <div className="text-lg font-bold">{advancedReport.distributions?.openingReason?.other || 0}</div>
                            <div className="text-[10px] text-muted-foreground">Outros</div>
                          </div>
                        </div>
                      </div>

                      {advancedReport.distributions?.contractType && Object.keys(advancedReport.distributions.contractType).length > 0 && (
                        <div>
                          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Tipo de Contrato</h4>
                          <div className="flex flex-wrap gap-2">
                            {Object.entries(advancedReport.distributions.contractType).map(([type, count]) => (
                              <Badge key={type} variant="outline" className="text-xs px-3 py-1.5">
                                {type.toUpperCase()} <span className="ml-1 font-bold">{count as number}</span>
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}

                      {advancedReport.distributions?.jobType && Object.keys(advancedReport.distributions.jobType).length > 0 && (
                        <div>
                          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Tipo de Vaga</h4>
                          <div className="flex flex-wrap gap-2">
                            {Object.entries(advancedReport.distributions.jobType).map(([type, count]) => (
                              <Badge key={type} variant="outline" className="text-xs px-3 py-1.5">
                                {type === 'produtiva' ? 'Produtiva' : 'Improdutiva'} <span className="ml-1 font-bold">{count as number}</span>
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </>
            ) : <EmptyState message="Sem dados para exibir" />}
          </TabsContent>

          {/* TAB: Previsao */}
          <TabsContent value="previsao" className="flex-1 px-6 pb-6 mt-4 space-y-6">
            {advancedLoading ? <LoadingSkeleton /> : advancedReport ? (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <KpiCard title="Admissoes Previstas" value={advancedReport.admissionForecast?.length || 0} subtitle="Com data de admissao definida" icon={CalendarIcon} color="blue" />
                  <KpiCard title="Total Posicoes" value={advancedReport.admissionForecast?.reduce((s: number, f: any) => s + (f.vacancyQuantity || 1), 0) || 0} icon={Users} color="purple" />
                  <KpiCard title="Proxima Admissao" value={advancedReport.admissionForecast?.[0] ? formatDate(advancedReport.admissionForecast[0].admissionDate) : "-"} icon={Clock} color="green" />
                  <KpiCard title="Atrasadas" value={advancedReport.admissionForecast?.filter((f: any) => new Date(f.admissionDate) < new Date()).length || 0} subtitle="Data ja passou" icon={AlertTriangle} color="red" />
                </div>

                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-semibold">Calendario de Admissoes</CardTitle>
                    <CardDescription className="text-xs">Vagas ativas com data de admissao prevista, ordenadas cronologicamente</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {advancedReport.admissionForecast?.length > 0 ? (
                      <DataTable
                        columns={[
                          { header: "Data Admissao", render: (f: any) => {
                            const isPast = new Date(f.admissionDate) < new Date();
                            return (
                              <span className={`text-xs font-semibold ${isPast ? 'text-red-500' : 'text-emerald-600'}`}>
                                {formatDate(f.admissionDate)}
                                {isPast && <AlertTriangle className="inline h-3 w-3 ml-1" />}
                              </span>
                            );
                          }},
                          { header: "Vaga", render: (f: any) => <span className="text-xs font-medium">{f.title}</span> },
                          { header: "Empresa", render: (f: any) => <span className="text-xs">{f.company || "-"}</span> },
                          { header: "Cliente", render: (f: any) => <span className="text-xs">{f.client || "-"}</span> },
                          { header: "Recrutador", render: (f: any) => <span className="text-xs">{f.recruiter || "-"}</span> },
                          { header: "Qtd", render: (f: any) => <span className="text-xs font-semibold">{f.vacancyQuantity}</span> },
                          { header: "Status", render: (f: any) => <Badge variant="outline" className="text-[10px]">{f.status}</Badge> },
                        ]}
                        data={advancedReport.admissionForecast}
                        pageSize={15}
                      />
                    ) : (
                      <EmptyState message="Nenhuma admissao prevista" />
                    )}
                  </CardContent>
                </Card>
              </>
            ) : <EmptyState message="Sem dados para exibir" />}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function FilterPopover({ label, icon: Icon, items, selected, onSelect, labelKey, valueKey }: {
  label: string; icon: any; items: any[]; selected: string[]; onSelect: (v: string[]) => void; labelKey: string; valueKey: string;
}) {
  return (
    <div className="space-y-1">
      <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
        <Icon className="h-3 w-3" /> {label}
      </label>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="w-full justify-between h-8 text-xs">
            <span className="truncate">{selected.length === 0 ? "Todos" : `${selected.length} sel.`}</span>
            <ChevronDown className="h-3 w-3 opacity-50 flex-shrink-0" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[220px] p-2">
          <div className="max-h-56 overflow-y-auto space-y-0.5">
            {items.map((item: any) => (
              <div key={item[valueKey]} className="flex items-center space-x-2 rounded-md px-2 py-1.5 hover:bg-accent cursor-pointer text-xs"
                onClick={() => onSelect(selected.includes(item[valueKey]) ? selected.filter(v => v !== item[valueKey]) : [...selected, item[valueKey]])}>
                <Checkbox checked={selected.includes(item[valueKey])} className="h-3.5 w-3.5" />
                <span>{item[labelKey]}</span>
              </div>
            ))}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

function DataTable({ columns, data, page: externalPage, onPageChange, pageSize = ITEMS_PER_PAGE }: {
  columns: { header: string; render: (item: any, index: number) => ReactNode }[];
  data: any[];
  page?: number;
  onPageChange?: (page: number) => void;
  pageSize?: number;
}) {
  const [internalPage, setInternalPage] = useState(1);
  const currentPage = externalPage || internalPage;
  const setPage = onPageChange || setInternalPage;
  const totalPages = Math.ceil(data.length / pageSize);
  const pageData = data.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div className="rounded-xl border bg-card overflow-hidden">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30 hover:bg-muted/30">
              {columns.map((col, i) => (
                <TableHead key={i} className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{col.header}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageData.map((item, rowIdx) => (
              <TableRow key={rowIdx} className="hover:bg-muted/20">
                {columns.map((col, colIdx) => (
                  <TableCell key={colIdx}>{col.render(item, (currentPage - 1) * pageSize + rowIdx)}</TableCell>
                ))}
              </TableRow>
            ))}
            {pageData.length === 0 && (
              <TableRow>
                <TableCell colSpan={columns.length} className="text-center text-xs text-muted-foreground py-8">Nenhum dado encontrado</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      {totalPages > 1 && (
        <div className="px-4">
          <Pagination currentPage={currentPage} totalPages={totalPages} totalItems={data.length} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 8 }).map((_, i) => (
        <Skeleton key={i} className="h-10 w-full rounded-lg" />
      ))}
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-xl border bg-card p-12 text-center">
      <FileText className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}
