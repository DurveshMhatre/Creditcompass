# Android Screen Inventory — CreditCompass (35/35 Screens)

Source export (read-only): `design/mobile/` (exact count verified: **35** distinct screens).
Product scope: **All 35 Android screens are mandatory.** Phase 1 inventories and specifies them; implementation begins in Phase 2+.

Classification legend:
- **A** — Internal real functionality (own NestJS API + PostgreSQL + app calculations)
- **B** — User-provided data functionality (entered/maintained by user)
- **C** — Educational or illustrative functionality (clearly labelled; never implies bureau data)
- **D** — External integration-dependent functionality (requires authorised third-party provider/credentials)

---

### 01. Splash Screen (`01._splash_screen`)
- **Stitch Ref**: `design/mobile/01._splash_screen/code.html` | **Class**: **A** | **Auth**: Public
- **Purpose**: Brand entry point while checking stored session and API readiness.
- **Entry / Nav**: App launch → `02._welcome_screen` (unauthenticated) or `10._home_dashboard` (authenticated).
- **UI Components**: Navy background, CreditCompass logo, tagline, subtle loading indicator.
- **Actions / Inputs / Validation**: None (auto-transitions after session check).
- **Data / API / DB**: Reads `expo-secure-store` token; optional `GET /api/v1/ping` non-blocking probe. No DB write.
- **States**: Loading (spinner) · Empty (N/A) · Success (route redirect) · Error (falls through to offline/welcome).
- **Accessibility / Deps / Integrations**: Screen-reader app title; respects reduced motion. Deps: `02`, `10`. External: Supabase session check.
- **Acceptance Criteria**: Cold boot resolves within 2s (or proceeds offline with banner); never shows raw errors or crashes when API is unreachable.

### 02. Welcome Screen (`02._welcome_screen`)
- **Stitch Ref**: `design/mobile/02._welcome_screen/code.html` *(1,070.5 KB — embedded image needs extraction & WebP compression)* | **Class**: **A** | **Auth**: Public
- **Purpose**: Introduce CreditCompass value proposition and honest bureau-data boundary.
- **Entry / Nav**: From `01` → `03._sign_in` or `04._sign_up`.
- **UI Components**: Hero visual, headline, value bullets, disclaimer badge, **Get Started** / **Sign In** CTAs.
- **Actions / Inputs / Validation**: Tap Sign Up or Sign In. No inputs.
- **Data / API / DB**: Static bundled assets (compressed). No API/DB.
- **States**: Loading (instant) · Empty (N/A) · Success (navigates) · Error (N/A).
- **Accessibility / Deps / Integrations**: High-contrast buttons (≥48dp touch target), alt text on hero. Deps: `03`, `04`. External: None.
- **Acceptance Criteria**: Uses `CreditCompass` branding; does not promise guaranteed score increases or official bureau retrieval.

### 03. Sign In (`03._sign_in`)
- **Stitch Ref**: `design/mobile/03._sign_in/code.html` | **Class**: **D** (Supabase Auth) + **A** | **Auth**: Public
- **Purpose**: Authenticate an existing user via email/password.
- **Entry / Nav**: From `02`, `04`, `05` → `10._home_dashboard` (or `06` if onboarding incomplete).
- **UI Components**: Email input, password input (show/hide), Sign In button, Forgot Password link, Sign Up link.
- **Actions / Inputs / Validation**: `email` (valid email), `password` (non-empty).
- **Data / API / DB**: Supabase Auth sign-in; stores session in `expo-secure-store`; calls `GET /api/v1/me` to check onboarding flag.
- **States**: Loading (button spinner) · Empty (blank form) · Success (redirect) · Error (generic invalid-credentials message — no user enumeration).
- **Accessibility / Deps / Integrations**: Keyboard `email-address`/`next`/`done`, autofill hints, inline error announcements. Deps: `05`, `06`, `10`. External: **Supabase Auth**.
- **Acceptance Criteria**: Never logs password/token; tokens stored only in `expo-secure-store` (never `AsyncStorage`).

### 04. Sign Up (`04._sign_up`)
- **Stitch Ref**: `design/mobile/04._sign_up/code.html` | **Class**: **D** (Supabase Auth) + **A** | **Auth**: Public
- **Purpose**: Create a new CreditCompass account.
- **Entry / Nav**: From `02`, `03` → `06._onboarding_introduction`.
- **UI Components**: Full name, email, password (strength meter), terms/privacy checkbox, Create Account button.
- **Actions / Inputs / Validation**: `fullName` (2–100 chars), `email`, `password` (≥8 chars), `acceptedTerms === true`.
- **Data / API / DB**: Supabase Auth sign-up; creates `user_profiles` row via `POST /api/v1/profile/bootstrap`.
- **States**: Loading · Empty · Success (email verification prompt or redirect to `06`) · Error (inline validation / safe generic auth error).
- **Accessibility / Deps / Integrations**: Accessible password rules & checkbox label. Deps: `03`, `06`. External: **Supabase Auth**.
- **Acceptance Criteria**: Account created with `country = 'IN'`, `currency = 'INR'`, `timezone = 'Asia/Kolkata'` defaults.

### 05. Forgot Password (`05._forgot_password`)
- **Stitch Ref**: `design/mobile/05._forgot_password/code.html` | **Class**: **D** (Supabase Auth) | **Auth**: Public
- **Purpose**: Request a password reset email link.
- **Entry / Nav**: From `03` → back to `03`.
- **UI Components**: Email input, Send Reset Link button, confirmation banner.
- **Actions / Inputs / Validation**: `email` (valid format).
- **Data / API / DB**: Supabase Auth password reset email. No custom DB table.
- **States**: Loading · Empty · Success (generic message regardless of email existence) · Error (network/rate limit).
- **Accessibility / Deps / Integrations**: Clear live-region success confirmation. Deps: `03`. External: **Supabase Auth + email delivery**.
- **Acceptance Criteria**: Prevents email enumeration by always displaying the same confirmation wording.

### 06. Onboarding Introduction (`06._onboarding_introduction`)
- **Stitch Ref**: `design/mobile/06._onboarding_introduction/code.html` | **Class**: **A** | **Auth**: Required
- **Purpose**: Explain the 3-step setup and data-privacy / no-bureau-pull notice.
- **Entry / Nav**: From `04` (new user) → `07._onboarding_financial_goals`.
- **UI Components**: Progress indicator (1/4), illustration, privacy highlights, Continue button, Skip option.
- **Actions / Inputs / Validation**: Tap Continue or Skip.
- **Data / API / DB**: Reads onboarding state; optional `PATCH /api/v1/onboarding`.
- **States**: Loading · Empty (N/A) · Success (navigates) · Error (retry).
- **Accessibility / Deps / Integrations**: Stepper announced ("Step 1 of 4"). Deps: `07`, `10`. External: None.
- **Acceptance Criteria**: Explicitly states no hard credit inquiry or official bureau fetch occurs.

### 07. Onboarding Financial Goals (`07._onboarding_financial_goals`)
- **Stitch Ref**: `design/mobile/07._onboarding_financial_goals/code.html` | **Class**: **B** | **Auth**: Required
- **Purpose**: Let user select primary credit goals (e.g., build history, reduce utilisation, prepare for loan).
- **Entry / Nav**: From `06` → `08._onboarding_credit_profile`.
- **UI Components**: Progress indicator (2/4), multi-select goal cards, Back/Continue buttons.
- **Actions / Inputs / Validation**: Select 1–5 goal IDs.
- **Data / API / DB**: `PUT /api/v1/onboarding/goals` → `user_goals` table (RLS-scoped).
- **States**: Loading · Empty (no goal selected disables Continue) · Success · Error (inline retry).
- **Accessibility / Deps / Integrations**: Selected state announced via `accessibilityState.selected`. Deps: `06`, `08`. External: None.
- **Acceptance Criteria**: Goals persist across app restarts and tailor recommendations on `16`.

### 08. Onboarding Credit Profile (`08._onboarding_credit_profile`)
- **Stitch Ref**: `design/mobile/08._onboarding_credit_profile/code.html` | **Class**: **B** | **Auth**: Required
- **Purpose**: Capture optional self-reported credit score (300–900) and employment/income bracket in INR.
- **Entry / Nav**: From `07` → `09._onboarding_completion`.
- **UI Components**: Progress (3/4), optional score input (`300–900`), `user_provided` badge, monthly income range (`₹`), Back/Continue/Skip.
- **Actions / Inputs / Validation**: `selfReportedScore` (integer `300–900` or null), `monthlyIncomePaise` (optional ≥0).
- **Data / API / DB**: `PUT /api/v1/onboarding/profile` → `credit_scores` (`source = 'user_provided'`) + `user_profiles`.
- **States**: Loading · Empty (optional fields) · Success · Error (out-of-range score error referencing `300–900`).
- **Accessibility / Deps / Integrations**: Numeric keypad, helper text on range. Deps: `07`, `09`. External: None.
- **Acceptance Criteria**: Stored strictly as `source = 'user_provided'`, `isOfficialBureauScore = false`, INR integer paise.

### 09. Onboarding Completion (`09._onboarding_completion`)
- **Stitch Ref**: `design/mobile/09._onboarding_completion/code.html` | **Class**: **A** | **Auth**: Required
- **Purpose**: Confirm setup complete and launch main dashboard.
- **Entry / Nav**: From `08` → `10._home_dashboard`.
- **UI Components**: Progress (4/4), success icon, summary of chosen goals, **Go to Dashboard** button.
- **Actions / Inputs / Validation**: Tap CTA to finalize (`PATCH /api/v1/onboarding/complete`).
- **Data / API / DB**: Marks `onboarding_completed_at` (UTC) in `user_profiles`.
- **States**: Loading · Empty (N/A) · Success · Error (retry).
- **Accessibility / Deps / Integrations**: Clear completion announcement. Deps: `08`, `10`. External: None.
- **Acceptance Criteria**: Subsequent sign-ins bypass onboarding and land on `10`.

### 10. Home Dashboard (`10._home_dashboard`)
- **Stitch Ref**: `design/mobile/10._home_dashboard/code.html` *(avatar `image_1.png` is 1,281.5 KB — compress to WebP <50 KB)* | **Class**: **A + B + C** | **Auth**: Required
- **Purpose**: Primary overview of credit score (source-labelled), utilisation, active actions, and upcoming reminders.
- **Entry / Nav**: Bottom tab **Home** → `11`, `12`, `13`, `16`, `21`, `23`, `24`, `28`.
- **UI Components**: Greeting header, notification bell, score gauge (`300–900` + source chip), key metrics (`₹`, `en-IN`), action progress card, upcoming reminders list, AI Coach quick card, bottom tab bar.
- **Actions / Inputs / Validation**: Pull-to-refresh, tap cards to drill down.
- **Data / API / DB**: `GET /api/v1/dashboard` aggregating `credit_scores`, `credit_accounts`, `actions`, `reminders`, `notifications`.
- **States**: Loading (skeleton `33`) · Empty (no accounts/score CTA `32`) · Success · Error (retry banner `34`).
- **Accessibility / Deps / Integrations**: Chart text alternative for score gauge; dynamic font scaling. Deps: `11`, `13`, `16`, `21`, `23`, `24`, `28`. External: None.
- **Acceptance Criteria**: Every score value shows a visible source chip (`User-Provided`, `App-Calculated`, or `Illustrative`); all amounts use `₹` Indian grouping.

### 11. Credit Health (`11._credit_health`)
- **Stitch Ref**: `design/mobile/11._credit_health/code.html` | **Class**: **A + B + C** | **Auth**: Required
- **Purpose**: Breakdown of credit health factors (utilisation, on-time tracking, credit age, account mix) calculated from user-maintained accounts.
- **Entry / Nav**: From `10` or tab → `12`, `13`, `16`.
- **UI Components**: Factor cards with status pills, utilisation bar (`₹ used / ₹ limit`), source/methodology notice.
- **Actions / Inputs / Validation**: Tap factor to view guidance or open accounts.
- **Data / API / DB**: `GET /api/v1/credit-health` (pure calculation in `packages/domain`).
- **States**: Loading · Empty (prompts adding first account `14`) · Success · Error.
- **Accessibility / Deps / Integrations**: Color is never the sole indicator (paired with text labels/icons). Deps: `12`, `13`, `14`, `16`. External: None.
- **Acceptance Criteria**: Clearly states factors are calculated from user-entered data (`app_calculated`), not bureau algorithms.

### 12. Score History (`12._score_history`)
- **Stitch Ref**: `design/mobile/12._score_history/code.html` | **Class**: **B + C** | **Auth**: Required
- **Purpose**: Track historical score entries over time on the `300–900` scale, clearly distinguishing each entry's source.
- **Entry / Nav**: From `10`, `11` → Add Score modal/sheet.
- **UI Components**: Line chart (`300–900` Y-axis), range selector (`3M`/`6M`/`1Y`/`ALL`), add-score button, chronological entries list (`DD/MM/YYYY` IST + source badge).
- **Actions / Inputs / Validation**: Add new score (`300–900`, date not in future, optional note), delete own entry.
- **Data / API / DB**: `GET/POST/DELETE /api/v1/credit-scores` → `credit_scores` (RLS-scoped).
- **States**: Loading · Empty (offers adding first score or viewing clearly labelled sample curve) · Success · Error.
- **Accessibility / Deps / Integrations**: Chart accompanied by accessible tabular summary. Deps: `10`, `11`. External: None.
- **Acceptance Criteria**: Uses central `300–900` range and `DD/MM/YYYY` IST formatting; never mixes illustrative sample points with real user entries silently.

### 13. Credit Accounts (`13._credit_accounts`)
- **Stitch Ref**: `design/mobile/13._credit_accounts/code.html` | **Class**: **B** | **Auth**: Required
- **Purpose**: Manage user-maintained credit cards, loans, and credit lines with INR balances and limits.
- **Entry / Nav**: Bottom tab **Accounts** / from `10` → `14._add_account`, `15._account_details`.
- **UI Components**: Summary header (total limit `₹`, balance `₹`, utilisation %), filter chips (`All`/`Cards`/`Loans`/`Closed`), account list cards, **+ Add Account** FAB.
- **Actions / Inputs / Validation**: Filter, search, tap account, tap Add.
- **Data / API / DB**: `GET /api/v1/accounts` → `credit_accounts` (RLS-scoped).
- **States**: Loading · Empty (`32` with Add Account CTA) · Success · Error.
- **Accessibility / Deps / Integrations**: List items announce lender, mask, balance, and utilisation. Deps: `14`, `15`. External: None.
- **Acceptance Criteria**: Balances/limits stored as integer paise (`INR`) and displayed with `en-IN` grouping; never requests full card/account numbers.

### 14. Add Account (`14._add_account`)
- **Stitch Ref**: `design/mobile/14._add_account/code.html` | **Class**: **B** | **Auth**: Required
- **Purpose**: Add a new user-maintained credit card or loan record.
- **Entry / Nav**: From `13` → `13` or `15`.
- **UI Components**: Account type selector, lender name, last-4 digits mask (optional), credit limit/principal (`₹`), current balance (`₹`), opened date (`DD/MM/YYYY`), due day (1–31), Save button.
- **Actions / Inputs / Validation**: `type` enum, `lenderName` (1–80 chars), `limitPaise >= 0`, `balancePaise >= 0`, `last4` (optional 4 digits only), `openedDate` valid ISO date.
- **Data / API / DB**: `POST /api/v1/accounts` (with `Idempotency-Key`) → `credit_accounts`.
- **States**: Loading · Empty · Success (`35` toast + return) · Error (field-level inline validation).
- **Accessibility / Deps / Integrations**: Numeric keypads, clear error focus. Deps: `13`, `15`. External: None.
- **Acceptance Criteria**: Explicitly warns user **not** to enter full card numbers, CVVs, or banking passwords.

### 15. Account Details (`15._account_details`)
- **Stitch Ref**: `design/mobile/15._account_details/code.html` | **Class**: **B** | **Auth**: Required
- **Purpose**: View, update, or delete a single user-maintained account and see its utilisation impact.
- **Entry / Nav**: From `13` → Edit mode / `22._create_reminder` / back to `13`.
- **UI Components**: Header card, utilisation gauge, balance/limit/due-date grid (`₹`, `DD/MM/YYYY`), Edit & Delete actions, **Set Payment Reminder** shortcut.
- **Actions / Inputs / Validation**: Update balance/limit/status (optimistic lock `version`), delete with confirmation.
- **Data / API / DB**: `GET/PATCH/DELETE /api/v1/accounts/:id` (returns `404` on cross-user ID, `409` on version conflict).
- **States**: Loading · Empty (N/A) · Success · Error (`404`/`409` safe messaging).
- **Accessibility / Deps / Integrations**: Confirmation dialog for destructive delete. Deps: `13`, `22`. External: None.
- **Acceptance Criteria**: Optimistic concurrency via `version` prevents silent overwrite.

### 16. Recommendations (`16._recommendations`)
- **Stitch Ref**: `design/mobile/16._recommendations/code.html` | **Class**: **A + C** | **Auth**: Required
- **Purpose**: Show prioritised, rule-based credit improvement tips derived from user goals and user-maintained accounts.
- **Entry / Nav**: Bottom tab **Actions/Tips** / from `10`, `11` → `17._recommendation_details`, `18._action_tracker`.
- **UI Components**: Priority filter tabs (`High`/`Medium`/`Low`), recommendation cards with impact badge (**Illustrative impact**, never guaranteed), **Add to Actions** button.
- **Actions / Inputs / Validation**: Filter, dismiss, or accept into Action Tracker.
- **Data / API / DB**: `GET /api/v1/recommendations`, `POST /api/v1/recommendations/:id/accept`.
- **States**: Loading · Empty (explains why no recommendations apply yet) · Success · Error.
- **Accessibility / Deps / Integrations**: Badges include descriptive labels. Deps: `17`, `18`. External: None.
- **Acceptance Criteria**: Score-point impact labels (e.g. `+14 pts` in Stitch) must be tagged **Illustrative** — never promised as guaranteed bureau gains.

### 17. Recommendation Details (`17._recommendation_details`)
- **Stitch Ref**: `design/mobile/17._recommendation_details/code.html` | **Class**: **A + C** | **Auth**: Required
- **Purpose**: Explain the rationale, steps, and illustrative impact for a single recommendation.
- **Entry / Nav**: From `16` → `18._action_tracker`.
- **UI Components**: Title, priority chip, "Why you see this" explanation, checklist steps, disclaimer note, **Start Action** button.
- **Actions / Inputs / Validation**: Tap Start Action or Dismiss.
- **Data / API / DB**: `GET /api/v1/recommendations/:id`, `POST /api/v1/actions`.
- **States**: Loading · Empty (N/A) · Success · Error.
- **Accessibility / Deps / Integrations**: Structured headings and list semantics. Deps: `16`, `18`. External: None.
- **Acceptance Criteria**: Transparent methodology notice; zero fabricated bureau formulas.

### 18. Action Tracker (`18._action_tracker`)
- **Stitch Ref**: `design/mobile/18._action_tracker/code.html` | **Class**: **A + B** | **Auth**: Required
- **Purpose**: Track user's active, completed, and dismissed credit-health action items.
- **Entry / Nav**: From `10`, `16`, `17` → `17` or inline edit.
- **UI Components**: Status filter tabs (`To Do`/`In Progress`/`Completed`), progress bar, action cards with checkboxes & due dates (`DD/MM/YYYY`), Add Custom Action button.
- **Actions / Inputs / Validation**: Toggle status, create custom action, edit/delete action.
- **Data / API / DB**: `GET/POST/PATCH/DELETE /api/v1/actions` → `action_items` (RLS-scoped).
- **States**: Loading · Empty · Success · Error.
- **Accessibility / Deps / Integrations**: Checkboxes announce completion state. Deps: `16`, `17`. External: None.
- **Acceptance Criteria**: Persists progress in PostgreSQL with UTC timestamps displayed in IST.

### 19. Credit Report (`19._credit_report`)
- **Stitch Ref**: `design/mobile/19._credit_report/code.html` | **Class**: **B + C** *(future **D** for bureau API)* | **Auth**: Required
- **Purpose**: User-managed credit information workspace showing user-entered report summary and optional clearly labelled sample report view.
- **Entry / Nav**: From `10`, `11` → `20._report_issue_tracker`, `13`.
- **UI Components**: Prominent **Data Source Banner** (`User-Managed Workspace` / `Sample Illustrative Report`), summary sections (accounts, inquiries logged by user, remarks), **Flag an Issue** button.
- **Actions / Inputs / Validation**: Toggle sample/my-data view, add manual summary item, jump to issue tracker.
- **Data / API / DB**: `GET/POST /api/v1/report-entries` → `report_workspace_entries`.
- **States**: Loading · Empty (offers manual entry or sample report) · Success · Error.
- **Accessibility / Deps / Integrations**: Source banner read first by screen readers. Deps: `20`, `13`. External: **Future authorised bureau/AA integration (not active in Phase 1–2)**.
- **Acceptance Criteria**: Must **never** claim to retrieve an official CIBIL/Experian/Equifax/CRIF bureau report.

### 20. Report Issue Tracker (`20._report_issue_tracker`)
- **Stitch Ref**: `design/mobile/20._report_issue_tracker/code.html` | **Class**: **B + A** *(future **D** for bureau submission)* | **Auth**: Required
- **Purpose**: Track suspected discrepancies logged by the user, with notes, evidence reference metadata, and internal resolution status.
- **Entry / Nav**: From `19` → detail/create sheet.
- **UI Components**: Status filter (`Open`/`Under Review`/`Resolved`), issue cards, **Log Issue** button, disclaimer ("Tracked inside CreditCompass — not submitted to any credit bureau").
- **Actions / Inputs / Validation**: Create issue (category, description, related account, optional evidence ref text), update status/notes, delete.
- **Data / API / DB**: `GET/POST/PATCH/DELETE /api/v1/report-issues` → `report_issues` (RLS-scoped).
- **States**: Loading · Empty · Success · Error.
- **Accessibility / Deps / Integrations**: Clear status labels; accessible form errors. Deps: `19`, `13`. External: **Future bureau dispute submission API (not active)**.
- **Acceptance Criteria**: Never implies a dispute has been filed with a bureau.

### 21. Reminders (`21._reminders`)
- **Stitch Ref**: `design/mobile/21._reminders/code.html` | **Class**: **A + B** | **Auth**: Required
- **Purpose**: View upcoming, overdue, and completed payment/check-in reminders.
- **Entry / Nav**: From `10`, `15` → `22._create_reminder`.
- **UI Components**: Grouped list (`Upcoming`/`Completed`), recurrence badge, mark-done toggle, **+ New Reminder** FAB.
- **Actions / Inputs / Validation**: Toggle complete, edit, delete, create.
- **Data / API / DB**: `GET/PATCH/DELETE /api/v1/reminders` → `reminders` (RLS-scoped).
- **States**: Loading · Empty · Success · Error.
- **Accessibility / Deps / Integrations**: Dates formatted `DD/MM/YYYY` IST. Deps: `22`, `15`. External: Local notifications (future push in later phase).
- **Acceptance Criteria**: Reminders store due time in UTC and display in `Asia/Kolkata`.

### 22. Create Reminder (`22._create_reminder`)
- **Stitch Ref**: `design/mobile/22._create_reminder/code.html` | **Class**: **A + B** | **Auth**: Required
- **Purpose**: Create or edit a payment/credit-review reminder.
- **Entry / Nav**: From `21`, `15` → back to `21`.
- **UI Components**: Title input, type selector, optional linked account picker, date/time picker (`DD/MM/YYYY` IST), recurrence (`Once`/`Monthly`), notes, Save button.
- **Actions / Inputs / Validation**: `title` (1–100 chars), valid `dueAt`, `recurrence` enum.
- **Data / API / DB**: `POST /api/v1/reminders` (with `Idempotency-Key`).
- **States**: Loading · Empty · Success (`35`) · Error.
- **Accessibility / Deps / Integrations**: Accessible native date/time picker. Deps: `21`, `15`. External: None.
- **Acceptance Criteria**: Stores `due_at` in UTC; validates title and future/valid date.

### 23. Notifications (`23._notifications`)
- **Stitch Ref**: `design/mobile/23._notifications/code.html` | **Class**: **A** *(push delivery **D** later)* | **Auth**: Required
- **Purpose**: In-app notification inbox for reminders, action milestones, and account updates.
- **Entry / Nav**: Header bell on `10` → deep link to referenced screen.
- **UI Components**: Unread counter, **Mark all read** button, notification list items with relative IST timestamps.
- **Actions / Inputs / Validation**: Mark single/all read, tap to navigate.
- **Data / API / DB**: `GET /api/v1/notifications`, `PATCH /api/v1/notifications/:id/read`, `POST /api/v1/notifications/read-all`.
- **States**: Loading · Empty · Success · Error.
- **Accessibility / Deps / Integrations**: Unread state announced as text, not dot color alone. Deps: `10`, `30`. External: Future Expo Push/FCM.
- **Acceptance Criteria**: RLS-scoped inbox; zero cross-user notifications.

### 24. AI Coach Home (`24._ai_coach_home`)
- **Stitch Ref**: `design/mobile/24._ai_coach_home/code.html` | **Class**: **C + D** *(LLM integration future)* | **Auth**: Required
- **Purpose**: Entry screen for educational credit guidance and future AI Coach chat.
- **Entry / Nav**: Bottom tab **Coach** / from `10` → `25._ai_chat`, `26._credit_academy`.
- **UI Components**: Coach intro card, disclaimer ("Educational guidance, not personalised financial/legal advice"), suggested prompt chips, **Start Chat** button, recent topics.
- **Actions / Inputs / Validation**: Tap suggested prompt or Start Chat.
- **Data / API / DB**: Reads prompt templates / conversation list (`GET /api/v1/coach/conversations` when enabled).
- **States**: Loading · Empty · Success · Error / feature-unavailable notice.
- **Accessibility / Deps / Integrations**: Clear disclaimer heading. Deps: `25`, `26`. External: **Future LLM provider via server-side API only (no client keys)**.
- **Acceptance Criteria**: Zero LLM API keys in mobile bundle; documents prompt-injection & per-user RLS boundaries.

### 25. AI Chat (`25._ai_chat`)
- **Stitch Ref**: `design/mobile/25._ai_chat/code.html` | **Class**: **D** *(LLM integration future)* + **A** | **Auth**: Required
- **Purpose**: Conversational Q&A interface for credit literacy and context-bounded guidance.
- **Entry / Nav**: From `24` → back to `24`.
- **UI Components**: Message bubbles (user/assistant), safety disclaimer footer, input box + Send button, quick chips.
- **Actions / Inputs / Validation**: `message` (1–1000 chars), rate-limited.
- **Data / API / DB**: Future `POST /api/v1/coach/messages` storing `coach_messages` under RLS; server sanitises context so model sees **only** the verified user's approved summary (never raw tokens, secrets, or another user's rows).
- **States**: Loading (typing indicator) · Empty (starter prompts) · Success · Error (provider unavailable / rate limit).
- **Accessibility / Deps / Integrations**: New assistant replies announced politely; keyboard avoids input. Deps: `24`. External: **Future server-side LLM API**.
- **Acceptance Criteria**: Prompt-injection mitigation (system/data separation, strict output framing), zero PII/secret leakage, honest "not active yet" notice until provider configured.

### 26. Credit Academy (`26._credit_academy`)
- **Stitch Ref**: `design/mobile/26._credit_academy/code.html` | **Class**: **C + A** | **Auth**: Required (or public read)
- **Purpose**: Browse searchable, categorised educational articles tailored to Indian credit concepts.
- **Entry / Nav**: From `10`, `24` → `27._article_details`.
- **UI Components**: Search bar, category chips (`Basics`/`Cards`/`Loans`/`India`), article cards (title, read time, badge), bookmarked filter.
- **Actions / Inputs / Validation**: Search, filter by category, bookmark toggle.
- **Data / API / DB**: `GET /api/v1/academy/articles` served from PostgreSQL (`academy_articles` CMS table — not hardcoded UI arrays in final product).
- **States**: Loading · Empty (no search matches) · Success · Error.
- **Accessibility / Deps / Integrations**: Search input labelled; bookmark toggle state announced. Deps: `27`. External: None.
- **Acceptance Criteria**: Content served from backend CMS/DB table with clear India-specific context.

### 27. Article Details (`27._article_details`)
- **Stitch Ref**: `design/mobile/27._article_details/code.html` | **Class**: **C + A** | **Auth**: Required (or public read)
- **Purpose**: Read full educational article and save/bookmark it.
- **Entry / Nav**: From `26` → back to `26` or related article.
- **UI Components**: Cover image (compressed), category pill, title, read time, structured markdown body, disclaimer footer, Bookmark button, related articles.
- **Actions / Inputs / Validation**: Toggle bookmark (`POST/DELETE /api/v1/academy/articles/:id/bookmark`).
- **Data / API / DB**: `GET /api/v1/academy/articles/:slug` + `article_bookmarks` (RLS-scoped).
- **States**: Loading · Empty (`404` article missing) · Success · Error.
- **Accessibility / Deps / Integrations**: Semantic headings, comfortable line height, safe markdown rendering (no raw HTML injection). Deps: `26`. External: None.
- **Acceptance Criteria**: Zero XSS risk in article body rendering.

### 28. Profile (`28._profile`)
- **Stitch Ref**: `design/mobile/28._profile/code.html` *(avatar `image_1.png` is 1,281.5 KB — compress to WebP <50 KB)* | **Class**: **A + B** | **Auth**: Required
- **Purpose**: View/edit user profile basics (display name, email read-only, India locale badge) and jump to settings/support.
- **Entry / Nav**: Bottom tab / header avatar on `10` → `29`, `30`, `31`, sign out → `03`.
- **UI Components**: Avatar, name/email, locale/currency readout (`IN` / `INR` / `Asia/Kolkata`), menu rows (`Settings`, `Notification Preferences`, `Help & Support`), **Sign Out** button.
- **Actions / Inputs / Validation**: Edit display name (2–100 chars), optional phone (`+91` 10 digits), sign out (clears `expo-secure-store`).
- **Data / API / DB**: `GET/PATCH /api/v1/profile` → `user_profiles`.
- **States**: Loading · Empty (N/A) · Success · Error.
- **Accessibility / Deps / Integrations**: Sign-out confirmation dialog. Deps: `29`, `30`, `31`, `03`. External: Supabase Auth sign-out.
- **Acceptance Criteria**: Sign out wipes all local tokens and cached private state.

### 29. Settings (`29._settings`)
- **Stitch Ref**: `design/mobile/29._settings/code.html` | **Class**: **A** | **Auth**: Required
- **Purpose**: App preferences (currency/region display, security info, privacy/data export request, delete account flow).
- **Entry / Nav**: From `28` → `30`, `31`.
- **UI Components**: Grouped settings rows (Region `IN`, Currency `INR`, Timezone `Asia/Kolkata`, App Version, Privacy Policy, Delete Account).
- **Actions / Inputs / Validation**: Read/toggle preferences; account deletion requires explicit confirmation.
- **Data / API / DB**: `GET/PATCH /api/v1/settings`, future `DELETE /api/v1/account`.
- **States**: Loading · Empty (N/A) · Success · Error.
- **Accessibility / Deps / Integrations**: Switches announce state; destructive action clearly styled. Deps: `28`, `30`, `31`. External: None (delete account coordinates with Supabase Auth).
- **Acceptance Criteria**: Displays `CreditCompass` version and honest data-storage summary.

### 30. Notification Preferences (`30._notification_preferences`)
- **Stitch Ref**: `design/mobile/30._notification_preferences/code.html` | **Class**: **A** | **Auth**: Required
- **Purpose**: Control opt-in notification categories (payment reminders, action milestones, educational digests).
- **Entry / Nav**: From `28`, `29` → back.
- **UI Components**: Toggle switches per category, Save confirmation toast.
- **Actions / Inputs / Validation**: Boolean toggle updates.
- **Data / API / DB**: `GET/PATCH /api/v1/notification-preferences` → `notification_preferences` (RLS-scoped).
- **States**: Loading · Empty (N/A) · Success · Error (reverts toggle on failure).
- **Accessibility / Deps / Integrations**: Clear switch labels and hints. Deps: `23`, `28`, `29`. External: Future push permission prompt.
- **Acceptance Criteria**: Persists toggles cleanly; never fakes delivery for disabled channels.

### 31. Help and Support (`31._help_and_support`)
- **Stitch Ref**: `design/mobile/31._help_and_support/code.html` | **Class**: **A + C** | **Auth**: Required
- **Purpose**: Searchable FAQ, contact/feedback info, and honest bureau-dispute guidance.
- **Entry / Nav**: From `28`, `29` → back.
- **UI Components**: Expandable FAQ accordions, support email/info card, privacy & bureau disclaimer links.
- **Actions / Inputs / Validation**: Expand/collapse FAQ items; submit feedback ticket (optional later).
- **Data / API / DB**: `GET /api/v1/support/faqs` (or static CMS-backed).
- **States**: Loading · Empty · Success · Error.
- **Accessibility / Deps / Integrations**: Accordions announce `expanded`/`collapsed`. Deps: `28`, `29`. External: Email client link (`mailto:`).
- **Acceptance Criteria**: Clearly explains CreditCompass is not a credit bureau and how users can contact official bureaus directly.

### 32. Empty States (`32._empty_states`)
- **Stitch Ref**: `design/mobile/32._empty_states/code.html` | **Class**: **A** | **Auth**: Shared UI pattern
- **Purpose**: Reusable empty-state components for zero accounts, zero score history, zero reminders, zero notifications, zero issues, zero search results.
- **Entry / Nav**: Embedded inside `10`, `12`, `13`, `18`, `19`, `20`, `21`, `23`, `26`.
- **UI Components**: Icon/illustration, short title, helpful explanation, primary action button.
- **Actions / Inputs / Validation**: Primary CTA routes to create flow (e.g. `14`, `22`).
- **Data / API / DB**: Driven by empty API arrays.
- **States**: Empty (this IS the state).
- **Accessibility / Deps / Integrations**: Single coherent announcement + accessible CTA. Deps: All list screens. External: None.
- **Acceptance Criteria**: Every list/dashboard screen uses a shared accessible empty-state component (no blank white screens).

### 33. Loading States (`33._loading_states`)
- **Stitch Ref**: `design/mobile/33._loading_states/code.html` | **Class**: **A** | **Auth**: Shared UI pattern
- **Purpose**: Reusable skeleton/shimmer placeholders for dashboard, score chart, accounts, and articles.
- **Entry / Nav**: Displayed while API requests are in flight.
- **UI Components**: Card/list skeleton blocks matching final layout geometry to prevent layout shift.
- **Actions / Inputs / Validation**: None.
- **Data / API / DB**: Shown during pending fetches.
- **States**: Loading (this IS the state).
- **Accessibility / Deps / Integrations**: `accessibilityLabel="Loading"`, respects reduced-motion preference. Deps: All async screens. External: None.
- **Acceptance Criteria**: No jarring layout jumps when data loads.

### 34. Error States (`34._error_states`)
- **Stitch Ref**: `design/mobile/34._error_states/code.html` | **Class**: **A** | **Auth**: Shared UI pattern
- **Purpose**: Reusable error UI for offline/network failure, timeout/waking-up API, HTTP 5xx, `404`, and expired session.
- **Entry / Nav**: Displayed when `ApiClientError` is thrown.
- **UI Components**: Status icon, plain-language message, optional request ID for support, **Retry** button (or **Sign In Again** on `401`).
- **Actions / Inputs / Validation**: Retry request or re-authenticate.
- **Data / API / DB**: Mapped from `ApiClientErrorCode` (`NETWORK_ERROR`, `TIMEOUT`, `HTTP_ERROR`, `INVALID_RESPONSE`).
- **States**: Error (this IS the state).
- **Accessibility / Deps / Integrations**: Announced immediately via alert role. Deps: `@creditcompass/api-client`. External: None.
- **Acceptance Criteria**: Never leaks raw stack traces, SQL, URLs, or internal hostnames.

### 35. Success States (`35._success_states`)
- **Stitch Ref**: `design/mobile/35._success_states/code.html` | **Class**: **A** | **Auth**: Shared UI pattern
- **Purpose**: Reusable confirmation screens/toasts for account saved, reminder created, action completed, issue logged, onboarding finished.
- **Entry / Nav**: Shown after successful mutations before returning to parent screen.
- **UI Components**: Checkmark icon, title, summary text, primary continue button.
- **Actions / Inputs / Validation**: Tap Continue or auto-dismiss toast.
- **Data / API / DB**: Triggered after verified `2xx` API response.
- **States**: Success (this IS the state).
- **Accessibility / Deps / Integrations**: Live-region announcement; respects reduced motion. Deps: `09`, `14`, `18`, `20`, `22`. External: None.
- **Acceptance Criteria**: Never shows optimistic success before backend persistence succeeds (except clearly reversible toggles).
