import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import TopBar from "@/components/TopBar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Plus, User, Mail, Shield, Pencil, Trash2, UserCircle, Check, ChevronsUpDown, Search, Download, TrendingUp, Star, Users as UsersIcon } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { z } from "zod";

const roleLabels: Record<string, string> = {
  super_admin: "Super Administrador",
  admin: "Administrador",
  hr_manager: "Gerente RH",
  recruiter: "Recrutador",
  interviewer: "Entrevistador",
  viewer: "Visualizador",
  approver: "Aprovador",
  manager: "Gestor",
  ti: "TI",
  departamento_pessoal: "Departamento Pessoal",
  requester: "Solicitante"
};

const roleColors: Record<string, string> = {
  super_admin: "bg-yellow-100 text-yellow-800",
  admin: "bg-red-100 text-red-800",
  hr_manager: "bg-blue-100 text-blue-800",
  recruiter: "bg-green-100 text-green-800",
  interviewer: "bg-cyan-100 text-cyan-800",
  viewer: "bg-gray-100 text-gray-800",
  approver: "bg-indigo-100 text-indigo-800",
  manager: "bg-orange-100 text-orange-800",
  ti: "bg-purple-100 text-purple-800",
  departamento_pessoal: "bg-pink-100 text-pink-800",
  requester: "bg-teal-100 text-teal-800"
};

const userFormSchema = z.object({
  name: z.string().min(3, "Nome deve ter pelo menos 3 caracteres"),
  email: z.string().email("E-mail inválido"),
  password: z.string().min(6, "Senha deve ter pelo menos 6 caracteres"),
  role: z.string().min(1, "Selecione um tipo de permissão"),
  divisionIds: z.array(z.string()).optional()
});

type UserFormData = z.infer<typeof userFormSchema>;

export default function Users() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [deleteUserId, setDeleteUserId] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [divisionFilter, setDivisionFilter] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const { toast } = useToast();
  const { user: currentUser } = useAuth();
  
  const isSuperAdmin = currentUser?.role === 'super_admin';
  
  const availableRoles = useMemo(() => {
    if (isSuperAdmin) {
      return roleLabels;
    }
    const { super_admin, ...otherRoles } = roleLabels;
    return otherRoles;
  }, [isSuperAdmin]);

  const form = useForm<UserFormData>({
    resolver: zodResolver(userFormSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      role: "viewer",
      divisionIds: []
    }
  });

  // Fetch divisions
  const { data: divisions = [] } = useQuery<any[]>({
    queryKey: ["/api/divisions"],
  });

  const { data: users = [], isLoading } = useQuery({
    queryKey: ["/api/users"],
  });

  // Fetch custom roles
  const { data: customRoles = [] } = useQuery({
    queryKey: ["/api/custom-roles"],
  });

  // Helper function to get role label
  const getRoleLabel = (roleId: string, customRoleName?: string | null) => {
    if (roleId.startsWith('custom_')) {
      // Use customRoleName from API if available (more reliable)
      if (customRoleName) return customRoleName;
      // Fallback to looking up in customRoles
      const customRole = customRoles.find((r: any) => `custom_${r.id}` === roleId);
      return customRole?.name || roleId;
    }
    return roleLabels[roleId as keyof typeof roleLabels] || roleId;
  };

  // Helper function to get role color
  const getRoleColor = (roleId: string) => {
    if (roleId.startsWith('custom_')) {
      const customRole = customRoles.find((r: any) => `custom_${r.id}` === roleId);
      return customRole?.color ? `bg-${customRole.color}-100 text-${customRole.color}-800` : "bg-blue-100 text-blue-800";
    }
    return roleColors[roleId as keyof typeof roleColors] || "bg-gray-100 text-gray-800";
  };

  // Helper function to get user divisions names
  const getUserDivisionsNames = (divisionIds: string[] | undefined) => {
    if (!divisionIds || divisionIds.length === 0) return "-";
    return divisionIds
      .map((id: string) => divisions.find((d: any) => String(d.id) === String(id))?.name)
      .filter(Boolean)
      .join(", ") || "-";
  };

  const createUserMutation = useMutation({
    mutationFn: async (data: UserFormData) => {
      const response = await apiRequest("POST", "/api/users", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({
        title: "Sucesso",
        description: "Usuário criado com sucesso!",
      });
      setIsModalOpen(false);
      setEditingUser(null);
      form.reset();
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao criar usuário. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  const updateUserMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UserFormData }) => {
      const response = await apiRequest("PUT", `/api/users/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({
        title: "Sucesso",
        description: "Usuário atualizado com sucesso!",
      });
      setIsModalOpen(false);
      setEditingUser(null);
      form.reset();
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao atualizar usuário.",
        variant: "destructive",
      });
    },
  });

  const deleteUserMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/users/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({
        title: "Sucesso",
        description: "Usuário excluído com sucesso!",
      });
      setDeleteUserId(null);
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao excluir usuário.",
        variant: "destructive",
      });
    },
  });

  const handleEdit = (user: any) => {
    setEditingUser(user);
    form.reset({
      name: `${user.firstName || ''} ${user.lastName || ''}`.trim(),
      email: user.email,
      password: "",
      role: user.role,
      divisionIds: user.divisionIds || []
    });
    setIsModalOpen(true);
  };

  const handleDelete = (id: string) => {
    setDeleteUserId(id);
  };

  const confirmDelete = () => {
    if (deleteUserId) {
      deleteUserMutation.mutate(deleteUserId);
    }
  };

  const onSubmit = (data: UserFormData) => {
    if (editingUser) {
      updateUserMutation.mutate({ id: editingUser.id, data });
    } else {
      createUserMutation.mutate(data);
    }
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingUser(null);
    form.reset();
  };

  const filteredUsers = users.filter((user: any) => {
    if (roleFilter !== "all" && user.role !== roleFilter) return false;
    if (divisionFilter !== "all") {
      const userDivisions = user.divisionIds || [];
      if (!userDivisions.includes(divisionFilter)) return false;
    }
    if (searchTerm.trim()) {
      const fullName = `${user.firstName || ''} ${user.lastName || ''}`.toLowerCase();
      const email = (user.email || '').toLowerCase();
      const search = searchTerm.toLowerCase();
      if (!fullName.includes(search) && !email.includes(search)) return false;
    }
    return true;
  });

  const handleExportCSV = () => {
    if (!filteredUsers || filteredUsers.length === 0) {
      toast({
        title: "Nenhum dado para exportar",
        description: "Não há usuários para exportar.",
        variant: "destructive",
      });
      return;
    }

    const headers = ["Nome", "Email", "Divisões", "Tipo de Permissão", "Data de Cadastro"];
    const rows = filteredUsers.map((user: any) => [
      `${user.firstName || ''} ${user.lastName || ''}`.trim() || "",
      user.email || "",
      getUserDivisionsNames(user.divisionIds),
      getRoleLabel(user.role, user.customRoleName) || "",
      user.createdAt ? new Date(user.createdAt).toLocaleDateString("pt-BR") : "",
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
    link.download = `usuarios_${timestamp}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    toast({
      title: "Exportação concluída",
      description: `${filteredUsers.length} usuário(s) exportado(s) com sucesso.`,
    });
  };

  const totalUsers = (users as any[])?.length || 0;
  const newUsersThisMonth = useMemo(() => {
    if (!users || !Array.isArray(users)) return 0;
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    return users.filter((user: any) => {
      if (!user.createdAt) return false;
      const createdDate = new Date(user.createdAt);
      return createdDate >= thirtyDaysAgo;
    }).length;
  }, [users]);
  
  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage);
  const paginatedUsers = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredUsers.slice(start, start + itemsPerPage);
  }, [filteredUsers, currentPage, itemsPerPage]);

  return (
    <>
      <TopBar
        title="Usuários"
        showCreateButton
        onCreateClick={() => setIsModalOpen(true)}
        createButtonText="Cadastrar Usuário"
      />

      <div className="space-y-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl border-l-4 border-l-indigo-500 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 flex justify-between items-start cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Total de Usuários</p>
              <h2 className="text-3xl font-bold text-slate-800 dark:text-white">
                {isLoading ? <Skeleton className="h-9 w-16" /> : totalUsers}
              </h2>
              <div className="mt-2 flex items-center text-xs font-medium text-emerald-600 dark:text-emerald-400">
                <TrendingUp className="h-4 w-4 mr-1" />
                +4% este mês
              </div>
            </div>
            <div className="w-12 h-12 bg-indigo-50 dark:bg-indigo-900/30 rounded-xl flex items-center justify-center">
              <UsersIcon className="h-5 w-5 text-indigo-600" />
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 p-6 rounded-xl border-l-4 border-l-purple-500 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 flex justify-between items-start cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Novos Usuários (30D)</p>
              <h2 className="text-3xl font-bold text-slate-800 dark:text-white">
                {isLoading ? <Skeleton className="h-9 w-16" /> : newUsersThisMonth}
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
          {/* Search and Filters */}
          <div className="p-6 border-b border-slate-50 dark:border-slate-700 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="relative flex-1 min-w-[240px] max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
                <Input
                  placeholder="Buscar por nome ou email..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="pl-10 bg-slate-50 dark:bg-slate-900/50 border-slate-100 dark:border-slate-600"
                  data-testid="input-search"
                />
              </div>
              <Select value={roleFilter} onValueChange={(v) => { setRoleFilter(v); setCurrentPage(1); }}>
                <SelectTrigger className="w-[160px] bg-slate-50 dark:bg-slate-900/50 border-slate-100 dark:border-slate-600" data-testid="select-role-filter">
                  <SelectValue placeholder="Todos os tipos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os tipos</SelectItem>
                  {Object.entries(roleLabels).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                  {customRoles.map((customRole: any) => (
                    <SelectItem key={customRole.id} value={`custom_${customRole.id}`}>
                      {customRole.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={divisionFilter} onValueChange={(v) => { setDivisionFilter(v); setCurrentPage(1); }}>
                <SelectTrigger className="w-[180px] bg-slate-50 dark:bg-slate-900/50 border-slate-100 dark:border-slate-600" data-testid="select-division-filter">
                  <SelectValue placeholder="Todas as divisões" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as divisões</SelectItem>
                  {divisions.map((division: any) => (
                    <SelectItem key={division.id} value={String(division.id)}>
                      {division.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
            ) : (users as any[]).length === 0 ? (
              <div className="text-center py-12">
                <UserCircle className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                <p className="text-lg font-medium mb-2">Nenhum usuário cadastrado</p>
                <p className="text-sm text-muted-foreground mb-4">
                  Comece criando o primeiro usuário do sistema
                </p>
                <Button onClick={() => setIsModalOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Criar Primeiro Usuário
                </Button>
              </div>
            ) : paginatedUsers.length === 0 ? (
              <div className="text-center py-12">
                <UserCircle className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                <p className="text-lg font-medium mb-2">Nenhum usuário encontrado</p>
                <p className="text-sm text-muted-foreground">
                  Tente selecionar outro filtro
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/50 dark:bg-slate-900/30 hover:bg-slate-50/50">
                    <TableHead className="text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-wider uppercase">Usuário</TableHead>
                    <TableHead className="text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-wider uppercase">Email</TableHead>
                    <TableHead className="text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-wider uppercase">Divisões</TableHead>
                    <TableHead className="text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-wider uppercase">Tipo de Permissão</TableHead>
                    <TableHead className="text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-wider uppercase">Cadastro</TableHead>
                    <TableHead className="text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-wider uppercase text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-50 dark:divide-slate-700">
                  {paginatedUsers.map((user: any) => (
                    <TableRow 
                      key={user.id} 
                      className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors border-0"
                      data-testid={`row-user-${user.id}`}
                    >
                      <TableCell className="py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center text-blue-600 dark:text-blue-400">
                            <UserCircle className="h-5 w-5" />
                          </div>
                          <span className="font-bold text-sm text-slate-700 dark:text-slate-200" data-testid={`text-username-${user.id}`}>
                            {user.firstName} {user.lastName}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="py-4">
                        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                          <Mail className="h-4 w-4" />
                          {user.email}
                        </div>
                      </TableCell>
                      <TableCell className="py-4">
                        <span className="text-sm text-slate-500 dark:text-slate-400">
                          {getUserDivisionsNames(user.divisionIds)}
                        </span>
                      </TableCell>
                      <TableCell className="py-4">
                        <Badge
                          className={`${getRoleColor(user.role)} border`}
                          data-testid={`badge-role-${user.id}`}
                        >
                          <Shield className="h-3 w-3 mr-1" />
                          {getRoleLabel(user.role, user.customRoleName)}
                        </Badge>
                      </TableCell>
                      <TableCell className="py-4">
                        <span className="text-sm text-slate-500 dark:text-slate-400">
                          {new Date(user.createdAt).toLocaleDateString('pt-BR')}
                        </span>
                      </TableCell>
                      <TableCell className="py-4 text-right">
                        <div className="flex items-center justify-end gap-3">
                          <button
                            onClick={() => handleEdit(user)}
                            className="text-indigo-500 hover:text-indigo-600 transition-colors"
                            data-testid={`button-edit-${user.id}`}
                          >
                            <Pencil className="h-[18px] w-[18px]" />
                          </button>
                          <button
                            onClick={() => handleDelete(user.id)}
                            className="text-rose-500 hover:text-rose-600 transition-colors"
                            data-testid={`button-delete-${user.id}`}
                          >
                            <Trash2 className="h-[18px] w-[18px]" />
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>

          {/* Pagination */}
          {filteredUsers.length > 0 && (
            <div className="p-6 border-t border-slate-50 dark:border-slate-700 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <span className="text-xs text-slate-400 dark:text-slate-500">
                Mostrando {((currentPage - 1) * itemsPerPage) + 1} a {Math.min(currentPage * itemsPerPage, filteredUsers.length)} de {filteredUsers.length} resultados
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

      {/* User Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingUser ? "Editar Usuário" : "Criar Novo Usuário"}</DialogTitle>
          </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nome</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder="Nome completo"
                          data-testid="input-name"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          type="email"
                          placeholder="usuario@exemplo.com"
                          data-testid="input-email"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Senha</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          type="password"
                          placeholder="Mínimo 6 caracteres"
                          data-testid="input-password"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tipo de permissão</FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <FormControl>
                          <SelectTrigger data-testid="select-role">
                            <SelectValue placeholder="Selecione o tipo" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {Object.entries(availableRoles).map(([value, label]) => (
                            <SelectItem key={value} value={value}>
                              {label}
                            </SelectItem>
                          ))}
                          {customRoles.map((customRole: any) => (
                            <SelectItem key={customRole.id} value={`custom_${customRole.id}`}>
                              {customRole.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="divisionIds"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Divisões</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              role="combobox"
                              className="w-full justify-between font-normal"
                              data-testid="select-divisions"
                            >
                              {(field.value?.length || 0) > 0
                                ? `${field.value?.length} divisão(ões) selecionada(s)`
                                : "Selecione as divisões"}
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-full p-2" align="start">
                          <div className="max-h-60 overflow-y-auto space-y-2">
                            {/* Select All Option */}
                            {divisions.length > 0 && (
                              <>
                                <div
                                  className="flex items-center space-x-2 p-2 hover:bg-accent rounded cursor-pointer border-b pb-2 mb-1"
                                  onClick={() => {
                                    const allDivisionIds = divisions.map((d: any) => d.id);
                                    const allSelected = allDivisionIds.every((id: string) => field.value?.includes(id));
                                    if (allSelected) {
                                      field.onChange([]);
                                    } else {
                                      field.onChange(allDivisionIds);
                                    }
                                  }}
                                  data-testid="select-all-divisions"
                                >
                                  <Checkbox
                                    checked={divisions.length > 0 && divisions.every((d: any) => field.value?.includes(d.id))}
                                    onCheckedChange={(checked) => {
                                      if (checked) {
                                        field.onChange(divisions.map((d: any) => d.id));
                                      } else {
                                        field.onChange([]);
                                      }
                                    }}
                                  />
                                  <span className="text-sm font-medium">Selecionar todos</span>
                                </div>
                              </>
                            )}
                            {divisions.map((division: any) => {
                              const isSelected = field.value?.includes(division.id);
                              return (
                                <div
                                  key={division.id}
                                  className="flex items-center space-x-2 p-2 hover:bg-accent rounded cursor-pointer"
                                  onClick={() => {
                                    const currentValues = field.value || [];
                                    if (isSelected) {
                                      field.onChange(currentValues.filter((id: string) => id !== division.id));
                                    } else {
                                      field.onChange([...currentValues, division.id]);
                                    }
                                  }}
                                >
                                  <Checkbox
                                    checked={isSelected}
                                    onCheckedChange={(checked) => {
                                      const currentValues = field.value || [];
                                      if (checked) {
                                        field.onChange([...currentValues, division.id]);
                                      } else {
                                        field.onChange(currentValues.filter((id: string) => id !== division.id));
                                      }
                                    }}
                                  />
                                  <span className="text-sm">{division.name}</span>
                                </div>
                              );
                            })}
                            {divisions.length === 0 && (
                              <p className="text-sm text-muted-foreground p-2">Nenhuma divisão cadastrada</p>
                            )}
                          </div>
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex gap-2 justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleCloseModal}
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="submit"
                    disabled={createUserMutation.isPending || updateUserMutation.isPending}
                    data-testid="button-save-user"
                  >
                    {createUserMutation.isPending || updateUserMutation.isPending 
                      ? (editingUser ? "Atualizando..." : "Criando...") 
                      : (editingUser ? "Atualizar" : "Criar")}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteUserId} onOpenChange={() => setDeleteUserId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar Exclusão</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir este usuário? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
