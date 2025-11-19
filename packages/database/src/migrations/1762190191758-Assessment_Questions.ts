import type { MigrationInterface, QueryRunner } from 'typeorm';
import { Table, TableForeignKey } from 'typeorm';

export class AssessmentQuestions1762190191758 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Ensure extensions
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto;`);

    // Enums
    await queryRunner.query(`
          DO $do$
          BEGIN
            IF NOT EXISTS (
              SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
              WHERE t.typname = 'assessment_question_type' AND n.nspname = 'public'
            ) THEN
              CREATE TYPE assessment_question_type AS ENUM (
                'mcq_single',
                'mcq_multiple',
                'short_answer',
                'long_answer',
                'code',
                'ai_interview'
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
              WHERE t.typname = 'assessment_question_difficulty' AND n.nspname = 'public'
            ) THEN
              CREATE TYPE assessment_question_difficulty AS ENUM (
                'easy',
                'medium',
                'hard'
              );
            END IF;
          END
          $do$;
        `);

    // Idempotent drop in dev
    await queryRunner.query(
      `DROP TABLE IF EXISTS "assessment_questions" CASCADE;`,
    );

    // Table
    await queryRunner.createTable(
      new Table({
        name: 'assessment_questions',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'gen_random_uuid()',
          },
          { name: 'assessment_id', type: 'uuid', isNullable: false },
          {
            name: 'question_type',
            type: 'enum',
            enumName: 'assessment_question_type',
            enum: [
              'mcq_single',
              'mcq_multiple',
              'short_answer',
              'long_answer',
              'code',
              'ai_interview',
            ],
            isNullable: false,
          },
          { name: 'question_text', type: 'text', isNullable: false },
          {
            name: 'question_data',
            type: 'jsonb',
            isNullable: true,
            default: "'{}'",
          },
          {
            name: 'points',
            type: 'decimal',
            precision: 10,
            scale: 2,
            isNullable: true,
          },
          {
            name: 'difficulty',
            type: 'enum',
            enumName: 'assessment_question_difficulty',
            enum: ['easy', 'medium', 'hard'],
            isNullable: false,
            default: "'medium'",
          },
          { name: 'order', type: 'integer', isNullable: true },
          { name: 'time_limit', type: 'integer', isNullable: true },
          { name: 'skill_tags', type: 'text', isArray: true, isNullable: true },
          {
            name: 'is_required',
            type: 'boolean',
            isNullable: false,
            default: false,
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
        ],
      }),
      true,
    );

    // Indexes
    await queryRunner.query(
      `CREATE INDEX idx_assessment_questions_assessment_id ON assessment_questions (assessment_id);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_assessment_questions_type ON assessment_questions (question_type);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_assessment_questions_difficulty ON assessment_questions (difficulty);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_assessment_questions_required ON assessment_questions (is_required);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_assessment_questions_created_at ON assessment_questions (created_at);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_assessment_questions_order ON assessment_questions ("order");`,
    );

    // Unique ordering within an assessment when provided
    await queryRunner.query(`
          CREATE UNIQUE INDEX uniq_assessment_questions_assessment_order
          ON assessment_questions (assessment_id, "order")
          WHERE "order" IS NOT NULL;
        `);

    // FKs
    await queryRunner.createForeignKey(
      'assessment_questions',
      new TableForeignKey({
        name: 'fk_assessment_questions_assessment_id',
        columnNames: ['assessment_id'],
        referencedTableName: 'assessments',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    // Constraints
    await queryRunner.query(`
          ALTER TABLE assessment_questions
          ADD CONSTRAINT chk_assessment_questions_question_text_nonempty
          CHECK (char_length(trim(question_text)) > 0)
        `);

    await queryRunner.query(`
          ALTER TABLE assessment_questions
          ADD CONSTRAINT chk_assessment_questions_points_nonnegative
          CHECK (points IS NULL OR points >= 0)
        `);

    await queryRunner.query(`
          ALTER TABLE assessment_questions
          ADD CONSTRAINT chk_assessment_questions_time_limit_positive
          CHECK (time_limit IS NULL OR time_limit > 0)
        `);

    await queryRunner.query(`
          ALTER TABLE assessment_questions
          ADD CONSTRAINT chk_assessment_questions_order_positive
          CHECK ("order" IS NULL OR "order" > 0)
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
          CREATE TRIGGER trigger_assessment_questions_updated_at
          BEFORE UPDATE ON assessment_questions
          FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS trigger_assessment_questions_updated_at ON assessment_questions;`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS uniq_assessment_questions_assessment_order;`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_assessment_questions_order;`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_assessment_questions_created_at;`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_assessment_questions_required;`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_assessment_questions_difficulty;`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_assessment_questions_type;`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_assessment_questions_assessment_id;`,
    );
    await queryRunner.dropTable('assessment_questions', true);
    await queryRunner.query(
      `DROP TYPE IF EXISTS assessment_question_difficulty;`,
    );
    await queryRunner.query(`DROP TYPE IF EXISTS assessment_question_type;`);
  }
}
