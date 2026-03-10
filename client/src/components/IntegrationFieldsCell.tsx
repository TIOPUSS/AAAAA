import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, X, ChevronDown, Loader2, Calendar } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

function formatDateBR(dateStr: string) {
  const d = new Date(dateStr);
  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

function dateToInput(dateStr: string) {
  const d = new Date(dateStr);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

interface IntegrationField {
  id: string;
  name: string;
  fieldType: string;
  color: string | null;
  displayOrder: number;
  isActive: boolean;
}

interface IntegrationValue {
  id: string;
  jobId: string;
  integrationFieldId: string;
  checkboxValue: boolean | null;
  textValue: string | null;
  dateValue: string | null;
}

interface IntegrationFieldsCellProps {
  jobId: string;
  fields: IntegrationField[];
  canToggle: boolean;
  integrationDone?: boolean;
  onToggleLegacy?: (jobId: string, current: boolean) => void;
}

function isFieldActive(field: IntegrationField, value?: IntegrationValue): boolean {
  if (!value) return false;
  if (field.fieldType === 'date') return !!value.dateValue;
  return value.checkboxValue === true;
}

function getFieldLabel(field: IntegrationField, value?: IntegrationValue): string {
  if (field.fieldType === 'date' && value?.dateValue) {
    return `${field.name} ${formatDateBR(value.dateValue)}`;
  }
  return field.name;
}

export default function IntegrationFieldsCell({ jobId, fields, canToggle, integrationDone, onToggleLegacy }: IntegrationFieldsCellProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [datePickerFieldId, setDatePickerFieldId] = useState<string | null>(null);
  const [dateInput, setDateInput] = useState("");
  const activeFields = fields.filter(f => f.isActive).sort((a, b) => a.displayOrder - b.displayOrder);

  const { data: values = [] } = useQuery<IntegrationValue[]>({
    queryKey: ["/api/jobs", jobId, "integration-values"],
    queryFn: async () => {
      const res = await fetch(`/api/jobs/${jobId}/integration-values`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed');
      return res.json();
    },
    enabled: activeFields.length > 0,
    staleTime: 5000,
  });

  const saveDateMutation = useMutation({
    mutationFn: async ({ fieldId, dateValue }: { fieldId: string; dateValue: string | null }) => {
      if (dateValue) {
        for (const f of activeFields) {
          if (f.id === fieldId) continue;
          const val = values.find(v => v.integrationFieldId === f.id);
          if (f.fieldType === 'date' && val?.dateValue) {
            await fetch(`/api/jobs/${jobId}/integration-values/${f.id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ dateValue: null }),
              credentials: 'include',
            });
          } else if (f.fieldType !== 'date' && val?.checkboxValue) {
            await fetch(`/api/jobs/${jobId}/integration-values/${f.id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ checkboxValue: false }),
              credentials: 'include',
            });
          }
        }
      }
      const res = await fetch(`/api/jobs/${jobId}/integration-values/${fieldId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dateValue }),
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed');
      return res.json();
    },
    onSuccess: async () => {
      await queryClient.refetchQueries({ queryKey: ["/api/jobs", jobId, "integration-values"] });
      setDatePickerFieldId(null);
      setDateInput("");
    },
  });

  const selectMutation = useMutation({
    mutationFn: async ({ fieldId, activate }: { fieldId: string; activate: boolean }) => {
      if (activate) {
        for (const f of activeFields) {
          if (f.id === fieldId) continue;
          const val = values.find(v => v.integrationFieldId === f.id);
          if (f.fieldType === 'date' && val?.dateValue) {
            await fetch(`/api/jobs/${jobId}/integration-values/${f.id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ dateValue: null }),
              credentials: 'include',
            });
          } else if (f.fieldType !== 'date' && val?.checkboxValue) {
            await fetch(`/api/jobs/${jobId}/integration-values/${f.id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ checkboxValue: false }),
              credentials: 'include',
            });
          }
        }
        const res = await fetch(`/api/jobs/${jobId}/integration-values/${fieldId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ checkboxValue: true }),
          credentials: 'include',
        });
        if (!res.ok) throw new Error('Failed');
        return res.json();
      } else {
        const res = await fetch(`/api/jobs/${jobId}/integration-values/${fieldId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ checkboxValue: false }),
          credentials: 'include',
        });
        if (!res.ok) throw new Error('Failed');
        return res.json();
      }
    },
    onSuccess: async () => {
      await queryClient.refetchQueries({ queryKey: ["/api/jobs", jobId, "integration-values"] });
    },
  });

  if (activeFields.length === 0) {
    return (
      <TooltipProvider delayDuration={100}>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={() => canToggle && onToggleLegacy?.(jobId, !!integrationDone)}
              disabled={!canToggle}
              className={`
                inline-flex items-center justify-center h-7 w-7 rounded-full transition-all
                ${!canToggle ? 'cursor-not-allowed opacity-50' : ''}
                ${integrationDone 
                  ? 'bg-green-100 dark:bg-green-950 text-green-600 dark:text-green-400 hover:bg-green-200 dark:hover:bg-green-900' 
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700'}
              `}
              data-testid={`button-integration-toggle-${jobId}`}
            >
              {integrationDone ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
            </button>
          </TooltipTrigger>
          <TooltipContent side="top">
            <p>{!canToggle ? 'Sem permissão' : (integrationDone ? 'Integração realizada' : 'Marcar integração')}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  const valuesMap = new Map(values.map(v => [v.integrationFieldId, v]));

  const currentField = activeFields.find(f => {
    const val = valuesMap.get(f.id);
    if (f.fieldType === 'date') return !!val?.dateValue;
    return val?.checkboxValue === true;
  });

  let statusLabel = 'Pendente';
  let statusColor = '#94a3b8';
  let hasStatus = false;

  if (currentField) {
    if (currentField.fieldType === 'date') {
      const val = valuesMap.get(currentField.id);
      statusLabel = formatDateBR(val!.dateValue!);
    } else {
      statusLabel = currentField.name;
    }
    statusColor = currentField.color || '#3B82F6';
    hasStatus = true;
  }

  const isLastStep = currentField ? activeFields.indexOf(currentField) === activeFields.length - 1 : false;

  return (
    <Popover open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setDatePickerFieldId(null); setDateInput(""); } }}>
      <PopoverTrigger asChild>
        <button
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all hover:shadow-md cursor-pointer min-w-[100px]"
          style={{
            backgroundColor: hasStatus ? statusColor : 'transparent',
            borderWidth: '2px',
            borderStyle: 'solid',
            borderColor: statusColor,
            color: hasStatus ? 'white' : statusColor,
          }}
          data-testid={`button-integration-status-${jobId}`}
        >
          {isLastStep ? (
            <Check className="h-3.5 w-3.5 shrink-0" />
          ) : hasStatus ? (
            <div className="h-2 w-2 rounded-full bg-white shrink-0 animate-pulse" />
          ) : null}
          <span className="truncate max-w-[90px]">{statusLabel}</span>
          <ChevronDown className="h-3 w-3 shrink-0" style={{ opacity: 0.6 }} />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0" align="start">
        <div className="px-3 py-2 border-b bg-slate-50 dark:bg-slate-900">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">Status da Integração</p>
        </div>
        <div className="py-1">
          {activeFields.map((field) => {
            const value = valuesMap.get(field.id);
            const color = field.color || '#3B82F6';

            if (field.fieldType === 'date') {
              const hasDate = !!value?.dateValue;
              const showPicker = datePickerFieldId === field.id;

              return (
                <div key={field.id}>
                  <button
                    disabled={!canToggle}
                    onClick={() => {
                      if (showPicker) {
                        setDatePickerFieldId(null);
                        setDateInput("");
                      } else {
                        setDatePickerFieldId(field.id);
                        setDateInput(value?.dateValue ? dateToInput(value.dateValue) : new Date().toISOString().split('T')[0]);
                      }
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors hover:bg-slate-50 dark:hover:bg-slate-800 ${hasDate ? 'font-medium' : ''}`}
                    data-testid={`select-date-step-${field.id}-${jobId}`}
                  >
                    <Calendar className="h-3.5 w-3.5 shrink-0" style={{ color }} />
                    <span className={hasDate ? '' : 'text-muted-foreground'}>{field.name}</span>
                    {hasDate ? (
                      <span className="ml-auto text-xs font-medium px-1.5 py-0.5 rounded text-white shrink-0" style={{ backgroundColor: color }}>
                        {formatDateBR(value!.dateValue!)}
                      </span>
                    ) : (
                      <span className="ml-auto text-[10px] text-muted-foreground shrink-0">Selecionar</span>
                    )}
                  </button>
                  {showPicker && (
                    <div className="px-3 pb-2 flex items-center gap-1.5">
                      <Input
                        type="date"
                        value={dateInput}
                        onChange={(e) => setDateInput(e.target.value)}
                        className="text-xs h-8 flex-1"
                        autoFocus
                        data-testid={`input-date-${field.id}-${jobId}`}
                      />
                      <Button
                        size="sm"
                        className="h-8 text-xs px-2.5"
                        style={{ backgroundColor: color }}
                        disabled={!dateInput || saveDateMutation.isPending}
                        onClick={() => saveDateMutation.mutate({ fieldId: field.id, dateValue: dateInput })}
                        data-testid={`save-date-${field.id}-${jobId}`}
                      >
                        {saveDateMutation.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                      </Button>
                      {hasDate && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 text-xs px-2 text-red-500 hover:text-red-600"
                          disabled={saveDateMutation.isPending}
                          onClick={() => saveDateMutation.mutate({ fieldId: field.id, dateValue: null })}
                          data-testid={`clear-date-${field.id}-${jobId}`}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              );
            }

            const isSelected = currentField?.id === field.id;

            return (
              <button
                key={field.id}
                disabled={!canToggle || selectMutation.isPending}
                onClick={() => selectMutation.mutate({ fieldId: field.id, activate: !isSelected })}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors hover:bg-slate-50 dark:hover:bg-slate-800 ${isSelected ? 'font-medium' : ''}`}
                data-testid={`select-step-${field.id}-${jobId}`}
              >
                <div
                  className="h-3 w-3 rounded-full shrink-0 border-2"
                  style={{
                    borderColor: color,
                    backgroundColor: isSelected ? color : 'transparent',
                  }}
                />
                <span className={isSelected ? '' : 'text-muted-foreground'}>{field.name}</span>
                {isSelected && selectMutation.isPending ? (
                  <Loader2 className="h-3 w-3 animate-spin ml-auto shrink-0 text-muted-foreground" />
                ) : isSelected ? (
                  <Check className="h-3.5 w-3.5 ml-auto shrink-0" style={{ color }} />
                ) : null}
              </button>
            );
          })}
          {currentField && (
            <button
              disabled={!canToggle || selectMutation.isPending}
              onClick={() => selectMutation.mutate({ fieldId: currentField.id, activate: false })}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 border-t"
              data-testid={`clear-status-${jobId}`}
            >
              <X className="h-3 w-3 shrink-0" />
              <span>Limpar status</span>
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
