import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Plus, Copy, Trash2, Ban, CheckCircle2, AlertCircle, Eye, EyeOff } from "lucide-react";
import { format } from "date-fns";

interface ApiKey {
  id: string;
  name: string;
  key?: string;
  isActive: boolean;
  createdAt: Date;
  expiresAt?: Date;
  lastUsedAt?: Date;
}

export default function ApiKeysPage() {
  const { toast } = useToast();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newKeyName, setNewKeyName] = useState("");
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(true); // Controla se mostra ou oculta a chave

  const { data: apiKeys = [], isLoading } = useQuery<ApiKey[]>({
    queryKey: ["/api/api-keys"],
  });

  const createKeyMutation = useMutation({
    mutationFn: async (name: string) => {
      const response = await apiRequest("POST", "/api/api-keys", { name });
      const data = await response.json();
      return data as { key: string };
    },
    onSuccess: (data: { key: string }) => {
      console.log("API Key created successfully:", data);
      queryClient.invalidateQueries({ queryKey: ["/api/api-keys"] });
      // IMPORTANTE: Setar a chave ANTES de limpar o nome
      setCreatedKey(data.key);
      setNewKeyName("");
      // NÃO fechar o modal - ele deve ficar aberto mostrando a chave
      toast({
        title: "API Key criada com sucesso!",
        description: "COPIE A CHAVE AGORA! Ela não será exibida novamente.",
        duration: 10000,
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Falha ao criar API Key",
        variant: "destructive",
      });
    },
  });

  const revokeKeyMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("PATCH", `/api/api-keys/${id}/revoke`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/api-keys"] });
      toast({
        title: "API Key revogada",
        description: "A chave foi desativada com sucesso",
      });
    },
  });

  const deleteKeyMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/api-keys/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/api-keys"] });
      toast({
        title: "API Key deletada",
        description: "A chave foi removida permanentemente",
      });
    },
  });

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copiado!",
      description: "API Key copiada para a área de transferência",
    });
  };

  const handleCreateKey = () => {
    if (!newKeyName.trim()) {
      toast({
        title: "Nome obrigatório",
        description: "Digite um nome para a API Key",
        variant: "destructive",
      });
      return;
    }
    createKeyMutation.mutate(newKeyName);
  };

  const closeCreateModal = () => {
    setIsCreateModalOpen(false);
    setCreatedKey(null);
    setNewKeyName("");
    setShowKey(true); // Reset para mostrar na próxima vez
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">API Keys</h1>
          <p className="text-muted-foreground mt-1">
            Gerencie as chaves de acesso para integração com sistemas externos
          </p>
        </div>
        <Button onClick={() => setIsCreateModalOpen(true)} data-testid="button-create-api-key">
          <Plus className="w-4 h-4 mr-2" />
          Nova API Key
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Chaves de API Ativas</CardTitle>
          <CardDescription>
            Use estas chaves para autenticar requisições aos endpoints públicos
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p>Carregando...</p>
          ) : apiKeys.length === 0 ? (
            <div className="text-center py-12">
              <AlertCircle className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">
                Nenhuma API Key criada ainda. Crie uma para começar a integrar com sistemas externos.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Último Uso</TableHead>
                  <TableHead>Expira Em</TableHead>
                  <TableHead>Criada Em</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {apiKeys.map((key) => (
                  <TableRow key={key.id} data-testid={`row-api-key-${key.id}`}>
                    <TableCell className="font-medium">{key.name}</TableCell>
                    <TableCell>
                      {key.isActive ? (
                        <Badge variant="default" className="gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          Ativa
                        </Badge>
                      ) : (
                        <Badge variant="destructive" className="gap-1">
                          <Ban className="w-3 h-3" />
                          Revogada
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {key.lastUsedAt 
                        ? format(new Date(key.lastUsedAt), "dd/MM/yyyy HH:mm")
                        : "Nunca usada"
                      }
                    </TableCell>
                    <TableCell>
                      {key.expiresAt 
                        ? format(new Date(key.expiresAt), "dd/MM/yyyy")
                        : "Sem expiração"
                      }
                    </TableCell>
                    <TableCell>
                      {format(new Date(key.createdAt), "dd/MM/yyyy HH:mm")}
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                      {key.isActive && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => revokeKeyMutation.mutate(key.id)}
                          data-testid={`button-revoke-${key.id}`}
                        >
                          <Ban className="w-4 h-4 mr-1" />
                          Revogar
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => {
                          if (confirm("Tem certeza que deseja deletar esta API Key permanentemente?")) {
                            deleteKeyMutation.mutate(key.id);
                          }
                        }}
                        data-testid={`button-delete-${key.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={isCreateModalOpen} onOpenChange={(open) => {
        // Só permitir fechar se NÃO tiver chave criada OU se estiver explicitamente fechando
        if (!open && !createdKey) {
          closeCreateModal();
        } else if (!open && createdKey) {
          // Usuário tentou fechar tendo chave - perguntar se tem certeza
          if (confirm("Você já copiou a chave? Ela não será exibida novamente!")) {
            closeCreateModal();
          }
        }
      }}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              {createdKey ? "API Key Criada com Sucesso!" : "Criar Nova API Key"}
            </DialogTitle>
            <DialogDescription>
              {createdKey 
                ? "Copie a chave abaixo. Ela não será exibida novamente!" 
                : "Escolha um nome descritivo para identificar onde esta key será usada."
              }
            </DialogDescription>
          </DialogHeader>

          {createdKey ? (
            <div className="space-y-4">
              <div className="bg-green-50 dark:bg-green-950 border-2 border-green-500 p-6 rounded-md">
                <Label className="text-lg font-bold mb-3 block text-green-900 dark:text-green-100">
                  ✅ Sua API Key (COPIE AGORA):
                </Label>
                <div className="flex gap-2">
                  <Input
                    value={showKey ? createdKey : "••••••••••••••••••••••••••••••••"}
                    readOnly
                    className="font-mono text-base font-bold bg-white dark:bg-gray-900 border-2 border-green-400"
                    data-testid="input-created-api-key"
                    onClick={(e) => e.currentTarget.select()}
                  />
                  <Button
                    size="icon"
                    onClick={() => setShowKey(!showKey)}
                    data-testid="button-toggle-visibility"
                    variant="outline"
                    className="border-green-400"
                  >
                    {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </Button>
                  <Button
                    size="icon"
                    onClick={() => copyToClipboard(createdKey)}
                    data-testid="button-copy-api-key"
                    className="bg-green-600 hover:bg-green-700"
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
              </div>
              <div className="bg-red-50 dark:bg-red-950 border-2 border-red-500 p-4 rounded-md">
                <p className="text-sm text-red-900 dark:text-red-100 flex items-start gap-2 font-bold">
                  <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
                  <span>
                    ⚠️ ATENÇÃO: Esta é a ÚNICA vez que você verá esta chave! 
                    Copie AGORA e guarde em local seguro. Se perdê-la, terá que criar uma nova.
                  </span>
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <Label htmlFor="key-name">Nome da API Key</Label>
                <Input
                  id="key-name"
                  placeholder="Ex: Sistema de Recrutamento IA"
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  data-testid="input-api-key-name"
                />
              </div>
            </div>
          )}

          <DialogFooter>
            {createdKey ? (
              <Button onClick={closeCreateModal} data-testid="button-close-modal">
                Fechar
              </Button>
            ) : (
              <>
                <Button variant="outline" onClick={closeCreateModal}>
                  Cancelar
                </Button>
                <Button 
                  onClick={handleCreateKey}
                  disabled={createKeyMutation.isPending}
                  data-testid="button-confirm-create"
                >
                  {createKeyMutation.isPending ? "Criando..." : "Criar API Key"}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
