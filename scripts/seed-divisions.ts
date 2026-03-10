import { db } from "../server/db";
import { divisions } from "../shared/schema";
import { eq } from "drizzle-orm";

async function seedDivisions() {
  console.log("🏢 Criando divisões de exemplo...\n");

  const divisionsData = [
    { code: 1, name: "ADMINISTRATIVO" },
    { code: 2, name: "FACILITIES" },
    { code: 3, name: "INDUSTRIAL" },
    { code: 4, name: "LOGISTICA" },
    { code: 5, name: "MANUTENCAO" },
    { code: 6, name: "ENGENHARIA" },
    { code: 7, name: "MOBILIDADE" },
    { code: 8, name: "COMERCIAL" },
    { code: 9, name: "OPERACIONAL" },
    { code: 10, name: "FINANCEIRO" },
  ];

  let created = 0;
  let skipped = 0;

  for (const divisionData of divisionsData) {
    try {
      // Verificar se já existe
      const existing = await db.query.divisions.findFirst({
        where: eq(divisions.code, divisionData.code),
      });

      if (existing) {
        console.log(`⏭️  Já existe: ${divisionData.code} - ${divisionData.name}`);
        skipped++;
      } else {
        await db.insert(divisions).values({
          code: divisionData.code,
          name: divisionData.name,
          isActive: true,
        });
        console.log(`✅ Criado: ${divisionData.code} - ${divisionData.name}`);
        created++;
      }
    } catch (error) {
      console.error(`❌ Erro ao criar divisão ${divisionData.name}:`, error);
    }
  }

  console.log(`\n📊 Resumo:`);
  console.log(`   ✅ Criadas: ${created}`);
  console.log(`   ⏭️  Já existiam: ${skipped}`);
  console.log(`   📋 Total: ${divisionsData.length}\n`);
}

seedDivisions()
  .then(() => {
    console.log("✨ Divisões criadas com sucesso!");
    process.exit(0);
  })
  .catch((error) => {
    console.error("❌ Erro ao criar divisões:", error);
    process.exit(1);
  });
