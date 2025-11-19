import type { MigrationInterface, QueryRunner } from 'typeorm';
import { Table, TableForeignKey } from 'typeorm';

export class OrganizationInvitations1760888581730
  implements MigrationInterface
{
  name = 'OrganizationInvitations1760888581730';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto;`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS citext;`);

    // Create invitation_status enum type if not exists
    await queryRunner.query(`
      DO $do$
      BEGIN  
        IF NOT EXISTS (
          SELECT 1
          FROM pg_type t
          JOIN pg_namespace n ON n.oid = t.typnamespace
          WHERE t.typname = 'invitation_status' AND n.nspname = 'public'
        ) THEN
          CREATE TYPE invitation_status AS ENUM ('pending','accepted','declined','expired','cancelled');
        END IF;
      END
      $do$;
    `);

    await queryRunner.query(
      `DROP TABLE IF EXISTS "organization_invitations" CASCADE;`,
    );
    await queryRunner.createTable(
      new Table({
        name: 'organization_invitations',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'gen_random_uuid()',
          },
          {
            name: 'organization_id',
            type: 'uuid',
            isNullable: false,
          },
          {
            name: 'email',
            type: 'citext',
            isNullable: false,
          },
          {
            name: 'invited_by_auth_id',
            type: 'uuid',
            isNullable: false,
          },
          {
            name: 'status',
            type: 'invitation_status',
            isNullable: false,
            default: "'pending'::invitation_status",
          },
          {
            name: 'invitation_token',
            type: 'varchar',
            length: '255',
            isNullable: false,
            isUnique: true,
          },
          {
            name: 'expires_at',
            type: 'timestamptz',
            isNullable: false,
          },
          {
            name: 'accepted_at',
            type: 'timestamptz',
            isNullable: true,
          },
          {
            name: 'declined_at',
            type: 'timestamptz',
            isNullable: true,
          },
          {
            name: 'cancelled_at',
            type: 'timestamptz',
            isNullable: true,
          },
          {
            name: 'message',
            type: 'text',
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

    // Create foreign key constraints
    await queryRunner.createForeignKey(
      'organization_invitations',
      new TableForeignKey({
        name: 'fk_org_invitations_organization_id',
        columnNames: ['organization_id'],
        referencedTableName: 'organization',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'organization_invitations',
      new TableForeignKey({
        name: 'fk_org_invitations_invited_by_auth_id',
        columnNames: ['invited_by_auth_id'],
        referencedTableName: 'auth',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    // Add comprehensive check constraints
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "organization_invitations"
        ADD CONSTRAINT "chk_org_invitations_email_format"
        CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "organization_invitations"
        ADD CONSTRAINT "chk_org_invitations_expires_at_future"
        CHECK (expires_at > created_at);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "organization_invitations"
        ADD CONSTRAINT "chk_org_invitations_accepted_at_after_created"
        CHECK (accepted_at IS NULL OR accepted_at >= created_at);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "organization_invitations"
        ADD CONSTRAINT "chk_org_invitations_declined_at_after_created"
        CHECK (declined_at IS NULL OR declined_at >= created_at);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "organization_invitations"
        ADD CONSTRAINT "chk_org_invitations_cancelled_at_after_created"
        CHECK (cancelled_at IS NULL OR cancelled_at >= created_at);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "organization_invitations"
        ADD CONSTRAINT "chk_org_invitations_status_consistency"
        CHECK (
          (status = 'pending' AND accepted_at IS NULL AND declined_at IS NULL AND cancelled_at IS NULL) OR
          (status = 'accepted' AND accepted_at IS NOT NULL AND declined_at IS NULL AND cancelled_at IS NULL) OR
          (status = 'declined' AND accepted_at IS NULL AND declined_at IS NOT NULL AND cancelled_at IS NULL) OR
          (status = 'expired' AND accepted_at IS NULL AND declined_at IS NULL AND cancelled_at IS NULL) OR
          (status = 'cancelled' AND accepted_at IS NULL AND declined_at IS NULL AND cancelled_at IS NOT NULL)
        );
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "organization_invitations"
        ADD CONSTRAINT "chk_org_invitations_token_format"
        CHECK (invitation_token ~ '^[A-Za-z0-9_-]{32,255}$');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "organization_invitations"
        ADD CONSTRAINT "chk_org_invitations_message_length"
        CHECK (message IS NULL OR char_length(message) <= 1000);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    // Create comprehensive indexes for performance
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uniq_org_invitations_token"
      ON "organization_invitations" (invitation_token);
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uniq_org_invitations_email_org_pending"
      ON "organization_invitations" (organization_id, email)
      WHERE status = 'pending';
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_org_invitations_organization_id"
      ON "organization_invitations" (organization_id);
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_org_invitations_invited_by_auth_id"
      ON "organization_invitations" (invited_by_auth_id);
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_org_invitations_email"
      ON "organization_invitations" (email);
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_org_invitations_status"
      ON "organization_invitations" (status);
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_org_invitations_expires_at"
      ON "organization_invitations" (expires_at);
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_org_invitations_created_at"
      ON "organization_invitations" (created_at);
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_org_invitations_accepted_at"
      ON "organization_invitations" (accepted_at)
      WHERE accepted_at IS NOT NULL;
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_org_invitations_declined_at"
      ON "organization_invitations" (declined_at)
      WHERE declined_at IS NOT NULL;
    `);

    // Composite indexes for common queries
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_org_invitations_org_status_created"
      ON "organization_invitations" (organization_id, status, created_at);
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_org_invitations_email_status"
      ON "organization_invitations" (email, status);
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_org_invitations_pending_expires"
      ON "organization_invitations" (status, expires_at)
      WHERE status = 'pending';
    `);

    // Add updated_at trigger
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION update_organization_invitations_updated_at()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = now();
        RETURN NEW;
      END;
      $$ LANGUAGE 'plpgsql';
    `);

    await queryRunner.query(`
      DROP TRIGGER IF EXISTS trg_update_organization_invitations_updated_at ON "organization_invitations";
      CREATE TRIGGER trg_update_organization_invitations_updated_at
        BEFORE UPDATE ON "organization_invitations"
        FOR EACH ROW
        EXECUTE FUNCTION update_organization_invitations_updated_at();
    `);

    // Create function to automatically expire invitations
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION expire_organization_invitations()
      RETURNS void AS $$
      BEGIN
        UPDATE "organization_invitations"
        SET status = 'expired', updated_at = now()
        WHERE status = 'pending' 
          AND expires_at < now();
      END;
      $$ LANGUAGE 'plpgsql';
    `);

    // Create function to check if organization can send invitations (institute only)
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION can_organization_send_invitations(org_id uuid)
      RETURNS boolean AS $$
      DECLARE
        org_type organization_type;
      BEGIN
        SELECT type INTO org_type
        FROM "organization"
        WHERE id = org_id;
        
        RETURN org_type = 'institute';
      END;
      $$ LANGUAGE 'plpgsql';
    `);

    // Create trigger to enforce institute-only invitations
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION check_organization_invitation_eligibility()
      RETURNS TRIGGER AS $$
      BEGIN
        IF NOT can_organization_send_invitations(NEW.organization_id) THEN
          RAISE EXCEPTION 'Only institute-type organizations can send invitations';
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE 'plpgsql';
    `);

    await queryRunner.query(`
      DROP TRIGGER IF EXISTS trg_check_organization_invitation_eligibility ON "organization_invitations";
      CREATE TRIGGER trg_check_organization_invitation_eligibility
        BEFORE INSERT ON "organization_invitations"
        FOR EACH ROW
        EXECUTE FUNCTION check_organization_invitation_eligibility();
    `);

    // Create function to generate secure invitation tokens
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION generate_invitation_token()
      RETURNS text AS $$
      BEGIN
        RETURN encode(gen_random_bytes(32), 'base64url');
      END;
      $$ LANGUAGE 'plpgsql';
    `);

    // Create function to automatically set invitation token if not provided
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION set_invitation_token()
      RETURNS TRIGGER AS $$
      BEGIN
        IF NEW.invitation_token IS NULL OR NEW.invitation_token = '' THEN
          NEW.invitation_token := generate_invitation_token();
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE 'plpgsql';
    `);

    await queryRunner.query(`
      DROP TRIGGER IF EXISTS trg_set_invitation_token ON "organization_invitations";
      CREATE TRIGGER trg_set_invitation_token
        BEFORE INSERT ON "organization_invitations"
        FOR EACH ROW
        EXECUTE FUNCTION set_invitation_token();
    `);

    // Create function to set default expiration (7 days from creation)
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION set_invitation_expiration()
      RETURNS TRIGGER AS $$
      BEGIN
        IF NEW.expires_at IS NULL THEN
          NEW.expires_at := now() + interval '7 days';
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE 'plpgsql';
    `);

    await queryRunner.query(`
      DROP TRIGGER IF EXISTS trg_set_invitation_expiration ON "organization_invitations";
      CREATE TRIGGER trg_set_invitation_expiration
        BEFORE INSERT ON "organization_invitations"
        FOR EACH ROW
        EXECUTE FUNCTION set_invitation_expiration();
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop triggers first
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS trg_set_invitation_expiration ON "organization_invitations";`,
    );
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS trg_set_invitation_token ON "organization_invitations";`,
    );
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS trg_check_organization_invitation_eligibility ON "organization_invitations";`,
    );
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS trg_update_organization_invitations_updated_at ON "organization_invitations";`,
    );

    // Drop functions
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS set_invitation_expiration();`,
    );
    await queryRunner.query(`DROP FUNCTION IF EXISTS set_invitation_token();`);
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS generate_invitation_token();`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS check_organization_invitation_eligibility();`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS can_organization_send_invitations(uuid);`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS expire_organization_invitations();`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS update_organization_invitations_updated_at();`,
    );

    // Drop indexes
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_org_invitations_pending_expires";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_org_invitations_email_status";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_org_invitations_org_status_created";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_org_invitations_declined_at";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_org_invitations_accepted_at";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_org_invitations_created_at";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_org_invitations_expires_at";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_org_invitations_status";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_org_invitations_email";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_org_invitations_invited_by_auth_id";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_org_invitations_organization_id";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "uniq_org_invitations_email_org_pending";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "uniq_org_invitations_token";`,
    );

    // Drop foreign key constraints
    await queryRunner.query(
      `ALTER TABLE IF EXISTS "organization_invitations" DROP CONSTRAINT IF EXISTS "fk_org_invitations_invited_by_auth_id";`,
    );
    await queryRunner.query(
      `ALTER TABLE IF EXISTS "organization_invitations" DROP CONSTRAINT IF EXISTS "fk_org_invitations_organization_id";`,
    );

    // Drop table
    await queryRunner.dropTable('organization_invitations', true);

    // Drop enum types
    await queryRunner.query(`DROP TYPE IF EXISTS invitation_status;`);
  }
}
