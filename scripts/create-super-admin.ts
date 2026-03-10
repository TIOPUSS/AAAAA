import { db } from "../server/db";
import { users } from "../shared/schema";
import bcrypt from "bcrypt";
import { sql } from "drizzle-orm";

async function createSuperAdmin() {
  console.log("🔐 Creating Super Admin user...\n");

  const email = "admin@sistema.com";
  const password = "admin123"; // Default password - CHANGE THIS IN PRODUCTION!
  
  // Check if super admin already exists
  const [existingUser] = await db
    .select()
    .from(users)
    .where(sql`${users.email} = ${email}`)
    .limit(1);

  if (existingUser) {
    console.log(`⚠️  Super Admin user already exists: ${email}`);
    console.log(`✅ User ID: ${existingUser.id}`);
    console.log(`✅ Role: ${existingUser.role}`);
    return;
  }

  // Hash password
  const passwordHash = await bcrypt.hash(password, 10);

  // Create super admin user
  const [newUser] = await db.insert(users).values({
    email: email,
    passwordHash: passwordHash,
    firstName: "Super",
    lastName: "Admin",
    role: "super_admin",
    organizationId: null, // Master admin has no organization
  }).returning();

  console.log("✅ Super Admin user created successfully!");
  console.log(`📧 Email: ${email}`);
  console.log(`🔑 Password: ${password}`);
  console.log(`👤 Name: ${newUser.firstName} ${newUser.lastName}`);
  console.log(`🆔 User ID: ${newUser.id}`);
  console.log(`\n⚠️  IMPORTANT: Change the password after first login!\n`);
}

createSuperAdmin()
  .then(() => {
    console.log("✨ Super Admin creation completed!");
    process.exit(0);
  })
  .catch((error) => {
    console.error("❌ Error creating Super Admin:", error);
    process.exit(1);
  });
