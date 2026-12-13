-- ============================================================
-- LikeGram Security Hardening SQL Migration (Non-Destructive)
-- Review each section and run in Supabase Dashboard -> SQL Editor
-- ============================================================

-- 1. Secure Phone-to-Email Lookup RPC for Phone Login
-- Allows unauthenticated login lookup without exposing public.profiles to anon.
CREATE OR REPLACE FUNCTION public.get_email_by_phone(p_phone TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean TEXT;
  v_email TEXT;
BEGIN
  v_clean := REGEXP_REPLACE(COALESCE(p_phone, ''), '\D', '', 'g');
  IF LENGTH(v_clean) < 6 THEN
    RETURN NULL;
  END IF;

  SELECT email INTO v_email
  FROM public.profiles
  WHERE REGEXP_REPLACE(COALESCE(phone, ''), '\D', '', 'g') = v_clean
    AND status = 'active'
  LIMIT 1;

  RETURN v_email;
END;
$$;

REVOKE ALL ON FUNCTION public.get_email_by_phone(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_email_by_phone(TEXT) TO anon, authenticated;

-- 2. Protect Message Columns on UPDATE
-- Ensure required chat columns exist (safe, non-destructive) before trigger creation.
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ DEFAULT NULL;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS edited_at TIMESTAMPTZ DEFAULT NULL;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS deleted_for_everyone BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS deleted_for UUID[] NOT NULL DEFAULT '{}';

-- Prevents message receivers from altering content or deleted_for_everyone,
-- and prevents senders from altering read_at.
CREATE OR REPLACE FUNCTION public.protect_message_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() = OLD.receiver_id AND auth.uid() <> OLD.sender_id THEN
    IF NEW.content IS DISTINCT FROM OLD.content
      OR NEW.edited_at IS DISTINCT FROM OLD.edited_at
      OR NEW.deleted_for_everyone IS DISTINCT FROM OLD.deleted_for_everyone
      OR NEW.sender_id IS DISTINCT FROM OLD.sender_id
      OR NEW.receiver_id IS DISTINCT FROM OLD.receiver_id THEN
      RAISE EXCEPTION 'Receivers can only update read_at or deleted_for.';
    END IF;
  ELSIF auth.uid() = OLD.sender_id AND auth.uid() <> OLD.receiver_id THEN
    IF NEW.read_at IS DISTINCT FROM OLD.read_at
      OR NEW.sender_id IS DISTINCT FROM OLD.sender_id
      OR NEW.receiver_id IS DISTINCT FROM OLD.receiver_id THEN
      RAISE EXCEPTION 'Senders cannot modify read_at or participants.';
    END IF;
  ELSIF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized message update.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_message_columns ON public.messages;
CREATE TRIGGER trg_protect_message_columns
  BEFORE UPDATE ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.protect_message_columns();

-- 3. Enforce Story Privacy (Public / Friends / Custom) in RLS
DROP POLICY IF EXISTS "Authenticated users can view active stories" ON public.stories;
DROP POLICY IF EXISTS "Authenticated users can view permitted active stories" ON public.stories;
CREATE POLICY "Authenticated users can view permitted active stories"
  ON public.stories FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR public.is_admin()
    OR (
      expires_at > NOW()
      AND (
        privacy = 'public'
        OR (
          privacy = 'friends'
          AND EXISTS (
            SELECT 1 FROM public.friend_requests fr
            WHERE fr.status = 'accepted'
              AND (
                (fr.sender_id = auth.uid() AND fr.receiver_id = public.stories.user_id)
                OR (fr.receiver_id = auth.uid() AND fr.sender_id = public.stories.user_id)
              )
          )
        )
        OR (
          privacy = 'custom'
          AND auth.uid() = ANY(allowed_viewers)
        )
      )
    )
  );

-- 4. Public Profiles View (Excludes Private Email, Phone, DOB)
-- Use this view for public profile/directory reads when tightening profiles PII.
CREATE OR REPLACE VIEW public.public_profiles
WITH (security_invoker = true) AS
SELECT
  id,
  first_name,
  last_name,
  gender,
  role,
  status,
  bio,
  profile_pic,
  cover_pic,
  work,
  location,
  hometown,
  interests,
  last_seen,
  created_at
FROM public.profiles;

GRANT SELECT ON public.public_profiles TO authenticated;

-- 5. Restrict Storage Bucket MIME Types & Max File Size (50 MB)
UPDATE storage.buckets
SET
  file_size_limit = 52428800,
  allowed_mime_types = ARRAY[
    'video/mp4',
    'video/webm',
    'video/quicktime',
    'image/jpeg',
    'image/png',
    'image/webp'
  ]
WHERE id = 'reels';

-- 6. Harden SECURITY DEFINER Functions with explicit search_path
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin' AND status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.prevent_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.status IS DISTINCT FROM OLD.status) THEN
    IF NOT public.is_admin() THEN
      RAISE EXCEPTION 'Only administrators can change role or status.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
