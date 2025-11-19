import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { config } from 'dotenv';

// Load environment variables from backend .env FIRST
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const envPath = join(__dirname, '../../../../apps/backend/.env');

// Load env before any other imports
const envResult = config({ path: envPath });
if (envResult.error) {
  console.warn(`⚠️  Warning: Could not load .env from ${envPath}`);
  console.warn('   Trying parent directory...');
  config({ path: join(__dirname, '../../../../.env') });
}

// Verify DATABASE_URL is loaded
if (!process.env.DATABASE_URL) {
  console.error('❌ DATABASE_URL not found in environment variables');
  console.error('   Please ensure .env file exists in apps/backend/');
  process.exit(1);
}

import { AppDataSource } from '../data-source.js';

/**
 * SuperAdmin Seeder
 *
 * Creates a default superadmin user for initial platform setup.
 * This seeder is idempotent - safe to run multiple times.
 */

const SUPERADMIN_CONFIG = {
  email: 'superadmin@sai.com',
  password: 'SuperAdmin@123',
  role: 'admin',
  firstName: 'Super',
  lastName: 'Admin',
};

async function seedSuperAdmin() {
  let dataSource: DataSource | null = null;

  try {
    console.log('🌱 Starting SuperAdmin Seeder...\n');

    // Initialize database connection
    dataSource = AppDataSource;
    if (!dataSource.isInitialized) {
      await dataSource.initialize();
      console.log('✅ Database connection established');
    }

    // Check if superadmin already exists
    const existingAdmin = await dataSource.query(
      `SELECT id, email, role FROM auth WHERE email = $1`,
      [SUPERADMIN_CONFIG.email],
    );

    if (existingAdmin && existingAdmin.length > 0) {
      console.log('⚠️  SuperAdmin already exists!');
      console.log(`   Email: ${existingAdmin[0].email}`);
      console.log(`   Role: ${existingAdmin[0].role}`);
      console.log(`   ID: ${existingAdmin[0].id}\n`);
      console.log('✅ Seeder completed (no changes made)\n');
      return;
    }

    // Hash the password
    console.log('🔐 Hashing password...');
    const passwordHash = await bcrypt.hash(SUPERADMIN_CONFIG.password, 12);

    // Create superadmin user
    console.log('👤 Creating superadmin user...');
    const result = await dataSource.query(
      `
      INSERT INTO auth (
        email, 
        password_hash, 
        role, 
        is_verified,
        first_name,
        last_name,
        created_at,
        updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
      RETURNING id, email, role, is_verified, first_name, last_name
      `,
      [
        SUPERADMIN_CONFIG.email,
        passwordHash,
        SUPERADMIN_CONFIG.role,
        true, // is_verified
        SUPERADMIN_CONFIG.firstName,
        SUPERADMIN_CONFIG.lastName,
      ],
    );

    console.log('\n✅ SuperAdmin created successfully!\n');
    console.log('📋 SuperAdmin Credentials:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`   Email:    ${SUPERADMIN_CONFIG.email}`);
    console.log(`   Password: ${SUPERADMIN_CONFIG.password}`);
    console.log(`   Role:     ${result[0].role}`);
    console.log(`   ID:       ${result[0].id}`);
    console.log(`   Verified: ${result[0].is_verified}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    console.log(
      '⚠️  IMPORTANT: Please change the default password after first login!\n',
    );
    console.log('✅ Seeder completed successfully\n');
  } catch (error) {
    console.error('❌ Error seeding superadmin:', error);
    throw error;
  } finally {
    if (dataSource && dataSource.isInitialized) {
      await dataSource.destroy();
      console.log('🔌 Database connection closed');
    }
  }
}

// Run the seeder
seedSuperAdmin()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
