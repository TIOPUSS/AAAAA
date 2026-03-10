import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import type { Client } from "@shared/schema";
import TopBar from "@/components/TopBar";
import ClientModal from "@/components/ClientModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Building2, Phone, Mail, Pencil, Trash2, CheckCircle, Users, Search, Download, Filter, TrendingUp, Star, ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function Clients() {
  const [showClientModal, setShowClientModal] = useState(false);
  const [editingClientId, setEditingClientId] = useState<string | undefined>();
  const [deletingClientId, setDeletingClientId] = useState<string | undefined>();
  const [viewingEmployeesClientId, setViewingEmployeesClientId] = useState<string | undefined>();
  const [search, setSearch] = useState("");
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [employeeStatusFilter, setEmployeeStatusFilter] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const { toast } = useToast();

  const { data: clients, isLoading } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const { data: viewingClientEmployees = [] } = useQuery<any[]>({
    queryKey: ["/api/clients", viewingEmployeesClientId, "employees"],
    enabled: !!viewingEmployeesClientId,
  });

  const { data: costCenters = [] } = useQuery<any[]>({
    queryKey: ["/api/cost-centers"],
    enabled: !!viewingEmployeesClientId,
  });

  const deleteClientMutation = useMutation({
    mutationFn: async (clientId: string) => {
      await apiRequest("DELETE", `/api/clients/${clientId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients"] });
      toast({
        title: "Sucesso",
        description: "Cliente excluído com sucesso!",
      });
      setDeletingClientId(undefined);
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Erro ao excluir cliente.",
        variant: "destructive",
      });
    },
  });

  const handleEditClient = (clientId: string) => {
    setEditingClientId(clientId);
    setShowClientModal(true);
  };

  const handleCloseModal = () => {
    setShowClientModal(false);
    setEditingClientId(undefined);
  };

  const handleDeleteClient = (clientId: string) => {
    deleteClientMutation.mutate(clientId);
  };

  const filteredClients = clients?.filter((client) =>
    client.name.toLowerCase().includes(search.toLowerCase()) ||
    client.contactPerson?.toLowerCase().includes(search.toLowerCase())
  ) || [];

  const totalPages = Math.ceil(filteredClients.length / itemsPerPage);
  const paginatedClients = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredClients.slice(start, start + itemsPerPage);
  }, [filteredClients, currentPage, itemsPerPage]);

  const handleExportCSV = () => {
    if (!filteredClients || filteredClients.length === 0) {
      toast({
        title: "Nenhum dado para exportar",
        description: "Não há clientes para exportar.",
        variant: "destructive",
      });
      return;
    }

    const headers = ["Nome", "Contato", "Telefone", "Email", "Cidade", "Estado", "Status"];
    const rows = filteredClients.map((client: any) => [
      client.name || "",
      client.contactPerson || "",
      client.phone || "",
      client.email || "",
      client.city || "",
      client.state || "",
      client.isActive ? "Ativo" : "Inativo",
    ]);

    const csvContent = [headers, ...rows]
      .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(";"))
      .join("\n");

    const blob = new Blob(["\ufeff" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const now = new Date();
    const timestamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}_${String(now.getHours()).padStart(2, "0")}-${String(now.getMinutes()).padStart(2, "0")}-${String(now.getSeconds()).padStart(2, "0")}`;
    link.download = `clientes_${timestamp}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    toast({
      title: "Exportação concluída",
      description: `${filteredClients.length} cliente(s) exportado(s) com sucesso.`,
    });
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      ativo: { label: "Ativo", variant: "default" as const },
      desligado: { label: "Desligado", variant: "destructive" as const },
      ferias: { label: "Férias", variant: "secondary" as const },
      afastamento: { label: "Afastamento", variant: "outline" as const },
    };
    const config = statusConfig[status as keyof typeof statusConfig];
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  const viewingClient = clients?.find(c => c.id === viewingEmployeesClientId);

  const filteredEmployees = viewingClientEmployees.filter((employee) => {
    const costCenter = costCenters.find((cc: any) => cc.id === employee.costCenterId);
    const isLocalizaCostCenter = costCenter?.name?.toLowerCase().includes('localiza');
    
    if (!isLocalizaCostCenter) return false;
    
    if (employeeStatusFilter !== "all" && employee.status !== employeeStatusFilter) {
      return false;
    }
    
    if (!employeeSearch) return true;
    
    const searchLower = employeeSearch.toLowerCase();
    const nameMatch = employee.name?.toLowerCase().includes(searchLower);
    const positionMatch = employee.position?.toLowerCase().includes(searchLower);
    const costCenterMatch = costCenter?.name?.toLowerCase().includes(searchLower);
    
    const statusConfig = {
      ativo: "ativo",
      desligado: "desligado",
      ferias: "férias",
      afastamento: "afastamento",
    };
    const statusLabel = statusConfig[employee.status as keyof typeof statusConfig] || employee.status;
    const statusMatch = statusLabel.toLowerCase().includes(searchLower);
    
    return nameMatch || positionMatch || costCenterMatch || statusMatch;
  });

  const totalClients = clients?.length || 0;
  const newClientsThisMonth = useMemo(() => {
    if (!clients || !Array.isArray(clients)) return 0;
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    return clients.filter((client: any) => {
      if (!client.createdAt) return false;
      const createdDate = new Date(client.createdAt);
      return createdDate >= thirtyDaysAgo;
    }).length;
  }, [clients]);

  return (
    <>
      <TopBar
        title="Clientes"
        showCreateButton
        onCreateClick={() => setShowClientModal(true)}
        createButtonText="Cadastrar Cliente"
      />

      <div className="space-y-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl border-l-4 border-l-indigo-500 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 flex justify-between items-start cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Total de Clientes</p>
              <h2 className="text-3xl font-bold text-slate-800 dark:text-white">
                {isLoading ? <Skeleton className="h-9 w-16" /> : totalClients}
              </h2>
              <div className="mt-2 flex items-center text-xs font-medium text-emerald-600 dark:text-emerald-400">
                <TrendingUp className="h-4 w-4 mr-1" />
                +4% este mês
              </div>
            </div>
            <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/30 rounded-xl flex items-center justify-center">
              <Users className="h-5 w-5 text-indigo-600" />
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl border-l-4 border-l-purple-500 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 flex justify-between items-start cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Novos Clientes (30D)</p>
              <h2 className="text-3xl font-bold text-slate-800 dark:text-white">
                {isLoading ? <Skeleton className="h-9 w-16" /> : newClientsThisMonth}
              </h2>
              <div className="mt-2 flex items-center text-xs font-medium text-purple-600 dark:text-purple-400">
                <Star className="h-4 w-4 mr-1" />
                Crescimento estável
              </div>
            </div>
            <div className="w-12 h-12 bg-purple-50 dark:bg-purple-900/30 rounded-xl flex items-center justify-center">
              <TrendingUp className="h-5 w-5 text-purple-600" />
            </div>
          </div>
        </div>

        {/* Table Card */}
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700 overflow-hidden">
          {/* Search and Actions */}
          <div className="p-6 border-b border-slate-50 dark:border-slate-700 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="relative w-full md:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
              <Input
                placeholder="Buscar clientes..."
                className="pl-10 bg-slate-50 dark:bg-slate-900/50 border-slate-100 dark:border-slate-600"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
                data-testid="input-search-clients"
              />
            </div>
            <div className="flex items-center gap-3">
              <Button 
                variant="outline" 
                size="sm" 
                className="text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-600"
                onClick={handleExportCSV}
              >
                <Download className="h-4 w-4 mr-2" />
                Exportar
              </Button>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="p-6 space-y-4">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : paginatedClients.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/50 dark:bg-slate-900/30 hover:bg-slate-50/50">
                    <TableHead className="text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-wider uppercase">Cliente</TableHead>
                    <TableHead className="text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-wider uppercase">Vagas</TableHead>
                    <TableHead className="text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-wider uppercase">Contato</TableHead>
                    <TableHead className="text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-wider uppercase">Telefone</TableHead>
                    <TableHead className="text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-wider uppercase">Email</TableHead>
                    <TableHead className="text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-wider uppercase text-center">Contrato</TableHead>
                    <TableHead className="text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-wider uppercase text-center">Max. Vagas</TableHead>
                    <TableHead className="text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-wider uppercase">Localização</TableHead>
                    <TableHead className="text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-wider uppercase text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-50 dark:divide-slate-700">
                  {paginatedClients.map((client) => (
                    <TableRow 
                      key={client.id} 
                      className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors border-0"
                      data-testid={`row-client-${client.id}`}
                    >
                      <TableCell className="py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-blue-50 dark:bg-blue-900/40 rounded flex items-center justify-center flex-shrink-0">
                            <Users className="h-4 w-4 text-blue-500" />
                          </div>
                          <span className="text-sm font-bold text-slate-700 dark:text-slate-200" data-testid={`text-client-name-${client.id}`}>
                            {client.name}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="py-4">
                        <span className="text-sm text-slate-500 dark:text-slate-400">
                          {(client as any).jobsCount || 0}
                        </span>
                      </TableCell>
                      <TableCell className="py-4">
                        <span className="text-sm text-slate-500 dark:text-slate-400">
                          {client.contactPerson || "-"}
                        </span>
                      </TableCell>
                      <TableCell className="py-4">
                        <span className="text-sm text-slate-500 dark:text-slate-400">
                          {client.phone || "-"}
                        </span>
                      </TableCell>
                      <TableCell className="py-4">
                        <span className="text-sm text-slate-500 dark:text-slate-400">
                          {client.email || "-"}
                        </span>
                      </TableCell>
                      <TableCell className="py-4 text-center">
                        {client.contractFileName ? (
                          <span className="text-xs text-green-600 dark:text-green-500 font-medium">Sim</span>
                        ) : (
                          <span className="text-xs text-slate-400 italic">Não</span>
                        )}
                      </TableCell>
                      <TableCell className="py-4 text-center">
                        <span className="text-sm text-slate-500 dark:text-slate-400">
                          {client.maxJobs || "-"}
                        </span>
                      </TableCell>
                      <TableCell className="py-4">
                        <span className="text-sm text-slate-500 dark:text-slate-400">
                          {client.city && client.state ? `${client.city}, ${client.state}` : client.city || client.state || "-"}
                        </span>
                      </TableCell>
                      <TableCell className="py-4 text-right">
                        <div className="flex items-center justify-end gap-3">
                          <button
                            onClick={() => setViewingEmployeesClientId(client.id)}
                            className="text-blue-500 hover:text-blue-600 transition-colors"
                            data-testid={`button-view-employees-${client.id}`}
                            title="Ver funcionários"
                          >
                            <Users className="h-[18px] w-[18px]" />
                          </button>
                          <button
                            onClick={() => handleEditClient(client.id)}
                            className="text-indigo-500 hover:text-indigo-600 transition-colors"
                            data-testid={`button-edit-client-${client.id}`}
                          >
                            <Pencil className="h-[18px] w-[18px]" />
                          </button>
                          <button
                            onClick={() => setDeletingClientId(client.id)}
                            className="text-rose-500 hover:text-rose-600 transition-colors"
                            data-testid={`button-delete-client-${client.id}`}
                          >
                            <Trash2 className="h-[18px] w-[18px]" />
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-12">
                <Building2 className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-xl font-semibold mb-2">Nenhum cliente encontrado</h3>
                <p className="text-muted-foreground mb-4">
                  {search ? "Tente ajustar sua busca" : "Comece cadastrando seu primeiro cliente"}
                </p>
                {!search && (
                  <Button onClick={() => setShowClientModal(true)} data-testid="button-create-first-client">
                    Cadastrar Cliente
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Pagination */}
          {filteredClients.length > 0 && (
            <div className="p-6 border-t border-slate-50 dark:border-slate-700 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <span className="text-xs text-slate-400 dark:text-slate-500">
                Mostrando {((currentPage - 1) * itemsPerPage) + 1} a {Math.min(currentPage * itemsPerPage, filteredClients.length)} de {filteredClients.length} resultados
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Anterior
                </button>
                {Array.from({ length: Math.min(totalPages, 5) }).map((_, i) => {
                  let pageNum = i + 1;
                  if (totalPages > 5) {
                    if (currentPage > 3) {
                      pageNum = currentPage - 2 + i;
                    }
                    if (currentPage > totalPages - 2) {
                      pageNum = totalPages - 4 + i;
                    }
                  }
                  if (pageNum > totalPages) return null;
                  return (
                    <button
                      key={pageNum}
                      onClick={() => setCurrentPage(pageNum)}
                      className={`w-8 h-8 flex items-center justify-center text-xs font-medium rounded transition-colors ${
                        currentPage === pageNum
                          ? "bg-indigo-600 text-white"
                          : "text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700"
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
                <button
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Próximo
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Client Modal */}
      {showClientModal && (
        <ClientModal
          clientId={editingClientId}
          onClose={handleCloseModal}
        />
      )}

      {/* Employees List Dialog */}
      <Dialog open={!!viewingEmployeesClientId} onOpenChange={() => {
        setViewingEmployeesClientId(undefined);
        setEmployeeSearch("");
        setEmployeeStatusFilter("all");
      }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle data-testid="title-employees-modal">
              Funcionários - {viewingClient?.name}
            </DialogTitle>
            <DialogDescription>
              Lista de funcionários cadastrados para este cliente
            </DialogDescription>
          </DialogHeader>

          <div className="flex gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nome, cargo ou centro de custo..."
                value={employeeSearch}
                onChange={(e) => setEmployeeSearch(e.target.value)}
                className="pl-9"
                data-testid="input-employee-search"
              />
            </div>
            <div className="w-48">
              <Select value={employeeStatusFilter} onValueChange={setEmployeeStatusFilter}>
                <SelectTrigger data-testid="select-employee-status-filter">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Filtrar por status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os status</SelectItem>
                  <SelectItem value="ativo">Ativo</SelectItem>
                  <SelectItem value="desligado">Desligado</SelectItem>
                  <SelectItem value="ferias">Férias</SelectItem>
                  <SelectItem value="afastamento">Afastamento</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {filteredEmployees.length > 0 ? (
            <div className="border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Cargo</TableHead>
                    <TableHead>Centro de Custo</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredEmployees.map((employee) => (
                    <TableRow key={employee.id} data-testid={`row-employee-${employee.id}`}>
                      <TableCell className="font-medium">{employee.name}</TableCell>
                      <TableCell>{employee.position || "-"}</TableCell>
                      <TableCell>
                        {(() => {
                          const costCenter = costCenters.find((cc: any) => cc.id === employee.costCenterId);
                          return costCenter ? costCenter.name : "-";
                        })()}
                      </TableCell>
                      <TableCell className="text-center">
                        {getStatusBadge(employee.status)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : viewingClientEmployees.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground bg-muted/30 rounded-lg border border-dashed">
              <Users className="h-16 w-16 mx-auto mb-4 opacity-50" />
              <p className="text-lg font-medium mb-2">Nenhum funcionário cadastrado</p>
              <p className="text-sm">
                Este cliente ainda não possui funcionários cadastrados
              </p>
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground bg-muted/30 rounded-lg border border-dashed">
              <Search className="h-16 w-16 mx-auto mb-4 opacity-50" />
              <p className="text-lg font-medium mb-2">Nenhum resultado encontrado</p>
              <p className="text-sm">
                Tente ajustar os termos de busca
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deletingClientId} onOpenChange={() => setDeletingClientId(undefined)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar exclusão</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir este cliente? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingClientId && handleDeleteClient(deletingClientId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
