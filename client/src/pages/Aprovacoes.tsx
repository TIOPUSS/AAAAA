import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { getJobDisplayId } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { 
  CheckCircle, 
  XCircle, 
  Clock, 
  User, 
  Building2, 
  Calendar, 
  Eye,
  Users,
  Briefcase,
  FileText,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  History,
  Timer,
  MessageSquare
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import JobDetailsModal from "@/components/JobDetailsModal";

interface PendingApproval {
  job: {
    id: string;
    jobCode: string;
    title?: string;
    professionId?: string;
    openingDate?: Date;
    vacancyQuantity: number;
    status: string;
  };
  company: {
    id: string;
    name: string;
  } | null;
  client: {
    id: string;
    name: string;
  } | null;
  profession: {
    id: string;
    name: string;
  } | null;
  workflow: {
    id: string;
    name: string;
  } | null;
  currentStep: {
    id: string;
    stepOrder: number;
    requiresDualApproval: boolean;
    stepType: string;
    userId?: string;
    userId2?: string;
  } | null;
  approvalHistory: {
    id: string;
    approvedBy: string | null;
    approvedAt: Date | null;
    approvedBy2: string | null;
    approvedAt2: Date | null;
    status: string;
    deadline: Date | null;
  } | null;
  approver1Name?: string | null;
  approver2Name?: string | null;
  canApprove?: boolean;
  isAdmin?: boolean;
}

interface ApprovalHistoryItem {
  history: {
    id: string;
    stepName: string;
    stepOrder: number;
    status: string;
    comments: string | null;
    approvedAt: Date | null;
  };
  job: {
    id: string;
    jobCode: string;
    title?: string;
  } | null;
  approver: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
  company: {
    id: string;
    name: string;
  } | null;
  client: {
    id: string;
    name: string;
  } | null;
  profession: {
    id: string;
    name: string;
  } | null;
}

function getApproverName(approver: ApprovalHistoryItem['approver']): string {
  if (!approver) return '-';
  return `${approver.firstName || ''} ${approver.lastName || ''}`.trim() || '-';
}

function getDeadlineInfo(deadline: Date | null) {
  if (!deadline) return null;
  const d = new Date(deadline);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const dd = new Date(d);
  dd.setHours(0, 0, 0, 0);
  const diffDays = Math.round((dd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  return { date: d, diffDays, isOverdue: diffDays < 0, isLastDay: diffDays === 0 };
}

export default function Aprovacoes() {
  const { toast } = useToast();
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const [historyDetailId, setHistoryDetailId] = useState<string | null>(null);
  const [selectedJob, setSelectedJob] = useState<PendingApproval | null>(null);
  const [comments, setComments] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [viewJobId, setViewJobId] = useState<string | null>(null);
  const [pendingPage, setPendingPage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);
  const itemsPerPage = 10;

  const { data: pendingApprovals, isLoading: loadingPending } = useQuery<PendingApproval[]>({
    queryKey: ['/api/approvals/pending'],
  });

  const { data: approvalHistory, isLoading: loadingHistory } = useQuery<ApprovalHistoryItem[]>({
    queryKey: ['/api/approvals/history'],
  });

  const { data: jobApprovalDetails, isLoading: loadingApprovalDetails } = useQuery({
    queryKey: ['/api/jobs', historyDetailId, 'approval-history'],
    queryFn: () => apiRequest('GET', `/api/jobs/${historyDetailId}/approval-history`),
    enabled: !!historyDetailId,
  });

  const approveMutation = useMutation({
    mutationFn: async ({ jobId, comments }: { jobId: string; comments?: string }) => {
      return await apiRequest('POST', `/api/approvals/${jobId}/approve`, { comments });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/approvals/pending'] });
      queryClient.invalidateQueries({ queryKey: ['/api/approvals/history'] });
      queryClient.invalidateQueries({ queryKey: ['/api/jobs'] });
      toast({ title: "Vaga aprovada", description: "A vaga foi aprovada com sucesso." });
      setApproveDialogOpen(false);
      setComments("");
    },
    onError: (error: any) => {
      toast({ title: "Erro ao aprovar", description: error.message || "Não foi possível aprovar a vaga.", variant: "destructive" });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ jobId, reason }: { jobId: string; reason: string }) => {
      return await apiRequest('POST', `/api/approvals/${jobId}/reject`, { reason });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/approvals/pending'] });
      queryClient.invalidateQueries({ queryKey: ['/api/approvals/history'] });
      queryClient.invalidateQueries({ queryKey: ['/api/jobs'] });
      toast({ title: "Vaga reprovada", description: "A vaga foi reprovada." });
      setRejectDialogOpen(false);
      setRejectReason("");
    },
    onError: (error: any) => {
      toast({ title: "Erro ao rejeitar", description: error.message || "Não foi possível rejeitar a vaga.", variant: "destructive" });
    },
  });

  const confirmApprove = () => {
    if (!selectedJob) return;
    approveMutation.mutate({ jobId: selectedJob.job.id, comments });
  };

  const confirmReject = () => {
    if (!selectedJob || !rejectReason.trim()) {
      toast({ title: "Motivo obrigatório", description: "Informe o motivo da rejeição.", variant: "destructive" });
      return;
    }
    rejectMutation.mutate({ jobId: selectedJob.job.id, reason: rejectReason });
  };

  const pendingCount = pendingApprovals?.length || 0;
  const approvedCount = approvalHistory?.filter(h => h.history.status === 'approved').length || 0;
  const rejectedCount = approvalHistory?.filter(h => h.history.status === 'rejected').length || 0;

  const pendingTotalPages = Math.ceil(pendingCount / itemsPerPage);
  const historyTotalPages = Math.ceil((approvalHistory?.length || 0) / itemsPerPage);

  return (
    <div className="space-y-6 p-1">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <ShieldCheck className="w-7 h-7 text-primary" />
            Aprovações
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Gerencie as vagas pendentes de aprovação
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-amber-200 bg-amber-50/50 dark:bg-amber-950/20 dark:border-amber-800">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-900/50 flex items-center justify-center">
              <Clock className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-amber-700 dark:text-amber-400">{pendingCount}</p>
              <p className="text-xs text-amber-600 dark:text-amber-500">Pendentes</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-emerald-200 bg-emerald-50/50 dark:bg-emerald-950/20 dark:border-emerald-800">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">{approvedCount}</p>
              <p className="text-xs text-emerald-600 dark:text-emerald-500">Aprovadas</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-red-200 bg-red-50/50 dark:bg-red-950/20 dark:border-red-800">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/50 flex items-center justify-center">
              <XCircle className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-red-700 dark:text-red-400">{rejectedCount}</p>
              <p className="text-xs text-red-600 dark:text-red-500">Reprovadas</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="pending" className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="pending" className="flex items-center gap-2">
            <Clock className="w-4 h-4" />
            Pendentes
            {pendingCount > 0 && (
              <Badge className="ml-1 bg-amber-500 text-white text-[10px] px-1.5 py-0">{pendingCount}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="history" className="flex items-center gap-2">
            <History className="w-4 h-4" />
            Histórico
          </TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="mt-4 space-y-3">
          {loadingPending ? (
            <div className="space-y-3">
              {[1,2,3].map(i => <Skeleton key={i} className="h-32 w-full rounded-xl" />)}
            </div>
          ) : pendingCount === 0 ? (
            <Card className="border-dashed border-2">
              <CardContent className="flex flex-col items-center justify-center py-16">
                <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center mb-4">
                  <CheckCircle className="w-8 h-8 text-emerald-500" />
                </div>
                <h3 className="text-lg font-semibold text-foreground">Tudo em dia!</h3>
                <p className="text-sm text-muted-foreground mt-1">Nenhuma vaga pendente de aprovação</p>
              </CardContent>
            </Card>
          ) : (
            <>
              {pendingApprovals!
                .slice((pendingPage - 1) * itemsPerPage, pendingPage * itemsPerPage)
                .map((approval) => {
                  const deadlineInfo = getDeadlineInfo(approval.approvalHistory?.deadline || null);
                  return (
                    <Card 
                      key={approval.job.id} 
                      className={`transition-all hover:shadow-md ${deadlineInfo?.isOverdue ? 'border-red-300 dark:border-red-800' : ''}`}
                    >
                      <CardContent className="p-5">
                        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                          <div className="flex-1 min-w-0 space-y-3">
                            <div className="flex items-center gap-2 flex-wrap">
                              <Badge variant="outline" className="font-mono text-sm px-2.5 py-0.5 bg-muted/50">
                                {getJobDisplayId(approval.job)}
                              </Badge>
                              {approval.currentStep?.stepType === 'dual' && (
                                <Badge variant="secondary" className="text-[10px] px-2 py-0 bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-300">
                                  Dupla Alçada
                                </Badge>
                              )}
                              {deadlineInfo?.isOverdue && (
                                <Badge variant="destructive" className="text-[10px] px-2 py-0 animate-pulse gap-1">
                                  <AlertCircle className="w-3 h-3" />
                                  Atrasado {Math.abs(deadlineInfo.diffDays)} dia{Math.abs(deadlineInfo.diffDays) !== 1 ? 's' : ''}
                                </Badge>
                              )}
                              {deadlineInfo && deadlineInfo.isLastDay && (
                                <Badge className="text-[10px] px-2 py-0 bg-amber-100 text-amber-800 border border-amber-300">
                                  <AlertCircle className="w-3 h-3 mr-0.5" />
                                  Vence hoje
                                </Badge>
                              )}
                            </div>

                            <h3 className="text-lg font-semibold text-foreground truncate">
                              {approval.profession?.name || approval.job.title || 'Vaga sem título'}
                            </h3>

                            <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
                              {approval.client?.name && (
                                <span className="flex items-center gap-1.5">
                                  <Building2 className="w-3.5 h-3.5" />
                                  {approval.client.name}
                                </span>
                              )}
                              {approval.company?.name && (
                                <span className="flex items-center gap-1.5">
                                  <Briefcase className="w-3.5 h-3.5" />
                                  {approval.company.name}
                                </span>
                              )}
                              <span className="flex items-center gap-1.5">
                                <Users className="w-3.5 h-3.5" />
                                {approval.job.vacancyQuantity} vaga{approval.job.vacancyQuantity > 1 ? 's' : ''}
                              </span>
                              {approval.job.openingDate && (
                                <span className="flex items-center gap-1.5">
                                  <Calendar className="w-3.5 h-3.5" />
                                  {format(new Date(String(approval.job.openingDate).split('T')[0] + 'T12:00:00'), "dd/MM/yyyy", { locale: ptBR })}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-muted">
                              <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                                <FileText className="w-3.5 h-3.5" />
                                {approval.workflow?.name || 'Workflow'}
                              </span>
                              <span className="text-xs bg-muted px-2 py-0.5 rounded-full">
                                Etapa {approval.currentStep?.stepOrder || 1}
                              </span>
                              <span className="text-xs text-muted-foreground flex items-center gap-1">
                                <User className="w-3.5 h-3.5" />
                                {approval.approver1Name || 'Não definido'}
                                {approval.approver2Name && ` / ${approval.approver2Name}`}
                              </span>
                              {deadlineInfo && !deadlineInfo.isOverdue && !deadlineInfo.isLastDay && (
                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Timer className="w-3.5 h-3.5" />
                                  {format(deadlineInfo.date, "dd/MM/yyyy")} ({deadlineInfo.diffDays}d)
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-row lg:flex-col gap-2 lg:min-w-[140px] flex-shrink-0">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setViewJobId(approval.job.id)}
                              className="flex-1 lg:flex-none text-xs"
                            >
                              <Eye className="w-3.5 h-3.5 mr-1.5" />
                              Detalhes
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setHistoryDetailId(approval.job.id);
                                setDetailsDialogOpen(true);
                              }}
                              className="flex-1 lg:flex-none text-xs"
                            >
                              <History className="w-3.5 h-3.5 mr-1.5" />
                              Histórico
                            </Button>
                            
                            {approval.canApprove ? (
                              <>
                                <Button
                                  size="sm"
                                  className="flex-1 lg:flex-none bg-emerald-600 hover:bg-emerald-700 text-xs"
                                  onClick={() => {
                                    setSelectedJob(approval);
                                    setApproveDialogOpen(true);
                                  }}
                                >
                                  <CheckCircle className="w-3.5 h-3.5 mr-1.5" />
                                  Aprovar
                                </Button>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  className="flex-1 lg:flex-none text-xs"
                                  onClick={() => {
                                    setSelectedJob(approval);
                                    setRejectDialogOpen(true);
                                  }}
                                >
                                  <XCircle className="w-3.5 h-3.5 mr-1.5" />
                                  Rejeitar
                                </Button>
                              </>
                            ) : (
                              <div className="text-[11px] text-muted-foreground text-center p-2 bg-muted/60 rounded-md">
                                Aguardando aprovador
                              </div>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}

              {pendingTotalPages > 1 && (
                <div className="flex items-center justify-between pt-2">
                  <p className="text-xs text-muted-foreground">
                    {((pendingPage - 1) * itemsPerPage) + 1}–{Math.min(pendingPage * itemsPerPage, pendingCount)} de {pendingCount}
                  </p>
                  <div className="flex items-center gap-1">
                    <Button variant="outline" size="sm" onClick={() => setPendingPage(p => Math.max(1, p - 1))} disabled={pendingPage === 1} className="h-8 px-2">
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="text-xs px-2">{pendingPage}/{pendingTotalPages}</span>
                    <Button variant="outline" size="sm" onClick={() => setPendingPage(p => Math.min(pendingTotalPages, p + 1))} disabled={pendingPage === pendingTotalPages} className="h-8 px-2">
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <History className="w-4 h-4 text-primary" />
                Histórico de Aprovações
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loadingHistory ? (
                <div className="space-y-2">
                  {[1,2,3,4,5].map(i => <Skeleton key={i} className="h-12 w-full rounded-lg" />)}
                </div>
              ) : !approvalHistory || approvalHistory.length === 0 ? (
                <div className="text-center py-12">
                  <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center mx-auto mb-3">
                    <FileText className="w-7 h-7 text-muted-foreground/50" />
                  </div>
                  <p className="text-sm text-muted-foreground">Nenhum registro no histórico</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-muted">
                        <th className="text-left py-2.5 px-3 font-medium text-xs text-muted-foreground">Data</th>
                        <th className="text-left py-2.5 px-3 font-medium text-xs text-muted-foreground">Código</th>
                        <th className="text-left py-2.5 px-3 font-medium text-xs text-muted-foreground">Cargo</th>
                        <th className="text-left py-2.5 px-3 font-medium text-xs text-muted-foreground">Empresa</th>
                        <th className="text-left py-2.5 px-3 font-medium text-xs text-muted-foreground">Etapa</th>
                        <th className="text-left py-2.5 px-3 font-medium text-xs text-muted-foreground">Aprovador</th>
                        <th className="text-center py-2.5 px-3 font-medium text-xs text-muted-foreground">Status</th>
                        <th className="text-center py-2.5 px-3 font-medium text-xs text-muted-foreground w-10"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {approvalHistory
                        .slice((historyPage - 1) * itemsPerPage, historyPage * itemsPerPage)
                        .map((item, idx) => (
                          <tr 
                            key={item.history.id} 
                            className={`border-b border-muted/50 hover:bg-muted/30 transition-colors ${idx % 2 === 0 ? 'bg-muted/10' : ''}`}
                          >
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <div className="text-sm">
                                {item.history.approvedAt 
                                  ? format(new Date(item.history.approvedAt), "dd/MM/yyyy", { locale: ptBR })
                                  : '-'
                                }
                              </div>
                              <div className="text-[10px] text-muted-foreground">
                                {item.history.approvedAt 
                                  ? format(new Date(item.history.approvedAt), "HH:mm", { locale: ptBR })
                                  : ''
                                }
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <Badge variant="outline" className="font-mono text-[11px] px-1.5 py-0">
                                {item.job ? getJobDisplayId(item.job) : '-'}
                              </Badge>
                            </td>
                            <td className="py-2.5 px-3 max-w-[180px]">
                              <span className="truncate block text-sm font-medium">
                                {item.profession?.name || item.job?.title || '-'}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 max-w-[140px]">
                              <span className="truncate block text-sm text-muted-foreground">
                                {item.client?.name || '-'}
                              </span>
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="text-xs bg-muted px-2 py-0.5 rounded-full whitespace-nowrap">
                                {item.history.stepName}
                              </span>
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="text-sm truncate block max-w-[120px]">
                                {getApproverName(item.approver)}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              {item.history.status === 'approved' ? (
                                <Badge className="bg-emerald-500 hover:bg-emerald-600 text-[10px] px-2 py-0 gap-1">
                                  <CheckCircle className="w-3 h-3" />
                                  Aprovado
                                </Badge>
                              ) : item.history.status === 'rejected' ? (
                                <Badge variant="destructive" className="text-[10px] px-2 py-0 gap-1">
                                  <XCircle className="w-3 h-3" />
                                  Reprovado
                                </Badge>
                              ) : (
                                <Badge variant="secondary" className="text-[10px] px-2 py-0">
                                  {item.history.status}
                                </Badge>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 w-7 p-0"
                                onClick={() => {
                                  if (item.job?.id) {
                                    setHistoryDetailId(item.job.id);
                                    setDetailsDialogOpen(true);
                                  }
                                }}
                                title="Ver histórico de aprovação"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </Button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>

                  {historyTotalPages > 1 && (
                    <div className="flex items-center justify-between pt-4 border-t mt-2">
                      <p className="text-xs text-muted-foreground">
                        {((historyPage - 1) * itemsPerPage) + 1}–{Math.min(historyPage * itemsPerPage, approvalHistory.length)} de {approvalHistory.length}
                      </p>
                      <div className="flex items-center gap-1">
                        <Button variant="outline" size="sm" onClick={() => setHistoryPage(p => Math.max(1, p - 1))} disabled={historyPage === 1} className="h-8 px-2">
                          <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <span className="text-xs px-2">{historyPage}/{historyTotalPages}</span>
                        <Button variant="outline" size="sm" onClick={() => setHistoryPage(p => Math.min(historyTotalPages, p + 1))} disabled={historyPage === historyTotalPages} className="h-8 px-2">
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-emerald-600" />
              Aprovar Vaga
            </DialogTitle>
            <DialogDescription>
              Confirme a aprovação da vaga <strong>{selectedJob?.job ? getJobDisplayId(selectedJob.job) : ''}</strong>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="bg-muted/60 rounded-lg p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Cargo</span>
                <span className="font-medium">{selectedJob?.profession?.name || '-'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Cliente</span>
                <span className="font-medium">{selectedJob?.client?.name || '-'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Empresa</span>
                <span className="font-medium">{selectedJob?.company?.name || '-'}</span>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="approve-comments" className="text-sm">Comentários (opcional)</Label>
              <Textarea
                id="approve-comments"
                placeholder="Adicione comentários..."
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                className="resize-none"
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveDialogOpen(false)}>Cancelar</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={confirmApprove} disabled={approveMutation.isPending}>
              {approveMutation.isPending ? "Aprovando..." : "Confirmar Aprovação"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <XCircle className="w-5 h-5 text-destructive" />
              Rejeitar Vaga
            </DialogTitle>
            <DialogDescription>
              Informe o motivo da rejeição da vaga <strong>{selectedJob?.job ? getJobDisplayId(selectedJob.job) : ''}</strong>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="bg-muted/60 rounded-lg p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Cargo</span>
                <span className="font-medium">{selectedJob?.profession?.name || '-'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Cliente</span>
                <span className="font-medium">{selectedJob?.client?.name || '-'}</span>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reject-reason" className="text-sm">Motivo da Rejeição *</Label>
              <Textarea
                id="reject-reason"
                placeholder="Informe o motivo..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                required
                className="resize-none min-h-[100px]"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialogOpen(false)}>Cancelar</Button>
            <Button variant="destructive" onClick={confirmReject} disabled={rejectMutation.isPending || !rejectReason.trim()}>
              {rejectMutation.isPending ? "Rejeitando..." : "Confirmar Rejeição"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={detailsDialogOpen} onOpenChange={(open) => { setDetailsDialogOpen(open); if (!open) setHistoryDetailId(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="w-5 h-5 text-primary" />
              Histórico de Aprovação
            </DialogTitle>
          </DialogHeader>
          <div className="py-2">
            {loadingApprovalDetails ? (
              <div className="space-y-2">
                {[1,2,3].map(i => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
              </div>
            ) : jobApprovalDetails && Array.isArray(jobApprovalDetails) && jobApprovalDetails.length > 0 ? (
              <div className="space-y-2">
                {jobApprovalDetails.map((step: any, index: number) => (
                  <div 
                    key={step.id || index} 
                    className={`flex items-start gap-3 p-3 rounded-lg border ${
                      step.status === 'approved' ? 'bg-emerald-50/70 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-800' :
                      step.status === 'rejected' ? 'bg-red-50/70 border-red-200 dark:bg-red-950/20 dark:border-red-800' :
                      'bg-muted/50 border-muted'
                    }`}
                  >
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5 ${
                      step.status === 'approved' ? 'bg-emerald-500 text-white' :
                      step.status === 'rejected' ? 'bg-red-500 text-white' :
                      'bg-muted-foreground/20 text-muted-foreground'
                    }`}>
                      {step.status === 'approved' ? <CheckCircle className="w-4 h-4" /> : 
                       step.status === 'rejected' ? <XCircle className="w-4 h-4" /> : 
                       step.stepOrder}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-sm">{step.stepName || `Etapa ${step.stepOrder}`}</span>
                        {step.status === 'approved' ? (
                          <Badge className="bg-emerald-500 text-[10px] px-1.5 py-0">Aprovado</Badge>
                        ) : step.status === 'rejected' ? (
                          <Badge variant="destructive" className="text-[10px] px-1.5 py-0">Reprovado</Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-amber-100 text-amber-800">Pendente</Badge>
                        )}
                      </div>
                      {step.approver1Name && (
                        <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                          <User className="w-3 h-3" />
                          {step.approver1Name}
                          {step.approver2Name && ` / ${step.approver2Name}`}
                        </p>
                      )}
                      {step.approvedAt && (
                        <p className="text-[10px] text-muted-foreground mt-0.5">
                          {format(new Date(step.approvedAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                        </p>
                      )}
                      {step.comments && (
                        <div className="mt-1.5 text-xs bg-background/80 rounded p-2 flex items-start gap-1.5">
                          <MessageSquare className="w-3 h-3 mt-0.5 flex-shrink-0 text-muted-foreground" />
                          <span>{step.comments}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground text-sm">
                Nenhum histórico disponível
              </div>
            )}
          </div>
          <DialogFooter>
            {historyDetailId && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setViewJobId(historyDetailId);
                  setDetailsDialogOpen(false);
                  setHistoryDetailId(null);
                }}
              >
                <Eye className="w-3.5 h-3.5 mr-1.5" />
                Ver Vaga
              </Button>
            )}
            <Button variant="outline" onClick={() => { setDetailsDialogOpen(false); setHistoryDetailId(null); }}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {viewJobId && (
        <JobDetailsModal
          isOpen={!!viewJobId}
          onClose={() => setViewJobId(null)}
          jobId={viewJobId}
        />
      )}
    </div>
  );
}
