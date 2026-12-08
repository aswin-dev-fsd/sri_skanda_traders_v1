import { tilePhotoUrl, tileRequest, type StaffTile, type TileCombination } from '@/lib/tile-uploads';
import { compressTilePhoto } from './tile-photo';

const signout = document.querySelector<HTMLButtonElement>('[data-signout]')!;
const login = document.querySelector<HTMLFormElement>('[data-login]')!;
const workspace = document.querySelector<HTMLElement>('[data-workspace]')!;
const editor = document.querySelector<HTMLFormElement>('[data-editor]')!;
const sku = editor.elements.namedItem('sku') as HTMLInputElement;
const rows = document.querySelector<HTMLUListElement>('[data-rows]')!;
const empty = document.querySelector<HTMLElement>('[data-empty]')!;
const message = document.querySelector<HTMLElement>('[data-message]')!;
const tray = document.querySelector<HTMLElement>('[data-tray]')!;
const combinations = document.querySelector<HTMLElement>('[data-combinations]')!;
const fields = document.querySelector<HTMLFieldSetElement>('[data-fields]')!;
const fileInput = document.querySelector<HTMLInputElement>('[data-files]')!;
const cropDialog = document.querySelector<HTMLDialogElement>('[data-crop]')!;
const cropImage = cropDialog.querySelector('img')!;
const cropOutline = cropDialog.querySelector('span')!;
const cropSliders = Array.from(cropDialog.querySelectorAll('input'));
const save = document.querySelector<HTMLButtonElement>('[data-save]')!;
const publish = document.querySelector<HTMLButtonElement>('[data-publish]')!;
const archive = document.querySelector<HTMLButtonElement>('[data-archive]')!;
const add = document.querySelector<HTMLButtonElement>('[data-new]')!;
const photoTemplate = document.querySelector<HTMLTemplateElement>('[data-photo-template]')!;
const comboTemplate = document.querySelector<HTMLTemplateElement>('[data-combination-template]')!;

let inventory: StaffTile[] = [];
let selected: StaffTile | null = null;
let photos: { id: string; name: string }[] = [];
let dirty = false;
let busy = false;

function report(text: string, error = false) {
  message.textContent = text;
  message.classList.toggle('is-error', error);
}

function actions() {
  fields.disabled = busy || Boolean(selected?.archived);
  save.disabled = fields.disabled;
  publish.disabled = fields.disabled;
  archive.disabled = busy;
  add.disabled = busy;
  signout.disabled = busy;
  archive.hidden = !selected?.locked;
  archive.textContent = selected?.archived ? 'Restore SKU' : 'Archive SKU';
  rows.querySelectorAll('button').forEach((button) => { button.disabled = busy; });
}

async function work(task: () => Promise<void>) {
  if (busy) return;
  busy = true;
  actions();
  try {
    await task();
  } catch (error) {
    report(error instanceof Error ? error.message : 'Try again in a moment.', true);
  } finally {
    busy = false;
    actions();
  }
}

function updatePhotoOptions() {
  for (const select of combinations.querySelectorAll<HTMLSelectElement>('[data-combination-photo]')) {
    const previous = select.value;
    select.replaceChildren(new Option('Use main photo', ''), ...photos.map(({ id, name }) => new Option(name, id)));
    if (photos.some(({ id }) => id === previous)) select.value = previous;
  }
}

function addCombination(value?: TileCombination) {
  if (combinations.childElementCount >= 30) {
    report('Use up to 30 size and finish combinations.', true);
    return;
  }
  const row = comboTemplate.content.firstElementChild!.cloneNode(true) as HTMLElement;
  combinations.append(row);
  updatePhotoOptions();
  if (value) {
    row.querySelector('input')!.value = value.size;
    row.querySelector<HTMLSelectElement>('[data-finish]')!.value = value.finish;
    row.querySelector<HTMLSelectElement>('[data-combination-photo]')!.value = value.photo ?? '';
  }
  row.querySelector('button')!.addEventListener('click', () => { row.remove(); dirty = true; });
  if (!value) row.querySelector('input')!.focus();
}

function coverId() {
  return tray.querySelector<HTMLInputElement>('input:checked')?.value ?? null;
}

function renderTray(cover: string | null) {
  tray.replaceChildren();
  for (const photo of photos) {
    const card = photoTemplate.content.firstElementChild!.cloneNode(true) as HTMLElement;
    const img = card.querySelector('img')!;
    img.src = tilePhotoUrl(photo.id);
    img.alt = photo.name;
    card.querySelector('figcaption')!.textContent = photo.name;
    const radio = card.querySelector('input')!;
    radio.value = photo.id;
    radio.checked = cover === photo.id;
    card.querySelector<HTMLButtonElement>('[data-remove-photo]')!.addEventListener('click', () => {
      photos = photos.filter(({ id }) => id !== photo.id);
      renderTray(coverId() === photo.id ? photos[0]?.id ?? null : coverId());
      dirty = true;
    });
    card.querySelector<HTMLButtonElement>('[data-crop-photo]')!.addEventListener('click', () => openCrop(photo.id));
    tray.append(card);
  }
  if (!photos.length) tray.textContent = 'No photos added.';
  updatePhotoOptions();
}

function renderRows() {
  rows.replaceChildren();
  empty.hidden = inventory.length > 0;
  for (const tile of inventory) {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = tile.sku;
    button.setAttribute('aria-current', tile.id === selected?.id ? 'true' : 'false');
    const state = document.createElement('small');
    state.textContent = tile.archived ? 'Archived' : tile.locked ? 'Published' : 'Draft';
    button.append(state);
    button.addEventListener('click', () => { if (canLeave()) open(tile); });
    li.append(button);
    rows.append(li);
  }
}

function open(tile: StaffTile | null) {
  selected = tile;
  editor.reset();
  sku.value = tile?.sku ?? '';
  sku.readOnly = Boolean(tile?.locked);
  (editor.elements.namedItem('area') as HTMLSelectElement).value = tile?.area ?? '';
  (editor.elements.namedItem('category') as HTMLSelectElement).value = tile?.category ?? '';
  document.querySelector('[data-editor-title]')!.textContent = tile ? `Edit ${tile.sku}` : 'New SKU';
  photos = (tile?.photos ?? []).map((id, i) => ({ id, name: `Photo ${i + 1}` }));
  combinations.replaceChildren();
  renderTray(tile?.cover ?? null);
  for (const combination of tile?.combinations ?? []) addCombination(combination);
  combinations.closest('details')!.open = Boolean(tile?.combinations.length);
  dirty = false;
  renderRows();
  actions();
}

function canLeave() {
  return !dirty || window.confirm('Leave this SKU without saving your changes?');
}

async function enterWorkspace() {
  const list = await tileRequest<StaffTile[]>('staff');
  inventory = list;
  login.hidden = true;
  signout.hidden = false;
  workspace.hidden = false;
  open(null);
}

async function upload(master: Blob, display: Blob) {
  const body = new FormData();
  body.set('master', master, 'master.jpg');
  body.set('display', display, 'photo.jpg');
  return tileRequest<{ id: string }>('upload', { data: body });
}

let cropping: { id: string; source: Blob; url: string } | null = null;

function cropValues() {
  const [left, top, right, bottom] = cropSliders.map((input) => input.valueAsNumber);
  return { x: left, y: top, width: 100 - left - right, height: 100 - top - bottom };
}

function openCrop(id: string) {
  void work(async () => {
    const response = await fetch(tilePhotoUrl(id, true));
    if (!response.ok) throw new Error('This photo could not be opened. Try again.');
    const source = await response.blob();
    cropping = { id, source, url: URL.createObjectURL(source) };
    cropImage.src = cropping.url;
    cropDialog.returnValue = 'cancel';
    cropSliders.forEach((slider) => { slider.value = '0'; slider.max = '80'; });
    cropOutline.style.inset = '0';
    cropDialog.showModal();
  });
}

for (const [index, slider] of cropSliders.entries()) {
  slider.addEventListener('input', () => {
    const opposite = cropSliders[index ^ 2];
    opposite.max = String(80 - slider.valueAsNumber);
    const { x, y, width, height } = cropValues();
    cropOutline.style.inset = `${y}% ${100 - x - width}% ${100 - y - height}% ${x}%`;
  });
}

cropDialog.addEventListener('close', () => {
  if (!cropping) return;
  const { id, source, url } = cropping;
  URL.revokeObjectURL(url);
  cropping = null;
  if (cropDialog.returnValue !== 'apply') return;
  const crop = cropValues();
  void work(async () => {
    const display = await compressTilePhoto(source, 650000, 1600, crop);
    const result = await upload(source, display);
    const previousCover = coverId();
    for (const item of photos) if (item.id === id) item.id = result.id;
    for (const select of combinations.querySelectorAll<HTMLSelectElement>('[data-combination-photo]')) {
      if (select.value !== id) continue;
      select.add(new Option('Edited photo', result.id));
      select.value = result.id;
    }
    renderTray(previousCover === id ? result.id : previousCover);
    dirty = true;
    report('Crop applied. Save or publish to keep it.');
  });
});

fileInput.addEventListener('change', () => {
  const files = [...(fileInput.files ?? [])];
  fileInput.value = '';
  if (!files.length) return;
  const remaining = 12 - photos.length;
  if (files.length > remaining) {
    report(`You can add ${remaining} more photos to this SKU.`, true);
    return;
  }
  void work(async () => {
    const existingCover = coverId();
    const failed: string[] = [];
    for (const [i, file] of files.entries()) {
      report(`Preparing photo ${i + 1} of ${files.length}…`);
      try {
        const master = await compressTilePhoto(file, 1200000, 2400);
        const display = await compressTilePhoto(master, 650000, 1600);
        const { id } = await upload(master, display);
        photos.push({ id, name: file.name });
        dirty = true;
      } catch {
        failed.push(file.name);
      }
    }
    renderTray(existingCover ?? photos[0]?.id ?? null);
    report(failed.length ? `Could not add ${failed.join(', ')}. Try again with a JPEG, PNG or WebP photo.`
      : 'Photos added. Choose the main photo, then save or publish.', Boolean(failed.length));
  });
});

function remember(tile: StaffTile) {
  inventory = [tile, ...inventory.filter(({ id }) => id !== tile.id)];
  open(tile);
}

editor.addEventListener('input', () => { dirty = true; });
editor.addEventListener('submit', (event) => {
  event.preventDefault();
  const form = new FormData(editor);
  const shouldPublish = event.submitter === publish;
  const variants = [...combinations.children].map((row) => ({
    size: row.querySelector('input')!.value.trim().toLowerCase().replace(/\s+/g, '').replace('×', 'x'),
    finish: row.querySelector<HTMLSelectElement>('[data-finish]')!.value,
    photo: row.querySelector<HTMLSelectElement>('[data-combination-photo]')!.value || null,
  }));
  const data = { id: selected?.id, version: selected?.version, sku: form.get('sku'), area: form.get('area'),
    category: form.get('category'), photos: photos.map(({ id }) => id), cover: coverId(),
    combinations: variants, publish: shouldPublish };
  void work(async () => {
    remember(await tileRequest<StaffTile>('save', { data }));
    report(shouldPublish ? 'Published. This SKU is live.' : 'Draft saved.');
  });
});

archive.addEventListener('click', () => {
  if (!selected || !canLeave()) return;
  const { id, version, archived } = selected;
  void work(async () => {
    remember(await tileRequest<StaffTile>('archive', { data: { id, version, archived: !archived } }));
    report(archived ? 'This SKU is live again.' : 'This SKU was archived.');
  });
});

document.querySelector('[data-add-combination]')!.addEventListener('click', () => { addCombination(); dirty = true; });
add.addEventListener('click', () => {
  if (canLeave()) { open(null); report(''); sku.focus(); }
});
signout.addEventListener('click', () => {
  if (!canLeave()) return;
  void work(async () => {
    await tileRequest('signout', { data: {} });
    dirty = false;
    workspace.hidden = true;
    signout.hidden = true;
    login.hidden = false;
    report('Signed out.');
  });
});
login.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(login));
  void work(async () => {
    await tileRequest('signin', { data });
    login.reset();
    await enterWorkspace();
    report('');
  });
});

window.addEventListener('beforeunload', (event) => { if (dirty) event.preventDefault(); });
void work(async () => {
  try {
    const { staff } = await tileRequest<{ staff: string | null }>('session');
    if (staff) await enterWorkspace();
  } finally {
    login.hidden = !workspace.hidden;
  }
});
