import { useState } from "react";
import { useParams, Link } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CpfInput } from "@/components/ui/cpf-input";
import { useIBGECities, useIBGEStates } from "@/hooks/use-ibge-cities";
import {
  ArrowLeft,
  MapPin,
  Building2,
  Clock,
  Banknote,
  Users,
  Briefcase,
  UtensilsCrossed,
  Bus,
  Heart,
  ShoppingBasket,
  Coffee,
  CheckCircle2,
  Send,
  FileText,
  Shield,
  Car,
  GraduationCap,
  ChevronRight,
  Loader2,
  AlertCircle,
} from "lucide-react";

const BRAZILIAN_STATES = [
  { value: "AC", label: "Acre" },
  { value: "AL", label: "Alagoas" },
  { value: "AP", label: "Amapa" },
  { value: "AM", label: "Amazonas" },
  { value: "BA", label: "Bahia" },
  { value: "CE", label: "Ceara" },
  { value: "DF", label: "Distrito Federal" },
  { value: "ES", label: "Espirito Santo" },
  { value: "GO", label: "Goias" },
  { value: "MA", label: "Maranhao" },
  { value: "MT", label: "Mato Grosso" },
  { value: "MS", label: "Mato Grosso do Sul" },
  { value: "MG", label: "Minas Gerais" },
  { value: "PA", label: "Para" },
  { value: "PB", label: "Paraiba" },
  { value: "PR", label: "Parana" },
  { value: "PE", label: "Pernambuco" },
  { value: "PI", label: "Piaui" },
  { value: "RJ", label: "Rio de Janeiro" },
  { value: "RN", label: "Rio Grande do Norte" },
  { value: "RS", label: "Rio Grande do Sul" },
  { value: "RO", label: "Rondonia" },
  { value: "RR", label: "Roraima" },
  { value: "SC", label: "Santa Catarina" },
  { value: "SP", label: "Sao Paulo" },
  { value: "SE", label: "Sergipe" },
  { value: "TO", label: "Tocantins" },
];

const CONTRACT_TYPE_LABELS: Record<string, string> = {
  clt: "CLT",
  pj: "PJ",
  freelancer: "Freelancer",
  estagio: "Estagio",
  temporario: "Temporario",
  intermitente: "Intermitente",
  aprendiz: "Aprendiz",
};

function formatCurrency(value: string | number | null | undefined): string {
  if (!value) return "";
  const num = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(num)) return "";
  return num.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatDate(date: string | null | undefined): string {
  if (!date) return "";
  return new Date(date).toLocaleDateString("pt-BR");
}

function timeAgo(date: string | null | undefined): string {
  if (!date) return "";
  const now = new Date();
  const published = new Date(date);
  const diffMs = now.getTime() - published.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return "Hoje";
  if (diffDays === 1) return "Ontem";
  if (diffDays < 7) return `${diffDays} dias atras`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} semana${Math.floor(diffDays / 7) > 1 ? "s" : ""} atras`;
  return `${Math.floor(diffDays / 30)} mes${Math.floor(diffDays / 30) > 1 ? "es" : ""} atras`;
}

interface JobDetail {
  id: string;
  jobCode: string | null;
  title: string | null;
  description: string | null;
  requirements: string | null;
  specifications: string | null;
  city: string | null;
  state: string | null;
  location: string | null;
  contractType: string | null;
  salaryMin: string | null;
  bonus: string | null;
  vacancyQuantity: number | null;
  workHours: string | null;
  experienceTime: string | null;
  hasMealVoucher: boolean | null;
  hasFoodVoucher: boolean | null;
  hasTransportVoucher: boolean | null;
  hasHealthInsurance: boolean | null;
  hasBasicBasketVA: boolean | null;
  hasChartered: boolean | null;
  hasOnSiteMeal: boolean | null;
  mealVoucherValue: string | null;
  foodVoucherValue: string | null;
  transportVoucherValue: string | null;
  hasNR: boolean | null;
  nrTypes: string | null;
  requiresCNH: boolean | null;
  cnhCategories: string | null;
  requiresCourse: boolean | null;
  courseDescription: string | null;
  publishedAt: string | null;
  isPublished: boolean | null;
  organizationId: string | null;
  companyName: string | null;
  companyLogo: string | null;
  professionName: string | null;
  professionCategory: string | null;
}

interface RelatedJob {
  id: string;
  title: string | null;
  city: string | null;
  state: string | null;
  companyName: string | null;
  professionName: string | null;
  contractType: string | null;
  salaryMin: string | null;
  publishedAt: string | null;
}

export default function PublicJobDetail() {
  const params = useParams<{ id: string }>();
  const jobId = params.id;
  const [showForm, setShowForm] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    document: "",
    city: "",
    state: "",
    experience: "",
    education: "",
    skills: "",
    linkedinUrl: "",
    coverLetter: "",
    desiredSalary: "",
    summary: "",
  });

  const { data: job, isLoading, error } = useQuery<JobDetail>({
    queryKey: ["/api/public/jobs", jobId],
    queryFn: async () => {
      const res = await fetch(`/api/public/jobs/${jobId}`);
      if (!res.ok) throw new Error("Vaga nao encontrada");
      return res.json();
    },
    enabled: !!jobId,
  });

  const { data: relatedData } = useQuery<{ jobs: RelatedJob[] }>({
    queryKey: ["/api/public/jobs", "related", job?.professionCategory],
    queryFn: async () => {
      const res = await fetch(`/api/public/jobs?limit=4`);
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    enabled: !!job,
  });

  const relatedJobs = relatedData?.jobs?.filter((j) => j.id !== jobId)?.slice(0, 3) || [];

  const { data: ibgeStates } = useIBGEStates();
  const { data: ibgeCities } = useIBGECities(formData.state || undefined);

  const applyMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const res = await fetch("/api/public/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, jobId }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Erro ao enviar candidatura");
      }
      return res.json();
    },
    onSuccess: () => {
      setSubmitted(true);
      setShowForm(false);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    applyMutation.mutate(formData);
  };

  const updateField = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const benefits = [];
  if (job?.hasMealVoucher) benefits.push({ icon: UtensilsCrossed, label: "Vale Alimentacao", value: job.mealVoucherValue });
  if (job?.hasFoodVoucher) benefits.push({ icon: Coffee, label: "Vale Refeicao", value: job.foodVoucherValue });
  if (job?.hasTransportVoucher) benefits.push({ icon: Bus, label: "Vale Transporte", value: job.transportVoucherValue });
  if (job?.hasHealthInsurance) benefits.push({ icon: Heart, label: "Plano de Saude", value: null });
  if (job?.hasBasicBasketVA) benefits.push({ icon: ShoppingBasket, label: "Cesta Basica", value: null });
  if (job?.hasChartered) benefits.push({ icon: Bus, label: "Fretado", value: null });
  if (job?.hasOnSiteMeal) benefits.push({ icon: UtensilsCrossed, label: "Refeicao no Local", value: null });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
        <div className="bg-gradient-to-br from-blue-600 to-blue-800 py-6 px-4">
          <div className="max-w-4xl mx-auto">
            <Skeleton className="h-6 w-32 bg-white/20 mb-4" />
            <Skeleton className="h-10 w-3/4 bg-white/20 mb-2" />
            <Skeleton className="h-5 w-1/2 bg-white/20" />
          </div>
        </div>
        <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center px-4">
        <Card className="max-w-md w-full text-center">
          <CardContent className="pt-8 pb-8 space-y-4">
            <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto" />
            <h2 className="text-xl font-semibold" data-testid="text-error-title">Vaga nao encontrada</h2>
            <p className="text-sm text-muted-foreground" data-testid="text-error-message">
              Esta vaga pode ter sido removida ou nao esta mais disponivel.
            </p>
            <Link href="/portal">
              <Button variant="outline" data-testid="link-back-to-portal">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Voltar para vagas
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center px-4">
        <Card className="max-w-lg w-full text-center">
          <CardContent className="pt-10 pb-10 space-y-6">
            <div className="w-20 h-20 rounded-full bg-green-100 dark:bg-green-900/30 mx-auto flex items-center justify-center">
              <CheckCircle2 className="h-10 w-10 text-green-600 dark:text-green-400" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-bold" data-testid="text-success-title">Candidatura enviada!</h2>
              <p className="text-muted-foreground" data-testid="text-success-message">
                Sua candidatura para <strong>{job.professionName || job.title}</strong> foi recebida com sucesso.
                A equipe de recrutamento entrara em contato em breve.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link href="/portal">
                <Button variant="outline" data-testid="link-browse-more-jobs">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Ver mais vagas
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <div className="bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800">
        <div className="max-w-4xl mx-auto px-4 py-6">
          <Link href="/portal">
            <Button variant="ghost" size="sm" className="text-white/80 hover:text-white hover:bg-white/10 mb-4" data-testid="link-back-to-listing">
              <ArrowLeft className="h-4 w-4 mr-1" />
              Voltar para vagas
            </Button>
          </Link>

          <div className="flex flex-col md:flex-row md:items-start gap-4">
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                {job.contractType && (
                  <Badge variant="secondary" className="bg-white/20 text-white border-0" data-testid="badge-contract-type">
                    {CONTRACT_TYPE_LABELS[job.contractType] || job.contractType}
                  </Badge>
                )}
                {job.vacancyQuantity && job.vacancyQuantity > 1 && (
                  <Badge variant="secondary" className="bg-white/20 text-white border-0" data-testid="badge-vacancy-count">
                    <Users className="h-3 w-3 mr-1" />
                    {job.vacancyQuantity} vagas
                  </Badge>
                )}
                {job.publishedAt && (
                  <span className="text-xs text-blue-200" data-testid="text-published-date">
                    Publicada {timeAgo(job.publishedAt)}
                  </span>
                )}
              </div>

              <h1 className="text-2xl md:text-3xl font-bold text-white mb-2" data-testid="text-job-title">
                {job.professionName || job.title || "Vaga"}
              </h1>

              <div className="flex flex-wrap items-center gap-4 text-blue-100">
                {job.companyName && (
                  <span className="flex items-center gap-1 text-sm" data-testid="text-company-name">
                    <Building2 className="h-4 w-4" />
                    {job.companyName}
                  </span>
                )}
                {(job.city || job.state) && (
                  <span className="flex items-center gap-1 text-sm" data-testid="text-location">
                    <MapPin className="h-4 w-4" />
                    {[job.city, job.state].filter(Boolean).join(", ")}
                  </span>
                )}
                {job.workHours && (
                  <span className="flex items-center gap-1 text-sm" data-testid="text-work-hours">
                    <Clock className="h-4 w-4" />
                    {job.workHours}
                  </span>
                )}
              </div>

              {job.salaryMin && (
                <div className="mt-3 flex items-center gap-2" data-testid="text-salary">
                  <Banknote className="h-5 w-5 text-green-300" />
                  <span className="text-lg font-semibold text-white">
                    {formatCurrency(job.salaryMin)}
                  </span>
                  {job.bonus && (
                    <span className="text-sm text-blue-200">
                      + {formatCurrency(job.bonus)} gratificacao
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="flex-shrink-0">
              <Button
                size="lg"
                onClick={() => setShowForm(true)}
                className="bg-white text-blue-700 hover:bg-blue-50 font-semibold shadow-lg w-full md:w-auto"
                data-testid="button-apply-hero"
              >
                <Send className="h-4 w-4 mr-2" />
                Candidatar-se
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {job.description && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <FileText className="h-5 w-5 text-blue-600" />
                    Descricao da Vaga
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-line text-sm text-muted-foreground leading-relaxed" data-testid="text-description">
                    {job.description}
                  </div>
                </CardContent>
              </Card>
            )}

            {job.requirements && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-blue-600" />
                    Requisitos
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-line text-sm text-muted-foreground leading-relaxed" data-testid="text-requirements">
                    {job.requirements}
                  </div>
                </CardContent>
              </Card>
            )}

            {job.specifications && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Briefcase className="h-5 w-5 text-blue-600" />
                    Especificacoes
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-line text-sm text-muted-foreground leading-relaxed" data-testid="text-specifications">
                    {job.specifications}
                  </div>
                </CardContent>
              </Card>
            )}

            {(job.hasNR || job.requiresCNH || job.requiresCourse) && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Shield className="h-5 w-5 text-blue-600" />
                    Exigencias Adicionais
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {job.hasNR && job.nrTypes && (
                    <div className="flex items-start gap-3" data-testid="text-nr-types">
                      <Shield className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-sm font-medium">Normas Regulamentadoras (NR)</p>
                        <p className="text-sm text-muted-foreground">{job.nrTypes}</p>
                      </div>
                    </div>
                  )}
                  {job.requiresCNH && (
                    <div className="flex items-start gap-3" data-testid="text-cnh">
                      <Car className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-sm font-medium">CNH Obrigatoria</p>
                        {job.cnhCategories && <p className="text-sm text-muted-foreground">Categorias: {job.cnhCategories}</p>}
                      </div>
                    </div>
                  )}
                  {job.requiresCourse && (
                    <div className="flex items-start gap-3" data-testid="text-course">
                      <GraduationCap className="h-4 w-4 text-purple-500 mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="text-sm font-medium">Curso/Formacao Obrigatoria</p>
                        {job.courseDescription && <p className="text-sm text-muted-foreground">{job.courseDescription}</p>}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {benefits.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Heart className="h-5 w-5 text-blue-600" />
                    Beneficios
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {benefits.map((benefit, idx) => (
                      <div key={idx} className="flex items-center gap-3 p-3 rounded-md bg-muted/50" data-testid={`benefit-item-${idx}`}>
                        <benefit.icon className="h-4 w-4 text-green-600 flex-shrink-0" />
                        <div>
                          <p className="text-sm font-medium">{benefit.label}</p>
                          {benefit.value && (
                            <p className="text-xs text-muted-foreground">{formatCurrency(benefit.value)}/dia</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {showForm && (
              <Card id="application-form">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Send className="h-5 w-5 text-blue-600" />
                    Formulario de Candidatura
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSubmit} className="space-y-5" data-testid="form-application">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="name">Nome completo *</Label>
                        <Input
                          id="name"
                          required
                          value={formData.name}
                          onChange={(e) => updateField("name", e.target.value)}
                          data-testid="input-name"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="email">E-mail *</Label>
                        <Input
                          id="email"
                          type="email"
                          required
                          value={formData.email}
                          onChange={(e) => updateField("email", e.target.value)}
                          data-testid="input-email"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="phone">Telefone</Label>
                        <Input
                          id="phone"
                          value={formData.phone}
                          onChange={(e) => updateField("phone", e.target.value)}
                          placeholder="(11) 99999-9999"
                          data-testid="input-phone"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="document">CPF</Label>
                        <CpfInput
                          id="document"
                          value={formData.document}
                          onChange={(val) => updateField("document", val)}
                          data-testid="input-cpf"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="state">Estado</Label>
                        <Select
                          value={formData.state}
                          onValueChange={(val) => {
                            updateField("state", val);
                            updateField("city", "");
                          }}
                        >
                          <SelectTrigger data-testid="select-state">
                            <SelectValue placeholder="Selecione o estado" />
                          </SelectTrigger>
                          <SelectContent>
                            {BRAZILIAN_STATES.map((s) => (
                              <SelectItem key={s.value} value={s.value}>
                                {s.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="city">Cidade</Label>
                        {ibgeCities && ibgeCities.length > 0 ? (
                          <Select
                            value={formData.city}
                            onValueChange={(val) => updateField("city", val)}
                          >
                            <SelectTrigger data-testid="select-city">
                              <SelectValue placeholder="Selecione a cidade" />
                            </SelectTrigger>
                            <SelectContent>
                              {ibgeCities.map((c) => (
                                <SelectItem key={c} value={c}>
                                  {c}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <Input
                            id="city"
                            value={formData.city}
                            onChange={(e) => updateField("city", e.target.value)}
                            placeholder="Sua cidade"
                            data-testid="input-city"
                          />
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="desiredSalary">Pretensao Salarial</Label>
                        <Input
                          id="desiredSalary"
                          value={formData.desiredSalary}
                          onChange={(e) => updateField("desiredSalary", e.target.value)}
                          placeholder="R$ 0,00"
                          data-testid="input-desired-salary"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="linkedinUrl">LinkedIn</Label>
                        <Input
                          id="linkedinUrl"
                          value={formData.linkedinUrl}
                          onChange={(e) => updateField("linkedinUrl", e.target.value)}
                          placeholder="https://linkedin.com/in/seu-perfil"
                          data-testid="input-linkedin"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="experience">Experiencia Profissional</Label>
                      <Textarea
                        id="experience"
                        value={formData.experience}
                        onChange={(e) => updateField("experience", e.target.value)}
                        placeholder="Descreva suas experiencias profissionais relevantes..."
                        rows={3}
                        data-testid="input-experience"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="education">Formacao Academica</Label>
                      <Textarea
                        id="education"
                        value={formData.education}
                        onChange={(e) => updateField("education", e.target.value)}
                        placeholder="Sua formacao academica..."
                        rows={2}
                        data-testid="input-education"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="skills">Habilidades e Competencias</Label>
                      <Textarea
                        id="skills"
                        value={formData.skills}
                        onChange={(e) => updateField("skills", e.target.value)}
                        placeholder="Liste suas principais habilidades..."
                        rows={2}
                        data-testid="input-skills"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="summary">Resumo Profissional</Label>
                      <Textarea
                        id="summary"
                        value={formData.summary}
                        onChange={(e) => updateField("summary", e.target.value)}
                        placeholder="Um breve resumo sobre voce e seus objetivos profissionais..."
                        rows={3}
                        data-testid="input-summary"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="coverLetter">Carta de Apresentacao</Label>
                      <Textarea
                        id="coverLetter"
                        value={formData.coverLetter}
                        onChange={(e) => updateField("coverLetter", e.target.value)}
                        placeholder="Por que voce se interessa por esta vaga?"
                        rows={3}
                        data-testid="input-cover-letter"
                      />
                    </div>

                    {applyMutation.isError && (
                      <div className="flex items-center gap-2 p-3 rounded-md bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-400 text-sm" data-testid="text-apply-error">
                        <AlertCircle className="h-4 w-4 flex-shrink-0" />
                        {applyMutation.error?.message || "Erro ao enviar candidatura"}
                      </div>
                    )}

                    <div className="flex flex-col-reverse sm:flex-row gap-3 sm:justify-end pt-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setShowForm(false)}
                        data-testid="button-cancel-apply"
                      >
                        Cancelar
                      </Button>
                      <Button
                        type="submit"
                        disabled={applyMutation.isPending}
                        data-testid="button-submit-application"
                      >
                        {applyMutation.isPending ? (
                          <>
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            Enviando...
                          </>
                        ) : (
                          <>
                            <Send className="h-4 w-4 mr-2" />
                            Enviar Candidatura
                          </>
                        )}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Informacoes da Empresa</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {job.companyLogo ? (
                  <img
                    src={job.companyLogo}
                    alt={job.companyName || ""}
                    className="h-12 w-auto object-contain"
                    data-testid="img-company-logo"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-md bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center" data-testid="img-company-logo-placeholder">
                    <Building2 className="h-6 w-6 text-blue-600" />
                  </div>
                )}
                <div>
                  <p className="font-semibold" data-testid="text-company-sidebar">{job.companyName || "Empresa"}</p>
                  {job.professionCategory && (
                    <p className="text-xs text-muted-foreground" data-testid="text-profession-category">{job.professionCategory}</p>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Detalhes da Vaga</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {job.contractType && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Contrato</span>
                    <span className="font-medium" data-testid="text-contract-detail">{CONTRACT_TYPE_LABELS[job.contractType] || job.contractType}</span>
                  </div>
                )}
                {(job.city || job.state) && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Local</span>
                    <span className="font-medium" data-testid="text-location-detail">{[job.city, job.state].filter(Boolean).join(", ")}</span>
                  </div>
                )}
                {job.workHours && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Horario</span>
                    <span className="font-medium" data-testid="text-hours-detail">{job.workHours}</span>
                  </div>
                )}
                {job.experienceTime && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Experiencia</span>
                    <span className="font-medium" data-testid="text-experience-detail">{job.experienceTime}</span>
                  </div>
                )}
                {job.salaryMin && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Salario</span>
                    <span className="font-medium text-green-600" data-testid="text-salary-detail">{formatCurrency(job.salaryMin)}</span>
                  </div>
                )}
                {job.vacancyQuantity && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Vagas</span>
                    <span className="font-medium" data-testid="text-vacancies-detail">{job.vacancyQuantity}</span>
                  </div>
                )}
                {job.publishedAt && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Publicada em</span>
                    <span className="font-medium" data-testid="text-published-detail">{formatDate(job.publishedAt)}</span>
                  </div>
                )}
              </CardContent>
            </Card>

            {!showForm && (
              <Button
                className="w-full"
                size="lg"
                onClick={() => {
                  setShowForm(true);
                  setTimeout(() => {
                    document.getElementById("application-form")?.scrollIntoView({ behavior: "smooth" });
                  }, 100);
                }}
                data-testid="button-apply-sidebar"
              >
                <Send className="h-4 w-4 mr-2" />
                Candidatar-se
              </Button>
            )}
          </div>
        </div>

        {relatedJobs.length > 0 && (
          <div className="mt-10">
            <h2 className="text-lg font-semibold mb-4" data-testid="text-related-title">Vagas Relacionadas</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {relatedJobs.map((rj) => (
                <Link key={rj.id} href={`/portal/vaga/${rj.id}`}>
                  <Card className="hover-elevate cursor-pointer h-full">
                    <CardContent className="pt-5 pb-5 space-y-2">
                      <h3 className="font-semibold text-sm line-clamp-2" data-testid={`text-related-job-title-${rj.id}`}>
                        {rj.professionName || rj.title || "Vaga"}
                      </h3>
                      {rj.companyName && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1">
                          <Building2 className="h-3 w-3" />
                          {rj.companyName}
                        </p>
                      )}
                      {(rj.city || rj.state) && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {[rj.city, rj.state].filter(Boolean).join(", ")}
                        </p>
                      )}
                      <div className="flex items-center justify-between pt-1">
                        {rj.salaryMin && (
                          <span className="text-xs font-medium text-green-600">{formatCurrency(rj.salaryMin)}</span>
                        )}
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        )}

        <footer className="mt-12 pb-8 text-center">
          <p className="text-xs text-muted-foreground">
            Powered by VagasPro
          </p>
        </footer>
      </div>
    </div>
  );
}
