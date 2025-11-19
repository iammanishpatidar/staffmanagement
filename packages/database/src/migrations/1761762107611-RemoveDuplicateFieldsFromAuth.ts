import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Remove Duplicate Fields From Auth Table
 *
 * PROBLEM:
 * - first_name, last_name, and profile_picture_url exist in BOTH auth and users_profile tables
 * - This violates database normalization (3NF)
 * - Can lead to data inconsistency and sync issues
 *
 * SOLUTION:
 * - Keep profile data ONLY in users_profile table
 * - Migrate any existing data from auth to users_profile
 * - Drop duplicate columns from auth table
 * - Add unique constraint on users_profile.auth_id to enforce 1:1 relationship
 * - Add missing 'member' role to role_t enum
 *
 * SAFETY:
 * - Data is migrated before columns are dropped
 * - Transaction ensures atomicity
 * - Can be reverted if needed
 */
export class RemoveDuplicateFieldsFromAuth1761762107611
  implements MigrationInterface
{
  name = 'RemoveDuplicateFieldsFromAuth1761762107611';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Step 1: Ensure all auth users have a corresponding users_profile record
    // Check for orphaned auth records without profiles
    const orphanedUsers = await queryRunner.query(`
      SELECT a.id, a.email, a.first_name, a.last_name, a.profile_picture_url
      FROM auth a
      LEFT JOIN users_profile up ON up.auth_id = a.id
      WHERE up.id IS NULL 
        AND a.deleted_at IS NULL
    `);

    // Create users_profile records for any auth records that don't have one
    if (orphanedUsers.length > 0) {
      console.log(
        `Creating ${orphanedUsers.length} missing users_profile records...`,
      );

      for (const user of orphanedUsers) {
        await queryRunner.query(
          `
          INSERT INTO users_profile (
            auth_id, 
            first_name, 
            last_name, 
            avatar_url,
            created_at,
            updated_at
          )
          VALUES ($1, $2, $3, $4, NOW(), NOW())
        `,
          [
            user.id,
            user.first_name || 'User', // Default if null
            user.last_name || 'Unknown', // Default if null (cannot be empty due to check constraint)
            user.profile_picture_url,
          ],
        );
      }

      console.log(`✅ Created ${orphanedUsers.length} users_profile records`);
    }

    // Step 2: Migrate data from auth to users_profile for existing records
    // Update users_profile with data from auth table if the profile fields are NULL
    await queryRunner.query(`
      UPDATE users_profile up
      SET 
        first_name = COALESCE(NULLIF(TRIM(up.first_name), ''), NULLIF(TRIM(a.first_name), ''), 'User'),
        last_name = COALESCE(NULLIF(TRIM(up.last_name), ''), NULLIF(TRIM(a.last_name), ''), 'Unknown'),
        avatar_url = COALESCE(up.avatar_url, a.profile_picture_url)
      FROM auth a
      WHERE up.auth_id = a.id
        AND (
          NULLIF(TRIM(up.first_name), '') IS NULL OR
          NULLIF(TRIM(up.last_name), '') IS NULL OR
          (up.avatar_url IS NULL AND a.profile_picture_url IS NOT NULL)
        );
    `);

    console.log('✅ Migrated user data from auth to users_profile');

    // Step 3: Add unique constraint on users_profile.auth_id to enforce 1:1 relationship
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE users_profile
        ADD CONSTRAINT uniq_users_profile_auth_id UNIQUE (auth_id);
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$;
    `);

    console.log('✅ Added unique constraint on users_profile.auth_id');

    // Step 4: Add missing 'member' role to role_t enum if not exists
    await queryRunner.query(`
      DO $$ BEGIN
        -- Check if 'member' value exists in the enum
        IF NOT EXISTS (
          SELECT 1 
          FROM pg_enum e
          JOIN pg_type t ON e.enumtypid = t.oid
          WHERE t.typname = 'role_t' AND e.enumlabel = 'member'
        ) THEN
          ALTER TYPE role_t ADD VALUE 'member';
        END IF;
      END $$;
    `);

    console.log('✅ Added member role to role_t enum');

    // Step 5: Drop indexes related to the columns we're about to drop
    await queryRunner.query(`
      DROP INDEX IF EXISTS idx_auth_oauth_provider;
    `);

    // Step 6: Drop the duplicate columns from auth table
    await queryRunner.query(`
      ALTER TABLE auth DROP COLUMN IF EXISTS first_name;
    `);

    await queryRunner.query(`
      ALTER TABLE auth DROP COLUMN IF EXISTS last_name;
    `);

    await queryRunner.query(`
      ALTER TABLE auth DROP COLUMN IF EXISTS profile_picture_url;
    `);

    console.log(
      '✅ Dropped first_name, last_name, and profile_picture_url from auth table',
    );

    // Step 7: Recreate the OAuth index without the profile_picture_url
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_auth_oauth_provider 
      ON auth (oauth_provider, oauth_provider_id) 
      WHERE oauth_provider IS NOT NULL;
    `);

    console.log('✅ Migration completed successfully');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Step 1: Re-add the columns to auth table
    await queryRunner.query(`
      ALTER TABLE auth 
      ADD COLUMN IF NOT EXISTS first_name VARCHAR(100) NULL;
    `);

    await queryRunner.query(`
      ALTER TABLE auth 
      ADD COLUMN IF NOT EXISTS last_name VARCHAR(100) NULL;
    `);

    await queryRunner.query(`
      ALTER TABLE auth 
      ADD COLUMN IF NOT EXISTS profile_picture_url TEXT NULL;
    `);

    console.log(
      '✅ Re-added first_name, last_name, and profile_picture_url to auth table',
    );

    // Step 2: Migrate data back from users_profile to auth
    await queryRunner.query(`
      UPDATE auth a
      SET 
        first_name = up.first_name,
        last_name = up.last_name,
        profile_picture_url = up.avatar_url
      FROM users_profile up
      WHERE up.auth_id = a.id;
    `);

    console.log('✅ Migrated data back from users_profile to auth');

    // Step 3: Drop the unique constraint
    await queryRunner.query(`
      ALTER TABLE users_profile 
      DROP CONSTRAINT IF EXISTS uniq_users_profile_auth_id;
    `);

    console.log('✅ Dropped unique constraint on users_profile.auth_id');

    // Note: We don't remove the 'member' role from the enum
    // because it might be in use and PostgreSQL doesn't support removing enum values easily

    console.log('✅ Rollback completed successfully');
  }
}
