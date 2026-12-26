const fs = require('fs');
const { chromium } = require('@playwright/test');
const session = JSON.parse(fs.readFileSync('C:/Users/Admin/AppData/Local/Temp/opencode/cc-qatester-session.json', 'utf8'));
const encoded = 'base64-' + Buffer.from(JSON.stringify(session)).toString('base64url');
const key = 'sb-ycoaqtyjobcobuciixpn-auth-token';
const cookies = [];
for (let i = 0; i * 3180 < encoded.length; i++) {
  cookies.push({ name: i === 0 ? key : `${key}.${i}`, value: encoded.slice(i * 3180, (i + 1) * 3180), domain: 'localhost', path: '/', httpOnly: false, sameSite: 'Lax' });
}
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe' });
  const context = await browser.newContext({ viewport: { width: 1440, height: 950 } });
  await context.addCookies(cookies);
  const page = await context.newPage();
  const events = [];
  page.on('console', m => { if (['error','warning'].includes(m.type())) events.push(`[console.${m.type()}] ${m.text().slice(0, 700)}`); });
  page.on('pageerror', e => events.push(`[pageerror] ${(e.stack || e.message).slice(0, 900)}`));
  page.on('requestfailed', r => { if (!/hot-update|_next\/static|favicon/.test(r.url())) events.push(`[requestfailed] ${r.method()} ${r.url()} :: ${r.failure()?.errorText}`); });
  page.on('response', async r => {
    if (r.status() >= 400) {
      const u = r.url();
      if (/hot-update|favicon/.test(u)) return;
      let body = '';
      try { body = (await r.text()).replace(/\s+/g, ' ').slice(0, 260); } catch {}
      events.push(`[http ${r.status()}] ${r.request().method()} ${u} :: ${body}`);
    }
  });
  const routes = ['/dashboard', '/scores', '/accounts', '/health', '/actions', '/recommendations', '/reminders', '/notifications', '/coach', '/profile', '/settings', '/security', '/academy', '/help', '/report'];
  for (const route of routes) {
    events.length = 0;
    let status = '?';
    try {
      const resp = await page.goto('http://localhost:3000' + route, { waitUntil: 'networkidle', timeout: 45000 });
      status = resp ? resp.status() : 'none';
      await page.waitForTimeout(2200);
      // trigger a couple of interactions? skip destructive actions
    } catch (e) { events.push(`[nav error] ${String(e.message).slice(0, 300)}`); }
    const finalUrl = page.url();
    const title = await page.title().catch(() => '');
    const text = (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 380);
    console.log(`\n=== ${route} -> ${status} ${finalUrl} title=${JSON.stringify(title)}`);
    console.log('TEXT:', JSON.stringify(text));
    console.log('EVENTS(', events.length, '):');
    const uniq = [...new Set(events)];
    for (const ev of uniq.slice(0, 18)) console.log('  ' + ev);
    if (uniq.length > 18) console.log(`  ... +${uniq.length - 18} more`);
  }
  await page.goto('http://localhost:3000/dashboard', { waitUntil: 'networkidle' }).catch(() => {});
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'C:/Users/Admin/AppData/Local/Temp/opencode/cc-web-dashboard.png', fullPage: false });
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
