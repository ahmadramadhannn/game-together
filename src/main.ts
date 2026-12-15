import './style.css';
// The park engine (Phaser + world) loads lazily on the first trip through
// the gates: the splash and dressing room stay a small, fast first paint
// instead of parsing a ~1.7MB bundle before anything is interactive.
import type { createPark, ParkHandle } from './game/park';
import { parkAudio } from './game/audio';
import { initSettings, keyFor, reduceMotion, setKeyFor, setReduceMotion, setTextScale, textScale, type RemapAction } from './game/settings';
import { loadProfile } from './data/profile';
import { Creator } from './ui/creator';
import { ParkHud } from './ui/hud';
import { closeModal, isModalOpen, openModal, wireModal } from './ui/modal';
import { currentLang, pick, setLang, t, translateDom } from './i18n';

document.documentElement.classList.add('js-ready');
translateDom();
wireModal();
initSettings();
// Accessibility (feedback 12): allow pinch-zooming the menus.
const viewportMeta = document.querySelector('meta[name="viewport"]');
if (viewportMeta) {
  viewportMeta.setAttribute('content', viewportMeta.getAttribute('content')?.replace(/,?\s*(user-scalable\s*=\s*no|maximum-scale\s*=\s*[\d.]+)/gi, '') ?? 'width=device-width, initial-scale=1');
}
// Landing clarity (feedback 9): say what's behind the doors, and show
// the fun up front — injected here so index.html stays untouched.
for (const id of ['enter-online', 'mobile-enter']) {
  const b = document.getElementById(id);
  if (b) b.textContent = `${t('Play with friends')} →`;
}
const soloBtn = document.getElementById('enter-solo');
if (soloBtn) soloBtn.textContent = t('Play alone');
const enterArea = document.querySelector('.enter-area');
if (enterArea && !document.querySelector('.landing-fun-line')) {
  const line = document.createElement('p');
  line.className = 'landing-fun-line';
  line.textContent = t('🎡 rides · ⭐ booth games · 🎣 fishing · 🍎 harvesting · 🪑 people-watching');
  enterArea.parentElement?.insertBefore(line, enterArea);
}
// A soft pop on UI buttons (the sound toggle's own mute wins: it runs first).
document.addEventListener('click', (e) => {
  const el = e.target as HTMLElement;
  if (el.closest('.hud-btn, .icon-btn, .menu-action, #modal-actions button, .primary-btn')) parkAudio.sfx('pop');
});

/* ---------------------------------------------------------- */
/* Landscape gate: phones play sideways (joystick + action). */
/* ---------------------------------------------------------- */

/** Same query as the `.rotate-device` media rule in style.css. */
const PORTRAIT_PHONE_QUERY = '(pointer: coarse) and (orientation: portrait) and (max-width: 600px)';

function isPortraitPhone(): boolean {
  return window.matchMedia(PORTRAIT_PHONE_QUERY).matches;
}

/**
 * Best-effort native landscape: fullscreen + orientation lock (Android
 * Chrome). iOS Safari has neither API — the CSS gate still covers the
 * screen and tells the visitor to turn, which is the part that matters.
 * Must be called from a user-gesture handler chain to be allowed.
 */
async function lockLandscape(): Promise<void> {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen?.();
    }
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (value: string) => Promise<void>;
    };
    await orientation.lock?.('landscape');
  } catch {
    /* denied/not supported — the rotate gate takes over */
  }
}

function wireRotateGate(): void {
  const lockBtn = document.getElementById('rotate-lock');
  const orientation = screen.orientation as ScreenOrientation & {
    lock?: (value: string) => Promise<void>;
  };
  if (typeof orientation.lock !== 'function') lockBtn?.remove();
  lockBtn?.addEventListener('click', () => {
    void lockLandscape();
  });
  const query = window.matchMedia(PORTRAIT_PHONE_QUERY);
  const apply = (): void => handle?.setLoopSleep(query.matches);
  query.addEventListener('change', apply);
}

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
  btn.title = soundOn ? t('Mute sound') : t('Unmute sound');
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

function wireLang(): void {
  const btn = document.getElementById('lang-toggle');
  if (!btn) return;
  const other = currentLang() === 'id' ? 'en' : 'id';
  btn.textContent = other === 'id' ? 'ID' : 'EN';
  btn.title = other === 'id' ? 'Bahasa Indonesia' : 'English';
  btn.addEventListener('click', () => setLang(other));
}

function wireSound(): void {
  paintSoundButton();
  document.getElementById('sound-toggle')?.addEventListener('click', () => {
    toggleSound();
  });
}

const HELP_BODY_EN = `
  <div class="help-tabs">
    <button type="button" class="help-tab active" data-tab="move">🚶 Move</button>
    <button type="button" class="help-tab" data-tab="rides">🎡 Rides</button>
    <button type="button" class="help-tab" data-tab="chat">💬 Chat &amp; fun</button>
    <button type="button" class="help-tab" data-tab="coins">⭐ Coins &amp; exploring</button>
  </div>
  <div class="help-panel" data-panel="move">
    <p><strong>Stroll the park.</strong> When friends are online you'll meet real visitors here — and friendly park regulars either way. Wave, chat, or just wander together.</p>
    <ul>
      <li><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the arrow keys to walk (hold <kbd>Shift</kbd> to hurry)</li>
      <li>On a phone or tablet: steer with the left joystick, tap 💬 to chat, and tap the floating button for everything else.</li>
      <li><strong>🚁 The mini copter really flies:</strong> hop on and it lifts off to a hover — roll forward to cruise over the trees and stalls. Hold <kbd>Space</kbd> to climb, <kbd>C</kbd> to land (it refuses to land on ponds, stalls or trunks — fly to clear ground first). Touch screens get ▲▼ hold-buttons.</li>
    </ul>
    <p>Your look is saved on this device, so the park remembers you next time. 🌷</p>
  </div>
  <div class="help-panel" data-panel="rides" hidden>
    <ul>
      <li><strong>Pick a ride</strong> in the dressing room's <strong>🚲 Ride</strong> tab — bicycle, kick scooter, wheelchair, skateboard, tricycle, moped or park cart. The park is big, and <kbd>Shift</kbd> hurries on any of them — on a phone or tablet, pushing the joystick all the way also hurries. Your ride is parked while you sit, swim or board a park ride. Press <kbd>V</kbd> (or the 🚲 button) to park it and stroll on foot — it waits right where you left it, and <kbd>V</kbd> next to it hops you back on.</li>
      <li>On a ride, just sit back and enjoy it — it brings you back down automatically, or press <kbd>Esc</kbd> to head back early</li>
    </ul>
    <p><strong>Ride the rides:</strong> the Sky Wheel on the west lawn and the Skyline Run coaster at the north fence are both playable. Each has two ways to ride — a 🎟️ ticket ride that can win a prize and 10 coins, or a free ride just for the view. Ride the ticket ride for the prize, or take the free ride to practise the timing.</p>
  </div>
  <div class="help-panel" data-panel="chat" hidden>
    <ul>
      <li><kbd>Enter</kbd> to chat, <kbd>Esc</kbd> to close the chat</li>
      <li><kbd>1</kbd>–<kbd>7</kbd> to wave, send love, dance, laugh, twinkle-hop, high-five or hug — the last three are two-person moves: stand close and someone joins in</li>
      <li><kbd>Space</kbd> for a little hop</li>
      <li><kbd>E</kbd> (or the floating button) to sit, fish, pick fruit and flowers, feed the ducks, grab a balloon, buy a snack or board a ride</li>
    </ul>
  </div>
  <div class="help-panel" data-panel="coins" hidden>
    <p><strong>Make the park yours:</strong> sit on the benches and picnic blankets, drop crumbs for the ducks from the pond bank, walk the jetty and fish, pick whatever is ripe — apples and oranges on the trees, strawberries and blueberries on the bushes, flowers in the patches, and whatever the old seasonal tree is bearing this season — and take a balloon from the cart by the gate. Mira, Theo and Pim push snack carts around the park — flag one down for an ice cream, lemonade or popcorn, or order at a food truck on the lawns. Whatever you do, everyone else can see it.</p>
    <p><strong>Things to find:</strong> the Sky Wheel on the west lawn, the carousel and bandstand east of the fountain, snack lane to the south-east, and the duck pond via the garden path. The Skyline Run coaster loops behind the north fence.</p>
  </div>
`;

const HELP_BODY_ID = `
  <div class="help-tabs">
    <button type="button" class="help-tab active" data-tab="move">🚶 Jalan-jalan</button>
    <button type="button" class="help-tab" data-tab="rides">🎡 Wahana</button>
    <button type="button" class="help-tab" data-tab="chat">💬 Ngobrol &amp; seru-seruan</button>
    <button type="button" class="help-tab" data-tab="coins">⭐ Koin &amp; menjelajah</button>
  </div>
  <div class="help-panel" data-panel="move">
    <p><strong>Keliling taman yuk.</strong> Pas teman-teman lagi online kamu bakal ketemu pemain asli di sini — dan warga taman yang ramah kapan pun juga ada. Dadah-dadah, ngobrol, atau jalan-jalan bareng aja.</p>
    <ul>
      <li><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> atau tombol panah buat jalan (tahan <kbd>Shift</kbd> buat jalan lebih cepat)</li>
      <li>Di HP atau tablet: jalan pakai joystick kiri, ketuk 💬 buat ngobrol, dan ketuk tombol melayang buat yang lainnya.</li>
      <li><strong>🚁 Helikopter mininya beneran terbang:</strong> naik dan dia langsung ngangkat ke posisi melayang — jalanin ke depan buat terbang ngelewatin pohon sama stan. Tahan <kbd>Spasi</kbd> buat naik, <kbd>C</kbd> buat turun (dia nggak mau mendarat di kolam, stan, atau batang pohon — terbang dulu ke tanah lapang). Di layar sentuh ada tombol ▲▼ yang ditahan.</li>
    </ul>
    <p>Tampilan kamu kesimpan di perangkat ini, jadi pas balik lagi tamannya bakal inget kamu. 🌷</p>
  </div>
  <div class="help-panel" data-panel="rides" hidden>
    <ul>
      <li><strong>Pilih kendaraanmu</strong> di tab <strong>🚲 Kendaraan</strong> di ruang ganti — sepeda, skuter pijak, kursi roda, papan luncur, sepeda roda tiga, motor mungil, atau kereta taman. Tamannya gede banget, dan <kbd>Shift</kbd> bisa buat ngebut di kendaraan apa pun — di HP atau tablet, dorong joystick-nya sampai mentok juga ngebut. Kendaraanmu bakal diparkir pas kamu duduk, berenang, atau naik wahana taman. Pencet <kbd>V</kbd> (atau tombol 🚲) buat parkir kendaraanmu terus jalan kaki — dia nungguin tepat di tempat kamu ninggalin, dan <kbd>V</kbd> di sebelahnya bikin kamu naik lagi.</li>
      <li>Pas naik wahana, berhentiin penandanya pas di garis emas pakai <kbd>Spasi</kbd>, <kbd>E</kbd> atau tombol Stop</li>
    </ul>
    <p><strong>Naik wahana:</strong> Bianglala di padang rumput barat sama kereta Skyline Run di pagar utara bisa dinaikin beneran. Tiap wahana ada dua cara naik — pakai 🎟️ tiket, bisa dapet hadiah + 10 koin, atau gratis cuma buat nikmatin pemandangan. Pakai tiket kalau mau hadiahnya, gratisan buat latihan timing-nya.</p>
  </div>
  <div class="help-panel" data-panel="chat" hidden>
    <ul>
      <li><kbd>Enter</kbd> buat ngobrol, <kbd>Esc</kbd> buat nutup chat</li>
      <li><kbd>1</kbd>–<kbd>7</kbd> buat dadah-dadah, kirim love, joget, ketawa, lompat-lompat, tos, atau peluk — tiga terakhir buat berdua: berdiri dekat dan temanmu ikut</li>
      <li><kbd>Spasi</kbd> buat lompat dikit</li>
      <li><kbd>E</kbd> (atau tombol yang melayang) buat duduk, mancing, metik buah dan bunga, kasih makan bebek, ambil balon, beli jajan, atau naik wahana</li>
    </ul>
  </div>
  <div class="help-panel" data-panel="coins" hidden>
    <p><strong>Bikin tamannya serasa punya kamu:</strong> duduk di bangku sama alas piknik, taburin remah roti buat bebek dari pinggir kolam, jalan ke dermaga buat mancing, metik apa aja yang udah mateng — apel sama jeruk di pohon, stroberi sama blueberry di semak, bunga-bunga di kebun, sama buah apa aja yang lagi keluar dari pohon musimannya — terus ambil balon dari gerobak deket gerbang. Mira, Theo, sama Pim dorong gerobak jajanan keliling taman — panggil salah satu buat es krim, limun, atau popcorn, atau pesan di food truck yang parkir di padang rumput. Apa pun yang kamu lakuin, orang lain bisa liat kok.</p>
    <p><strong>Tempat-tempat yang bisa dicari:</strong> Bianglala di padang rumput barat, komidi putar sama panggung musik sebelah timur air mancur, jalan jajanan di tenggara, sama kolam bebek lewat jalur taman. Kereta Skyline Run muter di balik pagar utara.</p>
  </div>
`;

const helpBody = (): string => pick(HELP_BODY_EN, HELP_BODY_ID);

/** Tab switching for the help screen (feedback 9), delegated once. */
document.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('.help-tab');
  if (!btn) return;
  document.querySelectorAll('#modal-layer .help-tab').forEach((b) => b.classList.toggle('active', b === btn));
  const tab = btn.getAttribute('data-tab');
  document.querySelectorAll<HTMLElement>('#modal-layer .help-panel').forEach((p) => {
    p.hidden = p.getAttribute('data-panel') !== tab;
  });
});
function wireHelp(): void {
  document.getElementById('help-button')?.addEventListener('click', () => {
    setCloset(false, false);
    openModal({ title: t('How to play'), body: helpBody(), actions: [{ label: t('Back to the lobby'), primary: true }] });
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
      ? t('The park is quiet — be the first in')
      : t(players === 1 ? '{count} visitor wandering right now' : '{count} visitors wandering right now', { count: players });
    badge?.classList.add('is-live');
  } catch {
    label.textContent = t('Solo mode available');
    badge?.classList.remove('is-live');
  }
}

const creator = new Creator({
  onEnter: (payload) => {
    void enterPark(payload);
  },
});

// ---- Photo mode (feedback 5) --------------------------------------
const PHOTO_FRAMES = [
  { name: 'None', sticker: '', edge: '' },
  { name: '🌸 Blossom', sticker: '🌸', edge: '#ff9ecb' },
  { name: '🎡 Carnival', sticker: '🎡', edge: '#ffc857' },
  { name: '⭐ Star', sticker: '⭐', edge: '#6bcbef' },
];
let photoFrameIdx = 0;
let photoBar: HTMLDivElement | null = null;

function setPhotoMode(on: boolean): void {
  document.body.classList.toggle('photo-mode', on);
  if (!photoBar) {
    photoBar = document.createElement('div');
    photoBar.className = 'photo-bar';
    photoBar.hidden = true;
    const frameBtn = document.createElement('button');
    frameBtn.type = 'button';
    frameBtn.className = 'photo-btn';
    const refreshFrame = (): void => {
      frameBtn.textContent = '🖼️ ' + t(PHOTO_FRAMES[photoFrameIdx].name);
    };
    frameBtn.addEventListener('click', () => {
      photoFrameIdx = (photoFrameIdx + 1) % PHOTO_FRAMES.length;
      refreshFrame();
      parkAudio.blip(1.3);
    });
    refreshFrame();
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'photo-btn photo-save';
    saveBtn.textContent = t('📸 Save photo');
    saveBtn.addEventListener('click', savePhoto);
    const exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.className = 'photo-btn';
    exitBtn.textContent = t('✕ Done');
    exitBtn.addEventListener('click', () => setPhotoMode(false));
    photoBar.append(frameBtn, saveBtn, exitBtn);
    document.body.appendChild(photoBar);
  }
  photoBar.hidden = !on;
  if (on) parkAudio.blip(1.3);
}

/** Exports the canvas as a PNG, with the chosen frame + sticker burned in. */
function savePhoto(): void {
  const src = handle?.photoCanvas();
  if (!src || src.width === 0) return;
  const out = document.createElement('canvas');
  out.width = src.width;
  out.height = src.height;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(src, 0, 0);
  const frame = PHOTO_FRAMES[photoFrameIdx];
  if (frame.edge) {
    const lw = Math.max(14, Math.round(out.width * 0.014));
    ctx.lineWidth = lw;
    ctx.strokeStyle = frame.edge;
    ctx.strokeRect(lw / 2, lw / 2, out.width - lw, out.height - lw);
    const stickerPx = Math.round(out.width * 0.075);
    ctx.font = `${stickerPx}px serif`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(frame.sticker, out.width - lw - stickerPx * 0.3, lw + stickerPx * 0.25);
    ctx.font = `700 ${Math.round(out.height * 0.032)}px "Baloo 2", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.shadowColor = 'rgba(52,38,63,0.65)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#fff6e6';
    ctx.fillText('Togetherland', lw * 1.4, out.height - lw * 1.2);
    ctx.shadowBlur = 0;
  }
  const a = document.createElement('a');
  a.href = out.toDataURL('image/png');
  a.download = 'togetherland-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '') + '.png';
  a.click();
  parkAudio.blip(1.1);
  hud?.toast(t('📸 Photo saved — share the fun!'));
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.body.classList.contains('photo-mode')) setPhotoMode(false);
});

const REMAP_LABELS: Record<RemapAction, string> = { up: 'Up', left: 'Left', down: 'Down', right: 'Right', sprint: 'Sprint', descend: 'Descend' };

/** KeyboardEvent → Phaser key name for remapping (null = not bindable). */
function phaserKeyName(e: KeyboardEvent): string | null {
  if (e.key === 'Shift') return 'SHIFT';
  if (e.key === ' ') return 'SPACE';
  if (e.key === 'Control') return 'CTRL';
  if (e.key === 'Alt') return 'ALT';
  if (/^[a-zA-Z0-9]$/.test(e.key)) return e.key.toUpperCase();
  return null;
}

type BingoCardItem = { id: string; emoji: string; label: string; found: boolean };
let bingoCardEl: HTMLDivElement | null = null;

/** People-watching bingo card (feedback 6.4), shown while seated. */
function renderBingoCard(card: BingoCardItem[] | null): void {
  if (!card) {
    bingoCardEl?.remove();
    bingoCardEl = null;
    return;
  }
  const hudEl = document.getElementById('hud');
  if (!hudEl) return;
  if (!bingoCardEl) {
    bingoCardEl = document.createElement('div');
    bingoCardEl.className = 'bingo-card';
    hudEl.appendChild(bingoCardEl);
  }
  bingoCardEl.replaceChildren();
  const title = document.createElement('div');
  title.className = 'bingo-title';
  title.textContent = t('🪑 Bingo card');
  bingoCardEl.appendChild(title);
  for (const item of card) {
    const row = document.createElement('div');
    row.className = 'bingo-item' + (item.found ? ' found' : '');
    row.textContent = `${item.found ? '✅' : item.emoji} ${item.label}`;
    bingoCardEl.appendChild(row);
  }
}

let handle: ParkHandle | null = null;
let hud: ParkHud | null = null;
let batterySaverNow = false;
let booting = false;

/** On phones the wardrobe lives in a bottom sheet over the dressing room. */
function setCloset(open: boolean, restoreFocus = true): void {
  const lobby = document.getElementById('lobby');
  if (!lobby) return;
  const button = document.getElementById('mobile-dress');
  const closet = document.getElementById('closet');
  lobby.classList.toggle('is-closet-open', open);
  button?.setAttribute('aria-expanded', String(open));
  if (closet) {
    if (open) {
      closet.setAttribute('role', 'dialog');
      closet.setAttribute('aria-modal', 'true');
    } else {
      closet.removeAttribute('role');
      closet.removeAttribute('aria-modal');
    }
  }
  if (open) {
    // Let the sheet become visible before moving focus into it.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (lobby.classList.contains('is-closet-open')) {
          document.getElementById('close-closet')?.focus({ preventScroll: true });
        }
      });
    });
    return;
  }
  if (restoreFocus && closet?.contains(document.activeElement)) {
    button?.focus({ preventScroll: true });
  }
}

/* ---------------------------------------------------------- */
/* Screens: splash → dressing room → park                     */
/* ---------------------------------------------------------- */

function showGameScreen(): void {
  creator.stopPortrait();
  setCloset(false, false);
  const splash = document.getElementById('splash');
  const lobby = document.getElementById('lobby');
  const game = document.getElementById('game-screen');
  const loading = document.getElementById('loading-screen');
  if (splash) splash.hidden = true;
  if (lobby) lobby.hidden = true;
  if (game) game.hidden = false;
  if (loading) loading.hidden = false;
  document.body.classList.add('is-playing');
}

function showLobby(): void {
  setCloset(false, false);
  const splash = document.getElementById('splash');
  const game = document.getElementById('game-screen');
  const loading = document.getElementById('loading-screen');
  const lobby = document.getElementById('lobby');
  if (splash) splash.hidden = true;
  if (game) game.hidden = true;
  if (loading) loading.hidden = true;
  if (lobby) lobby.hidden = false;
  document.body.classList.remove('is-playing', 'game-ready');
  creator.startPortrait();
  paintLobby();
  window.scrollTo({ top: 0 });
}

function paintLobby(): void {
  const note = document.getElementById('dressing-note');
  const door = document.getElementById('room-door');
  const name = loadProfile()?.name.trim();
  if (note) {
    note.textContent = name
      ? t('Welcome back, {name}. Your look is saved on this device.', { name })
      : t('Make a little you — your look is saved on this device.');
  }
  if (door) door.title = name ? t('Enter the park as {name}', { name }) : t('Enter the park');
}

/** The splash is a few seconds of hello, then it hands over to the lobby. */
function runSplash(): void {
  const splash = document.getElementById('splash');
  if (!splash) {
    showLobby();
    return;
  }
  const started = performance.now();
  let leaving = false;

  const endSplash = () => {
    if (leaving) return;
    leaving = true;
    splash.classList.add('is-leaving');
    window.setTimeout(() => {
      splash.hidden = true;
      showLobby();
    }, 540);
  };

  splash.addEventListener('pointerdown', endSplash);
  splash.addEventListener('keydown', endSplash);
  window.addEventListener('keydown', (event) => {
    if (splash.hidden) return;
    if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      endSplash();
    } else if (!event.metaKey && !event.ctrlKey && !event.altKey) {
      endSplash();
    }
  });

  void waitForFonts().then(() => {
    const elapsed = performance.now() - started;
    window.setTimeout(endSplash, Math.max(700, 2250 - elapsed));
  });
  // Safety net if the fonts never settle.
  window.setTimeout(endSplash, 4200);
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
  clearBootWatchdog();
  const loading = document.getElementById('loading-screen');
  if (loading) loading.hidden = true;
  document.body.classList.add('game-ready');
}

/* ---------------------------------------------------------- */
/* Boot watchdog: never leave a visitor staring at a spinner  */
/* ---------------------------------------------------------- */

let bootWatchdog = 0;

/** Reveal the reload affordance when the park is taking far too long. */
function revealStuckBoot(): void {
  const loading = document.getElementById('loading-screen');
  if (!loading || loading.hidden || document.body.classList.contains('game-ready')) return;
  const sub = document.getElementById('loading-sub');
  if (sub && !sub.dataset.stuck) {
    sub.dataset.stuck = '1';
    sub.textContent = t('This is taking longer than usual — tap reload if the gates stay shut.');
  }
  const btn = document.getElementById('loading-reload');
  if (btn) btn.hidden = false;
}

function armBootWatchdog(): void {
  clearBootWatchdog();
  // Slow phones legitimately take a while (chunk fetch + first paint);
  // 12s is past every healthy boot we measured, short enough to rescue
  // a genuinely stuck one.
  bootWatchdog = window.setTimeout(revealStuckBoot, 12000);
}

function clearBootWatchdog(): void {
  if (bootWatchdog) {
    window.clearTimeout(bootWatchdog);
    bootWatchdog = 0;
  }
}

function wireBootWatchdog(): void {
  document.getElementById('loading-reload')?.addEventListener('click', () => {
    window.location.reload();
  });
  // Errors thrown inside Phaser's async boot never reach enterPark's
  // try/catch — surface the same way out instead of freezing silently.
  window.addEventListener('error', revealStuckBoot);
  window.addEventListener('unhandledrejection', revealStuckBoot);
}

async function enterPark(payload: { name: string; pass?: string; look: Parameters<typeof createPark>[0]['look']; mode: 'online' | 'solo' }): Promise<void> {
  // The rotate gate covers the screen in portrait, but never trust a tap
  // alone (programmatic clicks, switch devices): refuse to boot sideways.
  if (booting || handle || isPortraitPhone()) return;
  void lockLandscape();
  booting = true;
  parkAudio.unlock();
  parkAudio.setEnabled(soundOn);
  closeModal();
  showGameScreen();
  const sub = document.getElementById('loading-sub');
  if (sub) {
    delete sub.dataset.stuck;
    sub.textContent = payload.mode === 'online' ? t('Opening the gates and finding friends…') : t('Opening the gates…');
  }
  const reloadBtn = document.getElementById('loading-reload');
  if (reloadBtn) reloadBtn.hidden = true;
  armBootWatchdog();

  await waitForFonts();

  try {
    const { createPark: freshPark, batterySaverInitial } = await import('./game/park');
    batterySaverNow = batterySaverInitial();
    handle = freshPark({ name: payload.name, look: payload.look, pass: payload.pass }, payload.mode, {
      onReady: () => {
        if (!handle) return;
        finishBoot();
        if (payload.mode === 'online') {
          hud?.toast(t('The gates are open — say hi to whoever wanders by.'));
        }
      },
      onNet: (state) => hud?.setNet(state),
      onPeople: (total, online) => hud?.setPeople(total, online),
      onChat: (name, text, self) => hud?.addChat(name, text, self),
      onZone: (zone) => hud?.setZone(zone),
      onToast: (text) => hud?.toast(text),
      onPrompt: (prompt) => hud?.setPrompt(prompt),
      onAct: (_kind, detail) => hud?.toast(detail),
      onState: (state) => hud?.setState(state),
      onGame: (state) => hud?.setGame(state),
      onEventBadge: (text) => hud?.setEventBadge(text),
      onHudIdle: (idle) => hud?.setIdleDim(idle),
      onBingo: (card) => renderBingoCard(card),
      onQuestGuide: (guide) => hud?.setGuide(guide),
      onVehicle: (state) => hud?.setVehicle(state),
    });

    const active = handle;
    hud = new ParkHud({
      name: payload.name,
      look: payload.look,
      mode: payload.mode,
      onChat: (text) => active.say(text),
      onEmote: (kind) => active.emote(kind),
      onAct: (kind) => active.act(kind),
      onVehicleToggle: () => hud?.setVehicle(active.toggleVehicle()),
      onPhoto: () => setPhotoMode(true),
      onFlyClimb: (held) => active.setFlyClimb(held),
      onFlyDescend: (held) => active.setFlyDescend(held),
      onGameQuit: () => active.quitGame(),
      onGameStop: () => active.pressGameAction(),
      onChatOpen: (open) => active.setChatting(open),
      onStick: (x, y) => active.setStick(x, y),
      onLeave: () => askLeave(),
      onSound: () => toggleSound(),
      onHelp: () => {
        openModal({
          title: t('How to play'),
          body: helpBody()
            + `<div class="vol-row"><label>🎵 ${t('Music')} <input id="vol-music" type="range" min="0" max="100" value="${Math.round(parkAudio.musicVolume * 100)}"></label><label>🔊 ${t('Sound effects')} <input id="vol-sfx" type="range" min="0" max="100" value="${Math.round(parkAudio.sfxVolume * 100)}"></label></div>`
            + `<div class="remap-row"><span>⌨️ ${t('Keys')}</span>${(['up', 'left', 'down', 'right', 'sprint', 'descend'] as RemapAction[]).map((a) => `<button type="button" class="remap-btn" data-remap="${a}">${t(REMAP_LABELS[a])}: ${keyFor(a)}</button>`).join('')}</div>`,
          actions: [
            {
              label: `${t('Reduce motion')}: ${reduceMotion() ? t('On') : t('Off')}`,
              onClick: () => {
                setReduceMotion(!reduceMotion());
                hud?.toast(reduceMotion() ? t('🍃 Reduce motion on — calmer camera, fewer particles.') : t('🍃 Reduce motion off.'));
              },
            },
            {
              label: `${t('Text size')}: ${textScale() > 1 ? t('Large') : t('Normal')}`,
              onClick: () => {
                setTextScale(textScale() <= 1);
                hud?.toast(t('🔠 Text size updated — name tags and bubbles follow too.'));
              },
            },
            {
              label: `${t('Battery saver')}: ${batterySaverNow ? t('On') : t('Off')}`,
              onClick: () => {
                batterySaverNow = !batterySaverNow;
                active.setBatterySaver(batterySaverNow);
                hud?.toast(batterySaverNow ? t('🔋 Battery saver on — 30 fps, fewer effects.') : t('🔋 Battery saver off.'));
              },
            },
            { label: t('Back to the park'), primary: true },
          ],
        });
        requestAnimationFrame(() => {
          const m = document.getElementById('vol-music') as HTMLInputElement | null;
          const s = document.getElementById('vol-sfx') as HTMLInputElement | null;
          m?.addEventListener('input', () => parkAudio.setMusicVolume(Number(m.value) / 100));
          s?.addEventListener('input', () => { parkAudio.setSfxVolume(Number(s.value) / 100); if (Number(s.value) > 0) parkAudio.sfx('pop'); });
          // Key remapping (feedback 12): click a binding, press a key.
          document.querySelectorAll<HTMLButtonElement>('[data-remap]').forEach((btn) => {
            const action = btn.dataset.remap as RemapAction;
            btn.addEventListener('click', () => {
              const prev = btn.textContent;
              btn.textContent = '⌨️ ' + t('Press a key…');
              const onKey = (e: KeyboardEvent): void => {
                e.preventDefault();
                e.stopPropagation();
                window.removeEventListener('keydown', onKey, true);
                const name = phaserKeyName(e);
                if (name) {
                  setKeyFor(action, name);
                  btn.textContent = `${t(REMAP_LABELS[action])}: ${name}`;
                  hud?.toast(t('⌨️ Keys updated — they apply next park visit.'));
                } else {
                  btn.textContent = prev;
                }
              };
              window.addEventListener('keydown', onKey, true);
            });
          });
        });
      },
      snapshot: () => active.snapshot(),
      onGuide: (x, y, name) => active.setGuide({ x, y, name }),
      onGuideClear: () => active.setGuide(null),
    });
    // Rotated mid-boot? Start asleep behind the gate instead of rendering.
    active.setLoopSleep(isPortraitPhone());
    hud.setVehicle(active.vehicleState());
    hud.setSound(soundOn);
    hud.setNet(payload.mode === 'online' ? 'connecting' : 'solo');

    // No fake-ready fallback: if the first frame never reports back, the
    // boot watchdog offers a reload instead of hiding the loading screen
    // over a black canvas.
  } catch (error) {
    showLobby();
    booting = false;
    openModal({
      title: t('The gates jammed'),
      body: '<p>' + t('The park ran into a tangle of bunting. Try again — or take a solo stroll while we untangle it.') + '</p>',
      actions: [{ label: t('Back to the dressing room'), primary: true }],
    });
    console.error(error);
    return;
  } finally {
    booting = false;
  }
}

function askLeave(): void {
  openModal({
    title: t('Leave the park?'),
    body: '<p>' + t('Your visitor pass and look are saved on this device. The park will keep the lights on for you.') + '</p>',
    actions: [
      { label: t('Stay'), onClick: () => undefined },
      {
        label: t('Leave the park'),
        primary: true,
        onClick: () => {
          leavePark();
        },
      },
    ],
  });
}

function leavePark(): void {
  setPhotoMode(false);
  renderBingoCard(null);
  parkAudio.stopMusic();
  hud?.destroy();
  hud = null;
  handle?.leave();
  handle = null;
  closeModal();
  showLobby();
  window.setTimeout(() => void refreshParkStatus(), 350);
}

creator.mount();
wireRotateGate();
wireBootWatchdog();
wireLang();
wireSound();
wireHelp();
paintLobby();
runSplash();
void refreshParkStatus();
window.setInterval(refreshParkStatus, 20000);

// The door in the room leads to the park, same as the button in the wardrobe.
document.getElementById('room-door')?.addEventListener('click', () => {
  document.getElementById('enter-online')?.click();
});

document.getElementById('mobile-dress')?.addEventListener('click', () => {
  setCloset(true);
});
document.getElementById('close-closet')?.addEventListener('click', () => {
  setCloset(false);
});
document.getElementById('closet-scrim')?.addEventListener('click', () => {
  setCloset(false);
});
document.getElementById('mobile-enter')?.addEventListener('click', () => {
  setCloset(false, false);
  document.getElementById('enter-online')?.click();
});

window.matchMedia('(min-width: 901px)').addEventListener('change', (event) => {
  if (event.matches) setCloset(false, false);
});

window.addEventListener('keydown', (event) => {
  if (isModalOpen()) return;
  const lobby = document.getElementById('lobby');
  if (event.key === 'Escape') {
    if (lobby && !lobby.hidden && lobby.classList.contains('is-closet-open')) {
      event.preventDefault();
      setCloset(false);
      return;
    }
    (document.activeElement as HTMLElement | null)?.blur();
  }
  // Enter from the dressing-room floor walks you out the door.
  if (event.key === 'Enter' && lobby && !lobby.hidden && !lobby.classList.contains('is-closet-open')) {
    const active = document.activeElement;
    if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) return;
    if (active instanceof HTMLButtonElement) return;
    event.preventDefault();
    document.getElementById('enter-online')?.click();
  }
});
