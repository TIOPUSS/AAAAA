import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { CompaniesListResponse } from "@shared/schema";
import TopBar from "@/components/TopBar";
import CompanyModal from "@/components/CompanyModal";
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
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Building2, Pencil, Trash2, RefreshCw, Loader2, Search, Download, TrendingUp, Rocket, ChevronLeft, ChevronRight } from "lucide-react";

export default function Companies() {
  const [showCompanyModal, setShowCompanyModal] = useState(false);
  const [editingCompanyId, setEditingCompanyId] = useState<string | undefined>();
  const [deletingCompanyId, setDeletingCompanyId] = useState<string | undefined>();
  const [search, setSearch] = useState("");
  const [isSyncingCompanies, setIsSyncingCompanies] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: companies, isLoading } = useQuery<CompaniesListResponse>({
    queryKey: ["/api/companies"],
  });

  const { data: seniorSettings } = useQuery({
    queryKey: ["/api/senior-integration/settings"],
  });

  const deleteCompanyMutation = useMutation({
    mutationFn: async (companyId: string) => {
      await apiRequest("DELETE", `/api/companies/${companyId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
      toast({
        title: "Sucesso",
        description: "Empresa excluída com sucesso!",
      });
      setDeletingCompanyId(undefined);
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Erro ao excluir empresa. Verifique se não há vagas vinculadas.",
        variant: "destructive",
      });
    },
  });

  const handleEditCompany = (companyId: string) => {
    setEditingCompanyId(companyId);
    setShowCompanyModal(true);
  };

  const handleCloseModal = () => {
    setShowCompanyModal(false);
    setEditingCompanyId(undefined);
  };

  const handleDeleteCompany = (companyId: string) => {
    deleteCompanyMutation.mutate(companyId);
  };

  const handleExportCSV = () => {
    if (!filteredCompanies || filteredCompanies.length === 0) {
      toast({
        title: "Nenhum dado para exportar",
        description: "Não há empresas para exportar.",
        variant: "destructive",
      });
      return;
    }

    const headers = ["Nome", "CNPJ", "Contato", "Telefone", "Email", "Website", "Tipo de Indústria"];
    const rows = filteredCompanies.map((company: any) => [
      company.name || "",
      company.cnpj || "",
      company.contactPerson || "",
      company.phone || "",
      company.email || "",
      company.website || "",
      company.industryType || "",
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
    link.download = `empresas_${timestamp}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    toast({
      title: "Exportação concluída",
      description: `${filteredCompanies.length} empresa(s) exportada(s) com sucesso.`,
    });
  };

  const handleSyncCompaniesFromSenior = async () => {
    setIsSyncingCompanies(true);
    try {
      const response = await fetch("/api/senior-integration/import-companies", {
        method: "POST",
        credentials: "include",
      });

      const result = await response.json();

      if (result.success) {
        toast({
          title: "Sincronização de empresas concluída!",
          description: `${result.imported} empresa(s) importada(s), ${result.skipped} já existente(s)`,
        });
        queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
      } else {
        toast({
          title: "Falha na sincronização",
          description: result.error || result.message || "Não foi possível sincronizar empresas",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Erro",
        description: "Erro ao sincronizar empresas da Senior",
        variant: "destructive",
      });
    } finally {
      setIsSyncingCompanies(false);
    }
  };

  const filteredCompanies = companies?.filter((company) =>
    company.name.toLowerCase().includes(search.toLowerCase())
  ) || [];

  const totalPages = Math.ceil(filteredCompanies.length / itemsPerPage);
  const paginatedCompanies = filteredCompanies.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const newCompaniesCount = companies?.filter(c => c.createdAt && new Date(c.createdAt) >= thirtyDaysAgo).length || 0;

  return (
    <>
      <TopBar
        title="Empresas"
        showCreateButton
        onCreateClick={() => setShowCompanyModal(true)}
        createButtonText="Cadastrar Empresa"
      />

      <div className="space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Total de Empresas */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl border-l-4 border-l-indigo-500 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 flex items-start justify-between cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Total de Empresas</p>
              <h3 className="text-3xl font-bold text-slate-900 dark:text-white">
                {isLoading ? <Skeleton className="h-9 w-16" /> : companies?.length || 0}
              </h3>
              <div className="mt-2 flex items-center text-xs font-medium text-emerald-600 dark:text-emerald-400">
                <TrendingUp className="h-4 w-4 mr-1" />
                <span>+4% este mês</span>
              </div>
            </div>
            <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/30 rounded-xl flex items-center justify-center">
              <Building2 className="h-5 w-5 text-indigo-600" />
            </div>
          </div>

          {/* Novas Empresas (30d) */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl border-l-4 border-l-purple-500 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 flex items-start justify-between cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Novas Empresas (30D)</p>
              <h3 className="text-3xl font-bold text-slate-900 dark:text-white">
                {isLoading ? <Skeleton className="h-9 w-12" /> : newCompaniesCount}
              </h3>
              <div className="mt-2 flex items-center text-xs font-medium text-purple-600 dark:text-purple-400">
                <Rocket className="h-4 w-4 mr-1" />
                <span>Crescimento estável</span>
              </div>
            </div>
            <div className="w-12 h-12 bg-purple-50 dark:bg-purple-900/30 rounded-xl flex items-center justify-center">
              <Rocket className="h-5 w-5 text-purple-600" />
            </div>
          </div>
        </div>

        {/* Table Card */}
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700 shadow-xl overflow-hidden">
          {/* Search and Actions Bar */}
          <div className="p-6 border-b border-slate-100 dark:border-slate-700 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="relative max-w-md w-full">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-slate-400" />
              <Input
                placeholder="Buscar empresas..."
                className="pl-10 bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
                data-testid="input-search-companies"
              />
            </div>
            <div className="flex items-center gap-2">
              {(seniorSettings as any)?.isActive && (
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={handleSyncCompaniesFromSenior}
                  disabled={isSyncingCompanies}
                  className="border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  data-testid="button-sync-companies-from-senior"
                >
                  {isSyncingCompanies ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Sincronizando...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Importar da Senior
                    </>
                  )}
                </Button>
              )}
              <Button 
                variant="outline" 
                size="sm" 
                onClick={handleExportCSV}
                className="border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="h-4 w-4 mr-2" />
                Exportar
              </Button>
            </div>
          </div>

          {/* Table */}
          {isLoading ? (
            <div className="p-6 space-y-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : paginatedCompanies.length > 0 ? (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50/50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-700">
                      <TableHead className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Empresa</TableHead>
                      <TableHead className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Descrição</TableHead>
                      <TableHead className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Data de Cadastro</TableHead>
                      <TableHead className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="divide-y divide-slate-100 dark:divide-slate-700">
                    {paginatedCompanies.map((company: any) => (
                      <TableRow 
                        key={company.id} 
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                        data-testid={`row-company-${company.id}`}
                      >
                        <TableCell className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <div className="w-10 h-10 flex-shrink-0 bg-blue-100 dark:bg-blue-900/40 text-blue-600 rounded-full flex items-center justify-center mr-3 border border-blue-200 dark:border-blue-800">
                              <Building2 className="h-5 w-5" />
                            </div>
                            <div className="font-bold text-slate-900 dark:text-white" data-testid={`text-company-name-${company.id}`}>
                              {company.name}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="px-6 py-4 text-sm text-slate-500 dark:text-slate-400">
                          {company.description || <span className="italic">Sem descrição</span>}
                        </TableCell>
                        <TableCell className="px-6 py-4 text-sm text-slate-500 dark:text-slate-400 font-medium">
                          {new Date(company.createdAt).toLocaleDateString("pt-BR")}
                        </TableCell>
                        <TableCell className="px-6 py-4 whitespace-nowrap text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleEditCompany(company.id)}
                              className="p-2 text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-full transition-colors"
                              title="Editar"
                              data-testid={`button-edit-company-${company.id}`}
                            >
                              <Pencil className="h-5 w-5" />
                            </button>
                            <button
                              onClick={() => setDeletingCompanyId(company.id)}
                              className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/30 rounded-full transition-colors"
                              title="Excluir"
                              data-testid={`button-delete-company-${company.id}`}
                            >
                              <Trash2 className="h-5 w-5" />
                            </button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between">
                <p className="text-sm text-slate-500">
                  Mostrando {((currentPage - 1) * itemsPerPage) + 1} a {Math.min(currentPage * itemsPerPage, filteredCompanies.length)} de {filteredCompanies.length} resultados
                </p>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="border-slate-200 dark:border-slate-700"
                  >
                    <ChevronLeft className="h-4 w-4 mr-1" />
                    Anterior
                  </Button>
                  {Array.from({ length: Math.min(3, totalPages) }, (_, i) => {
                    let pageNum;
                    if (totalPages <= 3) {
                      pageNum = i + 1;
                    } else if (currentPage <= 2) {
                      pageNum = i + 1;
                    } else if (currentPage >= totalPages - 1) {
                      pageNum = totalPages - 2 + i;
                    } else {
                      pageNum = currentPage - 1 + i;
                    }
                    return (
                      <Button
                        key={pageNum}
                        variant={currentPage === pageNum ? "default" : "outline"}
                        size="sm"
                        onClick={() => setCurrentPage(pageNum)}
                        className={currentPage === pageNum 
                          ? "bg-primary text-white" 
                          : "border-slate-200 dark:border-slate-700"
                        }
                      >
                        {pageNum}
                      </Button>
                    );
                  })}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="border-slate-200 dark:border-slate-700"
                  >
                    Próximo
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <div className="text-center py-12">
              <Building2 className="h-16 w-16 mx-auto text-slate-300 dark:text-slate-600 mb-4" />
              <p className="text-lg font-medium text-slate-900 dark:text-white mb-2">
                {search ? "Nenhuma empresa encontrada" : "Nenhuma empresa cadastrada"}
              </p>
              <p className="text-sm text-slate-500 mb-4">
                {search
                  ? "Tente ajustar sua busca"
                  : "Comece cadastrando a primeira empresa"}
              </p>
              {!search && (
                <Button onClick={() => setShowCompanyModal(true)} className="bg-teal-500 hover:bg-teal-600">
                  Cadastrar Primeira Empresa
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Company Modal */}
      <CompanyModal
        isOpen={showCompanyModal}
        onClose={handleCloseModal}
        companyId={editingCompanyId}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deletingCompanyId} onOpenChange={() => setDeletingCompanyId(undefined)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar Exclusão</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir esta empresa? Esta ação não pode ser desfeita.
              Certifique-se de que não há vagas vinculadas a esta empresa.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingCompanyId && handleDeleteCompany(deletingCompanyId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir Empresa
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
