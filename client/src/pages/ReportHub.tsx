import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation, Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  FileText,
  Plus,
  Sparkles,
  Trash2,
  Eye,
  MessageSquare,
  Send,
  Clock,
  Search,
  Bot,
  User,
  Loader2,
  AlertTriangle,
  ChevronRight,
  Brain,
  RefreshCw,
  BarChart3,
  ArrowRight,
  Zap,
  TrendingUp,
  Target,
  X,
  Activity,
} from "lucide-react";

interface AiReport {
  id: string;
  organizationId: string;
  createdBy: string;
  title: string;
  reportType: string;
  prompt: string | null;
  clientFilter: string | null;
  companyFilter: string | null;
  reportData: any;
  aiAnalysis: any;
  chatHistory: ChatMessage[];
  status: string;
  createdAt: string;
  updatedAt: string;
}

interface ChatMessage {
  role: string;
  content: string;
  timestamp: string;
}

export default function ReportHub() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newPrompt, setNewPrompt] = useState("");
  const [selectedReport, setSelectedReport] = useState<AiReport | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [selectedClientIds, setSelectedClientIds] = useState<string[]>([]);
  const [clientSearch, setClientSearch] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);

  const { data: reports, isLoading } = useQuery<AiReport[]>({
    queryKey: ["/api/ai-reports"],
    staleTime: 30000,
  });

  const { data: clientsList } = useQuery<any[]>({
    queryKey: ["/api/clients"],
    staleTime: 120000,
  });

  const { data: reportBaseData, isLoading: isLoadingBase } = useQuery<any>({
    queryKey: ["/api/reports/recruitment-audit"],
    staleTime: 60000,
    refetchOnWindowFocus: false,
  });

  const createMutation = useMutation({
    mutationFn: async (data: { title: string; prompt: string }) => {
      const res = await apiRequest("POST", "/api/ai-reports", data);
      return res.json();
    },
    onSuccess: async (report: AiReport) => {
      qc.invalidateQueries({ queryKey: ["/api/ai-reports"] });
      setShowCreateDialog(false);
      setNewTitle("");
      setNewPrompt("");

      toast({ title: "Gerando relatorio...", description: "A IA esta analisando seus dados. Isso pode levar ate 1 minuto." });
      try {
        let baseData = reportBaseData;
        if (!baseData) {
          const baseRes = await fetch("/api/reports/recruitment-audit", { credentials: "include" });
          if (baseRes.ok) {
            baseData = await baseRes.json();
          }
        }
        if (!baseData || !baseData.summary) {
          toast({ title: "Erro ao gerar", description: "Dados base nao puderam ser carregados. Tente regenerar o relatorio.", variant: "destructive" });
          await apiRequest("PATCH", `/api/ai-reports/${report.id}`, { status: "error" });
          qc.invalidateQueries({ queryKey: ["/api/ai-reports"] });
          return;
        }
        const res = await apiRequest("POST", `/api/ai-reports/${report.id}/generate`, {
          reportData: baseData,
          prompt: newPrompt || undefined,
        });
        const result = await res.json();
        if (result.success) {
          toast({ title: "Relatorio gerado!", description: "A analise de IA foi concluida com sucesso." });
          qc.invalidateQueries({ queryKey: ["/api/ai-reports"] });
        }
      } catch (err: any) {
        toast({ title: "Erro ao gerar", description: err.message, variant: "destructive" });
        try {
          await apiRequest("PATCH", `/api/ai-reports/${report.id}`, { status: "error" });
          qc.invalidateQueries({ queryKey: ["/api/ai-reports"] });
        } catch (_) {}
      }
    },
    onError: (err: any) => {
      toast({ title: "Erro ao criar relatorio", description: err.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/ai-reports/${id}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/ai-reports"] });
      setDeleteConfirm(null);
      if (selectedReport) setSelectedReport(null);
      toast({ title: "Relatorio excluido" });
    },
  });

  const handleSendChat = async () => {
    if (!chatInput.trim() || !selectedReport || isSending) return;
    const msg = chatInput.trim();
    setChatInput("");
    setIsSending(true);
    try {
      const res = await apiRequest("POST", `/api/ai-reports/${selectedReport.id}/chat`, { message: msg });
      const result = await res.json();
      if (result.success) {
        setSelectedReport(prev => prev ? {
          ...prev,
          chatHistory: result.chatHistory,
          aiAnalysis: result.updatedAnalysis,
        } : null);
        qc.invalidateQueries({ queryKey: ["/api/ai-reports"] });
      }
    } catch (err: any) {
      toast({ title: "Erro no chat", description: err.message, variant: "destructive" });
    } finally {
      setIsSending(false);
    }
  };

  const handleRegenerate = async (report: AiReport) => {
    if (!reportBaseData) {
      toast({ title: "Dados nao carregados", description: "Aguarde o carregamento dos dados base.", variant: "destructive" });
      return;
    }
    toast({ title: "Regenerando...", description: "A IA esta reprocessando o relatorio." });
    try {
      const res = await apiRequest("POST", `/api/ai-reports/${report.id}/generate`, {
        reportData: reportBaseData,
        prompt: report.prompt || undefined,
      });
      const result = await res.json();
      if (result.success) {
        toast({ title: "Relatorio regenerado!", description: "A nova analise foi gerada com sucesso." });
        qc.invalidateQueries({ queryKey: ["/api/ai-reports"] });
        if (selectedReport?.id === report.id) {
          setSelectedReport(result.report);
        }
      }
    } catch (err: any) {
      toast({ title: "Erro ao regenerar", description: err.message, variant: "destructive" });
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [selectedReport?.chatHistory]);

  const filteredReports = (reports || []).filter(r =>
    r.title.toLowerCase().includes(search.toLowerCase()) ||
    (r.prompt || "").toLowerCase().includes(search.toLowerCase())
  );

  const completedCount = (reports || []).filter(r => r.status === 'completed').length;
  const totalChats = (reports || []).reduce((sum, r) => sum + (r.chatHistory?.filter((c: ChatMessage) => c.role === 'user').length || 0), 0);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "completed":
        return <Badge className="bg-emerald-500/15 text-emerald-600 border-emerald-200/50 text-[10px] font-medium" data-testid="badge-status-completed">Concluido</Badge>;
      case "generating":
        return <Badge className="bg-amber-500/15 text-amber-600 border-amber-200/50 text-[10px] font-medium" data-testid="badge-status-generating"><Loader2 className="h-2.5 w-2.5 animate-spin mr-1" />Gerando</Badge>;
      case "error":
        return <Badge className="bg-red-500/15 text-red-600 border-red-200/50 text-[10px] font-medium" data-testid="badge-status-error">Erro</Badge>;
      default:
        return <Badge variant="outline" className="text-[10px]" data-testid="badge-status-default">{status}</Badge>;
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="relative overflow-hidden border-b bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950">
        <div className="absolute inset-0">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl" />
          <div className="absolute bottom-0 right-1/4 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-cyan-500/5 rounded-full blur-3xl" />
        </div>

        <div className="relative z-10 px-6 py-8 md:py-10">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="relative">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-2xl shadow-blue-500/30">
                  <Brain className="h-7 w-7 text-white" />
                </div>
                <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 border-2 border-slate-900 flex items-center justify-center">
                  <Sparkles className="h-2.5 w-2.5 text-white" />
                </div>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">
                  Relatorios com IA
                </h1>
                <p className="text-sm text-blue-200/70 mt-0.5">
                  Crie, gerencie e refine relatorios com inteligencia artificial
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden md:flex items-center gap-6 mr-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-white">{(reports || []).length}</div>
                  <div className="text-[10px] text-blue-300/60 uppercase tracking-wider font-medium">Relatorios</div>
                </div>
                <div className="w-px h-8 bg-white/10" />
                <div className="text-center">
                  <div className="text-2xl font-bold text-white">{completedCount}</div>
                  <div className="text-[10px] text-blue-300/60 uppercase tracking-wider font-medium">Concluidos</div>
                </div>
                <div className="w-px h-8 bg-white/10" />
                <div className="text-center">
                  <div className="text-2xl font-bold text-white">{totalChats}</div>
                  <div className="text-[10px] text-blue-300/60 uppercase tracking-wider font-medium">Refinamentos</div>
                </div>
              </div>
              <Button
                onClick={() => setShowCreateDialog(true)}
                className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white shadow-xl shadow-blue-500/25 border-0 h-11 px-5"
                data-testid="button-create-report-hero"
              >
                <Sparkles className="h-4 w-4 mr-2" />
                Novo Relatorio IA
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <div className={`flex-1 flex flex-col min-h-0 overflow-auto p-6 ${chatOpen && selectedReport ? 'pr-3' : ''}`}>
          <Link href="/reports/recruitment-audit/live" className="block mb-6 no-underline">
            <div
              className="rounded-xl border border-white/10 bg-gradient-to-r from-slate-50 to-blue-50/50 dark:from-slate-900/50 dark:to-blue-950/30 cursor-pointer hover:shadow-lg transition-all group overflow-hidden relative"
              data-testid="card-live-report"
            >
              <div className="absolute top-0 right-0 w-40 h-40 bg-gradient-to-bl from-blue-500/5 to-transparent rounded-bl-full" />
              <div className="p-5 relative flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-blue-500/20 group-hover:scale-105 transition-transform">
                      <Activity className="h-5 w-5 text-white" />
                    </div>
                    <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 rounded-full border-2 border-white dark:border-slate-900 animate-pulse" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-base text-foreground">Relatorio de Auditoria de Recrutamento</h3>
                      <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-200/50 text-[10px] font-medium">AO VIVO</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      Relatorio padrao completo com dados em tempo real, analise de IA, impressao e exportacao HTML
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="hidden sm:flex items-center gap-4 mr-4 text-muted-foreground whitespace-nowrap">
                    <div className="flex items-center gap-1.5 text-xs whitespace-nowrap">
                      <BarChart3 className="h-3.5 w-3.5 flex-shrink-0" />
                      <span>Metricas</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs whitespace-nowrap">
                      <Brain className="h-3.5 w-3.5 flex-shrink-0" />
                      <span>Analise IA</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs whitespace-nowrap">
                      <FileText className="h-3.5 w-3.5 flex-shrink-0" />
                      <span>Exportar</span>
                    </div>
                  </div>
                  <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-blue-500 group-hover:translate-x-1 transition-all" />
                </div>
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-3 mb-5">
            <div className="flex items-center gap-2">
              <div className="w-1 h-5 bg-gradient-to-b from-blue-500 to-purple-500 rounded-full" />
              <h3 className="text-sm font-semibold text-foreground">Relatorios Personalizados</h3>
            </div>
            <div className="flex-1 h-px bg-border/50" />
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Buscar..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9 h-8 w-48 text-xs bg-muted/30"
                data-testid="input-search-reports"
              />
            </div>
            <Badge variant="outline" className="text-[10px] bg-muted/30" data-testid="badge-report-count">
              {filteredReports.length}
            </Badge>
          </div>

          {isLoading ? (
            <div className="grid gap-4 grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
              {[1, 2, 3].map(i => (
                <div key={i} className="rounded-xl border bg-card p-5 space-y-3">
                  <div className="flex items-center gap-3">
                    <Skeleton className="h-10 w-10 rounded-lg" />
                    <div className="flex-1">
                      <Skeleton className="h-4 w-3/4 mb-1.5" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                  </div>
                  <Skeleton className="h-16 w-full rounded-lg" />
                  <Skeleton className="h-8 w-full" />
                </div>
              ))}
            </div>
          ) : filteredReports.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center" data-testid="empty-reports-state">
              <div className="relative mb-8">
                <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-blue-500/10 to-purple-500/10 flex items-center justify-center">
                  <Brain className="h-12 w-12 text-blue-500/40" />
                </div>
                <div className="absolute -top-2 -right-2 w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-purple-500/30 animate-bounce">
                  <Sparkles className="h-5 w-5 text-white" />
                </div>
              </div>
              <h3 className="text-lg font-semibold mb-2">Crie seu primeiro relatorio com IA</h3>
              <p className="text-muted-foreground text-sm max-w-sm mb-6">
                Cada relatorio e independente com seu proprio prompt personalizado. Use a IA para gerar insights estrategicos.
              </p>
              <Button
                onClick={() => setShowCreateDialog(true)}
                className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white shadow-lg shadow-blue-500/25 border-0"
                data-testid="button-create-first-report"
              >
                <Plus className="h-4 w-4 mr-2" />
                Criar Primeiro Relatorio
              </Button>
            </div>
          ) : (
            <div className="grid gap-4 grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
              {filteredReports.map(report => {
                const isSelected = selectedReport?.id === report.id;
                const chatCount = report.chatHistory?.filter((c: ChatMessage) => c.role === 'user').length || 0;
                return (
                  <div
                    key={report.id}
                    className={`group rounded-xl border bg-card overflow-hidden transition-all cursor-pointer hover:shadow-lg ${
                      isSelected ? 'ring-2 ring-blue-500/40 shadow-lg shadow-blue-500/10 border-blue-300/50' : 'hover:border-blue-200/50'
                    }`}
                    onClick={() => { setSelectedReport(report); setChatOpen(true); }}
                    data-testid={`card-report-${report.id}`}
                  >
                    <div className={`h-1 w-full ${
                      report.status === 'completed' ? 'bg-gradient-to-r from-emerald-400 to-cyan-400' :
                      report.status === 'generating' ? 'bg-gradient-to-r from-amber-400 to-orange-400 animate-pulse' :
                      report.status === 'error' ? 'bg-gradient-to-r from-red-400 to-pink-400' :
                      'bg-gradient-to-r from-gray-300 to-gray-400'
                    }`} />

                    <div className="p-5">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500/10 to-purple-500/10 flex items-center justify-center flex-shrink-0 group-hover:from-blue-500/20 group-hover:to-purple-500/20 transition-colors">
                            <Sparkles className="h-4.5 w-4.5 text-blue-600" />
                          </div>
                          <div className="min-w-0">
                            <h4 className="font-semibold text-sm truncate leading-tight" data-testid={`text-report-title-${report.id}`}>
                              {report.title}
                            </h4>
                            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mt-1">
                              <Clock className="h-3 w-3" />
                              {new Date(report.createdAt).toLocaleDateString('pt-BR', {
                                day: '2-digit', month: 'short', year: 'numeric',
                                hour: '2-digit', minute: '2-digit',
                              })}
                            </div>
                          </div>
                        </div>
                        {getStatusBadge(report.status)}
                      </div>

                      {report.prompt && (
                        <div className="mb-3 px-3 py-2 rounded-lg bg-gradient-to-r from-blue-50/50 to-purple-50/50 dark:from-blue-950/20 dark:to-purple-950/20 border border-blue-100/50 dark:border-blue-800/30">
                          <p className="text-[11px] text-blue-700/70 dark:text-blue-300/70 line-clamp-2 italic">
                            "{report.prompt}"
                          </p>
                        </div>
                      )}

                      {report.aiAnalysis?.executiveSummary && (
                        <p className="text-xs text-muted-foreground line-clamp-2 mb-3 leading-relaxed">
                          {report.aiAnalysis.executiveSummary.substring(0, 180)}...
                        </p>
                      )}

                      <div className="flex items-center gap-1.5 pt-3 border-t border-border/50">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-[11px] gap-1 px-2 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-blue-950/30"
                          onClick={e => { e.stopPropagation(); navigate(`/reports/recruitment-audit/${report.id}`); }}
                          disabled={report.status !== 'completed'}
                          data-testid={`button-view-report-${report.id}`}
                        >
                          <Eye className="h-3 w-3" />
                          Ver
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-[11px] gap-1 px-2 hover:bg-purple-50 hover:text-purple-600 dark:hover:bg-purple-950/30"
                          onClick={e => { e.stopPropagation(); setSelectedReport(report); setChatOpen(true); }}
                          data-testid={`button-chat-report-${report.id}`}
                        >
                          <MessageSquare className="h-3 w-3" />
                          Chat
                          {chatCount > 0 && (
                            <span className="ml-0.5 bg-purple-500/15 text-purple-600 rounded-full w-4 h-4 flex items-center justify-center text-[9px] font-bold">
                              {chatCount}
                            </span>
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-[11px] gap-1 px-2 hover:bg-amber-50 hover:text-amber-600 dark:hover:bg-amber-950/30"
                          onClick={e => { e.stopPropagation(); handleRegenerate(report); }}
                          data-testid={`button-regenerate-report-${report.id}`}
                        >
                          <RefreshCw className="h-3 w-3" />
                        </Button>
                        <div className="flex-1" />
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 text-muted-foreground/40 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                          onClick={e => { e.stopPropagation(); setDeleteConfirm(report.id); }}
                          data-testid={`button-delete-report-${report.id}`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}

              <div
                className="rounded-xl border-2 border-dashed border-border/50 hover:border-blue-300/50 flex flex-col items-center justify-center p-8 cursor-pointer transition-all hover:bg-blue-50/30 dark:hover:bg-blue-950/10 group"
                onClick={() => setShowCreateDialog(true)}
                data-testid="card-create-new"
              >
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500/10 to-purple-500/10 flex items-center justify-center mb-3 group-hover:from-blue-500/20 group-hover:to-purple-500/20 transition-colors">
                  <Plus className="h-5 w-5 text-blue-500/50 group-hover:text-blue-500 transition-colors" />
                </div>
                <span className="text-sm font-medium text-muted-foreground group-hover:text-blue-600 transition-colors">Novo Relatorio</span>
              </div>
            </div>
          )}
        </div>

        {chatOpen && selectedReport && (
          <div className="w-[420px] border-l flex flex-col min-h-0 bg-gradient-to-b from-background to-muted/20" data-testid="panel-chat">
            <div className="p-4 border-b flex items-center justify-between flex-shrink-0 bg-gradient-to-r from-background to-blue-50/30 dark:to-blue-950/20">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center flex-shrink-0">
                  <Bot className="h-4 w-4 text-white" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-sm truncate">{selectedReport.title}</h3>
                  <p className="text-[11px] text-muted-foreground">Refine este relatorio com IA</p>
                </div>
              </div>
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0 hover:bg-red-50 hover:text-red-500" onClick={() => setChatOpen(false)} data-testid="button-close-chat">
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex-1 overflow-auto p-4 space-y-3 min-h-0">
              {(!selectedReport.chatHistory || selectedReport.chatHistory.length === 0) ? (
                <div className="flex flex-col items-center justify-center h-full text-center py-8">
                  <div className="relative mb-4">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500/10 to-purple-500/10 flex items-center justify-center">
                      <Bot className="h-8 w-8 text-blue-500/30" />
                    </div>
                  </div>
                  <p className="text-sm font-medium mb-1">Assistente de Relatorios</p>
                  <p className="text-xs text-muted-foreground mb-5 max-w-[250px]">
                    Peça para refinar, detalhar ou modificar qualquer parte do relatorio
                  </p>
                  <div className="space-y-2 w-full">
                    {[
                      { icon: Target, text: "Detalhe mais a analise da localidade X" },
                      { icon: TrendingUp, text: "Adicione estrategias para reducao de turnover" },
                      { icon: Zap, text: "Refaca o sumario executivo com foco em ROI" },
                    ].map((suggestion, i) => (
                      <button
                        key={i}
                        className="w-full flex items-center gap-2.5 text-left text-xs p-3 rounded-lg border border-border/50 hover:border-blue-200 hover:bg-blue-50/50 dark:hover:bg-blue-950/20 transition-all text-muted-foreground hover:text-foreground group"
                        onClick={() => setChatInput(suggestion.text)}
                        data-testid={`button-suggestion-${i}`}
                      >
                        <suggestion.icon className="h-3.5 w-3.5 text-blue-500/40 group-hover:text-blue-500 flex-shrink-0 transition-colors" />
                        {suggestion.text}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                selectedReport.chatHistory
                  .filter((m: ChatMessage) => m.role !== 'system')
                  .map((msg: ChatMessage, i: number) => (
                    <div
                      key={i}
                      className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                      data-testid={`chat-message-${i}`}
                    >
                      {msg.role !== 'user' && (
                        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center flex-shrink-0 mt-0.5 shadow-sm">
                          <Bot className="h-3.5 w-3.5 text-white" />
                        </div>
                      )}
                      <div className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm ${
                        msg.role === 'user'
                          ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-sm shadow-blue-500/20'
                          : 'bg-white dark:bg-slate-800 border border-border/50 shadow-sm'
                      }`}>
                        <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed">{msg.content}</p>
                        <p className={`text-[10px] mt-1.5 ${msg.role === 'user' ? 'text-blue-200' : 'text-muted-foreground/50'}`}>
                          {new Date(msg.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                      {msg.role === 'user' && (
                        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-slate-600 to-slate-700 flex items-center justify-center flex-shrink-0 mt-0.5 shadow-sm">
                          <User className="h-3.5 w-3.5 text-white" />
                        </div>
                      )}
                    </div>
                  ))
              )}
              <div ref={chatEndRef} />
            </div>

            <div className="p-3 border-t flex-shrink-0 bg-background">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    placeholder="Peça para a IA refinar..."
                    value={chatInput}
                    onChange={e => setChatInput(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendChat(); } }}
                    disabled={isSending || selectedReport.status !== 'completed'}
                    className="pr-3 bg-muted/30 border-border/50"
                    data-testid="input-chat-message"
                  />
                </div>
                <Button
                  size="icon"
                  onClick={handleSendChat}
                  disabled={!chatInput.trim() || isSending || selectedReport.status !== 'completed'}
                  className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 border-0 shadow-sm"
                  data-testid="button-send-chat"
                >
                  {isSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </Button>
              </div>
              {selectedReport.status !== 'completed' && (
                <p className="text-[11px] text-amber-600 mt-1.5 flex items-center gap-1">
                  <AlertTriangle className="h-3 w-3" />
                  Chat disponivel apos a geracao do relatorio
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="sm:max-w-lg" data-testid="dialog-create-report">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
                <Sparkles className="h-4 w-4 text-white" />
              </div>
              Novo Relatorio com IA
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-sm font-medium mb-1.5 block">Titulo do Relatorio</label>
              <Input
                placeholder="Ex: Auditoria Mensal - Fevereiro 2026"
                value={newTitle}
                onChange={e => setNewTitle(e.target.value)}
                data-testid="input-report-title"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1.5 block">
                Prompt Personalizado
                <span className="text-xs text-muted-foreground ml-1">(opcional)</span>
              </label>
              <Textarea
                placeholder="Descreva o que voce quer que a IA foque neste relatorio. Ex: 'Foque na analise de turnover e estrategias de retencao para o cliente VALLOUREC' ou deixe em branco para a analise padrao completa."
                value={newPrompt}
                onChange={e => setNewPrompt(e.target.value)}
                rows={4}
                className="resize-none"
                data-testid="input-report-prompt"
              />
              <p className="text-xs text-muted-foreground mt-1.5">
                O prompt personalizado direciona a IA. Cada relatorio tem prompt independente.
              </p>
            </div>

            <div className="rounded-xl bg-gradient-to-r from-blue-50/80 to-purple-50/80 dark:from-blue-950/30 dark:to-purple-950/30 p-4 border border-blue-100/50 dark:border-blue-800/30">
              <div className="flex items-center gap-2 text-sm font-medium mb-3">
                <Brain className="h-4 w-4 text-blue-600" />
                O que sera gerado
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { icon: FileText, label: "Sumario Executivo" },
                  { icon: Target, label: "Analise por Localidade" },
                  { icon: TrendingUp, label: "Plano de Acao 90 dias" },
                  { icon: Zap, label: "Top 5 Acoes Urgentes" },
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs text-muted-foreground">
                    <item.icon className="h-3 w-3 text-blue-500" />
                    {item.label}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)} data-testid="button-cancel-create">
              Cancelar
            </Button>
            <Button
              onClick={() => createMutation.mutate({ title: newTitle, prompt: newPrompt })}
              disabled={!newTitle.trim() || createMutation.isPending || isLoadingBase}
              className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white border-0"
              data-testid="button-confirm-create"
            >
              {createMutation.isPending || isLoadingBase ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  {isLoadingBase ? 'Carregando dados...' : 'Criando...'}
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" />
                  Criar e Gerar com IA
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <DialogContent className="sm:max-w-sm" data-testid="dialog-delete-confirm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-red-500" />
              Excluir Relatorio
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Tem certeza que deseja excluir este relatorio? Esta acao nao pode ser desfeita.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)} data-testid="button-cancel-delete">
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteConfirm && deleteMutation.mutate(deleteConfirm)}
              disabled={deleteMutation.isPending}
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Trash2 className="h-4 w-4 mr-2" />}
              Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
