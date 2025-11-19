import type { MigrationInterface, QueryRunner } from 'typeorm';
import { Table, TableForeignKey } from 'typeorm';

export class Session1757964668448 implements MigrationInterface {
  name = 'Session1757964668448';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto;`);

    // Drop table if exists
    await queryRunner.query(`DROP TABLE IF EXISTS "session" CASCADE;`);

    await queryRunner.createTable(
      new Table({
        name: 'session',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'gen_random_uuid()',
          },
          { name: 'auth_id', type: 'uuid', isNullable: false },
          { name: 'device_id', type: 'uuid', isNullable: true },
          { name: 'ip_address', type: 'inet', isNullable: true },
          { name: 'user_agent', type: 'text', isNullable: true },
          {
            name: 'created_at',
            type: 'timestamptz',
            isNullable: false,
            default: 'now()',
          },
          { name: 'last_seen_at', type: 'timestamptz', isNullable: true },
          { name: 'revoked_at', type: 'timestamptz', isNullable: true },
        ],
      }),
      true,
    );

    // Add foreign key constraints
    await queryRunner.createForeignKey(
      'session',
      new TableForeignKey({
        name: 'fk_session_auth_id',
        columnNames: ['auth_id'],
        referencedTableName: 'auth',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'session',
      new TableForeignKey({
        name: 'fk_session_device_id',
        columnNames: ['device_id'],
        referencedTableName: 'device_info',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }),
    );

    // Add check constraints with IF NOT EXISTS
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "session"
        ADD CONSTRAINT "chk_last_seen_after_created"
        CHECK (last_seen_at IS NULL OR last_seen_at >= created_at);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "session"
        ADD CONSTRAINT "chk_revoked_after_created"
        CHECK (revoked_at IS NULL OR revoked_at >= created_at);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "session"
        ADD CONSTRAINT "chk_valid_ip_format"
        CHECK (ip_address IS NULL OR family(ip_address) IN (4, 6));
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "session"
        ADD CONSTRAINT "chk_created_not_future"
        CHECK (created_at <= NOW() + INTERVAL '1 minute');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    // Create indexes
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_session_auth_created"
      ON "session" ("auth_id", "created_at");
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_session_active_with_activity"
      ON "session" ("auth_id", "last_seen_at")
      WHERE "revoked_at" IS NULL;
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_session_cleanup"
      ON "session" ("last_seen_at", "revoked_at")
      WHERE "last_seen_at" IS NOT NULL OR "revoked_at" IS NOT NULL;
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_session_device_id"
      ON "session" ("device_id")
      WHERE "device_id" IS NOT NULL;
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_session_created_at"
      ON "session" ("created_at");
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_session_revoked_at"
      ON "session" ("revoked_at")
      WHERE "revoked_at" IS NOT NULL;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_session_revoked_at";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_session_created_at";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_session_device_id";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_session_cleanup";`);
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_session_active_with_activity";`,
    );
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_session_auth_created";`);
    await queryRunner.dropTable('session', true);
  }
}
