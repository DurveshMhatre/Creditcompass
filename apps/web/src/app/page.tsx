import { INDIA_DEFAULTS, SCORE_RANGE } from '@creditcompass/domain';
import { colors, radius, spacing } from '@creditcompass/design-tokens';
import type { ScoreSource } from '@creditcompass/contracts';
import { ApiStatusCard } from '../components/ApiStatusCard';

const demoSource: ScoreSource = 'illustrative';

export default function HomePage() {
  return (
    <main style={{ maxWidth: 720, margin: '0 auto', padding: spacing.xl }}>
      <div
        style={{
          backgroundColor: colors.surface.card,
          border: `1px solid ${colors.surface.border}`,
          borderRadius: radius.lg,
          padding: spacing.lg,
        }}
      >
        <h1 style={{ color: colors.navy[900], marginTop: 0 }}>CreditCompass</h1>
        <p style={{ color: colors.text.secondary }}>
          Understand your credit. Navigate towards better credit health.
        </p>
        <p style={{ color: colors.text.muted, fontSize: 14 }}>
          Defaults: {INDIA_DEFAULTS.country} · {INDIA_DEFAULTS.currency} ({INDIA_DEFAULTS.currencySymbol}) ·{' '}
          {INDIA_DEFAULTS.locale} · {INDIA_DEFAULTS.timezone} · Score range {SCORE_RANGE.min}–{SCORE_RANGE.max} (
          {demoSource})
        </p>
        <ApiStatusCard />
      </div>
    </main>
  );
}
