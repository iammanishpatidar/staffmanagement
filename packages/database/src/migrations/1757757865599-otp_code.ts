import type { MigrationInterface, QueryRunner } from 'typeorm';
import { Table, TableForeignKey } from 'typeorm';

export class OtpCode1757757865599 implements MigrationInterface {
  name = 'OtpCode1757757865599';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create OTP purpose enum type
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE otp_purpose_t AS ENUM (
          'email_verification',
          'password_reset',
          'email_change',
          'login_verification'
        );
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    // Drop table if exists
    await queryRunner.query(`DROP TABLE IF EXISTS "otp_code" CASCADE;`);

    // Create otp_code table
    await queryRunner.createTable(
      new Table({
        name: 'otp_code',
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
            name: 'purpose',
            type: 'otp_purpose_t',
            isNullable: false,
          },
          {
            name: 'code_hash',
            type: 'text',
            isNullable: false,
          },
          {
            name: 'expires_at',
            type: 'timestamptz',
            isNullable: false,
          },
          {
            name: 'attempts_left',
            type: 'smallint',
            default: 5,
            isNullable: false,
          },
          {
            name: 'created_at',
            type: 'timestamptz',
            default: 'now()',
            isNullable: false,
          },
          {
            name: 'used_at',
            type: 'timestamptz',
            isNullable: true,
          },
        ],
      }),
      true,
    );

    // Add foreign key constraint
    await queryRunner.createForeignKey(
      'otp_code',
      new TableForeignKey({
        name: 'fk_otp_code_auth_id',
        columnNames: ['auth_id'],
        referencedTableName: 'auth',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    // Add check constraints with IF NOT EXISTS
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "otp_code"
        ADD CONSTRAINT "chk_otp_attempts_left"
        CHECK (attempts_left >= 0);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "otp_code"
        ADD CONSTRAINT "chk_otp_code_hash_length"
        CHECK (char_length(code_hash) >= 60);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "otp_code"
        ADD CONSTRAINT "chk_otp_expires_future"
        CHECK (expires_at > created_at);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    // Create unique index for active OTP per purpose
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uniq_active_otp_per_purpose"
      ON "otp_code" ("auth_id", "purpose")
      WHERE "used_at" IS NULL;
    `);

    // Create index for finding active OTPs
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_otp_auth_id_active"
      ON "otp_code" ("auth_id")
      WHERE "used_at" IS NULL;
    `);

    // Create index for expiry cleanup
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_otp_expires_at"
      ON "otp_code" ("expires_at")
      WHERE "used_at" IS NULL;
    `);

    // Create index for used OTPs
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_otp_used_at"
      ON "otp_code" ("used_at")
      WHERE "used_at" IS NOT NULL;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_otp_used_at";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_otp_expires_at";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_otp_auth_id_active";`);
    await queryRunner.query(
      `DROP INDEX IF EXISTS "uniq_active_otp_per_purpose";`,
    );
    await queryRunner.dropTable('otp_code', true);
    await queryRunner.query(`DROP TYPE IF EXISTS otp_purpose_t;`);
  }
}
