/** Snacks and the park's food kiosks, shared by the client, server, worker and
 *  the NPC life planner so menus and buy allowlists never drift apart. */

export type SnackKind =
  | 'icecream'
  | 'popcorn'
  | 'lemonade'
  | 'coffee'
  | 'cake'
  | 'burger'
  | 'noodles'
  | 'candyfloss'
  | 'toffeeapple'
  | 'pretzel';

export interface SnackInfo {
  /** Display name (also an i18n key). */
  label: string;
  note: string;
  price: number;
}

export const SNACK_INFO: Record<SnackKind, SnackInfo> = {
  icecream: { label: 'Ice cream', note: 'A strawberry swirl in a crisp waffle cone.', price: 2 },
  popcorn: { label: 'Popcorn', note: 'A warm paper cone, buttered and salted.', price: 3 },
  lemonade: { label: 'Lemonade', note: 'Ice-cold and freshly squeezed, with a lemon wheel.', price: 2 },
  coffee: { label: 'Coffee', note: 'A frothy latte with a cocoa dusting — slower than the rides, warmer than the sun.', price: 2 },
  cake: { label: 'Cake', note: 'A thick slice of strawberry shortcake with whipped cream.', price: 3 },
  burger: { label: 'Burger', note: 'A hot grilled burger with melted cheese and crisp lettuce.', price: 5 },
  noodles: { label: 'Noodles', note: 'A steaming bowl of broth noodles with scallions and a soft egg.', price: 5 },
  candyfloss: { label: 'Candy floss', note: 'A cloud of spun pink sugar on a paper cone.', price: 3 },
  toffeeapple: { label: 'Toffee apple', note: 'A crisp apple in a glossy red caramel shell.', price: 3 },
  pretzel: { label: 'Pretzel', note: 'A warm twisted pretzel with big flakes of salt.', price: 3 },
};

export const SNACK_KINDS = Object.keys(SNACK_INFO) as SnackKind[];

export function isSnackKind(kind: string): kind is SnackKind {
  return Object.prototype.hasOwnProperty.call(SNACK_INFO, kind);
}

/** Item kinds allowed through the servers' `buy` action (snacks + scarf). */
export const BUYABLE_KINDS: string[] = [...SNACK_KINDS, 'scarf'];

export interface KioskDef {
  /** Remote-action target id; the life planner uses the same id. */
  id: string;
  /** Label painted on the world stall prop. */
  label: string;
  /** Place noun for "Order at the {name}" prompts. */
  venue: string;
  title: string;
  eyebrow: string;
  blurb: string;
  icon: string;
  menu: SnackKind[];
}

export const KIOSKS: KioskDef[] = [
  {
    id: 'stall-popcorn',
    label: 'Popcorn',
    venue: 'popcorn stall',
    title: 'The popcorn stall',
    eyebrow: 'SNACK KIOSK',
    blurb: 'Freshly popped and still warm — the queue moves fast.',
    icon: '🍿',
    menu: ['popcorn'],
  },
  {
    id: 'stall-lemonade',
    label: 'Lemonade',
    venue: 'lemonade stand',
    title: 'The lemonade stand',
    eyebrow: 'SNACK KIOSK',
    blurb: 'Squeezed to order, ice-cold and just sharp enough.',
    icon: '🥤',
    menu: ['lemonade'],
  },
  {
    id: 'stall-ice-cream',
    label: 'Ice cream',
    venue: 'ice cream parlour',
    title: 'The ice cream parlour',
    eyebrow: 'SNACK KIOSK',
    blurb: 'Scoops for every visit, come rain or shine.',
    icon: '🍦',
    menu: ['icecream'],
  },
  {
    id: 'stall-cafe',
    label: 'Cafe',
    venue: 'cafe',
    title: 'The park cafe',
    eyebrow: 'PARK CAFE',
    blurb: 'Warm drinks and sweet slices — pull up a chair and watch the park go by.',
    icon: '☕',
    menu: ['coffee', 'cake'],
  },
  {
    id: 'stall-candy-floss',
    label: 'Candy floss',
    venue: 'candy floss stall',
    title: 'The candy floss stall',
    eyebrow: 'SNACK KIOSK',
    blurb: 'Pink clouds spun fresh at the counter.',
    icon: '🍭',
    menu: ['candyfloss'],
  },
  {
    id: 'stall-toffee-apples',
    label: 'Toffee apples',
    venue: 'toffee apple stall',
    title: 'The toffee apple stall',
    eyebrow: 'SNACK KIOSK',
    blurb: 'Glossy caramel apples on sticks, crackly to the bite.',
    icon: '🍎',
    menu: ['toffeeapple'],
  },
  {
    id: 'stall-pretzels',
    label: 'Pretzels',
    venue: 'pretzel bakery',
    title: 'The pretzel bakery',
    eyebrow: 'SNACK KIOSK',
    blurb: 'Fresh from the oven, twisted by hand and salted just right.',
    icon: '🥨',
    menu: ['pretzel'],
  },
  {
    id: 'stall-restaurant',
    label: 'Restaurant',
    venue: 'restaurant',
    title: 'The park restaurant',
    eyebrow: 'PARK RESTAURANT',
    blurb: 'Hot plates from the grill and the soup pot — a proper sit-down bite between rides.',
    icon: '🍽️',
    menu: ['burger', 'noodles'],
  },
];

export function kioskById(id: string): KioskDef | undefined {
  return KIOSKS.find((k) => k.id === id);
}

export function kioskByLabel(label: string | undefined): KioskDef | undefined {
  return label ? KIOSKS.find((k) => k.label === label) : undefined;
}
