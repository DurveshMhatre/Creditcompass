const fs = require('fs');
const screens = [
  'apps/mobile/app/dashboard.tsx',
  'apps/mobile/app/health.tsx',
  'apps/mobile/app/coach.tsx',
  'apps/mobile/app/academy.tsx',
  'apps/mobile/app/reminders.tsx',
  'apps/mobile/app/recommendations.tsx',
  'apps/mobile/app/settings.tsx',
  'apps/mobile/app/security.tsx',
  'apps/mobile/app/mfa.tsx',
  'apps/mobile/app/welcome.tsx',
  'apps/mobile/app/sign-in.tsx',
  'apps/mobile/app/sign-up.tsx',
  'apps/mobile/app/onboarding.tsx',
  'apps/mobile/app/health-assessment.tsx',
  'apps/mobile/app/actions.tsx',
  'apps/mobile/app/accounts.tsx',
  'apps/mobile/app/profile.tsx',
  'apps/mobile/app/score-simulator.tsx',
  'apps/mobile/app/recommendation-details.tsx',
  'apps/mobile/app/article-details.tsx',
  'apps/mobile/app/create-reminder.tsx',
  'apps/mobile/app/notification-preferences.tsx',
  'apps/mobile/app/notifications.tsx',
  'apps/mobile/app/account-details.tsx',
  'apps/mobile/app/add-account.tsx',
  'apps/mobile/app/report.tsx',
  'apps/mobile/app/report-issues.tsx',
  'apps/mobile/app/ui-states.tsx',
  'apps/mobile/app/help.tsx'
];
for (const s of screens) {
  if (fs.existsSync(s)) {
    const content = fs.readFileSync(s, 'utf8');
    // Check for hardcoded #FFFFFF in backgroundColor
    if (/backgroundColor:#FFFFFF|backgroundColor: " #FFFFFF "|backgroundColor: '#FFFFFF'/.test(content)) {
      console.log('HAS HARDCODED WHITE: ' + s);
    }
    // Check for lightSurface being set to #FFFFFF directly
    if (/lightSurface:\s*['\"]#FFFFFF/.test(content)) {
      console.log('HAS lightSurface #FFFFFF: ' + s);
    }
  }
}