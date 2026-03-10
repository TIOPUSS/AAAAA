import { storage } from "./storage";
import { db } from "./db";
import { jobStatuses } from "@shared/schema";
import { eq } from "drizzle-orm";
import type { Automation } from "@shared/schema";

interface AutomationContext {
  organizationId: string;
  jobId?: string;
  applicationId?: string;
  candidateId?: string;
  userId?: string;
  candidateName?: string;
  jobTitle?: string;
  stageName?: string;
  statusLabel?: string;
}

async function executeAction(auto: Automation, ctx: AutomationContext) {
  const action = auto.actionConfig as any;
  const actionType = auto.actionType;

  try {
    switch (actionType) {
      case "change_job_status": {
        if (action.jobStatusId && ctx.jobId) {
          const [targetStatus] = await db.select().from(jobStatuses).where(eq(jobStatuses.id, action.jobStatusId));
          if (targetStatus) {
            await storage.updateJob(ctx.jobId, { status: targetStatus.key });
            console.log(`🤖 [${auto.name}] Job ${ctx.jobId} status → ${targetStatus.key} (${targetStatus.label})`);
          } else {
            console.error(`🤖 [${auto.name}] Status não encontrado: ${action.jobStatusId}`);
          }
        }
        break;
      }
      case "move_to_kanban_stage": {
        if (action.kanbanStageId && ctx.applicationId) {
          await storage.updateApplication(ctx.applicationId, { kanbanStageId: action.kanbanStageId });
          console.log(`🤖 [${auto.name}] Application ${ctx.applicationId} → Kanban stage ${action.kanbanStageId}`);
        }
        break;
      }
      case "change_application_status": {
        if (action.applicationStatus && ctx.applicationId) {
          await storage.updateApplicationStatus(ctx.applicationId, action.applicationStatus);
          console.log(`🤖 [${auto.name}] Application ${ctx.applicationId} status → ${action.applicationStatus}`);
        }
        break;
      }
      case "publish_job": {
        if (ctx.jobId) {
          await storage.updateJob(ctx.jobId, { isPublished: true });
          console.log(`🤖 [${auto.name}] Job ${ctx.jobId} publicada`);
        }
        break;
      }
      case "unpublish_job": {
        if (ctx.jobId) {
          await storage.updateJob(ctx.jobId, { isPublished: false });
          console.log(`🤖 [${auto.name}] Job ${ctx.jobId} despublicada`);
        }
        break;
      }
      case "add_job_note": {
        if (action.noteText && ctx.jobId) {
          let noteText = action.noteText as string;
          noteText = noteText
            .replace(/\{candidato\}/g, ctx.candidateName || "")
            .replace(/\{vaga\}/g, ctx.jobTitle || "")
            .replace(/\{status\}/g, ctx.statusLabel || "")
            .replace(/\{etapa\}/g, ctx.stageName || "");
          const existingJob = await storage.getJob(ctx.jobId);
          if (existingJob) {
            const existingNotes = existingJob.notes || "";
            const timestamp = new Date().toLocaleString("pt-BR");
            const newNote = `${existingNotes}\n[${timestamp}] [Automação: ${auto.name}] ${noteText}`.trim();
            await storage.updateJob(ctx.jobId, { notes: newNote });
            console.log(`🤖 [${auto.name}] Nota adicionada à vaga ${ctx.jobId}`);
          }
        }
        break;
      }
      case "send_notification": {
        const recipient = action.notificationRecipient || "responsável";
        const subject = action.notificationSubject || "Notificação de automação";
        let body = (action.notificationBody || subject) as string;
        body = body
          .replace(/\{candidato\}/g, ctx.candidateName || "")
          .replace(/\{vaga\}/g, ctx.jobTitle || "")
          .replace(/\{status\}/g, ctx.statusLabel || "")
          .replace(/\{etapa\}/g, ctx.stageName || "");

        if (ctx.jobId) {
          const existingJob = await storage.getJob(ctx.jobId);
          if (existingJob) {
            const existingNotes = existingJob.notes || "";
            const timestamp = new Date().toLocaleString("pt-BR");
            const newNote = `${existingNotes}\n[${timestamp}] [Automação: ${auto.name}] 📩 Notificação para ${recipient}: ${subject} - ${body}`.trim();
            await storage.updateJob(ctx.jobId, { notes: newNote });
          }
        }
        console.log(`🤖 [${auto.name}] Notificação registrada: ${recipient} - ${subject}`);
        break;
      }
      default:
        console.log(`🤖 [${auto.name}] Ação desconhecida: ${actionType}`);
    }

    await storage.incrementAutomationExecution(auto.id);
  } catch (error) {
    console.error(`🤖 Erro ao executar automação "${auto.name}":`, error);
  }
}

function matchesTrigger(auto: Automation, triggerData: any): boolean {
  const trigger = auto.triggerConfig as any;

  switch (auto.triggerType) {
    case "kanban_stage_change":
      return trigger.kanbanStageId === triggerData.kanbanStageId;

    case "kanban_any_stage_change":
      return true;

    case "job_status_change":
      return trigger.jobStatusKey === triggerData.jobStatusKey;

    case "job_created":
      return true;

    case "job_positions_filled":
      return true;

    case "application_created":
      return true;

    case "application_status_change":
      return trigger.applicationStatus === triggerData.applicationStatus;

    case "candidate_created":
      return true;

    case "approval_completed":
      return true;

    case "approval_rejected":
      return true;

    case "interview_scheduled":
      return true;

    default:
      return false;
  }
}

export async function runAutomations(
  triggerType: string,
  triggerData: any,
  ctx: AutomationContext
) {
  if (!ctx.organizationId) return;

  try {
    const automations = await storage.getActiveAutomations(ctx.organizationId, triggerType);

    for (const auto of automations) {
      if (matchesTrigger(auto, triggerData)) {
        await executeAction(auto, ctx);
      }
    }
  } catch (error) {
    console.error(`Erro ao processar automações (${triggerType}):`, error);
  }
}
