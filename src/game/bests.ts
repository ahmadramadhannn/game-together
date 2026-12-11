import { t } from '../i18n';

/** Personal bests, NPC records, medals and gentle difficulty (feedback 6.3).
 *  Stored per mini-game: best score (stars/%/goals), best time, and a
 *  signed win/loss streak that nudges difficulty — lose a few and the
 *  stars fall slower; win a few and they come faster. */

export type MedalTier = 'bronze' | 'silver' | 'gold';

interface GameBest {
  score?: number;
  timeMs?: number;
  streak?: number;
}

const KEY = 'togetherland-bests-v1';

function load(): Record<string, GameBest> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, GameBest>;
  } catch {
    return {};
  }
}

function save(all: Record<string, GameBest>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* private mode: bests just don't persist */
  }
}

/** Display names for the six booth games, keyed by GameId. */
export const GAME_LABELS: Record<string, string> = {
  'game-flag-dash': 'Flag Dash',
  'game-hide-seek': 'Hide & Seek',
  'game-cow': 'Milly’s Milk Bar',
  'game-splash': 'Splash Dash',
  'game-stars': 'Star Catch',
  'game-football': 'Matchday Pitch',
};

/** Medal thresholds per game: [bronze, silver, gold]. Scores count up,
 *  times count down (lower is better). */
const MEDALS: Record<string, { score?: [number, number, number]; timeMs?: [number, number, number] }> = {
  'game-stars': { score: [6, 9, 12] },
  'game-cow': { score: [50, 65, 75] },
  'game-football': { score: [2, 3, 5] },
  'game-flag-dash': { timeMs: [42000, 34000, 28000] },
  'game-splash': { timeMs: [42000, 34000, 28000] },
  'game-hide-seek': { timeMs: [75000, 55000, 40000] },
};

interface NpcRecord {
  name: string;
  kind: 'score' | 'time' | 'text';
  value: number | string;
  /** Verb template key for score/time records, e.g. 'caught'. */
  verb?: string;
}

/** Resident records to beat — they work in solo mode too. */
const NPC_RECORDS: Record<string, NpcRecord> = {
  'game-stars': { name: 'Juniper', kind: 'score', value: 12, verb: 'caught' },
  'game-cow': { name: 'Bram', kind: 'score', value: 75, verb: 'milked' },
  'game-football': { name: 'Milo & Juniper', kind: 'text', value: '5–3' },
  'game-flag-dash': { name: 'Tomas', kind: 'time', value: 29400, verb: 'ran' },
  'game-splash': { name: 'Poppy', kind: 'time', value: 26100, verb: 'splashed' },
  'game-hide-seek': { name: 'Wren', kind: 'time', value: 41800, verb: 'found' },
};

const seconds = (ms: number): string => `${(ms / 1000).toFixed(1)}s`;

function formatRecord(gameId: string, rec: NpcRecord): string {
  if (rec.kind === 'text') return t('{name} won {score}', { name: rec.name, score: String(rec.value) });
  if (rec.kind === 'time') {
    if (rec.verb === 'ran') return t('{name} ran {s}', { name: rec.name, s: seconds(rec.value as number) });
    if (rec.verb === 'splashed') return t('{name} splashed {s}', { name: rec.name, s: seconds(rec.value as number) });
    return t('{name} found them in {s}', { name: rec.name, s: seconds(rec.value as number) });
  }
  if (gameId === 'game-cow') return t('{name} milked {n}%', { name: rec.name, n: rec.value });
  return t('{name} caught {n} stars', { name: rec.name, n: rec.value });
}

/** The booth-card line: "⭐ Record to beat: Juniper caught 12 stars". */
export function npcRecordLine(gameId: string): string | null {
  const rec = NPC_RECORDS[gameId];
  if (!rec) return null;
  return t('⭐ Record to beat: {rec}', { rec: formatRecord(gameId, rec) });
}

/** The visitor's own best on a booth card, or null before the first run. */
export function bestLine(gameId: string): string | null {
  const best = load()[gameId];
  if (!best) return null;
  let what: string | null = null;
  if (best.score !== undefined) {
    if (gameId === 'game-stars') what = t('⭐ {n} stars', { n: best.score });
    else if (gameId === 'game-cow') what = t('🥛 {n}% milked', { n: best.score });
    else if (gameId === 'game-football') what = t('⚽ {n} goals', { n: best.score });
  }
  if (!what && best.timeMs !== undefined) {
    const icon = gameId === 'game-splash' ? '💦' : gameId === 'game-hide-seek' ? '🙈' : '🏁';
    what = `${icon} ${seconds(best.timeMs)}`;
  }
  return what ? t('🏆 Your best: {best}', { best: what }) : null;
}

/** Difficulty multiplier from the win/loss streak: losing softens the
 *  game (slower stars), winning makes it spicier. Clamped 0.85–1.15. */
export function difficultyFor(gameId: string): number {
  const streak = load()[gameId]?.streak ?? 0;
  return Math.min(1.15, Math.max(0.85, 1 + streak * 0.05));
}

export interface BestOutcome {
  newBest: boolean;
  medal?: MedalTier;
  beatNpc?: string;
  /** Signed win/loss streak after this run (wardrobe unlocks read it). */
  streak: number;
}

/** Records a finished run: updates the bests and streak, works out any
 *  medal earned by this run and whether a resident record was beaten. */
export function recordResult(gameId: string, score: number | undefined, timeMs: number | undefined, won: boolean): BestOutcome {
  const all = load();
  const cur: GameBest = all[gameId] ?? {};
  let newBest = false;
  if (score !== undefined && (cur.score === undefined || score > cur.score)) {
    cur.score = score;
    newBest = true;
  }
  if (timeMs !== undefined && (cur.timeMs === undefined || timeMs < cur.timeMs)) {
    cur.timeMs = timeMs;
    newBest = true;
  }
  const streak = cur.streak ?? 0;
  cur.streak = won ? (streak > 0 ? streak + 1 : 1) : streak < 0 ? streak - 1 : -1;
  cur.streak = Math.max(-3, Math.min(3, cur.streak));
  all[gameId] = cur;
  save(all);

  let medal: MedalTier | undefined;
  const th = MEDALS[gameId];
  if (th) {
    const tiers: MedalTier[] = ['bronze', 'silver', 'gold'];
    if (score !== undefined && th.score) {
      th.score.forEach((need, i) => { if (score >= need) medal = tiers[i]; });
    }
    if (timeMs !== undefined && th.timeMs) {
      th.timeMs.forEach((limit, i) => { if (timeMs <= limit) medal = tiers[i]; });
    }
  }

  let beatNpc: string | undefined;
  const rec = NPC_RECORDS[gameId];
  if (rec) {
    if (rec.kind === 'score' && score !== undefined && score > (rec.value as number)) beatNpc = rec.name;
    else if (rec.kind === 'time' && timeMs !== undefined && timeMs < (rec.value as number)) beatNpc = rec.name;
    else if (rec.kind === 'text' && won && (score ?? 0) >= 4) beatNpc = rec.name;
  }
  return { newBest, medal, beatNpc, streak: cur.streak ?? 0 };
}
