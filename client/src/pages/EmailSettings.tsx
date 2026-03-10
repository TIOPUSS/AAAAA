import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { 
  Mail, 
  Settings2, 
  Eye, 
  EyeOff, 
  Send, 
  CheckCircle2, 
  XCircle, 
  Loader2,
  Key,
  AlertCircle,
  FileText,
  RefreshCw
} from "lucide-react";

interface EmailSettings {
  provider: "sendgrid" | "azure" | "smtp" | "office365" | null;
  fromEmail: string | null;
  fromName: string | null;
  replyTo: string | null;
  isActive: boolean;
  lastTestedAt: string | null;
  lastTestStatus: "success" | "failed" | null;
  lastTestError: string | null;
  apiKeyMasked: string | null;
}

const emailTemplates = [
  { key: "status_change", label: "Mudança de Status", description: "Notificação enviada quando o status de uma vaga é alterado" },
];

export default function EmailSettings() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [showApiKey, setShowApiKey] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [provider, setProvider] = useState<"sendgrid" | "azure">("sendgrid");
  const [fromEmail, setFromEmail] = useState("");
  const [fromName, setFromName] = useState("");
  const [replyTo, setReplyTo] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [testEmail, setTestEmail] = useState("");
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<string>("status_change");

  const { data: settings, isLoading } = useQuery<EmailSettings>({
    queryKey: ["/api/email/settings"],
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchOnMount: false,
  });

  const updateMutation = useMutation({
    mutationFn: async (data: {
      provider: string;
      apiKey?: string;
      fromEmail: string;
      fromName: string;
      replyTo: string;
      isActive: boolean;
      clearApiKey?: boolean;
    }) => {
      const response = await apiRequest("PUT", "/api/email/settings", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/email/settings"] });
      setApiKey("");
      toast({
        title: "Configurações salvas",
        description: "As configurações de e-mail foram atualizadas com sucesso.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Erro ao salvar",
        description: error.message || "Não foi possível salvar as configurações.",
        variant: "destructive",
      });
    },
  });

  const previewMutation = useMutation({
    mutationFn: async (templateKey: string) => {
      const response = await apiRequest("POST", `/api/email/templates/${templateKey}/preview`, {});
      return response.json();
    },
    onSuccess: (data: { html: string }) => {
      setPreviewHtml(data.html);
    },
    onError: (error: Error) => {
      toast({
        title: "Erro ao carregar preview",
        description: error.message || "Não foi possível carregar a visualização do template.",
        variant: "destructive",
      });
    },
  });

  const testSendMutation = useMutation({
    mutationFn: async ({ templateKey, recipientEmail }: { templateKey: string; recipientEmail: string }) => {
      const response = await apiRequest("POST", `/api/email/templates/${templateKey}/test-send`, { recipientEmail });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/email/settings"] });
      toast({
        title: "E-mail de teste enviado",
        description: `Um e-mail de teste foi enviado para ${testEmail}`,
      });
    },
    onError: (error: Error) => {
      queryClient.invalidateQueries({ queryKey: ["/api/email/settings"] });
      toast({
        title: "Erro ao enviar",
        description: error.message || "Não foi possível enviar o e-mail de teste.",
        variant: "destructive",
      });
    },
  });

  const handleSaveSettings = () => {
    const data: any = {
      provider,
      fromEmail,
      fromName,
      replyTo,
      isActive,
    };
    
    if (apiKey.trim()) {
      data.apiKey = apiKey;
    }
    
    updateMutation.mutate(data);
  };

  const handleClearApiKey = () => {
    if (confirm("Tem certeza que deseja remover a chave de API? Você precisará inserir uma nova para enviar e-mails.")) {
      updateMutation.mutate({
        provider,
        fromEmail,
        fromName,
        replyTo,
        isActive,
        clearApiKey: true,
      });
    }
  };

  const handlePreviewTemplate = (templateKey: string) => {
    setSelectedTemplate(templateKey);
    previewMutation.mutate(templateKey);
  };

  const handleSendTestEmail = () => {
    if (!testEmail.trim()) {
      toast({
        title: "E-mail obrigatório",
        description: "Digite um endereço de e-mail para enviar o teste.",
        variant: "destructive",
      });
      return;
    }
    testSendMutation.mutate({ templateKey: selectedTemplate, recipientEmail: testEmail });
  };

  // Initialize form values when settings are loaded
  useEffect(() => {
    if (settings) {
      if (settings.provider) {
        setProvider(settings.provider);
      }
      if (settings.fromEmail) {
        setFromEmail(settings.fromEmail);
      }
      if (settings.fromName) {
        setFromName(settings.fromName);
      }
      if (settings.replyTo) {
        setReplyTo(settings.replyTo);
      }
      if (settings.isActive !== undefined) {
        setIsActive(settings.isActive);
      }
    }
  }, [settings]);

  const isSuperAdminWithoutOrg =
    user?.role === 'super_admin' &&
    !user?.organizationId &&
    !(user as any)?.impersonatedOrganizationId;

  if (isLoading) {
    return (
      <div className="container mx-auto p-6 space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-[400px] w-full" />
      </div>
    );
  }

  if (isSuperAdminWithoutOrg) {
    return (
      <div className="container mx-auto p-6 space-y-6">
        <div>
          <h1 className="text-3xl font-bold mb-2">Configurações de E-mail</h1>
          <p className="text-muted-foreground">
            Configure o provedor de e-mail e gerencie templates de notificação
          </p>
        </div>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3 text-muted-foreground">
              <AlertCircle className="h-5 w-5 text-yellow-500 shrink-0" />
              <p>
                Para gerenciar as configurações de e-mail, selecione uma organização primeiro.
                Use o seletor de organizações no menu lateral.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2">Configurações de E-mail</h1>
        <p className="text-muted-foreground">
          Configure o provedor de e-mail e gerencie templates de notificação
        </p>
      </div>

      <Tabs defaultValue="settings" className="space-y-6">
        <TabsList>
          <TabsTrigger value="settings" className="gap-2" data-testid="tab-settings">
            <Settings2 className="h-4 w-4" />
            Configurações
          </TabsTrigger>
          <TabsTrigger value="templates" className="gap-2" data-testid="tab-templates">
            <FileText className="h-4 w-4" />
            Templates
          </TabsTrigger>
        </TabsList>

        <TabsContent value="settings" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="h-5 w-5" />
                Provedor de E-mail
              </CardTitle>
              <CardDescription>
                Configure o serviço de envio de e-mails para notificações
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="provider">Provedor</Label>
                  <Select value={provider} onValueChange={(v) => setProvider(v as "sendgrid" | "azure")}>
                    <SelectTrigger id="provider" data-testid="select-provider">
                      <SelectValue placeholder="Selecione o provedor" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sendgrid">SendGrid</SelectItem>
                      <SelectItem value="azure">Azure Communication Services</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="isActive" className="flex items-center gap-2">
                    Status
                    {isActive ? (
                      <Badge variant="default" className="gap-1">
                        <CheckCircle2 className="h-3 w-3" />
                        Ativo
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="gap-1">
                        <XCircle className="h-3 w-3" />
                        Inativo
                      </Badge>
                    )}
                  </Label>
                  <div className="flex items-center gap-2 pt-2">
                    <Switch
                      id="isActive"
                      checked={isActive}
                      onCheckedChange={setIsActive}
                      data-testid="switch-active"
                    />
                    <span className="text-sm text-muted-foreground">
                      {isActive ? "Envio de e-mails habilitado" : "Envio de e-mails desabilitado"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="apiKey" className="flex items-center gap-2">
                  <Key className="h-4 w-4" />
                  Chave de API
                  {settings?.apiKeyMasked && (
                    <Badge variant="outline" className="gap-1">
                      <CheckCircle2 className="h-3 w-3 text-green-600" />
                      Configurada
                    </Badge>
                  )}
                </Label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Input
                      id="apiKey"
                      type={showApiKey ? "text" : "password"}
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder={settings?.apiKeyMasked ? settings.apiKeyMasked : "Digite a chave de API do provedor"}
                      data-testid="input-api-key"
                    />
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    onClick={() => setShowApiKey(!showApiKey)}
                    data-testid="button-toggle-api-key"
                  >
                    {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                  {settings?.apiKeyMasked && (
                    <Button
                      type="button"
                      variant="destructive"
                      onClick={handleClearApiKey}
                      data-testid="button-clear-api-key"
                    >
                      Remover
                    </Button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  A chave de API é armazenada de forma criptografada e nunca é exibida após ser salva.
                </p>
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="fromEmail">E-mail de Origem</Label>
                  <Input
                    id="fromEmail"
                    type="email"
                    value={fromEmail}
                    onChange={(e) => setFromEmail(e.target.value)}
                    placeholder="noreply@suaempresa.com"
                    data-testid="input-from-email"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="fromName">Nome do Remetente</Label>
                  <Input
                    id="fromName"
                    value={fromName}
                    onChange={(e) => setFromName(e.target.value)}
                    placeholder="VagasPro"
                    data-testid="input-from-name"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="replyTo">E-mail de Resposta (Reply-To)</Label>
                <Input
                  id="replyTo"
                  type="email"
                  value={replyTo}
                  onChange={(e) => setReplyTo(e.target.value)}
                  placeholder="suporte@suaempresa.com"
                  data-testid="input-reply-to"
                />
                <p className="text-xs text-muted-foreground">
                  E-mail que receberá as respostas dos destinatários
                </p>
              </div>

              <div className="flex justify-end">
                <Button 
                  onClick={handleSaveSettings} 
                  disabled={updateMutation.isPending}
                  data-testid="button-save-settings"
                >
                  {updateMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    "Salvar Configurações"
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          {settings?.lastTestedAt && (
            <Card className={settings.lastTestStatus === "success" 
              ? "bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-800"
              : "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800"
            }>
              <CardHeader className="pb-2">
                <CardTitle className={`flex items-center gap-2 ${
                  settings.lastTestStatus === "success" 
                    ? "text-green-900 dark:text-green-200" 
                    : "text-red-900 dark:text-red-200"
                }`}>
                  {settings.lastTestStatus === "success" ? (
                    <CheckCircle2 className="h-5 w-5" />
                  ) : (
                    <XCircle className="h-5 w-5" />
                  )}
                  Último Teste de Envio
                </CardTitle>
              </CardHeader>
              <CardContent className={
                settings.lastTestStatus === "success" 
                  ? "text-green-800 dark:text-green-300" 
                  : "text-red-800 dark:text-red-300"
              }>
                <p>
                  <strong>Status:</strong> {settings.lastTestStatus === "success" ? "Sucesso" : "Falhou"}
                </p>
                <p>
                  <strong>Data:</strong> {new Date(settings.lastTestedAt).toLocaleString("pt-BR")}
                </p>
                {settings.lastTestError && (
                  <p className="mt-2">
                    <strong>Erro:</strong> {settings.lastTestError}
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="templates" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-1 space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Templates de E-mail</CardTitle>
                  <CardDescription>
                    Selecione um template para visualizar e testar
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {emailTemplates.map((template) => (
                    <Button
                      key={template.key}
                      variant={selectedTemplate === template.key ? "default" : "outline"}
                      className="w-full justify-start"
                      onClick={() => handlePreviewTemplate(template.key)}
                      data-testid={`button-template-${template.key}`}
                    >
                      <FileText className="h-4 w-4 mr-2" />
                      {template.label}
                    </Button>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Send className="h-5 w-5" />
                    Enviar Teste
                  </CardTitle>
                  <CardDescription>
                    Envie um e-mail de teste para verificar as configurações
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {!settings?.apiKeyMasked && (
                    <div className="flex items-start gap-2 p-3 bg-yellow-50 dark:bg-yellow-950/30 border border-yellow-200 dark:border-yellow-800 rounded-md">
                      <AlertCircle className="h-5 w-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                      <p className="text-sm text-yellow-800 dark:text-yellow-300">
                        Configure a chave de API antes de enviar e-mails de teste.
                      </p>
                    </div>
                  )}
                  
                  <div className="space-y-2">
                    <Label htmlFor="testEmail">E-mail do Destinatário</Label>
                    <Input
                      id="testEmail"
                      type="email"
                      value={testEmail}
                      onChange={(e) => setTestEmail(e.target.value)}
                      placeholder="seu@email.com"
                      disabled={!settings?.apiKeyMasked || !settings?.isActive}
                      data-testid="input-test-email"
                    />
                  </div>
                  
                  <Button 
                    onClick={handleSendTestEmail}
                    disabled={testSendMutation.isPending || !settings?.apiKeyMasked || !settings?.isActive}
                    className="w-full"
                    data-testid="button-send-test"
                  >
                    {testSendMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Enviando...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4 mr-2" />
                        Enviar E-mail de Teste
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>
            </div>

            <div className="lg:col-span-2">
              <Card className="h-full">
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Eye className="h-5 w-5" />
                      Visualização do Template
                    </CardTitle>
                    <CardDescription>
                      {emailTemplates.find(t => t.key === selectedTemplate)?.description}
                    </CardDescription>
                  </div>
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={() => handlePreviewTemplate(selectedTemplate)}
                    disabled={previewMutation.isPending}
                    data-testid="button-refresh-preview"
                  >
                    <RefreshCw className={`h-4 w-4 mr-2 ${previewMutation.isPending ? "animate-spin" : ""}`} />
                    Atualizar
                  </Button>
                </CardHeader>
                <CardContent>
                  {previewMutation.isPending ? (
                    <div className="flex items-center justify-center h-[500px]">
                      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                  ) : previewHtml ? (
                    <div className="border rounded-md overflow-hidden bg-white">
                      <iframe
                        srcDoc={previewHtml}
                        className="w-full h-[500px] border-0"
                        title="Email Preview"
                        data-testid="iframe-preview"
                      />
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-[500px] text-muted-foreground">
                      <FileText className="h-12 w-12 mb-4" />
                      <p>Clique em um template para visualizar</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
