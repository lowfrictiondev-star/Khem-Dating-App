/*
  # Ensure Profile Integrity

  ## Overview
  This migration ensures that every authenticated user has exactly one profile row and prevents duplicates.

  ## Changes Made

  1. Add Unique Constraint
    - Adds a unique constraint on `profiles.id` to prevent duplicate profile rows
    - Ensures one profile per authenticated user

  2. Auto-Profile Creation Trigger
    - Creates a trigger function that automatically creates a profile row when a user signs up
    - Ensures every auth.users row has a corresponding profiles row
    - Uses ON CONFLICT DO NOTHING to be idempotent

  3. Security Notes
    - The trigger function uses SECURITY DEFINER to run with elevated privileges
    - This is necessary because the trigger runs in the context of auth operations
    - The trigger is safe because it only inserts with user's own ID
*/

-- 1. Add unique constraint to prevent duplicate profiles
-- This will fail if duplicates exist, which should be cleaned up first via ensureProfile
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'profiles_id_unique'
  ) THEN
    ALTER TABLE profiles ADD CONSTRAINT profiles_id_unique UNIQUE (id);
  END IF;
END $$;

-- 2. Create trigger function to auto-create profiles
CREATE OR REPLACE FUNCTION create_profile_for_user()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO public.profiles (
    id,
    name,
    location_name,
    occupation,
    verified,
    interests,
    created_at,
    updated_at
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.email, 'User'),
    '',
    '',
    false,
    ARRAY[]::text[],
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- 3. Create trigger on auth.users insert
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION create_profile_for_user();

-- 4. Backfill existing users without profiles
-- This ensures all current auth.users have profiles
INSERT INTO public.profiles (
  id,
  name,
  location_name,
  occupation,
  verified,
  interests,
  created_at,
  updated_at
)
SELECT
  u.id,
  COALESCE(u.email, 'User'),
  '',
  '',
  false,
  ARRAY[]::text[],
  NOW(),
  NOW()
FROM auth.users u
WHERE NOT EXISTS (
  SELECT 1 FROM public.profiles p WHERE p.id = u.id
)
ON CONFLICT (id) DO NOTHING;
