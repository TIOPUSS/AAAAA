import { useQuery } from "@tanstack/react-query";
import type { 
  DashboardMetrics, 
  JobsByStatusResponse, 
  JobsListResponse,
  JobsByCompanyResponse,
  JobsSLAResponse,
} from "@shared/schema";
import { useState, useMemo, useCallback } from "react";
import { format, subMonths, startOfMonth, endOfMonth, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer } from "recharts";

const DASHBOARD_REFRESH_INTERVAL = 30 * 1000;
import { useLocation } from "wouter";
import JobModal from "@/components/JobModal";
import JobDetailsModal from "@/components/JobDetailsModal";
import TopBar from "@/components/TopBar";
import ModernMetricCard, { StatCard, ProductivityCard, DonutChart, FunnelChart } from "@/components/ModernMetricCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Briefcase, 
  CheckCircle, 
  Clock,
  AlertTriangle,
  TrendingUp,
  Calendar,
  ChevronDown,
  ChevronUp,
  Filter,
  Building2,
  Zap,
  Moon,
  Users,
  FileText,
  Tag,
  Layers,
  X,
  Monitor,
  BarChart3,
  Search
} from "lucide-react";
import { Input } from "@/components/ui/input";

const statusColors: Record<string, string> = {
  "Em Recrutamento": '#2563eb',
  "Em Documentação": '#3b82f6',
  "Aberto": '#60a5fa',
  "Admissão concluída": '#10b981',
  "Reprovada": '#ef4444'
};


const jobTypes = [
  { value: "clt", label: "CLT" },
  { value: "pj", label: "PJ" },
  { value: "temporario", label: "Temporário" },
  { value: "estagio", label: "Estágio" },
  { value: "intermitente", label: "Intermitente" },
  { value: "aprendiz", label: "Aprendiz" }
];

const openingReasons = [
  { value: "substituicao", label: "Substituição" },
  { value: "aumento_quadro", label: "Aumento de Quadro" },
  { value: "nova_posicao", label: "Nova Posição" }
];

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const [showJobModal, setShowJobModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [detailsJobId, setDetailsJobId] = useState<string | undefined>();
  const [dateRange, setDateRange] = useState<{ from: Date; to: Date } | null>(null);
  const [selectedCompanies, setSelectedCompanies] = useState<string[]>([]);
  const [selectedDivisions, setSelectedDivisions] = useState<string[]>([]);
  const [selectedRecruiters, setSelectedRecruiters] = useState<string[]>([]);
  const [selectedJobTypes, setSelectedJobTypes] = useState<string[]>([]);
  const [selectedOpeningReasons, setSelectedOpeningReasons] = useState<string[]>([]);
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
  const [selectedClients, setSelectedClients] = useState<string[]>([]);
  const [clientSearch, setClientSearch] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [evolutionGroupBy, setEvolutionGroupBy] = useState<'status' | 'division' | 'recruiter'>('status');
  const [evolutionPeriod, setEvolutionPeriod] = useState<'weekly' | 'monthly'>('weekly');

  const dateFilters = useMemo(() => {
    if (!dateRange) return { dateFrom: '', dateTo: '' };
    return {
      dateFrom: format(dateRange.from, 'yyyy-MM-dd'),
      dateTo: format(dateRange.to, 'yyyy-MM-dd'),
    };
  }, [dateRange]);

  const STATIC_CACHE = { staleTime: 5 * 60 * 1000, gcTime: 30 * 60 * 1000 };
  const { data: companies } = useQuery<any[]>({ queryKey: ["/api/companies"], ...STATIC_CACHE });
  const { data: divisions = [] } = useQuery<any[]>({ queryKey: ["/api/divisions"], ...STATIC_CACHE });
  const { data: recruiters } = useQuery<any[]>({ queryKey: ["/api/recruiters"], ...STATIC_CACHE });
  const { data: jobStatuses = [] } = useQuery<any[]>({ queryKey: ["/api/job-statuses"], ...STATIC_CACHE });
  const { data: clientsList = [] } = useQuery<any[]>({ queryKey: ["/api/clients"], ...STATIC_CACHE });

  const buildQueryParams = () => {
    const params = new URLSearchParams();
    if (dateFilters.dateFrom) params.append("dateFrom", dateFilters.dateFrom);
    if (dateFilters.dateTo) params.append("dateTo", dateFilters.dateTo);
    selectedCompanies.forEach(company => params.append("companyId", company));
    selectedDivisions.forEach(div => params.append("division", div));
    selectedRecruiters.forEach(rec => params.append("recruiterId", rec));
    selectedJobTypes.forEach(type => params.append("jobType", type));
    selectedOpeningReasons.forEach(reason => params.append("openingReason", reason));
    selectedStatuses.forEach(status => params.append("status", status));
    selectedClients.forEach(cl => params.append("clientId", cl));
    return params;
  };

  const buildJobsNavigationUrl = (extraParams: Record<string, string> = {}) => {
    const params = new URLSearchParams();
    if (dateFilters.dateFrom) params.append("dateFrom", dateFilters.dateFrom);
    if (dateFilters.dateTo) params.append("dateTo", dateFilters.dateTo);
    selectedCompanies.forEach(company => params.append("companyId", company));
    selectedRecruiters.forEach(rec => params.append("recruiterId", rec));
    Object.entries(extraParams).forEach(([key, value]) => params.append(key, value));
    return `/jobs?${params.toString()}`;
  };

  const allFilters = [dateFilters.dateFrom, dateFilters.dateTo, selectedCompanies, selectedDivisions, selectedRecruiters, selectedJobTypes, selectedOpeningReasons, selectedStatuses, selectedClients];

  const DASHBOARD_CACHE = { staleTime: 15 * 1000, gcTime: 2 * 60 * 1000 };

  const { data: metrics, isLoading: metricsLoading } = useQuery<DashboardMetrics>({
    queryKey: ["/api/dashboard/metrics", ...allFilters],
    queryFn: async () => {
      const res = await fetch(`/api/dashboard/metrics?${buildQueryParams()}`, { credentials: "include" });
      if (!res.ok) throw new Error('Failed to fetch metrics');
      return await res.json();
    },
    refetchInterval: DASHBOARD_REFRESH_INTERVAL,
    ...DASHBOARD_CACHE,
  });

  const { data: jobsByStatus, isLoading: jobsByStatusLoading } = useQuery<JobsByStatusResponse>({
    queryKey: ["/api/dashboard/jobs-by-status", ...allFilters],
    queryFn: async () => {
      const res = await fetch(`/api/dashboard/jobs-by-status?${buildQueryParams()}`, { credentials: "include" });
      if (!res.ok) throw new Error('Failed to fetch jobs by status');
      return await res.json();
    },
    refetchInterval: DASHBOARD_REFRESH_INTERVAL,
    ...DASHBOARD_CACHE,
  });

  const { data: jobsByOpeningReason, isLoading: jobsByOpeningReasonLoading } = useQuery<Array<{ openingReason: string; label: string; count: number; color: string }>>({
    queryKey: ["/api/dashboard/jobs-by-opening-reason", ...allFilters],
    queryFn: async () => {
      const res = await fetch(`/api/dashboard/jobs-by-opening-reason?${buildQueryParams()}`, { credentials: "include" });
      if (!res.ok) throw new Error('Failed to fetch jobs by opening reason');
      return await res.json();
    },
    refetchInterval: DASHBOARD_REFRESH_INTERVAL,
    ...DASHBOARD_CACHE,
  });

  const { data: recruitersMatrix, isLoading: recruitersMatrixLoading } = useQuery<{
    statuses: Array<{ key: string; label: string; color: string }>;
    recruiters: Array<{ recruiterId: string; recruiterName: string; statusCounts: Record<string, number>; withinSla: number; outsideSla: number; total: number }>;
  }>({
    queryKey: ["/api/dashboard/recruiters-status-matrix", ...allFilters],
    queryFn: async () => {
      const res = await fetch(`/api/dashboard/recruiters-status-matrix?${buildQueryParams()}`, { credentials: "include" });
      if (!res.ok) throw new Error('Failed to fetch recruiters status matrix');
      return await res.json();
    },
    refetchInterval: DASHBOARD_REFRESH_INTERVAL,
    ...DASHBOARD_CACHE,
  });

  const { data: jobsByCompany, isLoading: jobsByCompanyLoading } = useQuery<JobsByCompanyResponse>({
    queryKey: ["/api/dashboard/jobs-by-company", ...allFilters],
    queryFn: async () => {
      const res = await fetch(`/api/dashboard/jobs-by-company?${buildQueryParams()}`, { credentials: "include" });
      if (!res.ok) throw new Error('Failed to fetch jobs by company');
      return await res.json();
    },
    refetchInterval: DASHBOARD_REFRESH_INTERVAL,
    ...DASHBOARD_CACHE,
  });

  const { data: jobsSLA, isLoading: jobsSLALoading } = useQuery<JobsSLAResponse>({
    queryKey: ["/api/dashboard/jobs-sla", ...allFilters],
    queryFn: async () => {
      const res = await fetch(`/api/dashboard/jobs-sla?${buildQueryParams()}`, { credentials: "include" });
      if (!res.ok) throw new Error('Failed to fetch jobs SLA');
      return await res.json();
    },
    refetchInterval: DASHBOARD_REFRESH_INTERVAL,
    ...DASHBOARD_CACHE,
  });

  const { data: jobsProductivity, isLoading: jobsProductivityLoading } = useQuery<{ productive: number; unproductive: number; productiveValue: number; productiveJobValue: number }>({
    queryKey: ["/api/dashboard/jobs-productivity", ...allFilters],
    queryFn: async () => {
      const res = await fetch(`/api/dashboard/jobs-productivity?${buildQueryParams()}`, { credentials: "include" });
      if (!res.ok) throw new Error('Failed to fetch jobs productivity');
      return await res.json();
    },
    refetchInterval: DASHBOARD_REFRESH_INTERVAL,
    ...DASHBOARD_CACHE,
  });

  const evolutionQueryParams = useMemo(() => {
    const params = buildQueryParams();
    params.append('groupBy', evolutionGroupBy);
    params.append('period', evolutionPeriod);
    params.append('weeks', evolutionPeriod === 'monthly' ? '6' : '8');
    return params.toString();
  }, [evolutionGroupBy, evolutionPeriod, ...allFilters]);

  const { data: evolutionData, isLoading: evolutionLoading } = useQuery<{
    chartData: Array<Record<string, any>>;
    series: Array<{ key: string; color: string }>;
    groupBy: string;
    period: string;
  }>({
    queryKey: ["/api/dashboard/evolution", evolutionGroupBy, evolutionPeriod, ...allFilters],
    queryFn: async () => {
      const res = await fetch(`/api/dashboard/evolution?${evolutionQueryParams}`, { credentials: "include" });
      if (!res.ok) throw new Error('Failed to fetch evolution data');
      return await res.json();
    },
    refetchInterval: DASHBOARD_REFRESH_INTERVAL,
    ...DASHBOARD_CACHE,
  });

  const { data: jobsByPosition, isLoading: jobsByPositionLoading } = useQuery<{ workPosition: string; count: number }[]>({
    queryKey: ["/api/dashboard/jobs-by-work-position", ...allFilters],
    queryFn: async () => {
      const res = await fetch(`/api/dashboard/jobs-by-work-position?${buildQueryParams()}`, { credentials: "include" });
      if (!res.ok) throw new Error('Failed to fetch jobs by position');
      return await res.json();
    },
    refetchInterval: DASHBOARD_REFRESH_INTERVAL,
    ...DASHBOARD_CACHE,
  });


  const getInitials = (name: string) => {
    const parts = name.split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  const avatarColors = [
    'bg-blue-600',
    'bg-emerald-600',
    'bg-violet-600',
    'bg-orange-600',
    'bg-pink-600'
  ];

  return (
    <>
      <TopBar
        title="Dashboard"
        showCreateButton
        onCreateClick={() => setShowJobModal(true)}
        createButtonText="Nova Vaga"
        extraActions={
          <button
            onClick={() => window.open('/tv', '_blank')}
            className="h-9 w-9 flex items-center justify-center rounded-lg border border-border/60 bg-background hover:bg-muted/80 text-muted-foreground hover:text-foreground transition-all duration-200"
            title="Modo TV"
            data-testid="button-tv-mode"
          >
            <Monitor className="h-[18px] w-[18px]" />
          </button>
        }
      />

      <div className="space-y-4 pb-8">
        {/* Header com Filtros de Período */}
        <div className="flex items-center justify-end">
          <Button 
            variant={showFilters ? "default" : "outline"}
            size="sm" 
            className={`h-9 px-3 gap-1.5 rounded-xl font-semibold transition-all ${
              showFilters 
                ? "bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-md shadow-violet-500/30 border-0" 
                : "border-2 text-slate-700 dark:text-slate-300 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 dark:hover:bg-violet-900/20 dark:hover:text-violet-300"
            }`}
            onClick={() => setShowFilters(!showFilters)}
          >
            <Filter className="h-4 w-4" />
            Filtros
            {showFilters ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
        </div>

        {/* Painel de Filtros Expandível */}
        {showFilters && (
          <Card className="relative overflow-hidden border-t-4 border-t-violet-500 rounded-xl shadow-lg">
            <div className="absolute top-0 right-0 w-64 h-64 -mr-32 -mt-32 rounded-full bg-gradient-to-br from-violet-500/5 to-purple-500/5" />
            <CardContent className="pt-6 relative">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Filtro por Período */}
                <div className="group p-4 rounded-xl bg-gradient-to-br from-blue-50/50 to-indigo-50/50 dark:from-blue-950/20 dark:to-indigo-950/20 border border-blue-100/50 dark:border-blue-900/30 hover:border-blue-200 dark:hover:border-blue-800 transition-all">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-sm">
                      <Calendar className="h-4 w-4 text-white" />
                    </div>
                    <span className="text-sm font-semibold text-foreground">Período</span>
                  </div>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-between h-10 rounded-lg border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-700 bg-white dark:bg-slate-900 shadow-sm">
                        <span className="truncate text-sm">
                          {dateRange ? `${format(dateRange.from, "dd/MM/yyyy", { locale: ptBR })} - ${format(dateRange.to, "dd/MM/yyyy", { locale: ptBR })}` : "Todos os períodos"}
                        </span>
                        <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[320px] p-0 rounded-xl shadow-xl border-slate-200 dark:border-slate-700" align="start">
                      <div className="flex items-center justify-between border-b px-4 py-3 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/50 dark:to-indigo-950/50 rounded-t-xl">
                        <span className="text-sm font-semibold">Selecionar Período</span>
                        {dateRange && (
                          <Button variant="ghost" size="sm" className="h-7 px-3 text-xs text-blue-600 hover:text-blue-700 hover:bg-blue-100/50" onClick={() => setDateRange(null)}>
                            Limpar
                          </Button>
                        )}
                      </div>
                      <div className="p-4 space-y-4">
                        <div className="grid grid-cols-4 gap-2">
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="text-xs h-8"
                            onClick={() => setDateRange({ from: startOfMonth(new Date()), to: endOfMonth(new Date()) })}
                          >
                            Mês atual
                          </Button>
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="text-xs h-8"
                            onClick={() => setDateRange({ from: startOfMonth(subMonths(new Date(), 2)), to: endOfMonth(new Date()) })}
                          >
                            3 meses
                          </Button>
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="text-xs h-8"
                            onClick={() => setDateRange({ from: startOfMonth(subMonths(new Date(), 5)), to: endOfMonth(new Date()) })}
                          >
                            6 meses
                          </Button>
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="text-xs h-8"
                            onClick={() => setDateRange({ from: startOfMonth(subMonths(new Date(), 11)), to: endOfMonth(new Date()) })}
                          >
                            1 ano
                          </Button>
                        </div>
                        <div className="space-y-2">
                          <div className="flex items-center gap-3">
                            <label className="text-xs font-medium text-muted-foreground w-8">De</label>
                            <input
                              type="date"
                              data-testid="input-period-from"
                              className="flex-1 h-9 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                              value={dateRange ? format(dateRange.from, 'yyyy-MM-dd') : ''}
                              onChange={(e) => {
                                if (e.target.value) {
                                  const newFrom = parseISO(e.target.value);
                                  setDateRange(prev => prev ? { from: newFrom, to: newFrom > prev.to ? newFrom : prev.to } : { from: newFrom, to: endOfMonth(new Date()) });
                                }
                              }}
                            />
                          </div>
                          <div className="flex items-center gap-3">
                            <label className="text-xs font-medium text-muted-foreground w-8">Até</label>
                            <input
                              type="date"
                              data-testid="input-period-to"
                              className="flex-1 h-9 px-3 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                              value={dateRange ? format(dateRange.to, 'yyyy-MM-dd') : ''}
                              onChange={(e) => {
                                if (e.target.value) {
                                  const newTo = parseISO(e.target.value);
                                  setDateRange(prev => prev ? { from: newTo < prev.from ? newTo : prev.from, to: newTo } : { from: startOfMonth(subMonths(new Date(), 11)), to: newTo });
                                }
                              }}
                            />
                          </div>
                        </div>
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
                  </div>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-between h-10 rounded-lg border-slate-200 dark:border-slate-700 hover:border-amber-300 dark:hover:border-amber-700 bg-white dark:bg-slate-900 shadow-sm">
                        <span className="truncate text-sm">
                          {selectedCompanies.length === 0 ? "Todas as empresas" : `${selectedCompanies.length} selecionada(s)`}
                        </span>
                        <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[280px] p-0 rounded-xl shadow-xl border-slate-200 dark:border-slate-700" align="start">
                      <div className="flex items-center justify-between border-b px-4 py-3 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/50 dark:to-orange-950/50 rounded-t-xl">
                        <span className="text-sm font-semibold">Empresas</span>
                        {selectedCompanies.length > 0 && (
                          <Button variant="ghost" size="sm" className="h-7 px-3 text-xs text-amber-600 hover:text-amber-700 hover:bg-amber-100/50" onClick={() => setSelectedCompanies([])}>
                            Limpar
                          </Button>
                        )}
                      </div>
                      <div className="max-h-64 overflow-y-auto p-2">
                        {companies?.map((company) => (
                          <div
                            key={company.id}
                            className="flex items-center space-x-3 rounded-lg px-3 py-2 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer transition-colors"
                            onClick={() => setSelectedCompanies(prev => prev.includes(company.id) ? prev.filter(c => c !== company.id) : [...prev, company.id])}
                          >
                            <Checkbox checked={selectedCompanies.includes(company.id)} className="border-amber-300 data-[state=checked]:bg-amber-600 data-[state=checked]:border-amber-600" />
                            <span className="text-sm">{company.name}</span>
                          </div>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>

                {/* Filtro por Divisão */}
                <div className="group p-4 rounded-xl bg-gradient-to-br from-cyan-50/50 to-teal-50/50 dark:from-cyan-950/20 dark:to-teal-950/20 border border-cyan-100/50 dark:border-cyan-900/30 hover:border-cyan-200 dark:hover:border-cyan-800 transition-all">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500 to-teal-600 flex items-center justify-center shadow-sm">
                      <Briefcase className="h-4 w-4 text-white" />
                    </div>
                    <span className="text-sm font-semibold text-foreground">Divisão</span>
                  </div>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-between h-10 rounded-lg border-slate-200 dark:border-slate-700 hover:border-cyan-300 dark:hover:border-cyan-700 bg-white dark:bg-slate-900 shadow-sm">
                        <span className="truncate text-sm">
                          {selectedDivisions.length === 0 ? "Todas as divisões" : `${selectedDivisions.length} selecionada(s)`}
                        </span>
                        <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[240px] p-0 rounded-xl shadow-xl border-slate-200 dark:border-slate-700" align="start">
                      <div className="flex items-center justify-between border-b px-4 py-3 bg-gradient-to-r from-cyan-50 to-teal-50 dark:from-cyan-950/50 dark:to-teal-950/50 rounded-t-xl">
                        <span className="text-sm font-semibold">Divisões</span>
                        {selectedDivisions.length > 0 && (
                          <Button variant="ghost" size="sm" className="h-7 px-3 text-xs text-cyan-600 hover:text-cyan-700 hover:bg-cyan-100/50" onClick={() => setSelectedDivisions([])}>
                            Limpar
                          </Button>
                        )}
                      </div>
                      <div className="max-h-64 overflow-y-auto p-2">
                        {divisions.map((div: any) => (
                          <div
                            key={div.id}
                            className="flex items-center space-x-3 rounded-lg px-3 py-2 hover:bg-cyan-50 dark:hover:bg-cyan-950/30 cursor-pointer transition-colors"
                            onClick={() => setSelectedDivisions(prev => prev.includes(div.id) ? prev.filter(d => d !== div.id) : [...prev, div.id])}
                          >
                            <Checkbox checked={selectedDivisions.includes(div.id)} className="border-cyan-300 data-[state=checked]:bg-cyan-600 data-[state=checked]:border-cyan-600" />
                            <span className="text-sm">{div.name}</span>
                          </div>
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
                  </div>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-between h-10 rounded-lg border-slate-200 dark:border-slate-700 hover:border-violet-300 dark:hover:border-violet-700 bg-white dark:bg-slate-900 shadow-sm">
                        <span className="truncate text-sm">
                          {selectedRecruiters.length === 0 ? "Todos os recrutadores" : `${selectedRecruiters.length} selecionado(s)`}
                        </span>
                        <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[280px] p-0 rounded-xl shadow-xl border-slate-200 dark:border-slate-700" align="start">
                      <div className="flex items-center justify-between border-b px-4 py-3 bg-gradient-to-r from-violet-50 to-purple-50 dark:from-violet-950/50 dark:to-purple-950/50 rounded-t-xl">
                        <span className="text-sm font-semibold">Recrutadores</span>
                        {selectedRecruiters.length > 0 && (
                          <Button variant="ghost" size="sm" className="h-7 px-3 text-xs text-violet-600 hover:text-violet-700 hover:bg-violet-100/50" onClick={() => setSelectedRecruiters([])}>
                            Limpar
                          </Button>
                        )}
                      </div>
                      <div className="max-h-64 overflow-y-auto p-2">
                        {recruiters?.map((rec) => (
                          <div
                            key={rec.id}
                            className="flex items-center space-x-3 rounded-lg px-3 py-2 hover:bg-violet-50 dark:hover:bg-violet-950/30 cursor-pointer transition-colors"
                            onClick={() => setSelectedRecruiters(prev => prev.includes(rec.id) ? prev.filter(r => r !== rec.id) : [...prev, rec.id])}
                          >
                            <Checkbox checked={selectedRecruiters.includes(rec.id)} className="border-violet-300 data-[state=checked]:bg-violet-600 data-[state=checked]:border-violet-600" />
                            <span className="text-sm">{rec.firstName} {rec.lastName}</span>
                          </div>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>

                {/* Filtro por Tipo de Vaga */}
                <div className="group p-4 rounded-xl bg-gradient-to-br from-emerald-50/50 to-green-50/50 dark:from-emerald-950/20 dark:to-green-950/20 border border-emerald-100/50 dark:border-emerald-900/30 hover:border-emerald-200 dark:hover:border-emerald-800 transition-all">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 to-green-600 flex items-center justify-center shadow-sm">
                      <FileText className="h-4 w-4 text-white" />
                    </div>
                    <span className="text-sm font-semibold text-foreground">Tipo de Vaga</span>
                  </div>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-between h-10 rounded-lg border-slate-200 dark:border-slate-700 hover:border-emerald-300 dark:hover:border-emerald-700 bg-white dark:bg-slate-900 shadow-sm">
                        <span className="truncate text-sm">
                          {selectedJobTypes.length === 0 ? "Todos os tipos" : `${selectedJobTypes.length} selecionado(s)`}
                        </span>
                        <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[240px] p-0 rounded-xl shadow-xl border-slate-200 dark:border-slate-700" align="start">
                      <div className="flex items-center justify-between border-b px-4 py-3 bg-gradient-to-r from-emerald-50 to-green-50 dark:from-emerald-950/50 dark:to-green-950/50 rounded-t-xl">
                        <span className="text-sm font-semibold">Tipos</span>
                        {selectedJobTypes.length > 0 && (
                          <Button variant="ghost" size="sm" className="h-7 px-3 text-xs text-emerald-600 hover:text-emerald-700 hover:bg-emerald-100/50" onClick={() => setSelectedJobTypes([])}>
                            Limpar
                          </Button>
                        )}
                      </div>
                      <div className="max-h-64 overflow-y-auto p-2">
                        {jobTypes.map((type) => (
                          <div
                            key={type.value}
                            className="flex items-center space-x-3 rounded-lg px-3 py-2 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer transition-colors"
                            onClick={() => setSelectedJobTypes(prev => prev.includes(type.value) ? prev.filter(t => t !== type.value) : [...prev, type.value])}
                          >
                            <Checkbox checked={selectedJobTypes.includes(type.value)} className="border-emerald-300 data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600" />
                            <span className="text-sm">{type.label}</span>
                          </div>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>

                {/* Filtro por Motivo de Abertura */}
                <div className="group p-4 rounded-xl bg-gradient-to-br from-rose-50/50 to-pink-50/50 dark:from-rose-950/20 dark:to-pink-950/20 border border-rose-100/50 dark:border-rose-900/30 hover:border-rose-200 dark:hover:border-rose-800 transition-all">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-rose-500 to-pink-600 flex items-center justify-center shadow-sm">
                      <Tag className="h-4 w-4 text-white" />
                    </div>
                    <span className="text-sm font-semibold text-foreground">Motivo de Abertura</span>
                  </div>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-between h-10 rounded-lg border-slate-200 dark:border-slate-700 hover:border-rose-300 dark:hover:border-rose-700 bg-white dark:bg-slate-900 shadow-sm">
                        <span className="truncate text-sm">
                          {selectedOpeningReasons.length === 0 ? "Todos os motivos" : `${selectedOpeningReasons.length} selecionado(s)`}
                        </span>
                        <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[240px] p-0 rounded-xl shadow-xl border-slate-200 dark:border-slate-700" align="start">
                      <div className="flex items-center justify-between border-b px-4 py-3 bg-gradient-to-r from-rose-50 to-pink-50 dark:from-rose-950/50 dark:to-pink-950/50 rounded-t-xl">
                        <span className="text-sm font-semibold">Motivos</span>
                        {selectedOpeningReasons.length > 0 && (
                          <Button variant="ghost" size="sm" className="h-7 px-3 text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-100/50" onClick={() => setSelectedOpeningReasons([])}>
                            Limpar
                          </Button>
                        )}
                      </div>
                      <div className="max-h-64 overflow-y-auto p-2">
                        {openingReasons.map((reason) => (
                          <div
                            key={reason.value}
                            className="flex items-center space-x-3 rounded-lg px-3 py-2 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer transition-colors"
                            onClick={() => setSelectedOpeningReasons(prev => prev.includes(reason.value) ? prev.filter(r => r !== reason.value) : [...prev, reason.value])}
                          >
                            <Checkbox checked={selectedOpeningReasons.includes(reason.value)} className="border-rose-300 data-[state=checked]:bg-rose-600 data-[state=checked]:border-rose-600" />
                            <span className="text-sm">{reason.label}</span>
                          </div>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>

                {/* Filtro por Status */}
                <div className="group p-4 rounded-xl bg-gradient-to-br from-sky-50/50 to-blue-50/50 dark:from-sky-950/20 dark:to-blue-950/20 border border-sky-100/50 dark:border-sky-900/30 hover:border-sky-200 dark:hover:border-sky-800 transition-all">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center shadow-sm">
                      <CheckCircle className="h-4 w-4 text-white" />
                    </div>
                    <span className="text-sm font-semibold text-foreground">Status</span>
                  </div>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-between h-10 rounded-lg border-slate-200 dark:border-slate-700 hover:border-sky-300 dark:hover:border-sky-700 bg-white dark:bg-slate-900 shadow-sm">
                        <span className="truncate text-sm">
                          {selectedStatuses.length === 0 ? "Todos os status" : `${selectedStatuses.length} selecionado(s)`}
                        </span>
                        <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[240px] p-0 rounded-xl shadow-xl border-slate-200 dark:border-slate-700" align="start">
                      <div className="flex items-center justify-between border-b px-4 py-3 bg-gradient-to-r from-sky-50 to-blue-50 dark:from-sky-950/50 dark:to-blue-950/50 rounded-t-xl">
                        <span className="text-sm font-semibold">Status</span>
                        {selectedStatuses.length > 0 && (
                          <Button variant="ghost" size="sm" className="h-7 px-3 text-xs text-sky-600 hover:text-sky-700 hover:bg-sky-100/50" onClick={() => setSelectedStatuses([])}>
                            Limpar
                          </Button>
                        )}
                      </div>
                      <div className="max-h-64 overflow-y-auto p-2">
                        {jobStatuses.map((status: any) => (
                          <div
                            key={status.key}
                            className="flex items-center space-x-3 rounded-lg px-3 py-2 hover:bg-sky-50 dark:hover:bg-sky-950/30 cursor-pointer transition-colors"
                            onClick={() => setSelectedStatuses(prev => prev.includes(status.key) ? prev.filter(s => s !== status.key) : [...prev, status.key])}
                          >
                            <Checkbox checked={selectedStatuses.includes(status.key)} className="border-sky-300 data-[state=checked]:bg-sky-600 data-[state=checked]:border-sky-600" />
                            <span className="text-sm">{status.label}</span>
                          </div>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>

                {/* Filtro por Cliente */}
                <div className="group p-4 rounded-xl bg-gradient-to-br from-slate-50/50 to-gray-50/50 dark:from-slate-950/20 dark:to-gray-950/20 border border-slate-100/50 dark:border-slate-900/30 hover:border-slate-200 dark:hover:border-slate-800 transition-all">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-slate-500 to-gray-600 flex items-center justify-center shadow-sm">
                      <Layers className="h-4 w-4 text-white" />
                    </div>
                    <span className="text-sm font-semibold text-foreground">Cliente</span>
                  </div>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="w-full justify-between h-10 rounded-lg border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 bg-white dark:bg-slate-900 shadow-sm" data-testid="filter-client">
                        <span className="truncate text-sm">
                          {selectedClients.length === 0 ? "Todos os clientes" : `${selectedClients.length} selecionado(s)`}
                        </span>
                        <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[280px] p-0 rounded-xl shadow-xl border-slate-200 dark:border-slate-700" align="start">
                      <div className="flex items-center justify-between border-b px-4 py-3 bg-gradient-to-r from-slate-50 to-gray-50 dark:from-slate-950/50 dark:to-gray-950/50 rounded-t-xl">
                        <span className="text-sm font-semibold">Clientes</span>
                        {selectedClients.length > 0 && (
                          <Button variant="ghost" size="sm" className="h-7 px-3 text-xs text-slate-600 hover:text-slate-700 hover:bg-slate-100/50" onClick={() => setSelectedClients([])}>
                            Limpar
                          </Button>
                        )}
                      </div>
                      <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800">
                        <div className="relative">
                          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                          <Input
                            placeholder="Buscar cliente..."
                            value={clientSearch}
                            onChange={(e) => setClientSearch(e.target.value)}
                            className="h-8 pl-8 text-sm border-slate-200 dark:border-slate-700"
                            data-testid="filter-client-search"
                          />
                        </div>
                      </div>
                      <div className="max-h-64 overflow-y-auto p-2">
                        {clientsList
                          .filter((cl: any) => cl.name?.toLowerCase().includes(clientSearch.toLowerCase()))
                          .map((cl: any) => (
                          <div
                            key={cl.id}
                            className="flex items-center space-x-3 rounded-lg px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-950/30 cursor-pointer transition-colors"
                            onClick={() => setSelectedClients(prev => prev.includes(cl.id) ? prev.filter(c => c !== cl.id) : [...prev, cl.id])}
                            data-testid={`filter-client-option-${cl.id}`}
                          >
                            <Checkbox checked={selectedClients.includes(cl.id)} className="border-slate-300 data-[state=checked]:bg-slate-600 data-[state=checked]:border-slate-600" />
                            <span className="text-sm">{cl.name}</span>
                          </div>
                        ))}
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              {/* Botão Limpar Todos */}
              <div className="mt-6 pt-4 border-t border-slate-200/50 dark:border-slate-700/50 flex justify-end">
                <Button 
                  variant="outline" 
                  size="sm"
                  className="h-10 px-5 rounded-xl font-semibold border-2 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400 hover:bg-rose-600 hover:text-white dark:hover:bg-rose-700 dark:hover:text-white hover:border-rose-600 dark:hover:border-rose-700 transition-all shadow-sm"
                  onClick={() => {
                    setDateRange(null);
                    setSelectedCompanies([]);
                    setSelectedDivisions([]);
                    setSelectedRecruiters([]);
                    setSelectedJobTypes([]);
                    setSelectedOpeningReasons([]);
                    setSelectedStatuses([]);
                    setSelectedClients([]);
                  }}
                >
                  <X className="h-4 w-4 mr-2" />
                  Limpar Todos os Filtros
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 4 Cards Principais - Design Ultra Moderno com Animações */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {metricsLoading || jobsSLALoading ? (
            <>
              <div className="h-36 w-full rounded-3xl bg-gradient-to-br from-blue-500/10 to-cyan-500/5 animate-pulse" />
              <div className="h-36 w-full rounded-3xl bg-gradient-to-br from-violet-500/10 to-fuchsia-500/5 animate-pulse" />
              <div className="h-36 w-full rounded-3xl bg-gradient-to-br from-emerald-500/10 to-teal-500/5 animate-pulse" />
              <div className="h-36 w-full rounded-3xl bg-gradient-to-br from-rose-500/10 to-red-500/5 animate-pulse" />
            </>
          ) : (
            <>
              <ModernMetricCard
                title="VAGAS ABERTAS"
                value={metrics?.openJobsCurrentMonth || 0}
                subtitle="Novas este período"
                trend={{ value: "+12%", direction: "up" }}
                icon={Briefcase}
                color="blue"
                onClick={() => setLocation(buildJobsNavigationUrl({ active: 'true' }))}
                animationDelay={0}
              />
              
              <ModernMetricCard
                title="VAGAS ATIVAS"
                value={metrics?.activeJobs || 0}
                subtitle="Em andamento"
                trend={{ value: "Live", direction: "neutral" }}
                icon={Zap}
                color="violet"
                onClick={() => setLocation(buildJobsNavigationUrl({ active: 'true' }))}
                animationDelay={100}
              />
              
              <ModernMetricCard
                title="DENTRO DO SLA"
                value={jobsSLA?.withinSLA || 0}
                subtitle="Performance saudável"
                trend={{ value: "100%", direction: "up" }}
                icon={CheckCircle}
                color="emerald"
                onClick={() => setLocation(buildJobsNavigationUrl({ sla: 'within' }))}
                animationDelay={200}
              />
              
              <ModernMetricCard
                title="FORA DO SLA"
                value={jobsSLA?.outsideSLA || 0}
                subtitle={jobsSLA?.outsideSLA === 0 ? "Excelente!" : "Requer atenção"}
                trend={jobsSLA?.outsideSLA === 0 ? { value: "0%", direction: "neutral" } : { value: `${jobsSLA?.outsideSLA}`, direction: "down" }}
                icon={AlertTriangle}
                color="rose"
                onClick={() => setLocation(buildJobsNavigationUrl({ sla: 'outside' }))}
                animationDelay={300}
              />
            </>
          )}
        </div>

        {/* Status das Vagas */}
        <Card className="relative overflow-hidden border-l-4 border-l-blue-500 rounded-xl shadow-sm hover:shadow-md transition-shadow">
          <div className="absolute top-0 right-0 w-40 h-40 -mr-16 -mt-16 rounded-full bg-gradient-to-br from-blue-500/10 to-indigo-500/10" />
          <CardHeader className="pb-4 relative">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
                  <Layers className="h-5 w-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">Status das Vagas</CardTitle>
                  <p className="text-xs text-muted-foreground">Distribuição por status</p>
                </div>
              </div>
              <div className="text-right bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/40 dark:to-indigo-950/40 rounded-xl px-4 py-2 border border-blue-200/50 dark:border-blue-800/50">
                <p className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                  {jobsByStatus?.reduce((acc: number, curr: any) => acc + curr.count, 0) || 0}
                </p>
                <p className="text-xs text-muted-foreground font-medium">Total de vagas</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="relative">
            {jobsByStatusLoading ? (
              <div className="flex items-end justify-center gap-5 h-60">
                {[1,2,3,4,5,6].map(i => <Skeleton key={i} className="flex-1 h-32 rounded-2xl" />)}
              </div>
            ) : (
              <div>
                {(() => {
                  const statusData = jobsByStatus || [];
                  const maxCount = Math.max(...statusData.map((item: any) => item.count), 1);
                  const chartHeight = 180;
                  return (
                    <div className="flex items-end gap-2" style={{ minHeight: chartHeight + 50 }}>
                      {statusData.map((item: any, index: number) => {
                        const ratio = item.count / maxCount;
                        const barHeight = Math.max(ratio * chartHeight, 36);
                        return (
                          <div
                            key={index}
                            className="flex flex-col items-center cursor-pointer group flex-1 min-w-0"
                            onClick={() => item.statusKey && setLocation(buildJobsNavigationUrl({ status: item.statusKey }))}
                            data-testid={`status-bar-${item.statusKey || index}`}
                          >
                            <div
                              className="w-full max-w-[72px] mx-auto rounded-t-2xl rounded-b-lg transition-all duration-500 group-hover:brightness-110 group-hover:scale-[1.03] relative flex items-center justify-center overflow-hidden"
                              style={{
                                height: barHeight,
                                background: `linear-gradient(180deg, ${item.color} 0%, ${item.color}cc 100%)`,
                                boxShadow: `0 6px 20px ${item.color}35`,
                              }}
                            >
                              <div className="absolute inset-0 bg-gradient-to-b from-white/25 to-transparent" style={{ height: '40%' }} />
                              <span className="text-sm font-extrabold text-white drop-shadow-md relative z-10 tabular-nums">{item.count}</span>
                            </div>
                            <p className="mt-2 text-[10px] font-semibold text-muted-foreground text-center leading-tight w-full px-0.5 line-clamp-2">
                              {item.status}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Produtividade + Recrutadores */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Produtividade */}
          <Card className="relative overflow-hidden border-l-4 border-l-emerald-500 rounded-xl shadow-sm hover:shadow-md transition-shadow">
            <div className="absolute top-0 right-0 w-32 h-32 -mr-10 -mt-10 rounded-full bg-gradient-to-br from-emerald-500/10 to-teal-500/10" />
            <CardHeader className="pb-3 relative">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/20">
                  <Zap className="h-5 w-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">Produtividade</CardTitle>
                  <p className="text-xs text-muted-foreground">Vagas ativas sendo trabalhadas</p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="relative">
              {jobsProductivityLoading ? (
                <div className="space-y-4">
                  <Skeleton className="h-24 w-full rounded-xl" />
                  <div className="grid grid-cols-2 gap-4">
                    <Skeleton className="h-20 w-full rounded-xl" />
                    <Skeleton className="h-20 w-full rounded-xl" />
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div 
                    className="group cursor-pointer rounded-xl p-5 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/40 border border-emerald-200/50 dark:border-emerald-800/50 hover:border-emerald-300 dark:hover:border-emerald-700 transition-all hover:shadow-md"
                    onClick={() => setLocation(buildJobsNavigationUrl({ productivity: 'productive' }))}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider mb-2">Valor Produtivo</p>
                        <p className="text-3xl font-bold bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent">
                          {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(jobsProductivity?.productiveValue || 0)}
                        </p>
                      </div>
                      <div className="w-14 h-14 rounded-full bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center shadow-lg shadow-emerald-500/30 group-hover:scale-110 transition-transform">
                        <TrendingUp className="h-7 w-7 text-white" />
                      </div>
                    </div>
                    <p className="text-sm text-emerald-600/80 dark:text-emerald-400/80 mt-3 font-medium">
                      {jobsProductivity?.productive || 0} vagas produtivas
                    </p>
                  </div>

                  <div 
                    className="cursor-pointer rounded-xl p-4 bg-rose-50 dark:bg-rose-950/30 border border-rose-200/50 dark:border-rose-800/50 hover:border-rose-300 dark:hover:border-rose-700 transition-all hover:shadow-sm"
                    onClick={() => setLocation(buildJobsNavigationUrl({ productivity: 'unproductive' }))}
                  >
                    <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 uppercase tracking-wider mb-1">Improdutivas</p>
                    <p className="text-2xl font-bold text-rose-600 dark:text-rose-400">{jobsProductivity?.unproductive || 0}</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Motivo de Abertura da Vaga - Gráfico Rosca */}
          <Card className="relative overflow-hidden border-l-4 border-l-purple-500 rounded-xl shadow-sm hover:shadow-md transition-shadow">
            <div className="absolute top-0 right-0 w-32 h-32 -mr-10 -mt-10 rounded-full bg-gradient-to-br from-purple-500/10 to-indigo-500/10" />
            <CardHeader className="pb-3 relative">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-purple-500/20">
                  <FileText className="h-5 w-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">Motivo de Abertura</CardTitle>
                  <p className="text-xs text-muted-foreground">Distribuição por tipo de abertura</p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="relative">
              {jobsByOpeningReasonLoading ? (
                <div className="flex justify-center py-8">
                  <Skeleton className="w-40 h-40 rounded-full" />
                </div>
              ) : !jobsByOpeningReason || jobsByOpeningReason.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground">
                  <p>Nenhum dado disponível</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-6">
                  <DonutChart
                    data={jobsByOpeningReason.map(item => ({
                      label: item.label,
                      value: item.count,
                      color: item.color
                    }))}
                    centerValue={jobsByOpeningReason.reduce((acc, item) => acc + item.count, 0)}
                    centerLabel="Vagas"
                    size={160}
                  />
                  <div className="w-full space-y-2">
                    {jobsByOpeningReason.map((item, index) => {
                      const total = jobsByOpeningReason.reduce((acc, i) => acc + i.count, 0);
                      const percentage = total > 0 ? (item.count / total) * 100 : 0;
                      return (
                        <div 
                          key={index}
                          className="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-muted/50 cursor-pointer transition-colors group"
                          onClick={() => setLocation(buildJobsNavigationUrl({ openingReason: item.openingReason }))}
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-3 h-3 rounded-full shadow-sm" style={{ backgroundColor: item.color }} />
                            <span className="text-sm font-medium text-foreground">{item.label}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold" style={{ color: item.color }}>{item.count}</span>
                            <span className="text-xs text-muted-foreground bg-muted/50 px-2 py-0.5 rounded-full">{percentage.toFixed(0)}%</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Gráfico de Evolução */}
        <Card className="relative overflow-hidden border-l-4 border-l-indigo-500 rounded-xl shadow-sm hover:shadow-md transition-shadow" data-testid="card-evolution">
          <div className="absolute top-0 right-0 w-32 h-32 -mr-10 -mt-10 rounded-full bg-gradient-to-br from-indigo-500/10 to-blue-500/10" />
          <CardHeader className="pb-3 relative">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
                  <BarChart3 className="h-5 w-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">Evolução do Recrutamento</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    {evolutionPeriod === 'weekly' ? 'Visão semanal' : 'Visão mensal'} por {evolutionGroupBy === 'status' ? 'status' : evolutionGroupBy === 'division' ? 'divisão' : 'recrutadora'}
                  </p>
                </div>
              </div>
              <div className="flex gap-2 flex-wrap">
                <div className="flex rounded-lg border overflow-hidden" data-testid="evolution-period-toggle">
                  <button
                    className={`px-3 py-1.5 text-xs font-medium transition-colors ${evolutionPeriod === 'weekly' ? 'bg-indigo-500 text-white' : 'bg-background text-muted-foreground hover:bg-muted'}`}
                    onClick={() => setEvolutionPeriod('weekly')}
                    data-testid="button-period-weekly"
                  >
                    Semanal
                  </button>
                  <button
                    className={`px-3 py-1.5 text-xs font-medium transition-colors ${evolutionPeriod === 'monthly' ? 'bg-indigo-500 text-white' : 'bg-background text-muted-foreground hover:bg-muted'}`}
                    onClick={() => setEvolutionPeriod('monthly')}
                    data-testid="button-period-monthly"
                  >
                    Mensal
                  </button>
                </div>
                <div className="flex rounded-lg border overflow-hidden" data-testid="evolution-groupby-toggle">
                  <button
                    className={`px-3 py-1.5 text-xs font-medium transition-colors ${evolutionGroupBy === 'status' ? 'bg-indigo-500 text-white' : 'bg-background text-muted-foreground hover:bg-muted'}`}
                    onClick={() => setEvolutionGroupBy('status')}
                    data-testid="button-groupby-status"
                  >
                    Status
                  </button>
                  <button
                    className={`px-3 py-1.5 text-xs font-medium transition-colors ${evolutionGroupBy === 'division' ? 'bg-indigo-500 text-white' : 'bg-background text-muted-foreground hover:bg-muted'}`}
                    onClick={() => setEvolutionGroupBy('division')}
                    data-testid="button-groupby-division"
                  >
                    Divisão
                  </button>
                  <button
                    className={`px-3 py-1.5 text-xs font-medium transition-colors ${evolutionGroupBy === 'recruiter' ? 'bg-indigo-500 text-white' : 'bg-background text-muted-foreground hover:bg-muted'}`}
                    onClick={() => setEvolutionGroupBy('recruiter')}
                    data-testid="button-groupby-recruiter"
                  >
                    Recrutadora
                  </button>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="relative">
            {evolutionLoading ? (
              <div className="h-[350px] flex items-center justify-center">
                <Skeleton className="h-[300px] w-full rounded-xl" />
              </div>
            ) : !evolutionData || evolutionData.chartData.length === 0 || evolutionData.series.length === 0 ? (
              <div className="h-[350px] flex items-center justify-center text-muted-foreground">
                <p>Sem dados de evolução disponíveis para o período selecionado</p>
              </div>
            ) : (
              <div className="h-[350px]" data-testid="chart-evolution">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={evolutionData.chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis
                      dataKey="period"
                      tick={{ fontSize: 11 }}
                      tickLine={false}
                      axisLine={{ stroke: '#e5e7eb' }}
                    />
                    <YAxis
                      tick={{ fontSize: 11 }}
                      tickLine={false}
                      axisLine={{ stroke: '#e5e7eb' }}
                      allowDecimals={false}
                    />
                    <RechartsTooltip
                      contentStyle={{ borderRadius: 12, border: '1px solid #e5e7eb', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                      labelStyle={{ fontWeight: 600, marginBottom: 4 }}
                    />
                    <Legend
                      wrapperStyle={{ paddingTop: 16, fontSize: 12 }}
                      iconType="circle"
                      iconSize={8}
                    />
                    {evolutionData.series.map((s) => (
                      <Line
                        key={s.key}
                        type="monotone"
                        dataKey={s.key}
                        stroke={s.color}
                        strokeWidth={2}
                        dot={{ r: 4, fill: s.color }}
                        activeDot={{ r: 6 }}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Empresas + Cargos */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Empresas com mais Demandas */}
          <Card className="relative overflow-hidden border-l-4 border-l-amber-500 rounded-xl shadow-sm hover:shadow-md transition-shadow">
            <div className="absolute top-0 right-0 w-32 h-32 -mr-10 -mt-10 rounded-full bg-gradient-to-br from-amber-500/10 to-orange-500/10" />
            <CardHeader className="pb-3 relative">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-500/20">
                  <Building2 className="h-5 w-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">Empresas com mais Demandas</CardTitle>
                  <p className="text-xs text-muted-foreground">Top 5 por volume de vagas</p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="relative">
              {jobsByCompanyLoading ? (
                <div className="space-y-3">
                  {[1,2,3,4,5].map(i => <Skeleton key={i} className="h-14 w-full rounded-xl" />)}
                </div>
              ) : !jobsByCompany || jobsByCompany.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground">
                  <p>Nenhum dado disponível</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {jobsByCompany?.slice(0, 5).map((item, index) => {
                    const maxCount = Math.max(...(jobsByCompany?.map(c => c.count) || [1]));
                    const percentage = (item.count / maxCount) * 100;
                    return (
                      <div 
                        key={index}
                        className="group flex items-center gap-3 py-3 px-4 rounded-xl bg-muted/30 hover:bg-muted/60 transition-all cursor-pointer border border-transparent hover:border-amber-200 dark:hover:border-amber-800"
                        onClick={() => setLocation(buildJobsNavigationUrl({ companyId: item.companyId }))}
                      >
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-900/50 dark:to-orange-900/50 flex items-center justify-center group-hover:scale-105 transition-transform">
                          <Building2 className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-foreground truncate">{item.companyName}</p>
                          <div className="mt-1 h-1.5 bg-muted rounded-full overflow-hidden">
                            <div 
                              className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all duration-700"
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-bold text-amber-600 dark:text-amber-400">{item.count}</p>
                          <p className="text-xs text-muted-foreground">vagas</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Cargos Mais Requisitados */}
          <Card className="relative overflow-hidden border-l-4 border-l-cyan-500 rounded-xl shadow-sm hover:shadow-md transition-shadow">
            <div className="absolute top-0 right-0 w-32 h-32 -mr-10 -mt-10 rounded-full bg-gradient-to-br from-cyan-500/10 to-blue-500/10" />
            <CardHeader className="pb-3 relative">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
                  <Briefcase className="h-5 w-5 text-white" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">Cargos Mais Requisitados</CardTitle>
                  <p className="text-xs text-muted-foreground">Top 5 funções mais solicitadas</p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="relative">
              {jobsByPositionLoading ? (
                <div className="space-y-3">
                  {[1,2,3,4,5].map(i => <Skeleton key={i} className="h-14 w-full rounded-xl" />)}
                </div>
              ) : !jobsByPosition || jobsByPosition.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground">
                  <p>Nenhum dado disponível</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {jobsByPosition?.slice(0, 5).map((item, index) => {
                    const maxCount = Math.max(...(jobsByPosition?.map(c => c.count) || [1]));
                    const percentage = (item.count / maxCount) * 100;
                    return (
                      <div 
                        key={index}
                        className="group flex items-center gap-3 py-3 px-4 rounded-xl bg-muted/30 hover:bg-muted/60 transition-all cursor-pointer border border-transparent hover:border-cyan-200 dark:hover:border-cyan-800"
                        onClick={() => setLocation(buildJobsNavigationUrl({ workPosition: item.workPosition }))}
                      >
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-100 to-blue-100 dark:from-cyan-900/50 dark:to-blue-900/50 flex items-center justify-center group-hover:scale-105 transition-transform">
                          <span className="text-lg font-bold text-cyan-600 dark:text-cyan-400">#{index + 1}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-foreground truncate">{item.workPosition}</p>
                          <div className="mt-1 h-1.5 bg-muted rounded-full overflow-hidden">
                            <div 
                              className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-blue-500 transition-all duration-700"
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-bold text-cyan-600 dark:text-cyan-400">{item.count}</p>
                          <p className="text-xs text-muted-foreground">vagas</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Tabela de Recrutadoras por Status */}
        <Card className="relative overflow-hidden border-l-4 border-l-violet-500 rounded-xl shadow-sm hover:shadow-md transition-shadow">
          <div className="absolute top-0 right-0 w-32 h-32 -mr-10 -mt-10 rounded-full bg-gradient-to-br from-violet-500/10 to-purple-500/10" />
          <CardHeader className="pb-3 relative">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-lg shadow-violet-500/20">
                <Users className="h-5 w-5 text-white" />
              </div>
              <div>
                <CardTitle className="text-base font-semibold">Recrutadoras por Status</CardTitle>
                <p className="text-xs text-muted-foreground">Todas as recrutadoras com vagas por status</p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="relative">
            {recruitersMatrixLoading ? (
              <div className="space-y-3">
                {[1,2,3,4,5].map(i => <Skeleton key={i} className="h-10 w-full rounded-xl" />)}
              </div>
            ) : !recruitersMatrix || recruitersMatrix.recruiters.length === 0 ? (
              <div className="py-8 text-center text-muted-foreground">
                <p>Nenhum dado disponível</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-muted">
                      <th className="text-left py-3 px-2 font-semibold text-foreground sticky left-0 bg-card z-10">Recrutadora</th>
                      {recruitersMatrix.statuses.map((status) => (
                        <th 
                          key={status.key} 
                          className="text-center py-3 px-2 font-medium text-xs whitespace-nowrap"
                          style={{ color: status.color }}
                        >
                          {status.label}
                        </th>
                      ))}
                      <th className="text-center py-3 px-2 font-medium text-xs whitespace-nowrap text-emerald-600">Concluída no Prazo</th>
                      <th className="text-center py-3 px-2 font-medium text-xs whitespace-nowrap text-red-500">Fora do Prazo</th>
                      <th className="text-center py-3 px-2 font-semibold text-foreground">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recruitersMatrix.recruiters.map((recruiter, idx) => (
                      <tr 
                        key={recruiter.recruiterId} 
                        className={`border-b border-muted/50 hover:bg-muted/30 cursor-pointer transition-colors ${idx % 2 === 0 ? 'bg-muted/10' : ''}`}
                        onClick={() => setLocation(buildJobsNavigationUrl({ recruiterId: recruiter.recruiterId }))}
                      >
                        <td className="py-2 px-2 font-medium text-foreground sticky left-0 bg-card z-10 whitespace-nowrap">
                          {recruiter.recruiterName}
                        </td>
                        {recruitersMatrix.statuses.map((status) => (
                          <td 
                            key={status.key} 
                            className="text-center py-2 px-2"
                          >
                            <span 
                              className={`inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 rounded-full text-xs font-medium ${
                                recruiter.statusCounts[status.key] > 0 
                                  ? 'text-white' 
                                  : 'text-muted-foreground bg-muted/50'
                              }`}
                              style={recruiter.statusCounts[status.key] > 0 ? { backgroundColor: status.color } : {}}
                            >
                              {recruiter.statusCounts[status.key] || 0}
                            </span>
                          </td>
                        ))}
                        <td className="text-center py-2 px-2">
                          <span className={`inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 rounded-full text-xs font-medium ${
                            recruiter.withinSla > 0 ? 'bg-emerald-500 text-white' : 'text-muted-foreground bg-muted/50'
                          }`}>
                            {recruiter.withinSla || 0}
                          </span>
                        </td>
                        <td className="text-center py-2 px-2">
                          <span className={`inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 rounded-full text-xs font-medium ${
                            recruiter.outsideSla > 0 ? 'bg-red-500 text-white' : 'text-muted-foreground bg-muted/50'
                          }`}>
                            {recruiter.outsideSla || 0}
                          </span>
                        </td>
                        <td className="text-center py-2 px-2">
                          <span className="inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 rounded-full text-xs font-bold bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-300">
                            {recruiter.total}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <JobModal
        isOpen={showJobModal}
        onClose={() => setShowJobModal(false)}
      />
      
      <JobDetailsModal
        isOpen={showDetailsModal}
        jobId={detailsJobId}
        onClose={() => {
          setShowDetailsModal(false);
          setDetailsJobId(undefined);
        }}
      />
    </>
  );
}
