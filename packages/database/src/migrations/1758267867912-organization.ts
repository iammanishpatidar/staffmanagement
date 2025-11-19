import type { MigrationInterface, QueryRunner } from 'typeorm';
import { Table, TableForeignKey } from 'typeorm';

export class Organization1758267867912 implements MigrationInterface {
  name = 'Organization1758267867912';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto;`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS citext;`);

    await queryRunner.query(`DROP TABLE IF EXISTS "organization" CASCADE;`);

    await queryRunner.createTable(
      new Table({
        name: 'organization',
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
            name: 'org_type',
            type: 'enum',
            enumName: 'organization_type',
            enum: ['institute', 'corporate'],
            isNullable: false,
          },
          {
            name: 'name',
            type: 'varchar',
            length: '200',
            isNullable: false,
          },
          {
            name: 'slug',
            type: 'varchar',
            length: '200',
            isNullable: false,
          },
          {
            name: 'website',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'sector',
            type: 'text',
            isArray: true,
            isNullable: false,
          },
          {
            name: 'logo',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'phone',
            type: 'varchar',
            length: '20',
            isNullable: true,
          },
          {
            name: 'contact_email',
            type: 'citext',
            isNullable: true,
          },
          {
            name: 'address',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'metadata',
            type: 'jsonb',
            isNullable: true,
          },
          {
            name: 'created_at',
            type: 'timestamptz',
            isNullable: false,
            default: 'now()',
          },
          {
            name: 'updated_at',
            type: 'timestamptz',
            isNullable: false,
            default: 'now()',
          },
        ],
      }),
      true,
    );

    await queryRunner.createForeignKey(
      'organization',
      new TableForeignKey({
        name: 'fk_organization_auth_id',
        columnNames: ['auth_id'],
        referencedTableName: 'auth',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "organization"
        ADD CONSTRAINT "chk_org_name_nonempty"
        CHECK (char_length(trim(name)) > 0);
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "organization"
        ADD CONSTRAINT "chk_org_slug_format"
        CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "organization"
        ADD CONSTRAINT "chk_org_sector_nonempty_items"
        CHECK (sector IS NOT NULL AND cardinality(sector) > 0);
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "organization"
        ADD CONSTRAINT "chk_org_phone_format"
        CHECK (phone IS NULL OR phone ~ '^\\+?[0-9]{10,15}$');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "organization"
        ADD CONSTRAINT "chk_org_contact_email_format"
        CHECK (contact_email IS NULL OR contact_email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "organization"
        ADD CONSTRAINT "chk_org_website_format"
        CHECK (website IS NULL OR website ~* '^https?://');
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uniq_org_auth_slug"
      ON "organization" (auth_id, slug);
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_org_sector_gin"
      ON "organization" USING GIN (sector);
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_org_auth_id"
      ON "organization" (auth_id);
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_org_contact_email"
      ON "organization" (contact_email)
      WHERE contact_email IS NOT NULL;
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_org_created_at"
      ON "organization" (created_at);
    `);

    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION update_organization_updated_at()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = now();
        RETURN NEW;
      END;
      $$ LANGUAGE 'plpgsql';
    `);

    await queryRunner.query(`
      DROP TRIGGER IF EXISTS trg_update_organization_updated_at ON "organization";
      CREATE TRIGGER trg_update_organization_updated_at
        BEFORE UPDATE ON "organization"
        FOR EACH ROW
        EXECUTE FUNCTION update_organization_updated_at();
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TRIGGER IF EXISTS trg_update_organization_updated_at ON "organization";
    `);
    await queryRunner.query(`
      DROP FUNCTION IF EXISTS update_organization_updated_at;
    `);

    await queryRunner.query(`DROP INDEX IF EXISTS "idx_org_created_at";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_org_contact_email";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_org_auth_id";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_org_sector_gin";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "uniq_org_auth_slug";`);

    await queryRunner.query(`
      ALTER TABLE IF EXISTS "organization"
      DROP CONSTRAINT IF EXISTS "fk_organization_auth_id";
    `);

    await queryRunner.dropTable('organization', true);

    await queryRunner.query(`DROP TYPE IF EXISTS "organization_type";`);
  }
}
