import type { MigrationInterface, QueryRunner } from 'typeorm';
import { Table, TableForeignKey } from 'typeorm';

export class RefreshToken1757964685909 implements MigrationInterface {
  name = 'RefreshToken1757964685909';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto;`);

    // Drop table if exists
    await queryRunner.query(`DROP TABLE IF EXISTS "refresh_token" CASCADE;`);

    await queryRunner.createTable(
      new Table({
        name: 'refresh_token',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'gen_random_uuid()',
          },
          { name: 'family_id', type: 'uuid', isNullable: false },
          { name: 'session_id', type: 'uuid', isNullable: false },
          { name: 'auth_id', type: 'uuid', isNullable: false },
          {
            name: 'token_hash',
            type: 'text',
            isNullable: false,
            isUnique: true,
          },
          {
            name: 'issued_at',
            type: 'timestamptz',
            isNullable: false,
            default: 'now()',
          },
          { name: 'expires_at', type: 'timestamptz', isNullable: false },
          { name: 'consumed_at', type: 'timestamptz', isNullable: true },
          { name: 'replaced_by_id', type: 'uuid', isNullable: true },
          { name: 'invalidated_at', type: 'timestamptz', isNullable: true },
          {
            name: 'detected_reuse',
            type: 'boolean',
            isNullable: false,
            default: false,
          },
          {
            name: 'current',
            type: 'boolean',
            isNullable: false,
            default: true,
          },
        ],
      }),
      true,
    );

    // FKs
    await queryRunner.createForeignKey(
      'refresh_token',
      new TableForeignKey({
        name: 'fk_refresh_token_session_id',
        columnNames: ['session_id'],
        referencedTableName: 'session',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'refresh_token',
      new TableForeignKey({
        name: 'fk_refresh_token_auth_id',
        columnNames: ['auth_id'],
        referencedTableName: 'auth',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );

    await queryRunner.createForeignKey(
      'refresh_token',
      new TableForeignKey({
        name: 'fk_refresh_token_replaced_by',
        columnNames: ['replaced_by_id'],
        referencedTableName: 'refresh_token',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }),
    );

    // CHECK constraints with IF NOT EXISTS
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "refresh_token"
        ADD CONSTRAINT "chk_expires_after_issued"
        CHECK (expires_at > issued_at);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "refresh_token"
        ADD CONSTRAINT "chk_consumed_after_issued"
        CHECK (consumed_at IS NULL OR consumed_at >= issued_at);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "refresh_token"
        ADD CONSTRAINT "chk_invalidated_after_issued"
        CHECK (invalidated_at IS NULL OR invalidated_at >= issued_at);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "refresh_token"
        ADD CONSTRAINT "chk_not_future_issued"
        CHECK (issued_at <= NOW() + INTERVAL '1 minute');
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "refresh_token"
        ADD CONSTRAINT "chk_token_hash_not_empty"
        CHECK (char_length(trim(token_hash)) > 0);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "refresh_token"
        ADD CONSTRAINT "chk_current_token_logic"
        CHECK (
          (current = true AND consumed_at IS NULL AND invalidated_at IS NULL)
          OR (current = false)
        );
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "refresh_token"
        ADD CONSTRAINT "chk_replaced_by_different"
        CHECK (replaced_by_id IS NULL OR replaced_by_id <> id);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    // Indexes
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uniq_current_token_per_session"
      ON "refresh_token" ("session_id")
      WHERE "current" = true;
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_refresh_token_family_issued"
      ON "refresh_token" ("family_id", "issued_at" DESC);
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_refresh_token_session_current"
      ON "refresh_token" ("session_id")
      WHERE "current" = true;
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_refresh_token_auth_active"
      ON "refresh_token" ("auth_id", "expires_at")
      WHERE "current" = true AND "invalidated_at" IS NULL;
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_refresh_token_expires_at"
      ON "refresh_token" ("expires_at");
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_refresh_token_expires_at_not_invalidated"
      ON "refresh_token" ("expires_at")
      WHERE "invalidated_at" IS NULL;
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_refresh_token_reuse_detection"
      ON "refresh_token" ("consumed_at", "detected_reuse")
      WHERE "consumed_at" IS NOT NULL;
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_refresh_token_chain_traversal"
      ON "refresh_token" ("replaced_by_id")
      WHERE "replaced_by_id" IS NOT NULL;
    `);

    // Functions
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS public.fn_rotate_refresh_token(UUID, TEXT, TIMESTAMPTZ);`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS public.fn_invalidate_token_family(UUID, TEXT);`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS public.fn_validate_refresh_token(UUID);`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS public.fn_cleanup_expired_refresh_tokens(INTEGER, INTEGER);`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS public.fn_get_token_family_chain(UUID);`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS public.fn_refresh_token_analytics();`,
    );

    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION public.fn_rotate_refresh_token(
        p_current_id UUID,
        p_new_token_hash TEXT,
        p_new_expires_at TIMESTAMPTZ DEFAULT NULL
      )
      RETURNS TABLE(
        new_id UUID,
        family_id UUID,
        session_id UUID,
        auth_id UUID,
        success BOOLEAN,
        error_code TEXT
      )
      LANGUAGE plpgsql
      AS $$
      DECLARE
        v_current_token RECORD;
        v_new_id UUID;
        v_new_expires_at TIMESTAMPTZ;
      BEGIN
        v_new_expires_at := COALESCE(p_new_expires_at, NOW() + INTERVAL '24 hours');

        SELECT rt.id, rt.family_id, rt.session_id, rt.auth_id,
               rt.current, rt.consumed_at, rt.invalidated_at, rt.detected_reuse
        INTO v_current_token
        FROM refresh_token rt
        WHERE rt.id = p_current_id
        FOR UPDATE;

        IF NOT FOUND THEN
          RETURN QUERY SELECT NULL::UUID, NULL::UUID, NULL::UUID, NULL::UUID, false, 'TOKEN_NOT_FOUND';
          RETURN;
        END IF;

        IF NOT v_current_token.current THEN
          RETURN QUERY SELECT NULL::UUID, NULL::UUID, NULL::UUID, NULL::UUID, false, 'TOKEN_NOT_CURRENT';
          RETURN;
        END IF;

        IF v_current_token.consumed_at IS NOT NULL THEN
          UPDATE refresh_token
          SET detected_reuse = true, invalidated_at = NOW(), current = false
          WHERE family_id = v_current_token.family_id;

          RETURN QUERY SELECT NULL::UUID, v_current_token.family_id, v_current_token.session_id, v_current_token.auth_id, false, 'TOKEN_REUSE_DETECTED';
          RETURN;
        END IF;

        IF v_current_token.invalidated_at IS NOT NULL THEN
          RETURN QUERY SELECT NULL::UUID, v_current_token.family_id, v_current_token.session_id, v_current_token.auth_id, false, 'TOKEN_INVALIDATED';
          RETURN;
        END IF;

        v_new_id := gen_random_uuid();

        UPDATE refresh_token
        SET consumed_at = NOW(),
            current = false,
            replaced_by_id = v_new_id
        WHERE id = p_current_id;

        INSERT INTO refresh_token (
          id, family_id, session_id, auth_id, token_hash,
          issued_at, expires_at, current
        ) VALUES (
          v_new_id, v_current_token.family_id, v_current_token.session_id,
          v_current_token.auth_id, p_new_token_hash, NOW(), v_new_expires_at, true
        );

        RETURN QUERY SELECT v_new_id, v_current_token.family_id, v_current_token.session_id, v_current_token.auth_id, true, 'SUCCESS'::TEXT;
      END;
      $$;
    `);

    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION public.fn_invalidate_token_family(
        p_family_id UUID,
        p_reason TEXT DEFAULT 'SECURITY_BREACH'
      )
      RETURNS INTEGER
      LANGUAGE plpgsql
      AS $$
      DECLARE
        invalidated_count INTEGER;
      BEGIN
        UPDATE refresh_token
        SET invalidated_at = NOW(),
            current = false,
            detected_reuse = CASE WHEN p_reason = 'REUSE_DETECTED' THEN true ELSE detected_reuse END
        WHERE family_id = p_family_id
          AND invalidated_at IS NULL;

        GET DIAGNOSTICS invalidated_count = ROW_COUNT;

        IF p_reason IN ('SECURITY_BREACH', 'REUSE_DETECTED') THEN
          UPDATE "session"
          SET revoked_at = NOW()
          WHERE id IN (
            SELECT DISTINCT session_id
            FROM refresh_token
            WHERE family_id = p_family_id
          ) AND revoked_at IS NULL;
        END IF;

        RETURN invalidated_count;
      END;
      $$;
    `);

    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION public.fn_validate_refresh_token(p_id UUID)
      RETURNS TABLE(
        valid BOOLEAN,
        family_id UUID,
        session_id UUID,
        auth_id UUID,
        expires_at TIMESTAMPTZ,
        error_code TEXT
      )
      LANGUAGE plpgsql
      AS $$
      DECLARE
        v_token RECORD;
      BEGIN
        SELECT rt.id, rt.family_id, rt.session_id, rt.auth_id, rt.expires_at,
               rt.current, rt.consumed_at, rt.invalidated_at, rt.detected_reuse,
               s.revoked_at AS session_revoked_at
        INTO v_token
        FROM refresh_token rt
        JOIN "session" s ON s.id = rt.session_id
        WHERE rt.id = p_id;

        IF NOT FOUND THEN
          RETURN QUERY SELECT false, NULL::UUID, NULL::UUID, NULL::UUID, NULL::TIMESTAMPTZ, 'TOKEN_NOT_FOUND';
          RETURN;
        END IF;

        IF v_token.expires_at <= NOW() THEN
          RETURN QUERY SELECT false, v_token.family_id, v_token.session_id, v_token.auth_id, v_token.expires_at, 'TOKEN_EXPIRED';
          RETURN;
        END IF;

        IF NOT v_token.current THEN
          RETURN QUERY SELECT false, v_token.family_id, v_token.session_id, v_token.auth_id, v_token.expires_at, 'TOKEN_NOT_CURRENT';
          RETURN;
        END IF;

        IF v_token.consumed_at IS NOT NULL THEN
          RETURN QUERY SELECT false, v_token.family_id, v_token.session_id, v_token.auth_id, v_token.expires_at, 'TOKEN_ALREADY_CONSUMED';
          RETURN;
        END IF;

        IF v_token.invalidated_at IS NOT NULL THEN
          RETURN QUERY SELECT false, v_token.family_id, v_token.session_id, v_token.auth_id, v_token.expires_at, 'TOKEN_INVALIDATED';
          RETURN;
        END IF;

        IF v_token.detected_reuse THEN
          RETURN QUERY SELECT false, v_token.family_id, v_token.session_id, v_token.auth_id, v_token.expires_at, 'REUSE_DETECTED';
          RETURN;
        END IF;

        IF v_token.session_revoked_at IS NOT NULL THEN
          RETURN QUERY SELECT false, v_token.family_id, v_token.session_id, v_token.auth_id, v_token.expires_at, 'SESSION_REVOKED';
          RETURN;
        END IF;

        RETURN QUERY SELECT true, v_token.family_id, v_token.session_id, v_token.auth_id, v_token.expires_at, 'VALID';
      END;
      $$;
    `);

    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION public.fn_cleanup_expired_refresh_tokens(
        expired_retention_days INTEGER DEFAULT 7,
        consumed_retention_days INTEGER DEFAULT 30
      )
      RETURNS TABLE(
        deleted_expired INTEGER,
        deleted_consumed INTEGER,
        preserved_chains INTEGER,
        execution_time_ms INTEGER
      )
      LANGUAGE plpgsql
      AS $$
      DECLARE
        expired_count INTEGER;
        consumed_count INTEGER;
        chains_count INTEGER;
        start_time TIMESTAMPTZ;
        end_time TIMESTAMPTZ;
      BEGIN
        start_time := clock_timestamp();

        WITH expired_tokens AS (
          SELECT id FROM refresh_token
          WHERE expires_at < NOW() - INTERVAL '1 day' * expired_retention_days
            AND replaced_by_id IS NULL
            AND NOT EXISTS (
              SELECT 1 FROM refresh_token rt2 WHERE rt2.replaced_by_id = refresh_token.id
            )
          LIMIT 5000
        )
        DELETE FROM refresh_token
        WHERE id IN (SELECT id FROM expired_tokens);

        GET DIAGNOSTICS expired_count = ROW_COUNT;

        WITH old_consumed AS (
          SELECT id FROM refresh_token
          WHERE consumed_at < NOW() - INTERVAL '1 day' * consumed_retention_days
            AND invalidated_at IS NULL
            AND NOT detected_reuse
          LIMIT 5000
        )
        DELETE FROM refresh_token
        WHERE id IN (SELECT id FROM old_consumed);

        GET DIAGNOSTICS consumed_count = ROW_COUNT;

        SELECT COUNT(DISTINCT family_id)::INTEGER
        INTO chains_count
        FROM refresh_token
        WHERE replaced_by_id IS NOT NULL;

        end_time := clock_timestamp();

        RETURN QUERY SELECT
          expired_count,
          consumed_count,
          chains_count,
          EXTRACT(MILLISECONDS FROM (end_time - start_time))::INTEGER;
      END;
      $$;
    `);

    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION public.fn_get_token_family_chain(p_family_id UUID)
      RETURNS TABLE(
        id UUID,
        issued_at TIMESTAMPTZ,
        expires_at TIMESTAMPTZ,
        consumed_at TIMESTAMPTZ,
        replaced_by_id UUID,
        current BOOLEAN,
        invalidated_at TIMESTAMPTZ,
        detected_reuse BOOLEAN,
        chain_position INTEGER
      )
      LANGUAGE plpgsql
      AS $$
      BEGIN
        RETURN QUERY
        WITH RECURSIVE token_chain AS (
          SELECT rt.id, rt.issued_at, rt.expires_at, rt.consumed_at, rt.replaced_by_id,
                 rt.current, rt.invalidated_at, rt.detected_reuse, 1 AS chain_position
          FROM refresh_token rt
          WHERE rt.family_id = p_family_id
            AND NOT EXISTS (SELECT 1 FROM refresh_token rt2 WHERE rt2.replaced_by_id = rt.id)

          UNION ALL

          SELECT rt.id, rt.issued_at, rt.expires_at, rt.consumed_at, rt.replaced_by_id,
                 rt.current, rt.invalidated_at, rt.detected_reuse, tc.chain_position + 1
          FROM refresh_token rt
          JOIN token_chain tc ON rt.id = tc.replaced_by_id
        )
        SELECT * FROM token_chain ORDER BY chain_position;
      END;
      $$;
    `);

    // MV + index + refresh helper
    await queryRunner.query(`
      CREATE MATERIALIZED VIEW mv_refresh_token_analytics AS
      SELECT
        DATE_TRUNC('hour', issued_at) AS hour,
        COUNT(*) AS tokens_issued,
        COUNT(*) FILTER (WHERE consumed_at IS NOT NULL) AS tokens_consumed,
        COUNT(*) FILTER (WHERE current = true) AS tokens_active,
        COUNT(*) FILTER (WHERE detected_reuse = true) AS reuse_attempts,
        COUNT(*) FILTER (WHERE invalidated_at IS NOT NULL) AS tokens_invalidated,
        COUNT(*) FILTER (WHERE expires_at <= NOW()) AS tokens_expired,
        COUNT(DISTINCT family_id) AS unique_families,
        COUNT(DISTINCT session_id) AS unique_sessions,
        COUNT(DISTINCT auth_id) AS unique_users,
        AVG(EXTRACT(EPOCH FROM (expires_at - issued_at))/3600) AS avg_validity_hours
      FROM refresh_token
      WHERE issued_at >= NOW() - INTERVAL '30 days'
      GROUP BY DATE_TRUNC('hour', issued_at)
      ORDER BY hour DESC;
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_refresh_token_analytics_hour
      ON mv_refresh_token_analytics(hour);
    `);

    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION public.fn_refresh_token_analytics()
      RETURNS VOID
      LANGUAGE plpgsql
      AS $$
      BEGIN
        REFRESH MATERIALIZED VIEW CONCURRENTLY mv_refresh_token_analytics;
      END;
      $$;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Functions
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS public.fn_refresh_token_analytics();`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS public.fn_get_token_family_chain(UUID);`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS public.fn_cleanup_expired_refresh_tokens(INTEGER, INTEGER);`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS public.fn_validate_refresh_token(UUID);`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS public.fn_invalidate_token_family(UUID, TEXT);`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS public.fn_rotate_refresh_token(UUID, TEXT, TIMESTAMPTZ);`,
    );

    // MV index then MV
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_mv_refresh_token_analytics_hour;`,
    );
    await queryRunner.query(
      `DROP MATERIALIZED VIEW IF EXISTS mv_refresh_token_analytics;`,
    );

    // Indexes
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_refresh_token_chain_traversal";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_refresh_token_reuse_detection";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_refresh_token_expires_at_not_invalidated";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_refresh_token_expires_at";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_refresh_token_auth_active";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_refresh_token_session_current";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "idx_refresh_token_family_issued";`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "uniq_current_token_per_session";`,
    );

    // FKs
    await queryRunner.dropForeignKey(
      'refresh_token',
      'fk_refresh_token_replaced_by',
    );
    await queryRunner.dropForeignKey(
      'refresh_token',
      'fk_refresh_token_auth_id',
    );
    await queryRunner.dropForeignKey(
      'refresh_token',
      'fk_refresh_token_session_id',
    );

    // Table
    await queryRunner.dropTable('refresh_token', true);
  }
}
