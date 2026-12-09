import { expect, test, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const MEDIA = 'https://media.test';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, PUT', 'Access-Control-Allow-Headers': 'content-type' };

/** A stand-in for the admin API and the storage bucket, kept in memory. */
async function fakeBackend(page: Page) {
  const files = new Map<string, Buffer>();
  const media = new Map<string, { display: string; master: string }>();
  const state = { tile: null as Record<string, unknown> | null, live: null as Record<string, unknown> | null,
    publishRequest: null as Record<string, unknown> | null, signedIn: false };
  const withMedia = (tile: Record<string, unknown>, field: 'display' | 'both') => ({
    ...tile,
    media: Object.fromEntries((tile.photos as string[]).map((id) =>
      [id, field === 'both' ? media.get(id) : media.get(id)!.display])),
  });

  await page.route(`${MEDIA}/**`, async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (req.method() === 'PUT') {
      expect(req.headers()['content-type']).toBe('image/jpeg');
      files.set(path, req.postDataBuffer()!);
      return route.fulfill({ status: 200, headers: cors });
    }
    return route.fulfill({ contentType: 'image/jpeg', headers: cors, body: files.get(path) });
  });
  await page.route('**/api/admin?**', (route) => {
    const action = new URL(route.request().url()).searchParams.get('action');
    if (action === 'signin') {
      expect(route.request().headers()['x-admin-request']).toBe('1');
      state.signedIn = true;
    }
    return route.fulfill({ json: { user: state.signedIn ? { username: 'staff', name: 'Showroom Staff' } : null } });
  });
  await page.route('**/api/tiles?**', async (route) => {
    const req = route.request();
    const query = new URL(req.url()).searchParams;
    switch (query.get('action')) {
      case 'staff': return route.fulfill({ json: state.tile ? [withMedia(state.tile, 'both')] : [] });
      case 'photo-start': {
        const { width, height, from } = req.postDataJSON();
        expect(width).toBeLessThanOrEqual(1600);
        expect(height).toBeGreaterThan(0);
        const id = `photo-${media.size + 1}`;
        const master = from ? media.get(from)!.master : `${MEDIA}/tiles/${id}/master.jpg`;
        media.set(id, { display: `${MEDIA}/tiles/${id}/display.jpg`, master });
        const upload: Record<string, string> = { display: `${MEDIA}/tiles/${id}/display.jpg?X-Amz-Signature=test` };
        if (!from) upload.master = `${MEDIA}/tiles/${id}/master.jpg?X-Amz-Signature=test`;
        return route.fulfill({ status: 201, json: { id, upload } });
      }
      case 'photo-finish': {
        const { id } = req.postDataJSON();
        const display = files.get(`/tiles/${id}/display.jpg`);
        expect(display?.length).toBeLessThanOrEqual(650000);
        return route.fulfill({ json: { id, ...media.get(id) } });
      }
      case 'save': {
        const data = req.postDataJSON();
        state.tile = { ...data, id: 'tile-1', version: 1, locked: data.publish, archived: false };
        if (data.publish) { state.live = state.tile; state.publishRequest = data; }
        return route.fulfill({ json: withMedia(state.tile, 'both') });
      }
      case 'catalogue': return route.fulfill({ json: state.live ? [withMedia(state.live, 'display')] : [] });
      default: return route.fulfill({ status: 404, json: {} });
    }
  });
  return { files, state };
}

test('staff sign in, upload photos to storage and publish an SKU for customers to view', async ({ page }, testInfo) => {
  if (testInfo.project.name === 'phone') await page.setViewportSize({ width: 360, height: 780 });
  const { files, state } = await fakeBackend(page);
  await page.goto('/admin/tiles');
  await page.getByLabel('Username').fill('staff');
  await page.getByLabel('Password').fill('test-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Showroom Staff')).toBeVisible();
  await page.getByLabel('SKU ID').fill('IVORY-123');
  await page.getByLabel('Area').selectOption('living-room');
  await page.getByLabel('Category').selectOption('floor');
  await page.getByLabel('Add photos').setInputFiles([1, 2].map((n) =>
    fileURLToPath(new URL(`../../src/assets/_temp/home/hero-floor-${n}.jpg`, import.meta.url))));
  await expect(page.getByRole('radio', { name: 'Main photo' })).toHaveCount(2);
  expect([...files.keys()].sort()).toEqual([
    '/tiles/photo-1/display.jpg', '/tiles/photo-1/master.jpg', '/tiles/photo-2/display.jpg', '/tiles/photo-2/master.jpg',
  ]);
  await page.getByRole('radio', { name: 'Main photo' }).nth(1).check();
  await page.getByRole('button', { name: 'Crop', exact: true }).nth(1).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('slider', { name: 'Left' }).press('ArrowRight');
  await page.getByRole('button', { name: 'Apply crop' }).click();
  await expect(page.getByRole('status')).toHaveText('Crop applied. Save or publish to keep it.');
  expect(files.has('/tiles/photo-3/display.jpg')).toBe(true);
  expect(files.has('/tiles/photo-3/master.jpg')).toBe(false);
  await page.getByText('Size and finish combinations').click();
  await page.getByRole('button', { name: 'Add combination' }).click();
  await page.getByLabel('Size (mm)').fill('600x1200');
  await page.getByRole('combobox', { name: 'Finish', exact: true }).selectOption('matt');
  await page.getByRole('combobox', { name: 'Photo', exact: true }).selectOption('photo-1');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByRole('status')).toHaveText('Draft saved.');
  expect(state.live).toBeNull();
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Published. This SKU is live.');
  await expect(page.getByLabel('SKU ID')).toHaveAttribute('readonly', '');
  expect(state.publishRequest).toMatchObject({
    photos: ['photo-1', 'photo-3'], cover: 'photo-3', combinations: [{ size: '600x1200', finish: 'matt', photo: 'photo-1' }],
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.goto('/tiles/floor');
  await page.getByRole('link', { name: /IVORY-123/ }).click();
  await expect(page.getByRole('heading', { name: 'IVORY-123' })).toBeVisible();
  const image = page.getByRole('img', { name: 'Tile IVORY-123' });
  await expect(image).toHaveAttribute('src', `${MEDIA}/tiles/photo-3/display.jpg`);
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await page.getByLabel('Size and finish').selectOption('0');
  await expect(image).toHaveAttribute('src', `${MEDIA}/tiles/photo-1/display.jpg`);
});

test('the old staff address leads to the admin panel', async ({ page }) => {
  await page.route('**/api/admin?**', (route) => route.fulfill({ json: { user: null } }));
  await page.goto('/staff/tiles');
  await expect(page).toHaveURL(/\/admin\/tiles$/);
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});
