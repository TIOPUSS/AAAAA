/**
 * Email Templates for Job Status Change Notifications
 */

import { LOGO_BASE64 } from './logoBase64';
import { getBaseUrl } from './baseUrl';

interface JobStatusEmailData {
  jobCode: string;
  jobTitle: string;
  companyName: string;
  location?: string;
  previousStatus: string;
  newStatus: string;
  statusColor?: string;
  changedBy: string;
  changedAt: Date;
  recruiterName?: string;
  creatorName?: string;
  jobType?: string;
  contractType?: string;
  salaryRange?: string;
  baseUrl?: string;
}

export function generateStatusChangeEmail(data: JobStatusEmailData): string {
  const formattedDate = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo',
  }).format(data.changedAt);

  return `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Alteração de Status - ${data.jobCode}</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      background-color: #f5f5f5;
      line-height: 1.6;
    }
    .container {
      max-width: 600px;
      margin: 0 auto;
      background-color: #ffffff;
    }
    .header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      padding: 40px 30px;
      text-align: center;
      color: white;
    }
    .header h1 {
      margin: 0;
      font-size: 28px;
      font-weight: 600;
    }
    .header p {
      margin: 10px 0 0 0;
      font-size: 16px;
      opacity: 0.9;
    }
    .content {
      padding: 40px 30px;
    }
    .status-change-box {
      background-color: #f8f9fa;
      border-left: 4px solid #667eea;
      padding: 20px;
      margin: 25px 0;
      border-radius: 4px;
    }
    .status-badge {
      display: inline-block;
      padding: 6px 16px;
      border-radius: 20px;
      font-size: 14px;
      font-weight: 600;
      margin: 5px 5px 5px 0;
    }
    .status-from {
      background-color: #e9ecef;
      color: #495057;
    }
    .status-to {
      background-color: ${data.statusColor || '#667eea'};
      color: white;
    }
    .arrow {
      display: inline-block;
      margin: 0 10px;
      color: #6c757d;
      font-size: 18px;
    }
    .info-grid {
      display: table;
      width: 100%;
      margin: 25px 0;
    }
    .info-row {
      display: table-row;
    }
    .info-label {
      display: table-cell;
      padding: 12px 15px 12px 0;
      font-weight: 600;
      color: #495057;
      width: 40%;
      vertical-align: top;
    }
    .info-value {
      display: table-cell;
      padding: 12px 0;
      color: #212529;
      vertical-align: top;
    }
    .divider {
      height: 1px;
      background-color: #dee2e6;
      margin: 25px 0;
    }
    .footer {
      background-color: #f8f9fa;
      padding: 30px;
      text-align: center;
      color: #6c757d;
      font-size: 14px;
    }
    .footer p {
      margin: 5px 0;
    }
    .button {
      display: inline-block;
      padding: 12px 30px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      text-decoration: none;
      border-radius: 25px;
      font-weight: 600;
      margin: 20px 0;
    }
    .alert-box {
      background-color: #fff3cd;
      border-left: 4px solid #ffc107;
      padding: 15px;
      margin: 20px 0;
      border-radius: 4px;
      color: #856404;
    }
    @media only screen and (max-width: 600px) {
      .header h1 {
        font-size: 24px;
      }
      .content {
        padding: 30px 20px;
      }
      .info-label,
      .info-value {
        display: block;
        width: 100%;
        padding: 8px 0;
      }
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- Logo Header -->
    <div style="background-color: #ffffff; padding: 25px 30px; text-align: center; border-bottom: 1px solid #e5e7eb;">
      <img src="${LOGO_BASE64}" alt="GoVagas" style="max-height: 60px; max-width: 200px;" />
    </div>
    <!-- Header -->
    <div class="header">
      <h1>🔔 Alteração de Status</h1>
      <p>Sistema de Gestão de Vagas - VagasPro</p>
    </div>

    <!-- Content -->
    <div class="content">
      <p style="font-size: 16px; color: #212529; margin-top: 0;">
        Olá! 👋
      </p>
      <p style="font-size: 16px; color: #212529;">
        Uma vaga que você está acompanhando teve seu status alterado. Confira os detalhes abaixo:
      </p>

      <!-- Status Change Box -->
      <div class="status-change-box">
        <p style="margin: 0 0 15px 0; font-weight: 600; color: #495057; font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px;">
          Mudança de Status
        </p>
        <div style="text-align: center;">
          <span class="status-badge status-from">${data.previousStatus}</span>
          <span class="arrow">→</span>
          <span class="status-badge status-to">${data.newStatus}</span>
        </div>
      </div>

      <!-- Job Information -->
      <h2 style="color: #212529; font-size: 20px; margin: 30px 0 20px 0; border-bottom: 2px solid #667eea; padding-bottom: 10px;">
        📋 Informações da Vaga
      </h2>

      <div class="info-grid">
        <div class="info-row">
          <div class="info-label">Código da Vaga:</div>
          <div class="info-value"><strong>${data.jobCode}</strong></div>
        </div>
        <div class="info-row">
          <div class="info-label">Profissão:</div>
          <div class="info-value">${data.jobTitle}</div>
        </div>
        <div class="info-row">
          <div class="info-label">Empresa:</div>
          <div class="info-value">${data.companyName}</div>
        </div>
        ${data.location ? `
        <div class="info-row">
          <div class="info-label">Localização:</div>
          <div class="info-value">${data.location}</div>
        </div>
        ` : ''}
        ${data.contractType ? `
        <div class="info-row">
          <div class="info-label">Tipo de Contrato:</div>
          <div class="info-value">${data.contractType.toUpperCase()}</div>
        </div>
        ` : ''}
        ${data.salaryRange ? `
        <div class="info-row">
          <div class="info-label">Faixa Salarial:</div>
          <div class="info-value">${data.salaryRange}</div>
        </div>
        ` : ''}
      </div>

      <div class="divider"></div>

      <!-- Change Details -->
      <div class="info-grid">
        <div class="info-row">
          <div class="info-label">Alterado por:</div>
          <div class="info-value">${data.changedBy}</div>
        </div>
        <div class="info-row">
          <div class="info-label">Data/Hora:</div>
          <div class="info-value">${formattedDate}</div>
        </div>
        ${data.recruiterName ? `
        <div class="info-row">
          <div class="info-label">Recrutador:</div>
          <div class="info-value">${data.recruiterName}</div>
        </div>
        ` : ''}
        ${data.creatorName ? `
        <div class="info-row">
          <div class="info-label">Gestor:</div>
          <div class="info-value">${data.creatorName}</div>
        </div>
        ` : ''}
      </div>

      <!-- Call to Action -->
      <div style="text-align: center; margin: 35px 0;">
        <a href="${getBaseUrl()}" class="button">
          Ver Vaga no Sistema
        </a>
      </div>

      <div class="alert-box">
        <strong>💡 Dica:</strong> Você está recebendo este email porque as notificações estão ativadas para mudanças para o status "<strong>${data.newStatus}</strong>". 
        Para gerenciar suas preferências de notificação, acesse Configurações > Notificações no sistema.
      </div>
    </div>

    <!-- Footer -->
    <div class="footer">
      <p><strong>VagasPro - Sistema de Gestão de Vagas</strong></p>
      <p>Gente&Pessoas | Gestão de Talentos</p>
      <p style="font-size: 12px; margin-top: 15px;">
        Este é um email automático. Por favor, não responda.
      </p>
    </div>
  </div>
</body>
</html>
  `.trim();
}

export function generateTestEmail(): string {
  return generateStatusChangeEmail({
    jobCode: 'VAGA-2024-001',
    jobTitle: 'Desenvolvedor Full Stack',
    companyName: 'Tech Solutions LTDA',
    location: 'São Paulo - SP',
    previousStatus: 'Nova Vaga',
    newStatus: 'Em Recrutamento',
    statusColor: '#10b981',
    changedBy: 'João Silva',
    changedAt: new Date(),
    recruiterName: 'Maria Santos',
    creatorName: 'Pedro Oliveira',
    contractType: 'clt',
    salaryRange: 'R$ 8.000,00 - R$ 12.000,00',
  });
}

interface ApprovalEmailData {
  jobCode: string;
  jobTitle: string;
  companyName: string;
  location?: string;
  stepName: string;
  stepOrder: number;
  totalSteps: number;
  createdBy: string;
  createdAt: Date;
  recruiterName?: string;
  contractType?: string;
  salaryRange?: string;
  approverName: string;
  baseUrl: string;
}

export function generateApprovalRequestEmail(data: ApprovalEmailData): string {
  const formattedDate = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo',
  }).format(data.createdAt);

  return `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Aprovação Pendente - ${data.jobCode}</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5; line-height: 1.6;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5; padding: 20px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width: 600px; background-color: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
          
          <!-- Logo Header -->
          <tr>
            <td style="background-color: #ffffff; padding: 25px 30px; text-align: center; border-bottom: 1px solid #e5e7eb;">
              <img src="${LOGO_BASE64}" alt="GoVagas" style="max-height: 60px; max-width: 200px;" />
            </td>
          </tr>

          <!-- Title Header -->
          <tr>
            <td style="background-color: #f59e0b; padding: 30px; text-align: center;">
              <p style="margin: 0; font-size: 40px; line-height: 1;">⏳</p>
              <h1 style="margin: 15px 0 0 0; font-size: 24px; font-weight: 600; color: #ffffff;">Aprovação Pendente</h1>
              <p style="margin: 8px 0 0 0; font-size: 14px; color: #ffffff;">Uma nova vaga aguarda sua aprovação</p>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding: 35px 30px;">
              <p style="font-size: 16px; color: #1f2937; margin: 0 0 15px 0;">Olá, <strong>${data.approverName}</strong>!</p>
              
              <p style="font-size: 15px; color: #4b5563; margin: 0 0 25px 0;">Uma nova vaga foi criada e requer sua aprovação. Por favor, revise os detalhes abaixo e acesse o sistema para aprovar ou rejeitar.</p>

              <!-- Approval Step Box -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom: 25px;">
                <tr>
                  <td style="background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px 20px; border-radius: 0 8px 8px 0;">
                    <span style="display: inline-block; padding: 6px 14px; border-radius: 20px; font-size: 13px; font-weight: 600; background-color: #f59e0b; color: #ffffff;">Etapa ${data.stepOrder} de ${data.totalSteps}: ${data.stepName}</span>
                    <p style="margin: 12px 0 0 0; font-size: 14px; color: #92400e;">Esta vaga está aguardando sua aprovação nesta etapa do workflow.</p>
                  </td>
                </tr>
              </table>

              <!-- Job Card -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom: 25px;">
                <tr>
                  <td style="background-color: #f8f9fa; border-radius: 8px; padding: 20px;">
                    <p style="margin: 0 0 5px 0; font-size: 18px; font-weight: 600; color: #1f2937;">${data.jobTitle}</p>
                    <p style="margin: 0; font-size: 14px; color: #6b7280;">${data.jobCode}</p>
                  </td>
                </tr>
              </table>

              <!-- Info Table -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom: 30px;">
                <tr>
                  <td style="padding: 12px 0; border-bottom: 1px solid #e5e7eb; color: #6b7280; font-size: 14px; width: 40%;">Empresa</td>
                  <td style="padding: 12px 0; border-bottom: 1px solid #e5e7eb; color: #1f2937; font-weight: 500; font-size: 14px;">${data.companyName}</td>
                </tr>
                ${data.location ? `
                <tr>
                  <td style="padding: 12px 0; border-bottom: 1px solid #e5e7eb; color: #6b7280; font-size: 14px;">Localização</td>
                  <td style="padding: 12px 0; border-bottom: 1px solid #e5e7eb; color: #1f2937; font-weight: 500; font-size: 14px;">${data.location}</td>
                </tr>
                ` : ''}
                ${data.contractType ? `
                <tr>
                  <td style="padding: 12px 0; border-bottom: 1px solid #e5e7eb; color: #6b7280; font-size: 14px;">Tipo de Contrato</td>
                  <td style="padding: 12px 0; border-bottom: 1px solid #e5e7eb; color: #1f2937; font-weight: 500; font-size: 14px;">${data.contractType}</td>
                </tr>
                ` : ''}
                ${data.salaryRange ? `
                <tr>
                  <td style="padding: 12px 0; border-bottom: 1px solid #e5e7eb; color: #6b7280; font-size: 14px;">Faixa Salarial</td>
                  <td style="padding: 12px 0; border-bottom: 1px solid #e5e7eb; color: #d97706; font-weight: 600; font-size: 14px;">${data.salaryRange}</td>
                </tr>
                ` : ''}
                <tr>
                  <td style="padding: 12px 0; border-bottom: 1px solid #e5e7eb; color: #6b7280; font-size: 14px;">Criado por</td>
                  <td style="padding: 12px 0; border-bottom: 1px solid #e5e7eb; color: #1f2937; font-weight: 500; font-size: 14px;">${data.createdBy}</td>
                </tr>
                <tr>
                  <td style="padding: 12px 0; border-bottom: 1px solid #e5e7eb; color: #6b7280; font-size: 14px;">Data de Criação</td>
                  <td style="padding: 12px 0; border-bottom: 1px solid #e5e7eb; color: #1f2937; font-weight: 500; font-size: 14px;">${formattedDate}</td>
                </tr>
                ${data.recruiterName ? `
                <tr>
                  <td style="padding: 12px 0; color: #6b7280; font-size: 14px;">Recrutador</td>
                  <td style="padding: 12px 0; color: #1f2937; font-weight: 500; font-size: 14px;">${data.recruiterName}</td>
                </tr>
                ` : ''}
              </table>

              <!-- CTA Button -->
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center" style="padding: 10px 0 30px 0;">
                    <a href="${data.baseUrl}/approvals" style="display: inline-block; padding: 14px 35px; background-color: #f59e0b; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 16px;">
                      Acessar Sistema para Aprovar
                    </a>
                  </td>
                </tr>
              </table>

              <!-- Link Text -->
              <p style="font-size: 13px; color: #6b7280; text-align: center; margin: 0 0 25px 0;">
                Ou acesse diretamente: <a href="${data.baseUrl}/approvals" style="color: #f59e0b; text-decoration: underline;">${data.baseUrl}/approvals</a>
              </p>

              <!-- Alert Box -->
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="background-color: #fef3c7; border: 1px solid #fcd34d; border-radius: 6px; padding: 15px;">
                    <p style="margin: 0; font-size: 14px; color: #92400e;"><strong>⚠️ Importante:</strong> Esta vaga não poderá ser publicada até que todas as etapas de aprovação sejam concluídas. Por favor, revise e tome uma ação o mais breve possível.</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #1f2937; padding: 25px 30px; text-align: center;">
              <p style="margin: 0 0 5px 0; font-size: 14px; font-weight: 600; color: #ffffff;">VagasPro - Sistema de Gestão de Vagas</p>
              <p style="margin: 0 0 15px 0; font-size: 13px; color: #9ca3af;">Gente&Pessoas | Gestão de Talentos</p>
              <p style="margin: 0; font-size: 11px; color: #6b7280;">
                Este é um email automático. Por favor, não responda.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}
