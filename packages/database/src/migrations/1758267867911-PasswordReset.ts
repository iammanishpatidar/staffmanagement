import type { MigrationInterface, QueryRunner } from 'typeorm';
import { Table, TableForeignKey } from 'typeorm';

export class PasswordReset1758267867911 implements MigrationInterface {
  name = 'PasswordReset1758267867911';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto;`);

    await queryRunner.query(`DROP TABLE IF EXISTS "password_reset" CASCADE;`);

    await queryRunner.createTable(
      new Table({
        name: 'password_reset',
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
            name: 'token',
            type: 'varchar',
            length: '255',
            isNullable: false,
          },
          {
            name: 'token_hash',
            type: 'text',
            isNullable: false,
          },
          {
            name: 'expires_at',
            type: 'timestamptz',
            isNullable: false,
          },
          {
            name: 'used_at',
            type: 'timestamptz',
            isNullable: true,
          },
          {
            name: 'attempts_used',
            type: 'integer',
            default: 0,
            isNullable: false,
          },
          {
            name: 'max_attempts',
            type: 'integer',
            default: 3,
            isNullable: false,
          },
          {
            name: 'ip_address',
            type: 'inet',
            isNullable: true,
          },
          {
            name: 'user_agent',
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

    await queryRunner.createForeignKey(
      'password_reset',
      new TableForeignKey({
        name: 'fk_password_reset_auth_id',
        columnNames: ['auth_id'],
        referencedTableName: 'auth',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "password_reset"
        ADD CONSTRAINT "chk_password_reset_expires_after_created"
        CHECK ("expires_at" > "created_at");
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "password_reset"
        ADD CONSTRAINT "chk_password_reset_used_after_created"
        CHECK ("used_at" IS NULL OR "used_at" >= "created_at");
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "password_reset"
        ADD CONSTRAINT "chk_password_reset_attempts_valid"
        CHECK ("attempts_used" >= 0 AND "attempts_used" <= "max_attempts");
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "password_reset"
        ADD CONSTRAINT "chk_password_reset_max_attempts_positive"
        CHECK ("max_attempts" > 0);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "password_reset"
        ADD CONSTRAINT "chk_password_reset_token_not_empty"
        CHECK (char_length(trim("token")) > 0);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "password_reset"
        ADD CONSTRAINT "chk_password_reset_token_hash_not_empty"
        CHECK (char_length(trim("token_hash")) > 0);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "idx_password_reset_token"
      ON "password_reset" ("token");
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_password_reset_auth_id"
      ON "password_reset" ("auth_id");
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_password_reset_expires_at"
      ON "password_reset" ("expires_at");
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_password_reset_used_at"
      ON "password_reset" ("used_at");
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE INDEX "idx_password_reset_auth_created"
        ON "password_reset" ("auth_id", "created_at" DESC);
      EXCEPTION WHEN duplicate_table THEN NULL;
      END $$;
    `);

    // Trigger to maintain updated_at
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION update_password_reset_updated_at()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = now();
        RETURN NEW;
      END;
      $$ language 'plpgsql';
    `);

    await queryRunner.query(`
      DROP TRIGGER IF EXISTS update_password_reset_updated_at ON "password_reset";
      CREATE TRIGGER update_password_reset_updated_at
        BEFORE UPDATE ON "password_reset"
        FOR EACH ROW
        EXECUTE FUNCTION update_password_reset_updated_at();
    `);

    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION cleanup_expired_password_resets()
      RETURNS INTEGER AS $$
      DECLARE
        deleted_count INTEGER;
      BEGIN
        DELETE FROM "password_reset"
        WHERE "expires_at" < now() - INTERVAL '24 hours'
           OR ("used_at" IS NOT NULL AND "used_at" < now() - INTERVAL '7 days');
        GET DIAGNOSTICS deleted_count = ROW_COUNT;
        RETURN deleted_count;
      END;
      $$ LANGUAGE plpgsql;
    `);

    // Comments
    await queryRunner.query(`
      COMMENT ON TABLE "password_reset" IS 'Secure password reset tokens with rate limiting and attempt tracking';
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "password_reset"."token" IS 'Unhashed token sent to user (for lookup only)';
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "password_reset"."token_hash" IS 'Hashed token for secure storage';
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "password_reset"."attempts_used" IS 'Number of failed verification attempts';
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "password_reset"."max_attempts" IS 'Maximum allowed verification attempts';
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS cleanup_expired_password_resets();`,
    );

    await queryRunner.query(
      `DROP TRIGGER IF EXISTS update_password_reset_updated_at ON "password_reset";`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS update_password_reset_updated_at;`,
    );

    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_password_reset_auth_created";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_password_reset_used_at";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_password_reset_expires_at";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_password_reset_auth_id";`,
    );
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_password_reset_token";`);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "password_reset" DROP CONSTRAINT IF EXISTS "fk_password_reset_auth_id";
      EXCEPTION WHEN undefined_table THEN NULL;
      END $$;
    `);

    await queryRunner.dropTable('password_reset', true);
  }
}
