import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Search,
  MapPin,
  Building2,
  Briefcase,
  Clock,
  ChevronLeft,
  ChevronRight,
  Utensils,
  Bus,
  Heart,
  Coffee,
  Filter,
  X,
  Users,
  Globe,
} from "lucide-react";

const CONTRACT_TYPE_LABELS: Record<string, string> = {
  clt: "CLT",
  pj: "PJ",
  freelancer: "Freelancer",
  estagio: "Estagio",
  temporario: "Temporario",
  intermitente: "Intermitente",
  aprendiz: "Aprendiz",
};

const BRAZILIAN_STATES = [
  "AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG",
  "PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO",
];

interface PublicJob {
  id: string;
  jobCode: string | null;
  title: string | null;
  description: string | null;
  city: string | null;
  state: string | null;
  contractType: string | null;
  salaryMin: string | null;
  bonus: string | null;
  vacancyQuantity: number | null;
  workHours: string | null;
  experienceTime: string | null;
  hasMealVoucher: boolean | null;
  hasFoodVoucher: boolean | null;
  hasTransportVoucher: boolean | null;
  hasHealthInsurance: boolean | null;
  publishedAt: string | null;
  companyName: string | null;
  companyLogo: string | null;
  professionName: string | null;
  professionCategory: string | null;
}

interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface StatsData {
  openJobs: number;
  companies: number;
  cities: number;
}

function formatSalary(value: string | null): string {
  if (!value) return "";
  const num = parseFloat(value);
  if (isNaN(num)) return "";
  return num.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatDate(date: string | null): string {
  if (!date) return "";
  const d = new Date(date);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return "Hoje";
  if (diffDays === 1) return "Ontem";
  if (diffDays < 7) return `${diffDays} dias atras`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} sem. atras`;
  return d.toLocaleDateString("pt-BR");
}

export default function PublicPortal() {
  const [, navigate] = useLocation();
  const [searchTerm, setSearchTerm] = useState("");
  const [cityFilter, setCityFilter] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [contractTypeFilter, setContractTypeFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const [jobs, setJobs] = useState<PublicJob[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo | null>(null);
  const [stats, setStats] = useState<StatsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingStats, setIsLoadingStats] = useState(true);

  const [searchInput, setSearchInput] = useState("");
  const [cityInput, setCityInput] = useState("");

  useEffect(() => {
    document.title = "Portal de Vagas | GoVagas";
    const meta = document.querySelector('meta[name="description"]');
    if (meta) {
      meta.setAttribute("content", "Encontre as melhores oportunidades de emprego. Vagas em diversas cidades e areas de atuacao.");
    } else {
      const newMeta = document.createElement("meta");
      newMeta.name = "description";
      newMeta.content = "Encontre as melhores oportunidades de emprego. Vagas em diversas cidades e areas de atuacao.";
      document.head.appendChild(newMeta);
    }
  }, []);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await fetch("/api/public/stats");
        if (res.ok) {
          setStats(await res.json());
        }
      } catch { /* ignore */ }
      setIsLoadingStats(false);
    };
    fetchStats();
  }, []);

  useEffect(() => {
    const fetchJobs = async () => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("page", String(currentPage));
        params.set("limit", "12");
        if (searchTerm) params.set("search", searchTerm);
        if (cityFilter) params.set("city", cityFilter);
        if (stateFilter) params.set("state", stateFilter);
        if (contractTypeFilter) params.set("contractType", contractTypeFilter);

        const res = await fetch(`/api/public/jobs?${params.toString()}`);
        if (res.ok) {
          const data = await res.json();
          setJobs(data.jobs || []);
          setPagination(data.pagination || null);
        }
      } catch { /* ignore */ }
      setIsLoading(false);
    };
    fetchJobs();
  }, [currentPage, searchTerm, cityFilter, stateFilter, contractTypeFilter]);

  const handleSearch = () => {
    setSearchTerm(searchInput);
    setCityFilter(cityInput);
    setCurrentPage(1);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSearch();
  };

  const clearFilters = () => {
    setSearchTerm("");
    setCityFilter("");
    setStateFilter("");
    setContractTypeFilter("");
    setSearchInput("");
    setCityInput("");
    setCurrentPage(1);
  };

  const hasActiveFilters = searchTerm || cityFilter || stateFilter || contractTypeFilter;

  const benefitIcons = (job: PublicJob) => {
    const items = [];
    if (job.hasMealVoucher) items.push({ icon: Utensils, label: "Vale Refeicao" });
    if (job.hasFoodVoucher) items.push({ icon: Coffee, label: "Vale Alimentacao" });
    if (job.hasTransportVoucher) items.push({ icon: Bus, label: "Vale Transporte" });
    if (job.hasHealthInsurance) items.push({ icon: Heart, label: "Plano de Saude" });
    return items;
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 border-b bg-white dark:bg-slate-900 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 h-14">
          <div
            className="flex items-center gap-2 cursor-pointer"
            onClick={() => navigate("/portal")}
            data-testid="link-portal-home"
          >
            <div className="w-8 h-8 rounded-md bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center">
              <Briefcase className="h-4 w-4 text-white" />
            </div>
            <span className="font-bold text-lg text-foreground hidden sm:inline">GoVagas</span>
          </div>
          <nav className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("/login")}
              data-testid="link-login"
            >
              Entrar
            </Button>
          </nav>
        </div>
      </header>

      <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950">
        <div className="absolute inset-0">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl" />
          <div className="absolute bottom-0 right-1/4 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-blue-500/5 rounded-full blur-3xl" />
        </div>
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
          <div className="text-center mb-8 sm:mb-10">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white tracking-tight mb-3">
              Encontre sua proxima oportunidade
            </h1>
            <p className="text-base sm:text-lg text-blue-200/70 max-w-2xl mx-auto">
              Vagas abertas nas melhores empresas. Candidate-se agora mesmo.
            </p>
          </div>

          <div className="max-w-3xl mx-auto">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Cargo, profissao ou palavra-chave..."
                  value={searchInput}
                  onChange={e => setSearchInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="pl-10 h-12 bg-white dark:bg-slate-800 border-0 shadow-lg text-base"
                  data-testid="input-search-keyword"
                />
              </div>
              <div className="sm:w-48 relative">
                <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground z-10" />
                <Input
                  placeholder="Cidade..."
                  value={cityInput}
                  onChange={e => setCityInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="pl-10 h-12 bg-white dark:bg-slate-800 border-0 shadow-lg text-base"
                  data-testid="input-search-city"
                />
              </div>
              <Button
                onClick={handleSearch}
                className="h-12 px-6 bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white border-0 shadow-lg shadow-blue-500/25 text-base font-medium"
                data-testid="button-search"
              >
                <Search className="h-4 w-4 mr-2 sm:mr-0 lg:mr-2" />
                <span className="sm:hidden lg:inline">Buscar</span>
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-center gap-6 sm:gap-10 mt-8 sm:mt-10">
            {isLoadingStats ? (
              <>
                <Skeleton className="h-12 w-24 bg-white/10 rounded-md" />
                <Skeleton className="h-12 w-24 bg-white/10 rounded-md" />
                <Skeleton className="h-12 w-24 bg-white/10 rounded-md" />
              </>
            ) : (
              <>
                <div className="text-center" data-testid="stat-open-jobs">
                  <div className="flex items-center justify-center gap-1.5 mb-1">
                    <Briefcase className="h-4 w-4 text-blue-300/70" />
                    <span className="text-2xl sm:text-3xl font-bold text-white">{stats?.openJobs || 0}</span>
                  </div>
                  <span className="text-xs text-blue-300/60 uppercase tracking-wider font-medium">Vagas Abertas</span>
                </div>
                <div className="w-px h-8 bg-white/10" />
                <div className="text-center" data-testid="stat-companies">
                  <div className="flex items-center justify-center gap-1.5 mb-1">
                    <Building2 className="h-4 w-4 text-blue-300/70" />
                    <span className="text-2xl sm:text-3xl font-bold text-white">{stats?.companies || 0}</span>
                  </div>
                  <span className="text-xs text-blue-300/60 uppercase tracking-wider font-medium">Empresas</span>
                </div>
                <div className="w-px h-8 bg-white/10" />
                <div className="text-center" data-testid="stat-cities">
                  <div className="flex items-center justify-center gap-1.5 mb-1">
                    <Globe className="h-4 w-4 text-blue-300/70" />
                    <span className="text-2xl sm:text-3xl font-bold text-white">{stats?.cities || 0}</span>
                  </div>
                  <span className="text-xs text-blue-300/60 uppercase tracking-wider font-medium">Cidades</span>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="flex flex-col lg:flex-row gap-6">
          <aside className="hidden lg:block w-64 flex-shrink-0">
            <div className="sticky top-20">
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-semibold flex items-center gap-2">
                      <Filter className="h-3.5 w-3.5" />
                      Filtros
                    </h3>
                    {hasActiveFilters && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={clearFilters}
                        className="text-xs text-muted-foreground"
                        data-testid="button-clear-filters"
                      >
                        <X className="h-3 w-3 mr-1" />
                        Limpar
                      </Button>
                    )}
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Estado</label>
                      <Select
                        value={stateFilter}
                        onValueChange={v => { setStateFilter(v === "__all__" ? "" : v); setCurrentPage(1); }}
                      >
                        <SelectTrigger className="h-9 text-xs" data-testid="select-state">
                          <SelectValue placeholder="Todos os estados" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__all__">Todos os estados</SelectItem>
                          {BRAZILIAN_STATES.map(s => (
                            <SelectItem key={s} value={s}>{s}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Tipo de Contrato</label>
                      <Select
                        value={contractTypeFilter}
                        onValueChange={v => { setContractTypeFilter(v === "__all__" ? "" : v); setCurrentPage(1); }}
                      >
                        <SelectTrigger className="h-9 text-xs" data-testid="select-contract-type">
                          <SelectValue placeholder="Todos os tipos" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__all__">Todos os tipos</SelectItem>
                          {Object.entries(CONTRACT_TYPE_LABELS).map(([key, label]) => (
                            <SelectItem key={key} value={key}>{label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </aside>

          <div className="lg:hidden mb-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowMobileFilters(!showMobileFilters)}
              className="w-full justify-between"
              data-testid="button-mobile-filters"
            >
              <span className="flex items-center gap-2">
                <Filter className="h-3.5 w-3.5" />
                Filtros
                {hasActiveFilters && (
                  <Badge variant="secondary" className="text-[10px]">Ativo</Badge>
                )}
              </span>
              <ChevronRight className={`h-4 w-4 transition-transform ${showMobileFilters ? "rotate-90" : ""}`} />
            </Button>
            {showMobileFilters && (
              <Card className="mt-2">
                <CardContent className="p-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Estado</label>
                      <Select
                        value={stateFilter}
                        onValueChange={v => { setStateFilter(v === "__all__" ? "" : v); setCurrentPage(1); }}
                      >
                        <SelectTrigger className="h-9 text-xs" data-testid="select-state-mobile">
                          <SelectValue placeholder="Todos" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__all__">Todos</SelectItem>
                          {BRAZILIAN_STATES.map(s => (
                            <SelectItem key={s} value={s}>{s}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Contrato</label>
                      <Select
                        value={contractTypeFilter}
                        onValueChange={v => { setContractTypeFilter(v === "__all__" ? "" : v); setCurrentPage(1); }}
                      >
                        <SelectTrigger className="h-9 text-xs" data-testid="select-contract-mobile">
                          <SelectValue placeholder="Todos" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__all__">Todos</SelectItem>
                          {Object.entries(CONTRACT_TYPE_LABELS).map(([key, label]) => (
                            <SelectItem key={key} value={key}>{label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  {hasActiveFilters && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={clearFilters}
                      className="w-full mt-3 text-xs text-muted-foreground"
                      data-testid="button-clear-filters-mobile"
                    >
                      <X className="h-3 w-3 mr-1" />
                      Limpar filtros
                    </Button>
                  )}
                </CardContent>
              </Card>
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-4 mb-4 flex-wrap">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-foreground" data-testid="text-results-title">
                  {isLoading ? "Buscando vagas..." : `${pagination?.total || 0} vagas encontradas`}
                </h2>
                {hasActiveFilters && (
                  <Badge variant="outline" className="text-[10px]" data-testid="badge-filters-active">Filtros ativos</Badge>
                )}
              </div>
            </div>

            {isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Card key={i}>
                    <CardContent className="p-4 space-y-3">
                      <Skeleton className="h-5 w-3/4" />
                      <Skeleton className="h-4 w-1/2" />
                      <Skeleton className="h-4 w-2/3" />
                      <div className="flex gap-2">
                        <Skeleton className="h-5 w-12 rounded-full" />
                        <Skeleton className="h-5 w-16 rounded-full" />
                      </div>
                      <Skeleton className="h-8 w-full" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : jobs.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center" data-testid="empty-jobs-state">
                <div className="w-20 h-20 rounded-2xl bg-muted/50 flex items-center justify-center mb-4">
                  <Briefcase className="h-10 w-10 text-muted-foreground/40" />
                </div>
                <h3 className="text-lg font-semibold mb-2">Nenhuma vaga encontrada</h3>
                <p className="text-sm text-muted-foreground max-w-sm mb-4">
                  Tente ajustar os filtros ou buscar por outros termos.
                </p>
                {hasActiveFilters && (
                  <Button variant="outline" size="sm" onClick={clearFilters} data-testid="button-clear-empty">
                    <X className="h-3.5 w-3.5 mr-1.5" />
                    Limpar filtros
                  </Button>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {jobs.map(job => {
                    const benefits = benefitIcons(job);
                    return (
                      <Card
                        key={job.id}
                        className="hover-elevate cursor-pointer transition-all group"
                        onClick={() => navigate(`/portal/vaga/${job.id}`)}
                        data-testid={`card-job-${job.id}`}
                      >
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <div className="min-w-0">
                              <h3 className="font-semibold text-sm leading-tight line-clamp-2 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" data-testid={`text-job-title-${job.id}`}>
                                {job.professionName || job.title || "Vaga"}
                              </h3>
                              {job.companyName && (
                                <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
                                  <Building2 className="h-3 w-3 flex-shrink-0" />
                                  <span className="truncate" data-testid={`text-job-company-${job.id}`}>{job.companyName}</span>
                                </div>
                              )}
                            </div>
                            {job.contractType && (
                              <Badge variant="secondary" className="text-[10px] flex-shrink-0" data-testid={`badge-contract-${job.id}`}>
                                {CONTRACT_TYPE_LABELS[job.contractType] || job.contractType}
                              </Badge>
                            )}
                          </div>

                          {(job.city || job.state) && (
                            <div className="flex items-center gap-1 text-xs text-muted-foreground mb-2">
                              <MapPin className="h-3 w-3 flex-shrink-0" />
                              <span data-testid={`text-job-location-${job.id}`}>
                                {[job.city, job.state].filter(Boolean).join(", ")}
                              </span>
                            </div>
                          )}

                          {job.salaryMin && (
                            <div className="text-sm font-semibold text-blue-600 dark:text-blue-400 mb-2" data-testid={`text-job-salary-${job.id}`}>
                              {formatSalary(job.salaryMin)}
                              {job.bonus && <span className="text-xs font-normal text-muted-foreground ml-1">+ bonus</span>}
                            </div>
                          )}

                          {benefits.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mb-3">
                              {benefits.map(({ icon: Icon, label }) => (
                                <div
                                  key={label}
                                  className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-muted/50 text-[10px] text-muted-foreground"
                                  title={label}
                                >
                                  <Icon className="h-2.5 w-2.5" />
                                  <span className="hidden sm:inline">{label}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="flex items-center justify-between pt-2 border-t border-border/50">
                            {job.publishedAt && (
                              <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                                <Clock className="h-3 w-3" />
                                <span data-testid={`text-job-date-${job.id}`}>{formatDate(job.publishedAt)}</span>
                              </div>
                            )}
                            {job.vacancyQuantity && job.vacancyQuantity > 1 && (
                              <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                                <Users className="h-3 w-3" />
                                <span>{job.vacancyQuantity} vagas</span>
                              </div>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>

                {pagination && pagination.totalPages > 1 && (
                  <div className="flex items-center justify-center gap-2 mt-8" data-testid="pagination">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      data-testid="button-prev-page"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <div className="flex items-center gap-1">
                      {generatePageNumbers(currentPage, pagination.totalPages).map((page, idx) =>
                        page === "..." ? (
                          <span key={`ellipsis-${idx}`} className="px-2 text-xs text-muted-foreground">...</span>
                        ) : (
                          <Button
                            key={page}
                            variant={currentPage === page ? "default" : "outline"}
                            size="sm"
                            onClick={() => setCurrentPage(page as number)}
                            data-testid={`button-page-${page}`}
                          >
                            {page}
                          </Button>
                        )
                      )}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(p => Math.min(pagination.totalPages, p + 1))}
                      disabled={currentPage === pagination.totalPages}
                      data-testid="button-next-page"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                )}

                {pagination && (
                  <div className="text-center mt-3 text-xs text-muted-foreground" data-testid="text-pagination-info">
                    Pagina {pagination.page} de {pagination.totalPages} ({pagination.total} vagas)
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <footer className="border-t bg-muted/30 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center">
                <Briefcase className="h-3 w-3 text-white" />
              </div>
              <span className="text-sm font-semibold text-foreground">GoVagas</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Portal de vagas de emprego. Todas as vagas sao de responsabilidade das empresas anunciantes.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function generatePageNumbers(current: number, total: number): (number | string)[] {
  const pages: (number | string)[] = [];
  if (total <= 7) {
    for (let i = 1; i <= total; i++) pages.push(i);
    return pages;
  }
  pages.push(1);
  if (current > 3) pages.push("...");
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i++) {
    if (!pages.includes(i)) pages.push(i);
  }
  if (current < total - 2) pages.push("...");
  if (!pages.includes(total)) pages.push(total);
  return pages;
}
