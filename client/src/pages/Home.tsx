import { useState, useEffect, type SVGProps } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LogoCarousel } from "@/components/ui/logo-carousel";
import { motion } from "framer-motion";
import { 
  CheckCircle2, ArrowRight, Sparkles, TrendingUp, Shield, Zap, 
  BarChart3, Users2, Building2, Target, Clock, Award, Menu, X, 
  LayoutDashboard, Briefcase, FileText, ChevronRight, Play,
  Workflow, Globe, Lock, Layers, MousePointerClick
} from "lucide-react";
import { useLocation } from "wouter";
import logoImage from "@assets/image_1763312083923.png";

// Logo SVG Components for Carousel - Icon-based logos
function OpusLogo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 120 40" xmlns="http://www.w3.org/2000/svg" {...props}>
      <defs>
        <linearGradient id="opusGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0ea5e9" />
          <stop offset="100%" stopColor="#0284c7" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="14" fill="url(#opusGrad)" />
      <circle cx="20" cy="20" r="6" fill="white" />
      <text x="75" y="26" fontFamily="system-ui" fontSize="18" fontWeight="700" fill="currentColor">OPUS</text>
    </svg>
  );
}

function AceleraItLogo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 140 40" xmlns="http://www.w3.org/2000/svg" {...props}>
      <defs>
        <linearGradient id="aceleraGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#8b5cf6" />
          <stop offset="100%" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <polygon points="8,32 20,8 32,32" fill="url(#aceleraGrad)" />
      <rect x="14" y="22" width="12" height="4" fill="white" />
      <text x="45" y="26" fontFamily="system-ui" fontSize="14" fontWeight="700" fill="currentColor">ACELERA IT</text>
    </svg>
  );
}

function TelosLogo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 120 40" xmlns="http://www.w3.org/2000/svg" {...props}>
      <defs>
        <linearGradient id="telosGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="14" stroke="url(#telosGrad)" strokeWidth="4" fill="none" />
      <circle cx="20" cy="20" r="5" fill="url(#telosGrad)" />
      <text x="45" y="26" fontFamily="system-ui" fontSize="18" fontWeight="700" fill="currentColor">TELOS</text>
    </svg>
  );
}

function MossLogo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 120 40" xmlns="http://www.w3.org/2000/svg" {...props}>
      <defs>
        <linearGradient id="mossGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#22c55e" />
          <stop offset="100%" stopColor="#16a34a" />
        </linearGradient>
      </defs>
      <rect x="6" y="6" width="28" height="28" rx="6" fill="url(#mossGrad)" />
      <path d="M14 20 L18 26 L28 14" stroke="white" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <text x="45" y="26" fontFamily="system-ui" fontSize="18" fontWeight="700" fill="currentColor">MOSS</text>
    </svg>
  );
}

function VittaVerdeLogo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 150 40" xmlns="http://www.w3.org/2000/svg" {...props}>
      <defs>
        <linearGradient id="vittaGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#84cc16" />
          <stop offset="100%" stopColor="#65a30d" />
        </linearGradient>
      </defs>
      <path d="M20 8 C10 8 6 16 6 20 C6 28 14 34 20 34 C26 34 34 28 34 20 C34 16 30 8 20 8 Z M16 18 L20 28 L24 18 Z" fill="url(#vittaGrad)" />
      <text x="45" y="26" fontFamily="system-ui" fontSize="14" fontWeight="700" fill="currentColor">VITTAVERDE</text>
    </svg>
  );
}

function RentalCapitalLogo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 170 40" xmlns="http://www.w3.org/2000/svg" {...props}>
      <defs>
        <linearGradient id="rentalGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
      </defs>
      <rect x="6" y="10" width="28" height="20" rx="3" fill="url(#rentalGrad)" />
      <rect x="10" y="14" width="8" height="6" fill="white" opacity="0.9" />
      <rect x="22" y="14" width="8" height="6" fill="white" opacity="0.9" />
      <rect x="14" y="24" width="12" height="6" fill="white" opacity="0.9" />
      <text x="45" y="26" fontFamily="system-ui" fontSize="12" fontWeight="700" fill="currentColor">RENTAL CAPITAL</text>
    </svg>
  );
}

// Logo data for carousel
const clientLogos = [
  { name: "OPUS", id: 1, img: OpusLogo },
  { name: "ACELERA IT", id: 2, img: AceleraItLogo },
  { name: "TELOS", id: 3, img: TelosLogo },
  { name: "MOSS", id: 4, img: MossLogo },
  { name: "VITTAVERDE", id: 5, img: VittaVerdeLogo },
  { name: "RENTAL CAPITAL", id: 6, img: RentalCapitalLogo },
];

const fadeInUp = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" } }
};

const fadeIn = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.5 } }
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.2 }
  }
};

const scaleIn = {
  hidden: { opacity: 0, scale: 0.9 },
  visible: { opacity: 1, scale: 1, transition: { duration: 0.5, ease: "easeOut" } }
};

export default function Home() {
  const [, setLocation] = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeFeature, setActiveFeature] = useState(0);

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      const offset = 80;
      const elementPosition = element.getBoundingClientRect().top;
      const offsetPosition = elementPosition + window.pageYOffset - offset;
      window.scrollTo({ top: offsetPosition, behavior: 'smooth' });
      setMobileMenuOpen(false);
    }
  };

  const features = [
    {
      icon: LayoutDashboard,
      title: "Dashboard Inteligente",
      description: "Visualize todas as métricas do seu RH em tempo real. KPIs, gráficos interativos e insights automatizados.",
      image: "dashboard"
    },
    {
      icon: Target,
      title: "Kanban Visual",
      description: "Gerencie candidatos com drag & drop. Pipeline personalizável por etapa do processo seletivo.",
      image: "kanban"
    },
    {
      icon: Workflow,
      title: "Workflows Automáticos",
      description: "Automatize aprovações, notificações e movimentações. Reduza trabalho manual em até 70%.",
      image: "workflow"
    }
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveFeature((prev) => (prev + 1) % features.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [features.length]);

  return (
    <div className="min-h-screen bg-background overflow-x-hidden">
      {/* Navigation - Modern Glassmorphism */}
      <motion.nav 
        initial={{ y: -100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="fixed top-0 w-full z-50"
      >
        {/* Gradient line on top */}
        <div className="h-1 w-full bg-gradient-to-r from-primary via-accent to-primary" />
        
        <div className="bg-background/70 backdrop-blur-2xl border-b border-white/10 shadow-lg shadow-black/5">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-18 lg:h-20">
              {/* Logo with hover effect */}
              <motion.div 
                className="flex items-center gap-2 cursor-pointer"
                whileHover={{ scale: 1.02 }}
                transition={{ type: "spring", stiffness: 400 }}
              >
                <img src={logoImage} alt="GoVagas" className="h-16 lg:h-20 w-auto object-contain" />
              </motion.div>

              {/* Desktop Navigation - Pill Style */}
              <div className="hidden lg:flex items-center">
                <div className="flex items-center gap-1 bg-muted/50 backdrop-blur-sm rounded-full p-1.5 border border-border/30">
                  {["Soluções", "Recursos", "Clientes"].map((item, i) => (
                    <motion.button
                      key={i}
                      onClick={() => scrollToSection(item.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""))}
                      data-testid={`link-nav-${item.toLowerCase()}`}
                      className="relative px-5 py-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-all rounded-full group"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                    >
                      <span className="relative z-10">{item}</span>
                      <motion.div
                        className="absolute inset-0 bg-background rounded-full opacity-0 group-hover:opacity-100 shadow-sm"
                        layoutId="navHover"
                        transition={{ type: "spring", stiffness: 400, damping: 30 }}
                        style={{ opacity: 0 }}
                      />
                    </motion.button>
                  ))}
                </div>
              </div>

              {/* CTA Buttons - Modern Style */}
              <div className="hidden lg:flex items-center gap-4">
                <motion.button
                  onClick={() => setLocation("/login")}
                  data-testid="button-nav-login"
                  className="px-5 py-2.5 text-sm font-semibold text-foreground hover:text-primary transition-colors relative group"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  Entrar
                  <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-0 h-0.5 bg-primary group-hover:w-3/4 transition-all duration-300 rounded-full" />
                </motion.button>
                
                <motion.div
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                >
                  <Button 
                    onClick={() => setLocation("/login")}
                    data-testid="button-nav-demo"
                    className="relative px-6 py-2.5 bg-gradient-to-r from-primary to-accent hover:from-primary/90 hover:to-accent/90 text-white font-semibold shadow-lg shadow-primary/30 hover:shadow-xl hover:shadow-primary/40 transition-all duration-300 rounded-full group overflow-hidden"
                  >
                    <span className="relative z-10 flex items-center gap-2">
                      Começar Agora
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </span>
                    <div className="absolute inset-0 bg-gradient-to-r from-accent to-primary opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                  </Button>
                </motion.div>
              </div>

              {/* Mobile Menu Button */}
              <motion.button
                className="lg:hidden p-2.5 rounded-xl bg-muted/50 border border-border/30 hover:bg-muted transition-colors"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                data-testid="button-mobile-menu"
                whileTap={{ scale: 0.95 }}
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </motion.button>
            </div>

            {/* Mobile Menu - Slide Down */}
            {mobileMenuOpen && (
              <motion.div 
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
                className="lg:hidden py-6 border-t border-border/30"
              >
                <div className="flex flex-col gap-2">
                  {["Soluções", "Recursos", "Clientes"].map((item, i) => (
                    <motion.button
                      key={i}
                      onClick={() => scrollToSection(item.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""))}
                      className="px-4 py-3 text-left text-base font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-xl transition-all"
                      whileTap={{ scale: 0.98 }}
                    >
                      {item}
                    </motion.button>
                  ))}
                  <div className="pt-4 flex flex-col gap-3 px-2">
                    <Button variant="outline" onClick={() => setLocation("/login")} className="w-full rounded-xl py-3">
                      Entrar
                    </Button>
                    <Button onClick={() => setLocation("/login")} className="w-full rounded-xl py-3 bg-gradient-to-r from-primary to-accent">
                      Começar Agora
                      <ArrowRight className="ml-2 w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}
          </div>
        </div>
      </motion.nav>
      {/* Hero Section */}
      <section className="relative pt-24 lg:pt-28 pb-12 lg:pb-20">
        {/* Background Elements */}
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-transparent" />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[600px] bg-gradient-to-b from-primary/10 to-transparent rounded-full blur-3xl opacity-50" />
        <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-gradient-to-tl from-accent/10 to-transparent rounded-full blur-3xl opacity-30" />
        
        {/* Grid Pattern */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,hsl(var(--border)/0.3)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)/0.3)_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)]" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            {/* Left Column */}
            <motion.div 
              initial="hidden"
              animate="visible"
              variants={staggerContainer}
              className="text-center lg:text-left"
            >
              <motion.div variants={fadeInUp}>
                <Badge variant="secondary" className="mb-6 px-4 py-2 text-sm font-medium bg-primary/10 text-primary border-primary/20">
                  <Sparkles className="w-4 h-4 mr-2" />
                  Plataforma #1 de Gestão de Talentos
                </Badge>
              </motion.div>
              
              <motion.h1 
                variants={fadeInUp}
                className="text-3xl sm:text-4xl lg:text-5xl xl:text-6xl font-bold tracking-tight text-foreground"
              >
                Acelere sua
                <span className="relative block mt-2">
                  <span className="bg-gradient-to-r from-primary via-primary to-accent bg-clip-text text-transparent">
                    Aquisição de Talentos
                  </span>
                  <svg className="absolute -bottom-2 left-0 w-full hidden lg:block" viewBox="0 0 300 12" fill="none">
                    <path d="M2 10C50 4 100 2 150 6C200 10 250 4 298 8" stroke="url(#gradient)" strokeWidth="3" strokeLinecap="round"/>
                    <defs>
                      <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="hsl(var(--primary))" />
                        <stop offset="100%" stopColor="hsl(var(--accent))" />
                      </linearGradient>
                    </defs>
                  </svg>
                </span>
              </motion.h1>
              
              <motion.p 
                variants={fadeInUp}
                className="mt-6 lg:mt-8 text-lg lg:text-xl text-muted-foreground max-w-xl mx-auto lg:mx-0 leading-relaxed"
              >
                Plataforma completa para orquestrar todo o ciclo de recrutamento e seleção com inteligência, eficiência e compliance.
              </motion.p>

              <motion.div 
                variants={fadeInUp}
                className="mt-8 lg:mt-10 flex flex-col sm:flex-row gap-4 justify-center lg:justify-start"
              >
                <Button 
                  size="lg" 
                  onClick={() => setLocation("/login")}
                  data-testid="button-hero-access"
                  className="h-14 px-8 text-base font-semibold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xl shadow-primary/30 group"
                >
                  Acessar Plataforma
                  <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
                </Button>
                <Button 
                  size="lg" 
                  variant="outline"
                  onClick={() => scrollToSection("recursos")}
                  data-testid="button-hero-demo"
                  className="h-14 px-8 text-base font-semibold group"
                >
                  <Play className="mr-2 h-5 w-5" />
                  Ver Demonstração
                </Button>
              </motion.div>

              <motion.div 
                variants={fadeInUp}
                className="mt-10 lg:mt-12 flex flex-wrap gap-x-8 gap-y-4 justify-center lg:justify-start"
              >
                {[
                  { icon: Clock, text: "Setup em 24h" },
                  { icon: Shield, text: "LGPD Compliance" },
                  { icon: Zap, text: "Integração Senior" }
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm text-muted-foreground">
                    <div className="w-5 h-5 rounded-full bg-green-500/10 flex items-center justify-center">
                      <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
                    </div>
                    <span>{item.text}</span>
                  </div>
                ))}
              </motion.div>
            </motion.div>

            {/* Right Column - Interactive Demo */}
            <motion.div 
              initial="hidden"
              animate="visible"
              variants={scaleIn}
              className="relative"
            >
              <div className="relative">
                {/* Glow Effect */}
                <div className="absolute -inset-4 bg-gradient-to-r from-primary/20 via-accent/20 to-primary/20 rounded-3xl blur-2xl opacity-40" />
                
                {/* Main Card */}
                <Card className="relative overflow-hidden border-border/50 bg-card/80 backdrop-blur-sm shadow-2xl">
                  {/* Header */}
                  <div className="px-6 py-4 border-b border-border/50 bg-muted/30 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex gap-1.5">
                        <div className="w-3 h-3 rounded-full bg-red-400" />
                        <div className="w-3 h-3 rounded-full bg-yellow-400" />
                        <div className="w-3 h-3 rounded-full bg-green-400" />
                      </div>
                      <span className="text-sm font-medium text-muted-foreground">GoVagas Dashboard</span>
                    </div>
                    <div className="flex gap-2">
                      {features.map((_, index) => (
                        <button
                          key={index}
                          onClick={() => setActiveFeature(index)}
                          className={`w-2 h-2 rounded-full transition-all ${
                            index === activeFeature ? 'w-6 bg-primary' : 'bg-muted-foreground/30'
                          }`}
                          data-testid={`feature-indicator-${index}`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Content */}
                  <div className="p-4 min-h-[320px] relative">
                    {features.map((feature, index) => (
                      <motion.div
                        key={index}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ 
                          opacity: index === activeFeature ? 1 : 0,
                          x: index === activeFeature ? 0 : 20
                        }}
                        transition={{ duration: 0.4 }}
                        className={`absolute inset-6 ${index !== activeFeature ? 'pointer-events-none' : ''}`}
                      >
                        {index === 0 && (
                          <div className="space-y-4">
                            <div className="grid grid-cols-3 gap-2">
                              {[
                                { label: "Vagas Ativas", value: "127", change: "+12%", color: "primary" },
                                { label: "Candidatos", value: "2.4K", change: "+8%", color: "accent" },
                                { label: "Tempo Médio", value: "18d", change: "-35%", color: "green-500" }
                              ].map((stat, i) => (
                                <div key={i} className="p-3 rounded-xl bg-gradient-to-br from-muted/50 to-muted/30 border border-border/50">
                                  <div className="text-xs text-muted-foreground mb-1">{stat.label}</div>
                                  <div className={`text-xl font-bold ${stat.color === 'primary' ? 'text-primary' : stat.color === 'accent' ? 'text-accent' : 'text-green-500'}`}>
                                    {stat.value}
                                  </div>
                                  <div className="text-xs text-green-600 mt-0.5">{stat.change}</div>
                                </div>
                              ))}
                            </div>
                            <div className="h-32 rounded-xl bg-gradient-to-br from-muted/30 to-transparent border border-border/50 flex items-center justify-center relative overflow-hidden">
                              <div className="absolute inset-0 flex items-end justify-between px-4 pb-4">
                                {[65, 85, 45, 95, 70, 80, 55, 90, 75, 88, 60, 92].map((h, i) => (
                                  <div
                                    key={i}
                                    className="w-4 rounded-t-sm bg-gradient-to-t from-primary to-primary/60"
                                    style={{ height: `${h}%` }}
                                  />
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                        
                        {index === 1 && (
                          <div className="grid grid-cols-4 gap-2 h-full">
                            {["Triagem", "Entrevista", "Teste", "Aprovado"].map((stage, i) => (
                              <div key={i} className="bg-muted/30 rounded-xl p-3 border border-border/50">
                                <div className="text-xs font-medium text-muted-foreground mb-3 flex items-center justify-between">
                                  <span>{stage}</span>
                                  <Badge variant="secondary" className="text-[10px] px-1.5">{i + 2}</Badge>
                                </div>
                                <div className="space-y-2">
                                  {[...Array(Math.min(i + 2, 4))].map((_, j) => (
                                    <div 
                                      key={j} 
                                      className="bg-card rounded-lg p-2 text-xs border border-border/50 shadow-sm hover-elevate cursor-pointer"
                                    >
                                      <div className="font-medium truncate">Candidato {j + 1}</div>
                                      <div className="text-muted-foreground text-[10px] mt-0.5">Dev Senior</div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                        
                        {index === 2 && (
                          <div className="space-y-4">
                            <div className="flex items-center justify-between p-4 rounded-xl bg-muted/30 border border-border/50">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                                  <Workflow className="w-5 h-5 text-primary" />
                                </div>
                                <div>
                                  <div className="font-medium text-sm">Aprovação de Vaga</div>
                                  <div className="text-xs text-muted-foreground">3 aprovadores configurados</div>
                                </div>
                              </div>
                              <Badge className="bg-green-500/10 text-green-600 border-green-500/20">Ativo</Badge>
                            </div>
                            <div className="flex items-center gap-2 px-4">
                              {["RH", "Gestor", "Diretoria"].map((step, i) => (
                                <div key={i} className="flex-1 flex items-center">
                                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-medium ${
                                    i < 2 ? 'bg-green-500 text-white' : 'bg-muted text-muted-foreground'
                                  }`}>
                                    {i < 2 ? <CheckCircle2 className="w-4 h-4" /> : i + 1}
                                  </div>
                                  {i < 2 && <div className={`flex-1 h-0.5 mx-2 ${i < 1 ? 'bg-green-500' : 'bg-muted'}`} />}
                                </div>
                              ))}
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              {["Notificação Automática", "Escalonamento", "Logs de Auditoria", "SLA Configurável"].map((item, i) => (
                                <div key={i} className="flex items-center gap-2 p-3 rounded-lg bg-muted/30 border border-border/50">
                                  <CheckCircle2 className="w-4 h-4 text-green-500" />
                                  <span className="text-xs">{item}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </motion.div>
                    ))}
                  </div>

                  {/* Feature Label */}
                  <div className="px-6 py-4 border-t border-border/50 bg-muted/20">
                    <div className="flex items-center gap-3">
                      {(() => {
                        const Icon = features[activeFeature].icon;
                        return <Icon className="w-5 h-5 text-primary" />;
                      })()}
                      <div>
                        <div className="font-semibold text-sm">{features[activeFeature].title}</div>
                        <div className="text-xs text-muted-foreground">{features[activeFeature].description}</div>
                      </div>
                    </div>
                  </div>
                </Card>

                {/* Floating Elements */}
                <motion.div 
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.8, duration: 0.5 }}
                  className="absolute -left-8 top-20 hidden xl:block"
                >
                  <Card className="px-4 py-3 shadow-lg border-border/50 bg-card/90 backdrop-blur-sm">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-green-500/10 flex items-center justify-center">
                        <TrendingUp className="w-4 h-4 text-green-500" />
                      </div>
                      <div>
                        <div className="text-xs text-muted-foreground">Eficiência</div>
                        <div className="font-semibold text-green-600">+60%</div>
                      </div>
                    </div>
                  </Card>
                </motion.div>

                <motion.div 
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 1, duration: 0.5 }}
                  className="absolute -right-8 bottom-32 hidden xl:block"
                >
                  <Card className="px-4 py-3 shadow-lg border-border/50 bg-card/90 backdrop-blur-sm">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                        <Users2 className="w-4 h-4 text-primary" />
                      </div>
                      <div>
                        <div className="text-xs text-muted-foreground">Empresas</div>
                        <div className="font-semibold">500+</div>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              </div>
            </motion.div>
          </div>

          {/* Stats */}
          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={staggerContainer}
            className="mt-20 lg:mt-28 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8"
          >
            {[
              { icon: TrendingUp, value: "60%", label: "Redução no Tempo" },
              { icon: Users2, value: "2.5K+", label: "Vagas/Mês" },
              { icon: Award, value: "98%", label: "Satisfação" },
              { icon: Building2, value: "500+", label: "Empresas" }
            ].map((stat, i) => (
              <motion.div 
                key={i} 
                variants={fadeInUp}
                className="text-center p-6 rounded-2xl bg-card/50 backdrop-blur-sm border border-border/50"
                data-testid={`stat-${i}`}
              >
                <div className="w-12 h-12 mx-auto rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                  <stat.icon className="w-6 h-6 text-primary" />
                </div>
                <div className="text-3xl lg:text-4xl font-bold text-foreground">{stat.value}</div>
                <div className="text-sm text-muted-foreground mt-1">{stat.label}</div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>
      {/* Logos Section - Animated Carousel */}
      <section id="clientes" className="py-12 border-y border-border/50 bg-muted/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="text-center mb-8"
          >
            <p className="text-sm font-medium text-muted-foreground mb-2">Empresas que confiam na GoVagas</p>
            <h3 className="text-xl font-semibold text-foreground">
              Mais de <span className="text-primary">500+</span> empresas parceiras
            </h3>
          </motion.div>
          
          {/* Logo Carousel */}
          <motion.div 
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="flex justify-center items-center"
          >
            <LogoCarousel columnCount={4} logos={clientLogos} />
          </motion.div>
        </div>
      </section>
      {/* Solutions Section */}
      <section id="solucoes" className="py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeInUp}
            className="text-center max-w-3xl mx-auto mb-10"
          >
            <Badge variant="secondary" className="mb-4">
              <Layers className="w-4 h-4 mr-2" />
              Soluções Completas
            </Badge>
            <h2 className="text-3xl lg:text-5xl font-bold text-foreground mb-4">
              Tudo que seu RH precisa em uma{" "}
              <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                única plataforma
              </span>
            </h2>
            <p className="text-lg text-muted-foreground">
              Módulos integrados que trabalham juntos para transformar sua gestão de talentos
            </p>
          </motion.div>

          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={staggerContainer}
            className="grid md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {[
              {
                icon: Briefcase,
                title: "Gestão de Vagas",
                description: "Crie, publique e gerencie vagas com controle total sobre requisitos, níveis e status.",
                color: "from-blue-500 to-blue-600"
              },
              {
                icon: Target,
                title: "Pipeline Kanban",
                description: "Visualize e movimente candidatos pelo funil com sistema drag & drop intuitivo.",
                color: "from-purple-500 to-purple-600"
              },
              {
                icon: BarChart3,
                title: "Analytics & BI",
                description: "Dashboards executivos com KPIs, métricas e relatórios preditivos em tempo real.",
                color: "from-green-500 to-green-600"
              },
              {
                icon: Shield,
                title: "LGPD Compliance",
                description: "Sistema 100% adequado à LGPD com gestão de consentimentos e auditoria.",
                color: "from-orange-500 to-orange-600"
              },
              {
                icon: Building2,
                title: "Multi-Empresa",
                description: "Gerencie múltiplas empresas, filiais e centros de custo em uma plataforma.",
                color: "from-pink-500 to-pink-600"
              },
              {
                icon: Zap,
                title: "Integração Senior",
                description: "Sincronização automática e bidirecional com Senior HCM para dados atualizados.",
                color: "from-cyan-500 to-cyan-600"
              }
            ].map((solution, i) => (
              <motion.div key={i} variants={fadeInUp}>
                <Card className="p-6 h-full hover-elevate transition-all group border-border/50 hover:border-border">
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${solution.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform shadow-lg`}>
                    <solution.icon className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">{solution.title}</h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">{solution.description}</p>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>
      {/* Features Section */}
      <section id="recursos" className="py-16 lg:py-20 bg-muted/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeInUp}
            className="text-center max-w-3xl mx-auto mb-10"
          >
            <Badge variant="secondary" className="mb-4">
              <MousePointerClick className="w-4 h-4 mr-2" />
              Recursos Poderosos
            </Badge>
            <h2 className="text-3xl lg:text-5xl font-bold text-foreground mb-4">
              Ferramentas que fazem a{" "}
              <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                diferença
              </span>
            </h2>
            <p className="text-lg text-muted-foreground">
              Desenvolvidas para otimizar cada etapa do processo seletivo
            </p>
          </motion.div>

          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={staggerContainer}
            className="grid lg:grid-cols-2 gap-8"
          >
            {[
              {
                icon: LayoutDashboard,
                title: "Dashboard Executivo",
                description: "Visualize métricas em tempo real com gráficos interativos. Acompanhe vagas ativas, candidatos no pipeline e tempo médio de contratação.",
                features: ["Métricas em Tempo Real", "Gráficos Interativos", "Exportação de Relatórios"]
              },
              {
                icon: Workflow,
                title: "Workflows de Aprovação",
                description: "Configure fluxos de aprovação multinível com escalonamento automático, notificações e SLAs configuráveis por divisão.",
                features: ["Aprovação Multinível", "Escalonamento Automático", "Notificações Inteligentes"]
              },
              {
                icon: FileText,
                title: "Gestão Documental",
                description: "Centralize currículos, documentos e anexos com segurança. Upload seguro e organização automática de arquivos.",
                features: ["Upload Seguro", "Armazenamento Cloud", "Controle de Versões"]
              },
              {
                icon: Lock,
                title: "Controle de Acesso",
                description: "Sistema granular de permissões por papel, módulo e ação. Auditoria completa de todas as operações realizadas.",
                features: ["Permissões Granulares", "Papéis Customizados", "Logs de Auditoria"]
              }
            ].map((feature, i) => (
              <motion.div key={i} variants={fadeInUp}>
                <Card className="p-8 h-full hover-elevate transition-all border-border/50 hover:border-border">
                  <div className="flex items-start gap-5">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shrink-0 shadow-lg shadow-primary/20">
                      <feature.icon className="w-7 h-7 text-white" />
                    </div>
                    <div className="flex-1">
                      <h3 className="text-xl font-semibold mb-2">{feature.title}</h3>
                      <p className="text-muted-foreground mb-4 leading-relaxed">{feature.description}</p>
                      <div className="flex flex-wrap gap-2">
                        {feature.features.map((item, j) => (
                          <Badge key={j} variant="secondary" className="text-xs font-medium">
                            <CheckCircle2 className="w-3 h-3 mr-1.5 text-green-500" />
                            {item}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>
      {/* Clients Section */}
      <section id="clientes" className="py-24 lg:py-32 mt-[0px] mb-[0px] pt-[30px] pb-[30px]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeInUp}
            className="text-center max-w-3xl mx-auto mb-16"
          >
            <Badge variant="secondary" className="mb-4">
              <Globe className="w-4 h-4 mr-2" />
              Nossos Clientes
            </Badge>
            <h2 className="text-3xl lg:text-5xl font-bold text-foreground mb-4">
              Empresas que{" "}
              <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                transformaram seu RH
              </span>
            </h2>
            <p className="text-lg text-muted-foreground">
              Confiado por organizações de diversos setores e portes
            </p>
          </motion.div>

          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={staggerContainer}
            className="grid md:grid-cols-3 gap-8 mb-16"
          >
            {[
              { metric: "150+", label: "PMEs Atendidas", desc: "Soluções escaláveis para seu crescimento" },
              { metric: "50+", label: "Grandes Empresas", desc: "Robustez e segurança enterprise" },
              { metric: "12+", label: "Segmentos", desc: "Tecnologia, Saúde, Indústria e mais" }
            ].map((item, i) => (
              <motion.div key={i} variants={fadeInUp}>
                <Card className="p-8 text-center hover-elevate transition-all border-border/50 h-full">
                  <div className="text-5xl lg:text-6xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent mb-2">
                    {item.metric}
                  </div>
                  <div className="text-sm font-medium text-muted-foreground mb-2">{item.label}</div>
                  <p className="text-sm text-muted-foreground">{item.desc}</p>
                </Card>
              </motion.div>
            ))}
          </motion.div>

          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={scaleIn}
          >
            <Card className="p-10 lg:p-12 bg-gradient-to-br from-primary/5 via-transparent to-accent/5 border-border/50 relative overflow-hidden">
              <div className="absolute inset-0 bg-grid-white/5 [mask-image:radial-gradient(ellipse_at_center,white,transparent_75%)]" />
              <div className="relative text-center max-w-2xl mx-auto">
                <h3 className="text-2xl lg:text-3xl font-bold mb-4">Seja nosso próximo case de sucesso</h3>
                <p className="text-muted-foreground mb-8 text-lg">
                  Junte-se a centenas de empresas que já otimizaram seus processos de recrutamento e seleção
                </p>
                <Button 
                  size="lg"
                  onClick={() => setLocation("/login")}
                  data-testid="button-cta-start"
                  className="h-14 px-8 text-base font-semibold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xl shadow-primary/30 group"
                >
                  Começar Agora
                  <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
                </Button>
              </div>
            </Card>
          </motion.div>
        </div>
      </section>
      {/* CTA Section */}
      <section className="py-24 lg:py-32 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary via-primary to-accent" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.15),transparent_50%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_80%,rgba(0,0,0,0.15),transparent_50%)]" />
        
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            variants={fadeInUp}
            className="text-center"
          >
            <h2 className="text-3xl lg:text-5xl font-bold text-white mb-6">
              Pronto para transformar seu RH?
            </h2>
            <p className="text-xl text-white/90 mb-10 max-w-2xl mx-auto">
              Acesse a plataforma e descubra como podemos otimizar seus processos de recrutamento
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button 
                size="lg" 
                onClick={() => setLocation("/login")}
                data-testid="button-cta-access"
                className="h-14 px-10 text-base font-semibold bg-white hover:bg-white/90 text-primary shadow-xl group"
              >
                Acessar Agora
                <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
              </Button>
              <Button 
                size="lg" 
                variant="outline"
                onClick={() => scrollToSection("recursos")}
                className="h-14 px-10 text-base font-semibold border-white/30 hover:bg-white/10 text-[#065f88]"
              >
                Conhecer Recursos
              </Button>
            </div>
          </motion.div>
        </div>
      </section>
      {/* Footer */}
      <footer className="bg-gray-950 text-white py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-12 mb-12">
            <div className="md:col-span-2">
              <img src={logoImage} alt="GoVagas" className="h-16 w-auto object-contain mb-4 brightness-0 invert" />
              <p className="text-gray-400 max-w-md leading-relaxed">
                Plataforma enterprise para gestão completa do ciclo de talentos corporativos com tecnologia de ponta e compliance garantido.
              </p>
            </div>
            
            <div>
              <h3 className="font-semibold mb-4 text-white">Produto</h3>
              <ul className="space-y-3">
                {["Recursos", "Integrações", "Segurança", "Preços"].map((item, i) => (
                  <li key={i}>
                    <a href="#" className="text-gray-400 hover:text-white transition-colors text-sm">{item}</a>
                  </li>
                ))}
              </ul>
            </div>
            
            <div>
              <h3 className="font-semibold mb-4 text-white">Empresa</h3>
              <ul className="space-y-3">
                {["Sobre", "Blog", "Carreiras", "Contato"].map((item, i) => (
                  <li key={i}>
                    <a href="#" className="text-gray-400 hover:text-white transition-colors text-sm">{item}</a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          
          <div className="border-t border-gray-800 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-gray-500 text-sm">
              © 2025 Gente & Pessoas. Todos os direitos reservados.
            </p>
            <div className="flex gap-8 text-sm">
              {["Privacidade", "Termos", "LGPD"].map((item, i) => (
                <a key={i} href="#" className="text-gray-500 hover:text-white transition-colors">{item}</a>
              ))}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
