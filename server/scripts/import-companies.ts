import { db } from '../db';
import { companies } from '@shared/schema';
import { eq } from 'drizzle-orm';

async function importCompanies() {
  try {
    console.log('🏢 IMPORTANDO EMPRESAS DA SENIOR HCM\n');
    console.log('='.repeat(80) + '\n');

    // Get Senior integration settings
    const settings = await db.query.seniorIntegrationSettings.findFirst({
      where: (settings, { eq }) => eq(settings.isActive, true),
    });

    if (!settings) {
      console.error('❌ Integração Senior não está configurada ou ativa');
      process.exit(1);
    }

    console.log('✓ Configuração Senior encontrada');
    console.log(`  API URL: ${settings.apiUrl}\n`);

    // Query companies from Senior r030emp table
    console.log('📋 Buscando empresas da tabela r030emp...');
    
    const queryResponse = await fetch(`${settings.apiUrl}/query`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': settings.apiKey,
      },
      body: JSON.stringify({ 
        sqlText: 'SELECT numemp, nomemp FROM r030emp ORDER BY numemp' 
      }),
    });

    if (!queryResponse.ok) {
      throw new Error(`Query falhou: ${queryResponse.status} ${queryResponse.statusText}`);
    }

    const seniorCompanies = await queryResponse.json();

    if (!Array.isArray(seniorCompanies) || seniorCompanies.length === 0) {
      console.log('⚠️  Nenhuma empresa encontrada na tabela r030emp');
      return;
    }

    console.log(`✅ ${seniorCompanies.length} empresas encontradas na Senior\n`);

    // Get existing companies
    const existingCompanies = await db.select().from(companies);
    const existingMap = new Map<string, string>();
    
    existingCompanies.forEach(company => {
      if (company.seniorId) {
        existingMap.set(company.seniorId, company.id);
      }
    });

    console.log(`✓ ${existingCompanies.length} empresas existentes no banco\n`);

    let imported = 0;
    let updated = 0;
    let skipped = 0;
    let errors = 0;

    console.log('Importando empresas...\n');

    for (const seniorCompany of seniorCompanies) {
      try {
        // Validate required fields
        if (!seniorCompany.numemp || !seniorCompany.nomemp) {
          if (errors < 5) {
            console.log(`⚠ Pulando empresa sem dados completos:`, seniorCompany);
          }
          skipped++;
          continue;
        }

        const seniorId = seniorCompany.numemp.toString();
        const name = seniorCompany.nomemp.trim();

        // Check if company already exists by seniorId
        const existingId = existingMap.get(seniorId);

        if (existingId) {
          // Update existing company name if changed
          const existing = existingCompanies.find(c => c.id === existingId);
          if (existing && existing.name !== name) {
            await db.update(companies)
              .set({
                name: name,
                updatedAt: new Date(),
              })
              .where(eq(companies.id, existingId));
            
            console.log(`📝 Atualizado: ${seniorId} - ${name}`);
            updated++;
          } else {
            if (skipped < 10) {
              console.log(`⏭️  Já existe: ${seniorId} - ${name}`);
            }
            skipped++;
          }
        } else {
          // Insert new company
          await db.insert(companies).values({
            name: name,
            seniorId: seniorId,
            organizationId: null, // Global visibility
            importedFromSenior: true,
            lastSyncedAt: new Date(),
          });
          
          console.log(`✅ Inserido: ${seniorId} - ${name}`);
          imported++;
        }

        if ((imported + updated) % 10 === 0 && imported + updated > 0) {
          console.log(`  Processadas ${imported + updated} empresas...`);
        }

      } catch (error) {
        errors++;
        if (errors < 5) {
          console.error(`❌ Erro ao importar empresa ${seniorCompany.numemp}:`, error instanceof Error ? error.message : error);
        }
      }
    }

    console.log('\n' + '='.repeat(80));
    console.log('📊 RESUMO DA IMPORTAÇÃO:');
    console.log(`   ✅ Inseridas: ${imported}`);
    console.log(`   📝 Atualizadas: ${updated}`);
    console.log(`   ⏭️  Puladas: ${skipped}`);
    console.log(`   ❌ Erros: ${errors}`);
    console.log(`   📋 Total: ${seniorCompanies.length}`);
    console.log('='.repeat(80));

    process.exit(0);

  } catch (error) {
    console.error('\n❌ Erro fatal durante a importação:');
    console.error(error);
    process.exit(1);
  }
}

importCompanies();
