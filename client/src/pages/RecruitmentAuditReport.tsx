import { useRef, useState, useCallback, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Loader2, Printer, Download, AlertTriangle, Sparkles, RefreshCw, Check, Brain, BarChart3, FileText, Target, Lightbulb, Rocket, ArrowLeft } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import "./RecruitmentAuditReport.css";
import reportCssRaw from "./RecruitmentAuditReport.css?raw";

function EditableText({ value, onChange, tag = 'p', className, style }: {
  value: string;
  onChange: (newVal: string) => void;
  tag?: 'p' | 'span' | 'li' | 'h4' | 'div';
  className?: string;
  style?: React.CSSProperties;
}) {
  const [editing, setEditing] = useState(false);
  const [editVal, setEditVal] = useState(value);
  const Tag = tag;

  if (editing) {
    return (
      <textarea
        className="editable-textarea"
        value={editVal}
        onChange={(e) => setEditVal(e.target.value)}
        onBlur={() => { setEditing(false); if (editVal !== value) onChange(editVal); }}
        onKeyDown={(e) => { if (e.key === 'Escape') { setEditing(false); setEditVal(value); } }}
        autoFocus
        style={{
          width: '100%', minHeight: 60, padding: 8, border: '2px solid #3498db',
          borderRadius: 6, fontSize: 'inherit', fontFamily: 'inherit', lineHeight: 'inherit',
          resize: 'vertical', background: '#f8fbff', ...style
        }}
      />
    );
  }

  return (
    <Tag
      className={`${className || ''} editable-hover`}
      style={{ ...style, cursor: 'text' }}
      onDoubleClick={() => { setEditVal(value); setEditing(true); }}
      title="Duplo clique para editar"
    >
      {value}
    </Tag>
  );
}

interface ComprehensiveAIAnalysis {
  executiveSummary: string;
  panoramaAlerts: Array<{ title: string; text: string; type: string }>;
  financialAlerts: Array<{ title: string; text: string; type: string }>;
  companyDiagnostics: Array<{ company: string; diagnostic: string }>;
  locationAnalyses: Array<{
    location: string;
    priority: string;
    problemData: string[];
    whyCritical: string[];
    executionPlan: string[];
    meta: string;
  }>;
  geographicConclusion: string;
  geographicQuickWins: string;
  departmentInsight: string;
  bottlenecks: Array<{ title: string; text: string }>;
  strategies: Array<{
    title: string;
    priority: string;
    items: string[];
    impact: string;
  }>;
  actionPlan: Array<{
    period: string;
    title: string;
    dateRange: string;
    text: string;
  }>;
  planGoal: string;
  planGoalDesc: string;
  roiRecovery: string;
  roiRecoveryDesc: string;
  roiInitiatives: Array<{
    name: string;
    investment: string;
    returnExpected: string;
    roi: string;
  }>;
  roiTotalInvestment: string;
  roiTotalHires: string;
  roiTotalROI: string;
  roiMetrics: Array<{ value: string; label: string; desc: string }>;
  roiOptimisticScenario: string;
  conclusionSummary: string;
  top5Actions: Array<{
    action: string;
    responsible: string;
    deadline: string;
    impact: string;
  }>;
  governanceMeetings: string[];
  governanceKPIs: string[];
  finalGoal: string;
  finalGoalDesc: string;
}

interface ReportData {
  generatedAt: string;
  organizationName: string;
  totalJobsInSystem: number;
  closedJobs: number;
  summary: {
    totalActive: number;
    productiveCount: number;
    unproductiveCount: number;
    lostRevenue: number;
    productiveJobValue: number;
    avgDays: number;
    outsideSLA: number;
    slaPercent: number;
    withinSLA: number;
    withinSLAPercent: number;
  };
  byStatus: Array<{ status: string; count: number; avgDays: number }>;
  byCompany: Array<{ name: string; total: number; productive: number; unproductive: number; avgDays: number }>;
  byCompanyStatus: Array<{ name: string; statuses: Record<string, number>; total: number; avgDays: number }>;
  byCompanyProductive: Array<{ name: string; productive: number; avgDays: number }>;
  byDepartment: Array<{ name: string; total: number; productive: number; unproductive: number }>;
  byContractType: Array<{ type: string; total: number; productive: number }>;
  byOpeningReason: Array<{ reason: string; count: number }>;
  byRecruiter: Array<{ name: string; count: number }>;
  byLocation: Array<{ location: string; count: number }>;
  byCostCenter: Array<{ name: string; count: number }>;
  agingBuckets: Record<string, number>;
  financialBreakdown: Array<{ contractType: string; productiveCount: number; billingPerEmployee: number; lostRevenue: number }>;
}

const statusLabels: Record<string, string> = {
  em_recrutamento: "Em Recrutamento", aprovada: "Aprovada", nova_vaga: "Nova Vaga",
  em_dp: "Em DP", em_admissao: "Em Admissao", documento: "Documentacao",
  aberto: "Aberto", standby: "Stand By", em_aprovacao: "Em Aprovacao",
};

const contractLabels: Record<string, string> = {
  clt: "CLT", intermitente: "Intermitente", temporario: "Temporario", pj: "PJ", estagio: "Estagio", indefinido: "Indefinido",
};

const reasonLabels: Record<string, string> = {
  substituicao: "Substituicao", aumento_quadro: "Aumento de Quadro", indefinido: "Indefinido",
};

function fmtCurrency(value: number): string {
  return `R$ ${value.toLocaleString('pt-BR')}`;
}

function fmtK(value: number): string {
  if (value >= 1000) return `R$ ${Math.round(value / 1000)}K`;
  return `R$ ${value}`;
}

function fmtDate(iso: string): string {
  if (!iso) return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date());
  const d = new Date(iso);
  if (isNaN(d.getTime())) return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date());
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }).format(d);
}

function getStatusBadge(avgDays: number, count: number, total: number): { label: string; cls: string } {
  const pct = total > 0 ? (count / total) * 100 : 0;
  if (avgDays > 30 || pct > 40) return { label: "Critico", cls: "badge-red" };
  if (avgDays > 20 || pct > 20) return { label: "Atencao", cls: "badge-orange" };
  if (avgDays > 10) return { label: "Em Processo", cls: "badge-blue" };
  return { label: "OK", cls: "badge-green" };
}

function getCompanyCriticality(avgDays: number, productive: number): { label: string; cls: string } {
  if (avgDays > 25 || productive > 50) return { label: "Critico", cls: "badge-red" };
  if (avgDays > 15 || productive > 20) return { label: "Atencao", cls: "badge-orange" };
  return { label: "OK", cls: "badge-green" };
}

const agingColors: Record<string, { bar: string; text: string }> = {
  '0-7': { bar: '#27ae60', text: '#27ae60' },
  '8-15': { bar: '#2ecc71', text: '#2ecc71' },
  '16-30': { bar: '#f39c12', text: '#f39c12' },
  '31-60': { bar: '#e74c3c', text: '#e74c3c' },
  '60+': { bar: '#c0392b', text: '#c0392b' },
};

const companyColors = ['#e74c3c', '#f39c12', '#3498db', '#27ae60', '#9b59b6', '#e67e22'];

function getPriorityClass(p: string): string {
  const lower = (p || '').toLowerCase();
  if (lower.includes('critico') || lower.includes('urgente')) return 'urgent';
  if (lower.includes('alta') || lower.includes('high')) return 'high';
  return 'medium';
}

function getPriorityBorderColor(p: string): string {
  const lower = (p || '').toLowerCase();
  if (lower.includes('critico') || lower.includes('urgente')) return '#e74c3c';
  if (lower.includes('alta') || lower.includes('high')) return '#f39c12';
  return '#3498db';
}

function getImpactBadge(impact: string): { label: string; cls: string } {
  const lower = (impact || '').toLowerCase();
  if (lower.includes('critico') || lower.includes('critical')) return { label: "Critico", cls: "badge-red" };
  if (lower.includes('alto') || lower.includes('high')) return { label: "Alto", cls: "badge-orange" };
  return { label: "Medio", cls: "badge-blue" };
}

export default function RecruitmentAuditReport({ params }: { params?: { id?: string } }) {
  const reportRef = useRef<HTMLDivElement>(null);
  const [aiAnalysis, setAiAnalysis] = useState<ComprehensiveAIAnalysis | null>(null);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [builderStep, setBuilderStep] = useState(0);
  const [builderProgress, setBuilderProgress] = useState(0);
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const savedReportId = params?.id;

  const builderSteps = [
    { icon: Brain, label: "Coletando dados do sistema", detail: "Carregando vagas, candidatos e metricas..." },
    { icon: BarChart3, label: "Processando indicadores", detail: "Calculando KPIs e taxas de conversao..." },
    { icon: Target, label: "Analisando gargalos", detail: "Identificando pontos criticos no funil..." },
    { icon: Lightbulb, label: "Gerando insights estrategicos", detail: "IA elaborando diagnostico completo..." },
    { icon: FileText, label: "Montando plano de acao", detail: "Estruturando recomendacoes e ROI..." },
    { icon: Rocket, label: "Finalizando relatorio", detail: "Quase pronto! Revisando documento final..." },
  ];

  useEffect(() => {
    if (!isGeneratingAI) {
      setBuilderStep(0);
      setBuilderProgress(0);
      return;
    }
    const stepInterval = setInterval(() => {
      setBuilderStep(prev => {
        if (prev < builderSteps.length - 1) return prev + 1;
        return prev;
      });
    }, 8000);
    const progressInterval = setInterval(() => {
      setBuilderProgress(prev => {
        if (prev >= 95) return 95;
        const increment = Math.random() * 3 + 0.5;
        return Math.min(prev + increment, 95);
      });
    }, 500);
    return () => {
      clearInterval(stepInterval);
      clearInterval(progressInterval);
    };
  }, [isGeneratingAI]);

  const { data: savedReport } = useQuery<any>({
    queryKey: ["/api/ai-reports", savedReportId],
    enabled: !!savedReportId,
    staleTime: 30000,
  });

  useEffect(() => {
    if (savedReport?.aiAnalysis) {
      setAiAnalysis(savedReport.aiAnalysis as ComprehensiveAIAnalysis);
    }
  }, [savedReport]);

  const { data: liveData, isLoading: liveLoading, isFetching: liveFetching, error: liveError, refetch: liveRefetch } = useQuery<ReportData>({
    queryKey: ["/api/reports/recruitment-audit"],
    staleTime: 0,
    refetchOnWindowFocus: false,
    enabled: !savedReportId || !savedReport?.reportData,
  });

  const data = savedReport?.reportData || liveData;
  const isLoading = savedReportId 
    ? (!savedReport || (savedReport.status === 'generating' && !savedReport.reportData))
    : liveLoading;
  const isFetching = savedReportId ? false : liveFetching;
  const error = savedReportId 
    ? (savedReport?.status === 'error' ? new Error('Erro ao gerar relatorio') : null)
    : liveError;
  const refetch = liveRefetch;

  const updateAI = useCallback((updater: (prev: ComprehensiveAIAnalysis) => ComprehensiveAIAnalysis) => {
    setAiAnalysis(prev => prev ? updater(prev) : prev);
  }, []);

  const handleGenerateAI = async () => {
    if (!data) return;
    setIsGeneratingAI(true);
    setAiError(null);
    try {
      if (savedReportId) {
        const res = await apiRequest("POST", `/api/ai-reports/${savedReportId}/generate`, { reportData: data });
        const result = await res.json();
        if (result.success && result.report?.aiAnalysis) {
          setAiAnalysis(result.report.aiAnalysis);
          toast({ title: "Analise gerada", description: "A analise de IA foi gerada com sucesso." });
        }
      } else {
        const res = await apiRequest("POST", "/api/reports/recruitment-audit/ai-analysis", data);
        const result = await res.json();
        if (result.success && result.analysis) {
          setAiAnalysis(result.analysis);
          toast({ title: "Analise gerada", description: "A analise de IA foi gerada com sucesso." });
        }
      }
    } catch (err: any) {
      const msg = err.message || "Erro ao gerar analise";
      setAiError(msg);
      toast({ title: "Erro na analise de IA", description: msg, variant: "destructive" });
    } finally {
      setIsGeneratingAI(false);
    }
  };

  const handlePrint = () => window.print();

  const handleExportHTML = () => {
    if (!reportRef.current || !data) return;

    const htmlContent = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Auditoria de Recrutamento - ${data.organizationName}</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet">
<style>
body { margin: 0; padding: 0; background: #f8f9fa; }
${reportCssRaw}
@media print { body { background: white; } .no-print { display: none !important; } .page-break { page-break-before: always; } }
</style>
</head>
<body>
${reportRef.current.innerHTML}
</body>
</html>`;
    const blob = new Blob([htmlContent], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `relatorio-auditoria-${new Date().toISOString().slice(0, 10)}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]" data-testid="report-loading">
        <div className="text-center space-y-4">
          <Loader2 className="h-12 w-12 animate-spin text-blue-600 mx-auto" />
          <p className="text-lg text-muted-foreground">Gerando relatorio com dados em tempo real...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]" data-testid="report-error">
        <div className="text-center space-y-4 p-8">
          <AlertTriangle className="h-12 w-12 text-red-500 mx-auto" />
          <p className="text-lg font-medium">Erro ao gerar relatorio</p>
          <p className="text-muted-foreground">{(error as Error)?.message || "Tente novamente"}</p>
          <Button onClick={() => refetch()} data-testid="button-retry">Tentar Novamente</Button>
        </div>
      </div>
    );
  }

  const totalLostRevenue = data.financialBreakdown.reduce((s, f) => s + f.lostRevenue, 0);
  const cancelledOther = data.totalJobsInSystem - data.closedJobs - data.summary.totalActive;
  const maxAging = Math.max(...Object.values(data.agingBuckets), 1);
  const maxLocation = data.byLocation.length > 0 ? data.byLocation[0].count : 1;
  const maxDept = data.byDepartment.length > 0 ? data.byDepartment[0].total : 1;
  const now = new Date();
  const monthNames = ['Janeiro', 'Fevereiro', 'Marco', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const reportMonth = `${monthNames[now.getMonth()]} ${now.getFullYear()}`;
  const reportDate = fmtDate(data.generatedAt);
  const companiesListStr = data.byCompany.map(c => c.name).join(' | ');

  const companyDiagMap = new Map<string, string>();
  if (aiAnalysis) {
    for (const cd of aiAnalysis.companyDiagnostics) {
      companyDiagMap.set(cd.company, cd.diagnostic);
    }
  }

  return (
    <div className="space-y-0 pb-0">
      <div className="print:hidden border-b bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 relative overflow-hidden">
        <div className="absolute inset-0">
          <div className="absolute top-0 left-1/4 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl" />
          <div className="absolute bottom-0 right-1/4 w-48 h-48 bg-purple-500/10 rounded-full blur-3xl" />
        </div>
        <div className="relative z-10 px-4 py-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigate('/reports/recruitment-audit')}
                className="text-white/70 hover:text-white hover:bg-white/10 flex-shrink-0"
                data-testid="button-back-to-hub"
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <div className="min-w-0">
                <h1 className="text-lg font-bold text-white truncate" data-testid="text-report-title">
                  {savedReport?.title || 'Relatorio de Auditoria de Recrutamento'}
                </h1>
                <p className="text-xs text-blue-200/60">
                  {savedReportId ? `Salvo em ${savedReport?.createdAt ? new Date(savedReport.createdAt).toLocaleDateString('pt-BR') : ''}` : 'Dados em tempo real do sistema'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => { refetch().then(() => toast({ title: "Dados atualizados", description: "Todos os dados foram recarregados do banco." })); }}
                disabled={isFetching && !isLoading}
                className="text-white/70 hover:text-white hover:bg-white/10 h-9 px-3 text-xs"
                data-testid="button-refresh"
              >
                {isFetching && !isLoading ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5 mr-1.5" />}
                Atualizar
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handlePrint}
                className="text-white/70 hover:text-white hover:bg-white/10 h-9 px-3 text-xs"
                data-testid="button-print"
              >
                <Printer className="h-3.5 w-3.5 mr-1.5" /> Imprimir
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleExportHTML}
                className="text-white/70 hover:text-white hover:bg-white/10 h-9 px-3 text-xs"
                data-testid="button-export-html"
              >
                <Download className="h-3.5 w-3.5 mr-1.5" /> Exportar
              </Button>
              <div className="w-px h-6 bg-white/15 mx-1" />
              <Button
                size="sm"
                onClick={handleGenerateAI}
                disabled={isGeneratingAI || !data}
                className="bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white border-0 shadow-lg shadow-purple-500/25 h-9 px-4 text-xs font-medium"
                data-testid="button-generate-ai"
              >
                {isGeneratingAI ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 mr-1.5" />}
                {isGeneratingAI ? "Gerando..." : aiAnalysis ? "Regenerar IA" : "Gerar Analise IA"}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {isGeneratingAI && (
        <div className="builder-inline">
          <div className="builder-card">
            <div className="builder-card-accent" />

            <div className="builder-top-row">
              <div className="builder-icon-badge">
                <Sparkles className="h-5 w-5" />
              </div>
              <div className="builder-top-text">
                <h3>Construindo seu Relatorio</h3>
                <p>Nossa IA esta analisando seus dados e montando um diagnostico completo</p>
              </div>
            </div>

            <div className="builder-progress-section">
              <div className="builder-progress-bar">
                <div className="builder-progress-fill" style={{ width: `${builderProgress}%` }} />
              </div>
              <span className="builder-progress-pct">{Math.round(builderProgress)}%</span>
            </div>

            <div className="builder-metrics-row">
              <div className="builder-metric">
                <span className="builder-metric-num">{data?.summary?.totalActive || 0}</span>
                <span className="builder-metric-lbl">Vagas</span>
              </div>
              <div className="builder-metric-sep" />
              <div className="builder-metric">
                <span className="builder-metric-num">{data?.byCompany?.length || 0}</span>
                <span className="builder-metric-lbl">Empresas</span>
              </div>
              <div className="builder-metric-sep" />
              <div className="builder-metric">
                <span className="builder-metric-num">{data?.byLocation?.length || 0}</span>
                <span className="builder-metric-lbl">Localidades</span>
              </div>
            </div>

            <div className="builder-steps-grid">
              {builderSteps.map((step, index) => {
                const StepIcon = step.icon;
                const isActive = index === builderStep;
                const isCompleted = index < builderStep;
                return (
                  <div key={index} className={`builder-step-item ${isActive ? 'active' : ''} ${isCompleted ? 'done' : ''} ${index > builderStep ? 'waiting' : ''}`}>
                    <div className="builder-step-dot">
                      {isCompleted ? <Check className="h-3.5 w-3.5" /> : <StepIcon className="h-3.5 w-3.5" />}
                    </div>
                    <span className="builder-step-txt">{step.label}</span>
                    {isActive && <Loader2 className="h-3.5 w-3.5 animate-spin builder-step-spinner" />}
                  </div>
                );
              })}
            </div>

            <div className="builder-tip">
              <div className="builder-dots"><span /><span /><span /></div>
              <span>Isso pode levar de 30 a 60 segundos</span>
            </div>
          </div>
        </div>
      )}

      {aiError && !aiAnalysis && (
        <div className="mx-4 mt-4 p-4 rounded-lg" style={{ background: '#fffbf0', border: '1px solid #f39c12' }}>
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" style={{ color: '#f39c12' }} />
            <p className="font-medium" style={{ color: '#e67e22' }}>Analise de IA indisponivel</p>
          </div>
          <p className="text-sm mt-1" style={{ color: '#7f8c8d' }}>{aiError}</p>
        </div>
      )}

      <div ref={reportRef} className="audit-report">
        {/* COVER */}
        <div className="ar-cover">
          <div className="cover-badge">DOCUMENTO CONFIDENCIAL</div>
          <h1>Auditoria Estrategica<br />de <span>Recrutamento</span></h1>
          <h2>Diagnostico completo, analise de impacto financeiro e<br />plano de acao para eliminacao do backlog de vagas</h2>

          <div className="cover-stats">
            <div className="cover-stat">
              <span className="number red">{data.summary.totalActive}</span>
              <span className="label">Vagas em Aberto</span>
            </div>
            <div className="cover-stat">
              <span className="number orange">{fmtK(totalLostRevenue)}</span>
              <span className="label">Faturamento Perdido/Mes</span>
            </div>
            <div className="cover-stat">
              <span className="number red">{data.summary.slaPercent}%</span>
              <span className="label">Fora do SLA</span>
            </div>
            <div className="cover-stat">
              <span className="number orange">{data.summary.avgDays} dias</span>
              <span className="label">Tempo Medio Abertas</span>
            </div>
          </div>

          <div className="cover-footer">
            <div>
              <strong>{data.organizationName}</strong><br />
              {companiesListStr}
            </div>
            <div style={{ textAlign: 'right' }}>
              <strong>{reportMonth}</strong><br />
              Gente &amp; Pessoas - VagasPro
            </div>
          </div>
        </div>

        {/* TOC */}
        <div className="ar-toc">
          <h3>Sumario Executivo</h3>
          <ol className="toc-list">
            <li><span className="num">1</span><span className="toc-text">Panorama Geral - Diagnostico da Situacao Atual</span></li>
            <li><span className="num">2</span><span className="toc-text">Impacto Financeiro - O Custo das Vagas em Aberto</span></li>
            <li><span className="num">3</span><span className="toc-text">Analise por Empresa - Performance de Recrutamento</span></li>
            <li><span className="num">4</span><span className="toc-text">Analise Geografica - Mapa de Dificuldades por Regiao</span></li>
            <li><span className="num">5</span><span className="toc-text">Analise por Departamento e Tipo de Vaga</span></li>
            <li><span className="num">6</span><span className="toc-text">Analise de Gargalos no Pipeline de Recrutamento</span></li>
            {aiAnalysis && <li><span className="num">7</span><span className="toc-text">Estrategias Recomendadas para Acelerar o Recrutamento</span></li>}
            {aiAnalysis && <li><span className="num">8</span><span className="toc-text">Plano de Acao - Cronograma de 90 Dias</span></li>}
            {aiAnalysis && <li><span className="num">9</span><span className="toc-text">Projecao de ROI e Resultados Esperados</span></li>}
            {aiAnalysis && <li><span className="num">10</span><span className="toc-text">Conclusao e Proximos Passos</span></li>}
          </ol>
        </div>

        {/* EXECUTIVE SUMMARY */}
        <div className="ar-section">
          <div className="exec-summary">
            {aiAnalysis?.executiveSummary ? (
              <p>
                <strong>Resumo:</strong>{' '}
                <EditableText
                  value={aiAnalysis.executiveSummary}
                  onChange={(v) => updateAI(a => ({ ...a, executiveSummary: v }))}
                  tag="span"
                />
              </p>
            ) : (
              <p><strong>Resumo:</strong> <em style={{ color: '#999' }}>Clique em "Gerar Analise com IA" para obter o resumo executivo.</em></p>
            )}
          </div>
        </div>

        {/* SECTION 1 - PANORAMA GERAL */}
        <div className="ar-section page-break" id="panorama">
          <div className="section-header">
            <div className="section-number">1</div>
            <div>
              <div className="section-title">Panorama Geral</div>
              <div className="section-subtitle">Diagnostico completo da situacao atual de recrutamento</div>
            </div>
          </div>

          <div className="metric-grid">
            <div className="metric-card">
              <div className="value danger">{data.summary.totalActive}</div>
              <div className="metric-label">Vagas em Aberto</div>
            </div>
            <div className="metric-card">
              <div className={`value ${data.summary.avgDays > 20 ? 'warning' : ''}`}>{data.summary.avgDays} dias</div>
              <div className="metric-label">Tempo Medio em Aberto</div>
            </div>
            <div className="metric-card">
              <div className="value danger">{data.summary.slaPercent}%</div>
              <div className="metric-label">Fora do SLA ({data.summary.outsideSLA} vagas)</div>
            </div>
          </div>

          <h3 style={{ fontSize: 18, margin: '30px 0 16px', fontWeight: 700 }}>Historico do Banco de Vagas</h3>
          <div className="kpi-row">
            <div className="kpi-item">
              <div className="kpi-val" style={{ color: '#1e3a5f' }}>{data.totalJobsInSystem}</div>
              <div className="kpi-lbl">Total Historico</div>
            </div>
            <div className="kpi-item">
              <div className="kpi-val" style={{ color: '#27ae60' }}>{data.closedJobs}</div>
              <div className="kpi-lbl">Fechadas</div>
            </div>
            <div className="kpi-item">
              <div className="kpi-val" style={{ color: '#7f8c8d' }}>{cancelledOther}</div>
              <div className="kpi-lbl">Canceladas/Outras</div>
            </div>
            <div className="kpi-item">
              <div className="kpi-val" style={{ color: '#e74c3c' }}>{data.summary.totalActive}</div>
              <div className="kpi-lbl">Em Aberto</div>
            </div>
          </div>

          {aiAnalysis?.panoramaAlerts && aiAnalysis.panoramaAlerts.length > 0 ? (
            aiAnalysis.panoramaAlerts.slice(0, 1).map((alert, idx) => (
              <div className={`alert-box ${alert.type === 'warning' ? 'warning' : ''}`} key={idx}>
                <EditableText value={alert.title} onChange={(v) => updateAI(a => { const arr = [...a.panoramaAlerts]; arr[idx] = { ...arr[idx], title: v }; return { ...a, panoramaAlerts: arr }; })} tag="h4" />
                <EditableText value={alert.text} onChange={(v) => updateAI(a => { const arr = [...a.panoramaAlerts]; arr[idx] = { ...arr[idx], text: v }; return { ...a, panoramaAlerts: arr }; })} />
              </div>
            ))
          ) : !aiAnalysis ? (
            <div className="ai-placeholder">
              <h4>Alerta estrategico disponivel com IA</h4>
              <p>Clique em "Gerar Analise IA" para obter alertas inteligentes.</p>
            </div>
          ) : null}

          <h3 style={{ fontSize: 18, margin: '30px 0 16px', fontWeight: 700 }}>Distribuicao por Status</h3>
          <table>
            <thead>
              <tr>
                <th>Status</th>
                <th>Quantidade</th>
                <th>Media Dias em Aberto</th>
                <th>Situacao</th>
              </tr>
            </thead>
            <tbody>
              {data.byStatus.map((s) => {
                const badge = getStatusBadge(s.avgDays, s.count, data.summary.totalActive);
                return (
                  <tr key={s.status}>
                    <td><strong>{statusLabels[s.status] || s.status}</strong></td>
                    <td>{s.count}</td>
                    <td>{s.avgDays} dias</td>
                    <td><span className={`badge ${badge.cls}`}>{badge.label}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <h3 style={{ fontSize: 18, margin: '30px 0 16px', fontWeight: 700 }}>Aging das Vagas - Tempo em Aberto</h3>
          <div className="chart-bar-container">
            {Object.entries(data.agingBuckets).map(([bucket, count]) => {
              const colors = agingColors[bucket] || { bar: '#3498db', text: '#3498db' };
              const widthPct = Math.max(5, (count / maxAging) * 100);
              return (
                <div className="chart-bar-item" key={bucket}>
                  <div className="chart-bar-label">{bucket} dias</div>
                  <div className="chart-bar-track">
                    <div className="chart-bar-fill" style={{ width: `${widthPct}%`, background: colors.bar }}>{count}</div>
                  </div>
                  <div className="chart-bar-value" style={{ color: colors.text }}>{count}</div>
                </div>
              );
            })}
          </div>

          {aiAnalysis?.panoramaAlerts && aiAnalysis.panoramaAlerts.length > 1 ? (
            aiAnalysis.panoramaAlerts.slice(1).map((alert, sliceIdx) => {
              const realIdx = sliceIdx + 1;
              return (
                <div className={`alert-box ${alert.type === 'warning' ? 'warning' : ''}`} key={realIdx}>
                  <EditableText value={alert.title} onChange={(v) => updateAI(a => { const arr = [...a.panoramaAlerts]; arr[realIdx] = { ...arr[realIdx], title: v }; return { ...a, panoramaAlerts: arr }; })} tag="h4" />
                  <EditableText value={alert.text} onChange={(v) => updateAI(a => { const arr = [...a.panoramaAlerts]; arr[realIdx] = { ...arr[realIdx], text: v }; return { ...a, panoramaAlerts: arr }; })} />
                </div>
              );
            })
          ) : !aiAnalysis ? (
            <div className="ai-placeholder">
              <h4>Analise de aging disponivel com IA</h4>
              <p>Clique em "Gerar Analise IA" para obter analise detalhada do aging.</p>
            </div>
          ) : null}
        </div>

        {/* SECTION 2 - FINANCIAL IMPACT */}
        <div className="ar-section page-break" id="impacto">
          <div className="section-header">
            <div className="section-number">2</div>
            <div>
              <div className="section-title">Impacto Financeiro</div>
              <div className="section-subtitle">O verdadeiro custo das vagas produtivas em aberto para o faturamento</div>
            </div>
          </div>

          <div className="alert-box warning">
            <h4>Analise baseada apenas em vagas PRODUTIVAS</h4>
            <p>Das {data.summary.totalActive} vagas em aberto, <strong>{data.summary.productiveCount} sao produtivas</strong> (geram faturamento direto) e <strong>{data.summary.unproductiveCount} sao improdutivas</strong> (custos internos). O impacto financeiro considera apenas as vagas produtivas.</p>
          </div>

          <div className="roi-card">
            <h3>Faturamento Mensal Perdido - Vagas Produtivas</h3>
            <div className="roi-value">{fmtCurrency(totalLostRevenue)}</div>
            <div className="roi-desc">Valor que deixa de ser faturado mensalmente por {data.summary.productiveCount} posicoes produtivas nao preenchidas<br /><small style={{ opacity: 0.6 }}>(Calculo: {data.summary.productiveCount} vagas x ~{fmtCurrency(data.summary.productiveJobValue)} de faturamento medio por colaborador alocado)</small></div>
          </div>

          <h3 style={{ fontSize: 18, margin: '20px 0 12px', fontWeight: 700 }}>Composicao do Calculo</h3>
          <table>
            <thead>
              <tr>
                <th>Tipo de Contrato</th>
                <th>Vagas Produtivas</th>
                <th>Faturamento Medio/Colaborador</th>
                <th>Faturamento Perdido/Mes</th>
              </tr>
            </thead>
            <tbody>
              {data.financialBreakdown.map((f) => (
                <tr key={f.contractType}>
                  <td><strong>{contractLabels[f.contractType] || f.contractType}</strong></td>
                  <td>{f.productiveCount}</td>
                  <td>~{fmtCurrency(f.billingPerEmployee)}/mes</td>
                  <td><strong>{fmtCurrency(f.lostRevenue)}</strong></td>
                </tr>
              ))}
              <tr style={{ background: '#f0f4ff' }}>
                <td><strong>TOTAL</strong></td>
                <td><strong>{data.summary.productiveCount}</strong></td>
                <td><strong>~{fmtCurrency(data.summary.productiveJobValue)} (media)</strong></td>
                <td><strong style={{ color: '#e74c3c' }}>~{fmtCurrency(totalLostRevenue)}</strong></td>
              </tr>
            </tbody>
          </table>

          {aiAnalysis?.financialAlerts && aiAnalysis.financialAlerts.length > 0 ? (
            <div className={`alert-box ${aiAnalysis.financialAlerts[0].type === 'warning' ? 'warning' : ''}`}>
              <EditableText value={aiAnalysis.financialAlerts[0].title} onChange={(v) => updateAI(a => { const arr = [...a.financialAlerts]; arr[0] = { ...arr[0], title: v }; return { ...a, financialAlerts: arr }; })} tag="h4" />
              <EditableText value={aiAnalysis.financialAlerts[0].text} onChange={(v) => updateAI(a => { const arr = [...a.financialAlerts]; arr[0] = { ...arr[0], text: v }; return { ...a, financialAlerts: arr }; })} />
            </div>
          ) : !aiAnalysis ? (
            <div className="ai-placeholder">
              <h4>Projecao financeira disponivel com IA</h4>
              <p>Clique em "Gerar Analise IA" para obter projecao de impacto financeiro.</p>
            </div>
          ) : null}

          <h3 style={{ fontSize: 18, margin: '30px 0 16px', fontWeight: 700 }}>Vagas Produtivas por Empresa</h3>
          <table>
            <thead>
              <tr>
                <th>Empresa</th>
                <th>Vagas Produtivas</th>
                <th>Media Dias Aberta</th>
                <th>Criticidade</th>
              </tr>
            </thead>
            <tbody>
              {data.byCompanyProductive.map((c) => {
                const crit = getCompanyCriticality(c.avgDays, c.productive);
                return (
                  <tr key={c.name}>
                    <td><strong>{c.name}</strong></td>
                    <td>{c.productive}</td>
                    <td>{c.avgDays} dias</td>
                    <td><span className={`badge ${crit.cls}`}>{crit.label}</span></td>
                  </tr>
                );
              })}
              <tr style={{ background: '#f0f4ff' }}>
                <td><strong>TOTAL</strong></td>
                <td><strong>{data.summary.productiveCount}</strong></td>
                <td>{data.summary.avgDays} dias</td>
                <td>-</td>
              </tr>
            </tbody>
          </table>

          <div className="two-col" style={{ marginTop: 30 }}>
            <div>
              <h3 style={{ fontSize: 18, marginBottom: 16, fontWeight: 700 }}>Motivo de Abertura</h3>
              <div className="metric-card" style={{ textAlign: 'left' }}>
                {data.byOpeningReason.map((r) => {
                  const pct = data.summary.totalActive > 0 ? Math.round((r.count / data.summary.totalActive) * 100) : 0;
                  const isSubst = r.reason === 'substituicao';
                  return (
                    <div key={r.reason}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12, marginTop: r === data.byOpeningReason[0] ? 0 : 16 }}>
                        <span><strong>{reasonLabels[r.reason] || r.reason}</strong></span>
                        <span className={`badge ${isSubst ? 'badge-red' : 'badge-orange'}`}>{r.count} vagas ({pct}%)</span>
                      </div>
                      <div className="progress-bar"><div className={`progress-fill ${isSubst ? 'red' : 'orange'}`} style={{ width: `${pct}%` }} /></div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div>
              <h3 style={{ fontSize: 18, marginBottom: 16, fontWeight: 700 }}>Tipo de Contrato</h3>
              <div className="metric-card" style={{ textAlign: 'left' }}>
                {data.byContractType.map((c, idx) => {
                  const pct = data.summary.totalActive > 0 ? Math.round((c.total / data.summary.totalActive) * 100) : 0;
                  const colorClasses = ['green', 'blue', 'orange', 'red'];
                  const badgeClasses = ['badge-green', 'badge-blue', 'badge-orange', 'badge-gray'];
                  return (
                    <div key={c.type}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12, marginTop: idx === 0 ? 0 : 16 }}>
                        <span><strong>{contractLabels[c.type] || c.type}</strong></span>
                        <span className={`badge ${badgeClasses[idx % badgeClasses.length]}`}>{c.total} vagas ({pct}%)</span>
                      </div>
                      <div className="progress-bar"><div className={`progress-fill ${colorClasses[idx % colorClasses.length]}`} style={{ width: `${pct}%` }} /></div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {aiAnalysis?.financialAlerts && aiAnalysis.financialAlerts.length > 1 ? (
            aiAnalysis.financialAlerts.slice(1).map((alert, sliceIdx) => {
              const realIdx = sliceIdx + 1;
              return (
                <div className={`alert-box ${alert.type === 'warning' ? 'warning' : ''}`} key={`fin-alert-${realIdx}`}>
                  <EditableText value={alert.title} onChange={(v) => updateAI(a => { const arr = [...a.financialAlerts]; arr[realIdx] = { ...arr[realIdx], title: v }; return { ...a, financialAlerts: arr }; })} tag="h4" />
                  <EditableText value={alert.text} onChange={(v) => updateAI(a => { const arr = [...a.financialAlerts]; arr[realIdx] = { ...arr[realIdx], text: v }; return { ...a, financialAlerts: arr }; })} />
                </div>
              );
            })
          ) : !aiAnalysis ? (
            <div className="ai-placeholder">
              <h4>Analise de turnover disponivel com IA</h4>
              <p>Clique em "Gerar Analise IA" para obter analise de turnover e retencao.</p>
            </div>
          ) : null}
        </div>

        {/* SECTION 3 - BY COMPANY */}
        <div className="ar-section page-break" id="empresas">
          <div className="section-header">
            <div className="section-number">3</div>
            <div>
              <div className="section-title">Analise por Empresa</div>
              <div className="section-subtitle">Performance de recrutamento de cada unidade de negocio</div>
            </div>
          </div>

          {data.byCompanyStatus.map((company, idx) => {
            const color = companyColors[idx % companyColors.length];
            const topStatuses = Object.entries(company.statuses)
              .sort(([,a], [,b]) => b - a)
              .slice(0, 4);
            const pctTotal = data.summary.totalActive > 0 ? Math.round((company.total / data.summary.totalActive) * 100) : 0;
            const diagnostic = companyDiagMap.get(company.name) || '';

            return (
              <div className="strategy-card" key={company.name} style={{ borderLeft: `4px solid ${color}` }}>
                <h4>
                  <span className="icon" style={{ background: `${color}20`, color }}>{idx + 1}</span>
                  {company.name} - {company.total} vagas ({pctTotal}% do total)
                </h4>
                <div className="metric-grid grid-4">
                  {topStatuses.map(([status, count]) => (
                    <div className="metric-card" key={status}>
                      <div className="value" style={{ fontSize: 24, color: count > 20 ? '#e74c3c' : count > 10 ? '#f39c12' : '#1e3a5f' }}>{count}</div>
                      <div className="metric-label">{statusLabels[status] || status}</div>
                    </div>
                  ))}
                  {topStatuses.length < 4 && (
                    <div className="metric-card">
                      <div className="value" style={{ fontSize: 24 }}>{company.avgDays} dias</div>
                      <div className="metric-label">Media Dias</div>
                    </div>
                  )}
                </div>
                {diagnostic && (
                  <div style={{ fontSize: 14, color: '#555', marginTop: 12 }}>
                    <strong>Diagnostico:</strong>{' '}
                    <EditableText
                      value={diagnostic}
                      onChange={(v) => updateAI(a => ({ ...a, companyDiagnostics: a.companyDiagnostics.map(cd => cd.company === company.name ? { ...cd, diagnostic: v } : cd) }))}
                      tag="span"
                    />
                  </div>
                )}
                {!diagnostic && !aiAnalysis && (
                  <p style={{ fontSize: 13, color: '#999', marginTop: 8, fontStyle: 'italic' }}>
                    Gere a analise de IA para obter diagnostico detalhado desta empresa
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* SECTION 4 - GEOGRAPHIC */}
        <div className="ar-section page-break" id="localidades">
          <div className="section-header">
            <div className="section-number">4</div>
            <div>
              <div className="section-title">Analise Geografica</div>
              <div className="section-subtitle">Mapa de concentracao e dificuldade por regiao</div>
            </div>
          </div>

          <h3 style={{ fontSize: 18, margin: '20px 0 16px', fontWeight: 700 }}>Top {Math.min(15, data.byLocation.length)} Localidades com Mais Vagas em Aberto</h3>
          <div className="chart-bar-container">
            {data.byLocation.slice(0, 15).map((loc, idx) => {
              const widthPct = Math.max(5, (loc.count / maxLocation) * 100);
              const barColors = ['#e74c3c', '#e67e22', '#f39c12', '#3498db', '#27ae60'];
              const barColor = barColors[Math.min(idx, barColors.length - 1)];
              return (
                <div className="chart-bar-item" key={loc.location}>
                  <div className="chart-bar-label">{loc.location}</div>
                  <div className="chart-bar-track">
                    <div className="chart-bar-fill" style={{ width: `${widthPct}%`, background: barColor }}>{loc.count}</div>
                  </div>
                  <div className="chart-bar-value" style={{ color: idx < 3 ? barColor : undefined }}>{loc.count}</div>
                </div>
              );
            })}
          </div>

          {/* AI LOCATION ANALYSES */}
          {aiAnalysis && aiAnalysis.locationAnalyses.length > 0 && (
            <>
              <h3 style={{ fontSize: 18, margin: '30px 0 16px', fontWeight: 700 }}>Localidades Criticas - Diagnostico Detalhado e Plano de Acao</h3>
              <p style={{ fontSize: 14, color: '#555', marginBottom: 24 }}>Cada localidade critica e analisada com dados especificos, justificativa do diagnostico e plano de execucao detalhado.</p>

              {aiAnalysis.locationAnalyses.map((loc, idx) => {
                const borderColor = getPriorityBorderColor(loc.priority);
                const priorityClass = getPriorityClass(loc.priority);
                const locData = data.byLocation.find(l => l.location === loc.location);
                const jobCount = locData?.count || 0;

                return (
                  <div className="strategy-card" key={idx} style={{ borderLeft: `4px solid ${borderColor}` }}>
                    <h4>
                      <span className="icon" style={{ background: `${borderColor}20`, color: borderColor }}>&#9888;</span>
                      {loc.location} - {jobCount} vagas <span className={`action-priority ${priorityClass}`}>{loc.priority}</span>
                    </h4>

                    {loc.problemData.length > 0 && (
                      <div style={{ background: '#fdf2f2', borderRadius: 8, padding: 16, margin: '16px 0' }}>
                        <p style={{ fontSize: 13, color: '#333', marginBottom: 8 }}><strong>Dados do Problema:</strong></p>
                        <ul style={{ fontSize: 13, color: '#555', paddingLeft: 18, margin: 0 }}>
                          {loc.problemData.map((item, i) => <li key={i}>{item}</li>)}
                        </ul>
                      </div>
                    )}

                    {loc.whyCritical.length > 0 && (
                      <div style={{ background: '#fff8e1', borderRadius: 8, padding: 16, margin: '16px 0' }}>
                        <p style={{ fontSize: 13, color: '#333', marginBottom: 8 }}><strong>Por que requer atencao:</strong></p>
                        <ul style={{ fontSize: 13, color: '#555', paddingLeft: 18, margin: 0 }}>
                          {loc.whyCritical.map((item, i) => <li key={i}>{item}</li>)}
                        </ul>
                      </div>
                    )}

                    {loc.executionPlan.length > 0 && (
                      <div style={{ background: '#e8f8f0', borderRadius: 8, padding: 16, margin: '16px 0' }}>
                        <p style={{ fontSize: 13, color: '#333', marginBottom: 8 }}><strong>Plano de Execucao Detalhado:</strong></p>
                        <ul style={{ fontSize: 13, color: '#555', paddingLeft: 18, margin: 0 }}>
                          {loc.executionPlan.map((item, i) => <li key={i}>{item}</li>)}
                        </ul>
                        {loc.meta && (
                          <p style={{ fontSize: 12, color: '#1e8449', fontWeight: 600, marginTop: 10 }}>{loc.meta}</p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {aiAnalysis.geographicConclusion && (
                <div className="alert-box" style={{ marginTop: 24 }}>
                  <h4>Conclusao da Analise Geografica</h4>
                  <p>{aiAnalysis.geographicConclusion}</p>
                </div>
              )}

              {aiAnalysis.geographicQuickWins && (
                <div className="alert-box success">
                  <h4>Oportunidades Rapidas (Quick Wins Geograficos)</h4>
                  <p>{aiAnalysis.geographicQuickWins}</p>
                </div>
              )}
            </>
          )}

          {!aiAnalysis && (
            <div className="ai-placeholder">
              <h4>Analise detalhada por localidade disponivel com IA</h4>
              <p>Clique em "Gerar Analise IA" para obter diagnostico detalhado, justificativas e plano de execucao para cada localidade critica.</p>
            </div>
          )}
        </div>

        {/* SECTION 5 - DEPARTMENTS */}
        <div className="ar-section page-break" id="departamentos">
          <div className="section-header">
            <div className="section-number">5</div>
            <div>
              <div className="section-title">Analise por Departamento e Tipo de Vaga</div>
              <div className="section-subtitle">Entendendo a demanda por area de atuacao</div>
            </div>
          </div>

          <div className="chart-bar-container">
            {data.byDepartment.map((dept, idx) => {
              const widthPct = Math.max(3, (dept.total / maxDept) * 100);
              const deptColors = ['#1e3a5f', '#e74c3c', '#f39c12', '#3498db', '#9b59b6', '#27ae60'];
              const bgColor = deptColors[idx % deptColors.length];
              const labelInside = widthPct >= 30;
              return (
                <div className="chart-bar-item" key={dept.name}>
                  <div className="chart-bar-label">{dept.name}</div>
                  <div className="chart-bar-track" style={{ overflow: "visible", position: "relative" }}>
                    <div className="chart-bar-fill" style={{ width: `${widthPct}%`, background: bgColor }} />
                    <span style={{
                      position: "absolute",
                      left: labelInside ? "10px" : `calc(${widthPct}% + 8px)`,
                      top: "50%",
                      transform: "translateY(-50%)",
                      fontSize: 12,
                      fontWeight: 700,
                      color: labelInside ? "white" : bgColor,
                      whiteSpace: "nowrap",
                      pointerEvents: "none",
                    }}>
                      {dept.total} {dept.total === 1 ? "vaga" : "vagas"}
                    </span>
                  </div>
                  <div className="chart-bar-value">{dept.total}</div>
                </div>
              );
            })}
          </div>

          <div className="two-col">
            <div>
              <h3 style={{ fontSize: 18, marginBottom: 16, fontWeight: 700 }}>Tipo de Vaga</h3>
              <div className="metric-card" style={{ textAlign: 'left' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                  <span><strong>Improdutiva</strong> (custos internos)</span>
                  <span className="badge badge-orange">{data.summary.unproductiveCount} ({data.summary.totalActive > 0 ? Math.round((data.summary.unproductiveCount / data.summary.totalActive) * 100) : 0}%)</span>
                </div>
                <div className="progress-bar"><div className="progress-fill orange" style={{ width: `${data.summary.totalActive > 0 ? Math.round((data.summary.unproductiveCount / data.summary.totalActive) * 100) : 0}%` }} /></div>
                <p style={{ fontSize: 12, color: '#888', marginTop: 6 }}>Vagas que geram custo sem faturamento direto ao cliente</p>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 16, marginBottom: 12 }}>
                  <span><strong>Produtiva</strong> (gera receita)</span>
                  <span className="badge badge-green">{data.summary.productiveCount} ({data.summary.totalActive > 0 ? Math.round((data.summary.productiveCount / data.summary.totalActive) * 100) : 0}%)</span>
                </div>
                <div className="progress-bar"><div className="progress-fill green" style={{ width: `${data.summary.totalActive > 0 ? Math.round((data.summary.productiveCount / data.summary.totalActive) * 100) : 0}%` }} /></div>
                <p style={{ fontSize: 12, color: '#888', marginTop: 6 }}>Vagas que geram faturamento direto quando preenchidas</p>
              </div>
            </div>
            <div>
              <h3 style={{ fontSize: 18, marginBottom: 16, fontWeight: 700 }}>Recrutadores (Top 5)</h3>
              <div className="metric-card" style={{ textAlign: 'left' }}>
                {data.byRecruiter.slice(0, 5).map((r, idx) => {
                  const pct = data.summary.totalActive > 0 ? Math.round((r.count / data.summary.totalActive) * 100) : 0;
                  return (
                    <div key={r.name} style={{ marginTop: idx === 0 ? 0 : 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                        <span style={{ fontSize: 13 }}><strong>{r.name}</strong></span>
                        <span className="badge badge-blue">{r.count} ({pct}%)</span>
                      </div>
                      <div className="progress-bar"><div className="progress-fill blue" style={{ width: `${Math.max(5, (r.count / Math.max(...data.byRecruiter.map(x => x.count))) * 100)}%` }} /></div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {aiAnalysis?.departmentInsight && (
            <div className="alert-box warning">
              <h4>Insight de Departamentos</h4>
              <EditableText value={aiAnalysis.departmentInsight} onChange={(v) => updateAI(a => ({ ...a, departmentInsight: v }))} />
            </div>
          )}
        </div>

        {/* SECTION 6 - BOTTLENECKS */}
        <div className="ar-section page-break" id="gargalos">
          <div className="section-header">
            <div className="section-number">6</div>
            <div>
              <div className="section-title">Analise de Gargalos</div>
              <div className="section-subtitle">Onde o processo de recrutamento esta travando</div>
            </div>
          </div>

          <h3 style={{ fontSize: 18, margin: '20px 0 16px', fontWeight: 700 }}>Pipeline de Recrutamento - Pontos de Estrangulamento</h3>
          <div className="pipeline-flow">
            {data.byStatus.map((s, idx) => (
              <div key={s.status} style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
                {idx > 0 && <div className="pipeline-arrow">&rarr;</div>}
                <div style={{ flex: 1, textAlign: 'center' }}>
                  <div style={{
                    background: s.count > 50 ? '#fde8e8' : s.count > 20 ? '#fef3e2' : '#e8f0fe',
                    borderRadius: 8,
                    padding: 16,
                    minHeight: 50,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}>
                    <strong style={{ fontSize: 14 }}>{statusLabels[s.status] || s.status}</strong>
                  </div>
                  <div style={{ fontSize: 24, fontWeight: 800, color: s.count > 50 ? '#e74c3c' : s.count > 20 ? '#f39c12' : '#27ae60', marginTop: 8 }}>{s.count}</div>
                  <div style={{ fontSize: 11, color: '#888' }}>{s.avgDays} dias</div>
                </div>
              </div>
            ))}
          </div>

          {aiAnalysis && aiAnalysis.bottlenecks.length > 0 ? (
            aiAnalysis.bottlenecks.map((bn, idx) => (
              <div className={`alert-box ${idx % 2 === 1 ? 'warning' : ''}`} key={idx}>
                <EditableText value={bn.title} onChange={(v) => updateAI(a => { const arr = [...a.bottlenecks]; arr[idx] = { ...arr[idx], title: v }; return { ...a, bottlenecks: arr }; })} tag="h4" />
                <EditableText value={bn.text} onChange={(v) => updateAI(a => { const arr = [...a.bottlenecks]; arr[idx] = { ...arr[idx], text: v }; return { ...a, bottlenecks: arr }; })} />
              </div>
            ))
          ) : !aiAnalysis ? (
            <div className="ai-placeholder">
              <h4>Analise de gargalos disponivel com IA</h4>
              <p>Clique em "Gerar Analise IA" para obter diagnostico detalhado dos gargalos no pipeline.</p>
            </div>
          ) : null}

          <h3 style={{ fontSize: 18, margin: '30px 0 16px', fontWeight: 700 }}>Indicadores de Eficiencia</h3>
          <div className="metric-grid">
            <div className="metric-card">
              <div className="value danger">{data.summary.outsideSLA}</div>
              <div className="metric-label">Vagas Fora do SLA</div>
              <div className="progress-bar"><div className="progress-fill red" style={{ width: `${data.summary.slaPercent}%` }} /></div>
              <p style={{ fontSize: 11, color: '#888', marginTop: 4 }}>{data.summary.slaPercent}% do total</p>
            </div>
            <div className="metric-card">
              <div className="value success">{data.summary.withinSLA}</div>
              <div className="metric-label">Vagas Dentro do SLA</div>
              <div className="progress-bar"><div className="progress-fill green" style={{ width: `${data.summary.withinSLAPercent}%` }} /></div>
              <p style={{ fontSize: 11, color: '#888', marginTop: 4 }}>{data.summary.withinSLAPercent}% do total</p>
            </div>
            <div className="metric-card">
              <div className="value warning">{data.closedJobs}</div>
              <div className="metric-label">Fechadas no Historico</div>
              <div className="progress-bar"><div className="progress-fill orange" style={{ width: `${data.totalJobsInSystem > 0 ? Math.round((data.closedJobs / data.totalJobsInSystem) * 100) : 0}%` }} /></div>
              <p style={{ fontSize: 11, color: '#888', marginTop: 4 }}>{data.totalJobsInSystem > 0 ? Math.round((data.closedJobs / data.totalJobsInSystem) * 100) : 0}% do total historico</p>
            </div>
          </div>
        </div>

        {/* SECTION 7 - STRATEGIES (AI ONLY) */}
        {aiAnalysis && aiAnalysis.strategies.length > 0 && (
          <div className="ar-section page-break" id="estrategias">
            <div className="section-header">
              <div className="section-number">7</div>
              <div>
                <div className="section-title">Estrategias Recomendadas</div>
                <div className="section-subtitle">Acoes baseadas em dados e melhores praticas de mercado</div>
              </div>
            </div>

            {aiAnalysis.strategies.map((strategy, idx) => {
              const borderColor = getPriorityBorderColor(strategy.priority);
              const priorityClass = getPriorityClass(strategy.priority);
              return (
                <div className="strategy-card" key={idx} style={{ borderLeft: `4px solid ${borderColor}` }}>
                  <h4>
                    <span className="icon" style={{ background: `${borderColor}20`, color: borderColor }}>{idx + 1}</span>
                    <EditableText
                      value={strategy.title}
                      onChange={(v) => updateAI(a => { const arr = [...a.strategies]; arr[idx] = { ...arr[idx], title: v }; return { ...a, strategies: arr }; })}
                      tag="span"
                    /> <span className={`action-priority ${priorityClass}`}>{strategy.priority}</span>
                  </h4>
                  <ul>
                    {strategy.items.map((item, i) => (
                      <EditableText
                        key={i}
                        value={item}
                        onChange={(v) => updateAI(a => { const arr = [...a.strategies]; const items = [...arr[idx].items]; items[i] = v; arr[idx] = { ...arr[idx], items }; return { ...a, strategies: arr }; })}
                        tag="li"
                      />
                    ))}
                  </ul>
                  <EditableText
                    value={strategy.impact}
                    onChange={(v) => updateAI(a => { const arr = [...a.strategies]; arr[idx] = { ...arr[idx], impact: v }; return { ...a, strategies: arr }; })}
                    style={{ fontSize: 13, color: borderColor, fontWeight: 600, marginTop: 10 }}
                  />
                </div>
              );
            })}
          </div>
        )}

        {/* SECTION 8 - 90-DAY ACTION PLAN (AI ONLY) */}
        {aiAnalysis && aiAnalysis.actionPlan.length > 0 && (
          <div className="ar-section page-break" id="plano">
            <div className="section-header">
              <div className="section-number">8</div>
              <div>
                <div className="section-title">Plano de Acao - 90 Dias</div>
                <div className="section-subtitle">Cronograma detalhado para eliminacao do backlog</div>
              </div>
            </div>

            <div className="ar-timeline">
              {aiAnalysis.actionPlan.map((phase, idx) => (
                <div className="timeline-item" key={idx}>
                  <h5>
                    <EditableText
                      value={`${phase.period}: ${phase.title}`}
                      onChange={(v) => updateAI(a => { const arr = [...a.actionPlan]; const parts = v.split(':'); arr[idx] = { ...arr[idx], period: (parts[0] || '').trim(), title: (parts.slice(1).join(':') || '').trim() }; return { ...a, actionPlan: arr }; })}
                      tag="span"
                    />
                  </h5>
                  <EditableText
                    value={phase.dateRange}
                    onChange={(v) => updateAI(a => { const arr = [...a.actionPlan]; arr[idx] = { ...arr[idx], dateRange: v }; return { ...a, actionPlan: arr }; })}
                    tag="div"
                    className="period"
                  />
                  <EditableText
                    value={phase.text}
                    onChange={(v) => updateAI(a => { const arr = [...a.actionPlan]; arr[idx] = { ...arr[idx], text: v }; return { ...a, actionPlan: arr }; })}
                  />
                </div>
              ))}
            </div>

            {aiAnalysis.planGoal && (
              <div className="alert-box success">
                <EditableText
                  value={aiAnalysis.planGoal}
                  onChange={(v) => updateAI(a => ({ ...a, planGoal: v }))}
                  tag="h4"
                />
                {aiAnalysis.planGoalDesc && (
                  <EditableText value={aiAnalysis.planGoalDesc} onChange={(v) => updateAI(a => ({ ...a, planGoalDesc: v }))} />
                )}
              </div>
            )}
          </div>
        )}

        {/* SECTION 9 - ROI (AI ONLY) */}
        {aiAnalysis && aiAnalysis.roiRecovery && (
          <div className="ar-section page-break" id="roi">
            <div className="section-header">
              <div className="section-number">9</div>
              <div>
                <div className="section-title">Projecao de ROI e Resultados</div>
                <div className="section-subtitle">Retorno esperado sobre o investimento em aceleracao do recrutamento</div>
              </div>
            </div>

            <div className="roi-card">
              <h3>Recuperacao de Faturamento Estimada em 90 Dias</h3>
              <div className="roi-value">
                <EditableText value={aiAnalysis.roiRecovery} onChange={(v) => updateAI(a => ({ ...a, roiRecovery: v }))} tag="span" />
              </div>
              <div className="roi-desc">
                <EditableText value={aiAnalysis.roiRecoveryDesc} onChange={(v) => updateAI(a => ({ ...a, roiRecoveryDesc: v }))} tag="span" />
              </div>
            </div>

            {aiAnalysis.roiInitiatives.length > 0 && (
              <>
                <h3 style={{ fontSize: 18, margin: '20px 0 12px', fontWeight: 700 }}>Investimento vs Retorno</h3>
                <table>
                  <thead>
                    <tr>
                      <th>Iniciativa</th>
                      <th>Investimento Estimado</th>
                      <th>Retorno Esperado</th>
                      <th>ROI</th>
                    </tr>
                  </thead>
                  <tbody>
                    {aiAnalysis.roiInitiatives.map((init, idx) => (
                      <tr key={idx}>
                        <td><strong>{init.name}</strong></td>
                        <td>{init.investment}</td>
                        <td>{init.returnExpected}</td>
                        <td><span className="badge badge-green">{init.roi}</span></td>
                      </tr>
                    ))}
                    <tr style={{ background: '#f0f4ff' }}>
                      <td><strong>TOTAL INVESTIMENTO</strong></td>
                      <td><strong>{aiAnalysis.roiTotalInvestment}</strong></td>
                      <td><strong>{aiAnalysis.roiTotalHires}</strong></td>
                      <td><strong style={{ color: '#27ae60' }}>{aiAnalysis.roiTotalROI}</strong></td>
                    </tr>
                  </tbody>
                </table>
              </>
            )}

            {aiAnalysis.roiMetrics.length > 0 && (
              <div className="metric-grid">
                {aiAnalysis.roiMetrics.map((m, idx) => (
                  <div className="metric-card" key={idx}>
                    <div className="value success">{m.value}</div>
                    <div className="metric-label">{m.label}</div>
                    <p style={{ fontSize: 11, color: '#888', marginTop: 4 }}>{m.desc}</p>
                  </div>
                ))}
              </div>
            )}

            {aiAnalysis.roiOptimisticScenario && (
              <div className="alert-box success">
                <h4>Cenario Otimista</h4>
                <EditableText value={aiAnalysis.roiOptimisticScenario} onChange={(v) => updateAI(a => ({ ...a, roiOptimisticScenario: v }))} />
              </div>
            )}
          </div>
        )}

        {/* SECTION 10 - CONCLUSION (AI ONLY) */}
        {aiAnalysis && aiAnalysis.conclusionSummary && (
          <div className="ar-section page-break" id="conclusao">
            <div className="section-header">
              <div className="section-number">10</div>
              <div>
                <div className="section-title">Conclusao e Proximos Passos</div>
                <div className="section-subtitle">Resumo das acoes prioritarias e governanca do plano</div>
              </div>
            </div>

            <div className="exec-summary">
              <EditableText value={aiAnalysis.conclusionSummary} onChange={(v) => updateAI(a => ({ ...a, conclusionSummary: v }))} />
            </div>

            {aiAnalysis.top5Actions.length > 0 && (
              <>
                <h3 style={{ fontSize: 18, margin: '30px 0 16px', fontWeight: 700 }}>Top {aiAnalysis.top5Actions.length} Acoes Prioritarias - Proximas 48 Horas</h3>
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Acao</th>
                      <th>Responsavel</th>
                      <th>Prazo</th>
                      <th>Impacto</th>
                    </tr>
                  </thead>
                  <tbody>
                    {aiAnalysis.top5Actions.map((action, idx) => {
                      const badge = getImpactBadge(action.impact);
                      return (
                        <tr key={idx}>
                          <td><strong>{idx + 1}</strong></td>
                          <td>{action.action}</td>
                          <td>{action.responsible}</td>
                          <td>{action.deadline}</td>
                          <td><span className={`badge ${badge.cls}`}>{badge.label}</span></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </>
            )}

            <h3 style={{ fontSize: 18, margin: '30px 0 16px', fontWeight: 700 }}>Governanca do Plano</h3>
            <div className="two-col">
              <div className="strategy-card">
                <h4><span className="icon" style={{ background: '#e8f0fe', color: '#3498db' }}>&#9679;</span> Reunioes de Acompanhamento</h4>
                <ul>
                  {aiAnalysis.governanceMeetings.map((m, idx) => (
                    <EditableText key={idx} value={m} onChange={(v) => updateAI(a => { const arr = [...a.governanceMeetings]; arr[idx] = v; return { ...a, governanceMeetings: arr }; })} tag="li" />
                  ))}
                </ul>
              </div>
              <div className="strategy-card">
                <h4><span className="icon" style={{ background: '#e8f8f0', color: '#27ae60' }}>&#9679;</span> KPIs de Monitoramento</h4>
                <ul>
                  {aiAnalysis.governanceKPIs.map((k, idx) => (
                    <EditableText key={idx} value={k} onChange={(v) => updateAI(a => { const arr = [...a.governanceKPIs]; arr[idx] = v; return { ...a, governanceKPIs: arr }; })} tag="li" />
                  ))}
                </ul>
              </div>
            </div>

            {aiAnalysis.finalGoal && (
              <div className="roi-card" style={{ marginTop: 30 }}>
                <h3>Resultado Esperado em 90 Dias</h3>
                <div className="roi-value">
                  <EditableText value={aiAnalysis.finalGoal} onChange={(v) => updateAI(a => ({ ...a, finalGoal: v }))} tag="span" />
                </div>
                <div className="roi-desc">
                  <EditableText value={aiAnalysis.finalGoalDesc} onChange={(v) => updateAI(a => ({ ...a, finalGoalDesc: v }))} tag="span" />
                </div>
              </div>
            )}
          </div>
        )}

        {/* AI NOT GENERATED - PLACEHOLDER FOR SECTIONS 7-10 */}
        {!aiAnalysis && (
          <div className="ar-section" style={{ padding: '60px', textAlign: 'center' }}>
            <div className="ai-placeholder">
              <h4>Secoes 7 a 10 disponiveis com Analise de IA</h4>
              <p>Clique em "Gerar Analise IA" no topo da pagina para gerar automaticamente:<br />Estrategias Recomendadas, Plano de Acao 90 Dias, Projecao de ROI e Conclusao.</p>
            </div>
          </div>
        )}

        {/* FOOTER */}
        <div className="footer-doc">
          <h2>{data.organizationName}</h2>
          <p>{companiesListStr}</p>
          <p style={{ marginTop: 16 }}>Documento confidencial - Uso exclusivo da diretoria | {reportMonth}</p>
          <p>Elaborado por: Gente &amp; Pessoas - VagasPro | Dados extraidos em {reportDate}</p>
          {aiAnalysis && <p>Analise estrategica gerada por Inteligencia Artificial (OpenAI ChatGPT)</p>}
          <p style={{ marginTop: 8, fontSize: 11, opacity: 0.5 }}>Base de dados: {data.totalJobsInSystem} vagas historicas | Filtro: vagas com status ativo | Exclui vagas fechadas e canceladas</p>
        </div>
      </div>
    </div>
  );
}
