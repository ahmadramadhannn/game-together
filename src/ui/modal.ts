export interface ModalAction {
  label: string;
  primary?: boolean;
  secondary?: boolean;
  onClick?: () => void;
}

export interface ModalOptions {
  title: string;
  body: string;
  /** A picture shown above the body text. */
  visual?: HTMLCanvasElement;
  actions?: ModalAction[];
}

let lastFocus: HTMLElement | null = null;

function layer(): HTMLElement {
  return document.getElementById('modal-layer') as HTMLElement;
}

export function openModal(options: ModalOptions): void {
  const root = layer();
  const title = document.getElementById('modal-title');
  const body = document.getElementById('modal-body');
  const actions = document.getElementById('modal-actions');
  if (!root || !title || !body || !actions) return;

  lastFocus = document.activeElement as HTMLElement | null;
  title.textContent = options.title;
  body.innerHTML = options.body;
  if (options.visual) {
    options.visual.classList.add('modal-visual');
    body.prepend(options.visual);
  }
  actions.textContent = '';

  (options.actions ?? [{ label: 'Got it', primary: true }]).forEach((action) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = action.label;
    if (action.primary) btn.className = 'primary-btn';
    if (action.secondary) btn.className = 'secondary';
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
