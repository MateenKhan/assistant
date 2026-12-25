import { expect, test, type Locator, type Page } from '@playwright/test';

const EXAMPLES = { products: 0, shelf: 1, check: 2, resize: 3 } as const;

async function open(page: Page, example: keyof typeof EXAMPLES, address = ''): Promise<void> {
  await page.goto(`/cards${address}`);
  await page.getByTestId(`assistant-panel-empty-example-${EXAMPLES[example]}`).click();
  await expect(page.locator('article.assistant-card').first()).toBeVisible();
}

const luminance = (colour: readonly number[]): number => {
  const [r = 0, g = 0, b = 0] = colour.map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

async function contrast(element: Locator): Promise<number> {
  const [ink, ground] = await element.evaluate((target) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const brush = canvas.getContext('2d', { willReadFrequently: true })!;
    const paint = (colour: string): number[] => {
      brush.fillStyle = colour;
      brush.fillRect(0, 0, 1, 1);
      return Array.from(brush.getImageData(0, 0, 1, 1).data.slice(0, 3), (part) => part / 255);
    };
    let ground = [1, 1, 1];
    for (const parent of (function* up(at: Element | null): Generator<Element> {
      const chain: Element[] = [];
      for (; at; at = at.parentElement) chain.unshift(at);
      yield* chain;
    })(target)) {
      const fill = getComputedStyle(parent).backgroundColor;
      if (fill !== 'rgba(0, 0, 0, 0)' && fill !== 'transparent') ground = paint(fill);
    }
    return [paint(getComputedStyle(target).color), ground];
  });
  const [light, dark] = [luminance(ink!), luminance(ground!)].sort((a, b) => b - a) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

async function sticksOut(page: Page): Promise<string[]> {
  return page.getByTestId('cards-messages').evaluate((list) => {
    const edge = list.getBoundingClientRect();
    return Array.from(list.querySelectorAll<HTMLElement>('*'))
      .filter((element) => {
        const box = element.getBoundingClientRect();
        const hidden = element.closest('[role="tooltip"]') !== null;
        return !hidden && box.width > 0 && (box.right > edge.right + 0.5 || box.left < edge.left - 0.5);
      })
      .map((element) => element.getAttribute('data-testid') ?? element.className.toString());
  });
}

test('a product card shows its picture, price and facts under the answer', async ({ page }) => {
  await open(page, 'products');
  const card = page.getByTestId('card-kitchen-base');
  await card.scrollIntoViewIfNeeded();
  await expect(card.getByTestId('card-kitchen-base-title')).toHaveText('Kitchen base run in sage green');
  await expect(card.getByTestId('card-kitchen-base-price')).toContainText('₹1,25,000');
  await expect(card.getByTestId('card-kitchen-base-facts')).toContainText('120 in');
  await expect.poll(() => card.locator('img').evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
  const answer = page.getByTestId('assistant-message').last();
  const text = await answer.locator('.assistant-md').boundingBox();
  const cards = await answer.getByTestId('message-cards').boundingBox();
  expect(cards!.y).toBeGreaterThanOrEqual(text!.y + text!.height);
});

test('the grid uses the width: cards side by side on a desktop, one under another on a phone', async ({ page }, info) => {
  await open(page, 'products');
  const [first, second] = await Promise.all(['sliding-wardrobe', 'study-table'].map((id) => page.getByTestId(`card-${id}`).boundingBox()));
  if (info.project.name === 'phone') expect(second!.y).toBeGreaterThanOrEqual(first!.y + first!.height);
  else {
    expect(second!.y).toBeCloseTo(first!.y, 0);
    expect(second!.height).toBeCloseTo(first!.height, 0);
  }
});

test('placing an object answers on the card, and Undo brings the button back', async ({ page }) => {
  await open(page, 'products');
  await page.getByTestId('card-study-table-place').click();
  await expect(page.getByTestId('card-study-table')).toHaveAttribute('aria-busy', 'true');
  await expect(page.getByTestId('card-study-table-status')).toHaveText('Placed in your room.');
  await expect(page.getByTestId('card-study-table-place')).toHaveCount(0);
  await page.getByTestId('card-study-table-take-back').click();
  await expect(page.getByTestId('card-study-table-status')).toHaveText('Taken back.');
  await expect(page.getByTestId('card-study-table-place')).toBeVisible();
});

test('a change waits for the tick, and the keyboard alone can confirm it', async ({ page }) => {
  await open(page, 'resize');
  const changes = page.getByTestId('card-resize-changes');
  await expect(changes.locator('del').first()).toHaveText('60 in');
  await expect(changes.locator('ins').first()).toHaveText('72 in');
  await expect(page.getByTestId('card-resize-status')).toHaveText('');
  await page.getByTestId('card-resize-confirm').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('card-resize-status')).toHaveText('The wardrobe is now 72 inches wide.');
  await expect(page.getByTestId('card-resize')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('card-resize-undo-change')).toBeFocused();
});

test('a guide card has the steps for the device, and asks which one when there are two', async ({ page }, info) => {
  await open(page, 'shelf');
  const steps = page.getByTestId('card-add-shelf-steps');
  await expect(steps).toBeHidden();
  await page.getByTestId('card-add-shelf-fold').click();
  await expect(steps).toBeVisible();
  await expect(steps.locator('li')).toHaveCount(info.project.name === 'phone' ? 2 : 3);
  await expect(steps.locator('li').first()).toHaveText(info.project.name === 'phone' ? /^Tap/ : /^Click/);
  await page.getByTestId('card-add-shelf-show').click();
  await page.getByTestId('card-add-shelf-choice-open-hall').click();
  await expect(page.getByTestId('card-add-shelf-status')).toHaveText('Opened the Hall wardrobe. Look for the plus.');
  await expect(page.getByTestId('card-add-shelf-choices')).toHaveCount(0);
});

test('a card button can ask the next question', async ({ page }) => {
  await open(page, 'products');
  await page.getByTestId('card-sliding-wardrobe-ask').click();
  await expect(page.getByTestId('user-message').last()).toContainText('How deep should a sliding wardrobe be?');
});

test('cards follow the language file, also from right to left', async ({ page }) => {
  await open(page, 'products', '?lang=hi');
  await expect(page.getByTestId('card-sliding-wardrobe-title')).toHaveText('शीशे वाली स्लाइडिंग अलमारी');
  await expect(page.getByTestId('card-sliding-wardrobe-place')).toHaveAttribute('aria-label', 'मेरे कमरे में लगाएँ: शीशे वाली स्लाइडिंग अलमारी');
  await open(page, 'products', '?lang=ur');
  const card = page.getByTestId('card-study-table');
  await expect(card.getByTestId('card-study-table-title')).toHaveText('دراز والی پڑھائی کی میز');
  await expect(page.getByTestId('card-kitchen-base-price')).toContainText('1,25,000');
  const [frame, title, button] = await Promise.all([card, card.getByTestId('card-study-table-title').locator('bdi'), card.getByTestId('card-study-table-place')].map((part) => part.boundingBox()));
  expect(frame!.x + frame!.width - (title!.x + title!.width)).toBeLessThan(24);
  expect(button!.x - frame!.x).toBeLessThan(24);
});

for (const theme of ['light', 'dark'] as const) {
  test(`every button on a card is icon-only, large enough and easy to see in the ${theme} theme`, async ({ page }, info) => {
    const least = info.project.name === 'phone' ? 44 : 36;
    for (const example of ['products', 'resize'] as const) {
      await open(page, example, `?theme=${theme}`);
      const buttons = page.locator('.assistant-card-actions :is(button, a)');
      expect(await buttons.count()).toBeGreaterThan(1);
      for (const button of await buttons.all()) {
        const id = await button.getAttribute('data-testid');
        expect(await button.getAttribute('aria-label'), String(id)).toMatch(/\S: \S/);
        expect((await button.innerText()).trim(), String(id)).toBe('');
        const box = await button.boundingBox();
        expect(Math.min(box!.width, box!.height), String(id)).toBeGreaterThanOrEqual(least);
        expect(await contrast(button), String(id)).toBeGreaterThanOrEqual(3);
      }
    }
  });

  test(`the words on a card can be read in the ${theme} theme`, async ({ page }) => {
    for (const example of ['products', 'check', 'resize'] as const) {
      await open(page, example, `?theme=${theme}`);
      const words = page.locator('.assistant-card :is(.assistant-card-tag, .assistant-card-title, .assistant-card-text, .assistant-card-per, .assistant-card-was, dt, dd, del, ins)');
      expect(await words.count()).toBeGreaterThan(4);
      for (const word of await words.all()) expect(await contrast(word), await word.innerText()).toBeGreaterThanOrEqual(4.5);
    }
  });
}

test('cards never stick out of the chat, in any language, at any width', async ({ page }) => {
  for (const width of [320, 412, 768]) {
    await page.setViewportSize({ width, height: 800 });
    for (const [example, language] of [['products', 'en'], ['products', 'hi'], ['products', 'ur'], ['check', 'hi'], ['resize', 'hi']] as const) {
      await open(page, example, `?lang=${language}`);
      expect(await sticksOut(page), `${example} ${language} ${width}`).toEqual([]);
      expect(await page.getByTestId('cards-messages').evaluate((list) => list.scrollWidth - list.clientWidth)).toBeLessThanOrEqual(0);
    }
  }
});

test('the buttons under the last answer are whole, not cut by the end of the list', async ({ page }) => {
  await page.goto('/chat-window?theme=light');
  const list = page.getByTestId('chat-window-messages');
  await expect(list).toBeVisible();
  const row = page.getByTestId('message-actions').last();
  await expect(row).toBeVisible();
  const covered = await row.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const spots = [0.1, 0.5, 0.9].map((part) => [box.left + 14, box.top + box.height * part] as const);
    return spots.map(([x, y]) => element.contains(document.elementFromPoint(x, y)));
  });
  expect(covered).toEqual([true, true, true]);
});

test('the whole chat follows the language, and turns round for a language read from the right', async ({ page }) => {
  await page.goto('/cards?lang=hi');
  const chat = page.getByTestId('assistant-panel');
  await expect(chat).toHaveAttribute('lang', 'hi');
  await expect(page.getByTestId('assistant-panel-composer-input')).toHaveAttribute('placeholder', 'कुछ भी पूछें');
  await expect(page.getByTestId('assistant-panel-composer-send')).toHaveAttribute('aria-label', 'भेजें');
  await expect(page.getByTestId('assistant-panel-empty-line')).toHaveText('आप क्या जानना चाहते हैं?');
  await page.goto('/cards?lang=ur');
  await expect(chat).toHaveAttribute('dir', 'rtl');
  await expect(page.getByTestId('assistant-panel-composer-input')).toHaveAttribute('placeholder', 'کچھ بھی پوچھیں');
  const middle = async (id: string): Promise<number> => {
    const box = await page.getByTestId(id).boundingBox();
    return box!.x + box!.width / 2;
  };
  expect(await middle('assistant-panel-composer-send')).toBeLessThan((await middle('assistant-panel')) - 50);
  await page.getByTestId('assistant-panel-empty-example-0').click();
  await expect(page.locator('article.assistant-card').first()).toBeVisible();
  const [question, list] = await Promise.all([page.locator('.assistant-question-box').first().boundingBox(), page.getByTestId('cards-messages').boundingBox()]);
  expect(question!.x - list!.x).toBeLessThan(list!.x + list!.width - (question!.x + question!.width));
  expect(await sticksOut(page)).toEqual([]);
});

test('a language picked from the list changes the chat and keeps what is typed', async ({ page }) => {
  await page.goto('/cards');
  const field = page.getByTestId('assistant-panel-composer-input');
  await field.fill('half a question');
  await page.getByTestId('cards-language-input').focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('assistant-panel-composer-send')).toHaveAttribute('aria-label', 'भेजें');
  await expect(field).toHaveValue('half a question');
});

test('mixed languages stay in the right order when the chat is read from the right', async ({ page }) => {
  await page.goto('/changes?lang=ur');
  const values = page.locator('.assistant-change-values').first();
  await expect(values).toHaveText('1800 mm → 2400 mm');
  const [before, arrow, after] = await Promise.all(['.assistant-change-before', '.assistant-arrow', '.assistant-change-after'].map((part) => values.locator(part).boundingBox()));
  expect(before!.x).toBeGreaterThan(arrow!.x);
  expect(arrow!.x).toBeGreaterThan(after!.x);
  expect(before!.width).toBeGreaterThan(40);
  await open(page, 'shelf', '?lang=ur');
  const places = await page.getByTestId('card-add-shelf-trail').locator('bdi').evaluateAll((all) => all.map((place) => place.getBoundingClientRect().x));
  expect(places.length).toBeGreaterThan(1);
  expect([...places].sort((a, b) => b - a)).toEqual(places);
});

test('no page of the chat sticks out sideways in Hindi or when read from the right', async ({ page }) => {
  for (const width of [320, 768]) {
    await page.setViewportSize({ width, height: 800 });
    for (const language of ['hi', 'ur']) {
      for (const path of ['/chat-window', '/settings', '/changes']) {
        await page.goto(`${path}?lang=${language}`);
        await expect(page.locator(`[lang="${language}"]`).first()).toBeVisible();
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(over, `${path} ${language} ${width}`).toBeLessThanOrEqual(0);
      }
    }
  }
});
