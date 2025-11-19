import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddOAuthFieldsToAuth1758530308245 implements MigrationInterface {
  name = 'AddOAuthFieldsToAuth1758530308245';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Make password_hash nullable (for OAuth users who don't have passwords)
    await queryRunner.query(`
      ALTER TABLE "auth" 
      ALTER COLUMN "password_hash" DROP NOT NULL;
    `);

    // Add OAuth provider fields
    await queryRunner.query(`
      ALTER TABLE "auth" 
      ADD COLUMN IF NOT EXISTS "oauth_provider" VARCHAR(50) NULL;
    `);

    await queryRunner.query(`
      ALTER TABLE "auth" 
      ADD COLUMN IF NOT EXISTS "oauth_provider_id" VARCHAR(255) NULL;
    `);

    // Add profile fields
    await queryRunner.query(`
      ALTER TABLE "auth" 
      ADD COLUMN IF NOT EXISTS "profile_picture_url" TEXT NULL;
    `);

    await queryRunner.query(`
      ALTER TABLE "auth" 
      ADD COLUMN IF NOT EXISTS "first_name" VARCHAR(100) NULL;
    `);

    await queryRunner.query(`
      ALTER TABLE "auth" 
      ADD COLUMN IF NOT EXISTS "last_name" VARCHAR(100) NULL;
    `);

    // Add index for OAuth lookups
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_auth_oauth_provider" 
      ON "auth" ("oauth_provider", "oauth_provider_id") 
      WHERE "oauth_provider" IS NOT NULL;
    `);

    // Add check constraint to ensure OAuth users have provider_id
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "auth"
        ADD CONSTRAINT "chk_auth_oauth_consistency"
        CHECK (
          (oauth_provider IS NULL AND oauth_provider_id IS NULL) OR
          (oauth_provider IS NOT NULL AND oauth_provider_id IS NOT NULL)
        );
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    // Add check constraint for password: either password_hash or oauth_provider must be present
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "auth"
        ADD CONSTRAINT "chk_auth_has_credential"
        CHECK (
          password_hash IS NOT NULL OR oauth_provider IS NOT NULL
        );
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop constraints
    await queryRunner.query(`
      ALTER TABLE "auth" DROP CONSTRAINT IF EXISTS "chk_auth_has_credential";
    `);

    await queryRunner.query(`
      ALTER TABLE "auth" DROP CONSTRAINT IF EXISTS "chk_auth_oauth_consistency";
    `);

    // Drop index
    await queryRunner.query(`
      DROP INDEX IF EXISTS "idx_auth_oauth_provider";
    `);

    // Drop columns
    await queryRunner.query(`
      ALTER TABLE "auth" DROP COLUMN IF EXISTS "last_name";
    `);

    await queryRunner.query(`
      ALTER TABLE "auth" DROP COLUMN IF EXISTS "first_name";
    `);

    await queryRunner.query(`
      ALTER TABLE "auth" DROP COLUMN IF EXISTS "profile_picture_url";
    `);

    await queryRunner.query(`
      ALTER TABLE "auth" DROP COLUMN IF EXISTS "oauth_provider_id";
    `);

    await queryRunner.query(`
      ALTER TABLE "auth" DROP COLUMN IF EXISTS "oauth_provider";
    `);

    // Make password_hash NOT NULL again (this might fail if there are OAuth users)
    await queryRunner.query(`
      ALTER TABLE "auth" 
      ALTER COLUMN "password_hash" SET NOT NULL;
    `);
  }
}
