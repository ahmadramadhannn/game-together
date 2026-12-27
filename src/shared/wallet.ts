/**
 * The visitor wallet: ⭐ coins earned around the park buy 🎟️ tickets at
 * the ticket booth by the gates, and tickets are spent to play the game
 * booths. Coins come from the things the park already rewards — a landed
 * fish, ripe fruit picked, ducks fed — so the loop is complete without any
 * real money. The wallet lives on the visitor pass (see data/profile.ts),
 * the same place the name tag and look are kept.
 */

export interface Wallet {
  tickets: number;
  coins: number;
  /** Games paid for and played. */
  plays: number;
  /** Games finished with a prize (or a ticket won back). */
  wins: number;
}

/** Every visitor steps in with enough to try the booths straight away. */
export const STARTING_WALLET: Wallet = { tickets: 3, coins: 12, plays: 0, wins: 0 };

/** Coins for the park's everyday kindnesses. */
export const COIN_REWARDS = {
  fish: 3,
  boot: 1,
  pick: 2,
  feed: 2,
  balloon: 1,
  photo: 2,
} as const;

export interface TicketPack {
  tickets: number;
  /** Coin price; bigger packs are cheaper per ticket. */
  coins: number;
  label: string;
}

export const TICKET_PACKS: readonly TicketPack[] = [
  { tickets: 1, coins: 6, label: '1 ticket' },
  { tickets: 5, coins: 24, label: '5 tickets — save a little' },
  { tickets: 12, coins: 48, label: '12 tickets — best value' },
];

/** A broke visitor (no tickets, can't afford one) is never locked out. */
export const WELCOME_GIFT_TICKETS = 3;

const MAX_WALLET = 9999;

function clampCount(value: unknown): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : 0;
  return Math.max(0, Math.min(MAX_WALLET, n));
}

/** A wallet from storage may be missing, stale or hand-edited — tame it. */
export function normalizeWallet(raw: unknown): Wallet {
  if (!raw || typeof raw !== 'object') return { ...STARTING_WALLET };
  const data = raw as Partial<Record<keyof Wallet, unknown>>;
  return {
    tickets: clampCount(data.tickets),
    coins: clampCount(data.coins),
    plays: clampCount(data.plays),
    wins: clampCount(data.wins),
  };
}

export function canAffordPack(wallet: Wallet, pack: TicketPack): boolean {
  return wallet.coins >= pack.coins;
}

/** Spends coins (snacks, treats); returns the new wallet, or null if short. */
export function spendCoins(wallet: Wallet, amount: number): Wallet | null {
  if (amount <= 0 || wallet.coins < amount) return null;
  return { ...wallet, coins: wallet.coins - Math.floor(amount) };
}

/** Spends coins on a ticket pack; returns the new wallet, or null if short. */
export function buyPack(wallet: Wallet, pack: TicketPack): Wallet | null {
  if (!canAffordPack(wallet, pack)) return null;
  return {
    ...wallet,
    tickets: clampCount(wallet.tickets + pack.tickets),
    coins: clampCount(wallet.coins - pack.coins),
  };
}

export function welcomeGiftEligible(wallet: Wallet): boolean {
  const cheapest = Math.min(...TICKET_PACKS.map((p) => p.coins));
  return wallet.tickets === 0 && wallet.coins < cheapest;
}

export function applyWelcomeGift(wallet: Wallet): Wallet {
  if (!welcomeGiftEligible(wallet)) return wallet;
  return { ...wallet, tickets: clampCount(wallet.tickets + WELCOME_GIFT_TICKETS) };
}

export function earnCoins(wallet: Wallet, coins: number): Wallet {
  if (coins <= 0) return wallet;
  return { ...wallet, coins: clampCount(wallet.coins + coins) };
}

/** Pays the ticket price of a game; returns the new wallet, or null if short. */
export function spendTicket(wallet: Wallet, cost: number): Wallet | null {
  if (cost <= 0) return { ...wallet, plays: clampCount(wallet.plays + 1) };
  if (wallet.tickets < cost) return null;
  return {
    ...wallet,
    tickets: clampCount(wallet.tickets - cost),
    plays: clampCount(wallet.plays + 1),
  };
}

export function grantTickets(wallet: Wallet, tickets: number): Wallet {
  if (tickets <= 0) return wallet;
  return { ...wallet, tickets: clampCount(wallet.tickets + tickets) };
}

export function recordWin(wallet: Wallet): Wallet {
  return { ...wallet, wins: clampCount(wallet.wins + 1) };
}
