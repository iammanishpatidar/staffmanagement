import type { MigrationInterface, QueryRunner } from 'typeorm';
import { Table, TableForeignKey } from 'typeorm';

export class AssessmentAttempt1762191367131 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Ensure extensions
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto;`);

    // Create enums if not exists
    await queryRunner.query(`
          DO $do$
          BEGIN
            IF NOT EXISTS (
              SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
              WHERE t.typname = 'assessment_attempt_status' AND n.nspname = 'public'
            ) THEN
              CREATE TYPE assessment_attempt_status AS ENUM (
                'in_progress',
                'completed',
                'submitted',
                'abandoned',
                'timed_out'
              );
            END IF;
          END
          $do$;
        `);

    // Idempotent drop (dev convenience)
    await queryRunner.query(
      `DROP TABLE IF EXISTS "assessment_attempts" CASCADE;`,
    );

    // Create table
    await queryRunner.createTable(
      new Table({
        name: 'assessment_attempts',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'gen_random_uuid()',
          },
          { name: 'assessment_id', type: 'uuid', isNullable: false },
          { name: 'user_id', type: 'uuid', isNullable: false },
          {
            name: 'attempt_number',
            type: 'integer',
            isNullable: false,
            default: 1,
          },
          {
            name: 'status',
            type: 'enum',
            enumName: 'assessment_attempt_status',
            enum: [
              'in_progress',
              'completed',
              'submitted',
              'abandoned',
              'timed_out',
            ],
            isNullable: false,
            default: "'in_progress'",
          },
          {
            name: 'started_at',
            type: 'timestamptz',
            isNullable: false,
            default: 'now()',
          },
          { name: 'submitted_at', type: 'timestamptz', isNullable: true },
          { name: 'time_spent_seconds', type: 'integer', isNullable: true },
          {
            name: 'score',
            type: 'decimal',
            precision: 10,
            scale: 2,
            isNullable: true,
          },
          {
            name: 'is_passed',
            type: 'boolean',
            isNullable: false,
            default: false,
          },
          { name: 'answers', type: 'jsonb', isNullable: true, default: "'{}'" },
          {
            name: 'ai_feedback',
            type: 'jsonb',
            isNullable: true,
            default: "'{}'",
          },
          {
            name: 'evaluation_status',
            type: 'varchar',
            length: '50',
            isNullable: true,
          },
          { name: 'evaluated_by', type: 'uuid', isNullable: true },
          { name: 'evaluated_at', type: 'timestamptz', isNullable: true },
          { name: 'evaluation_notes', type: 'text', isNullable: true },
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
        ],
      }),
      true,
    );

    // Indexes
    await queryRunner.query(
      `CREATE INDEX idx_assessment_attempts_assessment_id ON assessment_attempts (assessment_id);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_assessment_attempts_user_id ON assessment_attempts (user_id);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_assessment_attempts_status ON assessment_attempts (status);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_assessment_attempts_is_passed ON assessment_attempts (is_passed);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_assessment_attempts_created_at ON assessment_attempts (created_at);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_assessment_attempts_submitted_at ON assessment_attempts (submitted_at);`,
    );

    // Uniqueness: attempt number per (assessment,user)
    await queryRunner.query(`
          CREATE UNIQUE INDEX uniq_assessment_attempts_user_assessment_attempt
          ON assessment_attempts (assessment_id, user_id, attempt_number);
        `);

    // FKs
    await queryRunner.createForeignKey(
      'assessment_attempts',
      new TableForeignKey({
        name: 'fk_assessment_attempts_assessment_id',
        columnNames: ['assessment_id'],
        referencedTableName: 'assessments',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'assessment_attempts',
      new TableForeignKey({
        name: 'fk_assessment_attempts_user_id',
        columnNames: ['user_id'],
        referencedTableName: 'auth',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'assessment_attempts',
      new TableForeignKey({
        name: 'fk_assessment_attempts_evaluated_by',
        columnNames: ['evaluated_by'],
        referencedTableName: 'auth',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }),
    );

    // Constraints
    await queryRunner.query(`
          ALTER TABLE assessment_attempts
          ADD CONSTRAINT chk_assessment_attempts_attempt_number_positive
          CHECK (attempt_number > 0)
        `);

    await queryRunner.query(`
          ALTER TABLE assessment_attempts
          ADD CONSTRAINT chk_assessment_attempts_time_spent_nonnegative
          CHECK (time_spent_seconds IS NULL OR time_spent_seconds >= 0)
        `);

    await queryRunner.query(`
          ALTER TABLE assessment_attempts
          ADD CONSTRAINT chk_assessment_attempts_score_range
          CHECK (score IS NULL OR (score >= 0 AND score <= 100))
        `);

    await queryRunner.query(`
          ALTER TABLE assessment_attempts
          ADD CONSTRAINT chk_assessment_attempts_submission_after_start
          CHECK (submitted_at IS NULL OR submitted_at >= started_at)
        `);

    // Trigger for updated_at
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
          CREATE TRIGGER trigger_assessment_attempts_updated_at
          BEFORE UPDATE ON assessment_attempts
          FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS trigger_assessment_attempts_updated_at ON assessment_attempts;`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS uniq_assessment_attempts_user_assessment_attempt;`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_assessment_attempts_submitted_at;`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_assessment_attempts_created_at;`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_assessment_attempts_is_passed;`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_assessment_attempts_status;`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_assessment_attempts_user_id;`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_assessment_attempts_assessment_id;`,
    );
    await queryRunner.dropTable('assessment_attempts', true);
    await queryRunner.query(`DROP TYPE IF EXISTS assessment_attempt_status;`);
  }
}
