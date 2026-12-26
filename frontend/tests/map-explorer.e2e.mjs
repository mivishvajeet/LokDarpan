import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

// Resolve from this test file, not process.cwd(): npm --prefix runs scripts
// with the package directory as cwd, so appending 'frontend' breaks the cwd.
const frontendDir = resolve(fileURLToPath(new URL('..', import.meta.url)));
const baseUrl = 'http://127.0.0.1:4173';

// Reuse the Node executable that launched this test, and invoke npm through
// its absolute path. This avoids PATH differences in GitHub Actions runners.
const npmCli = process.env.npm_execpath;
if (!npmCli) {
  throw new Error('npm_execpath is unavailable; run this test through "npm run test:e2e".');
}

const server = spawn(
  process.execPath,
  [npmCli, 'run', 'preview', '--', '--host', '127.0.0.1', '--port', '4173', '--strictPort'],
  { cwd: frontendDir, stdio: 'inherit' }
);

let browser;
let serverError;
server.on('error', (error) => {
  serverError = error;
});

const waitForServer = async () => {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (serverError) throw new Error(`Vite preview failed to start: ${serverError.message}`);
    if (server.exitCode !== null) throw new Error(`Vite preview exited with code ${server.exitCode}`);
    try {
      const response = await fetch(baseUrl);
      if (response.ok) return;
    } catch {
      // The preview server is still starting.
    }
    await delay(500);
  }
  throw new Error('Vite preview did not become ready within 60 seconds');
};

try {
  await waitForServer();
  browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=swiftshader', '--enable-webgl'],
  });

  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  // Keep the test deterministic and independent of external basemap/font hosts.
  await page.route('**/*', (route) => {
    const requestUrl = new URL(route.request().url());
    if (requestUrl.origin !== baseUrl) return route.abort();
    return route.continue();
  });

  await page.goto(`${baseUrl}/?tab=map&year=2024&layer=party`, { waitUntil: 'domcontentloaded' });
  await page.getByText('Loading SattaGraph Maharashtra Atlas (1960–2026)…').waitFor({
    state: 'detached',
    timeout: 60_000,
  });

  // Open a constituency through the real mobile search flow.
  await page.getByRole('button', { name: 'Toggle search' }).click();
  await page.getByRole('textbox', { name: 'Mobile global search' }).fill('Akkalkuwa');
  await page.getByRole('button', { name: /Akkalkuwa \\(AC 1\\)/ }).click();

  const drawer = page.locator('aside[aria-label="Details for Akkalkuwa"]');
  await drawer.waitFor({ state: 'visible', timeout: 15_000 });
  await page.waitForFunction(() => new URL(window.location.href).searchParams.get('seat') === '2009+_001');

  const mobileRect = await drawer.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  });
  assert.equal(Math.round(mobileRect.width), 390, 'mobile drawer should use the viewport width');
  assert.ok(mobileRect.y >= 72 && mobileRect.y < 150, 'mobile drawer should leave a visible map strip above it');
  assert.ok(mobileRect.height > 600, 'mobile drawer should occupy the remaining viewport height');

  // Closing the drawer clears the deep link; browser Back restores it.
  await page.getByRole('button', { name: 'Close constituency drawer' }).click();
  await drawer.waitFor({ state: 'detached' });
  await page.waitForFunction(() => !new URL(window.location.href).searchParams.has('seat'));
  await page.goBack();
  await drawer.waitFor({ state: 'visible' });
  await page.waitForFunction(() => new URL(window.location.href).searchParams.get('seat') === '2009+_001');

  // Desktop retains the conventional right-side inspector dimensions.
  await page.setViewportSize({ width: 1440, height: 900 });
  const desktopRect = await drawer.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  });
  assert.equal(Math.round(desktopRect.width), 460, 'desktop drawer should remain 460px wide');
  assert.equal(Math.round(desktopRect.x), 980, 'desktop drawer should remain aligned to the right edge');
  assert.equal(Math.round(desktopRect.y), 56, 'desktop drawer should start below the site header');

  assert.deepEqual(pageErrors, [], 'browser page should not emit uncaught JavaScript errors');
  console.log('Map Explorer browser smoke tests passed: mobile drawer, URL selection, Back navigation, desktop layout.');
} finally {
  if (browser) await browser.close();
  if (server.exitCode === null) server.kill('SIGTERM');
}
