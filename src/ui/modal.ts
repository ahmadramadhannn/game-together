export interface ModalAction {
  label: string;
  primary?: boolean;
  secondary?: boolean;
  /** Emoji shown in a round badge (menu layout). */
  icon?: string;
  /** A short description under the label (menu layout). */
  note?: string;
  /** Trailing tag such as a price (menu layout). */
  price?: string;
  /** Dims a menu card the visitor cannot afford. */
  short?: boolean;
  onClick?: () => void;
}

export interface ModalOptions {
  title: string;
  /** Tiny all-caps line above the title, e.g. the counter's name. */
  eyebrow?: string;
  body: string;
  /** A picture shown above the body text. */
  visual?: HTMLCanvasElement;
  actions?: ModalAction[];
  /** 'menu' lays actions out as full-width cards instead of pill buttons. */
  layout?: 'buttons' | 'menu';
}

let lastFocus: HTMLElement | null = null;

function layer(): HTMLElement {
  return document.getElementById('modal-layer') as HTMLElement;
}

export function openModal(options: ModalOptions): void {
  const root = layer();
  const title = document.getElementById('modal-title');
  const eyebrow = document.getElementById('modal-eyebrow');
  const body = document.getElementById('modal-body');
  const actions = document.getElementById('modal-actions');
  if (!root || !title || !body || !actions) return;

  lastFocus = document.activeElement as HTMLElement | null;
  title.textContent = options.title;
  if (eyebrow) {
    eyebrow.textContent = options.eyebrow ?? '';
    eyebrow.hidden = !options.eyebrow;
  }
  body.innerHTML = options.body;
  if (options.visual) {
    options.visual.classList.add('modal-visual');
    body.prepend(options.visual);
  }
  actions.textContent = '';
  actions.classList.toggle('is-menu', options.layout === 'menu');

  (options.actions ?? [{ label: 'Got it', primary: true }]).forEach((action) => {
    const btn = document.createElement('button');
    btn.type = 'button';

    if (options.layout === 'menu') {
      btn.className = 'menu-action';
      if (action.secondary) btn.classList.add('menu-cancel');
      if (action.short) btn.classList.add('is-short');
      if (action.icon) {
        const badge = document.createElement('span');
        badge.className = 'menu-action-icon';
        badge.textContent = action.icon;
        btn.appendChild(badge);
      }
      const text = document.createElement('span');
      text.className = 'menu-action-text';
      const label = document.createElement('span');
      label.className = 'menu-action-label';
      label.textContent = action.label;
      text.appendChild(label);
      if (action.note) {
        const note = document.createElement('span');
        note.className = 'menu-action-note';
        note.textContent = action.note;
        text.appendChild(note);
      }
      btn.appendChild(text);
      if (action.price) {
        const price = document.createElement('span');
        price.className = 'menu-action-price';
        price.textContent = action.price;
        btn.appendChild(price);
      }
    } else {
      btn.textContent = action.label;
      if (action.primary) btn.className = 'primary-btn';
      if (action.secondary) btn.className = 'secondary';
    }

    btn.addEventListener('click', () => {
      action.onClick?.();
      closeModal();
    });
    actions.appendChild(btn);
  });

  root.hidden = false;
  (root.querySelector('.modal-close') as HTMLElement | null)?.focus();
}

export function closeModal(): void {
  const root = layer();
  if (!root) return;
  root.hidden = true;
  lastFocus?.focus();
}

export function isModalOpen(): boolean {
  const root = layer();
  return !!root && !root.hidden;
}

export function wireModal(): void {
  const root = layer();
  if (!root) return;
  root.addEventListener('click', (event) => {
    if (event.target === root) closeModal();
  });
  document.getElementById('modal-close')?.addEventListener('click', closeModal);
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !root.hidden) closeModal();
  });
}
