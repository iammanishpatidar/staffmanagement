import type { MigrationInterface, QueryRunner } from 'typeorm';
import { Table, TableForeignKey } from 'typeorm';

export class AssessmentAnalytics1762192659086 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Ensure extensions
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto;`);

    // Enums
    await queryRunner.query(`
          DO $do$
          BEGIN
            IF NOT EXISTS (
              SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
              WHERE t.typname = 'placement_readiness_t' AND n.nspname = 'public'
            ) THEN
              CREATE TYPE placement_readiness_t AS ENUM (
                'not_ready',
                'ready',
                'highly_ready'
              );
            END IF;
          END
          $do$;
        `);

    // Idempotent drop in dev
    await queryRunner.query(
      `DROP TABLE IF EXISTS "assessment_analytics" CASCADE;`,
    );

    // Table
    await queryRunner.createTable(
      new Table({
        name: 'assessment_analytics',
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
          { name: 'attempt_id', type: 'uuid', isNullable: true },
          {
            name: 'total_attempts',
            type: 'integer',
            isNullable: false,
            default: 0,
          },
          {
            name: 'best_score',
            type: 'decimal',
            precision: 10,
            scale: 2,
            isNullable: true,
          },
          {
            name: 'average_score',
            type: 'decimal',
            precision: 10,
            scale: 2,
            isNullable: true,
          },
          {
            name: 'skill_breakdown',
            type: 'jsonb',
            isNullable: true,
            default: "'{}'",
          },
          {
            name: 'domain_score',
            type: 'decimal',
            precision: 10,
            scale: 2,
            isNullable: true,
          },
          {
            name: 'category_score',
            type: 'decimal',
            precision: 10,
            scale: 2,
            isNullable: true,
          },
          {
            name: 'improvement_trend',
            type: 'jsonb',
            isNullable: true,
            default: "'{}'",
          },
          { name: 'strengths', type: 'text', isArray: true, isNullable: true },
          { name: 'weaknesses', type: 'text', isArray: true, isNullable: true },
          {
            name: 'recommendations',
            type: 'text',
            isArray: true,
            isNullable: true,
          },
          {
            name: 'placement_readiness',
            type: 'placement_readiness_t',
            isNullable: true,
          },
          {
            name: 'score',
            type: 'decimal',
            precision: 10,
            scale: 2,
            isNullable: true,
          },
          { name: 'last_analyzed_at', type: 'timestamptz', isNullable: true },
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
      `CREATE INDEX idx_assessment_analytics_assessment_id ON assessment_analytics (assessment_id);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_assessment_analytics_user_id ON assessment_analytics (user_id);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_assessment_analytics_attempt_id ON assessment_analytics (attempt_id);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_assessment_analytics_readiness ON assessment_analytics (placement_readiness);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_assessment_analytics_score ON assessment_analytics (score);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_assessment_analytics_last_analyzed ON assessment_analytics (last_analyzed_at);`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_assessment_analytics_created_at ON assessment_analytics (created_at);`,
    );

    // At most one analytics row per user per assessment
    await queryRunner.query(`
          CREATE UNIQUE INDEX uniq_assessment_analytics_assessment_user
          ON assessment_analytics (assessment_id, user_id);
        `);

    // Foreign keys
    await queryRunner.createForeignKey(
      'assessment_analytics',
      new TableForeignKey({
        name: 'fk_assessment_analytics_assessment_id',
        columnNames: ['assessment_id'],
        referencedTableName: 'assessments',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'assessment_analytics',
      new TableForeignKey({
        name: 'fk_assessment_analytics_user_id',
        columnNames: ['user_id'],
        referencedTableName: 'auth',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'assessment_analytics',
      new TableForeignKey({
        name: 'fk_assessment_analytics_attempt_id',
        columnNames: ['attempt_id'],
        referencedTableName: 'assessment_attempts',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }),
    );

    // Constraints
    await queryRunner.query(`
          ALTER TABLE assessment_analytics
          ADD CONSTRAINT chk_assessment_analytics_total_attempts_nonnegative
          CHECK (total_attempts >= 0)
        `);

    await queryRunner.query(`
          ALTER TABLE assessment_analytics
          ADD CONSTRAINT chk_assessment_analytics_best_score_range
          CHECK (best_score IS NULL OR (best_score >= 0 AND best_score <= 100))
        `);

    await queryRunner.query(`
          ALTER TABLE assessment_analytics
          ADD CONSTRAINT chk_assessment_analytics_average_score_range
          CHECK (average_score IS NULL OR (average_score >= 0 AND average_score <= 100))
        `);

    await queryRunner.query(`
          ALTER TABLE assessment_analytics
          ADD CONSTRAINT chk_assessment_analytics_domain_score_range
          CHECK (domain_score IS NULL OR (domain_score >= 0 AND domain_score <= 100))
        `);

    await queryRunner.query(`
          ALTER TABLE assessment_analytics
          ADD CONSTRAINT chk_assessment_analytics_category_score_range
          CHECK (category_score IS NULL OR (category_score >= 0 AND category_score <= 100))
        `);

    await queryRunner.query(`
          ALTER TABLE assessment_analytics
          ADD CONSTRAINT chk_assessment_analytics_score_range
          CHECK (score IS NULL OR (score >= 0 AND score <= 100))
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
          CREATE TRIGGER trigger_assessment_analytics_updated_at
          BEFORE UPDATE ON assessment_analytics
          FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS trigger_assessment_analytics_updated_at ON assessment_analytics;`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS uniq_assessment_analytics_assessment_user;`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_assessment_analytics_created_at;`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_assessment_analytics_last_analyzed;`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_assessment_analytics_score;`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_assessment_analytics_readiness;`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_assessment_analytics_attempt_id;`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_assessment_analytics_user_id;`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_assessment_analytics_assessment_id;`,
    );
    await queryRunner.dropTable('assessment_analytics', true);
    await queryRunner.query(`DROP TYPE IF EXISTS placement_readiness_t;`);
  }
}
