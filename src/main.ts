import './style.css';
import { createPark, type ParkHandle } from './game/park';
import { parkAudio } from './game/audio';
import { loadProfile } from './data/profile';
import { Creator } from './ui/creator';
import { ParkHud } from './ui/hud';
import { closeModal, isModalOpen, openModal, wireModal } from './ui/modal';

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
  for (const id of ['sound-toggle', 'splash-sound']) {
    const btn = document.getElementById(id);
    if (!btn) continue;
    btn.textContent = soundOn ? '🔊' : '🔇';
    btn.setAttribute('aria-pressed', String(soundOn));
    btn.title = soundOn ? 'Mute sound' : 'Unmute sound';
  }
}

function saveSound(): void {
  try {
    localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off');
  } catch {
    /* ignore */
  }
}

function toggleSound(): boolean {
  soundOn = !soundOn;
  saveSound();
  paintSoundButton();
  if (soundOn) parkAudio.unlock();
  parkAudio.setEnabled(soundOn);
  window.dispatchEvent(new CustomEvent('togetherland:sound', { detail: soundOn }));
  return soundOn;
}

function wireSound(): void {
  paintSoundButton();
  for (const id of ['sound-toggle', 'splash-sound']) {
    document.getElementById(id)?.addEventListener('click', () => {
      toggleSound();
    });
  }
}

const HELP_BODY = `
  <p><strong>Stroll the park.</strong> Everyone you pass is a real visitor — the park is shared. Wave, chat, or just wander together.</p>
  <ul>
    <li><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the arrow keys to walk (hold <kbd>Shift</kbd> to hurry)</li>
    <li><kbd>Enter</kbd> to chat, <kbd>Esc</kbd> to close the chat</li>
    <li><kbd>1</kbd>–<kbd>5</kbd> to wave, send love, dance, laugh or twinkle-hop</li>
    <li><kbd>Space</kbd> for a little hop</li>
  </ul>
  <p><strong>Things to find:</strong> the Sky Wheel on the west lawn, the carousel and bandstand east of the fountain, snack lane to the south-east, and the duck pond via the garden path. The Skyline Run coaster loops behind the north fence.</p>
  <p>Your look is saved on this device, so the park remembers you next time. 🌷</p>
`;

function wireHelp(): void {
  for (const id of ['help-button', 'splash-help']) {
    document.getElementById(id)?.addEventListener('click', () => {
      openModal({ title: 'How to play', body: HELP_BODY, actions: [{ label: 'Let me in', primary: true }] });
    });
  }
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
    void enterPark(payload);
  },
});
const savedProfile = loadProfile();

let handle: ParkHandle | null = null;
let hud: ParkHud | null = null;
let booting = false;

function showGameScreen(): void {
  const splash = document.getElementById('splash');
  const landing = document.getElementById('landing');
  const game = document.getElementById('game-screen');
  const loading = document.getElementById('loading-screen');
  if (splash) splash.hidden = true;
  if (landing) landing.hidden = true;
  if (game) game.hidden = false;
  if (loading) loading.hidden = false;
  document.body.classList.add('is-playing');
}

function showLanding(): void {
  const splash = document.getElementById('splash');
  const landing = document.getElementById('landing');
  const game = document.getElementById('game-screen');
  const loading = document.getElementById('loading-screen');
  if (splash) splash.hidden = true;
  if (landing) landing.hidden = false;
  if (game) game.hidden = true;
  if (loading) loading.hidden = true;
  document.body.classList.remove('is-playing', 'game-ready');
  window.scrollTo({ top: 0 });
}

function showLobby(): void {
  const splash = document.getElementById('splash');
  if (splash) splash.hidden = true;
  showLanding();
}

function paintSplash(): void {
  const cta = document.getElementById('splash-cta');
  const note = document.getElementById('splash-note');
  const edit = document.getElementById('splash-edit');
  if (!cta || !note || !edit) return;
  const name = savedProfile?.name.trim();
  const label = document.createElement('span');
  const arrow = document.createElement('span');
  arrow.className = 'btn-arrow';
  arrow.textContent = '→';
  arrow.setAttribute('aria-hidden', 'true');
  if (name) {
    label.textContent = 'Continue as ' + name;
    note.textContent = 'Welcome back. Your name and look are saved on this device.';
    edit.hidden = false;
  } else {
    label.textContent = 'Enter the park';
    note.textContent = 'No downloads. No sign-up. Just a park.';
    edit.hidden = true;
  }
  cta.replaceChildren(label, arrow);
}

function startFromSplash(): void {
  if (document.body.classList.contains('is-playing') || handle || booting) return;
  const name = savedProfile?.name.trim();
  if (savedProfile && name) {
    void enterPark({ name, look: savedProfile.look, mode: 'online' });
    return;
  }
  showLobby();
}

function waitForFonts(): Promise<void> {
  const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
  if (!fonts) return Promise.resolve();
  return Promise.race([
    fonts.ready.then(() => undefined),
    new Promise<void>((resolve) => window.setTimeout(resolve, 1400)),
  ]);
}

function finishBoot(): void {
  const loading = document.getElementById('loading-screen');
  if (loading) loading.hidden = true;
  document.body.classList.add('game-ready');
}

async function enterPark(payload: { name: string; look: Parameters<typeof createPark>[0]['look']; mode: 'online' | 'solo' }): Promise<void> {
  if (booting || handle) return;
  booting = true;
  parkAudio.unlock();
  parkAudio.setEnabled(soundOn);
  closeModal();
  showGameScreen();
  const sub = document.getElementById('loading-sub');
  if (sub) sub.textContent = payload.mode === 'online' ? 'Opening the gates and finding friends…' : 'Opening the gates…';

  await waitForFonts();

  try {
    handle = createPark({ name: payload.name, look: payload.look }, payload.mode, {
      onReady: () => {
        if (!handle) return;
        finishBoot();
        if (payload.mode === 'online') {
          hud?.toast('The gates are open — say hi to whoever wanders by.');
        }
      },
      onNet: (state) => hud?.setNet(state),
      onPeople: (total, online) => hud?.setPeople(total, online),
      onChat: (name, text, self) => hud?.addChat(name, text, self),
      onZone: (zone) => hud?.setZone(zone),
      onToast: (text) => hud?.toast(text),
    });

    const active = handle;
    hud = new ParkHud({
      name: payload.name,
      look: payload.look,
      mode: payload.mode,
      onChat: (text) => active.say(text),
      onEmote: (kind) => active.emote(kind),
      onChatOpen: (open) => active.setChatting(open),
      onStick: (x, y) => active.setStick(x, y),
      onLeave: () => askLeave(),
      onSound: () => toggleSound(),
      onHelp: () => openModal({ title: 'How to play', body: HELP_BODY, actions: [{ label: 'Back to the park', primary: true }] }),
      snapshot: () => active.snapshot(),
    });
    hud.setSound(soundOn);
    hud.setNet(payload.mode === 'online' ? 'connecting' : 'solo');

    // A safety net in case the first frame never reports back.
    window.setTimeout(() => {
      if (handle && !document.body.classList.contains('game-ready')) finishBoot();
    }, 8000);
  } catch (error) {
    showLanding();
    booting = false;
    openModal({
      title: 'The gates jammed',
      body: '<p>The park ran into a tangle of bunting. Try again — or take a solo stroll while we untangle it.</p>',
      actions: [{ label: 'Back to the creator', primary: true }],
    });
    console.error(error);
    return;
  } finally {
    booting = false;
  }
}

function askLeave(): void {
  openModal({
    title: 'Leave the park?',
    body: '<p>Your visitor pass and look are saved on this device. The park will keep the lights on for you.</p>',
    actions: [
      { label: 'Stay', onClick: () => undefined },
      {
        label: 'Leave the park',
        primary: true,
        onClick: () => {
          leavePark();
        },
      },
    ],
  });
}

function leavePark(): void {
  parkAudio.stopMusic();
  hud?.destroy();
  hud = null;
  handle?.leave();
  handle = null;
  showLanding();
  closeModal();
  window.setTimeout(() => void refreshParkStatus(), 350);
}

creator.mount();
paintSplash();
wireSound();
wireHelp();
document.getElementById('splash-cta')?.addEventListener('click', startFromSplash);
document.getElementById('splash-edit')?.addEventListener('click', showLobby);
void refreshParkStatus();
window.setInterval(refreshParkStatus, 20000);


window.addEventListener('keydown', (event) => {
  if (isModalOpen()) return;
  if (event.key === 'Escape') {
    (document.activeElement as HTMLElement | null)?.blur();
  }
  if (event.key === 'Enter' && !document.getElementById('splash')?.hidden) {
    event.preventDefault();
    startFromSplash();
  }
});
