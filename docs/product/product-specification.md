# CreditCompass — Product & Design Specification (Phase 1.10)

**Status**: Phase 1.10 deliverable (specification only — zero product feature implementation in Phase 1).
**Screen Inventories**: [android-screen-inventory.md](./android-screen-inventory.md) (**35/35**) · [web-screen-inventory.md](./web-screen-inventory.md) (**32/32**).
**Source Exports (read-only)**: `design/mobile/` (35 folders) · `design/web/` (32 folders).

---

## 1. Navigation Map

```mermaid
flowchart TD
  Start["Entry (Splash / Landing)"] --> Auth["Auth (Sign In / Sign Up / Forgot PW)"]
  Auth --> Onboard["Onboarding (Intro -> Goals -> Profile -> [Web Review] -> Complete)"]
  Onboard --> Home["Home Dashboard"]
  Home --> Health["Credit Health -> Score History"]
  Home --> Accounts["Credit Accounts -> Add / Details"]
  Home --> Recs["Recommendations -> Details -> Action Tracker"]
  Home --> Report["Credit Report Workspace -> Report Issue Tracker"]
  Home --> Reminders["Reminders -> Create Reminder"]
  Home --> Coach["AI Coach Home -> AI Chat -> Credit Academy -> Article"]
  Home --> Notif["Notifications"]
  Home --> Profile["Profile -> Settings -> Notification Prefs / Help & Support"]
```

- **Android Bottom Tabs** (5 primary tabs): **Home** (`10`), **Accounts** (`13`), **Actions** (`16`/`18`), **Coach** (`24`), **Profile** (`28`).
- **Web App Shell**: Persistent left sidebar matching all authenticated sections + public top-nav marketing shell (`01`–`03`).

---

## 2. API Requirements Map (`/api/v1`)

| Domain | Endpoints | Auth | Class |
| :--- | :--- | :--- | :--- |
| Health & Ping | `GET /healthz`, `GET /healthz/ready`, `GET /api/v1/ping` | Public | A |
| Identity & Onboarding | `GET /me`, `POST /profile/bootstrap`, `PATCH /onboarding`, `PUT /onboarding/goals`, `PUT /onboarding/profile`, `PATCH /onboarding/complete` | JWT | A / B / D |
| Dashboard & Health | `GET /dashboard`, `GET /credit-health` | JWT | A / B |
| Credit Scores | `GET/POST/DELETE /credit-scores` | JWT | B / C |
| Credit Accounts | `GET/POST /accounts`, `GET/PATCH/DELETE /accounts/:id` | JWT | B |
| Recommendations & Actions | `GET /recommendations`, `POST /recommendations/:id/accept`, `GET/POST/PATCH/DELETE /actions` | JWT | A / B / C |
| Report Workspace & Issues | `GET/POST /report-entries`, `GET/POST/PATCH/DELETE /report-issues` | JWT | A / B |
| Reminders & Notifications | `GET/POST/PATCH/DELETE /reminders`, `GET /notifications`, `PATCH /notifications/:id/read`, `POST /notifications/read-all`, `GET/PATCH /notification-preferences` | JWT | A / B |
| Credit Academy CMS | `GET /academy/articles`, `GET /academy/articles/:slug`, `POST/DELETE /academy/articles/:id/bookmark` | Public/JWT | C / A |
| AI Coach *(future)* | `GET /coach/conversations`, `POST /coach/messages` | JWT | D |
| Profile / Settings / Support | `GET/PATCH /profile`, `GET/PATCH /settings`, `GET /support/faqs` | JWT | A / B / C |

All user-scoped endpoints enforce **NestJS JWT verification** + **PostgreSQL non-superuser RLS** (`set_config('app.current_user_id', $1, true)`), returning `404` (never `403`) on cross-user lookups and `409` on optimistic-locking `version` conflicts.

---

## 3. Initial Domain & Data Requirements

| Table (Phase 2+) | Key Columns | Security & Storage Rules |
| :--- | :--- | :--- |
| `user_profiles` | `id` (= auth `sub`), `display_name`, `phone`, `country` (`'IN'`), `currency` (`'INR'`), `timezone` (`'Asia/Kolkata'`), `onboarding_completed_at`, `version` | RLS `id = current_user_id` |
| `user_goals` | `id`, `user_id`, `goal_code`, `created_at` | RLS `user_id = current_user_id` |
| `credit_scores` | `id`, `user_id`, `score` (`CHECK 300..900`), `score_source` enum, `note`, `recorded_at` (UTC), `created_at` | RLS; never stores fake bureau flag |
| `credit_accounts` | `id`, `user_id`, `type`, `lender_name`, `last4`, `limit_paise` (`bigint`), `balance_paise` (`bigint`), `currency` (`'INR'`), `opened_at`, `due_day`, `status`, `version` | RLS; **integer paise only**; never stores full PAN/card/CVV |
| `action_items` | `id`, `user_id`, `recommendation_code`, `title`, `status`, `due_date`, `version` | RLS |
| `report_workspace_entries` | `id`, `user_id`, `entry_type`, `summary_json`, `source` (`user_provided` \| `illustrative`), `recorded_at` | RLS |
| `report_issues` | `id`, `user_id`, `account_id`, `category`, `description`, `evidence_ref`, `status`, `notes`, `version` | RLS; internal tracker only |
| `reminders` | `id`, `user_id`, `account_id`, `title`, `due_at` (UTC), `recurrence`, `completed_at`, `version` | RLS |
| `notifications` / `notification_preferences` | `id`, `user_id`, `type`, `title`, `body`, `read_at` / category booleans | RLS |
| `academy_articles` / `article_bookmarks` | `id`, `slug`, `category`, `title`, `body_md`, `read_minutes`, `published_at` / `(user_id, article_id)` | Articles public-read CMS; bookmarks RLS |
| `coach_conversations` / `coach_messages` *(future)* | `id`, `user_id`, `role`, `content`, `created_at` | RLS; prompt-injection sanitised |

---

## 4. Honest-Data & AI Security Boundaries

- **Credit Report (`19` / `17`)**: User-managed workspace + clearly labelled sample view only. Must never claim live CIBIL/Experian/Equifax/CRIF retrieval.
- **Credit Score (`12` / `10`)**: Always paired with `score_source` (`user_provided`, `illustrative`, `app_calculated`, future `bureau_provided`). Uses central `300–900` constant from `@creditcompass/domain`.
- **Report Issue Tracker (`20` / `18`)**: Real internal discrepancy tracker; explicitly states it does **not** file disputes with credit bureaus.
- **AI Coach & Chat (`24`, `25` / `21`)**: Future server-side LLM only (zero API keys in clients). Enforces:
  - Per-user RLS context so the model can **never** see another user's records.
  - Strict system-prompt / user-data separation and output framing for prompt-injection resistance.
  - Explicit PII redaction before sending summaries to any external LLM provider.
  - Educational disclaimer ("not personalised financial, credit, or legal advice").
- **Credit Academy (`26`, `27` / `22`, `23`)**: Backed by `academy_articles` PostgreSQL CMS table with safe markdown rendering (no raw HTML injection).

---

## 5. Design-System Specification

- **Palette** (preserved from Stitch navy/teal theme, centralised in `@creditcompass/design-tokens`):
  - Primary Navy: `#07111F`, `#0B192C`, `#10243E`, `#1A3556`
  - Accent Teal: `#0D9488`, `#14B8A6`, `#2DD4BF`, `#CCFBF1`
  - Surfaces & Text: `#F8FAFC`, `#FFFFFF`, `#E2E8F0` / `#0F172A`, `#475569`, `#64748B`
  - Status: positive `#059669`, warning `#D97706`, danger `#DC2626`, info `#0284C7` (always paired with text/icon labels for colour-blind accessibility).
- **Typography**: `Inter` (sans), monospace for IDs/codes; scale `12–36px`.
- **Spacing & Radius**: 4px base grid (`4, 8, 16, 24, 32, 48`); radii `6, 10, 14, 20, 9999`.
- **Shared State Patterns**: Every async view implements all 4 states — **Loading** (skeleton), **Empty** (clear CTA), **Success** (verified `2xx` confirmation), and **Error** (plain message + `requestId` + Retry button).

---

## 6. Design Corrections Audit (Measured Across 67 Stitch HTML Files)

| Issue Found | Measured Count / Asset | Required Correction |
| :--- | :--- | :--- |
| Legacy brand `CreditPath` | **161 hits** across HTML exports | Replace with `CreditCompass` in all implemented UI code. |
| US Dollar (`$`) amounts | **90 hits** (`$[0-9]`) | Replace with Indian Rupee (`₹` / `INR`) formatted via `formatINR` (`en-IN`). |
| Illustrative `+14 pts` claim | **12 hits** | Explicitly label as *Illustrative example — not a guaranteed score change* (especially on Web `01._landing_page`). |
| US max score `850` leak | **2 hits** | Replace with central `SCORE_RANGE` **`300–900`**. |
| `CIBIL` / `Experian` mentions | **0 hits** | Keep clear of claiming official bureau names/integrations until authorised. |
| Oversized PNG image | `design/mobile/28._profile/images/image_1.png` (**1,281.5 KB**) | Convert to WebP/AVIF (<50 KB), resize to avatar dimensions (`256×256`). |
| Duplicate oversized PNG | `design/mobile/10._home_dashboard/images/image_1.png` (**1,281.5 KB**) | Deduplicate and reuse the single compressed avatar asset. |
| Oversized embedded HTML | `design/mobile/02._welcome_screen/code.html` (**1,070.5 KB**) | Extract embedded base64 hero image into a compressed WebP asset in app bundle. |

*(Original files under `design/mobile/` and `design/web/` remain unmodified read-only references.)*

---

## 7. Unresolved Product Decisions

1. **Onboarding parity**: Should Android adopt Web's `onboarding_review` step (5 steps) or keep 4 steps?
2. **Credit Academy public access**: Should `26`/`27` (`22`/`23`) be readable without signing in (SEO benefit on Web) or login-gated?
3. **Sample report default**: Should new users with zero accounts see a clearly labelled interactive sample report by default or an empty state with a "View sample" button?
4. **Account deletion SLA**: Immediate hard-delete vs 30-day soft-delete grace period with founder review.
5. **AI Coach launch scope**: Ship Phase 2+ with curated deterministic FAQ/guidance first while deferring live LLM billing/compliance until post-MVP?

---

## 8. External Integration Dependency List

| Dependency | Screens Affected | Status in Phase 1 |
| :--- | :--- | :--- |
| **Supabase Auth** (email/password + reset) | Android `03`–`05`, Web `04`–`06` | JWT verification implemented (Phase 1.7); live project keys pending |
| **Credit Bureau / AA APIs** (CIBIL, Experian, Equifax, CRIF, Account Aggregator) | Android `19`–`20`, Web `17`–`18` | Not available; requires formal partnership, licensing & compliance approval |
| **LLM Provider API** (server-side AI Coach) | Android `24`–`25`, Web `21` | Deferred; requires cost cap, privacy review & prompt-injection testing |
| **Push / Email Delivery** (Expo Push / FCM / transactional email) | Android `21`, `23`, `30`; Web `24`, `26` | Deferred; in-app notifications work first |
