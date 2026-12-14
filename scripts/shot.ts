/** Dev helper: open the app headless, run optional actions, save a screenshot, print console errors. */
import { chromium } from '@playwright/test';

const url = process.env.URL ?? 'http://localhost:5173/';
const out = process.argv[2] ?? 'shot.png';
const actions = process.argv.slice(3);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(`[${m.type()}]`, m.text().slice(0, 300)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(url);
await page.waitForSelector('.loading[hidden]', { state: 'attached', timeout: 30000 }).catch(() => console.log('not ready after 30 s'));
await page.waitForTimeout(800);
for (const a of actions) {
  const cut = a.indexOf(':');
  const kind = a.slice(0, cut);
  const arg = a.slice(cut + 1);
  if (kind === 'click') await page.click(arg);
  else if (kind === 'wait') await page.waitForTimeout(Number(arg));
  else if (kind === 'key') await page.locator('.keyboard .white').nth(Number(arg)).click();
  else if (kind === 'eval') await page.evaluate(arg);
}
await page.screenshot({ path: out });
console.log('saved', out);
await browser.close();
