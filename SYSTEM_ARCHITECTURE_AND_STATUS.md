# UDUS Smart QR Attendance & Biometric ID System
**Master AI Developer Handoff, Full Architecture, Phase 2 Roadmap & Operational Playbook**

> **Instructions for AI Assistant:** Read this entire document before writing code. It contains the exact production stack, file map, PostgreSQL schema, environment variables, business logic, immediate bug fix, and Phase 2 roadmap so you can continue seamlessly without breaking existing features.

---

## 1. Exact Stopping Point & Immediate Fix Required

### Current Bug on `/register` (Flutterwave Checkout)
When clicking **Pay Now** or **Pay Online via Flutterwave** on `/register`, the UI displays:
`Unexpected token '<', "<!doctype "... is not valid JSON`

* **Root Cause:** In `src/app/register/paymentActions.ts`, the two `fetch()` calls pointed to the marketing domain instead of the Flutterwave v3 REST API endpoint (`https://flutterwave.com...`), returning an HTML page instead of JSON.
* **Exact Fix in `src/app/register/paymentActions.ts`:**
  1. In `initializeStudentFlutterwavePayment`: Change the `POST` URL to `https://flutterwave.com`
  2. In `verifyFlutterwaveTransaction`: Change the `GET` URL to `` `https://flutterwave.com{encodeURIComponent(transactionId)}/verify` ``

### Immediate Next Task After Fixing the URL
* Add UI inputs inside `src/app/admin/components/PrintAndReissueTabs.tsx` (`activeTab === 'ledger'`) calling `updateFlutterwaveSubaccounts` (already implemented at the bottom of `src/app/admin/actions.ts`) so the Master Admin can save `system_pricing.flw_sug_subaccount` and each association's `associations.flw_subaccount_id` (`RS_...`) directly from `/admin`.

---

## 2. Production Tech Stack & Environment Variables

* **Framework:** Next.js App Router (TypeScript, Tailwind CSS, `lucide-react`, `xlsx`, `qrcode`, `jsqr`, `dexie`).
* **Hosting / Edge Runtime:** Cloudflare Workers via `@opennextjs/cloudflare`.
* **Database & Storage:** Supabase PostgreSQL (RLS enabled on all tables) + Public Storage Bucket `student-passports`.
* **Coding Constraint:** Keep individual file chunks modular (<100 lines per edit block) so updates stay clean and error-free.

### Required Environment Variables (`.env.local` & Cloudflare Workers Secrets)
* `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
* `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase anon public key (used only for reading `faculties` & `departments`)
* `SUPABASE_SERVICE_ROLE_KEY` — Server-only admin key (used in all Server Actions; bypasses RLS)
* `QR_HMAC_SECRET` — Secret key for signing `UDUS-<ADM>-<6HEX>` QR tokens
* `ADMIN_ACCESS_PIN` — Master Admin PIN (default fallback: `224678`)
* `FLW_SECRET_KEY` — Flutterwave v3 Secret Key (`FLWSECK_TEST-...` or `FLWSECK-...`)

---

## 3. Project Folder & File Map

```text
src/
├── lib/
│   ├── supabase.ts                # Exports getSupabaseAdmin() using SUPABASE_SERVICE_ROLE_KEY
│   ├── offlineDb.ts               # Dexie.js IndexedDB schema (cachedStudents, revokedTokens, pendingScans)
│   └── roleAuth.ts                # DB-backed PIN verification & data fetcher for Associations, SUG & Exam Officer
├── components/
│   └── PortalNav.tsx              # Global top navigation bar across all portals
└── app/
    ├── register/
    │   ├── page.tsx               # Student enrollment (300x350 WebP compression) + Flutterwave checkout/renewal
    │   ├── actions.ts             # registerStudent() server action (HMAC QR generation + storage upload)
    │   └── paymentActions.ts      # initializeStudentFlutterwavePayment() & verifyFlutterwaveTransaction()
    ├── scan/
    │   ├── page.tsx               # Offline-first PWA scanner (BarcodeDetector + jsQR, 0.8s cooldown, siren)
    │   └── actions.ts             # Lecturer/Class PIN auth, createLectureSession(), syncOfflineScans()
    ├── lecturer/
    │   ├── page.tsx               # Private Lecturer portal (Staff ID + 6-digit PIN)
    │   └── actions.ts             # authenticateLecturer(), fetchMyLecturerSessions(), closeMyLectureSession()
    ├── department/
    │   └── page.tsx               # Association Chapter portal (20 UDUS chapters: NACOS, NIMELSSA, LAWSAN, etc.)
    ├── clearance/
    │   ├── page.tsx               # Exam Officer 75% attendance eligibility & .xlsx Excel export
    │   └── actions.ts             # fetchClearanceCourses(), computeCourseEligibility() (merges co-taught courses)
    ├── transparency/
    │   └── page.tsx               # SUG Audit portal (school-wide Paid count, SUG % share, payout confirmation)
    ├── manual/
    │   └── page.tsx               # Printable Operations Manual & Master PIN-locked Technical Blueprint
    └── admin/
        ├── page.tsx               # Master Admin Hub (PIN gated)
        ├── actions.ts             # All Admin server actions (batches, pricing, PINs, CRUD, payouts, resets)
        ├── print/page.tsx         # A4 CR80 print sheet (8 cards/page, SVG QR, supports ?ids=... selective print)
        └── components/
            ├── PrintAndReissueTabs.tsx   # Print queue, Lecturers CRUD, PINs/Pricing/Payouts, Reissue tabs
            └── AdminOversightTabs.tsx    # Students CRUD & Master Attendance Oversight ("All Attendance" backdoor)
```

---

## 4. Complete PostgreSQL Database Schema (Supabase)

1. **`faculties`**: `id (UUID PK)`, `code (VARCHAR UNIQUE)`, `name (VARCHAR)`
2. **`departments`**: `id (UUID PK)`, `faculty_id (UUID FK)`, `code (VARCHAR UNIQUE)`, `name (VARCHAR)`
3. **`associations`** *(20 UDUS Student Chapters seeded)*:
   `id (UUID PK)`, `code (VARCHAR UNIQUE)`, `name (VARCHAR)`, `chapter_pin (VARCHAR(6))`, `percentage (NUMERIC)`, `flw_subaccount_id (VARCHAR)`
4. **`association_departments`** *(Many-to-Many Mapping)*:
   `association_id (UUID FK)`, `department_id (UUID FK)`, `PRIMARY KEY (association_id, department_id)`
5. **`system_pricing`** *(Single Config Row `id = 1`)*:
   `id (INT PK = 1)`, `card_fee_ngn (NUMERIC)`, `renewal_fee_ngn (NUMERIC)`, `reissue_fee_ngn (NUMERIC)`, `sug_percentage (NUMERIC)`, `class_rep_percentage (NUMERIC)`, `sug_pin (VARCHAR(6))`, `exam_officer_pin (VARCHAR(6))`, `active_session (VARCHAR)`, `active_tenure (VARCHAR)`, `flw_sug_subaccount (VARCHAR)`
6. **`students`**:
   `id (UUID PK)`, `admission_number (VARCHAR UNIQUE)`, `full_name (VARCHAR)`, `faculty_id (UUID FK)`, `department_id (UUID FK)`, `level (INT)`, `passport_url (TEXT)`, `qr_token (VARCHAR UNIQUE)`, `reference_code (VARCHAR(5))`, `card_version (INT DEFAULT 1)`, `payment_status ('Unpaid' | 'Paid')`, `print_status ('Unprinted' | 'Printed & Bundled' | 'Handed to Class Rep')`, `is_returning (BOOLEAN DEFAULT FALSE)`, `online_tx_ref (VARCHAR)`, `remittance_batch_id (UUID FK)`
7. **`lecturers`**: `id (UUID PK)`, `staff_id (VARCHAR UNIQUE)`, `full_name (VARCHAR)`, `department_id (UUID FK)`, `personal_pin (VARCHAR(6))`, `is_active (BOOLEAN)`
8. **`lecture_sessions`**: `id (UUID PK)`, `course_code (VARCHAR)`, `course_title (VARCHAR)`, `lecturer_id (UUID FK)`, `lecturer_name (VARCHAR)`, `session_pin (VARCHAR(6))`, `is_active (BOOLEAN)`, `academic_session (VARCHAR)`, `created_at (TIMESTAMPTZ)`
9. **`attendance_logs`**: `id (UUID PK)`, `session_id (UUID FK)`, `student_id (UUID FK)`, `scanner_role (VARCHAR)`, `scanned_at (TIMESTAMPTZ)`, `UNIQUE(session_id, student_id)` — Synced atomically via RPC `bulk_sync_attendance(records JSONB)`.
10. **`remittance_batches`** & **`payout_transfers`**: Tracks Class Rep batch approvals and outgoing payouts (`Pending` -> `Confirmed` | `Denied`).
11. **`revoked_tokens`**: `id (UUID PK)`, `student_id (UUID FK)`, `admission_number (VARCHAR)`, `revoked_qr_token (VARCHAR UNIQUE)`, `replacement_fee_ngn (NUMERIC)`, `revoked_at (TIMESTAMPTZ)`
---

## 5. Core Business & Governance Rules (Do Not Violate)

* **No Photo = No Print Lock:** Both batch approval and `/admin/print` strictly reject any student missing `passport_url`.
* **Two-Tier Annual Card Lifecycle (Zero Reprint Waste):**
  * Clicking **Start Session** (`startNewAcademicSession`) flips all `Paid` students to `Unpaid` and sets `is_returning = true`—immediately freezing every card on `/scan` without deleting historical attendance or financial records.
  * **New Students** (`is_returning = false`) get `print_status = 'Unprinted'` (queued for physical CR80 card printing).
  * **Returning Students** (`is_returning = true`) get `print_status = 'Handed to Class Rep'`—reactivating their existing physical card immediately with **zero reprinting**.
* **Scoped Revenue Isolation:** SUG earns `sug_percentage` across **all Paid students university-wide**; each Association (`NACOS`, `NIMELSSA`, `UDUMSA / NiMSA`, `LAWSAN`, etc.) earns `associations.percentage` strictly from Paid students in its linked `association_departments`.
* **Zero-Data-Loss Tenure Rotation:** Clicking **Reset Exco PINs** (`rotateExecutiveTenurePins`) randomizes `sug_pin` and all 20 `associations.chapter_pin` codes while preserving 100% of historical logs and payouts.

---

## 6. Phase 2 Feature Roadmap (Next Features to Build)

1. **Sub-Admins & Operator Roles (`sub_admins` + `action_logs` tables):**
   * Create delegated staff accounts (*Print Operator*, *Faculty Coordinator*, *Verification Officer*) with individual 6-digit PINs and granular permissions (`can_approve_batches`, `can_print_cards`, `can_reissue_cards`, `can_edit_students`), blocking them from modifying pricing, percentages, or Master PINs.
   * Log every sensitive admin/sub-admin mutation in `action_logs` for full accountability.
2. **Dedicated Class Rep Portal (`/rep`):**
   * Allow Class Reps to register/verify under their Department & Level with a Class Rep PIN.
   * Let Class Reps tick `Unpaid` classmates who paid cash, auto-calculate the **95% Net Amount to Transfer** (after deducting their 5% collection bonus), submit the bank transfer reference/receipt, and push the batch to `/admin` as `Pending Admin Verification` for one-click approval.
3. **Student Self-Service Status & 75% Attendance Tracker (`/status`):**
   * Allow any student to enter their Admission Number to check their **Payment Status**, **Card Production Stage** (`In Print Queue` -> `Printed & Bundled` -> `Handed to Class Rep`), and **Per-Course Attendance %** toward the 75% exam clearance threshold.
4. **Server-Side Flutterwave Webhook (`/api/webhooks/flutterwave`):**
   * Add a webhook endpoint verified via `verif-hash` header so bank transfers and USSD payments activate students in the background even if the student closes their browser or loses network before redirect.
5. **WhatsApp Pickup Broadcast Generator:**
   * One-click formatted list generator when a batch is marked `Handed to Class Rep` so Class Reps can immediately notify their class group.

---

## 7. Operational, Security & Business Recommendations

* **Dedicated Project Bank Account (`UDUS SMART QR`):** Keep all collections and payouts inside a corporate/business account named after the project—never mix with personal funds. Use sub-wallets to separate **Stakeholder Escrow (SUG + Associations)**, **Print & Server Reserve**, and **Net Profit**.
* **Complete Flutterwave Live KYC Activation:** Switch from Test Keys (`FLWSECK_TEST-...`) to Live Keys (`FLWSECK-...`) after submitting business/ID verification and linking real bank Subaccount IDs (`RS_...`) for SUG and the Associations.
* **Cloudflare WAF Rate Limiting:** Add a WAF rule on `udus-smart-qr` limiting `/register` to **10 `POST` requests per minute per IP** to prevent automated storage spam.
* **Supabase Pro Upgrade:** Upgrade Supabase to Pro (~$25/mo) before onboarding paying batches so automated daily backups protect all student passports, payment batches, and attendance logs.
* **Custom Domain:** Connect a clean custom domain (e.g., `udussmartqr.com` or `.ng`) in Cloudflare Workers **Settings -> Domains & Routes** for stronger institutional trust.
* **Phased Campus Rollout:** Launch a 2-week pilot with **NACOS** and **NIMELSSA** first to refine physical card printing, lamination, and lanyard distribution before scaling across all 20 UDUS associations.
