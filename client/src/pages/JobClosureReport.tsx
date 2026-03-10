import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { getJobDisplayId } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Users, CheckCircle, Clock, DollarSign, Briefcase, Calendar, Trophy, TrendingUp, Zap, Timer, X, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { JobClosureReportItem, ClosedJobsByRecruiterItem } from "@shared/schema";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function JobClosureReport() {
  const [selectedMonth, setSelectedMonth] = useState<string>("");

  const { data: reportData, isLoading } = useQuery<JobClosureReportItem[]>({
    queryKey: ["/api/reports/job-closure", selectedMonth],
    queryFn: async () => {
      const url = selectedMonth 
        ? `/api/reports/job-closure?month=${selectedMonth}`
        : '/api/reports/job-closure';
      const response = await fetch(url, { credentials: 'include' });
      if (!response.ok) throw new Error('Failed to fetch');
      return response.json();
    },
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
  });

  const { data: closedJobsData, isLoading: isLoadingClosedJobs } = useQuery<ClosedJobsByRecruiterItem[]>({
    queryKey: ["/api/reports/closed-jobs-by-recruiter", selectedMonth],
    queryFn: async () => {
      const url = selectedMonth 
        ? `/api/reports/closed-jobs-by-recruiter?month=${selectedMonth}`
        : '/api/reports/closed-jobs-by-recruiter';
      const response = await fetch(url, { credentials: 'include' });
      if (!response.ok) throw new Error('Failed to fetch');
      return response.json();
    },
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
  });

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  };

  const getMonthOptions = () => {
    const options = [];
    const now = new Date();
    
    for (let i = 0; i < 12; i++) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const value = format(date, 'yyyy-MM');
      const label = format(date, 'MMMM yyyy', { locale: ptBR });
      options.push({ value, label: label.charAt(0).toUpperCase() + label.slice(1) });
    }
    
    return options;
  };

  const getInitials = (name: string) => {
    const parts = name.split(' ');
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const totalRecruiters = reportData?.length || 0;
  const totalClosedJobs = reportData?.reduce((acc, item) => acc + item.closedJobsCount, 0) || 0;
  const avgDaysToClose = reportData && reportData.length > 0 
    ? Math.round(reportData.reduce((acc, item) => acc + item.averageDaysToClose, 0) / reportData.length)
    : 0;
  const avgSalary = reportData && reportData.length > 0
    ? reportData.reduce((acc, item) => acc + item.averageSalary, 0) / reportData.length
    : 0;
  const maxClosedJobs = reportData && reportData.length > 0
    ? Math.max(...reportData.map(item => item.closedJobsCount))
    : 1;

  const currentDate = format(new Date(), "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR });
  const formattedDate = currentDate.charAt(0).toUpperCase() + currentDate.slice(1);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-primary/10 p-3 rounded-xl">
              <BarChart3 className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Ranking de Recrutamento</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">{formattedDate}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 py-2 rounded-xl shadow-sm">
            <Calendar className="h-5 w-5 text-slate-400" />
            <Select value={selectedMonth} onValueChange={setSelectedMonth}>
              <SelectTrigger className="border-none shadow-none bg-transparent w-[180px] focus:ring-0" data-testid="select-month-filter">
                <SelectValue placeholder="Todos os meses" />
              </SelectTrigger>
              <SelectContent>
                {getMonthOptions().map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedMonth && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedMonth("")}
                className="text-slate-500 hover:text-primary"
                data-testid="button-clear-month-filter"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </header>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Total de Recrutadores */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border-l-4 border-indigo-500 relative overflow-hidden">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">Total de Recrutadores</p>
                <h3 className="text-3xl font-bold text-slate-900 dark:text-white">
                  {isLoading ? <Skeleton className="h-9 w-12" /> : totalRecruiters}
                </h3>
                <p className="text-xs text-indigo-500 mt-2 flex items-center">
                  <TrendingUp className="h-4 w-4 mr-1" /> +0% este mês
                </p>
              </div>
              <div className="bg-indigo-50 dark:bg-indigo-900/30 p-3 rounded-xl">
                <Users className="h-5 w-5 text-indigo-500" />
              </div>
            </div>
          </div>

          {/* Total de Vagas Fechadas */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border-l-4 border-purple-500 relative overflow-hidden">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">Total de Vagas Fechadas</p>
                <h3 className="text-3xl font-bold text-slate-900 dark:text-white">
                  {isLoading ? <Skeleton className="h-9 w-12" /> : totalClosedJobs}
                </h3>
                <p className="text-xs text-purple-500 mt-2 flex items-center">
                  <Zap className="h-4 w-4 mr-1" /> Meta atingida
                </p>
              </div>
              <div className="bg-purple-50 dark:bg-purple-900/30 p-3 rounded-xl">
                <CheckCircle className="h-5 w-5 text-purple-500" />
              </div>
            </div>
          </div>

          {/* Tempo Médio de Fechamento */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border-l-4 border-emerald-500 relative overflow-hidden">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">Tempo Médio de Fechamento</p>
                <h3 className="text-3xl font-bold text-slate-900 dark:text-white">
                  {isLoading ? <Skeleton className="h-9 w-16" /> : (
                    <>{avgDaysToClose} <span className="text-sm font-medium text-slate-400">dias</span></>
                  )}
                </h3>
                <p className="text-xs text-emerald-500 mt-2 flex items-center">
                  <Timer className="h-4 w-4 mr-1" /> Excelente performance
                </p>
              </div>
              <div className="bg-emerald-50 dark:bg-emerald-900/30 p-3 rounded-xl">
                <Clock className="h-5 w-5 text-emerald-500" />
              </div>
            </div>
          </div>

          {/* Salário Médio Geral */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border-l-4 border-amber-500 relative overflow-hidden">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-1">Salário Médio Geral</p>
                <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
                  {isLoading ? <Skeleton className="h-9 w-28" /> : formatCurrency(avgSalary)}
                </h3>
                <p className="text-xs text-amber-500 mt-2 flex items-center">
                  <DollarSign className="h-4 w-4 mr-1" /> Média regional
                </p>
              </div>
              <div className="bg-amber-50 dark:bg-amber-900/30 p-3 rounded-xl">
                <DollarSign className="h-5 w-5 text-amber-500" />
              </div>
            </div>
          </div>
        </div>

        {/* Ranking Section */}
        <section>
          <div className="flex items-center gap-3 mb-6">
            <div className="bg-primary p-2 rounded-lg text-white">
              <Trophy className="h-5 w-5" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Top 5 - Ranking de Recrutadores por Vagas Fechadas</h2>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm overflow-hidden border border-slate-200 dark:border-slate-700">
            {isLoading ? (
              <div className="p-6 space-y-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : reportData && reportData.length > 0 ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50 dark:bg-slate-800/50">
                      <TableHead className="text-xs font-bold text-slate-500 uppercase tracking-wider px-6 py-4">Posição</TableHead>
                      <TableHead className="text-xs font-bold text-slate-500 uppercase tracking-wider px-6 py-4">Recrutador</TableHead>
                      <TableHead className="text-xs font-bold text-slate-500 uppercase tracking-wider px-6 py-4">Vagas Fechadas</TableHead>
                      <TableHead className="text-xs font-bold text-slate-500 uppercase tracking-wider px-6 py-4">Tempo Médio (dias)</TableHead>
                      <TableHead className="text-xs font-bold text-slate-500 uppercase tracking-wider px-6 py-4">Salário Médio</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="divide-y divide-slate-100 dark:divide-slate-700">
                    {reportData.slice(0, 5).map((item, index) => (
                      <TableRow 
                        key={item.recruiterId} 
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors"
                        data-testid={`row-report-${item.recruiterId}`}
                      >
                        <TableCell className="px-6 py-5">
                          <div className={`flex items-center justify-center w-8 h-8 rounded-full font-bold text-sm ${
                            index === 0 ? 'bg-amber-100 text-amber-600' :
                            index === 1 ? 'bg-slate-200 text-slate-600' :
                            index === 2 ? 'bg-orange-100 text-orange-600' :
                            'bg-slate-100 text-slate-500'
                          }`}>
                            #{index + 1}
                          </div>
                        </TableCell>
                        <TableCell className="px-6 py-5">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center font-bold text-primary text-sm">
                              {getInitials(item.recruiterName)}
                            </div>
                            <div>
                              <div className="font-bold text-slate-900 dark:text-white">{item.recruiterName}</div>
                              <div className="text-xs text-slate-500">{item.recruiterEmail}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="px-6 py-5">
                          <div className="flex items-center gap-3">
                            <div className="w-full bg-slate-100 dark:bg-slate-700 h-2 rounded-full overflow-hidden max-w-[120px]">
                              <div 
                                className="bg-emerald-500 h-full rounded-full transition-all duration-500" 
                                style={{ width: `${(item.closedJobsCount / maxClosedJobs) * 100}%` }}
                              />
                            </div>
                            <span className="bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded text-sm font-bold">
                              {item.closedJobsCount}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="px-6 py-5">
                          <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                            <Clock className="h-4 w-4 text-slate-400" />
                            <span className="font-medium">{item.averageDaysToClose}</span>
                          </div>
                        </TableCell>
                        <TableCell className="px-6 py-5 font-bold text-slate-900 dark:text-white">
                          {formatCurrency(item.averageSalary)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-center py-12">
                <Trophy className="h-16 w-16 mx-auto text-slate-300 dark:text-slate-600 mb-4" />
                <p className="text-lg font-medium text-slate-900 dark:text-white mb-2">Nenhum dado disponível</p>
                <p className="text-sm text-slate-500">
                  Não há vagas fechadas para gerar o relatório
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Closed Jobs Section */}
        <section>
          <div className="flex items-center gap-3 mb-6">
            <div className="bg-primary/10 p-2 rounded-lg text-primary">
              <Briefcase className="h-5 w-5" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Top 5 - Vagas Fechadas por Recrutadora</h2>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm overflow-hidden border border-slate-200 dark:border-slate-700">
            {isLoadingClosedJobs ? (
              <div className="p-6 space-y-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : closedJobsData && closedJobsData.length > 0 ? (
              <>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-slate-50 dark:bg-slate-800/50">
                        <TableHead className="text-xs font-bold text-slate-500 uppercase tracking-wider px-6 py-4">Código</TableHead>
                        <TableHead className="text-xs font-bold text-slate-500 uppercase tracking-wider px-6 py-4">Profissão</TableHead>
                        <TableHead className="text-xs font-bold text-slate-500 uppercase tracking-wider px-6 py-4">Empresa</TableHead>
                        <TableHead className="text-xs font-bold text-slate-500 uppercase tracking-wider px-6 py-4">Recrutadora</TableHead>
                        <TableHead className="text-xs font-bold text-slate-500 uppercase tracking-wider px-6 py-4">Fechamento</TableHead>
                        <TableHead className="text-xs font-bold text-slate-500 uppercase tracking-wider px-6 py-4">Dias</TableHead>
                        <TableHead className="text-xs font-bold text-slate-500 uppercase tracking-wider px-6 py-4 text-right">Salário</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody className="divide-y divide-slate-100 dark:divide-slate-700">
                      {closedJobsData.slice(0, 5).map((job) => (
                        <TableRow 
                          key={job.jobId} 
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors"
                          data-testid={`row-closed-job-${job.jobId}`}
                        >
                          <TableCell className="px-6 py-4">
                            <span className="px-2 py-1 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-md text-[10px] font-bold tracking-tight">
                              {getJobDisplayId(job)}
                            </span>
                          </TableCell>
                          <TableCell className="px-6 py-4 font-bold text-sm text-slate-800 dark:text-slate-200">
                            {job.professionName}
                          </TableCell>
                          <TableCell className="px-6 py-4 text-xs text-slate-500 uppercase">
                            {job.companyName}
                          </TableCell>
                          <TableCell className="px-6 py-4">
                            <div className="text-sm font-bold text-slate-800 dark:text-slate-200">{job.recruiterName}</div>
                            <div className="text-[10px] text-slate-400">{job.recruiterEmail}</div>
                          </TableCell>
                          <TableCell className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
                            {job.closedDate ? format(new Date(job.closedDate), "dd/MM/yyyy", { locale: ptBR }) : '-'}
                          </TableCell>
                          <TableCell className="px-6 py-4">
                            <span className="flex items-center gap-1 text-sm font-medium text-slate-600 dark:text-slate-300">
                              <Clock className="h-3 w-3 text-slate-400" /> {job.daysToClose}
                            </span>
                          </TableCell>
                          <TableCell className="px-6 py-4 text-sm font-bold text-right text-slate-900 dark:text-white">
                            {formatCurrency(job.salary)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <div className="px-6 py-3 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-700">
                  <p className="text-xs text-slate-500">Mostrando {Math.min(5, closedJobsData.length)} de {closedJobsData.length} registros</p>
                </div>
              </>
            ) : (
              <div className="text-center py-12">
                <Briefcase className="h-16 w-16 mx-auto text-slate-300 dark:text-slate-600 mb-4" />
                <p className="text-lg font-medium text-slate-900 dark:text-white mb-2">Nenhuma vaga fechada</p>
                <p className="text-sm text-slate-500">
                  Não há vagas com status "fechada" no sistema
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
