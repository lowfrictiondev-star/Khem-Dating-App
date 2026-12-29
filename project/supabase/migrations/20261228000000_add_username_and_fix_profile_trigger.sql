-- 1. Keep repo migrations aligned with the live schema (safe if already run)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username text;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_lower_uidx
  ON public.profiles (lower(username))
  WHERE username IS NOT NULL;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_username_format_chk;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_username_format_chk
  CHECK (username IS NULL OR username ~ '^[A-Za-z0-9_.]{3,20}$');

-- 2. Replace auto-profile trigger so it reads metadata and drops the email fallback
CREATE OR REPLACE FUNCTION public.create_profile_for_user()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
DECLARE
  v_raw_username text;
  v_username text;
  v_raw_name text;
  v_name text;
BEGIN
  -- Trim and lowercase username; store NULL if missing/invalid so admin/Dashboard user creation still works
  v_raw_username := lower(NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'username', '')), ''));
  IF v_raw_username ~ '^[a-z0-9_.]{3,20}$' THEN
    v_username := v_raw_username;
  ELSE
    v_username := NULL;
  END IF;

  -- Prefer name or full_name metadata; skip email-like values
  v_raw_name := COALESCE(
    NULLIF(btrim(NEW.raw_user_meta_data->>'name'), ''),
    NULLIF(btrim(NEW.raw_user_meta_data->>'full_name'), '')
  );

  IF v_raw_name IS NULL OR position('@' IN v_raw_name) > 0 THEN
    v_name := 'Khem User';
  ELSE
    v_name := v_raw_name;
  END IF;

  INSERT INTO public.profiles (
    id,
    username,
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
    v_username,
    v_name,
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

-- 3. Keep the trigger attached idempotently
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.create_profile_for_user();

-- 4. Availability check RPC for pre-signup validation without exposing profiles rows to anon
CREATE OR REPLACE FUNCTION public.is_username_available(p_username text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p_username IS NOT NULL
    AND lower(btrim(p_username)) ~ '^[a-z0-9_.]{3,20}$'
    AND NOT EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE lower(p.username) = lower(btrim(p_username))
    );
$$;

REVOKE ALL ON FUNCTION public.is_username_available(text) FROM public;
GRANT EXECUTE ON FUNCTION public.is_username_available(text) TO anon, authenticated;
