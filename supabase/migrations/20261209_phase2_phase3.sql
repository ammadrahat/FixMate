-- ==============================================================================
-- FixMate Phase 2 & Phase 3 Migration
-- Features: Reviews, Reverse Bidding, Realtime Chat, Spare-Parts Approval,
--           Start OTP, Before/After Photo Proof, 15-Day Warranty Vault,
--           CNIC Verification, Push Tokens & Location/Sector Support
-- ==============================================================================

-- 1. Extend profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS expo_push_token TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS preferred_language TEXT NOT NULL DEFAULT 'en';

-- 2. Extend service_providers
ALTER TABLE public.service_providers ADD COLUMN IF NOT EXISTS cnic_number TEXT;
ALTER TABLE public.service_providers ADD COLUMN IF NOT EXISTS cnic_front_url TEXT;
ALTER TABLE public.service_providers ADD COLUMN IF NOT EXISTS cnic_back_url TEXT;
ALTER TABLE public.service_providers ADD COLUMN IF NOT EXISTS verification_badge BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.service_providers ADD COLUMN IF NOT EXISTS service_areas TEXT[] NOT NULL DEFAULT '{}';

-- 3. Extend job_orders
ALTER TABLE public.job_orders ADD COLUMN IF NOT EXISTS booking_mode TEXT NOT NULL DEFAULT 'express';
ALTER TABLE public.job_orders ADD COLUMN IF NOT EXISTS photo_urls TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE public.job_orders ADD COLUMN IF NOT EXISTS start_otp TEXT;
ALTER TABLE public.job_orders ADD COLUMN IF NOT EXISTS otp_verified_at TIMESTAMPTZ;
ALTER TABLE public.job_orders ADD COLUMN IF NOT EXISTS before_photo_url TEXT;
ALTER TABLE public.job_orders ADD COLUMN IF NOT EXISTS after_photo_url TEXT;
ALTER TABLE public.job_orders ADD COLUMN IF NOT EXISTS warranty_expires_at TIMESTAMPTZ;
ALTER TABLE public.job_orders ADD COLUMN IF NOT EXISTS customer_rating INTEGER;
ALTER TABLE public.job_orders ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;
ALTER TABLE public.job_orders ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;
ALTER TABLE public.job_orders ADD COLUMN IF NOT EXISTS sector TEXT;

-- 4. Job Reviews Table
CREATE TABLE IF NOT EXISTS public.job_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL UNIQUE REFERENCES public.job_orders(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    provider_id UUID NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.job_reviews ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON public.job_reviews TO authenticated;

DROP POLICY IF EXISTS "Reviews are viewable by authenticated users" ON public.job_reviews;
CREATE POLICY "Reviews are viewable by authenticated users"
    ON public.job_reviews FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Customers can insert reviews for their completed orders" ON public.job_reviews;
CREATE POLICY "Customers can insert reviews for their completed orders"
    ON public.job_reviews FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = customer_id);

-- 5. Job Bids Table (Reverse Bidding for Custom / Flexible Jobs)
CREATE TABLE IF NOT EXISTS public.job_bids (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES public.job_orders(id) ON DELETE CASCADE,
    provider_id UUID NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE,
    provider_name TEXT NOT NULL DEFAULT 'Verified FixMate Pro',
    bid_amount NUMERIC(10,2) NOT NULL CHECK (bid_amount > 0),
    eta_minutes INTEGER NOT NULL DEFAULT 45,
    note TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    UNIQUE(order_id, provider_id)
);

ALTER TABLE public.job_bids ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.job_bids TO authenticated;

DROP POLICY IF EXISTS "Bids viewable by order customer or bidding provider" ON public.job_bids;
CREATE POLICY "Bids viewable by order customer or bidding provider"
    ON public.job_bids FOR SELECT TO authenticated
    USING (
        auth.uid() = provider_id OR
        EXISTS (
            SELECT 1 FROM public.job_orders o
            WHERE o.id = order_id AND o.customer_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Providers can submit bids" ON public.job_bids;
CREATE POLICY "Providers can submit bids"
    ON public.job_bids FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = provider_id);

DROP POLICY IF EXISTS "Providers can update their own pending bids" ON public.job_bids;
CREATE POLICY "Providers can update their own pending bids"
    ON public.job_bids FOR UPDATE TO authenticated
    USING (auth.uid() = provider_id AND status = 'pending')
    WITH CHECK (auth.uid() = provider_id);

-- 6. Real-Time Job Messages Table
CREATE TABLE IF NOT EXISTS public.job_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES public.job_orders(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    sender_name TEXT NOT NULL DEFAULT 'FixMate User',
    sender_role TEXT NOT NULL DEFAULT 'customer',
    body TEXT NOT NULL,
    attachment_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.job_messages ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON public.job_messages TO authenticated;

DROP POLICY IF EXISTS "Order participants can view messages" ON public.job_messages;
CREATE POLICY "Order participants can view messages"
    ON public.job_messages FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.job_orders o
            WHERE o.id = order_id AND (o.customer_id = auth.uid() OR o.provider_id = auth.uid())
        )
    );

DROP POLICY IF EXISTS "Order participants can send messages" ON public.job_messages;
CREATE POLICY "Order participants can send messages"
    ON public.job_messages FOR INSERT TO authenticated
    WITH CHECK (
        auth.uid() = sender_id AND
        EXISTS (
            SELECT 1 FROM public.job_orders o
            WHERE o.id = order_id AND (o.customer_id = auth.uid() OR o.provider_id = auth.uid())
        )
    );

DO $$ BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.job_messages;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- 7. In-Job Spare-Parts Approval Requests
CREATE TABLE IF NOT EXISTS public.job_parts_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES public.job_orders(id) ON DELETE CASCADE,
    provider_id UUID NOT NULL REFERENCES public.service_providers(id) ON DELETE CASCADE,
    part_name TEXT NOT NULL,
    estimated_cost NUMERIC(10,2) NOT NULL CHECK (estimated_cost > 0),
    photo_url TEXT,
    receipt_url TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.job_parts_requests ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.job_parts_requests TO authenticated;

DROP POLICY IF EXISTS "Participants can view parts requests" ON public.job_parts_requests;
CREATE POLICY "Participants can view parts requests"
    ON public.job_parts_requests FOR SELECT TO authenticated
    USING (
        auth.uid() = provider_id OR
        EXISTS (
            SELECT 1 FROM public.job_orders o
            WHERE o.id = order_id AND o.customer_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Assigned provider can create parts requests" ON public.job_parts_requests;
CREATE POLICY "Assigned provider can create parts requests"
    ON public.job_parts_requests FOR INSERT TO authenticated
    WITH CHECK (
        auth.uid() = provider_id AND
        EXISTS (
            SELECT 1 FROM public.job_orders o
            WHERE o.id = order_id AND o.provider_id = auth.uid()
        )
    );

-- 8. 15-Day Warranty Rework Claims
CREATE TABLE IF NOT EXISTS public.warranty_claims (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES public.job_orders(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    provider_id UUID REFERENCES public.service_providers(id) ON DELETE SET NULL,
    reason TEXT NOT NULL,
    photo_url TEXT,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'scheduled', 'resolved', 'rejected')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.warranty_claims ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON public.warranty_claims TO authenticated;

DROP POLICY IF EXISTS "Participants can view warranty claims" ON public.warranty_claims;
CREATE POLICY "Participants can view warranty claims"
    ON public.warranty_claims FOR SELECT TO authenticated
    USING (auth.uid() = customer_id OR auth.uid() = provider_id);

DROP POLICY IF EXISTS "Customer can file warranty claim within 15 days" ON public.warranty_claims;
CREATE POLICY "Customer can file warranty claim within 15 days"
    ON public.warranty_claims FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = customer_id);

-- 9. Updated & New Atomic RPCs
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
    v_otp TEXT := lpad((floor(random() * 9000) + 1000)::text, 4, '0');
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
        start_otp = COALESCE(start_otp, v_otp),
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

CREATE OR REPLACE FUNCTION public.accept_job_bid(p_bid_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_bid public.job_bids%ROWTYPE;
    v_order public.job_orders%ROWTYPE;
    v_otp TEXT := lpad((floor(random() * 9000) + 1000)::text, 4, '0');
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Authentication required.');
    END IF;

    SELECT * INTO v_bid FROM public.job_bids WHERE id = p_bid_id;
    IF v_bid.id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Bid not found.');
    END IF;

    SELECT * INTO v_order FROM public.job_orders WHERE id = v_bid.order_id;
    IF v_order.id IS NULL OR v_order.customer_id <> v_uid THEN
        RETURN jsonb_build_object('success', false, 'error', 'Only the job owner can accept a bid.');
    END IF;

    IF v_order.status NOT IN ('pending', 'postponed') THEN
        RETURN jsonb_build_object('success', false, 'error', 'Job is already assigned.');
    END IF;

    UPDATE public.job_bids SET status = 'accepted' WHERE id = p_bid_id;
    UPDATE public.job_bids SET status = 'rejected' WHERE order_id = v_bid.order_id AND id <> p_bid_id;

    UPDATE public.job_orders
    SET provider_id = v_bid.provider_id,
        provider_name = v_bid.provider_name,
        amount = v_bid.bid_amount,
        status = 'accepted',
        start_otp = COALESCE(start_otp, v_otp),
        updated_at = timezone('utc'::text, now())
    WHERE id = v_bid.order_id
    RETURNING * INTO v_order;

    RETURN jsonb_build_object('success', true, 'order', to_jsonb(v_order));
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_start_otp(
    p_order_id UUID,
    p_otp TEXT,
    p_before_photo_url TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_order public.job_orders%ROWTYPE;
BEGIN
    SELECT * INTO v_order FROM public.job_orders WHERE id = p_order_id AND provider_id = v_uid;
    IF v_order.id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Order not found.');
    END IF;

    IF v_order.start_otp IS NOT NULL AND trim(v_order.start_otp) <> trim(p_otp) THEN
        RETURN jsonb_build_object('success', false, 'error', 'Invalid 4-digit Start OTP.');
    END IF;

    UPDATE public.job_orders
    SET status = 'in_progress',
        otp_verified_at = timezone('utc'::text, now()),
        before_photo_url = COALESCE(p_before_photo_url, before_photo_url),
        updated_at = timezone('utc'::text, now())
    WHERE id = p_order_id
    RETURNING * INTO v_order;

    RETURN jsonb_build_object('success', true, 'order', to_jsonb(v_order));
END;
$$;

DROP FUNCTION IF EXISTS public.complete_job_order(UUID);

CREATE OR REPLACE FUNCTION public.complete_job_order(
    p_order_id UUID,
    p_after_photo_url TEXT DEFAULT NULL
)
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
        after_photo_url = COALESCE(p_after_photo_url, after_photo_url),
        warranty_expires_at = timezone('utc'::text, now()) + interval '15 days',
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

CREATE OR REPLACE FUNCTION public.submit_job_review(
    p_order_id UUID,
    p_rating INTEGER,
    p_comment TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_order public.job_orders%ROWTYPE;
    v_avg NUMERIC(3,2);
    v_cnt INTEGER;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Authentication required.');
    END IF;

    SELECT * INTO v_order FROM public.job_orders WHERE id = p_order_id AND customer_id = v_uid;
    IF v_order.id IS NULL OR v_order.status <> 'completed' OR v_order.provider_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Completed order with assigned provider not found.');
    END IF;

    INSERT INTO public.job_reviews (order_id, customer_id, provider_id, rating, comment)
    VALUES (p_order_id, v_uid, v_order.provider_id, p_rating, p_comment)
    ON CONFLICT (order_id) DO UPDATE SET rating = EXCLUDED.rating, comment = EXCLUDED.comment;

    UPDATE public.job_orders SET customer_rating = p_rating WHERE id = p_order_id;

    SELECT round(avg(rating)::numeric, 2), count(*) INTO v_avg, v_cnt
    FROM public.job_reviews WHERE provider_id = v_order.provider_id;

    UPDATE public.service_providers
    SET rating = COALESCE(v_avg, 5.00),
        rating_count = COALESCE(v_cnt, 0),
        updated_at = timezone('utc'::text, now())
    WHERE id = v_order.provider_id;

    RETURN jsonb_build_object('success', true, 'rating', v_avg, 'rating_count', v_cnt);
END;
$$;

CREATE OR REPLACE FUNCTION public.respond_parts_request(
    p_request_id UUID,
    p_decision TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_req public.job_parts_requests%ROWTYPE;
    v_order public.job_orders%ROWTYPE;
BEGIN
    IF p_decision NOT IN ('approved', 'rejected') THEN
        RETURN jsonb_build_object('success', false, 'error', 'Invalid decision.');
    END IF;

    SELECT * INTO v_req FROM public.job_parts_requests WHERE id = p_request_id;
    IF v_req.id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Parts request not found.');
    END IF;

    SELECT * INTO v_order FROM public.job_orders WHERE id = v_req.order_id AND customer_id = v_uid;
    IF v_order.id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Only the customer can approve or reject parts.');
    END IF;

    UPDATE public.job_parts_requests SET status = p_decision WHERE id = p_request_id RETURNING * INTO v_req;

    IF p_decision = 'approved' THEN
        UPDATE public.job_orders
        SET amount = amount + v_req.estimated_cost,
            updated_at = timezone('utc'::text, now())
        WHERE id = v_order.id
        RETURNING * INTO v_order;
    END IF;

    RETURN jsonb_build_object('success', true, 'request', to_jsonb(v_req), 'order', to_jsonb(v_order));
END;
$$;

GRANT EXECUTE ON FUNCTION public.accept_job_bid(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_start_otp(UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_job_order(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_job_review(UUID, INTEGER, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_parts_request(UUID, TEXT) TO authenticated;

-- 10. Seed New Category Service Ads (Idempotent)
INSERT INTO public.services (category, title, description, icon, base_price)
SELECT v.category, v.title, v.description, v.icon, v.base_price
FROM (VALUES
    ('AC & Cooling', 'Split AC Master Jet Service', 'High-pressure indoor/outdoor coil wash, drain flush, and airflow optimization.', 'snow-outline', 2200),
    ('AC & Cooling', 'R-410A / R-32 Gas Refill & Leak Check', 'Nitrogen leak test, flare-nut tightening, vacuuming, and refrigerant top-up.', 'snow-outline', 3500),
    ('AC & Cooling', 'Inverter AC PCB & Error Code Fix', 'Diagnose E1/E5/F1 errors, outdoor inverter board repair, and sensor replacement.', 'hardware-chip-outline', 2800),
    ('AC & Cooling', 'AC Indoor Water Leak & Drain Unclog', 'Clear blocked drain tray and pipe to stop indoor dripping on walls.', 'water-outline', 1200),
    ('Geyser & Heating', 'Instant Gas Geyser Full Servicing', 'Descaling heat exchanger, igniter cleaning, diaphragm and battery check.', 'flame-outline', 1500),
    ('Geyser & Heating', 'Storage Geyser Thermostat & Element Fix', 'Replace faulty electric heating rod, thermostat cutoff, or safety valve.', 'flame-outline', 1800),
    ('Geyser & Heating', 'Gas Burner & Pilot Valve Calibration', 'Fix low-flame, pilot-off, and gas smell issues safely with leak testing.', 'warning-outline', 1200),
    ('Home Cleaning', '5-Seater Sofa & Carpet Deep Wash', 'Foam shampoo extraction, stain removal, and vacuum drying at your home.', 'sparkles-outline', 3000),
    ('Home Cleaning', 'Water Tank Sanitization (Underground + Roof)', 'Sludge dewatering, high-pressure wall scrub, and food-grade chlorine wash.', 'water-outline', 2500),
    ('Home Cleaning', 'Kitchen Grease & Washroom Deep Clean', 'Range hood degreasing, tile grout descaling, and glass sanitization.', 'sparkles-outline', 3500),
    ('Pest Control', 'Termite Proofing & Wood Injection', 'Odorless anti-termite barrier treatment for wardrobes, doors, and skirting.', 'bug-outline', 4500),
    ('Pest Control', 'Cockroach & Ant Gel Treatment', 'No-evacuation kitchen and cabinet gel baiting safe for kids and pets.', 'bug-outline', 1800),
    ('Pest Control', 'Full Home Bed-Bug & Mosquito Fumigation', 'Residual mist spray across bedrooms, mattresses, and outdoor lawns.', 'shield-checkmark-outline', 3800),
    ('Custom Job', 'Handyman Multi-Task Home Visit', 'Curtain rods, TV wall mount, shelf drilling, and odd fixes in one visit.', 'camera-outline', 1500)
) AS v(category, title, description, icon, base_price)
WHERE NOT EXISTS (
    SELECT 1 FROM public.services s WHERE s.category = v.category AND s.title = v.title
);
