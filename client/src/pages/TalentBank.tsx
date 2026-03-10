import { Card, CardContent } from "@/components/ui/card";
import { Users, Clock } from "lucide-react";

export default function TalentBank() {
  return (
    <div className="flex items-center justify-center min-h-[70vh] p-6">
      <Card className="max-w-lg w-full text-center shadow-lg border-slate-200 dark:border-slate-700">
        <CardContent className="py-16 px-8 space-y-6">
          <div className="mx-auto w-20 h-20 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
            <Users className="w-10 h-10 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100" data-testid="text-coming-soon-title">
              Banco de Currículos
            </h1>
            <div className="flex items-center justify-center gap-2 text-amber-600 dark:text-amber-400">
              <Clock className="w-5 h-5" />
              <span className="text-lg font-semibold" data-testid="text-coming-soon-badge">Em Breve</span>
            </div>
          </div>
          <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed" data-testid="text-coming-soon-description">
            Estamos preparando uma experiência completa para gerenciamento do seu banco de talentos. 
            Em breve você poderá buscar, filtrar e gerenciar todos os currículos cadastrados de forma integrada.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
