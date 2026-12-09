import './style.css';
import { Creator } from './ui/creator';
import { isModalOpen, openModal, wireModal } from './ui/modal';

document.documentElement.classList.add('js-ready');
wireModal();

const SOUND_KEY = 'togetherland.sound';

function readSound(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
}

let soundOn = readSound();

function paintSoundButton(): void {
  const btn = document.getElementById('sound-toggle');
  if (!btn) return;
  btn.textContent = soundOn ? '🔊' : '🔇';
  btn.setAttribute('aria-pressed', String(soundOn));
  btn.title = soundOn ? 'Mute sound' : 'Unmute sound';
}

function wireSound(): void {
  paintSoundButton();
  document.getElementById('sound-toggle')?.addEventListener('click', () => {
    soundOn = !soundOn;
    try {
      localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off');
    } catch {
      /* ignore */
    }
    paintSoundButton();
    window.dispatchEvent(new CustomEvent('togetherland:sound', { detail: soundOn }));
  });
}

const HELP_BODY = `
  <p><strong>Make yourself</strong> first — pick a face, hair, an outfit and a little something extra. Your look is saved on this device, so the park remembers you.</p>
  <p>Then head through the gates:</p>
  <ul>
    <li><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the arrow keys to stroll around</li>
    <li><kbd>Enter</kbd> to chat with everyone nearby</li>
    <li><kbd>1</kbd>–<kbd>4</kbd> to wave, send love, dance or laugh</li>
    <li><kbd>Esc</kbd> closes chat and menus</li>
  </ul>
  <p>Other visitors are real people. Say hi — the park is friendlier that way. 🌷</p>
`;

function wireHelp(): void {
  document.getElementById('help-button')?.addEventListener('click', () => {
    openModal({ title: 'How to play', body: HELP_BODY, actions: [{ label: 'Let me in', primary: true }] });
  });
}

async function refreshParkStatus(): Promise<void> {
  const label = document.getElementById('park-status-text');
  const badge = document.getElementById('park-status');
  if (!label) return;
  try {
    const res = await fetch('/api/status', { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error(String(res.status));
    const data = (await res.json()) as { players?: number };
    const players = Math.max(0, Number(data.players) || 0);
    label.textContent = players === 0
      ? 'The park is quiet — be the first in'
      : `${players} visitor${players === 1 ? '' : 's'} wandering right now`;
    badge?.classList.add('is-live');
  } catch {
    label.textContent = 'Solo mode available';
    badge?.classList.remove('is-live');
  }
}

const creator = new Creator({
  onEnter: (payload) => {
    window.dispatchEvent(new CustomEvent('togetherland:enter', { detail: payload }));
  },
});

creator.mount();
wireSound();
wireHelp();
void refreshParkStatus();
window.setInterval(refreshParkStatus, 20000);

// The gates open once the park scene is wired in; until then, keep the
// creator honest about where we are.
window.addEventListener('togetherland:enter', () => {
  if (!document.body.classList.contains('game-ready')) {
    openModal({
      title: 'Almost there!',
      body: '<p>We are still painting the carousel and planting the flower beds. The gates swing open in just a moment — your visitor pass is ready to go.</p>',
      actions: [{ label: 'Back to the creator', primary: true }],
    });
  }
});

window.addEventListener('keydown', (event) => {
  if (isModalOpen()) return;
  if (event.key === 'Escape') {
    (document.activeElement as HTMLElement | null)?.blur();
  }
});

