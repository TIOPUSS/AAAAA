import { useState, useCallback, useMemo } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { 
  BarChart3, 
  Briefcase, 
  Building2,
  UserCheck,
  Users, 
  Shield, 
  FileText,
  Settings,
  HelpCircle,
  LogOut,
  ClipboardCheck,
  Sparkles,
  DollarSign,
  Package,
  GitBranch,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Key,
  UserSearch,
  Zap,
} from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import logoImage from "@assets/image_1763312083923.png";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { User } from "@shared/schema";

const navSections = [
  {
    label: "Recrutamento",
    items: [
      { name: "Dashboard", href: "/dashboard", icon: BarChart3 },
      { name: "Vagas", href: "/jobs", icon: Briefcase },
      { name: "Kanban", href: "/kanban", icon: BarChart3 },
      { name: "Banco de Talentos", href: "/talent-bank", icon: UserSearch },
    ]
  },
  {
    label: "Cadastros",
    items: [
      { name: "Empresas", href: "/companies", icon: Building2 },
      { name: "Clientes", href: "/clients", icon: UserCheck },
    ]
  },
  {
    label: "Fluxo de Aprovação",
    items: [
      { name: "Workflow", href: "/workflow", icon: GitBranch },
      { name: "Aprovações", href: "/approvals", icon: CheckCircle },
    ]
  },
  {
    label: "Relatórios",
    items: [
      { name: "Relatórios", href: "/reports", icon: FileText },
      { name: "Fechamento de Vagas", href: "/reports/job-closure", icon: ClipboardCheck },
      { name: "Relatorios IA", href: "/reports/recruitment-audit", icon: Sparkles },
    ]
  },
  {
    label: "Gestão",
    items: [
      { name: "Usuários", href: "/users", icon: Users },
      { name: "Permissões", href: "/permissions", icon: Shield },
      { name: "Automações", href: "/automations", icon: Zap },
    ]
  },
];

const clientNavigationItems = navSections.flatMap(s => s.items);

const adminNavigationItems = [
  { name: "Organizações", href: "/organizations", icon: Building2 },
  { name: "Planos", href: "/plans", icon: Package },
  { name: "Financeiro", href: "/financial", icon: DollarSign },
  { name: "API & Integrações", href: "/admin/api-keys", icon: Key },
  { name: "Configurações", href: "/settings", icon: Settings },
];

const bottomNavItems = [
  { name: "Configurações", href: "/settings", icon: Settings },
  { name: "Documentação do Sistema", href: "/help", icon: HelpCircle },
];

const allNavigationItems = [...clientNavigationItems, ...bottomNavItems];
const isRouteActive = (currentLocation: string, itemHref: string): boolean => {
  if (currentLocation === itemHref) return true;
  if (currentLocation === "/" && itemHref === "/dashboard") return true;
  if (currentLocation.startsWith(itemHref + "/")) {
    const hasMoreSpecificMatch = allNavigationItems.some(
      navItem => navItem.href !== itemHref && 
                 navItem.href.startsWith(itemHref + "/") && 
                 currentLocation.startsWith(navItem.href)
    );
    return !hasMoreSpecificMatch;
  }
  return false;
};

const SESSION_CACHE = { staleTime: 10 * 60 * 1000, gcTime: 60 * 60 * 1000 };

function NavItem({ item, isActive, isCollapsed }: { item: { name: string; href: string; icon: any }; isActive: boolean; isCollapsed: boolean }) {
  const Icon = item.icon;
  return (
    <Link href={item.href}>
      <div
        className={cn(
          "group relative flex items-center rounded-xl cursor-pointer",
          isCollapsed ? "justify-center px-2 py-2.5" : "px-3 py-2.5",
          isActive
            ? "bg-gradient-to-r from-primary to-[hsl(199,89%,38%)] text-white shadow-md shadow-primary/20"
            : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
        )}
        data-testid={`link-${item.name.toLowerCase().replace(" ", "-")}`}
        title={isCollapsed ? item.name : undefined}
      >
        <div className="flex items-center gap-3">
          <Icon className={cn(
            "h-[18px] w-[18px] flex-shrink-0",
            isActive ? "text-white" : "text-muted-foreground group-hover:text-foreground"
          )} />
          {!isCollapsed && (
            <span className={cn("text-[13px] font-semibold", isActive && "text-white")}>{item.name}</span>
          )}
        </div>
      </div>
    </Link>
  );
}

export default function Sidebar() {
  const [location, setLocation] = useLocation();
  const { toast } = useToast();
  const [isCollapsed, setIsCollapsed] = useState(() => {
    const saved = localStorage.getItem('sidebar-collapsed');
    return saved === 'true';
  });

  const { data: currentUser } = useQuery<User>({
    queryKey: ["/api/auth/user"],
    ...SESSION_CACHE,
  });

  const { data: accessibleMenus } = useQuery<string[]>({
    queryKey: ["/api/permissions/menu", currentUser?.id, "accessible"],
    enabled: !!currentUser?.id,
    ...SESSION_CACHE,
  });

  const isImpersonating = !!(currentUser as any)?.impersonatedOrganizationId;
  const isSuperAdmin = currentUser?.organizationId === null && !isImpersonating;

  const filteredClientNavigationItems = useMemo(() => {
    if (isSuperAdmin) return [];
    return clientNavigationItems.filter(item => {
      if (accessibleMenus === undefined) return false;
      if (accessibleMenus === null) return true;
      if (Array.isArray(accessibleMenus) && accessibleMenus.length === 0) return false;
      return (accessibleMenus as string[]).includes(item.href);
    });
  }, [isSuperAdmin, accessibleMenus]);

  const filteredAdminNavigationItems = isSuperAdmin ? adminNavigationItems : [];

  const filteredBottomNavItems = useMemo(() => {
    if (isSuperAdmin) return [];
    return bottomNavItems.filter(item => {
      if (accessibleMenus === undefined) return false;
      if (accessibleMenus === null) return true;
      if (Array.isArray(accessibleMenus) && accessibleMenus.length === 0) return false;
      return (accessibleMenus as string[]).includes(item.href);
    });
  }, [isSuperAdmin, accessibleMenus]);

  const handleToggleCollapse = useCallback(() => {
    setIsCollapsed(prev => {
      const newState = !prev;
      localStorage.setItem('sidebar-collapsed', String(newState));
      return newState;
    });
  }, []);

  const exitOrgMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/auth/exit-organization", {});
    },
    onSuccess: () => {
      toast({ title: "Sucesso", description: "Voltou para a visão de Super Admin" });
      queryClient.clear();
      setLocation("/organizations");
    },
    onError: (error: any) => {
      toast({ title: "Erro", description: error.message || "Não foi possível sair da organização", variant: "destructive" });
    },
  });

  const handleLogout = useCallback(async () => {
    try {
      queryClient.clear();
      apiRequest("POST", "/api/auth/logout", {}).catch(() => {});
      window.location.replace("/");
    } catch (error) {
      toast({ title: "Erro ao fazer logout", description: "Ocorreu um erro ao tentar sair do sistema.", variant: "destructive" });
    }
  }, [toast]);

  return (
    <nav className={cn(
      "hidden md:flex md:flex-col h-screen transition-[width] duration-300",
      isCollapsed ? "md:w-20" : "md:w-72"
    )}>
      <div className="flex flex-col h-full bg-card shadow-lg shadow-black/5 relative border-r border-border/30">
        <Button
          variant="ghost"
          size="icon"
          onClick={handleToggleCollapse}
          className="absolute -right-3 top-6 z-50 h-6 w-6 rounded-full border border-border/50 bg-card shadow-lg hover:shadow-xl hover:scale-110 transition-all duration-200"
          data-testid="button-toggle-sidebar"
        >
          {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </Button>

        <div className={cn(
          "flex items-center flex-shrink-0 py-6 pb-8",
          isCollapsed ? "px-2" : "px-6"
        )}>
          <div className="flex flex-col items-center justify-center w-full">
            <img 
              src={logoImage} 
              alt="GoVagas Logo" 
              className={cn(
                "w-auto object-contain",
                isCollapsed ? "h-10" : "h-28"
              )}
            />
          </div>
        </div>

        <Separator className="shrink-0 bg-border h-[1px] w-full" />

        {isImpersonating && (
          <div className={cn(
            "relative overflow-hidden",
            isCollapsed ? "mx-2 my-2" : "mx-3 my-3"
          )}>
            <div className={cn(
              "relative bg-gradient-to-br from-sky-700 via-blue-700 to-blue-800 rounded-xl shadow-lg",
              isCollapsed ? "p-2" : "p-3"
            )}>
              <div className="absolute inset-0 bg-white/5 rounded-xl" />
              <div className="absolute top-0 right-0 w-20 h-20 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
              <div className="absolute bottom-0 left-0 w-12 h-12 bg-white/10 rounded-full translate-y-1/2 -translate-x-1/2" />
              
              {isCollapsed ? (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => exitOrgMutation.mutate()}
                  disabled={exitOrgMutation.isPending}
                  className="relative w-full h-8 text-white hover:bg-white/20 rounded-lg"
                  title="Voltar para Super Admin"
                >
                  <ArrowLeft className="h-4 w-4" />
                </Button>
              ) : (
                <div className="relative space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-white/20 rounded-lg">
                      <Building2 className="h-3.5 w-3.5 text-white" />
                    </div>
                    <span className="text-xs font-medium text-white/80 uppercase tracking-wide">
                      Modo Visualização
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => exitOrgMutation.mutate()}
                    disabled={exitOrgMutation.isPending}
                    className="w-full bg-white/15 hover:bg-white/25 text-white border border-white/20 rounded-lg h-8 text-sm font-medium transition-colors duration-200"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 mr-2" />
                    Voltar ao Painel Admin
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}

        <div className={cn(
          "flex-1 py-4 space-y-1 overflow-y-auto overflow-x-hidden scrollbar-thin",
          isCollapsed ? "px-2" : "px-3"
        )}>
          {!isSuperAdmin && filteredClientNavigationItems.length > 0 && (
            <>
              {navSections.map((section, sIdx) => {
                const visibleItems = section.items.filter(item => filteredClientNavigationItems.some(fi => fi.href === item.href));
                if (visibleItems.length === 0) return null;
                return (
                  <div key={section.label} className={sIdx > 0 ? "mt-5" : ""}>
                    {!isCollapsed && (
                      <div className="px-3 mb-2 flex items-center gap-2">
                        <p className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-[0.15em]">
                          {section.label}
                        </p>
                        <div className="flex-1 h-px bg-border/50" />
                      </div>
                    )}
                    {isCollapsed && sIdx > 0 && <Separator className="my-3 mx-auto w-8 bg-border/40" />}
                    <div className="space-y-0.5">
                      {visibleItems.map((item) => (
                        <NavItem
                          key={item.href}
                          item={item}
                          isActive={isRouteActive(location, item.href)}
                          isCollapsed={isCollapsed}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {filteredAdminNavigationItems.length > 0 && (
            <>
              <Separator className="my-4 bg-border/40" />
              <div className="mb-3">
                {!isCollapsed && (
                  <div className="px-3 mb-2 flex items-center gap-2">
                    <p className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-[0.15em]">
                      Administrador
                    </p>
                    <div className="flex-1 h-px bg-border/50" />
                  </div>
                )}
                <div className="space-y-0.5">
                  {filteredAdminNavigationItems.map((item) => (
                    <NavItem
                      key={item.href}
                      item={item}
                      isActive={isRouteActive(location, item.href)}
                      isCollapsed={isCollapsed}
                    />
                  ))}
                </div>
              </div>
            </>
          )}

          <Separator className="my-4 bg-border/40" />

          <div className="space-y-0.5">
            {filteredBottomNavItems.map((item) => (
              <NavItem
                key={item.href}
                item={item}
                isActive={isRouteActive(location, item.href)}
                isCollapsed={isCollapsed}
              />
            ))}
          </div>
        </div>

        <div className={cn(
          "flex-shrink-0 border-t border-border/50 bg-gradient-to-t from-muted/40 to-transparent",
          isCollapsed ? "p-2" : "p-4"
        )}>
          {isCollapsed ? (
            <div className="flex flex-col items-center gap-2">
              <div 
                className="w-10 h-10 bg-gradient-to-br from-primary to-[hsl(199,97%,35%)] rounded-xl flex items-center justify-center shadow-md shadow-primary/20 cursor-pointer ring-2 ring-primary/10"
                title={currentUser?.firstName && currentUser?.lastName 
                  ? `${currentUser.firstName} ${currentUser.lastName}` 
                  : currentUser?.email || "Usuário"}
              >
                <span className="text-sm font-bold text-white">
                  {currentUser?.firstName?.charAt(0) || "U"}
                </span>
              </div>
              <button
                onClick={handleLogout}
                className="text-muted-foreground hover:text-destructive p-2 rounded-xl hover:bg-destructive/10 transition-colors duration-200 cursor-pointer"
                data-testid="button-logout"
                title="Sair do sistema"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center min-w-0 flex-1">
                <div className="w-10 h-10 bg-gradient-to-br from-primary to-[hsl(199,97%,35%)] rounded-xl flex items-center justify-center shadow-md shadow-primary/20 ring-2 ring-primary/10">
                  <span className="text-sm font-bold text-white">
                    {currentUser?.firstName?.charAt(0) || "U"}
                  </span>
                </div>
                <div className="ml-3 min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground truncate">
                    {currentUser?.firstName && currentUser?.lastName 
                      ? `${currentUser.firstName} ${currentUser.lastName}` 
                      : currentUser?.email || "Demo User"}
                  </p>
                  <p className="text-[11px] text-muted-foreground/70 font-medium">
                    {currentUser?.role === "admin" ? "Administrador" : "Usuário"}
                  </p>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="text-muted-foreground hover:text-destructive p-2 rounded-xl hover:bg-destructive/10 transition-colors duration-200 cursor-pointer"
                data-testid="button-logout"
                title="Sair do sistema"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
