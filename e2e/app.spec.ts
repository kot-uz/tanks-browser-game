import { expect, test, type Page } from '@playwright/test';

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

test('главное меню открывается без ошибок', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Танчики 2D' })).toBeVisible();
  await expect(page.getByText('Кампания', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('переключение языка', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await expect(page.getByText('Campaign', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'RU', exact: true }).click();
  await expect(page.getByText('Кампания', { exact: true })).toBeVisible();
});

test('бой кампании: победа даёт награды и открывает уровень 2', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/');
  await page.getByText('Кампания', { exact: true }).click();
  await page.getByRole('button', { name: 'В бой!' }).click();
  await page.getByRole('button', { name: 'Понятно' }).click();
  await expect(page.locator('canvas').first()).toBeVisible();
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const b = (
      window as unknown as {
        __battle: { enemiesKilled: number; config: { enemies: { total: number } } };
      }
    ).__battle;
    b.enemiesKilled = b.config.enemies.total;
  });
  await expect(page.getByText('Победа!')).toBeVisible({ timeout: 10_000 });
  await page.getByRole('button', { name: 'В ангар' }).click();
  await page.waitForTimeout(800);
  await page.goto('/');
  await page.getByText('Кампания', { exact: true }).click();
  await page.locator('.level-tile', { hasText: '2' }).first().click();
  await expect(page.getByRole('button', { name: 'В бой!' })).toBeEnabled();
  expect(errors).toEqual([]);
});

test('ангар и дерево исследований', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Ангар', { exact: true }).click();
  await expect(page.getByText('Характеристики')).toBeVisible();
  await page.goto('/');
  await page.getByText('Исследования', { exact: true }).click();
  await expect(page.locator('.tree-node').first()).toBeVisible();
  await page.getByRole('button', { name: 'Германия' }).click();
  await expect(page.locator('.tree-node', { hasText: 'Leichttraktor' })).toBeVisible();
});

test('редактор: непроходимая карта отклоняется, нормальная сохраняется', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Редактор карт', { exact: true }).click();
  const canvas = page.locator('.editor__canvas');
  await page.getByRole('button', { name: 'Бетон' }).click();
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 40 });
  await page.mouse.up();
  await page.getByRole('button', { name: 'Сохранить' }).click();
  await expect(page.getByText(/непроходима/)).toBeVisible();
  await page.getByRole('button', { name: 'Ластик' }).click();
  await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } });
  await page.locator('.text-input').fill('E2E');
  await page.getByRole('button', { name: 'Сохранить' }).click();
  await expect(page.locator('.map-row__name', { hasText: 'E2E' })).toBeVisible();
});

test('прогресс сохраняется после перезагрузки', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Настройки', { exact: true }).click();
  await page.getByText('Показывать FPS').click();
  await page.reload();
  await page.getByText('Настройки', { exact: true }).click();
  await expect(page.locator('.switch').nth(2)).toBeChecked();
});
