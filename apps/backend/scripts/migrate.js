#!/usr/bin/env node
/* eslint-env node */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { config } from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables from .env file
config();

function exitWith(msg) {
  console.error(msg);
  process.exit(1);
}

const [, , cmd, rawName] = process.argv;

if (!cmd || (cmd !== 'generate' && cmd !== 'run' && cmd !== 'revert')) {
  exitWith('Usage: migrate <generate|run|revert> [Name]');
}

if (cmd === 'generate') {
  // Support: migrate generate <Name> OR migrate generate --name=Name OR npm_config_name
  let name = rawName;
  if (!name) {
    const fromFlag = process.argv.find((a) => a.startsWith('--name='));
    if (fromFlag) name = fromFlag.split('=')[1];
  }
  if (!name) name = process.env.npm_config_name;
  if (!name) {
    exitWith('Missing migration name. Provide as positional or --name=<Name>.');
  }

  // Path to the database package migrations directory
  // Calculate relative to the backend directory (where the script is typically run from)
  const backendDir = path.resolve(__dirname, '..');
  const migrationsDir = path.resolve(
    backendDir,
    '../../packages/database/src/migrations',
  );

  // Ensure the migrations directory exists
  if (!fs.existsSync(migrationsDir)) {
    fs.mkdirSync(migrationsDir, { recursive: true });
  }

  // TypeORM expects a path relative to the current working directory
  // From apps/backend, the path to packages/database/src/migrations is:
  const relativeMigrationsPath = path.relative(process.cwd(), migrationsDir);
  const targetPath = path.join(relativeMigrationsPath, name);

  const result = spawnSync('npx', ['typeorm', 'migration:create', targetPath], {
    stdio: 'inherit',
    shell: true,
    cwd: process.cwd(),
  });

  // Post-process the most recently created TS migration to use type-only import
  try {
    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.ts'))
      .map((f) => ({
        file: f,
        stat: fs.statSync(path.join(migrationsDir, f)),
      }))
      .sort((a, b) => b.stat.mtimeMs - a.stat.mtimeMs);

    if (files.length > 0) {
      const latestPath = path.join(migrationsDir, files[0].file);
      const original = fs.readFileSync(latestPath, 'utf8');
      const replaced = original.replace(
        /^(import\s+\{\s*MigrationInterface\s*,\s*QueryRunner\s*\}\s+from\s+["']typeorm["'];)/m,
        'import type { MigrationInterface, QueryRunner } from "typeorm";',
      );
      if (replaced !== original) {
        fs.writeFileSync(latestPath, replaced, 'utf8');
      }
    }
  } catch (err) {
    console.warn(
      'Warning: could not post-process migration import:',
      err?.message ?? err,
    );
  }

  process.exit(result.status ?? 0);
}

if (cmd === 'run') {
  const result = spawnSync(
    'npx',
    ['typeorm', 'migration:run', '-d', 'src/data-source-migration.cjs'],
    {
      stdio: 'inherit',
      shell: true,
    },
  );
  process.exit(result.status ?? 0);
}

if (cmd === 'revert') {
  const result = spawnSync(
    'npx',
    ['typeorm', 'migration:revert', '-d', 'src/data-source-migration.cjs'],
    {
      stdio: 'inherit',
      shell: true,
    },
  );
  process.exit(result.status ?? 0);
}
