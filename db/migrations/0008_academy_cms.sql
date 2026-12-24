-- Phase 3.5: Add server-side app_role to user_profiles (Option A) and Credit Academy CMS tables.

SET lock_timeout = '2s';
SET statement_timeout = '10s';

BEGIN;
ALTER TABLE "user_profiles"
  ADD COLUMN IF NOT EXISTS "app_role" text DEFAULT 'user' NOT NULL;

ALTER TABLE "user_profiles"
  ADD CONSTRAINT "user_profiles_app_role_chk" CHECK ("app_role" IN ('user', 'admin')) NOT VALID;
COMMIT;

BEGIN;
ALTER TABLE "user_profiles"
  VALIDATE CONSTRAINT "user_profiles_app_role_chk";
COMMIT;

CREATE TABLE IF NOT EXISTS "academy_categories" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "slug" text NOT NULL,
  "name" text NOT NULL,
  "description" text,
  "sort_order" bigint DEFAULT 0 NOT NULL,
  CONSTRAINT "academy_categories_slug_unique" UNIQUE ("slug")
);

CREATE TABLE IF NOT EXISTS "academy_articles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "slug" text NOT NULL,
  "title" text NOT NULL,
  "summary" text NOT NULL,
  "category_slug" text NOT NULL,
  "read_time_minutes" bigint DEFAULT 5 NOT NULL,
  "body_markdown" text NOT NULL,
  "status" text DEFAULT 'draft' NOT NULL,
  "published_at" timestamptz,
  "author_user_id" uuid,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "academy_articles_slug_unique" UNIQUE ("slug"),
  CONSTRAINT "academy_articles_status_chk" CHECK ("status" IN ('draft', 'published', 'archived')),
  CONSTRAINT "academy_articles_read_time_chk" CHECK ("read_time_minutes" >= 1 AND "read_time_minutes" <= 60),
  CONSTRAINT "academy_articles_category_fk"
    FOREIGN KEY ("category_slug") REFERENCES "academy_categories" ("slug") ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS "academy_articles_status_idx"
  ON "academy_articles" ("status");

CREATE TABLE IF NOT EXISTS "academy_bookmarks" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "article_id" uuid NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "academy_bookmarks_user_article_unique" UNIQUE ("user_id", "article_id"),
  CONSTRAINT "academy_bookmarks_article_fk"
    FOREIGN KEY ("article_id") REFERENCES "academy_articles" ("id") ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS "academy_progress" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "article_id" uuid NOT NULL,
  "completed_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "academy_progress_user_article_unique" UNIQUE ("user_id", "article_id"),
  CONSTRAINT "academy_progress_article_fk"
    FOREIGN KEY ("article_id") REFERENCES "academy_articles" ("id") ON DELETE CASCADE
);

-- Seed initial India-first Credit Academy categories & published articles idempotently
INSERT INTO "academy_categories" ("slug", "name", "description", "sort_order") VALUES
  ('utilisation', 'Utilisation', 'Understanding revolving card limits and the 30% guideline.', 1),
  ('payment-habits', 'Payment Habits', 'Building reliable on-time EMI and card repayment routines.', 2),
  ('credit-reports', 'Credit Reports', 'How to read authorised reports and prepare accurate disputes.', 3),
  ('first-time-credit', 'First-Time Credit', 'Starting out safely in India without unnecessary borrowing.', 4)
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "academy_articles" ("slug", "title", "summary", "category_slug", "read_time_minutes", "body_markdown", "status", "published_at") VALUES
  (
    'why-30-percent-utilisation-matters',
    'Why the 30% utilisation guideline matters in India',
    'Learn how per-card and aggregate revolving ratios affect credit health over time.',
    'utilisation',
    4,
    E'## What is credit utilisation?\nCredit utilisation is the percentage of your active revolving credit limits that you are currently using.\n- Example: ₹30,000 balance on a ₹1,00,000 limit equals 30% utilisation.\n- Instalment loans (home, auto, personal loans) are excluded from this ratio.\n\n## Why keeping it below 30% helps\nLenders generally view consistently high utilisation as a sign of credit dependency. Paying a portion of your balance before the statement closing date can keep the reported ratio healthier.\n\n## Educational note\nCreditCompass is not a credit bureau. Utilisation is one factor among several, and lowering it never guarantees a specific score jump.',
    'published',
    now()
  ),
  (
    'statement-date-vs-due-date',
    'Statement closing date vs payment due date',
    'Understand the difference between the date your balance is billed and when payment is due.',
    'payment-habits',
    5,
    E'## 1. Statement closing date\nAt the end of your billing cycle, your card issuer totals purchases and credits to generate your monthly bill. Many lenders report this statement balance to bureaus.\n\n## 2. Payment due date\nUsually 18–25 days after the statement closes, your bill is due. Always aim to pay the Total Amount Due — not just the Minimum Amount Due — to avoid high interest charges.\n\n## Practical habit\n- Enable autopay as a safety net.\n- Set a reminder 5 days before each due date.',
    'published',
    now()
  ),
  (
    'how-to-spot-report-inaccuracies',
    'How to review your credit report for inaccuracies',
    'A calm checklist for checking accounts, balances, limits, and enquiries on your authorised report.',
    'credit-reports',
    6,
    E'## What to verify on your authorised report\n- Personal details (name, PAN-linked identifiers, address)\n- Open and closed accounts match your records\n- No duplicate loans or unfamiliar credit enquiries\n- Timely repayment statuses match your bank statements\n\n## Important boundary\nCreditCompass lets you log suspected mismatches inside your private Report Issue Tracker, but CreditCompass does not submit disputes to bureaus automatically. Always file confirmed disputes directly through the official lender or bureau portal with supporting proof.',
    'published',
    now()
  ),
  (
    'starter-credit-habits-india',
    'Starter credit habits for first-time borrowers',
    'Practical principles for building credit history responsibly without over-borrowing.',
    'first-time-credit',
    4,
    E'## Start simple\n- Borrow only what you can comfortably repay in full each month.\n- Space out credit applications so multiple hard enquiries do not cluster together.\n- Never share card numbers, CVVs, or OTPs with any app or caller.\n\n## Credit score range in India\nMost Indian credit bureaus express scores on a 300–900 scale. Building a steady history takes months of consistent on-time payments.',
    'published',
    now()
  )
ON CONFLICT ("slug") DO NOTHING;
