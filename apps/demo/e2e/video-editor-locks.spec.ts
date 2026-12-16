import { expect, type Locator, type Page, test, type TestInfo } from '@playwright/test';
import { isPhone, openEditor, toolButton } from './video-editor-page';

type PaidFeature = {
  readonly gate: string;
  readonly reach: (page: Page) => Promise<void>;
  readonly control: (page: Page, info: TestInfo) => Locator;
};

const nothingToOpen = async (): Promise<void> => undefined;

const PAID_FEATURES: readonly PaidFeature[] = [
  {
    gate: 'film-hfr-export',
    reach: async (page) => page.getByTestId('animate-export').click(),
    control: (page) => page.getByTestId('animate-export-fps-60'),
  },
  { gate: 'film-event-list', reach: nothingToOpen, control: (page, info) => toolButton(page, info, 'event-list') },
  { gate: 'film-music-maker', reach: nothingToOpen, control: (page, info) => toolButton(page, info, 'composer') },
];

function lockOf(control: Locator): Locator {
  return control.locator('xpath=ancestor-or-self::*[@data-locked="true"][1]').or(control.locator('[data-testid$="-lock"]'));
}

type LockedLink = { readonly url: string; readonly hiddenText: string };

async function lockedLink(page: Page): Promise<LockedLink> {
  const host = page.getByTestId('video-editor-page');
  return { url: (await host.getAttribute('data-locked-url')) ?? '', hiddenText: (await host.getAttribute('data-locked-words')) ?? '' };
}

async function explanationLink(page: Page, info: TestInfo, control: Locator, locked: LockedLink): Promise<Locator> {
  if (isPhone(info)) {
    await control.tap();
    const card = page.getByRole('dialog', { name: 'Locked feature' });
    await expect(card, 'a tap on a locked feature opens its card').toBeVisible();
    return card.getByRole('link');
  }
  await control.hover();
  const tip = page.getByRole('tooltip').filter({ hasText: locked.hiddenText });
  await expect(tip, 'hovering a locked feature shows why').toBeVisible();
  return tip.getByRole('link');
}

for (const feature of PAID_FEATURES) {
  test(`on the default plan ${feature.gate} shows its lock, and its words link to the locked-feature page with nothing added`, async ({ page }, info) => {
    await openEditor(page);
    await feature.reach(page);
    const control = feature.control(page, info);
    await expect(control, `SETUP: the editor shows a control for ${feature.gate}`).toBeVisible();
    await expect(lockOf(control), `${feature.gate} shows a lock`).not.toHaveCount(0);
    const locked = await lockedLink(page);
    expect(locked.url, 'SETUP: the page names the package link').not.toBe('');
    const link = await explanationLink(page, info, control, locked);
    await expect(link, 'the explanation carries one link').toHaveCount(1);
    await expect(link).toContainText(locked.hiddenText);
    expect(await link.getAttribute('href'), 'the link is exactly the locked-feature page, with nothing about the user added').toBe(locked.url);
  });

  test(`with the open plan ${feature.gate} shows no lock and opens`, async ({ page }, info) => {
    await openEditor(page, 'open');
    await feature.reach(page);
    const control = feature.control(page, info);
    await expect(control, `SETUP: the editor shows a control for ${feature.gate}`).toBeVisible();
    await expect(lockOf(control), `${feature.gate} is not locked`).toHaveCount(0);
    await expect(control).not.toHaveAttribute('aria-disabled', 'true');
    await control.click();
    await expect(page.getByRole('dialog', { name: 'Locked feature' }), 'no lock card opens').toHaveCount(0);
    await expect(control, `${feature.gate} opens: it reads as pressed`).toHaveAttribute('aria-pressed', 'true');
  });
}
