-- ==============================================================================
-- FixMate - Complete Standalone Password Reset & Security Questions
-- Run this in Supabase Dashboard → SQL Editor → New Query → Run
-- Fixes: "redirect_to=http://localhost:3000" and enables direct in-app reset
-- ==============================================================================

-- 1. Enable pgcrypto extension for password hashing
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- 2. Create security_questions table
CREATE TABLE IF NOT EXISTS public.security_questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    question TEXT NOT NULL DEFAULT 'What was the name of your first pet?',
    answer_hash TEXT NOT NULL,       -- SHA-256 hex of lowercased trimmed answer
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    UNIQUE (user_id)
);

-- 3. Enable RLS
ALTER TABLE public.security_questions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow user to manage own security question" ON public.security_questions;
CREATE POLICY "Allow user to manage own security question"
    ON public.security_questions FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Service role manages all security questions" ON public.security_questions;
CREATE POLICY "Service role manages all security questions"
    ON public.security_questions FOR ALL
    USING (auth.role() = 'service_role');

-- 4. RPC: Get Security Question for an email (Safe, does NOT expose answer)
CREATE OR REPLACE FUNCTION public.get_user_security_question(p_email TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_user_id UUID;
    v_question TEXT;
BEGIN
    SELECT id INTO v_user_id FROM auth.users WHERE lower(email) = lower(trim(p_email));
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'No account found with this email address.');
    END IF;

    SELECT question INTO v_question FROM public.security_questions WHERE user_id = v_user_id;
    IF v_question IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'No security question is configured for this account. Please use Email OTP reset instead.'
        );
    END IF;

    RETURN jsonb_build_object('success', true, 'question', v_question);
END;
$$;

-- 5. RPC: Direct Password Reset via Security Question (NO EMAIL / NO LOCALHOST REQUIRED!)
CREATE OR REPLACE FUNCTION public.reset_password_with_security_question(
    p_email TEXT,
    p_answer TEXT,
    p_new_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
DECLARE
    v_user_id UUID;
    v_expected_hash TEXT;
    v_input_hash TEXT;
BEGIN
    -- 1. Find user by email
    SELECT id INTO v_user_id FROM auth.users WHERE lower(email) = lower(trim(p_email));
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'No account found with that email address.');
    END IF;

    -- 2. Validate password length
    IF length(p_new_password) < 6 THEN
        RETURN jsonb_build_object('success', false, 'error', 'New password must be at least 6 characters long.');
    END IF;

    -- 3. Check security answer hash (NEVER auto-create/bypass when unset)
    SELECT answer_hash INTO v_expected_hash FROM public.security_questions WHERE user_id = v_user_id;
    IF v_expected_hash IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'No security question is configured for this account. Please use Email OTP reset instead.'
        );
    END IF;

    v_input_hash := encode(digest(lower(trim(p_answer)), 'sha256'), 'hex');
    IF v_input_hash != v_expected_hash THEN
        RETURN jsonb_build_object('success', false, 'error', 'Incorrect security answer. Please try again.');
    END IF;

    -- 4. Update the user password in auth.users directly using standard bcrypt
    UPDATE auth.users
    SET encrypted_password = crypt(p_new_password, gen_salt('bf')),
        updated_at = now()
    WHERE id = v_user_id;

    RETURN jsonb_build_object('success', true, 'message', 'Password updated successfully! You can now sign in.');
END;
$$;

-- 6. RPC: Save or update current user's security question using server-side SHA-256
CREATE OR REPLACE FUNCTION public.save_user_security_question(
    p_question TEXT,
    p_answer TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_answer_hash TEXT;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Authentication required.');
    END IF;
    IF length(trim(COALESCE(p_answer, ''))) = 0 THEN
        RETURN jsonb_build_object('success', false, 'error', 'Security answer cannot be empty.');
    END IF;

    v_answer_hash := encode(digest(lower(trim(p_answer)), 'sha256'), 'hex');

    INSERT INTO public.security_questions (user_id, question, answer_hash, updated_at)
    VALUES (
        v_uid,
        COALESCE(NULLIF(trim(p_question), ''), 'What was the name of your first pet?'),
        v_answer_hash,
        now()
    )
    ON CONFLICT (user_id) DO UPDATE SET
        question = EXCLUDED.question,
        answer_hash = EXCLUDED.answer_hash,
        updated_at = now();

    RETURN jsonb_build_object('success', true);
END;
$$;

-- 7. Grant execute permissions
GRANT EXECUTE ON FUNCTION public.get_user_security_question(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reset_password_with_security_question(TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_user_security_question(TEXT, TEXT) TO authenticated;

-- ==============================================================================
-- HOW TO FIX THE EMAIL TEMPLATE IN SUPABASE DASHBOARD:
-- ==============================================================================
-- 1. In Supabase Dashboard, go to:
--    Authentication → Email Templates → Magic Link
-- 2. Replace the HTML with:
--    <h2>FixMate Verification Code</h2>
--    <p>Your 6-digit verification code is:</p>
--    <h1 style="letter-spacing: 4px; color: #2563EB;">{{ .Token }}</h1>
--    <p>Enter this code in the FixMate app to reset your password.</p>
--    <p>Alternatively, click here: <a href="{{ .ConfirmationURL }}">Reset Password</a></p>
--
-- 3. In Authentication → URL Configuration:
--    Set "Site URL" to: fixmate://auth/callback (or leave empty)
-- ==============================================================================
