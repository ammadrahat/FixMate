# FixMate — Deep Technical Audit, ApnaUstad Benchmark & FYP Improvement Roadmap

Generated: 2026-12-08  
Project: `/home/amd/FixMate` (Expo SDK 57 + React Native 0.86 + TypeScript + Expo Router + Supabase)

---

## 1. Current Architecture & Real Working Status

### Tech Stack
- **Frontend**: Expo SDK 57, React Native 0.86.3, React 19.2.3, TypeScript (`strict: true`), Expo Router (`app/`), `@expo/vector-icons` (`Ionicons`).
- **State & Storage**: `AuthContext` (`context/AuthContext.tsx`) + `SyncContext` (`context/SyncContext.tsx`) with `AsyncStorage` offline cache and retry queue.
- **Backend**: Supabase PostgreSQL + Auth + Row Level Security (`supabase/schema.sql`, `supabase/fix_database.sql`, `supabase/password_reset.sql`).
- **Navigation**:
  - `app/index.tsx` — role gateway (`(auth)`, `(customer)`, `(provider)`).
  - `(auth)`: `welcome.tsx`, `login.tsx`, `signup.tsx`, plus `app/auth/callback.tsx` for Google OAuth & recovery links.
  - `(customer)`: `index.tsx` (Home), `services.tsx` (Catalog + Booking), `orders.tsx` (Orders), `profile.tsx` (Profile).
  - `(provider)`: `index.tsx` (Dashboard), `requests.tsx` (Leads), `jobs.tsx` (Ongoing/Completed), `my-services.tsx` (Service Ads), `profile.tsx` (Profile).

### Critical Gaps Between Apparent UI Behavior and Live Supabase Reality
Currently, many flows appear to work only because `SyncContext` optimistically writes to `AsyncStorage`. Against a live Supabase backend, several core flows break or have severe vulnerabilities:

1. **`job_orders` Schema & RLS Mismatches (Breaks Live Multi-Device Bookings)**:
   - `schema.sql` defines `job_orders.id` as `UUID`, `scheduled_date` as `TIMESTAMPTZ`, and `order_status` as `('pending', 'accepted', 'in_progress', 'completed', 'cancelled')`.
   - `SyncContext.tsx` sends non-UUID IDs (`ord-...`), human-readable date strings (`'Tomorrow, 10:00 AM'`), `'postponed'` status, and missing columns (`customer_name`, `customer_phone`, `customer_phone_verified`, `provider_name`).
   - `job_orders` `UPDATE` RLS (`auth.uid() = customer_id OR auth.uid() = provider_id`) blocks providers from accepting unassigned (`provider_id IS NULL`) jobs.
2. **Missing `profiles` Columns**:
   - `AuthContext.tsx` reads/writes `is_phone_verified`, `address`, and `city` on `public.profiles`, which are missing in `schema.sql` / `fix_database.sql`.
3. **Provider Decline Cancels the Customer's Whole Order**:
   - `app/(provider)/requests.tsx` calls `cancelOrder(orderId)` on Decline, cancelling the job globally instead of hiding/passing it for that one provider.
4. **Unscoped Data & Hardcoded Metrics**:
   - `app/(customer)/orders.tsx` calls `useSyncedOrders()` without `customerId` and injects demo `SEED_ORDERS`.
   - `app/(provider)/requests.tsx` does not filter pending leads by provider `trade`, `city`, or `is_available`.
   - `app/(provider)/jobs.tsx` includes unassigned orders (`!o.provider_id`) and shows hardcoded `"5.0 ★ Completed"`.
   - `app/(provider)/index.tsx` hardcodes `"Rs. 42k"` monthly earnings; `app/(provider)/profile.tsx` hardcodes `"Rs. 1,000 / inspection"` and fallback stats (`5 Yrs`, `142` jobs).
   - `SyncContext` does not clear/reload user-scoped order caches on account logout/switch, and retries failing queue items infinitely every 12s.
5. **Critical Security Issues**:
   - `AuthContext.login` has a local unauthenticated **Root Admin backdoor** for `root@fixmate.com`, `admin@fixmate.com`, or any `root@...` email regardless of password.
   - `fix_database.sql` gives `authenticated` and `anon` unrestricted `USING (true)` / `WITH CHECK (true)` RLS on `provider_services` (any user can delete/edit anyone else's services).
   - `password_reset.sql` (`reset_password_with_security_question`) allows **account takeover** for any user without an existing `security_questions` row (e.g., Google OAuth users or users who skipped signup security questions).
   - `profiles` `UPDATE` RLS does not prevent a user from self-promoting `role`, and `profiles` `SELECT` exposes all emails/phones to any authenticated user.
   - `lib/phoneVerification.ts` accepts hardcoded bypass OTP `'123456'`, and `.env` exposes `EXPO_PUBLIC_TEXTBEE_API_KEY` in the client bundle.
   - `lib/supabase.ts` hardcodes project URL/key defaults, and `app/(auth)/welcome.tsx` quick demo ignores login errors and routes straight into dashboards unauthenticated.
6. **UI/Component Bugs**:
   - `DropdownSelect.tsx` opens `"Add Custom City"` for any option containing `"custom"` or `"other"`, even on the Date & Time dropdown.
   - `AuthCallback` routes recovery links to `/(auth)/login?reset_mode=direct`, but `login.tsx` ignores `reset_mode`.
   - `profile.tsx` (customer & provider) renders initials instead of `profile.avatar_url`.
   - `app/(customer)/index.tsx` banner mentions `"Lahore, Karachi & Islamabad"`, omitting Rawalpindi.

---

## 2. Competitive Benchmark: ApnaUstad (`apnaustad.com` / `apnaustad.app`) & Rawalpindi Market

### How ApnaUstad Operates in Rawalpindi & Islamabad
- **Coverage**: Active across Rawalpindi & Islamabad (Bahria Town Phases 1–8, DHA 1–2, Saddar, Chaklala Scheme 3, Westridge, and Islamabad sectors F-6 to G-13).
- **Workflow**:
  1. Customer posts an **Instant** (20–35 min emergency target) or **Scheduled** job, or posts a **Custom Job with photos**.
  2. Nearby CNIC-verified *Ustads* submit **competitive bids/proposals**.
  3. Customer compares quotes, distance, ratings, and CNIC verification badges.
  4. Live arrival tracking, two-way calling, and push notifications in the mobile app.
  5. **Zero Advance Payment (Cash on Satisfaction)** + **15-Day Free Rework Warranty** + in-app **Dispute Room** with photo evidence.
  6. **Bilingual Urdu & English** support.

### Other Twin-Cities Benchmarks
- **Mahir Company**: Strongest on *Tasdeeq Pakistan* background screening, fixed rate cards, and home salon/beauty services.
- **Karsaaz**: Strongest on ~59-min urgent booking, police-verified pros, upfront transparent rate cards, and 15-day warranty.
- **Kam Kaj**: Strongest on deep-cleaning & recurring residential/corporate contracts.

### Where ApnaUstad Is Weak (Where FixMate Can Beat It)
1. **No AI fault diagnosis or fair-price estimation** — customers don't know if a quote for a capacitor, gas refill, or angle valve is fair.
2. **Bid-waiting delay during emergencies** — waiting for bids slows urgent fixes, whereas pure fixed-price apps fail for custom jobs.
3. **Spare-parts overcharging** — technicians often quote arbitrary extra parts costs after arriving without receipt/photo proof.
4. **No verifiable Before/After proof-of-work trail** — makes warranty claims messy.
5. **No doorstep QR identity verification** for the homeowner.

---

## 3. Unique FYP Features That Impress Examiners & Beat ApnaUstad

1. **AI Snap-to-Diagnose & Fair-Price Estimator (Vision + Voice)**
   - Upload a photo or record a short Urdu/English voice note of the fault $\rightarrow$ Supabase Edge Function estimates category, urgency, likely faulty part, and fair Rawalpindi PKR price range.
2. **Hybrid Dispatch: "45-Min Express Fixed Rate" + "Reverse-Bid Custom Jobs"**
   - Instant weighted dispatch (matching trade + Rawalpindi/Islamabad sector/radius + rating + availability) for emergencies, plus competitive bids (`job_bids`) for custom work.
3. **In-Job Spare-Parts Approval & Digital Receipt**
   - Provider uploads faulty part photo + receipt/price; customer taps **Approve Extra Charge** before purchase/installation.
4. **OTP Handover + Before/After Photo Proof + 15-Day Warranty Vault**
   - 4-digit Start OTP verifies arrival; After-repair photo unlocks completion & generates a 15-day Warranty Card with 1-tap Rework Dispute.
5. **QR Verified Ustad Badge + CNIC Verification Workflow**
   - Real verification pipeline (CNIC upload + pending/approved admin review, replacing auto-approval) + scannable QR ID card for doorstep verification.
6. **Real-Time In-App Chat + Push Notifications + EN/اردو Toggle**
   - Supabase Realtime chat + `expo-notifications` + bilingual UI for workers and customers.

---

## 4. UI & UX Upgrade Checklist
- **Customer Home**: 2/3-column compact service grid above the fold, Header location pill (`Chaklala Scheme 3, Rawalpindi`), pinned active-order tracker card, AI Snap CTA in search bar, and "Top Rated Near You" provider cards.
- **Booking Flow**: Clean 3-step bottom sheet (`Problem & Photos` $\rightarrow$ `Location & Time` $\rightarrow$ `Express vs. Get Bids`) with Rawalpindi/Islamabad society tags and GPS pin.
- **Customer Orders**: 5-step live progress stepper, Chat/Call/OTP actions, and a real **Post-Job Rating & Review modal** updating provider stats.
- **Provider Dashboard & Jobs**: Real aggregated earnings/rating analytics, guided `Arrive (OTP)` $\rightarrow$ `Parts Quote` $\rightarrow$ `After Photo` completion flow, and real profile avatars (`avatar_url`).

---

## 5. Implementation Phases (With Git Version Checkpoints)
- **Phase 1 (Urgent Fixes — In Progress)**:
  1. Fix `schema.sql`, `fix_database.sql`, `password_reset.sql` (missing columns, UUID/timestamp compatibility, `'postponed'` status, atomic `accept_job_order` RPC, `order_declines` / safe RLS, remove takeover/open-delete bugs).
  2. Fix `AuthContext.tsx` (remove `root@` passwordless backdoor, fix security-question/OTP security, fix `updateAddress`/`is_phone_verified`, sync `avatar_url`, proper demo handling).
  3. Fix `SyncContext.tsx` (user-scoped caching, max retry limit, real Supabase `job_orders` sync, per-provider decline handling, persist postpone reason).
  4. Fix UI bugs (`DropdownSelect.tsx` modal titles/custom trigger, `(customer)/orders.tsx` scoping, `(provider)/requests.tsx` trade/city filtering + decline fix, `(provider)/jobs.tsx` & `index.tsx` real stats/filters, `(customer)/index.tsx` Rawalpindi copy, `(auth)/login.tsx` `reset_mode` support).
- **Phase 2 (Core Marketplace Loop)**: Ratings & reviews table + UI, `job_bids` reverse bidding, Supabase Realtime chat, push notifications.
- **Phase 3 (Signature FYP Differentiators & UI Overhaul)**: AI photo/voice diagnosis, GPS/Rawalpindi zone dispatch, Spare-Parts Approval, 15-Day Warranty Vault, QR Ustad Badge, EN/اردو toggle, compact UI polish.
