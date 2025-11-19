import type { MigrationInterface, QueryRunner } from 'typeorm';
import { Table, TableForeignKey } from 'typeorm';

export class Assessment1762188633642 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Ensure required extensions exist
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto;`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS citext;`);

    // Create enums if not exist
    await queryRunner.query(`
          DO $do$
          BEGIN
            IF NOT EXISTS (
              SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
              WHERE t.typname = 'assessment_category' AND n.nspname = 'public'
            ) THEN
              CREATE TYPE assessment_category AS ENUM (
                'aptitude',
                'soft_skills',
                'technical',
                'communication'
              );
            END IF;
          END
          $do$;
        `);

    await queryRunner.query(`
          DO $do$
          BEGIN
            IF NOT EXISTS (
              SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
              WHERE t.typname = 'assessment_type' AND n.nspname = 'public'
            ) THEN
              CREATE TYPE assessment_type AS ENUM (
                'mcq',
                'written',
                'ai_mock_interview'
              );
            END IF;
          END
          $do$;
        `);

    await queryRunner.query(`
          DO $do$
          BEGIN
            IF NOT EXISTS (
              SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
              WHERE t.typname = 'assessment_creation_method' AND n.nspname = 'public'
            ) THEN
              CREATE TYPE assessment_creation_method AS ENUM (
                'manual',
                'ai_generated',
                'hybrid'
              );
            END IF;
          END
          $do$;
        `);

    await queryRunner.query(`
          DO $do$
          BEGIN
            IF NOT EXISTS (
              SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
              WHERE t.typname = 'assessment_difficulty_level' AND n.nspname = 'public'
            ) THEN
              CREATE TYPE assessment_difficulty_level AS ENUM (
                'easy',
                'medium',
                'hard',
                'expert'
              );
            END IF;
          END
          $do$;
        `);

    // Drop table if exists (idempotent for re-runs in dev)
    await queryRunner.query(`DROP TABLE IF EXISTS "assessments" CASCADE;`);

    // Create assessments table
    await queryRunner.createTable(
      new Table({
        name: 'assessments',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'gen_random_uuid()',
          },
          { name: 'organization_id', type: 'uuid', isNullable: false },
          { name: 'domain', type: 'varchar', length: '200', isNullable: true },
          {
            name: 'category',
            type: 'enum',
            enumName: 'assessment_category',
            enum: ['aptitude', 'soft_skills', 'technical', 'communication'],
            isNullable: false,
          },
          { name: 'created_by', type: 'uuid', isNullable: false },
          { name: 'title', type: 'varchar', length: '200', isNullable: false },
          { name: 'description', type: 'text', isNullable: true },
          { name: 'slug', type: 'varchar', length: '200', isNullable: false },
          { name: 'instruction', type: 'text', isNullable: true },
          {
            name: 'assessment_type',
            type: 'enum',
            enumName: 'assessment_type',
            enum: ['mcq', 'written', 'ai_mock_interview'],
            isNullable: false,
          },
          {
            name: 'creation_method',
            type: 'enum',
            enumName: 'assessment_creation_method',
            enum: ['manual', 'ai_generated', 'hybrid'],
            isNullable: false,
            default: "'manual'",
          },
          {
            name: 'difficulty_level',
            type: 'enum',
            enumName: 'assessment_difficulty_level',
            enum: ['easy', 'medium', 'hard', 'expert'],
            isNullable: false,
            default: "'medium'",
          },
          { name: 'duration_minutes', type: 'integer', isNullable: true },
          { name: 'total_questions', type: 'integer', isNullable: true },
          {
            name: 'passing_score',
            type: 'decimal',
            precision: 5,
            scale: 2,
            isNullable: true,
          },
          { name: 'max_attempts', type: 'integer', isNullable: true },
          {
            name: 'is_published',
            type: 'boolean',
            isNullable: false,
            default: false,
          },
          {
            name: 'is_active',
            type: 'boolean',
            isNullable: false,
            default: true,
          },
          { name: 'scheduled_start_at', type: 'timestamptz', isNullable: true },
          { name: 'scheduled_end_at', type: 'timestamptz', isNullable: true },
          {
            name: 'settings',
            type: 'jsonb',
            isNullable: true,
            default: "'{}'",
          },
          {
            name: 'ai_config',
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
          { name: 'deleted_at', type: 'timestamptz', isNullable: true },
        ],
      }),
      true,
    );

    // Indexes
    await queryRunner.query(
      `CREATE INDEX idx_assessments_org_id ON assessments (organization_id);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_assessments_created_by ON assessments (created_by);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_assessments_category ON assessments (category);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_assessments_type ON assessments (assessment_type);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_assessments_difficulty ON assessments (difficulty_level);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_assessments_published ON assessments (is_published);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_assessments_active ON assessments (is_active);`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX uniq_assessments_org_slug ON assessments (organization_id, slug);`,
    );

    // Foreign keys
    await queryRunner.createForeignKey(
      'assessments',
      new TableForeignKey({
        name: 'fk_assessments_organization_id',
        columnNames: ['organization_id'],
        referencedTableName: 'organization',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'assessments',
      new TableForeignKey({
        name: 'fk_assessments_created_by',
        columnNames: ['created_by'],
        referencedTableName: 'auth',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    // Check constraints
    await queryRunner.query(`
          ALTER TABLE assessments
          ADD CONSTRAINT chk_assessments_title_nonempty
          CHECK (char_length(trim(title)) > 0)
        `);

    await queryRunner.query(`
          ALTER TABLE assessments
          ADD CONSTRAINT chk_assessments_slug_format
          CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
        `);

    await queryRunner.query(`
          ALTER TABLE assessments
          ADD CONSTRAINT chk_assessments_duration_positive
          CHECK (duration_minutes IS NULL OR duration_minutes > 0)
        `);

    await queryRunner.query(`
          ALTER TABLE assessments
          ADD CONSTRAINT chk_assessments_total_questions_nonnegative
          CHECK (total_questions IS NULL OR total_questions >= 0)
        `);

    await queryRunner.query(`
          ALTER TABLE assessments
          ADD CONSTRAINT chk_assessments_passing_score_range
          CHECK (passing_score IS NULL OR (passing_score >= 0 AND passing_score <= 100))
        `);

    await queryRunner.query(`
          ALTER TABLE assessments
          ADD CONSTRAINT chk_assessments_schedule_order
          CHECK (scheduled_end_at IS NULL OR scheduled_start_at IS NULL OR scheduled_end_at >= scheduled_start_at)
        `);

    // Ensure updated_at trigger exists and attach to table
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
          CREATE TRIGGER trigger_assessments_updated_at
          BEFORE UPDATE ON assessments
          FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop trigger
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS trigger_assessments_updated_at ON assessments;`,
    );

    // Drop table
    await queryRunner.dropTable('assessments', true);

    // Drop enums
    await queryRunner.query(`DROP TYPE IF EXISTS assessment_difficulty_level;`);
    await queryRunner.query(`DROP TYPE IF EXISTS assessment_creation_method;`);
    await queryRunner.query(`DROP TYPE IF EXISTS assessment_type;`);
    await queryRunner.query(`DROP TYPE IF EXISTS assessment_category;`);
  }
}
