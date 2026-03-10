import { useState, useEffect } from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { ChevronDown, Loader2, Check, AlertTriangle } from "lucide-react";

interface JobStatusSelectProps {
  jobId: string;
  currentStatus: string;
  userRole?: string;
  onStatusChange?: (newStatus: string) => void;
}

type JobStatus = {
  id: string;
  key: string;
  label: string;
  variant: "default" | "secondary" | "destructive" | "outline";
  color?: string;
  displayOrder: number;
  isActive: boolean;
};

type CancellationReason = {
  id: string;
  name: string;
  isActive: boolean;
};

export default function JobStatusSelect({ jobId, currentStatus, userRole, onStatusChange }: JobStatusSelectProps) {
  const [localStatus, setLocalStatus] = useState(currentStatus);
  const [isOpen, setIsOpen] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [selectedReasonId, setSelectedReasonId] = useState("");
  const [additionalNotes, setAdditionalNotes] = useState("");
  const [pendingCancelStatus, setPendingCancelStatus] = useState<string | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  useEffect(() => {
    setLocalStatus(currentStatus);
  }, [currentStatus]);

  const { data: jobStatuses = [] } = useQuery<JobStatus[]>({
    queryKey: ["/api/job-statuses"],
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });

  const { data: cancellationReasons = [] } = useQuery<CancellationReason[]>({
    queryKey: ["/api/cancellation-reasons"],
  });

  const currentStatusData = jobStatuses.find(s => s.id === currentStatus || s.key === currentStatus);
  const statusColor = currentStatusData?.color || '#6b7280';
  const statusLabel = currentStatusData?.label || currentStatus;

  const isAdmin = userRole === 'admin' || userRole === 'super_admin';
  const lockedStatuses = ['aberto', 'cancelado', 'reprovada'];
  const adminOnlyStatuses = ['aberto', 'cancelado', 'aprovada', 'reprovada'];
  const permanentlyClosedStatuses = ['cancelada', 'reprovada'];
  const cancelStatuses = ['cancelada', 'cancelado'];
  
  const isPermanentlyClosed = permanentlyClosedStatuses.includes(currentStatus);
  const isStatusLocked = lockedStatuses.includes(currentStatus) && !isAdmin;
  const canEdit = !isPermanentlyClosed && !isStatusLocked;

  const availableStatuses = jobStatuses
    .filter(s => s.isActive)
    .filter(s => {
      if (isAdmin) return true;
      return !adminOnlyStatuses.includes(s.key);
    })
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const activeReasons = cancellationReasons.filter(r => r.isActive);

  const updateStatusMutation = useMutation({
    mutationFn: async ({ newStatus, reason }: { newStatus: string; reason?: string }) => {
      await apiRequest("PATCH", `/api/jobs/${jobId}/status`, { status: newStatus, reason });
    },
    onSuccess: (_, { newStatus }) => {
      const newStatusData = jobStatuses.find(s => s.id === newStatus || s.key === newStatus);
      toast({
        title: "Status atualizado",
        description: `Status alterado para ${newStatusData?.label || newStatus}`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      queryClient.invalidateQueries({ queryKey: [`/api/jobs/${jobId}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/jobs-by-status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/metrics"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reports/job-closure"] });
      queryClient.invalidateQueries({ queryKey: ["/api/reports/closed-jobs-by-recruiter"] });
      
      setLocalStatus(newStatus);
      onStatusChange?.(newStatus);
    },
    onError: (error: any) => {
      console.error("Erro ao atualizar status:", error);
      toast({
        title: "Erro",
        description: error?.message || "Falha ao atualizar status",
        variant: "destructive",
      });
      setLocalStatus(currentStatus);
    }
  });

  const handleStatusChange = (newStatus: string) => {
    if (newStatus === currentStatus) {
      setIsOpen(false);
      return;
    }

    if (cancelStatuses.includes(newStatus)) {
      setPendingCancelStatus(newStatus);
      setSelectedReasonId("");
      setAdditionalNotes("");
      setCancelDialogOpen(true);
      setIsOpen(false);
      return;
    }

    setLocalStatus(newStatus);
    updateStatusMutation.mutate({ newStatus });
    setIsOpen(false);
  };

  const handleConfirmCancel = () => {
    if (!pendingCancelStatus) return;
    const selectedReason = activeReasons.find(r => r.id === selectedReasonId);
    const reasonParts: string[] = [];
    if (selectedReason) reasonParts.push(selectedReason.name);
    if (additionalNotes.trim()) reasonParts.push(additionalNotes.trim());
    const fullReason = reasonParts.join(" — ");

    setLocalStatus(pendingCancelStatus);
    updateStatusMutation.mutate({ newStatus: pendingCancelStatus, reason: fullReason || undefined });
    setCancelDialogOpen(false);
    setPendingCancelStatus(null);
    setSelectedReasonId("");
    setAdditionalNotes("");
  };

  const handleCancelDialog = () => {
    setCancelDialogOpen(false);
    setPendingCancelStatus(null);
    setSelectedReasonId("");
    setAdditionalNotes("");
  };

  const localStatusData = jobStatuses.find(s => s.id === localStatus || s.key === localStatus);
  const displayColor = localStatusData?.color || statusColor;
  const displayLabel = localStatusData?.label || statusLabel;

  const pendingStatusData = pendingCancelStatus ? jobStatuses.find(s => s.key === pendingCancelStatus) : null;

  const badgeContent = (
    <>
      {updateStatusMutation.isPending ? (
        <Loader2 className="w-3 h-3 animate-spin" />
      ) : (
        <span 
          className="w-2.5 h-2.5 rounded-full flex-shrink-0 shadow-sm"
          style={{ backgroundColor: displayColor }}
        />
      )}
      <span className="truncate max-w-[120px]">{displayLabel}</span>
      {canEdit && (
        <ChevronDown 
          className={`w-3.5 h-3.5 ml-0.5 opacity-70 flex-shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} 
        />
      )}
    </>
  );

  if (!canEdit) {
    return (
      <div 
        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shadow-sm"
        style={{
          backgroundColor: `${displayColor}12`,
          color: displayColor,
          border: `1.5px solid ${displayColor}25`,
        }}
      >
        {badgeContent}
      </div>
    );
  }

  return (
    <>
      <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            disabled={updateStatusMutation.isPending}
            data-testid={`button-status-select-${jobId}`}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all duration-200 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-offset-2 active:scale-[0.98]"
            style={{
              backgroundColor: `${displayColor}12`,
              color: displayColor,
              border: `1.5px solid ${displayColor}25`,
              ['--tw-ring-color' as string]: `${displayColor}40`,
            }}
          >
            {badgeContent}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent 
          align="start" 
          className="w-64 p-2 rounded-xl shadow-xl border-0 bg-white/95 backdrop-blur-sm"
          style={{ boxShadow: '0 10px 40px rgba(0,0,0,0.12)' }}
        >
          <DropdownMenuLabel className="text-xs font-medium text-muted-foreground px-2 py-1.5">
            Alterar status da vaga
          </DropdownMenuLabel>
          <DropdownMenuSeparator className="my-1.5" />
          <div className="space-y-0.5">
            {availableStatuses.map((status) => {
              const isSelected = status.key === localStatus || status.id === localStatus;
              const itemColor = status.color || '#6b7280';
              const isCancelOption = cancelStatuses.includes(status.key);
              return (
                <DropdownMenuItem
                  key={status.id}
                  onClick={() => handleStatusChange(status.key)}
                  data-testid={`menu-item-status-${status.key}`}
                  className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer rounded-lg transition-all duration-150 ${
                    isSelected 
                      ? 'bg-primary/5' 
                      : isCancelOption
                        ? 'hover:bg-red-50'
                        : 'hover:bg-gray-50'
                  }`}
                  style={isSelected ? { backgroundColor: `${itemColor}10` } : undefined}
                >
                  <div 
                    className="w-4 h-4 rounded-full flex-shrink-0 shadow-sm ring-2 ring-offset-1"
                    style={{ 
                      backgroundColor: itemColor,
                      ['--tw-ring-color' as string]: `${itemColor}30`,
                    }}
                  />
                  <span className={`flex-1 text-sm ${isSelected ? 'font-semibold text-gray-900' : isCancelOption ? 'text-red-600 font-medium' : 'text-gray-700'}`}>
                    {status.label}
                  </span>
                  {isSelected && (
                    <div 
                      className="w-5 h-5 rounded-full flex items-center justify-center"
                      style={{ backgroundColor: `${itemColor}20` }}
                    >
                      <Check 
                        className="w-3 h-3" 
                        style={{ color: itemColor }}
                      />
                    </div>
                  )}
                </DropdownMenuItem>
              );
            })}
          </div>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={cancelDialogOpen} onOpenChange={(open) => { if (!open) handleCancelDialog(); }}>
        <DialogContent className="sm:max-w-md" data-testid="dialog-cancel-confirmation">
          <DialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <DialogTitle className="text-lg">Confirmar cancelamento</DialogTitle>
                <DialogDescription className="text-sm mt-0.5">
                  Esta ação não poderá ser desfeita.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-gray-600">
              Tem certeza que deseja alterar o status desta vaga para{" "}
              <span className="font-semibold text-red-600">
                {pendingStatusData?.label || "Cancelada"}
              </span>
              ? A vaga será encerrada permanentemente.
            </p>
            {activeReasons.length > 0 && (
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">
                  Motivo do cancelamento <span className="text-red-500">*</span>
                </label>
                <Select value={selectedReasonId} onValueChange={setSelectedReasonId}>
                  <SelectTrigger data-testid="select-cancellation-reason">
                    <SelectValue placeholder="Selecione o motivo..." />
                  </SelectTrigger>
                  <SelectContent>
                    {activeReasons.map((reason) => (
                      <SelectItem key={reason.id} value={reason.id} data-testid={`option-reason-${reason.id}`}>
                        {reason.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-2">
              <label htmlFor="cancel-notes" className="text-sm font-medium text-gray-700">
                {activeReasons.length > 0 ? "Observações adicionais (opcional)" : "Motivo do cancelamento"}
              </label>
              <Textarea
                id="cancel-notes"
                data-testid="input-cancel-reason"
                placeholder={activeReasons.length > 0 ? "Detalhes adicionais sobre o cancelamento..." : "Informe o motivo do cancelamento da vaga..."}
                value={additionalNotes}
                onChange={(e) => setAdditionalNotes(e.target.value)}
                className="min-h-[80px] resize-none"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={handleCancelDialog}
              data-testid="button-cancel-dialog-back"
            >
              Voltar
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmCancel}
              disabled={updateStatusMutation.isPending || (activeReasons.length > 0 && !selectedReasonId)}
              data-testid="button-confirm-cancel"
            >
              {updateStatusMutation.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : null}
              Confirmar cancelamento
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
