import type { Look } from '../shared/protocol';
import { LOCKABLE_ITEMS, unlockedItems } from '../game/unlocks';
import {
  ACCESSORIES,
  DEFAULT_LOOK,
  HAIR_COLORS,
  HAIR_STYLES,
  HATS,
  HAT_COLORS,
  OUTFITS,
  OUTFIT_COLORS,
  SHOES,
  SHOE_COLORS,
  SKIN_TONES,
  VEHICLES,
  vehicleDef,
  normalizeLook,
  randomLook,
  randomName,
  type Palette,
} from '../data/customization';
import { animatePortrait, paintThumbnail, type PortraitHandle } from '../game/painter';
import { loadProfile, profileNameLocked, saveProfile } from '../data/profile';
import { t } from '../i18n';

export interface CreatorEvents {
  onEnter?: (payload: { name: string; look: Look; mode: 'online' | 'solo'; pass?: string }) => void;
}

type ThumbKind = 'hair' | 'hat' | 'outfit' | 'shoes' | 'accessory' | 'vehicle';

export class Creator {
  private look: Look;
  private name: string;
  /** A pass that already entered the park keeps its name tag for good. */
  private nameLocked = false;
  private portrait: PortraitHandle | null = null;
  private readonly root: HTMLElement;
  private readonly previewName: HTMLElement;
  private readonly nameInput: HTMLInputElement;
  private readonly note: HTMLElement;
  private readonly sheetPreview: HTMLCanvasElement | null;
  private thumbs = new Map<string, { kind: ThumbKind; id: string; el: HTMLButtonElement }[]>();
  private events: CreatorEvents;

  constructor(events: CreatorEvents = {}) {
    this.events = events;
    const saved = loadProfile();
    this.look = saved?.look ?? { ...DEFAULT_LOOK };
    this.nameLocked = profileNameLocked(saved);
    this.name = this.nameLocked ? saved!.name : (saved?.name ?? '');
    this.root = document.querySelector('.creator') ?? document.body;
    this.previewName = document.getElementById('preview-name')!;
    this.nameInput = document.getElementById('name-input') as HTMLInputElement;
    this.note = document.getElementById('enter-note')!;
    this.sheetPreview = document.getElementById('sheet-preview') as HTMLCanvasElement | null;
  }

  mount(): void {
    this.buildSwatches('skin-swatches', SKIN_TONES, 'skin');
    this.buildSwatches('haircolors', HAIR_COLORS, 'hairColor');
    this.buildSwatches('hatcolors', HAT_COLORS, 'hatColor');
    this.buildSwatches('outfitcolors', OUTFIT_COLORS, 'outfitColor');
    this.buildSwatches('shoecolors', SHOE_COLORS, 'shoeColor');

    this.buildThumbs('hairstyles', HAIR_STYLES, 'hair', 'hairStyle');
    this.buildThumbs('hats', HATS, 'hat', 'hat');
    this.buildThumbs('outfits', OUTFITS, 'outfit', 'outfit');
    this.buildThumbs('shoes', SHOES, 'shoes', 'shoes');
    this.buildThumbs('accessories', ACCESSORIES, 'accessory', 'accessory');
    this.buildVehicles();
    // Wardrobe unlocks (feedback 5): locked until earned in the park.
    this.applyLocks('hats');
    this.applyLocks('accessories');

    this.nameInput.value = this.name;
    this.applyNameLock();
    this.nameInput.addEventListener('input', () => {
      if (this.nameLocked) {
        this.nameInput.value = this.name;
        return;
      }
      this.name = this.nameInput.value;
      this.refreshName();
      this.save();
    });
    this.nameInput.addEventListener('blur', () => {
      if (this.nameLocked) {
        this.nameInput.value = this.name;
        return;
      }
      this.name = this.nameInput.value.trim();
      this.nameInput.value = this.name;
      this.refreshName();
      this.save();
    });

    document.getElementById('randomize')?.addEventListener('click', () => this.randomize());

    this.bindTabs();
    this.bindEnter();

    this.refreshAll();
    // The portrait starts when the lobby actually shows (main.ts):
    // repainting a hidden canvas behind the splash/at 60fps is wasted
    // battery on phones, and it kept running behind the park itself.
  }

  getLook(): Look {
    return this.look;
  }

  getName(): string {
    return this.name.trim();
  }

  private save(): void {
    saveProfile(this.name, this.look);
  }

  /** Grey out the name tag for a claimed pass and explain why it is locked. */
  private applyNameLock(): void {
    if (!this.nameLocked) return;
    this.nameInput.readOnly = true;
    this.nameInput.setAttribute('aria-readonly', 'true');
    this.nameInput.title = t('Name tag locked to this visitor pass');
    document.getElementById('name-field')?.classList.add('is-locked');
    const badge = document.getElementById('name-lock-badge');
    if (badge) badge.hidden = false;
    const note = document.getElementById('name-lock-note');
    if (note) note.hidden = false;
  }

  private refreshName(): void {
    const shown = this.name.trim();
    this.previewName.textContent = shown || t('New friend');
  }

  private setLook(patch: Partial<Look>): void {
    this.look = normalizeLook({ ...this.look, ...patch });
    this.refreshAll();
    this.save();
  }

  private refreshAll(): void {
    this.refreshName();
    this.syncActive();
    const note = document.getElementById('vehicle-note');
    if (note) {
      const def = vehicleDef(this.look.vehicle);
      note.textContent = def.icon + ' ' + t(def.label) + ' — ' + t(def.blurb);
    }
    if (this.sheetPreview) paintThumbnail(this.sheetPreview, this.look);
  }

  /** Ride picker: thumbnails are painted in profile so each vehicle reads at a glance. */
  private buildVehicles(): void {
    const box = document.getElementById('vehicles');
    if (!box) return;
    box.textContent = '';
    const entries: { kind: ThumbKind; id: string; el: HTMLButtonElement }[] = [];
    for (const def of VEHICLES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'thumb vehicle-thumb';
      btn.dataset.value = def.id;
      btn.dataset.key = 'vehicle';
      btn.title = t(def.blurb);
      btn.setAttribute('aria-label', t(def.label));
      const canvas = document.createElement('canvas');
      canvas.width = 192;
      canvas.height = 192;
      const label = document.createElement('span');
      label.textContent = def.icon + ' ' + t(def.label);
      const pace = document.createElement('span');
      pace.className = 'vehicle-pace';
      pace.textContent =
        def.id === 'none' ? t('Walking pace') : def.cruise >= 500 ? t('Very fast') : def.cruise >= 360 ? t('Fast') : def.cruise >= 320 ? t('Quicker') : t('Gentle roll');
      btn.append(canvas, label, pace);
      btn.addEventListener('click', () => this.setLook({ vehicle: def.id }));
      box.appendChild(btn);
      entries.push({ kind: 'vehicle', id: def.id, el: btn });
    }
    this.thumbs.set('vehicle', entries);
  }

  private buildSwatches(containerId: string, palette: Palette, key: keyof Look): void {
    const box = document.getElementById(containerId);
    if (!box) return;
    box.textContent = '';
    palette.forEach((color, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch';
      btn.dataset.value = String(index);
      btn.dataset.key = key;
      btn.style.setProperty('--swatch', color.hex);
      btn.title = t(color.name);
      btn.setAttribute('aria-label', t(color.name));
      btn.addEventListener('click', () => {
        this.setLook({ [key]: index } as Partial<Look>);
      });
      box.appendChild(btn);
    });
  }

  private applyLocks(containerId: string): void {
    const box = document.getElementById(containerId);
    if (!box) return;
    const unlocked = unlockedItems();
    box.querySelectorAll<HTMLButtonElement>('button.thumb').forEach((btn) => {
      const id = btn.dataset.value;
      if (id && LOCKABLE_ITEMS.has(id) && !unlocked.has(id)) {
        btn.disabled = true;
        btn.classList.add('locked');
        btn.title = t('Win it in the park to unlock');
        const label = btn.querySelector('span');
        if (label) label.textContent = '🔒 ' + label.textContent;
      }
    });
  }

  private buildThumbs(
    containerId: string,
    items: { id: string; label: string }[],
    kind: ThumbKind,
    key: keyof Look,
  ): void {
    const box = document.getElementById(containerId);
    if (!box) return;
    box.textContent = '';
    const entries: { kind: ThumbKind; id: string; el: HTMLButtonElement }[] = [];

    items.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'thumb';
      btn.dataset.value = item.id;
      btn.title = t(item.label);
      btn.setAttribute('aria-label', t(item.label));

      if (item.id === 'none' || item.id === 'bald') {
        const empty = document.createElement('div');
        empty.className = 'thumb-none';
        empty.textContent = item.id === 'bald' ? '🧑‍🦲' : '—';
        btn.appendChild(empty);
      } else {
        const canvas = document.createElement('canvas');
        canvas.width = 192;
        canvas.height = 192;
        const label = document.createElement('span');
        label.textContent = t(item.label);
        btn.append(canvas, label);
      }

      btn.addEventListener('click', () => {
        this.setLook({ [key]: item.id } as Partial<Look>);
      });
      box.appendChild(btn);
      entries.push({ kind, id: item.id, el: btn });
    });

    this.thumbs.set(kind, entries);
  }

  private thumbsPaintGen = 0;

  /**
   * Redraws every option thumbnail against the current look, in frame
   * slices: ~70 character paints as one synchronous lump blocks the
   * lobby's first paint (and every wardrobe tap) on slow phones. A
   * newer look supersedes a half-finished repaint via the generation.
   */
  private paintThumbs(): void {
    const gen = ++this.thumbsPaintGen;
    const jobs: Array<() => void> = [];
    this.thumbs.forEach((entries, kind) => {
      for (const { id, el } of entries) {
        jobs.push(() => this.paintThumb(el, kind, id));
      }
    });
    const step = (): void => {
      if (gen !== this.thumbsPaintGen) return;
      const sliceT0 = performance.now();
      while (jobs.length > 0 && performance.now() - sliceT0 < 8) {
        (jobs.shift() as () => void)();
      }
      if (jobs.length > 0) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  private paintThumb(el: HTMLButtonElement, kind: string, id: string): void {
    const canvas = el.querySelector('canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const preview: Look = { ...this.look };
    if (kind === 'hair') {
      preview.hairStyle = id;
      preview.hat = 'none';
    } else if (kind === 'hat') {
      preview.hat = id;
    } else if (kind === 'outfit') {
      preview.outfit = id;
    } else if (kind === 'shoes') {
      preview.shoes = id;
    } else if (kind === 'vehicle') {
      preview.vehicle = id;
    } else {
      preview.accessory = id;
    }
    // Vehicles are thumbed in profile — a bike from the front is just a wheel.
    paintThumbnail(canvas, preview, kind === 'vehicle' ? 'right' : 'down');
  }

  private syncActive(): void {
    document.querySelectorAll<HTMLButtonElement>('.swatch').forEach((btn) => {
      const key = btn.dataset.key as keyof Look | undefined;
      const value = Number(btn.dataset.value);
      const active = key ? (this.look[key] as number) === value : false;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    this.thumbs.forEach((entries) => {
      entries.forEach(({ el, id }) => {
        let active = false;
        if (el.closest('#hairstyles')) active = this.look.hairStyle === id;
        else if (el.closest('#hats')) active = this.look.hat === id;
        else if (el.closest('#outfits')) active = this.look.outfit === id;
        else if (el.closest('#shoes')) active = this.look.shoes === id;
        else if (el.closest('#accessories')) active = this.look.accessory === id;
        else if (el.closest('#vehicles')) active = (this.look.vehicle ?? 'none') === id;
        el.classList.toggle('is-active', active);
        el.setAttribute('aria-pressed', String(active));
      });
    });

    this.paintThumbs();
  }

  private bindTabs(): void {
    const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('.creator-tab'));
    const panes = Array.from(document.querySelectorAll<HTMLElement>('.creator-pane'));
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const name = tab.dataset.tab;
        tabs.forEach((t) => {
          const on = t === tab;
          t.classList.toggle('is-active', on);
          t.setAttribute('aria-selected', String(on));
        });
        panes.forEach((pane) => pane.classList.toggle('is-active', pane.dataset.pane === name));
      });
    });
  }

  private bindEnter(): void {
    const online = document.getElementById('enter-online');
    const solo = document.getElementById('enter-solo');
    const submit = (mode: 'online' | 'solo') => {
      if (!this.nameLocked) {
        if (!this.name.trim()) {
          this.name = randomName();
          this.nameInput.value = this.name;
          this.refreshName();
        }
        // Stepping into the park is what claims the name tag: after this,
        // the pass keeps this name for good.
        const claimed = saveProfile(this.name.trim(), this.look, { claim: true });
        this.name = claimed.name;
        this.nameInput.value = this.name;
        this.refreshName();
        this.nameLocked = profileNameLocked(claimed);
        this.applyNameLock();
      } else {
        // Heal/mint the pass token (older claimed profiles may not have one).
        saveProfile(this.name, this.look);
      }
      this.nameInput.blur();
      this.events.onEnter?.({
        name: this.name.trim(),
        look: { ...this.look },
        mode,
        pass: loadProfile()?.passId,
      });
    };
    online?.addEventListener('click', () => submit('online'));
    solo?.addEventListener('click', () => submit('solo'));
  }

  private randomize(): void {
    this.look = randomLook();
    this.refreshAll();
    this.save();
    const mirror = document.getElementById('mirror');
    mirror?.classList.remove('is-popping');
    // Restart the pop animation.
    void mirror?.offsetWidth;
    mirror?.classList.add('is-popping');
  }

  startPortrait(): void {
    const canvas = document.getElementById('preview') as HTMLCanvasElement | null;
    if (!canvas) return;
    this.portrait?.stop();
    this.portrait = animatePortrait(canvas, () => this.look, { scene: 'room' });
  }

  stopPortrait(): void {
    this.portrait?.stop();
    this.portrait = null;
  }

  focusName(): void {
    if (this.nameLocked) return;
    this.nameInput.focus();
    this.nameInput.select();
  }

  setNote(text: string): void {
    this.note.textContent = text;
  }
}
