import type { MigrationInterface, QueryRunner } from 'typeorm';
import { Table, TableForeignKey } from 'typeorm';

export class UsersProfile1758530308244 implements MigrationInterface {
  name = 'UsersProfile1758530308244';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto;`);

    // Create gender enum type if not exists
    await queryRunner.query(`
      DO $do$
      BEGIN  
        IF NOT EXISTS (
          SELECT 1
          FROM pg_type t
          JOIN pg_namespace n ON n.oid = t.typnamespace
          WHERE t.typname = 'gender_t' AND n.nspname = 'public'
        ) THEN
          CREATE TYPE gender_t AS ENUM ('male','female','non_binary','other','prefer_not_to_say');
        END IF;
      END
      $do$;
    `);

    // Drop table if exists
    await queryRunner.query(`DROP TABLE IF EXISTS "users_profile" CASCADE;`);

    // Create users_profile table
    await queryRunner.createTable(
      new Table({
        name: 'users_profile',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'gen_random_uuid()',
          },
          {
            name: 'auth_id',
            type: 'uuid',
            isNullable: false,
          },
          {
            name: 'organization_id',
            type: 'uuid',
            isNullable: true,
          },
          {
            name: 'first_name',
            type: 'varchar',
            length: '100',
            isNullable: false,
          },
          {
            name: 'last_name',
            type: 'varchar',
            length: '100',
            isNullable: false,
          },
          {
            name: 'gender',
            type: 'gender_t',
            isNullable: true,
          },
          {
            name: 'date_of_birth',
            type: 'date',
            isNullable: true,
          },
          {
            name: 'phone_number',
            type: 'varchar',
            length: '20',
            isNullable: true,
          },
          {
            name: 'avatar_url',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'bio',
            type: 'text',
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
        ],
      }),
      true,
    );

    // Add foreign key constraints
    await queryRunner.createForeignKey(
      'users_profile',
      new TableForeignKey({
        name: 'fk_users_profile_auth_id',
        columnNames: ['auth_id'],
        referencedTableName: 'auth',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'users_profile',
      new TableForeignKey({
        name: 'fk_users_profile_organization_id',
        columnNames: ['organization_id'],
        referencedTableName: 'organization',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }),
    );

    // Add check constraints with IF NOT EXISTS
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "users_profile"
        ADD CONSTRAINT "chk_users_profile_first_name_nonempty"
        CHECK (char_length(trim(first_name)) > 0);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "users_profile"
        ADD CONSTRAINT "chk_users_profile_last_name_nonempty"
        CHECK (char_length(trim(last_name)) > 0);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "users_profile"
        ADD CONSTRAINT "chk_users_profile_phone_format"
        CHECK (phone_number IS NULL OR phone_number ~ '^\\+?[0-9]{10,15}$');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "users_profile"
        ADD CONSTRAINT "chk_users_profile_dob_not_future"
        CHECK (date_of_birth IS NULL OR date_of_birth <= CURRENT_DATE);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    // Create indexes
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_users_profile_auth_id"
      ON "users_profile" ("auth_id");
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_users_profile_organization_id"
      ON "users_profile" ("organization_id")
      WHERE "organization_id" IS NOT NULL;
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_users_profile_first_name"
      ON "users_profile" ("first_name");
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_users_profile_last_name"
      ON "users_profile" ("last_name");
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_users_profile_phone_number"
      ON "users_profile" ("phone_number")
      WHERE "phone_number" IS NOT NULL;
    `);

    // Add updated_at trigger
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION update_users_profile_updated_at()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = now();
        RETURN NEW;
      END;
      $$ language 'plpgsql';
    `);

    await queryRunner.query(`
      DROP TRIGGER IF EXISTS update_users_profile_updated_at ON "users_profile";
      CREATE TRIGGER update_users_profile_updated_at
        BEFORE UPDATE ON "users_profile"
        FOR EACH ROW
        EXECUTE FUNCTION update_users_profile_updated_at();
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS update_users_profile_updated_at ON "users_profile";`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS update_users_profile_updated_at;`,
    );

    // Drop indexes
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_users_profile_organization_id";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_users_profile_phone_number";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_users_profile_last_name";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_users_profile_first_name";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_users_profile_auth_id";`,
    );

    // Drop foreign keys
    await queryRunner.query(
      `ALTER TABLE IF EXISTS "users_profile" DROP CONSTRAINT IF EXISTS "fk_users_profile_organization_id";`,
    );
    await queryRunner.query(
      `ALTER TABLE IF EXISTS "users_profile" DROP CONSTRAINT IF EXISTS "fk_users_profile_auth_id";`,
    );

    await queryRunner.dropTable('users_profile', true);
    await queryRunner.query(`DROP TYPE IF EXISTS gender_t;`);
  }
}
