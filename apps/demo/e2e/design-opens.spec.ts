import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const DESIGN_URL = pathToFileURL(resolve('../../design/index.html')).href;
const REACT_FILE = /^https:\/\/cdn\.jsdelivr\.net\/npm\/(react|react-dom)@18\.3\.1\/umd\/((?:react|react-dom)\.production\.min\.js)$/;
const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

async function openDesign(page: Page) {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(String(error)));
  await page.route(/^https?:/, async (route) => {
    const url = route.request().url();
    const react = REACT_FILE.exec(url);
    if (react) {
      const body = readFileSync(resolve('node_modules', react[1]!, 'umd', react[2]!));
      await route.fulfill({ body, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } });
      return;
    }
    if (!FONTS.test(url)) problems.push(`asks for ${url}`);
    await route.abort();
  });
  await page.goto(DESIGN_URL);
  return { app: page.frameLocator('#app'), problems };
}

test('the design opens from the folder and starts with an empty chat', async ({ page }) => {
  const { app, problems } = await openDesign(page);
  await expect(app.locator('#message')).toBeVisible();
  await page.locator('#open').selectOption('board');
  await expect(app.locator('.panel')).toContainText('Order page');
  await page.locator('#open').selectOption('all');
  await expect(app.locator('.farea li')).toHaveCount(238);
  const sideways = await app.locator('.fbody').evaluate((node) => node.scrollWidth - node.clientWidth);
  expect(sideways).toBe(0);
  expect(problems).toEqual([]);
});

test('nobody can type on the sign-in page of the design', async ({ page }) => {
  const { app, problems } = await openDesign(page);
  await page.locator('#open').selectOption('signin');
  await expect(app.locator('.pnote')).toContainText('This is a design example');
  const inputs = app.locator('.platform input');
  expect(await inputs.count()).toBeGreaterThan(0);
  await expect(app.locator('.platform input:not([readonly])')).toHaveCount(0);
  expect(problems).toEqual([]);
});
