import type { MigrationInterface, QueryRunner } from 'typeorm';
import { Table, TableForeignKey } from 'typeorm';

export class CommunityGroups1760888581731 implements MigrationInterface {
  name = 'CommunityGroups1760888581731';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create extensions if not exists
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto;`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS citext;`);

    // Create group_type enum
    await queryRunner.query(`
      DO $do$
      BEGIN  
        IF NOT EXISTS (
          SELECT 1
          FROM pg_type t
          JOIN pg_namespace n ON n.oid = t.typnamespace
          WHERE t.typname = 'group_type' AND n.nspname = 'public'
        ) THEN
          CREATE TYPE group_type AS ENUM (
            'public',
            'private',
            'restricted'
          );
        END IF;
      END
      $do$;
    `);

    // Create group_status enum
    await queryRunner.query(`
      DO $do$
      BEGIN  
        IF NOT EXISTS (
          SELECT 1
          FROM pg_type t
          JOIN pg_namespace n ON n.oid = t.typnamespace
          WHERE t.typname = 'group_status' AND n.nspname = 'public'
        ) THEN
          CREATE TYPE group_status AS ENUM (
            'active',
            'archived',
            'suspended'
          );
        END IF;
      END
      $do$;
    `);

    // Create group_role enum
    await queryRunner.query(`
      DO $do$
      BEGIN  
        IF NOT EXISTS (
          SELECT 1
          FROM pg_type t
          JOIN pg_namespace n ON n.oid = t.typnamespace
          WHERE t.typname = 'group_role' AND n.nspname = 'public'
        ) THEN
          CREATE TYPE group_role AS ENUM (
            'admin',
            'moderator',
            'member'
          );
        END IF;
      END
      $do$;
    `);

    // Create group_member_status enum
    await queryRunner.query(`
      DO $do$
      BEGIN  
        IF NOT EXISTS (
          SELECT 1
          FROM pg_type t
          JOIN pg_namespace n ON n.oid = t.typnamespace
          WHERE t.typname = 'group_member_status' AND n.nspname = 'public'
        ) THEN
          CREATE TYPE group_member_status AS ENUM (
            'active',
            'pending',
            'suspended',
            'left'
          );
        END IF;
      END
      $do$;
    `);

    // Create community_groups table
    await queryRunner.createTable(
      new Table({
        name: 'community_groups',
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
            name: 'created_by',
            type: 'uuid',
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
            name: 'description',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'type',
            type: 'enum',
            enum: ['public', 'private', 'restricted'],
            enumName: 'group_type',
            isNullable: false,
            default: "'private'",
          },
          {
            name: 'status',
            type: 'enum',
            enum: ['active', 'archived', 'suspended'],
            enumName: 'group_status',
            isNullable: false,
            default: "'active'",
          },
          {
            name: 'avatar_url',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'cover_url',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'settings',
            type: 'jsonb',
            isNullable: true,
            default: "'{}'",
          },
          {
            name: 'metadata',
            type: 'jsonb',
            isNullable: true,
            default: "'{}'",
          },
          {
            name: 'member_count',
            type: 'integer',
            isNullable: false,
            default: 0,
          },
          {
            name: 'max_members',
            type: 'integer',
            isNullable: true,
          },
          {
            name: 'is_featured',
            type: 'boolean',
            isNullable: false,
            default: false,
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
          {
            name: 'deleted_at',
            type: 'timestamptz',
            isNullable: true,
          },
        ],
      }),
      true,
    );

    // Create community_group_members table
    await queryRunner.createTable(
      new Table({
        name: 'community_group_members',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'gen_random_uuid()',
          },
          {
            name: 'group_id',
            type: 'uuid',
            isNullable: false,
          },
          {
            name: 'user_id',
            type: 'uuid',
            isNullable: false,
          },
          {
            name: 'role',
            type: 'enum',
            enum: ['admin', 'moderator', 'member'],
            enumName: 'group_role',
            isNullable: false,
            default: "'member'",
          },
          {
            name: 'status',
            type: 'enum',
            enum: ['active', 'pending', 'suspended', 'left'],
            enumName: 'group_member_status',
            isNullable: false,
            default: "'active'",
          },
          {
            name: 'permissions',
            type: 'jsonb',
            isNullable: true,
            default: "'{}'",
          },
          {
            name: 'joined_at',
            type: 'timestamptz',
            isNullable: false,
            default: 'now()',
          },
          {
            name: 'last_active_at',
            type: 'timestamptz',
            isNullable: true,
          },
          {
            name: 'left_at',
            type: 'timestamptz',
            isNullable: true,
          },
          {
            name: 'invited_by',
            type: 'uuid',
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

    // Create indexes for community_groups
    await queryRunner.query(
      `CREATE INDEX idx_community_groups_org_id ON community_groups (organization_id);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_community_groups_created_by ON community_groups (created_by);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_community_groups_slug ON community_groups (slug);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_community_groups_status ON community_groups (status);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_community_groups_type ON community_groups (type);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_community_groups_featured ON community_groups (is_featured);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_community_groups_created_at ON community_groups (created_at);`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX uniq_community_groups_org_slug ON community_groups (organization_id, slug);`,
    );

    // Create indexes for community_group_members
    await queryRunner.query(
      `CREATE INDEX idx_community_group_members_group_id ON community_group_members (group_id);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_community_group_members_user_id ON community_group_members (user_id);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_community_group_members_role ON community_group_members (role);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_community_group_members_status ON community_group_members (status);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_community_group_members_joined_at ON community_group_members (joined_at);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_community_group_members_last_active ON community_group_members (last_active_at);`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX uniq_community_group_members_group_user ON community_group_members (group_id, user_id);`,
    );

    // Add foreign key constraints
    await queryRunner.createForeignKey(
      'community_groups',
      new TableForeignKey({
        columnNames: ['organization_id'],
        referencedColumnNames: ['id'],
        referencedTableName: 'organization',
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'community_groups',
      new TableForeignKey({
        columnNames: ['created_by'],
        referencedColumnNames: ['id'],
        referencedTableName: 'auth',
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'community_group_members',
      new TableForeignKey({
        columnNames: ['group_id'],
        referencedColumnNames: ['id'],
        referencedTableName: 'community_groups',
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'community_group_members',
      new TableForeignKey({
        columnNames: ['user_id'],
        referencedColumnNames: ['id'],
        referencedTableName: 'auth',
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'community_group_members',
      new TableForeignKey({
        columnNames: ['invited_by'],
        referencedColumnNames: ['id'],
        referencedTableName: 'auth',
        onDelete: 'SET NULL',
      }),
    );

    // Add check constraints
    await queryRunner.query(`
      ALTER TABLE community_groups 
      ADD CONSTRAINT chk_community_groups_name_nonempty 
      CHECK (char_length(trim(name)) > 0)
    `);

    await queryRunner.query(`
      ALTER TABLE community_groups 
      ADD CONSTRAINT chk_community_groups_slug_format 
      CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
    `);

    await queryRunner.query(`
      ALTER TABLE community_groups 
      ADD CONSTRAINT chk_community_groups_member_count_non_negative 
      CHECK (member_count >= 0)
    `);

    await queryRunner.query(`
      ALTER TABLE community_groups 
      ADD CONSTRAINT chk_community_groups_max_members_positive 
      CHECK (max_members IS NULL OR max_members > 0)
    `);

    await queryRunner.query(`
      ALTER TABLE community_group_members 
      ADD CONSTRAINT chk_community_group_members_left_after_joined 
      CHECK (left_at IS NULL OR left_at >= joined_at)
    `);

    await queryRunner.query(`
      ALTER TABLE community_group_members 
      ADD CONSTRAINT chk_community_group_members_last_active_after_joined 
      CHECK (last_active_at IS NULL OR last_active_at >= joined_at)
    `);

    // Create trigger to update member_count
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION update_community_group_member_count()
      RETURNS TRIGGER AS $$
      BEGIN
        IF TG_OP = 'INSERT' AND NEW.status = 'active' THEN
          UPDATE community_groups 
          SET member_count = member_count + 1 
          WHERE id = NEW.group_id;
        ELSIF TG_OP = 'UPDATE' THEN
          IF OLD.status = 'active' AND NEW.status != 'active' THEN
            UPDATE community_groups 
            SET member_count = member_count - 1 
            WHERE id = NEW.group_id;
          ELSIF OLD.status != 'active' AND NEW.status = 'active' THEN
            UPDATE community_groups 
            SET member_count = member_count + 1 
            WHERE id = NEW.group_id;
          END IF;
        ELSIF TG_OP = 'DELETE' AND OLD.status = 'active' THEN
          UPDATE community_groups 
          SET member_count = member_count - 1 
          WHERE id = OLD.group_id;
        END IF;
        RETURN COALESCE(NEW, OLD);
      END;
      $$ LANGUAGE plpgsql;
    `);

    await queryRunner.query(`
      CREATE TRIGGER trigger_update_community_group_member_count
      AFTER INSERT OR UPDATE OR DELETE ON community_group_members
      FOR EACH ROW EXECUTE FUNCTION update_community_group_member_count();
    `);

    // Create trigger to update updated_at
    // NOTE: update_updated_at_column() function already exists from CreateAuthTable migration
    // Using CREATE OR REPLACE to ensure it exists (idempotent)
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION update_updated_at_column()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = now();
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);

    await queryRunner.query(`
      CREATE TRIGGER trigger_community_groups_updated_at
      BEFORE UPDATE ON community_groups
      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    `);

    await queryRunner.query(`
      CREATE TRIGGER trigger_community_group_members_updated_at
      BEFORE UPDATE ON community_group_members
      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop triggers
    await queryRunner.query(`
      DROP TRIGGER IF EXISTS trigger_community_group_members_updated_at ON community_group_members;
    `);
    await queryRunner.query(`
      DROP TRIGGER IF EXISTS trigger_community_groups_updated_at ON community_groups;
    `);
    await queryRunner.query(`
      DROP TRIGGER IF EXISTS trigger_update_community_group_member_count ON community_group_members;
    `);

    // Drop functions (only drop function created in THIS migration)
    // NOTE: update_updated_at_column() was created in earlier migration (CreateAuthTable)
    // and is used by other tables, so we DON'T drop it here
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS update_community_group_member_count();`,
    );

    // Drop dependent tables first (these may have been created manually or by other migrations)
    // Use CASCADE to drop foreign key constraints automatically
    await queryRunner.query(
      `DROP TABLE IF EXISTS community_group_assessments CASCADE;`,
    );
    await queryRunner.query(
      `DROP TABLE IF EXISTS community_group_invitations CASCADE;`,
    );

    // Drop tables created by this migration
    await queryRunner.dropTable('community_group_members', true);
    await queryRunner.dropTable('community_groups', true);

    // Drop enums
    await queryRunner.query(`DROP TYPE IF EXISTS group_member_status;`);
    await queryRunner.query(`DROP TYPE IF EXISTS group_role;`);
    await queryRunner.query(`DROP TYPE IF EXISTS group_status;`);
    await queryRunner.query(`DROP TYPE IF EXISTS group_type;`);
  }
}
