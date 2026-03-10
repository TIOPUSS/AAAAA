import ExcelJS from "exceljs";
import { db } from "../server/db";
import { divisions, professions, jobStatuses, jobs } from "../shared/schema";
import { sql, eq, and } from "drizzle-orm";

const TELOS_ORG_ID = "ea411390-2cdd-42ba-8dca-f8a466f71e57";
const FEMSA_CLIENT_ID = "360535c9-3596-4c57-9429-39b83a62bc81";
const TELOS_COMPANY_ID = "99215070-70a2-47e4-826a-f7b6509a6dad";

function parseBRDate(dateStr: string | undefined): Date | null {
  if (!dateStr || typeof dateStr !== "string" || !dateStr.trim()) return null;
  const parts = dateStr.trim().split("/");
  if (parts.length !== 3) return null;
  const [day, month, year] = parts;
  const d = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
  return isNaN(d.getTime()) ? null : d;
}

function parseSalary(salaryStr: string | undefined): string | null {
  if (!salaryStr || typeof salaryStr !== "string") return null;
  const cleaned = salaryStr.replace(/[R$\s.]/g, "").replace(",", ".");
  const val = parseFloat(cleaned);
  return isNaN(val) ? null : val.toFixed(2);
}

function mapTerritorioToState(territorio: string): string {
  const map: Record<string, string> = {
    "SP INTERIOR/MS": "SP",
    "SP METROPOLE": "SP",
    "MG": "MG",
    "PR": "PR",
    "RS/SC": "RS",
  };
  return map[territorio] || "";
}

function mapOpeningReason(motivo: string): "substituicao" | "aumento_quadro" | null {
  if (!motivo) return null;
  const upper = motivo.toUpperCase();
  if (upper.includes("COBERTURA") || upper.includes("LICENCA") || upper.includes("EXPERIENCIA CRITICA")) {
    return "substituicao";
  }
  if (upper.includes("DIMENSIONAMENTO") || upper.includes("AUMENTO") || upper.includes("PLANO VERAO") || upper.includes("TRACOM")) {
    return "aumento_quadro";
  }
  return null;
}

async function importFEMSAJobs() {
  console.log("=== IMPORTAÇÃO FEMSA/COCA COLA → TELOS ===\n");

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile("attached_assets/Pasta1_1771979334849.xlsx");
  const worksheet = workbook.worksheets[0];
  const xlsxHeaders: string[] = [];
  const rows: any[] = [];
  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) {
      (row.values as any[]).slice(1).forEach((v: any) => xlsxHeaders.push(String(v ?? "")));
    } else {
      const rowObj: any = {};
      (row.values as any[]).slice(1).forEach((v: any, i: number) => {
        rowObj[xlsxHeaders[i]] = v ?? "";
      });
      rows.push(rowObj);
    }
  });
  console.log(`Linhas na planilha: ${rows.length}`);

  console.log("\n1. Criando Divisão FEMSA...");
  const [femsaDivision] = await db
    .insert(divisions)
    .values({
      organizationId: TELOS_ORG_ID,
      name: "FEMSA",
      code: 1,
      isActive: true,
      slaLimit: 14,
    })
    .returning();
  console.log(`   Divisão criada: ${femsaDivision.id} - ${femsaDivision.name}`);

  console.log("\n2. Criando Profissões...");
  const uniqueCargos = [...new Set(rows.map((r: any) => r["Cargo"]).filter(Boolean))] as string[];
  const professionMap = new Map<string, string>();
  for (const cargo of uniqueCargos) {
    const sindicato = rows.find((r: any) => r["Cargo"] === cargo && r["Sindicato"])?.["Sindicato"] || null;
    const [prof] = await db
      .insert(professions)
      .values({
        organizationId: TELOS_ORG_ID,
        name: cargo,
        category: "Operacional",
        union: sindicato,
        isActive: true,
      })
      .returning();
    professionMap.set(cargo, prof.id);
    console.log(`   ${cargo} → ${prof.id}`);
  }

  console.log("\n3. Criando Status de Vaga...");
  const statusDefs = [
    { key: "aberto", label: "Aberto", variant: "default", color: "#3B82F6", displayOrder: 1, isDefault: true, isFinal: false },
    { key: "em_recrutamento", label: "Em Recrutamento", variant: "secondary", color: "#F59E0B", displayOrder: 2, isDefault: false, isFinal: false },
    { key: "em_admissao", label: "Em Admissão", variant: "secondary", color: "#8B5CF6", displayOrder: 3, isDefault: false, isFinal: false },
    { key: "concluida", label: "Concluída", variant: "default", color: "#10B981", displayOrder: 4, isDefault: false, isFinal: true },
    { key: "cancelada", label: "Cancelada", variant: "destructive", color: "#EF4444", displayOrder: 5, isDefault: false, isFinal: true },
  ];
  const statusMap = new Map<string, string>();
  for (const s of statusDefs) {
    const [status] = await db
      .insert(jobStatuses)
      .values({
        organizationId: TELOS_ORG_ID,
        ...s,
      })
      .returning();
    statusMap.set(s.key, status.id);
    console.log(`   ${s.label} → ${status.id}`);
  }

  console.log("\n4. Importando Vagas...");
  let imported = 0;
  let errors = 0;
  let counter = 1;

  for (const row of rows) {
    try {
      const id = row["ID"];
      const cargo = row["Cargo"] || "";
      const estabelecimento = row["Estabelecimento"] || "";
      const motivo = row["Motivo"] || "";
      const tipo = row["Tipo"] || "";
      const acao = row["Ação"] || "";
      const territorio = row["Território"] || "";
      const diretoria = row["Diretoria"] || "";
      const centroResultado = row["Centro de Resultado"] || "";
      const gestorImediato = row["Gestor Imediato"] || "";
      const emailGestor = row["E-mail do Gestor Imediato"] || "";
      const nomeFuncCoberto = row["Nome Funcionário Coberto"] || "";
      const reFuncCoberto = row["RE Funcionário Coberto"] || "";
      const numPosicao = row["Número da Posição"] || "";
      const sindicato = row["Sindicato"] || "";
      const historico = row["Histórico"] || "";
      const nomeUnidOrg = row["Nome Unid. Org."] || "";
      const tipoPlanta = row["Tipo Planta"] || "";
      const observacoes = row["Observações"] || "";
      const gupyId = row["ID da Vaga da Gupy"] || "";
      const dataFim = row["Data Fim"] || "";

      const startDate = parseBRDate(row["Data de Início"]);
      const openingDate = parseBRDate(row["Data da Reposição"]) || parseBRDate(row["Data de Início"]);
      const terminationDate = parseBRDate(row["Data do Desligamento"]);
      const salaryMin = parseSalary(row["Salário"]);
      const bonus = parseSalary(row["Variável"]);

      const professionId = professionMap.get(cargo) || null;
      const state = mapTerritorioToState(territorio);
      const openingReason = mapOpeningReason(motivo);

      let status = "aberto";
      if (acao === "CANCELADA") {
        status = "cancelada";
      }

      const notesParts: string[] = [];
      if (gestorImediato) notesParts.push(`Gestor: ${gestorImediato} (${emailGestor})`);
      if (motivo) notesParts.push(`Motivo FEMSA: ${motivo}`);
      if (tipo) notesParts.push(`Tipo: ${tipo}`);
      if (acao) notesParts.push(`Ação: ${acao}`);
      if (dataFim) notesParts.push(`Data Fim Contrato: ${dataFim}`);
      if (tipoPlanta) notesParts.push(`Tipo Planta: ${tipoPlanta}`);
      if (historico) notesParts.push(`Histórico: ${historico}`);
      if (nomeUnidOrg) notesParts.push(`Unid. Org.: ${nomeUnidOrg}`);
      if (sindicato) notesParts.push(`Sindicato: ${sindicato}`);
      if (reFuncCoberto) notesParts.push(`RE Func. Coberto: ${reFuncCoberto}`);
      if (gupyId) notesParts.push(`ID Gupy: ${gupyId}`);
      if (observacoes) notesParts.push(`Obs: ${observacoes}`);

      const jobCode = `FEM${String(counter).padStart(3, "0")}`;
      counter++;

      await db.insert(jobs).values({
        organizationId: TELOS_ORG_ID,
        divisionId: femsaDivision.id,
        jobCode,
        professionId,
        title: cargo,
        description: `Vaga ${cargo} - ${estabelecimento} (FEMSA/Coca Cola)`,
        companyId: TELOS_COMPANY_ID,
        clientId: FEMSA_CLIENT_ID,
        department: diretoria,
        location: estabelecimento,
        city: estabelecimento,
        state,
        contractType: "temporario",
        openingDate: openingDate,
        startDate: startDate,
        openingReason,
        replacementEmployeeName: nomeFuncCoberto || null,
        terminationDate: terminationDate,
        workPosition: numPosicao || null,
        costCenterDescription: centroResultado || null,
        salaryMin: salaryMin,
        bonus: bonus,
        gender: "indiferente",
        vacancyQuantity: 1,
        status,
        notes: notesParts.join("\n"),
        externalSystemId: String(id),
        externalSystemName: "FEMSA",
      });

      imported++;
      if (imported % 10 === 0) {
        console.log(`   Importadas: ${imported}/${rows.length}`);
      }
    } catch (err: any) {
      errors++;
      console.error(`   ERRO na linha ${row["ID"]}: ${err.message}`);
    }
  }

  console.log(`\n=== IMPORTAÇÃO CONCLUÍDA ===`);
  console.log(`Total importadas: ${imported}`);
  console.log(`Erros: ${errors}`);
  console.log(`Divisão: FEMSA (${femsaDivision.id})`);
  console.log(`Profissões criadas: ${uniqueCargos.length}`);
  console.log(`Status criados: ${statusDefs.length}`);

  process.exit(0);
}

importFEMSAJobs().catch((err) => {
  console.error("Erro fatal:", err);
  process.exit(1);
});
