-- ==============================================================================
-- FixMate - Home Services Marketplace Database Schema
-- Supabase PostgreSQL Setup with Row Level Security (RLS) & Safe Migrations
-- ==============================================================================

-- 1. Create or Upgrade Enums safely
DO $$ BEGIN
    CREATE TYPE public.user_role AS ENUM ('customer', 'provider', 'admin');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'admin';

DO $$ BEGIN
    CREATE TYPE public.approval_status AS ENUM ('pending', 'approved', 'rejected');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE public.order_status AS ENUM ('pending', 'accepted', 'in_progress', 'completed', 'cancelled', 'postponed');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

ALTER TYPE public.order_status ADD VALUE IF NOT EXISTS 'postponed';

-- 2. Create Tables
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL DEFAULT 'FixMate User',
    email TEXT NOT NULL DEFAULT '',
    phone TEXT,
    is_phone_verified BOOLEAN NOT NULL DEFAULT false,
    role public.user_role NOT NULL DEFAULT 'customer',
    avatar_url TEXT,
    address TEXT,
    city TEXT NOT NULL DEFAULT 'Rawalpindi',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Safe column upgrades if profiles already existed
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_phone_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS city TEXT NOT NULL DEFAULT 'Rawalpindi';

CREATE TABLE IF NOT EXISTS public.service_providers (
    id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    trade TEXT NOT NULL DEFAULT 'Plumbing',
    experience_years INTEGER NOT NULL DEFAULT 1,
    bio TEXT DEFAULT 'FixMate verified professional',
    is_available BOOLEAN NOT NULL DEFAULT true,
    approval_status public.approval_status NOT NULL DEFAULT 'approved',
    rating NUMERIC(3,2) NOT NULL DEFAULT 5.00,
    rating_count INTEGER NOT NULL DEFAULT 0,
    completed_jobs INTEGER NOT NULL DEFAULT 0,
    hourly_rate NUMERIC(10,2) DEFAULT 1000.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    icon TEXT NOT NULL,
    base_price NUMERIC(10,2) NOT NULL DEFAULT 500.00,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.provider_services (
    id TEXT PRIMARY KEY,
    provider_id TEXT NOT NULL,
    provider_name TEXT DEFAULT 'FixMate Pro Provider',
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    price NUMERIC(10,2) NOT NULL DEFAULT 1000.00,
    duration TEXT NOT NULL DEFAULT '1-2 Hours',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.job_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    customer_name TEXT,
    customer_phone TEXT,
    customer_phone_verified BOOLEAN NOT NULL DEFAULT false,
    provider_id UUID REFERENCES public.service_providers(id) ON DELETE SET NULL,
    provider_name TEXT,
    service_title TEXT NOT NULL,
    category TEXT NOT NULL,
    status public.order_status NOT NULL DEFAULT 'pending',
    description TEXT,
    scheduled_date TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now() + interval '1 day'),
    scheduled_label TEXT,
    postpone_reason TEXT,
    cancel_reason TEXT,
    declined_provider_ids UUID[] NOT NULL DEFAULT '{}',
    address TEXT NOT NULL DEFAULT 'Customer Location',
    city TEXT NOT NULL DEFAULT 'Rawalpindi',
    amount NUMERIC(10,2) NOT NULL DEFAULT 1000.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Safe column upgrades if job_orders already existed
ALTER TABLE public.job_orders ADD COLUMN IF NOT EXISTS customer_name TEXT;
ALTER TABLE public.job_orders ADD COLUMN IF NOT EXISTS customer_phone TEXT;
ALTER TABLE public.job_orders ADD COLUMN IF NOT EXISTS customer_phone_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.job_orders ADD COLUMN IF NOT EXISTS provider_name TEXT;
ALTER TABLE public.job_orders ADD COLUMN IF NOT EXISTS scheduled_label TEXT;
ALTER TABLE public.job_orders ADD COLUMN IF NOT EXISTS postpone_reason TEXT;
ALTER TABLE public.job_orders ADD COLUMN IF NOT EXISTS cancel_reason TEXT;
ALTER TABLE public.job_orders ADD COLUMN IF NOT EXISTS declined_provider_ids UUID[] NOT NULL DEFAULT '{}';

-- 3. Grants & Schema Permissions
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles, public.service_providers, public.provider_services, public.job_orders TO authenticated;
GRANT SELECT ON public.services, public.provider_services TO anon;
GRANT SELECT ON public.services TO authenticated;

-- 4. Enable Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_orders ENABLE ROW LEVEL SECURITY;

-- 5. Profiles Policies
DROP POLICY IF EXISTS "Profiles are viewable by authenticated users" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Service role can manage all profiles" ON public.profiles;

CREATE POLICY "Profiles are viewable by authenticated users"
    ON public.profiles FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Users can insert their own profile"
    ON public.profiles FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = id AND role IN ('customer', 'provider'));

CREATE POLICY "Users can update their own profile"
    ON public.profiles FOR UPDATE
    TO authenticated
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id AND role IN ('customer', 'provider'));

CREATE POLICY "Service role can manage all profiles"
    ON public.profiles FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- 6. Service Providers Policies
DROP POLICY IF EXISTS "Providers are viewable by users" ON public.service_providers;
DROP POLICY IF EXISTS "Providers can insert their own provider record" ON public.service_providers;
DROP POLICY IF EXISTS "Providers can update their own profile details" ON public.service_providers;
DROP POLICY IF EXISTS "Service role can manage all providers" ON public.service_providers;

CREATE POLICY "Providers are viewable by users"
    ON public.service_providers FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Providers can insert their own provider record"
    ON public.service_providers FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = id);

CREATE POLICY "Providers can update their own profile details"
    ON public.service_providers FOR UPDATE
    TO authenticated
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

CREATE POLICY "Service role can manage all providers"
    ON public.service_providers FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- 7. Services Policies
DROP POLICY IF EXISTS "Services are viewable by all authenticated users" ON public.services;
DROP POLICY IF EXISTS "Services viewable by anon" ON public.services;
CREATE POLICY "Services are viewable by all authenticated users"
    ON public.services FOR SELECT
    TO authenticated
    USING (is_active = true);
CREATE POLICY "Services viewable by anon"
    ON public.services FOR SELECT
    TO anon
    USING (is_active = true);

-- 8. Provider Services Policies (Ownership Enforced)
DROP POLICY IF EXISTS "Provider services viewable by all" ON public.provider_services;
DROP POLICY IF EXISTS "Providers can insert their own services" ON public.provider_services;
DROP POLICY IF EXISTS "Providers can update their own services" ON public.provider_services;
DROP POLICY IF EXISTS "Providers can delete their own services" ON public.provider_services;

CREATE POLICY "Provider services viewable by all"
    ON public.provider_services FOR SELECT
    TO authenticated, anon
    USING (is_active = true OR auth.uid()::text = provider_id);

CREATE POLICY "Providers can insert their own services"
    ON public.provider_services FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid()::text = provider_id);

CREATE POLICY "Providers can update their own services"
    ON public.provider_services FOR UPDATE
    TO authenticated
    USING (
        auth.uid()::text = provider_id OR
        EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
    )
    WITH CHECK (
        auth.uid()::text = provider_id OR
        EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
    );

CREATE POLICY "Providers can delete their own services"
    ON public.provider_services FOR DELETE
    TO authenticated
    USING (
        auth.uid()::text = provider_id OR
        EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin')
    );

-- 9. Job Orders Policies
DROP POLICY IF EXISTS "Users can view relevant orders" ON public.job_orders;
DROP POLICY IF EXISTS "Customers can create job orders" ON public.job_orders;
DROP POLICY IF EXISTS "Participants can update order status" ON public.job_orders;

CREATE POLICY "Users can view relevant orders"
    ON public.job_orders FOR SELECT
    TO authenticated
    USING (
        auth.uid() = customer_id OR
        auth.uid() = provider_id OR
        (provider_id IS NULL AND status IN ('pending', 'postponed'))
    );

CREATE POLICY "Customers can create job orders"
    ON public.job_orders FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = customer_id);

CREATE POLICY "Participants can update order status"
    ON public.job_orders FOR UPDATE
    TO authenticated
    USING (auth.uid() = customer_id OR auth.uid() = provider_id)
    WITH CHECK (auth.uid() = customer_id OR auth.uid() = provider_id);

-- 10. Atomic Job Order RPCs (Fix RLS + Race Conditions + Per-Provider Decline)
CREATE OR REPLACE FUNCTION public.accept_job_order(
    p_order_id UUID,
    p_provider_name TEXT DEFAULT 'Verified FixMate Pro'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_role public.user_role;
    v_updated public.job_orders%ROWTYPE;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Authentication required.');
    END IF;

    SELECT role INTO v_role FROM public.profiles WHERE id = v_uid;
    IF v_role NOT IN ('provider', 'admin') THEN
        RETURN jsonb_build_object('success', false, 'error', 'Only verified providers can accept jobs.');
    END IF;

    UPDATE public.job_orders
    SET provider_id = v_uid,
        provider_name = COALESCE(NULLIF(trim(p_provider_name), ''), 'Verified FixMate Pro'),
        status = 'accepted',
        updated_at = timezone('utc'::text, now())
    WHERE id = p_order_id
      AND status IN ('pending', 'postponed')
      AND (provider_id IS NULL OR provider_id = v_uid)
    RETURNING * INTO v_updated;

    IF v_updated.id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Job is no longer available or already claimed.');
    END IF;

    RETURN jsonb_build_object('success', true, 'order', to_jsonb(v_updated));
END;
$$;

CREATE OR REPLACE FUNCTION public.decline_job_order(p_order_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Authentication required.');
    END IF;

    UPDATE public.job_orders
    SET declined_provider_ids = array_append(declined_provider_ids, v_uid),
        updated_at = timezone('utc'::text, now())
    WHERE id = p_order_id
      AND NOT (v_uid = ANY(declined_provider_ids));

    RETURN jsonb_build_object('success', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_job_order(p_order_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_updated public.job_orders%ROWTYPE;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Authentication required.');
    END IF;

    UPDATE public.job_orders
    SET status = 'completed',
        updated_at = timezone('utc'::text, now())
    WHERE id = p_order_id
      AND (provider_id = v_uid OR customer_id = v_uid)
      AND status IN ('accepted', 'in_progress')
    RETURNING * INTO v_updated;

    IF v_updated.id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Order not found or not eligible for completion.');
    END IF;

    IF v_updated.provider_id IS NOT NULL THEN
        UPDATE public.service_providers
        SET completed_jobs = completed_jobs + 1,
            updated_at = timezone('utc'::text, now())
        WHERE id = v_updated.provider_id;
    END IF;

    RETURN jsonb_build_object('success', true, 'order', to_jsonb(v_updated));
END;
$$;

GRANT EXECUTE ON FUNCTION public.accept_job_order(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decline_job_order(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_job_order(UUID) TO authenticated;

-- 11. Bulletproof Signup Trigger Function
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_role public.user_role := 'customer';
    v_trade text;
    v_exp integer := 2;
    v_city text;
    v_phone_verified boolean := false;
BEGIN
    IF (new.raw_user_meta_data->>'role') = 'provider' THEN
        v_role := 'provider'::public.user_role;
    ELSE
        v_role := 'customer'::public.user_role;
    END IF;

    v_trade := COALESCE(new.raw_user_meta_data->>'trade', 'Plumbing');
    v_city := COALESCE(NULLIF(trim(new.raw_user_meta_data->>'city'), ''), 'Rawalpindi');
    v_phone_verified := COALESCE((new.raw_user_meta_data->>'is_phone_verified')::boolean, false);

    BEGIN
        v_exp := COALESCE(NULLIF(new.raw_user_meta_data->>'experience_years', '')::integer, 2);
    EXCEPTION WHEN OTHERS THEN
        v_exp := 2;
    END;

    INSERT INTO public.profiles (id, full_name, email, phone, is_phone_verified, role, city)
    VALUES (
        new.id,
        COALESCE(new.raw_user_meta_data->>'full_name', 'FixMate User'),
        COALESCE(new.email, ''),
        new.raw_user_meta_data->>'phone',
        v_phone_verified,
        v_role,
        v_city
    )
    ON CONFLICT (id) DO UPDATE SET
        full_name = EXCLUDED.full_name,
        email = EXCLUDED.email,
        phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
        is_phone_verified = COALESCE(EXCLUDED.is_phone_verified, public.profiles.is_phone_verified),
        city = COALESCE(EXCLUDED.city, public.profiles.city),
        role = EXCLUDED.role;

    IF v_role = 'provider'::public.user_role THEN
        INSERT INTO public.service_providers (id, trade, experience_years, bio, approval_status)
        VALUES (
            new.id,
            v_trade,
            v_exp,
            COALESCE(new.raw_user_meta_data->>'bio', 'Skilled service professional on FixMate'),
            'approved'::public.approval_status
        )
        ON CONFLICT (id) DO UPDATE SET
            trade = EXCLUDED.trade,
            experience_years = EXCLUDED.experience_years;
    END IF;

    RETURN new;
EXCEPTION
    WHEN OTHERS THEN
        RAISE WARNING 'FixMate handle_new_user error: %', SQLERRM;
        RETURN new;
END;
$$;

-- 12. Rebind the Trigger on auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- 13. Seed Services Catalog
INSERT INTO public.services (category, title, description, icon, base_price)
VALUES
    ('Plumbing', 'Pipe Leak Repair', 'Fix leaking pipes, taps, and water valves quickly', 'water-outline', 800),
    ('Plumbing', 'Water Tank & Motor Repair', 'Water pump servicing and overhead tank connection', 'speedometer-outline', 1500),
    ('Plumbing', 'Bathroom Fixture Installation', 'Install toilet, commode, wash basin, or mixer shower', 'construct-outline', 1200),
    ('Electrical Work', 'Fan & Light Installation', 'Ceiling fan, exhaust fan, LED lights and chandelier fitting', 'flash-outline', 600),
    ('Electrical Work', 'Short Circuit & Breaker Fix', 'Troubleshoot tripping breakers and wiring faults', 'warning-outline', 1000),
    ('Electrical Work', 'UPS & Inverter Wiring', 'Complete backup inverter setup and distribution wiring', 'hardware-chip-outline', 2000),
    ('Masonry', 'Tile Replacement & Repair', 'Repair broken floor and wall tiles with cement grouting', 'grid-outline', 1500),
    ('Masonry', 'Plaster & Wall Crack Repair', 'Fix damaged masonry, dampness, and concrete plaster', 'layers-outline', 1200),
    ('Masonry', 'Marble Grinding & Polish', 'Diamond cut polishing for sparkling marble and terrazzo', 'sparkles-outline', 3500),
    ('Carpentry', 'Door Lock & Hinge Repair', 'Install high-security locks, handles, and door closers', 'lock-closed-outline', 700),
    ('Carpentry', 'Furniture Repair & Assembly', 'Fix squeaky beds, chairs, tables, and flat-pack assembly', 'hammer-outline', 1200),
    ('Carpentry', 'Cabinet & Drawer Fitting', 'Custom kitchen cabinets and wardrobe drawer realignment', 'file-tray-stacked-outline', 1800),
    ('Painting', 'Single Room Wall Painting', 'Fresh coat of emulsion paint with primer and wall putty', 'color-palette-outline', 4500),
    ('Painting', 'Waterproofing & Damp Treatment', 'Roof and exterior wall waterproofing against leaks', 'shield-checkmark-outline', 6000),
    ('Painting', 'Wood & Metal Enamel Polish', 'Gloss paint and varnish for doors, windows, and gates', 'brush-outline', 2500),
    ('Appliance Repair', 'AC Gas Refill & Servicing', 'Split AC cleaning, gas top-up, and cooling optimization', 'snow-outline', 2500),
    ('Appliance Repair', 'Refrigerator Repair', 'Fix compressor issues, cooling faults, and thermostat', 'cube-outline', 1800),
    ('Appliance Repair', 'Washing Machine Repair', 'Spinner, motor, drain valve, and drum vibration fix', 'sync-outline', 1600)
ON CONFLICT DO NOTHING;
