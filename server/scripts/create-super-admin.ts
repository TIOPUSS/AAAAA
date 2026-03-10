import { db } from '../db';
import { users } from '@shared/schema';
import bcrypt from 'bcrypt';

async function createSuperAdmin() {
  try {
    const email = 'admin@govagas.com';
    const password = 'Admin@2024';
    const passwordHash = await bcrypt.hash(password, 10);

    const [superAdmin] = await db.insert(users).values({
      email: email,
      passwordHash: passwordHash,
      firstName: 'Super',
      lastName: 'Admin',
      role: 'admin',
      organizationId: null, // null = super admin (sem organização)
    }).returning();

    console.log('✅ Super Admin criado com sucesso!');
    console.log('📧 Email:', email);
    console.log('🔑 Senha:', password);
    console.log('👤 ID:', superAdmin.id);
    console.log('\n⚠️  IMPORTANTE: Guarde essas credenciais em local seguro!');
    console.log('💡 Após o primeiro login, altere a senha imediatamente.');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Erro ao criar super admin:', error);
    process.exit(1);
  }
}

createSuperAdmin();
