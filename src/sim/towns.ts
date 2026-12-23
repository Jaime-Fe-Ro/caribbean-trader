// Towns and nations. Coordinates are real; ownership is roughly 1670s.

export type NationId = 'spain' | 'england' | 'france' | 'netherlands';

export interface Nation {
  id: NationId;
  name: string;
  adjective: string;
  color: string;
  capital: string;
}

export const NATIONS: Record<NationId, Nation> = {
  england: { id: 'england', name: 'England', adjective: 'English', color: '#c23b36', capital: 'Port Royal' },
  france: { id: 'france', name: 'France', adjective: 'French', color: '#3f6fc4', capital: 'Fort-Royal' },
  netherlands: { id: 'netherlands', name: 'Netherlands', adjective: 'Dutch', color: '#e0812c', capital: 'Willemstad' },
  spain: { id: 'spain', name: 'Spain', adjective: 'Spanish', color: '#e3b52c', capital: 'Havana' },
};
export const NATION_IDS = Object.keys(NATIONS) as NationId[];

export interface Town {
  name: string;
  nation: NationId;
  lon: number;
  lat: number;
  pop: number;
  makes: string[];
  /** Governor towns receive European imports and export colonial goods. */
  governor?: boolean;
  /** Which side of the marker the map label sits on. */
  label?: 'left' | 'right' | 'top' | 'bottom';
}

export const TOWNS: Town[] = [
  { name: 'Havana', nation: 'spain', lon: -82.36, lat: 23.13, pop: 6800, governor: true, makes: ['tobacco', 'sugar', 'rum', 'fruit'], label: 'top' },
  { name: 'Santiago', nation: 'spain', lon: -75.82, lat: 20.0, pop: 3600, makes: ['sugar', 'rum', 'wood', 'cocoa'], label: 'bottom' },
  { name: 'Santo Domingo', nation: 'spain', lon: -69.93, lat: 18.47, pop: 5200, governor: true, makes: ['wheat', 'sugar', 'salt', 'meat'], label: 'bottom' },
  { name: 'San Juan', nation: 'spain', lon: -66.11, lat: 18.46, pop: 3400, makes: ['coffee', 'fruit', 'bricks'], label: 'top' },
  { name: 'Veracruz', nation: 'spain', lon: -96.13, lat: 19.2, pop: 4800, makes: ['dyes', 'cotton', 'bricks', 'wheat'], label: 'right' },
  { name: 'Campeche', nation: 'spain', lon: -90.53, lat: 19.85, pop: 2900, makes: ['wood', 'dyes', 'salt', 'hemp'], label: 'right' },
  { name: 'Tampico', nation: 'spain', lon: -97.8, lat: 22.25, pop: 1900, makes: ['meat', 'wheat', 'cotton'], label: 'right' },
  { name: 'Cartagena', nation: 'spain', lon: -75.53, lat: 10.42, pop: 6200, governor: true, makes: ['coffee', 'bricks', 'cloth', 'wheat'], label: 'left' },
  { name: 'Portobelo', nation: 'spain', lon: -79.65, lat: 9.55, pop: 2700, makes: ['wood', 'fruit', 'cocoa'], label: 'top' },
  { name: 'Maracaibo', nation: 'spain', lon: -71.55, lat: 11.0, pop: 3300, makes: ['cocoa', 'hemp', 'salt', 'meat'], label: 'top' },
  { name: 'La Guaira', nation: 'spain', lon: -66.93, lat: 10.6, pop: 3900, makes: ['cocoa', 'coffee', 'wheat'], label: 'top' },
  { name: 'Port of Spain', nation: 'spain', lon: -61.51, lat: 10.65, pop: 1800, makes: ['cocoa', 'fruit', 'sugar'], label: 'left' },
  { name: 'Trujillo', nation: 'spain', lon: -85.97, lat: 15.92, pop: 2200, makes: ['wood', 'hemp', 'rope', 'meat'], label: 'top' },
  { name: 'St. Augustine', nation: 'spain', lon: -81.33, lat: 29.9, pop: 1700, makes: ['wheat', 'hemp', 'wood', 'bricks'], label: 'right' },
  { name: 'Port Royal', nation: 'england', lon: -76.84, lat: 17.94, pop: 5600, governor: true, makes: ['rum', 'sugar', 'cloth', 'fruit'], label: 'bottom' },
  { name: 'Bridgetown', nation: 'england', lon: -59.62, lat: 13.1, pop: 4600, makes: ['sugar', 'rum', 'cotton', 'fruit'], label: 'top' },
  { name: "St John's", nation: 'england', lon: -61.85, lat: 17.12, pop: 2300, makes: ['sugar', 'cotton', 'cloth'], label: 'right' },
  { name: 'Nassau', nation: 'england', lon: -77.35, lat: 25.07, pop: 1600, makes: ['salt', 'fruit', 'rope'], label: 'top' },
  { name: 'Belize', nation: 'england', lon: -88.19, lat: 17.5, pop: 1500, makes: ['wood', 'dyes', 'hemp'], label: 'right' },
  { name: 'Providence', nation: 'england', lon: -81.37, lat: 13.35, pop: 1400, makes: ['tobacco', 'cotton', 'wheat', 'fruit'], label: 'top' },
  { name: 'Petit-Goâve', nation: 'france', lon: -72.87, lat: 18.43, pop: 2800, makes: ['coffee', 'sugar', 'cloth', 'wheat'], label: 'bottom' },
  { name: 'Tortuga', nation: 'france', lon: -72.75, lat: 20.02, pop: 1900, makes: ['meat', 'tobacco', 'wood'], label: 'top' },
  { name: 'Fort-Royal', nation: 'france', lon: -61.07, lat: 14.6, pop: 4300, governor: true, makes: ['coffee', 'rum', 'bricks'], label: 'left' },
  { name: 'Basse-Terre', nation: 'france', lon: -61.73, lat: 16.0, pop: 2600, makes: ['sugar', 'coffee', 'wheat', 'rope'], label: 'left' },
  { name: "St George's", nation: 'france', lon: -61.75, lat: 12.05, pop: 1500, makes: ['cocoa', 'fruit', 'bricks', 'cotton'], label: 'left' },
  { name: 'Willemstad', nation: 'netherlands', lon: -68.93, lat: 12.11, pop: 4900, governor: true, makes: ['salt', 'rope', 'cloth', 'bricks'], label: 'top' },
  { name: 'Oranjestad', nation: 'netherlands', lon: -62.98, lat: 17.48, pop: 2100, makes: ['tobacco', 'rope', 'salt'], label: 'left' },
  { name: 'Philipsburg', nation: 'netherlands', lon: -63.05, lat: 18.02, pop: 1500, makes: ['salt', 'meat', 'wheat'], label: 'top' },
  { name: 'Lampsinsburg', nation: 'netherlands', lon: -60.73, lat: 11.18, pop: 1400, makes: ['tobacco', 'wood', 'dyes', 'wheat'], label: 'right' },
];

export const townIndex: Record<string, number> = Object.fromEntries(TOWNS.map((t, i) => [t.name, i]));
