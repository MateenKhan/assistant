import { expect, type Locator, type Page, test, type TestInfo } from '@playwright/test';
import { EDITOR_ROOT, EDITOR_WAIT_MS, isPhone, openEditor, toolButton } from './video-editor-page';

type Plan = 'default' | 'open';

type PaidFeature = {
  readonly gate: string;
  readonly start?: (page: Page, plan: Plan) => Promise<void>;
  readonly reach: (page: Page) => Promise<void>;
  readonly control: (page: Page, info: TestInfo) => Locator;
  readonly inline?: boolean;
  readonly opens?: (page: Page, control: Locator) => Promise<void>;
};

const FREE_FILM_WORDS = 'Films up to 10 minutes';
const OPEN_FILM_WORDS = 'Films up to 60 minutes';

const nothingToOpen = async (): Promise<void> => undefined;

async function openComposer(page: Page, plan: Plan): Promise<void> {
  await page.goto(plan === 'open' ? '/music-composer?plan=open' : '/music-composer');
  await expect(page.locator(EDITOR_ROOT), 'the composer root is on the page').toHaveCount(1, { timeout: EDITOR_WAIT_MS });
  await expect(page.getByTestId('composer-page'), 'the composer page renders').toBeVisible({ timeout: EDITOR_WAIT_MS });
}

const PAID_FEATURES: readonly PaidFeature[] = [
  {
    gate: 'film-hfr-export',
    reach: async (page) => page.getByTestId('animate-export').click(),
    control: (page) => page.getByTestId('animate-export-fps-60'),
  },
  { gate: 'film-event-list', reach: nothingToOpen, control: (page, info) => toolButton(page, info, 'event-list') },
  { gate: 'film-music-maker', reach: nothingToOpen, control: (page, info) => toolButton(page, info, 'composer') },
  {
    gate: 'film-music-maker on the music composer page',
    start: openComposer,
    reach: nothingToOpen,
    control: (page, info) => toolButton(page, info, 'composer'),
    opens: async (page) => {
      await expect(page.getByTestId('composer-pads'), 'the open plan shows the groove pad').toBeVisible({ timeout: EDITOR_WAIT_MS });
      await expect(page.getByTestId('composer-pads-locked'), 'no locked groove pad with the open plan').toHaveCount(0);
    },
  },
  {
    gate: 'film-over-10-minutes',
    reach: async (page) => page.getByTestId('animate-export').click(),
    control: (page) => page.getByTestId('animate-export-limit'),
    inline: true,
    opens: async (_page, control) => {
      await expect(control, 'the open plan allows films past 10 minutes').toContainText(OPEN_FILM_WORDS);
      await expect(control).not.toContainText(FREE_FILM_WORDS);
    },
  },
];

function lockHost(control: Locator): Locator {
  return control.locator('xpath=ancestor-or-self::*[@data-locked="true"][1]');
}

function lockOf(control: Locator): Locator {
  return lockHost(control).or(control.locator('[data-testid$="-lock"]'));
}

type LockedLink = { readonly url: string; readonly hiddenText: string };

async function lockedLink(page: Page): Promise<LockedLink> {
  const host = page.locator('[data-locked-url]');
  return { url: (await host.getAttribute('data-locked-url')) ?? '', hiddenText: (await host.getAttribute('data-locked-words')) ?? '' };
}

async function explanationLink(page: Page, info: TestInfo, feature: PaidFeature, control: Locator, locked: LockedLink): Promise<Locator> {
  if (feature.inline) {
    await expect(control, 'the length limit names the free length').toContainText(FREE_FILM_WORDS);
    await expect(control, 'the length limit shows the locked words where the length is set').toContainText(locked.hiddenText);
    return control.getByRole('link');
  }
  if (isPhone(info)) {
    await lockHost(control).tap();
    const card = page.getByRole('dialog', { name: 'Locked feature' });
    await expect(card, 'a tap on a locked feature opens its card').toBeVisible();
    return card.getByRole('link');
  }
  await control.hover();
  const tip = page.getByRole('tooltip').filter({ hasText: locked.hiddenText });
  await expect(tip, 'hovering a locked feature shows why').toBeVisible();
  const link = tip.getByRole('link');
  await link.hover();
  await expect(tip, 'the card stays open while the pointer moves onto it').toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tip, 'Escape closes the card').toHaveCount(0);
  await control.focus();
  await expect(tip, 'focusing a locked feature by keyboard opens the card').toBeVisible();
  await page.keyboard.press('Tab');
  await expect(link, 'the link in the card is reachable by keyboard').toBeFocused();
  return link;
}

for (const feature of PAID_FEATURES) {
  test(`on the default plan ${feature.gate} shows its lock, and its words link to the locked-feature page with nothing added`, async ({ page }, info) => {
    await (feature.start ?? openEditor)(page, 'default');
    await feature.reach(page);
    const control = feature.control(page, info);
    await expect(control, `SETUP: the editor shows a control for ${feature.gate}`).toBeVisible();
    await expect(lockOf(control), `${feature.gate} shows a lock`).not.toHaveCount(0);
    const locked = await lockedLink(page);
    expect(locked.url, 'SETUP: the page names the package link').not.toBe('');
    const link = await explanationLink(page, info, feature, control, locked);
    await expect(link, 'the explanation carries one link').toHaveCount(1);
    await expect(link).toContainText(locked.hiddenText);
    expect(await link.getAttribute('href'), 'the link is exactly the locked-feature page, with nothing about the user added').toBe(locked.url);
  });

  test(`with the open plan ${feature.gate} shows no lock and opens`, async ({ page }, info) => {
    await (feature.start ?? openEditor)(page, 'open');
    await feature.reach(page);
    const control = feature.control(page, info);
    await expect(control, `SETUP: the editor shows a control for ${feature.gate}`).toBeVisible();
    await expect(lockOf(control), `${feature.gate} is not locked`).toHaveCount(0);
    await expect(control).not.toHaveAttribute('aria-disabled', 'true');
    if (feature.opens) {
      await feature.opens(page, control);
      return;
    }
    await control.click();
    await expect(page.getByRole('dialog', { name: 'Locked feature' }), 'no lock card opens').toHaveCount(0);
    await expect(control, `${feature.gate} opens: it reads as pressed`).toHaveAttribute('aria-pressed', 'true');
  });
}

test('on the default plan the music composer page shows the groove pad locked, with the words linking to the locked-feature page', async ({ page }, info) => {
  await openComposer(page, 'default');
  await expect(page.getByTestId('composer-pads'), 'the groove pad does not open on the default plan').toHaveCount(0);
  const control = page.getByTestId('composer-pads-locked-open');
  await expect(control, 'SETUP: the locked groove pad shows a control').toBeVisible();
  await expect(lockOf(control), 'the groove pad shows a lock').not.toHaveCount(0);
  const box = await control.boundingBox();
  if (isPhone(info)) expect(Math.min(box?.width ?? 0, box?.height ?? 0), 'the locked groove pad is a 44 px touch target').toBeGreaterThanOrEqual(44);
  const locked = await lockedLink(page);
  const link = await explanationLink(page, info, { gate: 'film-music-maker', reach: nothingToOpen, control: () => control }, control, locked);
  await expect(link, 'the explanation carries one link').toHaveCount(1);
  await expect(link).toContainText(locked.hiddenText);
  expect(await link.getAttribute('href'), 'the link is exactly the locked-feature page, with nothing about the user added').toBe(locked.url);
});
