import type { MigrationInterface, QueryRunner } from 'typeorm';
import { Table, TableForeignKey } from 'typeorm';

export class DeviceInfo1757758581267 implements MigrationInterface {
  name = 'DeviceInfo1757758581267';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Ensure required extensions are available
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto;`);

    // Drop table if exists
    await queryRunner.query(`DROP TABLE IF EXISTS "device_info" CASCADE;`);

    // Create device_info table
    await queryRunner.createTable(
      new Table({
        name: 'device_info',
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
            name: 'user_agent',
            type: 'text',
            isNullable: false,
          },
          {
            name: 'ip_address',
            type: 'inet',
            isNullable: true,
          },
          {
            name: 'device_type',
            type: 'varchar',
            length: '50',
            isNullable: true,
          },
          {
            name: 'os',
            type: 'varchar',
            length: '100',
            isNullable: true,
          },
          {
            name: 'app_version',
            type: 'varchar',
            length: '50',
            isNullable: true,
          },
          {
            name: 'device_label',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'is_trusted',
            type: 'boolean',
            default: false,
            isNullable: false,
          },
          {
            name: 'registered_at',
            type: 'timestamptz',
            default: 'now()',
            isNullable: false,
          },
          {
            name: 'last_active',
            type: 'timestamptz',
            isNullable: true,
          },
        ],
      }),
      true,
    );

    // Add foreign key constraint
    await queryRunner.createForeignKey(
      'device_info',
      new TableForeignKey({
        name: 'fk_device_info_auth_id',
        columnNames: ['auth_id'],
        referencedTableName: 'auth',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    // Add check constraints with IF NOT EXISTS
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "device_info"
        ADD CONSTRAINT "chk_last_active_after_register"
        CHECK (last_active IS NULL OR last_active >= registered_at);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "device_info"
        ADD CONSTRAINT "chk_user_agent_not_empty"
        CHECK (char_length(trim(user_agent)) > 0);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "device_info"
        ADD CONSTRAINT "chk_valid_ip_format"
        CHECK (ip_address IS NULL OR family(ip_address) IN (4, 6));
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    // Create indexes
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uniq_device_signature"
      ON "device_info" (
        auth_id,
        COALESCE(os, ''),
        COALESCE(app_version, ''),
        md5(user_agent)
      );
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_device_info_auth_id"
      ON "device_info" ("auth_id");
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_device_info_trusted"
      ON "device_info" ("auth_id", "is_trusted")
      WHERE "is_trusted" = true;
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_device_info_last_active"
      ON "device_info" ("last_active")
      WHERE "last_active" IS NOT NULL;
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_device_info_device_type"
      ON "device_info" ("device_type")
      WHERE "device_type" IS NOT NULL;
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_device_info_os"
      ON "device_info" ("os")
      WHERE "os" IS NOT NULL;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_device_info_os";`);
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_device_info_device_type";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_device_info_last_active";`,
    );
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_device_info_trusted";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_device_info_auth_id";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "uniq_device_signature";`);
    await queryRunner.dropTable('device_info', true);
  }
}
