'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('@playwright/test');

const output = path.resolve(process.argv[2] || 'test-artifacts/demo');
fs.mkdirSync(output, { recursive: true });
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1100 }, recordVideo: { dir: output, size: { width: 1440, height: 1100 } } });
  const page = await context.newPage();
  const consoleMessages = [];
  page.on('console', (msg) => consoleMessages.push({ type: msg.type(), text: msg.text() }));
  page.on('pageerror', (error) => consoleMessages.push({ type: 'pageerror', text: error.message }));
  const samples = [];
  await page.goto('http://127.0.0.1:8895/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  if (await page.locator('#start-demo').isEnabled()) throw new Error('Replay was enabled before consent');
  await page.screenshot({ path: path.join(output, '00-consent.png'), fullPage: true });
  await page.locator('#consent').check();
  await page.locator('#start-demo').click();
  await page.waitForTimeout(2500);
  await page.locator('#play').click();
  const start = Date.now();
  for (let second = 0; second <= 64; second += 2) {
    const sample = await page.evaluate(() => ({
      status: document.querySelector('#signal-status').textContent,
      breathing: document.querySelector('#breathing').textContent,
      baseline: document.querySelector('#baseline').textContent,
      confidence: document.querySelector('#confidence').textContent,
      packets: document.querySelector('#packets').textContent,
      manualWpm: document.querySelector('#manual-wpm').value,
      adaptedWpm: document.querySelector('#adapted-wpm').textContent,
      explanation: document.querySelector('#pace-explanation').textContent,
      word: document.querySelector('#current-word').textContent,
      wordCount: document.querySelector('#word-count').textContent,
      live: document.body.dataset.signalLive,
    }));
    samples.push({ elapsedSeconds: (Date.now() - start) / 1000, ...sample });
    console.log(JSON.stringify(samples.at(-1)));
    if (second === 32) await page.locator('#manual-wpm').evaluate((el) => { el.value = '220'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    if ([20, 40, 62].includes(second)) await page.screenshot({ path: path.join(output, `${second}-live.png`), fullPage: true });
    await page.waitForTimeout(2000);
  }
  await page.screenshot({ path: path.join(output, '99-final.png'), fullPage: true });
  const video = page.video();
  await context.close();
  const recordedPath = await video.path();
  await browser.close();
  const demoPath = path.join(output, 'paceframe-demo.webm');
  fs.copyFileSync(recordedPath, demoPath);
  const successfulPackets = samples.some((s) => Number(s.packets) > 100);
  const realBreathing = samples.some((s) => Number.isFinite(Number(s.breathing)) && Number(s.breathing) > 0);
  const liveAdaptation = samples.some((s) => s.live === 'true' && Number(s.adaptedWpm) > 0 && /br\/min/.test(s.baseline));
  const readerAdvanced = samples.some((s) => !/^1 \//.test(s.wordCount) && !/^0 \//.test(s.wordCount));
  const checks = { successfulPackets, realBreathing, liveAdaptation, readerAdvanced };
  const result = { samples, consoleMessages, videoPath: 'paceframe-demo.webm', ...checks };
  fs.writeFileSync(path.join(output, 'run.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ videoPath: demoPath, ...checks, consoleMessages }, null, 2));
  if (!Object.values(checks).every(Boolean)) process.exitCode = 1;
})().catch((error) => { console.error(error); process.exit(1); });
