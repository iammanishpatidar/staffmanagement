import type { MigrationInterface, QueryRunner } from 'typeorm';
import { Table } from 'typeorm';

export class CreateAuthTable1757526335878 implements MigrationInterface {
  name = 'CreateAuthTable1757526335878';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto;`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS citext;`);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE role_t AS ENUM ('student','admin');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    // Drop table if exists
    await queryRunner.query(`DROP TABLE IF EXISTS "auth" CASCADE;`);

    await queryRunner.createTable(
      new Table({
        name: 'auth',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'gen_random_uuid()',
          },
          {
            name: 'email',
            type: 'citext',
            isUnique: true,
            isNullable: false,
          },
          {
            name: 'password_hash',
            type: 'text',
            isNullable: false,
          },
          {
            name: 'role',
            type: 'role_t',
            default: "'student'::role_t",
            isNullable: false,
          },
          {
            name: 'is_verified',
            type: 'boolean',
            default: false,
            isNullable: false,
          },
          {
            name: 'last_login',
            type: 'timestamptz',
            isNullable: true,
          },
          {
            name: 'created_at',
            type: 'timestamptz',
            default: 'now()',
            isNullable: false,
          },
          {
            name: 'updated_at',
            type: 'timestamptz',
            default: 'now()',
            isNullable: false,
          },
          {
            name: 'deleted_at',
            type: 'timestamptz',
            isNullable: true,
          },
        ],
      }),
      true,
    );

    // Add email format check constraint with IF NOT EXISTS
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "auth"
        ADD CONSTRAINT "chk_auth_email_format"
        CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    // Add updated_at trigger
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION update_updated_at_column()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = now();
        RETURN NEW;
      END;
      $$ language 'plpgsql';
    `);

    await queryRunner.query(`
      DROP TRIGGER IF EXISTS update_auth_updated_at ON "auth";
      CREATE TRIGGER update_auth_updated_at
        BEFORE UPDATE ON "auth"
        FOR EACH ROW
        EXECUTE FUNCTION update_updated_at_column();
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS update_auth_updated_at ON "auth";`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS update_updated_at_column;`,
    );
    await queryRunner.dropTable('auth', true);
    await queryRunner.query(`DROP TYPE IF EXISTS role_t;`);
  }
}
