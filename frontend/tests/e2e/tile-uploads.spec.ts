import { expect, test } from '@playwright/test';
import { fileURLToPath } from 'node:url';

test('staff can prepare photos and publish an SKU for customers to view', async ({ page }, testInfo) => {
  if (testInfo.project.name === 'phone') await page.setViewportSize({ width: 360, height: 780 });
  const images = new Map<string, Buffer>();
  let tile: Record<string, unknown> | null = null;
  let live: Record<string, unknown> | null = null;
  let publishRequest: Record<string, unknown> | null = null;
  await page.route('**/api/tiles?**', async (route) => {
    const req = route.request();
    const query = new URL(req.url()).searchParams;
    switch (query.get('action')) {
      case 'session': return route.fulfill({ json: { staff: null } });
      case 'signin': return route.fulfill({ json: { staff: 'staff' } });
      case 'staff': return route.fulfill({ json: tile ? [tile] : [] });
      case 'upload': {
        const body = req.postDataBuffer()!;
        const form = await new Response(new Uint8Array(body), {
          headers: { 'Content-Type': req.headers()['content-type'] },
        }).formData();
        const display = form.get('display') as File;
        expect(display.type).toBe('image/jpeg');
        expect(display.size).toBeLessThanOrEqual(650000);
        const id = `photo-${images.size + 1}`;
        images.set(id, Buffer.from(await display.arrayBuffer()));
        return route.fulfill({ json: { id } });
      }
      case 'photo': return route.fulfill({ contentType: 'image/jpeg', body: images.get(query.get('id')!) });
      case 'save': {
        const data = req.postDataJSON();
        tile = { ...data, id: 'tile-1', version: 1, locked: data.publish, archived: false };
        if (data.publish) { live = tile; publishRequest = data; }
        return route.fulfill({ json: tile });
      }
      case 'catalogue': return route.fulfill({ json: live ? [live] : [] });
      default: return route.fulfill({ status: 404, json: {} });
    }
  });
  await page.goto('/staff/tiles');
  await page.getByLabel('Username').fill('staff');
  await page.getByLabel('Passcode').fill('test-passcode');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByLabel('SKU ID').fill('IVORY-123');
  await page.getByLabel('Area').selectOption('living-room');
  await page.getByLabel('Category').selectOption('floor');
  await page.getByLabel('Add photos').setInputFiles([1, 2].map((n) =>
    fileURLToPath(new URL(`../../src/assets/_temp/home/hero-floor-${n}.jpg`, import.meta.url))));
  await expect(page.getByRole('radio', { name: 'Main photo' })).toHaveCount(2);
  await page.getByRole('radio', { name: 'Main photo' }).nth(1).check();
  await page.getByRole('button', { name: 'Crop', exact: true }).nth(1).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('slider', { name: 'Left' }).press('ArrowRight');
  await page.getByRole('button', { name: 'Apply crop' }).click();
  await expect(page.getByRole('status')).toHaveText('Crop applied. Save or publish to keep it.');
  await page.getByText('Size and finish combinations').click();
  await page.getByRole('button', { name: 'Add combination' }).click();
  await page.getByLabel('Size (mm)').fill('600x1200');
  await page.getByRole('combobox', { name: 'Finish', exact: true }).selectOption('matt');
  await page.getByRole('combobox', { name: 'Photo', exact: true }).selectOption('photo-1');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByRole('status')).toHaveText('Draft saved.');
  expect(live).toBeNull();
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Published. This SKU is live.');
  await expect(page.getByLabel('SKU ID')).toHaveAttribute('readonly', '');
  expect(publishRequest).toMatchObject({ cover: 'photo-3', combinations: [{ size: '600x1200', finish: 'matt', photo: 'photo-1' }] });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.goto('/tiles/floor');
  await page.getByRole('link', { name: /IVORY-123/ }).click();
  await expect(page.getByRole('heading', { name: 'IVORY-123' })).toBeVisible();
  const image = page.getByRole('img', { name: 'Tile IVORY-123' });
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await page.getByLabel('Size and finish').selectOption('0');
  await expect(image).toHaveAttribute('src', /photo-1/);
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
});
