import { DataSource } from 'typeorm';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { config } from 'dotenv';

// Load environment variables
config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Point to the shared database package migrations
const databasePackagePath = join(__dirname, '../../../packages/database/src');

// Determine if SSL should be enabled
const shouldUseSSL = () => {
  const dbUrl = process.env.DATABASE_URL || '';

  // Always use SSL for Neon
  if (dbUrl.includes('neon.tech')) {
    return { rejectUnauthorized: false };
  }

  // Never use SSL for local/Docker connections
  if (
    dbUrl.includes('localhost') ||
    dbUrl.includes('127.0.0.1') ||
    dbUrl.includes('@db:')
  ) {
    return false;
  }

  // For other production databases, use SSL based on explicit env var
  if (process.env.DB_SSL === 'true') {
    return { rejectUnauthorized: false };
  }

  return false;
};

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  synchronize: false,
  logging: true,
  // Use entities from the database package
  entities: [join(databasePackagePath, 'entities', '*.entity.{ts,js}')],
  // Use migrations from the database package
  migrations: [join(databasePackagePath, 'migrations', '*.{ts,js}')],
  migrationsTableName: 'migrations',
  ssl: shouldUseSSL(),
});
