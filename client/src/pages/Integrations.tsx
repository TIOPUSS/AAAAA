import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Mail, Save, Eye, EyeOff, Cloud, Building2, Check, X, Loader2, Send, Zap, Server, Globe, AlertCircle } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Organization } from "@shared/schema";

type EmailProvider = 'smtp' | 'office365' | 'sendgrid' | 'azure';

interface EmailSettings {
  id?: string;
  provider: EmailProvider;
  fromEmail: string;
  fromName: string;
  replyTo?: string;
  isActive: boolean;
  lastTestedAt?: string;
  lastTestStatus?: string;
  lastTestError?: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  smtpSecure?: boolean;
  office365TenantId?: string;
  office365ClientId?: string;
  apiKeyCipher?: string;
  smtpPasswordCipher?: string;
  office365ClientSecretCipher?: string;
}

const providerInfo: Record<EmailProvider, { name: string; description: string; icon: any; color: string }> = {
  smtp: { name: 'SMTP', description: 'Servidor SMTP tradicional', icon: Server, color: 'from-blue-500 to-blue-600' },
  office365: { name: 'Office 365', description: 'Microsoft Graph API', icon: Building2, color: 'from-orange-500 to-red-500' },
  sendgrid: { name: 'SendGrid', description: 'Twilio SendGrid API', icon: Send, color: 'from-blue-400 to-cyan-500' },
  azure: { name: 'Azure Communication', description: 'Azure Communication Services', icon: Cloud, color: 'from-blue-600 to-indigo-600' },
};

export default function Integrations() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [selectedOrgId, setSelectedOrgId] = useState<string>('');
  const [selectedProvider, setSelectedProvider] = useState<EmailProvider>('smtp');
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [testEmailDialogOpen, setTestEmailDialogOpen] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [testEmailType, setTestEmailType] = useState<'simple' | 'approval'>('simple');
  
  const [formData, setFormData] = useState<Partial<EmailSettings>>({
    provider: 'smtp',
    fromEmail: '',
    fromName: 'VagasPro',
    replyTo: '',
    isActive: false,
    smtpHost: '',
    smtpPort: 587,
    smtpUser: '',
    smtpSecure: false,
    office365TenantId: '',
    office365ClientId: '',
  });

  const [passwords, setPasswords] = useState({
    smtpPassword: '',
    office365ClientSecret: '',
    apiKey: '',
  });

  const { data: organizations } = useQuery<Organization[]>({
    queryKey: ['/api/organizations'],
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const { data: emailSettings, isLoading, refetch: refetchEmailSettings } = useQuery<EmailSettings | null>({
    queryKey: ['/api/email-settings', selectedOrgId],
    queryFn: async () => {
      const url = selectedOrgId ? `/api/email-settings?orgId=${selectedOrgId}` : '/api/email-settings';
      const response = await fetch(url, { credentials: 'include' });
      if (!response.ok) return null;
      return response.json();
    },
    enabled: !!selectedOrgId,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  });

  useEffect(() => {
    if (emailSettings) {
      setSelectedProvider(emailSettings.provider || 'smtp');
      setFormData({
        ...emailSettings,
        provider: emailSettings.provider || 'smtp',
      });
    }
  }, [emailSettings]);

  const saveMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await fetch('/api/email-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to save settings');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/email-settings'] });
      toast({ title: "Sucesso", description: "Configurações salvas com sucesso!" });
    },
    onError: () => {
      toast({ title: "Erro", description: "Erro ao salvar configurações", variant: "destructive" });
    }
  });

  const testConnectionMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/email-settings/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orgId: selectedOrgId || undefined }),
        credentials: 'include',
      });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/email-settings'] });
      if (data.success) {
        toast({ title: "Conexão OK", description: "Conexão testada com sucesso!" });
      } else {
        toast({ title: "Falha na Conexão", description: data.error || "Erro desconhecido", variant: "destructive" });
      }
    },
    onError: () => {
      toast({ title: "Erro", description: "Erro ao testar conexão", variant: "destructive" });
    }
  });

  const sendTestMutation = useMutation({
    mutationFn: async ({ email, testType }: { email: string; testType: string }) => {
      const response = await fetch('/api/email-settings/send-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipientEmail: email, testType, orgId: selectedOrgId || undefined }),
        credentials: 'include',
      });
      return response.json();
    },
    onSuccess: (data) => {
      setTestEmailDialogOpen(false);
      if (data.success) {
        toast({ title: "Email Enviado", description: "Email de teste enviado com sucesso!" });
      } else {
        toast({ title: "Falha no Envio", description: data.error || "Erro ao enviar email", variant: "destructive" });
      }
    },
    onError: () => {
      toast({ title: "Erro", description: "Erro ao enviar email de teste", variant: "destructive" });
    }
  });

  const handleSave = async () => {
    const saveData: any = {
      ...formData,
      provider: selectedProvider,
    };

    if (selectedOrgId) saveData.orgId = selectedOrgId;

    if (selectedProvider === 'smtp' && passwords.smtpPassword) {
      saveData.smtpPassword = passwords.smtpPassword;
    }
    if (selectedProvider === 'office365' && passwords.office365ClientSecret) {
      saveData.office365ClientSecret = passwords.office365ClientSecret;
    }
    if ((selectedProvider === 'sendgrid' || selectedProvider === 'azure') && passwords.apiKey) {
      saveData.apiKey = passwords.apiKey;
    }

    await saveMutation.mutateAsync(saveData);
  };

  const togglePasswordVisibility = (field: string) => {
    setShowPasswords(prev => ({ ...prev, [field]: !prev[field] }));
  };

  const getStatusBadge = () => {
    if (!emailSettings?.lastTestStatus) return null;
    
    const isSuccess = emailSettings.lastTestStatus === 'success';
    const lastTested = emailSettings.lastTestedAt 
      ? new Date(emailSettings.lastTestedAt).toLocaleString('pt-BR') 
      : 'Nunca testado';

    return (
      <div className="flex items-center gap-2">
        <Badge variant={isSuccess ? "default" : "destructive"} className={isSuccess ? "bg-emerald-500" : ""}>
          {isSuccess ? <Check className="h-3 w-3 mr-1" /> : <X className="h-3 w-3 mr-1" />}
          {isSuccess ? 'Conectado' : 'Falha'}
        </Badge>
        <span className="text-xs text-muted-foreground">Testado: {lastTested}</span>
      </div>
    );
  };

  if (isLoading && selectedOrgId) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6 px-4 max-w-5xl pb-8">
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Integrações de Email</h1>
            <p className="text-muted-foreground mt-2">
              Configure o provedor de email para envio de notificações e aprovações
            </p>
          </div>
          <div className="flex items-center gap-4">
            {getStatusBadge()}
            <div className="flex items-center gap-2">
              <Label htmlFor="active-toggle" className="text-sm font-medium">Ativo</Label>
              <Switch
                id="active-toggle"
                checked={formData.isActive}
                onCheckedChange={(checked) => setFormData(prev => ({ ...prev, isActive: checked }))}
              />
            </div>
          </div>
        </div>
      </div>

      <Card className="mb-6 border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/20">
        <CardContent className="p-4">
          <div className="flex items-center gap-3 flex-wrap">
            <Building2 className="h-5 w-5 text-blue-600 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-blue-800 dark:text-blue-300">Organização</p>
              <p className="text-xs text-blue-700 dark:text-blue-400">Selecione a organização para ver e salvar as configurações</p>
            </div>
            <div className="w-72 shrink-0">
              <Select
                value={selectedOrgId}
                onValueChange={(v) => {
                  setSelectedOrgId(v);
                  setFormData({ provider: 'smtp', fromEmail: '', fromName: 'VagasPro', replyTo: '', isActive: false, smtpHost: '', smtpPort: 587, smtpUser: '', smtpSecure: false, office365TenantId: '', office365ClientId: '' });
                  setPasswords({ smtpPassword: '', office365ClientSecret: '', apiKey: '' });
                }}
              >
                <SelectTrigger className="bg-white dark:bg-slate-900 border-blue-300 dark:border-blue-700" data-testid="select-org-integration">
                  <SelectValue placeholder="Selecionar organização..." />
                </SelectTrigger>
                <SelectContent>
                  {(organizations || []).map((org) => (
                    <SelectItem key={org.id} value={org.id}>{org.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {isLoading && selectedOrgId && <Loader2 className="h-4 w-4 animate-spin text-blue-600" />}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {(Object.keys(providerInfo) as EmailProvider[]).map((provider) => {
          const info = providerInfo[provider];
          const Icon = info.icon;
          const isSelected = selectedProvider === provider;
          
          return (
            <Card
              key={provider}
              className={`cursor-pointer transition-all hover:shadow-md ${
                isSelected 
                  ? 'ring-2 ring-primary border-primary shadow-lg' 
                  : 'hover:border-muted-foreground/50'
              }`}
              onClick={() => {
                setSelectedProvider(provider);
                setFormData(prev => ({ ...prev, provider }));
              }}
            >
              <CardContent className="p-4 flex flex-col items-center text-center gap-2">
                <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${info.color} flex items-center justify-center shadow-lg`}>
                  <Icon className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h3 className="font-semibold">{info.name}</h3>
                  <p className="text-xs text-muted-foreground">{info.description}</p>
                </div>
                {isSelected && (
                  <Badge variant="secondary" className="mt-1">
                    <Check className="h-3 w-3 mr-1" /> Selecionado
                  </Badge>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="mb-6">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${providerInfo[selectedProvider].color} flex items-center justify-center shadow-lg`}>
                {(() => { const Icon = providerInfo[selectedProvider].icon; return <Icon className="h-5 w-5 text-white" />; })()}
              </div>
              <div>
                <CardTitle>Configurar {providerInfo[selectedProvider].name}</CardTitle>
                <CardDescription>{providerInfo[selectedProvider].description}</CardDescription>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs value={selectedProvider} className="w-full">
            <TabsContent value="smtp" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Host SMTP</Label>
                  <Input
                    placeholder="smtp.gmail.com"
                    value={formData.smtpHost || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, smtpHost: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Porta</Label>
                  <Input
                    type="number"
                    placeholder="587"
                    value={formData.smtpPort || 587}
                    onChange={(e) => setFormData(prev => ({ ...prev, smtpPort: parseInt(e.target.value) }))}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Usuário/Email</Label>
                <Input
                  placeholder="seu-email@exemplo.com"
                  value={formData.smtpUser || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, smtpUser: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Senha</Label>
                <div className="relative">
                  <Input
                    type={showPasswords.smtpPassword ? "text" : "password"}
                    placeholder={emailSettings?.smtpPasswordCipher ? "••••••••" : "Digite a senha"}
                    value={passwords.smtpPassword}
                    onChange={(e) => setPasswords(prev => ({ ...prev, smtpPassword: e.target.value }))}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 h-full px-3"
                    onClick={() => togglePasswordVisibility('smtpPassword')}
                  >
                    {showPasswords.smtpPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={formData.smtpSecure}
                  onCheckedChange={(checked) => setFormData(prev => ({ ...prev, smtpSecure: checked }))}
                />
                <Label>Usar SSL/TLS</Label>
              </div>
            </TabsContent>

            <TabsContent value="office365" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Tenant ID</Label>
                  <Input
                    placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                    value={formData.office365TenantId || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, office365TenantId: e.target.value }))}
                  />
                  <p className="text-xs text-muted-foreground">ID do locatário do Azure AD</p>
                </div>
                <div className="space-y-2">
                  <Label>Client ID (Application ID)</Label>
                  <Input
                    placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                    value={formData.office365ClientId || ''}
                    onChange={(e) => setFormData(prev => ({ ...prev, office365ClientId: e.target.value }))}
                  />
                  <p className="text-xs text-muted-foreground">ID do aplicativo registrado no Azure</p>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Client Secret</Label>
                <div className="relative">
                  <Input
                    type={showPasswords.office365 ? "text" : "password"}
                    placeholder={emailSettings?.office365ClientSecretCipher ? "••••••••" : "Secret do aplicativo"}
                    value={passwords.office365ClientSecret}
                    onChange={(e) => setPasswords(prev => ({ ...prev, office365ClientSecret: e.target.value }))}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 h-full px-3"
                    onClick={() => togglePasswordVisibility('office365')}
                  >
                    {showPasswords.office365 ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">Secret do aplicativo (gerado no Azure Portal)</p>
              </div>
            </TabsContent>

            <TabsContent value="sendgrid" className="space-y-4">
              <div className="space-y-2">
                <Label>API Key</Label>
                <div className="relative">
                  <Input
                    type={showPasswords.sendgrid ? "text" : "password"}
                    placeholder={emailSettings?.apiKeyCipher ? "••••••••" : "SG.xxxxx..."}
                    value={passwords.apiKey}
                    onChange={(e) => setPasswords(prev => ({ ...prev, apiKey: e.target.value }))}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 h-full px-3"
                    onClick={() => togglePasswordVisibility('sendgrid')}
                  >
                    {showPasswords.sendgrid ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">Chave API do SendGrid</p>
              </div>
            </TabsContent>

            <TabsContent value="azure" className="space-y-4">
              <div className="space-y-2">
                <Label>Connection String</Label>
                <div className="relative">
                  <Input
                    type={showPasswords.azure ? "text" : "password"}
                    placeholder={emailSettings?.apiKeyCipher ? "••••••••" : "endpoint=https://..."}
                    value={passwords.apiKey}
                    onChange={(e) => setPasswords(prev => ({ ...prev, apiKey: e.target.value }))}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 h-full px-3"
                    onClick={() => togglePasswordVisibility('azure')}
                  >
                    {showPasswords.azure ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">Connection string do Azure Communication Services</p>
              </div>
            </TabsContent>
          </Tabs>

          <div className="border-t mt-6 pt-6">
            <h4 className="font-medium mb-4">Configurações Gerais</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Email Remetente</Label>
                <Input
                  type="email"
                  placeholder="noreply@suaempresa.com"
                  value={formData.fromEmail || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, fromEmail: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Nome do Remetente</Label>
                <Input
                  placeholder="VagasPro"
                  value={formData.fromName || ''}
                  onChange={(e) => setFormData(prev => ({ ...prev, fromName: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-2 mt-4">
              <Label>Email de Resposta (Reply-To)</Label>
              <Input
                type="email"
                placeholder="contato@suaempresa.com"
                value={formData.replyTo || ''}
                onChange={(e) => setFormData(prev => ({ ...prev, replyTo: e.target.value }))}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={() => testConnectionMutation.mutate()}
            disabled={testConnectionMutation.isPending || !emailSettings?.id}
          >
            {testConnectionMutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Zap className="h-4 w-4 mr-2" />
            )}
            Testar Conexão
          </Button>

          <Dialog open={testEmailDialogOpen} onOpenChange={setTestEmailDialogOpen}>
            <DialogTrigger asChild>
              <Button
                variant="outline"
                disabled={!emailSettings?.id || emailSettings?.lastTestStatus !== 'success'}
              >
                <Mail className="h-4 w-4 mr-2" />
                Enviar Email de Teste
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Enviar Email de Teste</DialogTitle>
                <DialogDescription>
                  Escolha o tipo de email e informe o destinatário
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 pt-4">
                <div className="space-y-3">
                  <Label>Tipo de Email</Label>
                  <div className="grid grid-cols-2 gap-3">
                    <div
                      className={`cursor-pointer rounded-lg border-2 p-3 transition-all ${
                        testEmailType === 'simple'
                          ? 'border-primary bg-primary/5'
                          : 'border-muted hover:border-muted-foreground/50'
                      }`}
                      onClick={() => setTestEmailType('simple')}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <Mail className="h-4 w-4 text-primary" />
                        <span className="font-medium text-sm">Simples</span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Email básico de verificação
                      </p>
                    </div>
                    <div
                      className={`cursor-pointer rounded-lg border-2 p-3 transition-all ${
                        testEmailType === 'approval'
                          ? 'border-primary bg-primary/5'
                          : 'border-muted hover:border-muted-foreground/50'
                      }`}
                      onClick={() => setTestEmailType('approval')}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <Check className="h-4 w-4 text-amber-500" />
                        <span className="font-medium text-sm">Aprovação</span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Simula email de aprovação de vaga
                      </p>
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Email Destinatário</Label>
                  <Input
                    type="email"
                    placeholder="seu-email@exemplo.com"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setTestEmailDialogOpen(false)}>
                    Cancelar
                  </Button>
                  <Button
                    onClick={() => sendTestMutation.mutate({ email: testEmail, testType: testEmailType })}
                    disabled={sendTestMutation.isPending || !testEmail}
                  >
                    {sendTestMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4 mr-2" />
                    )}
                    Enviar
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <Button onClick={handleSave} disabled={saveMutation.isPending || !selectedOrgId}>
          {saveMutation.isPending ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Save className="h-4 w-4 mr-2" />
          )}
          Salvar Configurações
          {selectedOrgId && (
            <span className="ml-2 text-xs opacity-75">— {(organizations || []).find(o => o.id === selectedOrgId)?.name}</span>
          )}
        </Button>
      </div>

      {emailSettings?.lastTestError && (
        <Card className="mt-6 border-destructive">
          <CardContent className="pt-6">
            <div className="flex items-start gap-3">
              <X className="h-5 w-5 text-destructive mt-0.5" />
              <div>
                <h4 className="font-medium text-destructive">Último Erro</h4>
                <p className="text-sm text-muted-foreground mt-1">{emailSettings.lastTestError}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
