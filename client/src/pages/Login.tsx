import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { queryClient } from "@/lib/queryClient";
import { Mail, Lock, ArrowRight, CheckCircle2, Eye, EyeOff } from "lucide-react";
import logoImageWhite from "@assets/Design sem nome (16)_1763309390065.png";
import logoImageBlue from "@assets/image_1763312083923.png";
import { useLocation } from "wouter";

const loginSchema = z.object({
  email: z.string().email("Email inválido"),
  password: z.string().min(6, "Senha deve ter pelo menos 6 caracteres"),
});

const resetPasswordSchema = z.object({
  email: z.string().email("Email inválido"),
});

type LoginForm = z.infer<typeof loginSchema>;
type ResetPasswordForm = z.infer<typeof resetPasswordSchema>;

export default function Landing() {
  const { isLoading } = useAuth();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isMicrosoftLoading, setIsMicrosoftLoading] = useState(false);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === 'microsoft-oauth-success') {
        setIsMicrosoftLoading(false);
        toast({
          title: "Login realizado com sucesso",
          description: "Redirecionando para o dashboard...",
        });
        queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
        setLocation("/dashboard");
      } else if (event.data?.type === 'microsoft-oauth-error') {
        setIsMicrosoftLoading(false);
        toast({
          title: "Erro no login",
          description: event.data.message || "Erro na autenticação com Microsoft.",
          variant: "destructive",
        });
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const errorParam = urlParams.get('error');
    const messageParam = urlParams.get('message');
    if (errorParam) {
      const errorMessages: Record<string, string> = {
        'usuario_nao_cadastrado': 'Este email não está cadastrado no sistema. Solicite acesso ao administrador.',
        'sem_organizacao': 'Usuário sem organização vinculada. Contate o administrador.',
        'oauth_nao_configurado': 'Autenticação Microsoft não configurada. Contate o administrador.',
        'oauth_init_failed': 'Falha ao iniciar autenticação Microsoft.',
        'token_exchange_failed': 'Falha na autenticação com Microsoft.',
        'invalid_state': 'Sessão expirada. Tente novamente.',
      };
      toast({
        title: "Erro no login",
        description: messageParam ? decodeURIComponent(messageParam) : (errorMessages[errorParam] || 'Erro na autenticação. Tente novamente.'),
        variant: "destructive",
      });
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);
  
  // Load saved email on mount and set rememberMe accordingly
  const savedEmail = typeof window !== 'undefined' ? localStorage.getItem('rememberedEmail') : null;
  const [rememberMe, setRememberMe] = useState(!!savedEmail);

  const loginForm = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: savedEmail || "",
      password: "",
    },
  });

  const resetForm = useForm<ResetPasswordForm>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  const handleLogin = async (data: LoginForm) => {
    setIsSubmitting(true);
    try {
      // Send rememberMe flag to backend
      await apiRequest("POST", "/api/auth/login", {
        ...data,
        rememberMe,
      });

      // Save or remove email from localStorage based on rememberMe
      if (rememberMe) {
        localStorage.setItem('rememberedEmail', data.email);
      } else {
        localStorage.removeItem('rememberedEmail');
      }

      toast({
        title: "Login realizado com sucesso",
        description: "Redirecionando para o dashboard...",
      });

      await queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      
      // Redirect to dashboard
      setLocation("/dashboard");
    } catch (error: any) {
      toast({
        title: "Erro no login",
        description: error.message || "Verifique suas credenciais",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async (data: ResetPasswordForm) => {
    setIsResetting(true);
    try {
      await apiRequest("POST", "/api/auth/reset-password", data);

      toast({
        title: "Email enviado!",
        description: "Verifique sua caixa de entrada para redefinir sua senha.",
      });

      setShowResetDialog(false);
      resetForm.reset();
    } catch (error: any) {
      toast({
        title: "Erro ao solicitar reset",
        description: error.message || "Tente novamente mais tarde",
        variant: "destructive",
      });
    } finally {
      setIsResetting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-r from-[#0a4a6e] via-[#0c5d7d] to-[#1a7a9a] flex items-center justify-center">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-16 h-16 border-4 border-white border-t-transparent rounded-full animate-spin"></div>
          <p className="text-white text-lg font-medium">Carregando...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-r from-[#0a4a6e] via-[#0c5d7d] to-[#1a7a9a] flex items-center justify-center p-4 relative overflow-hidden">

      <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-2 gap-8 relative z-10">
        {/* Left side - Branding */}
        <div className="hidden lg:flex flex-col justify-center text-white p-8">
          <div className="flex items-center">
            <img 
              src={logoImageWhite} 
              alt="GoVagas Logo" 
              className="w-80 h-80 object-contain"
            />
          </div>

          <div className="space-y-5 -mt-8">
            <div className="flex items-start space-x-4">
              <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-lg">Gestão Completa de Vagas</h3>
                <p className="text-white/80">Controle total do processo de recrutamento</p>
              </div>
            </div>

            <div className="flex items-start space-x-4">
              <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-lg">Dashboard Analítico</h3>
                <p className="text-white/80">Métricas e relatórios em tempo real</p>
              </div>
            </div>

            <div className="flex items-start space-x-4">
              <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-lg">Controle de Permissões</h3>
                <p className="text-white/80">Gestão segura e hierarquizada</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right side - Login/Register Form */}
        <div className="flex items-center justify-center">
          <Card className="w-full max-w-md bg-white rounded-2xl border-0 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.3)]">
            <CardHeader className="text-center space-y-4 pb-6 pt-8 px-8">
              {/* Mobile logo */}
              <div className="lg:hidden flex justify-center">
                <img 
                  src={logoImageBlue} 
                  alt="GoVagas Logo" 
                  className="w-48 h-48 object-contain"
                />
              </div>

              <div>
                <h2 className="text-2xl font-bold text-gray-900">
                  Bem-vindo de volta!
                </h2>
                <p className="text-gray-600 mt-2">
                  Acesse sua conta para continuar
                </p>
              </div>
            </CardHeader>

            <CardContent className="pb-8 px-8">
              <div className="space-y-5">
                {/* Login Form */}
                <form onSubmit={loginForm.handleSubmit(handleLogin)} className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-gray-700 font-medium">Email</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                      <Input
                        id="email"
                        type="email"
                        placeholder="seu@email.com"
                        autoComplete="email"
                        className="pl-10 h-12 bg-gray-50 border-gray-200 rounded-xl focus:border-[#0284c7] focus:ring-[#0284c7] focus:bg-white transition-colors"
                        {...loginForm.register("email")}
                        data-testid="input-email"
                      />
                    </div>
                    {loginForm.formState.errors.email && (
                      <p className="text-sm text-red-600 flex items-center gap-1">
                        {loginForm.formState.errors.email.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="password" className="text-gray-700 font-medium">Senha</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        placeholder="••••••••"
                        autoComplete="current-password"
                        className="pl-10 pr-10 h-12 bg-gray-50 border-gray-200 rounded-xl focus:border-[#0284c7] focus:ring-[#0284c7] focus:bg-white transition-colors"
                        {...loginForm.register("password")}
                        data-testid="input-password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                      >
                        {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                    {loginForm.formState.errors.password && (
                      <p className="text-sm text-red-600 flex items-center gap-1">
                        {loginForm.formState.errors.password.message}
                      </p>
                    )}
                  </div>

                  {/* Remember Me & Forgot Password */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="remember-me"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-4 h-4 text-[#0284c7] bg-gray-100 border-gray-300 rounded focus:ring-[#0284c7] focus:ring-2 cursor-pointer"
                        data-testid="checkbox-remember-me"
                      />
                      <label
                        htmlFor="remember-me"
                        className="text-sm text-gray-700 cursor-pointer select-none"
                      >
                        Lembrar-me
                      </label>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowResetDialog(true)}
                      className="text-sm text-[#0284c7] hover:text-[#0c4a6e] hover:underline transition-colors"
                      data-testid="button-forgot-password"
                    >
                      Esqueceu sua senha?
                    </button>
                  </div>

                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full h-12 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#0ea5e9] hover:from-[#0c4a6e] hover:to-[#0284c7] text-white font-semibold shadow-lg hover:shadow-xl transition-all"
                    data-testid="button-login"
                  >
                    {isSubmitting ? (
                      <span className="flex items-center gap-2">
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        Entrando...
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        Entrar
                        <ArrowRight className="w-5 h-5" />
                      </span>
                    )}
                  </Button>

                  {/* Divider */}
                  <div className="relative my-4">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t border-gray-300" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-white px-2 text-gray-500">ou</span>
                    </div>
                  </div>

                  {/* Microsoft Login Button */}
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isMicrosoftLoading}
                    className="w-full h-12 rounded-xl flex items-center justify-center gap-3 border-gray-200 bg-gray-50 hover:bg-gray-100 transition-colors"
                    onClick={() => {
                      const emailValue = loginForm.getValues('email')?.trim();
                      const url = emailValue 
                        ? `/api/auth/microsoft?email=${encodeURIComponent(emailValue)}&mode=popup`
                        : `/api/auth/microsoft?mode=popup`;
                      
                      const width = 500;
                      const height = 650;
                      const left = window.screenX + (window.outerWidth - width) / 2;
                      const top = window.screenY + (window.outerHeight - height) / 2;
                      
                      const popup = window.open(
                        url,
                        'microsoft-login',
                        `width=${width},height=${height},left=${left},top=${top},scrollbars=yes,resizable=yes`
                      );
                      
                      if (popup) {
                        setIsMicrosoftLoading(true);
                        const checkClosed = setInterval(() => {
                          if (popup.closed) {
                            clearInterval(checkClosed);
                            setIsMicrosoftLoading(false);
                          }
                        }, 500);
                      } else {
                        const fallbackUrl = emailValue 
                          ? `/api/auth/microsoft?email=${encodeURIComponent(emailValue)}`
                          : `/api/auth/microsoft`;
                        window.location.href = fallbackUrl;
                      }
                    }}
                    data-testid="button-microsoft-login"
                  >
                    {isMicrosoftLoading ? (
                      <>
                        <div className="w-5 h-5 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></div>
                        <span className="text-gray-700 font-medium">Aguardando Microsoft...</span>
                      </>
                    ) : (
                      <>
                        <svg className="w-5 h-5" viewBox="0 0 21 21" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <rect x="1" y="1" width="9" height="9" fill="#F25022"/>
                          <rect x="11" y="1" width="9" height="9" fill="#7FBA00"/>
                          <rect x="1" y="11" width="9" height="9" fill="#00A4EF"/>
                          <rect x="11" y="11" width="9" height="9" fill="#FFB900"/>
                        </svg>
                        <span className="text-gray-700 font-medium">Entrar com Microsoft</span>
                      </>
                    )}
                  </Button>
                </form>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Reset Password Dialog */}
      <Dialog open={showResetDialog} onOpenChange={setShowResetDialog}>
        <DialogContent className="sm:max-w-md rounded-2xl border-0 shadow-2xl p-0 overflow-hidden">
          <div className="bg-gradient-to-r from-[#0284c7] to-[#0ea5e9] p-6 text-white">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
                <Lock className="w-6 h-6" />
              </div>
              <div>
                <DialogTitle className="text-xl font-bold text-white">Recuperar Senha</DialogTitle>
                <DialogDescription className="text-white/80 mt-1">
                  Enviaremos um link para seu email
                </DialogDescription>
              </div>
            </div>
          </div>
          
          <form onSubmit={resetForm.handleSubmit(handleResetPassword)} className="p-6 space-y-5">
            <div className="space-y-2">
              <Label htmlFor="reset-email" className="text-gray-700 font-medium">Seu email cadastrado</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <Input
                  id="reset-email"
                  type="email"
                  placeholder="seu@email.com"
                  className="pl-10 h-12 bg-gray-50 border-gray-200 rounded-xl focus:border-[#0284c7] focus:ring-[#0284c7] focus:bg-white transition-colors"
                  {...resetForm.register("email")}
                  data-testid="input-reset-email"
                />
              </div>
              {resetForm.formState.errors.email && (
                <p className="text-sm text-red-600">
                  {resetForm.formState.errors.email.message}
                </p>
              )}
            </div>

            <div className="flex gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowResetDialog(false)}
                className="flex-1 h-12 rounded-xl border-gray-200"
                data-testid="button-cancel-reset"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isResetting}
                className="flex-1 h-12 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#0ea5e9] hover:from-[#0c4a6e] hover:to-[#0284c7] text-white font-semibold shadow-lg"
                data-testid="button-submit-reset"
              >
                {isResetting ? (
                  <span className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    Enviando...
                  </span>
                ) : (
                  "Enviar Link"
                )}
              </Button>
            </div>
            
            <p className="text-xs text-gray-500 text-center">
              Verifique também a pasta de spam após solicitar o link
            </p>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
