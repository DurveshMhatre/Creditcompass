const { chromium } = require('@playwright/test');
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe' });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const events = [];
  page.on('console', m => events.push(`[console.${m.type()}] ${m.text().slice(0, 500)}`));
  page.on('pageerror', e => events.push(`[pageerror] ${e.message.slice(0, 800)}`));
  page.on('requestfailed', r => events.push(`[requestfailed] ${r.method()} ${r.url()} :: ${r.failure()?.errorText}`));
  page.on('response', r => { if (r.status() >= 400) events.push(`[http ${r.status()}] ${r.request().method()} ${r.url()}`); });
  const routes = ['/', '/sign-in', '/dashboard', '/health', '/scores', '/accounts', '/actions', '/recommendations', '/reminders', '/coach', '/profile', '/settings', '/notifications'];
  for (const route of routes) {
    events.length = 0;
    let status = '?';
    try {
      const resp = await page.goto('http://localhost:3000' + route, { waitUntil: 'domcontentloaded', timeout: 30000 });
      status = resp ? resp.status() : 'no-response';
      await page.waitForTimeout(2500);
    } catch (e) { events.push(`[nav error] ${e.message.slice(0, 300)}`); }
    const title = await page.title().catch(() => '');
    const bodyText = (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 220);
    const finalUrl = page.url();
    console.log(`\n=== ${route} -> HTTP ${status} url=${finalUrl} title=${JSON.stringify(title)}`);
    console.log('TEXT:', bodyText);
    console.log('EVENTS:', events.length ? '\n  ' + events.slice(0, 25).join('\n  ') : '(none)');
  }
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });


