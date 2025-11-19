/* eslint-disable @typescript-eslint/no-require-imports, no-undef */
const { DataSource } = require('typeorm');
const { join } = require('path');
const { config } = require('dotenv');

// Load environment variables
config();

// Point to the compiled database package
const databasePackagePath = join(__dirname, '../../../packages/database/dist');

// Determine if SSL should be enabled
const shouldUseSSL = () => {
  const dbUrl = process.env.DATABASE_URL || '';
  
  // Always use SSL for Neon
  if (dbUrl.includes('neon.tech')) {
    return { rejectUnauthorized: false };
  }
  
  // Never use SSL for local/Docker connections
  if (dbUrl.includes('localhost') || dbUrl.includes('127.0.0.1') || dbUrl.includes('@db:')) {
    return false;
  }
  
  // For other production databases, use SSL based on explicit env var
  if (process.env.DB_SSL === 'true') {
    return { rejectUnauthorized: false };
  }
  
  return false;
};

const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  synchronize: false,
  logging: true,
  // Use entities from the compiled database package
  entities: [join(databasePackagePath, 'entities', '*.entity.js')],
  // Use migrations from the compiled database package
  migrations: [join(databasePackagePath, 'migrations', '*.js')],
  migrationsTableName: 'migrations',
  ssl: shouldUseSSL(),
});

module.exports = { AppDataSource };
