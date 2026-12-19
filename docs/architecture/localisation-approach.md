# Localisation & Internationalisation Approach — CreditCompass

---

## 1. Default Indian Configuration

| Setting | Default Value |
| :--- | :--- |
| Country | India (`IN`) |
| Currency | `INR` (`₹`) |
| Locale | `en-IN` |
| Time Zone | `Asia/Kolkata` (`+05:30`) |
| Date Format | `DD/MM/YYYY` (e.g. `19/12/2026`) |
| Number Format | Indian numbering system (e.g. `12,50,000`, `₹1,50,000.00`) |
| Phone Country Code | `+91` |
| Default Language | English (`en`) |

---

## 2. Central Formatting Strategy (`packages/domain`)

- All currency, number, and date formatting lives in pure, unit-tested helpers using `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })` and `Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata' })`.
- No component may hardcode `₹`, `$`, comma placement, or `MM/DD/YYYY`.
- Monetary values are converted from integer paise (`125050`) to formatted display strings (`₹1,250.50`) **only at the presentation boundary**.
- Timestamps are always stored in **UTC** and formatted in the user's configured time zone (`Asia/Kolkata` by default).

---

## 3. Credit-Score Domain Constants & Source Labelling

- Single source of truth in `packages/domain`:
  - `CREDIT_SCORE_MIN = 300`
  - `CREDIT_SCORE_MAX = 900`
- Score source enum:
  - `user_provided` — entered by the user (unverified)
  - `illustrative` — clearly labelled sample/demo data
  - `app_calculated` — educational heuristic estimate with documented inputs/assumptions
  - `bureau_provided` — reserved for future authorised bureau integration only
- No UI copy may claim or imply an official bureau score or guaranteed score increase.

---

## 4. Future Multi-Country & Language Readiness

- Locale config is modelled as a typed `LocaleProfile` object (`countryCode`, `currency`, `locale`, `timeZone`, `phonePrefix`, `dateFormat`, `language`).
- User-facing copy stays outside business logic and is structured for translation keys (avoiding string concatenation of translated fragments).
- Multi-language translations and non-Indian tax/credit rules are **out of scope** for Phase 1.
