#!/usr/bin/env node

import { config } from 'dotenv';
import pg from 'pg';
import bcrypt from 'bcrypt';

// Load environment variables
config();

const SUPERADMIN_CONFIG = {
  email: 'superadmin@sai.com',
  password: 'SuperAdmin@123',
  role: 'admin',
  firstName: 'Super',
  lastName: 'Admin',
};

async function seedSuperAdmin() {
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    console.log('🌱 Starting SuperAdmin Seeder...\n');

    await client.connect();
    console.log('✅ Database connection established\n');

    // Check if superadmin already exists
    const existingResult = await client.query(
      'SELECT id, email, role FROM auth WHERE email = $1',
      [SUPERADMIN_CONFIG.email],
    );

    if (existingResult.rows.length > 0) {
      const existing = existingResult.rows[0];
      console.log('⚠️  SuperAdmin already exists!');
      console.log(`   Email: ${existing.email}`);
      console.log(`   Role: ${existing.role}`);
      console.log(`   ID: ${existing.id}\n`);
      console.log('✅ Seeder completed (no changes made)\n');
      return;
    }

    // Hash the password
    console.log('🔐 Hashing password...');
    const passwordHash = await bcrypt.hash(SUPERADMIN_CONFIG.password, 12);

    // Create superadmin user
    console.log('👤 Creating superadmin user...');
    const result = await client.query(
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
      VALUES ($1, $2, $3::role_t, $4, $5, $6, NOW(), NOW())
      RETURNING id, email, role, is_verified, first_name, last_name
      `,
      [
        SUPERADMIN_CONFIG.email,
        passwordHash,
        SUPERADMIN_CONFIG.role,
        true,
        SUPERADMIN_CONFIG.firstName,
        SUPERADMIN_CONFIG.lastName,
      ],
    );

    const created = result.rows[0];

    console.log('\n✅ SuperAdmin created successfully!\n');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📋 SuperAdmin Credentials');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`   Email:    ${SUPERADMIN_CONFIG.email}`);
    console.log(`   Password: ${SUPERADMIN_CONFIG.password}`);
    console.log(`   Role:     ${created.role}`);
    console.log(`   ID:       ${created.id}`);
    console.log(`   Verified: ${created.is_verified}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    console.log('⚠️  IMPORTANT: Change the password after first login!\n');
    console.log('✅ Seeder completed successfully\n');
  } catch (error) {
    console.error('❌ Error seeding superadmin:', error.message);
    throw error;
  } finally {
    await client.end();
    console.log('🔌 Database connection closed\n');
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
