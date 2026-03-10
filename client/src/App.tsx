import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
import NotFound from "@/pages/not-found";
import Home from "@/pages/Home";
import Login from "@/pages/Login";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import Jobs from "@/pages/Jobs";
import Organizations from "@/pages/Organizations";
import Companies from "@/pages/Companies";
import Clients from "@/pages/Clients";
import Users from "@/pages/Users";
import Performance from "@/pages/Performance";
import Professions from "@/pages/Professions";
import Reports from "@/pages/Reports";
import Permissions from "@/pages/Permissions";
import Kanban from "@/pages/Kanban";
import JobClosureReport from "@/pages/JobClosureReport";
import Settings from "@/pages/Settings";
import Notifications from "@/pages/Notifications";
import Integrations from "@/pages/Integrations";
import Help from "@/pages/Help";
import RealTime from "@/pages/RealTime";
import Financeiro from "@/pages/Financeiro";
import Planos from "@/pages/Planos";
import LoginDemo from "@/pages/LoginDemo";
import Workflow from "@/pages/Workflow";
import Aprovacoes from "@/pages/Aprovacoes";
import ApiKeysPage from "@/pages/api-keys";
import AdminApiKeys from "@/pages/AdminApiKeys";
import EmailSettings from "@/pages/EmailSettings";
import ResetPassword from "@/pages/ResetPassword";
import TvMode from "@/pages/TvMode";
import RecruitmentAuditReport from "@/pages/RecruitmentAuditReport";
import ReportHub from "@/pages/ReportHub";
import TalentBank from "@/pages/TalentBank";
import Automations from "@/pages/Automations";
import PublicPortal from "@/pages/PublicPortal";
import PublicJobDetail from "@/pages/PublicJobDetail";

const publicPaths = ["/login", "/login-demo", "/reset-password", "/portal"];

function AppRoutes() {
  const { isAuthenticated, isLoading } = useAuth();
  const [location] = useLocation();

  if (location === "/login" || location === "/login-demo" || location === "/reset-password") {
    return (
      <Switch>
        <Route path="/login" component={Login} />
        <Route path="/login-demo" component={LoginDemo} />
        <Route path="/reset-password" component={ResetPassword} />
      </Switch>
    );
  }

  if (location === "/portal" || location.startsWith("/portal/")) {
    return (
      <Switch>
        <Route path="/portal/vaga/:id" component={PublicJobDetail} />
        <Route path="/portal" component={PublicPortal} />
      </Switch>
    );
  }

  if (isLoading) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center animate-pulse">
            <i className="fas fa-briefcase text-primary-foreground"></i>
          </div>
          <span className="text-foreground">Carregando...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Login />;
  }

  if (location === "/tv") {
    return <TvMode />;
  }

  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/dashboard" component={Dashboard} />
        <Route path="/jobs" component={Jobs} />
        <Route path="/kanban" component={Kanban} />
        <Route path="/talent-bank" component={TalentBank} />
        <Route path="/organizations" component={Organizations} />
        <Route path="/plans" component={Planos} />
        <Route path="/financial" component={Financeiro} />
        <Route path="/admin/api-keys" component={AdminApiKeys} />
        <Route path="/companies" component={Companies} />
        <Route path="/clients" component={Clients} />
        <Route path="/professions" component={Professions} />
        <Route path="/users" component={Users} />
        <Route path="/permissions" component={Permissions} />
        <Route path="/workflow" component={Workflow} />
        <Route path="/approvals" component={Aprovacoes} />
        <Route path="/performance" component={Performance} />
        <Route path="/reports/job-closure" component={JobClosureReport} />
        <Route path="/reports/recruitment-audit/live" component={RecruitmentAuditReport} />
        <Route path="/reports/recruitment-audit/:id" component={RecruitmentAuditReport} />
        <Route path="/reports/recruitment-audit" component={ReportHub} />
        <Route path="/reports" component={Reports} />
        <Route path="/settings/notifications" component={Notifications} />
        <Route path="/settings/integrations" component={Integrations} />
        <Route path="/settings/api-keys" component={ApiKeysPage} />
        <Route path="/settings/email" component={EmailSettings} />
        <Route path="/automations" component={Automations} />
        <Route path="/settings" component={Settings} />
        <Route path="/help" component={Help} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <AppRoutes />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
