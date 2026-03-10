import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";
import { Bell, Plus, Menu, LogOut, CheckCircle, Clock } from "lucide-react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface TopBarProps {
  title?: string;
  subtitle?: string;
  showCreateButton?: boolean;
  onCreateClick?: () => void;
  createButtonText?: string;
  extraActions?: React.ReactNode;
}

export default function TopBar({
  title,
  subtitle,
  showCreateButton = false,
  onCreateClick,
  createButtonText = "Nova Vaga",
  extraActions,
}: TopBarProps) {
  const { toast } = useToast();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [, setLocation] = useLocation();

  const { data: user } = useQuery<{ id: string; email: string; name?: string }>({
    queryKey: ["/api/auth/user"],
    staleTime: 10 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
  });

  const { data: pendingApprovals } = useQuery<any[]>({
    queryKey: ["/api/approvals/pending"],
    enabled: !!user?.id,
    staleTime: 60 * 1000,
    gcTime: 5 * 60 * 1000,
  });

  const pendingApprovalsCount = pendingApprovals?.length || 0;

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      queryClient.clear();
      apiRequest("POST", "/api/auth/logout").catch(() => {});
      window.location.replace("/");
    } catch (error: any) {
      toast({
        title: "Erro no logout",
        description: error.message || "Tente novamente",
        variant: "destructive",
      });
      setIsLoggingOut(false);
    }
  };

  return (
    <header className="bg-card/80 backdrop-blur-sm border-b border-border/60 px-4 py-2.5 sm:px-6 lg:px-8 sticky top-0 z-40 mb-3" data-testid="topbar">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Button
            variant="ghost"
            size="sm"
            className="md:hidden p-2 h-auto"
            data-testid="button-mobile-menu"
          >
            <Menu className="h-5 w-5" />
          </Button>
          
          {title && (
            <div className="flex flex-col">
              <h2 className="text-lg font-semibold text-foreground tracking-tight" data-testid="text-page-title">{title}</h2>
              {subtitle && (
                <p className="text-xs text-muted-foreground" data-testid="text-page-subtitle">{subtitle}</p>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {extraActions}

          {showCreateButton && onCreateClick && (
            <Button 
              onClick={onCreateClick} 
              data-testid="button-create-job"
              size="sm"
              className="h-9 px-4 rounded-lg bg-gradient-to-r from-primary to-[hsl(199,97%,35%)] hover:from-primary/90 hover:to-[hsl(199,97%,30%)] text-white shadow-sm hover:shadow-md transition-all duration-200 font-medium text-[13px]"
            >
              <Plus className="h-4 w-4 mr-1.5" />
              {createButtonText}
            </Button>
          )}

          <Popover>
            <PopoverTrigger asChild>
              <button
                className="relative h-9 w-9 flex items-center justify-center rounded-lg border border-border/60 bg-background hover:bg-muted/80 transition-all duration-200 group"
                data-testid="button-notifications"
              >
                <Bell className="h-[18px] w-[18px] text-muted-foreground group-hover:text-foreground transition-colors" />
                {pendingApprovalsCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white px-1 ring-2 ring-background">
                    {pendingApprovalsCount > 9 ? '9+' : pendingApprovalsCount}
                  </span>
                )}
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-96 p-0 rounded-xl shadow-2xl border border-border/60 overflow-hidden" align="end">
              <div className="px-5 py-4 flex items-center justify-between border-b border-border/40">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-foreground">Notificações</h2>
                  {pendingApprovalsCount > 0 && (
                    <span className="px-2 py-0.5 bg-primary/10 text-primary text-xs font-semibold rounded-full">
                      {pendingApprovalsCount} {pendingApprovalsCount === 1 ? 'nova' : 'novas'}
                    </span>
                  )}
                </div>
              </div>
              
              <div className="max-h-[420px] overflow-y-auto">
                {pendingApprovals && pendingApprovals.length > 0 ? (
                  <>
                    {[...pendingApprovals]
                      .sort((a, b) => {
                        const dateA = new Date(a.job?.createdAt || a.createdAt || 0).getTime();
                        const dateB = new Date(b.job?.createdAt || b.createdAt || 0).getTime();
                        return dateB - dateA;
                      })
                      .map((approval, index) => {
                      const isFirst = index === 0;
                      const jobData = approval.job || approval;
                      const clientData = approval.client;
                      const professionData = approval.profession;
                      const createdAtStr = jobData.createdAt || approval.createdAt;
                      const createdAt = createdAtStr ? new Date(createdAtStr) : null;
                      
                      let timeText = '';
                      if (createdAt && !isNaN(createdAt.getTime())) {
                        const now = new Date();
                        const diffMs = now.getTime() - createdAt.getTime();
                        const diffMins = Math.floor(diffMs / 60000);
                        const diffHours = Math.floor(diffMs / 3600000);
                        const diffDays = Math.floor(diffMs / 86400000);
                        
                        if (diffMins < 1) timeText = 'Agora mesmo';
                        else if (diffMins < 60) timeText = `${diffMins} min atrás`;
                        else if (diffHours < 24) timeText = `${diffHours} hora${diffHours > 1 ? 's' : ''} atrás`;
                        else if (diffDays === 1) timeText = 'Ontem';
                        else timeText = createdAt.toLocaleDateString('pt-BR');
                      }

                      const jobTitle = professionData?.name || jobData.title || jobData.jobTitle || 'Cargo não informado';
                      const clientName = clientData?.name || approval.clientName || 'N/A';

                      return (
                        <button
                          key={jobData.id || approval.id || index}
                          onClick={() => setLocation("/approvals")}
                          className={cn(
                            "w-full p-4 flex gap-3.5 text-left transition-colors",
                            isFirst 
                              ? "bg-primary/[0.04] border-l-3 border-primary hover:bg-primary/[0.07]" 
                              : "border-b border-border/30 hover:bg-muted/50"
                          )}
                          data-testid={`notification-item-${index}`}
                        >
                          <div className="flex-shrink-0">
                            <div className="h-9 w-9 rounded-lg flex items-center justify-center bg-primary/10 text-primary">
                              <Clock className="h-4 w-4" />
                            </div>
                          </div>
                          
                          <div className="flex-grow min-w-0">
                            <div className="flex justify-between items-start mb-0.5">
                              <p className={cn(
                                "text-sm text-foreground truncate",
                                isFirst ? "font-semibold" : "font-medium"
                              )}>
                                Aprovação Pendente
                              </p>
                              <span className="text-[11px] text-muted-foreground whitespace-nowrap ml-2">
                                {timeText || ''}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground leading-relaxed truncate">
                              Nova vaga: <span className="font-medium text-foreground/70">{jobTitle}</span>
                            </p>
                            <p className="text-[11px] text-muted-foreground/70 mt-0.5">
                              Cliente: {clientName}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </>
                ) : (
                  <div className="p-8 text-center">
                    <div className="h-14 w-14 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center mx-auto mb-3">
                      <CheckCircle className="h-7 w-7 text-green-600 dark:text-green-400" />
                    </div>
                    <p className="text-sm font-medium text-foreground">Tudo em dia!</p>
                    <p className="text-xs text-muted-foreground mt-1">Nenhuma notificação pendente</p>
                  </div>
                )}
              </div>
              
              <button
                onClick={() => setLocation("/approvals")}
                className="block w-full py-3 text-center text-sm font-medium text-primary hover:bg-muted/50 transition-colors border-t border-border/40"
                data-testid="link-all-notifications"
              >
                Ver todas as notificações
              </button>
            </PopoverContent>
          </Popover>

          <button
            onClick={handleLogout}
            disabled={isLoggingOut}
            data-testid="button-logout"
            className="h-9 w-9 flex items-center justify-center rounded-lg border border-border/60 bg-background hover:bg-red-50 dark:hover:bg-red-950/30 hover:border-red-200 dark:hover:border-red-800/50 hover:text-red-600 dark:hover:text-red-400 text-muted-foreground transition-all duration-200 group"
            title={isLoggingOut ? "Saindo..." : "Sair"}
          >
            <LogOut className="h-[18px] w-[18px] transition-colors" />
          </button>
        </div>
      </div>
    </header>
  );
}
