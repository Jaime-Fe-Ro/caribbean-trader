// The 19 trade goods. All economy tuning for goods lives in this table.

export type Category = 'essential' | 'raw' | 'finished' | 'colonial' | 'import';

export const CATEGORY_NAMES: Record<Category, string> = {
  essential: 'Essentials',
  raw: 'Raw materials',
  finished: 'Finished goods',
  colonial: 'Colonial goods',
  import: 'European imports',
};

export interface Good {
  id: string;
  name: string;
  category: Category;
  /** Price in gold per barrel when a town holds exactly its target stock. */
  price: number;
  /** Barrels eaten per day by 1,000 townsfolk. */
  use: number;
  /** Extra barrels per day that each governor town ships to Europe. */
  exported?: number;
  /** Barrels of other goods needed to make one barrel. */
  inputs?: Record<string, number>;
}

export const GOODS: Good[] = [
  { id: 'wood', name: 'Wood', category: 'essential', price: 24, use: 0.5 },
  { id: 'bricks', name: 'Bricks', category: 'essential', price: 30, use: 0.35 },
  { id: 'wheat', name: 'Wheat', category: 'essential', price: 34, use: 0.7 },
  { id: 'fruit', name: 'Fruit', category: 'essential', price: 32, use: 0.6 },
  { id: 'sugar', name: 'Sugar', category: 'raw', price: 52, use: 0.2 },
  { id: 'cotton', name: 'Cotton', category: 'raw', price: 58, use: 0.12 },
  { id: 'hemp', name: 'Hemp', category: 'raw', price: 48, use: 0.1 },
  { id: 'salt', name: 'Salt', category: 'raw', price: 40, use: 0.15 },
  { id: 'rum', name: 'Rum', category: 'finished', price: 118, use: 0.28, inputs: { sugar: 0.6, wood: 0.1 } },
  { id: 'cloth', name: 'Cloth', category: 'finished', price: 150, use: 0.18, inputs: { cotton: 0.7, dyes: 0.08 } },
  { id: 'rope', name: 'Rope', category: 'finished', price: 104, use: 0.15, inputs: { hemp: 0.8 } },
  { id: 'meat', name: 'Salt meat', category: 'finished', price: 92, use: 0.28, inputs: { salt: 0.3 } },
  { id: 'coffee', name: 'Coffee', category: 'colonial', price: 160, use: 0.08, exported: 1.4 },
  { id: 'cocoa', name: 'Cocoa', category: 'colonial', price: 172, use: 0.08, exported: 1.4 },
  { id: 'tobacco', name: 'Tobacco', category: 'colonial', price: 186, use: 0.12, exported: 1.6 },
  { id: 'dyes', name: 'Dyes', category: 'colonial', price: 145, use: 0.05, exported: 1 },
  { id: 'tools', name: 'Tools', category: 'import', price: 138, use: 0.15 },
  { id: 'wine', name: 'Wine', category: 'import', price: 180, use: 0.12 },
  { id: 'spices', name: 'Spices', category: 'import', price: 240, use: 0.07 },
];

export const G = GOODS.length;

export const goodIndex: Record<string, number> = Object.fromEntries(GOODS.map((g, i) => [g.id, i]));
