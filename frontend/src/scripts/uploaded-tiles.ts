import { spaces } from '@/config/site';
import { tileCategories, tileFinishes } from '@/config/catalogue';
import { tileDetailsUrl, tilePhotoUrl, tileRequest, type UploadedTile } from '@/lib/tile-uploads';

function description(tile: UploadedTile) {
  const area = spaces.find(({ slug }) => slug === tile.area)?.name;
  const category = tileCategories.find(({ value }) => value === tile.category)?.label;
  return [area, category].filter(Boolean).join(' · ');
}

function cover(photo: string, alt: string) {
  const image = document.createElement('img');
  image.src = tilePhotoUrl(photo);
  image.alt = alt;
  image.loading = 'lazy';
  return image;
}

function card(tile: UploadedTile) {
  const link = document.createElement('a');
  link.className = 'uploaded-card';
  link.href = tileDetailsUrl(tile.sku);
  if (tile.cover) link.append(cover(tile.cover, ''));
  const name = document.createElement('strong');
  name.textContent = tile.sku;
  const meta = document.createElement('small');
  meta.textContent = description(tile);
  link.append(name, meta);
  return link;
}

function showcase(tile: UploadedTile, contact: string) {
  const detail = document.createElement('article');
  detail.className = 'uploaded-showcase';
  const image = cover(tile.cover ?? tile.photos[0], `Tile ${tile.sku}`);
  image.loading = 'eager';
  const gallery = document.createElement('div');
  gallery.className = 'uploaded-photo-options';
  const buttons = new Map<string, HTMLButtonElement>();
  const showPhoto = (id: string) => {
    image.src = tilePhotoUrl(id);
    for (const [photo, button] of buttons) button.setAttribute('aria-pressed', String(photo === id));
  };
  tile.photos.forEach((id, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', `View photo ${index + 1}`);
    button.append(cover(id, ''));
    button.addEventListener('click', () => showPhoto(id));
    buttons.set(id, button);
    gallery.append(button);
  });
  if (tile.cover) showPhoto(tile.cover);
  detail.append(image);
  if (tile.photos.length > 1) detail.append(gallery);
  if (tile.combinations.length) {
    const select = document.createElement('select');
    select.setAttribute('aria-label', 'Size and finish');
    select.append(new Option('Choose a size and finish', ''));
    tile.combinations.forEach((combo, i) => {
      const finish = tileFinishes.find(({ value }) => value === combo.finish)?.label ?? combo.finish;
      select.append(new Option(`${combo.size.replace('x', ' × ')} mm · ${finish}`, String(i)));
    });
    select.addEventListener('change', () => {
      const combo = select.value === '' ? undefined : tile.combinations[Number(select.value)];
      const photo = combo?.photo ?? tile.cover;
      if (photo) showPhoto(photo);
    });
    detail.append(select);
  }
  const enquire = document.createElement('a');
  enquire.className = 'uploaded-enquire';
  enquire.href = contact;
  enquire.textContent = 'Enquire';
  enquire.dataset.enquire = '';
  enquire.dataset.item = JSON.stringify({ id: `sku:${tile.sku}`, name: tile.sku, code: tile.sku,
    kind: 'collection', href: tileDetailsUrl(tile.sku) });
  detail.append(enquire);
  return detail;
}

async function show(section: HTMLElement) {
  const standalone = section.hasAttribute('data-standalone');
  const params = new URLSearchParams(location.search);
  const sku = standalone ? params.get('sku') : null;
  const status = section.querySelector<HTMLElement>('[data-uploaded-status]')!;
  const grid = section.querySelector<HTMLElement>('[data-uploaded-grid]')!;
  const title = section.querySelector('h1, h2')!;
  try {
    const request = sku ? `catalogue&sku=${encodeURIComponent(sku)}` : 'catalogue';
    const tiles = await tileRequest<UploadedTile[]>(request);
    if (sku) {
      const [tile] = tiles;
      title.textContent = tile.sku;
      status.textContent = description(tile);
      grid.classList.remove('uploaded-grid');
      grid.append(showcase(tile, section.dataset.contact!));
      return;
    }
    const area = section.dataset.area ?? (standalone ? params.get('area') : null);
    const category = section.dataset.category ?? (standalone ? params.get('category') : null);
    const matched = tiles.filter((tile) => (!area || area === tile.area) && (!category || category === tile.category));
    if (standalone) status.textContent = matched.length ? '' : 'No tiles are available here yet.';
    if (!matched.length) return;
    const browse = section.querySelector<HTMLAnchorElement>('[data-uploaded-browse]');
    if (browse) {
      const filters = new URLSearchParams();
      if (area) filters.set('area', area);
      if (category) filters.set('category', category);
      if (filters.size) browse.search = filters.toString();
    }
    grid.append(...(standalone ? matched : matched.slice(0, 6)).map(card));
    section.hidden = false;
  } catch (error) {
    if (standalone) status.textContent = error instanceof Error ? error.message : 'The tile catalogue is unavailable.';
  }
}

document.querySelectorAll<HTMLElement>('[data-uploaded-tiles]').forEach((section) => void show(section));
