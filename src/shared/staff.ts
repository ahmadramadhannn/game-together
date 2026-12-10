import { DEFAULT_LOOK } from '../data/customization';
import type { Look } from './protocol';

/** The park's resident wanderers. Shared so the server and the solo park agree. */
export interface StaffMember {
  name: string;
  spot: [number, number];
  look: Look;
}

export const STAFF: StaffMember[] = [
  {
    name: 'Milo',
    spot: [1240, 1560],
    look: { ...DEFAULT_LOOK, skin: 3, hairStyle: 'curly', hairColor: 2, hat: 'beanie', hatColor: 4, outfit: 'overalls', outfitColor: 1, shoes: 'boots', shoeColor: 5, accessory: 'scarf', vehicle: 'bicycle' },
  },
  {
    name: 'Poppy',
    spot: [1390, 1540],
    look: { ...DEFAULT_LOOK, skin: 1, hairStyle: 'buns', hairColor: 7, hat: 'sunhat', hatColor: 6, outfit: 'dress', outfitColor: 3, shoes: 'sandals', shoeColor: 2, accessory: 'balloon' },
  },
  {
    name: 'Juniper',
    spot: [900, 1340],
    look: { ...DEFAULT_LOOK, skin: 6, hairStyle: 'bob', hairColor: 0, hat: 'none', hatColor: 0, outfit: 'tshirt', outfitColor: 5, shoes: 'sneakers', shoeColor: 8, accessory: 'glasses' },
  },
  {
    name: 'Finn',
    spot: [1580, 1480],
    look: { ...DEFAULT_LOOK, skin: 2, hairStyle: 'spiky', hairColor: 1, hat: 'cap', hatColor: 2, outfit: 'hoodie', outfitColor: 0, shoes: 'hightops', shoeColor: 6, accessory: 'backpack', vehicle: 'scooter' },
  },
  {
    name: 'Clover',
    spot: [2100, 1470],
    look: { ...DEFAULT_LOOK, skin: 4, hairStyle: 'long', hairColor: 4, hat: 'flower', hatColor: 2, outfit: 'uniform', outfitColor: 7, shoes: 'maryjanes', shoeColor: 0, accessory: 'none' },
  },
  {
    name: 'Suki',
    spot: [760, 1500],
    look: { ...DEFAULT_LOOK, skin: 5, hairStyle: 'ponytail', hairColor: 9, hat: 'bow', hatColor: 5, outfit: 'sweater', outfitColor: 10, shoes: 'boots', shoeColor: 3, accessory: 'balloonBlue' },
  },
  {
    name: 'Bram',
    spot: [1300, 1210],
    look: { ...DEFAULT_LOOK, skin: 8, hairStyle: 'wavy', hairColor: 5, hat: 'cowboy', hatColor: 9, outfit: 'jacket', outfitColor: 2, shoes: 'boots', shoeColor: 1, accessory: 'none', vehicle: 'wheelchair' },
  },
  {
    name: 'Wren',
    spot: [1740, 900],
    look: { ...DEFAULT_LOOK, skin: 0, hairStyle: 'short', hairColor: 10, hat: 'headphones', hatColor: 8, outfit: 'vest', outfitColor: 6, shoes: 'slippers', shoeColor: 4, accessory: 'shades' },
  },
  {
    name: 'Sasa',
    spot: [7400, 3520],
    look: { ...DEFAULT_LOOK, skin: 2, hairStyle: 'ponytail', hairColor: 3, hat: 'sunhat', hatColor: 1, outfit: 'dress', outfitColor: 5, shoes: 'sandals', shoeColor: 3, accessory: 'scarf', vehicle: 'moped' },
  },
  {
    name: 'Dimas',
    spot: [1520, 4950],
    look: { ...DEFAULT_LOOK, skin: 5, hairStyle: 'short', hairColor: 0, hat: 'cap', hatColor: 6, outfit: 'hoodie', outfitColor: 2, shoes: 'sneakers', shoeColor: 1, accessory: 'backpack' },
  },
  // The wider cast: residents of the East, South, Far East and Deep South
  // Gardens, so every lawn has neighbours (see shared/life.ts).
  {
    name: 'Hamish',
    spot: [1300, 820],
    look: { ...DEFAULT_LOOK, skin: 1, hairStyle: 'wavy', hairColor: 4, hat: 'cowboy', hatColor: 3, outfit: 'overalls', outfitColor: 6, shoes: 'boots', shoeColor: 2, accessory: 'none' },
  },
  {
    name: 'Ruth',
    spot: [3650, 1600],
    look: { ...DEFAULT_LOOK, skin: 0, hairStyle: 'long', hairColor: 0, hat: 'sunhat', hatColor: 4, outfit: 'dress', outfitColor: 4, shoes: 'sandals', shoeColor: 5, accessory: 'scarf' },
  },
  {
    name: 'Kenji',
    spot: [4100, 1150],
    look: { ...DEFAULT_LOOK, skin: 4, hairStyle: 'short', hairColor: 1, hat: 'beanie', hatColor: 0, outfit: 'hoodie', outfitColor: 8, shoes: 'sneakers', shoeColor: 3, accessory: 'glasses' },
  },
  {
    name: 'Alba',
    spot: [1400, 2520],
    look: { ...DEFAULT_LOOK, skin: 2, hairStyle: 'buns', hairColor: 5, hat: 'flower', hatColor: 1, outfit: 'sweater', outfitColor: 9, shoes: 'maryjanes', shoeColor: 4, accessory: 'balloonBlue' },
  },
  {
    name: 'Tomas',
    spot: [3800, 2450],
    look: { ...DEFAULT_LOOK, skin: 6, hairStyle: 'buzz', hairColor: 0, hat: 'cap', hatColor: 1, outfit: 'tshirt', outfitColor: 2, shoes: 'hightops', shoeColor: 7, accessory: 'none', vehicle: 'bicycle' },
  },
  {
    name: 'Zola',
    spot: [3350, 1050],
    look: { ...DEFAULT_LOOK, skin: 8, hairStyle: 'curly', hairColor: 2, hat: 'bow', hatColor: 7, outfit: 'dress', outfitColor: 1, shoes: 'sandals', shoeColor: 0, accessory: 'none' },
  },
  {
    name: 'Noor',
    spot: [7000, 1650],
    look: { ...DEFAULT_LOOK, skin: 5, hairStyle: 'long', hairColor: 3, hat: 'bucket', hatColor: 5, outfit: 'raincoat', outfitColor: 1, shoes: 'boots', shoeColor: 4, accessory: 'scarf' },
  },
  {
    name: 'Ines',
    spot: [7600, 4350],
    look: { ...DEFAULT_LOOK, skin: 3, hairStyle: 'bob', hairColor: 6, hat: 'sunhat', hatColor: 2, outfit: 'dress', outfitColor: 6, shoes: 'sandals', shoeColor: 6, accessory: 'glasses' },
  },
  {
    name: 'Pablo',
    spot: [6250, 2550],
    look: { ...DEFAULT_LOOK, skin: 2, hairStyle: 'spiky', hairColor: 7, hat: 'cap', hatColor: 3, outfit: 'vest', outfitColor: 4, shoes: 'sneakers', shoeColor: 2, accessory: 'backpack', vehicle: 'scooter' },
  },
  {
    name: 'Mei',
    spot: [1300, 4450],
    look: { ...DEFAULT_LOOK, skin: 1, hairStyle: 'ponytail', hairColor: 0, hat: 'bow', hatColor: 4, outfit: 'uniform', outfitColor: 3, shoes: 'maryjanes', shoeColor: 1, accessory: 'none' },
  },
  {
    name: 'Olu',
    spot: [2600, 4800],
    look: { ...DEFAULT_LOOK, skin: 9, hairStyle: 'short', hairColor: 1, hat: 'beanie', hatColor: 7, outfit: 'jacket', outfitColor: 5, shoes: 'hightops', shoeColor: 0, accessory: 'none', vehicle: 'wheelchair' },
  },
  {
    name: 'Freya',
    spot: [800, 5450],
    look: { ...DEFAULT_LOOK, skin: 0, hairStyle: 'long', hairColor: 8, hat: 'flower', hatColor: 3, outfit: 'sweater', outfitColor: 2, shoes: 'boots', shoeColor: 6, accessory: 'balloon' },
  },
];
