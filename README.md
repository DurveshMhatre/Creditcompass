# CreditCompass

> Understand your credit. Navigate towards better credit health.

India-first credit health, financial literacy, and credit planning platform (Web + Android + modular NestJS API).

## Repository Status

- **Current subphase**: Phase 1.3 (Repository initialisation & controlled product rename)
- **Plan & Architecture**: See [PHASE_1_PLAN.md](./PHASE_1_PLAN.md) and [docs/architecture/](./docs/architecture/).

## Data Transparency
## commits in creditcompass/
cd "M:\Durvesh Developments\CreditCompass\creditcompass"
git status --short
git add .
git commit -m "chore: initialize creditcompass repository and guardrails"

CreditCompass does not connect to live credit bureau APIs (CIBIL, Experian, Equifax, CRIF) in Phase 1.
Every score and report state explicitly identifies its source: `user_provided`, `illustrative`, `app_calculated`, or future `bureau_provided`.
