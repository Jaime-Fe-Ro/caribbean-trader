import type { NationId } from './towns';

const FIRST: Record<NationId, string[]> = {
  england: ['Thomas', 'Edward', 'Margaret', 'Henry', 'Anne', 'William', 'Elinor', 'Samuel', 'Hugh', 'Judith'],
  france: ['Étienne', 'Marguerite', 'Jacques', 'Louise', 'Olivier', 'Mathurin', 'Isabeau', 'Gilles', 'Claude', 'Renée'],
  netherlands: ['Pieter', 'Griet', 'Willem', 'Cornelis', 'Trijntje', 'Hendrick', 'Maria', 'Adriaen', 'Joost', 'Machteld'],
  spain: ['Diego', 'Catalina', 'Alonso', 'Beatriz', 'Rodrigo', 'Inés', 'Francisco', 'Leonor', 'Tomás', 'Juana'],
};
const LAST: Record<NationId, string[]> = {
  england: ['Ashdown', 'Pell', 'Thornbury', 'Hargrave', 'Loveday', 'Winslow', 'Cobb', 'Marlow'],
  france: ['Beaumont', 'Delacourt', 'Moreau', 'Rochelle', 'Garnier', 'Laval', 'Tessier', 'Fournier'],
  netherlands: ['van Houten', 'de Wit', 'Jansen', 'van der Meer', 'Brouwer', 'Visser', 'de Graaf', 'Kuyper'],
  spain: ['Olivares', 'de la Vega', 'Salazar', 'Montoya', 'Herrera', 'Quintana', 'Barrientos', 'Ledesma'],
};
const SHIPS: Record<NationId, string[]> = {
  england: ['Patience', 'Good Intent', 'Swallow', 'Blessing', 'Kestrel', 'Fair Rosamund', 'Endeavour', 'Merry Widow', 'Speedwell'],
  france: ['La Fauvette', 'Belle Aurore', 'Sainte-Anne', 'Le Hardi', "L'Espérance", 'La Perle', 'Le Dauphin'],
  netherlands: ['De Zwaluw', 'Gouden Leeuw', 'Vrouw Maria', 'De Hoop', 'Eendracht', 'Zeemeeuw', 'De Vos'],
  spain: ['Santa Clara', 'La Golondrina', 'San Telmo', 'Nuestra Señora', 'El Lucero', 'La Paloma', 'San Cristóbal', 'Estrella'],
};

type Rand = () => number;
const pick = (a: string[], r: Rand) => a[Math.floor(r() * a.length)];

export const personName = (n: NationId, r: Rand) => `${pick(FIRST[n], r)} ${pick(LAST[n], r)}`;
export const captainName = personName;
export const shipName = (n: NationId, r: Rand) => pick(SHIPS[n], r);

/** Stable name for a town's resident: the governor, the innkeeper and so on. */
export function residentName(nation: NationId, seed: number): string {
  return `${FIRST[nation][(seed * 7 + 3) % FIRST[nation].length]} ${LAST[nation][(seed * 5 + 1) % LAST[nation].length]}`;
}
