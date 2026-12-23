// All interface artwork as inline SVG: goods, portraits and the town view.
import { NATIONS, TOWNS, type NationId } from '../sim/towns';

const I: Record<string, string> = {
  wood: '<g fill="#a8703d" stroke="#5e3a1a"><rect x="3" y="13" width="18" height="5" rx="2.5"/><rect x="5" y="7" width="16" height="5" rx="2.5"/></g><circle cx="5.5" cy="15.5" r="1.6" fill="#e7c08a"/><circle cx="7.5" cy="9.5" r="1.6" fill="#e7c08a"/>',
  bricks: '<g fill="#c2583a" stroke="#7a2f1b"><rect x="3" y="13" width="9" height="5"/><rect x="12" y="13" width="9" height="5"/><rect x="7.5" y="8" width="9" height="5"/></g>',
  wheat: '<g stroke="#a87718" stroke-width="1.4" fill="none"><path d="M12 21V8M7 21l2-11M17 21l-2-11"/></g><g fill="#e8b93a" stroke="#a87718" stroke-width=".6"><ellipse cx="12" cy="6" rx="2" ry="4"/><ellipse cx="8.3" cy="8" rx="1.8" ry="3.6" transform="rotate(-12 8.3 8)"/><ellipse cx="15.7" cy="8" rx="1.8" ry="3.6" transform="rotate(12 15.7 8)"/></g><path d="M7.5 15.5h9" stroke="#8a4b22" stroke-width="2"/>',
  fruit: '<circle cx="9" cy="14.5" r="5.5" fill="#f0953a" stroke="#a85a14"/><circle cx="16" cy="15.5" r="4.5" fill="#d9483b" stroke="#8c241c"/><path d="M9 9c0-3 2-5 5-5-.3 3-2 5-5 5z" fill="#5d9a45" stroke="#33622a" stroke-width=".7"/>',
  sugar: '<path d="M12 3l5 16H7z" fill="#fff" stroke="#9a9080"/><path d="M8.6 14h6.8l1.6 5H7z" fill="#5a83b0" stroke="#365574"/>',
  cotton: '<path d="M12 21v-7" stroke="#7a5a34" stroke-width="1.6"/><g fill="#fdfdf8" stroke="#a9a493"><circle cx="8.5" cy="10.5" r="4"/><circle cx="15.5" cy="10.5" r="4"/><circle cx="12" cy="7" r="4"/></g><path d="M7 15q5 3 10 0l-5-2z" fill="#7a9a4a" stroke="#4b662a" stroke-width=".7"/>',
  hemp: '<path d="M12 21V11" stroke="#4d6b2b" stroke-width="1.5"/><g fill="#76a045" stroke="#446324" stroke-width=".7"><path d="M12 12C10 8 10.500 5 12 2c1.500 3 2 6 0 10z"/><path d="M12 13c-4-1-6-3-8-7 4 0 7 3 8 7z"/><path d="M12 13c4-1 6-3 8-7-4 0-7 3-8 7z"/><path d="M12 15c-3 1-6 1-8-1 3-1 6-1 8 1zM12 15c3 1 6 1 8-1-3-1-6-1-8 1z"/></g>',
  salt: '<path d="M4 19q1-6 5-7 1-4 4-4t4 5q3 1 3 6z" fill="#f7f7f4" stroke="#8f979c"/><path d="M9 15l1.500 1M14 12l1 1.500M15 17h1.500" stroke="#a9b4ba"/>',
  rum: '<path d="M9.500 3h5v4q3 1.500 3 5v7.500q0 1.500-1.500 1.500h-8q-1.500 0-1.500-1.500V12q0-3.500 3-5z" fill="#8a4a1c" stroke="#4d260b"/><rect x="7" y="12" width="10" height="5.500" fill="#f0dfb4"/><rect x="9.800" y="1.500" width="4.400" height="2.500" fill="#caa066" stroke="#7d5a2c" stroke-width=".7"/>',
  cloth: '<path d="M4 8q8-5 16 0v10q-8 4-16 0z" fill="#4f74ad" stroke="#2b4570"/><path d="M4 11.500q8-4 16 0M4 15q8-4 16 0" stroke="#a9c1e4" fill="none"/>',
  rope: '<g fill="none" stroke="#7d5a2c" stroke-width="4"><ellipse cx="12" cy="13" rx="7" ry="5.500"/><path d="M18 15l3 5"/></g><g fill="none" stroke="#d3ab68" stroke-width="2.400"><ellipse cx="12" cy="13" rx="7" ry="5.500"/><path d="M18 15l3 5"/></g>',
  meat: '<path d="M8 5c5-3 12 1 11 7-.7 5-6 7-10 6-3-.8-4-3-3-5 1-2.500-1-5 2-8z" fill="#c4574b" stroke="#74261e"/><path d="M11 8c3-1.500 6 .5 5.500 4" stroke="#f3c9bd" stroke-width="1.600" fill="none"/><path d="M7.500 16l-4 4" stroke="#efe5d0" stroke-width="3" stroke-linecap="round"/>',
  coffee: '<g fill="#6b3f22" stroke="#371d0c"><ellipse cx="9" cy="10" rx="4" ry="5.500" transform="rotate(-25 9 10)"/><ellipse cx="15.500" cy="15" rx="4" ry="5.500" transform="rotate(25 15.500 15)"/></g><path d="M7.500 6q3 4 3 8M17.500 11q-3.500 3-4 8" stroke="#c29468" fill="none"/>',
  cocoa: '<path d="M4 19C3 11 9 4 19 4c1 8-5 15-15 15z" fill="#a4552a" stroke="#582708"/><path d="M5 18C8 12 13 7 18 5M4.500 14c2-4 5-7 9-9M9 18.500c4-2 7-5 9-9" stroke="#dc9561" fill="none"/>',
  tobacco: '<path d="M12 21C4 16 5 8 12 2c7 6 8 14 0 19z" fill="#a98238" stroke="#5e4413"/><path d="M12 21V5M12 10l-3-2M12 10l3-2M12 14l-4-2.500M12 14l4-2.500" stroke="#ecd08d" fill="none"/>',
  dyes: '<path d="M4 11h16l-2 9H6z" fill="#d8c6a0" stroke="#7a6438"/><path d="M4 11q3-6 8-6t8 6z" fill="#8c3f8f" stroke="#4f1c52"/><circle cx="10" cy="8.500" r="1" fill="#d79ad9"/>',
  tools: '<path d="M7 20L15 9" stroke="#8a5a2c" stroke-width="2.800" stroke-linecap="round"/><path d="M10 6l4-3 7 5.500-2.500 3.500z" fill="#8d99a1" stroke="#444f56"/>',
  wine: '<path d="M7 3h10q1 8-5 9-6-1-5-9z" fill="#f7f3ea" stroke="#75706a"/><path d="M7 6h10q0 5-5 6-5-1-5-6z" fill="#8f2142"/><path d="M12 12v7M8 20h8" stroke="#75706a" stroke-width="1.500"/>',
  spices: '<path d="M6 9q6 3 12 0l1.500 9q-7.500 5-15 0z" fill="#d8b779" stroke="#80602a"/><ellipse cx="12" cy="8.500" rx="6" ry="2.600" fill="#cf4a22" stroke="#7d2309"/><path d="M8 5l1 2M14 4l-1 3" stroke="#7d2309" stroke-width="1.300"/>',
};

export const icon = (id: string) =>
  `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" stroke-width="1">${I[id] ?? ''}</svg>`;

function hash(s: string): number {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** A small character portrait, always the same for the same name. */
export function portrait(name: string, nation: NationId, hat: 'none' | 'tricorn' | 'wig' | 'cap' = 'none'): string {
  const h = hash(name);
  const at = <T>(a: T[], shift: number) => a[(h >>> shift) % a.length];
  const skin = at(['#f0c9a4', '#e0ac80', '#c68a5c', '#9b6540', '#7a4a2c'], 2);
  const hair = at(['#2e211a', '#5c3a21', '#8f5a2a', '#b98d4e', '#8b8580'], 6);
  const coat = NATIONS[nation].color;
  const beard = at([true, false, false], 11) && hat !== 'wig';
  const long = at([true, false], 14);
  return `<svg class="portrait" viewBox="0 0 80 80" aria-hidden="true">
    <rect width="80" height="80" fill="#cfdcd6"/>
    ${long || hat === 'wig' ? `<path d="M20 34q0-20 20-20t20 20l3 28H17z" fill="${hat === 'wig' ? '#ece7dc' : hair}"/>` : ''}
    <path d="M8 80q2-22 24-24h16q22 2 24 24z" fill="${coat}"/><path d="M32 56l8 12 8-12-2 24H34z" fill="#f7f1e3"/>
    <path d="M34 48h12v10q-6 5-12 0z" fill="${skin}"/>
    <ellipse cx="40" cy="37" rx="13.500" ry="16.500" fill="${skin}"/>
    ${beard ? `<path d="M26.500 38q1 17 13.500 17t13.500-17q-3 7-7 7h-13q-4 0-7-7z" fill="${hair}"/>` : ''}
    <path d="M26 33q0-15 14-15t14 15q-4-8-14-8t-14 8z" fill="${hat === 'wig' ? '#ece7dc' : hair}"/>
    <g fill="#2a2320"><circle cx="35" cy="36" r="1.700"/><circle cx="45" cy="36" r="1.700"/></g>
    <path d="M32.500 32.500q2.500-1.500 5 0M42.500 32.500q2.500-1.500 5 0" stroke="${hair}" stroke-width="1.500" fill="none"/>
    <path d="M40 37l-1.800 5h3" stroke="rgba(80,40,20,.45)" stroke-width="1.200" fill="none"/>
    <path d="M36 46.500q4 ${at([2.5, 1, 0], 17)} 8 0" stroke="#7d3b2c" stroke-width="1.500" fill="none" stroke-linecap="round"/>
    ${hat === 'tricorn' ? '<path d="M14 27q26-22 52 0-8-2-12-5-3-10-14-10T26 22q-4 3-12 5z" fill="#26333b" stroke="#d3a94c" stroke-width="1.500"/>' : ''}
    ${hat === 'cap' ? '<path d="M26 28q0-15 14-15t14 15q-14-5-28 0z" fill="#a43f32"/>' : ''}
  </svg>`;
}

const STYLE: Record<NationId, { walls: string[]; roofs: string[]; gable: 'pitched' | 'stepped' }> = {
  spain: { walls: ['#f7efdc', '#f4dfb5', '#efd0a8'], roofs: ['#c0613c', '#b25433'], gable: 'pitched' },
  england: { walls: ['#d9b9a0', '#eadfc9', '#b9806a'], roofs: ['#6f6259', '#7d6a5c'], gable: 'pitched' },
  france: { walls: ['#f5ead2', '#cfe0e4', '#f1d3c4'], roofs: ['#54739b', '#5f7d92'], gable: 'pitched' },
  netherlands: { walls: ['#d98f5c', '#e9cf9a', '#a9c2b0'], roofs: ['#a4452f', '#8d3b2a'], gable: 'stepped' },
};

function house(x: number, base: number, w: number, h: number, wall: string, roof: string, stepped: boolean, windows = true): string {
  const top = base - h;
  const rh = w * 0.42;
  let s = `<rect x="${x}" y="${top}" width="${w}" height="${h}" fill="${wall}"/><rect x="${x + w * 0.72}" y="${top}" width="${w * 0.28}" height="${h}" fill="rgba(70,40,20,.13)"/>`;
  if (stepped) {
    const n = 4;
    for (let i = 0; i < n; i++) {
      const sw = w * (1 - i / n);
      s += `<rect x="${x + (w - sw) / 2}" y="${top - ((i + 1) * rh) / n}" width="${sw}" height="${rh / n + 0.5}" fill="${i % 2 ? wall : roof}"/>`;
    }
  } else s += `<path d="M${x - w * 0.06} ${top}L${x + w / 2} ${top - rh}L${x + w * 1.06} ${top}z" fill="${roof}"/>`;
  if (windows) {
    const cols = Math.max(2, Math.floor(w / 22));
    const rows = Math.max(1, Math.floor(h / 34));
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const wx = x + ((c + 0.5) * w) / cols - 3.5;
        s += `<rect x="${wx}" y="${top + 9 + r * 30}" width="7" height="11" fill="#4b5b62"/>`;
      }
  }
  return s;
}

const palm = (x: number, y: number, s: number, flip = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})"><path d="M0 0q-3-32 9-62" stroke="#7d5c38" stroke-width="6" fill="none"/><g fill="#4d8344"><path d="M9-62q-26-15-38 7 20-10 38-7z"/><path d="M9-62q-15-26-34-18 20 3 34 18z"/><path d="M9-62q26-17 38 5-20-9-38-5z"/><path d="M9-62q13-27 33-20-20 4-33 20z"/><path d="M9-62q-6 16-20 22 5-17 20-22z"/><path d="M9-62q12 10 18 24-15-7-18-24z"/></g></g>`;

const plate = (x: number, y: number, text: string) => {
  const w = text.length * 9.5 + 26;
  return `<g class="plate"><rect x="${x - w / 2}" y="${y}" width="${w}" height="26" rx="4"/><text x="${x}" y="${y + 18}" text-anchor="middle">${text}</text></g>`;
};

const spot = (id: string, label: string, body: string) =>
  `<g class="spot" role="button" tabindex="0" data-act="open" data-arg="${id}" aria-label="${label}">${body}</g>`;

/** The clickable harbour view of a town. */
export function townScene(town: number, pop: number): string {
  const t = TOWNS[town];
  const st = STYLE[t.nation];
  const flag = NATIONS[t.nation].color;
  const stepped = st.gable === 'stepped';
  let seed = town * 977 + 13;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const any = (a: string[]) => a[Math.floor(r() * a.length)];

  let hills = '';
  for (const [y, c, amp] of [[310, '#8fb39a', 90], [345, '#6f9b6c', 60]] as const) {
    let d = `M0 420V${y}`;
    for (let x = 0; x <= 1200; x += 200) d += `Q${x + 100} ${y - amp * (0.3 + r())} ${x + 200} ${y - r() * 20}`;
    hills += `<path d="${d}V420z" fill="${c}"/>`;
  }
  let homes = '';
  const count = Math.min(38, Math.round(7 + pop / 230));
  const lots = Array.from({ length: count }, (_, i) => ({ x: ((i * 0.618 + r() * 0.1) % 1) * 1160, row: i % 3 })).sort((a, b) => a.row - b.row);
  for (const l of lots) {
    const k = 0.62 + l.row * 0.16;
    homes += house(l.x, 392 + l.row * 24, (44 + r() * 26) * k, (36 + r() * 34) * k, any(st.walls), any(st.roofs), stepped);
  }

  const governor = spot('governor', 'Governor', `
    <rect x="70" y="330" width="250" height="122" fill="${st.walls[0]}"/><rect x="150" y="296" width="90" height="156" fill="${st.walls[0]}"/>
    <path d="M58 332L98 296H150V332zM332 332L292 296H240V332z" fill="${st.roofs[0]}"/><path d="M142 298L195 262L248 298z" fill="${st.roofs[1]}"/>
    <g fill="#4b5b62">${[90, 118, 262, 290].map((x) => `<rect x="${x}" y="350" width="13" height="24"/><rect x="${x}" y="398" width="13" height="24"/>`).join('')}<rect x="164" y="318" width="13" height="24"/><rect x="213" y="318" width="13" height="24"/></g>
    <g fill="#fffaf0"><rect x="158" y="362" width="7" height="90"/><rect x="180" y="362" width="7" height="90"/><rect x="203" y="362" width="7" height="90"/><rect x="225" y="362" width="7" height="90"/><rect x="150" y="354" width="90" height="9"/></g>
    <rect x="186" y="404" width="18" height="48" fill="#6b4427"/><path d="M195 262V208" stroke="#4a321f" stroke-width="4"/><g class="flag"><path d="M197 210q22-7 46 0v26q-24-6-46 0z" fill="${flag}"/></g>${plate(195, 456, 'Governor')}`);
  const tavern = spot('tavern', 'Tavern', `
    ${house(368, 502, 138, 104, st.walls[1], st.roofs[0], stepped)}
    <rect x="426" y="462" width="24" height="40" fill="#5b3a20"/><path d="M506 420h30" stroke="#4a321f" stroke-width="4"/><g class="sign"><rect x="512" y="424" width="26" height="28" rx="3" fill="#8a4a1c"/><path d="M519 432h10v12h-10zM529 435h4v6h-4z" fill="#f3e2b4"/></g>
    <g fill="#7d5531" stroke="#43290f"><rect x="376" y="480" width="18" height="24" rx="5"/><rect x="396" y="484" width="16" height="20" rx="5"/></g>${plate(437, 508, 'Tavern')}`);
  const stall = (x: number, c: string, wares: string) =>
    `<rect x="${x + 4}" y="440" width="5" height="64" fill="#5b3a20"/><rect x="${x + 81}" y="440" width="5" height="64" fill="#5b3a20"/><path d="M${x - 5} 446L${x + 8} 416H${x + 82}L${x + 95} 446z" fill="${c}"/>${[0, 1, 2].map((i) => `<path d="M${x + 11 + i * 28} 446L${x + 18 + i * 24} 416h12L${x + 27 + i * 28} 446z" fill="#fbf3df"/>`).join('')}<rect x="${x + 2}" y="474" width="86" height="28" fill="#8a5d34"/>${wares}`;
  const market = spot('market', 'Market', `
    ${stall(566, '#b5432e', '<g><circle cx="584" cy="470" r="7" fill="#f0953a"/><circle cx="597" cy="470" r="7" fill="#d9483b"/><circle cx="610" cy="470" r="7" fill="#f0953a"/><circle cx="628" cy="470" r="7" fill="#76a045"/><circle cx="641" cy="470" r="7" fill="#76a045"/></g>')}
    ${stall(676, '#3f7f86', '<g><path d="M688 474q0-16 11-16t11 16zM714 474q0-16 11-16t11 16z" fill="#e3cd9c" stroke="#8a6d3a"/><rect x="742" y="460" width="16" height="14" fill="#4f74ad"/></g>')}
    <g fill="#9a6b3d" stroke="#4d2f12"><rect x="774" y="478" width="24" height="26"/><rect x="800" y="484" width="20" height="20"/><rect x="780" y="458" width="20" height="20"/></g>${plate(676, 508, 'Market')}`);
  const yard = spot('shipyard', 'Shipyard', `
    <rect x="872" y="396" width="118" height="108" fill="#a57b4e"/><path d="M860 398L931 356L1002 398z" fill="${st.roofs[1]}"/><path d="M886 504v-68h90v68z" fill="#4a321f"/>
    <g fill="none" stroke="#7a522c" stroke-width="6"><path d="M1010 500q8-44 24-58M1042 510q4-48 14-66M1076 514v-72M1110 510q-4-48-12-66M1142 500q-8-44-22-58"/></g><path d="M1000 500q76 28 152 0" stroke="#7a522c" stroke-width="9" fill="none"/><path d="M1022 470q54 18 108 0" stroke="#a8763f" stroke-width="7" fill="none"/>
    <path d="M1156 520V392h-58" stroke="#5b3a20" stroke-width="6" fill="none"/><path d="M1100 392v42" stroke="#caa066" stroke-width="2"/>${plate(960, 508, 'Shipyard')}`);

  let people = '';
  const coats = ['#a43f32', '#3d6a8a', '#8c6a2f', '#5b7a48', '#7a4a74', '#444f56'];
  for (let i = 0; i < 6; i++) {
    const x = 330 + i * 110 + r() * 60;
    people += `<g class="walker spot" style="--d:${14 + i * 3}s;--s:${-i * 5}s;--w:${(i % 2 ? -1 : 1) * (60 + r() * 60)}px" role="button" tabindex="0" data-act="chat" data-arg="${i}" aria-label="Talk to a passer-by">
      <g transform="translate(0 12)"><rect x="${x - 14}" y="505" width="34" height="58" fill="transparent"/>
      <path d="M${x - 5} 560l2-24h12l2 24z" fill="${coats[i]}"/><rect x="${x - 3}" y="526" width="12" height="16" rx="4" fill="${coats[(i + 2) % 6]}"/><circle cx="${x + 3}" cy="520" r="6" fill="${any(['#f0c9a4', '#c68a5c', '#7a4a2c'])}"/><path d="M${x - 6} 517q9-10 18 0z" fill="${any(['#33281f', '#d8c08a', '#5a3b22'])}"/></g></g>`;
  }
  let glints = '';
  for (let i = 0; i < 34; i++) glints += `<path d="M${r() * 1200} ${596 + r() * 100}q12-5 24 0" stroke="rgba(235,250,248,.5)" stroke-width="2" fill="none"/>`;

  const ship = `<g transform="translate(-185 279) scale(.6)"><g class="moored"><g stroke="#4a321f" stroke-width="6"><path d="M520 640V420M640 640V392"/></g><g fill="#efe4c8" stroke="#8a7650" stroke-width="2"><path d="M476 452h88v12q-44 10-88 0zM482 520h76v10q-38 9-76 0zM588 428h104v13q-52 11-104 0zM596 506h90v11q-45 10-90 0z"/></g>
    <g stroke="#6b5136" stroke-width="1.500" fill="none"><path d="M520 424L430 604M520 424L590 616M640 396L590 616M640 396L742 600"/></g>
    <path d="M400 588l44 6 8 20h232l54-26 38-16q-8 62-46 86H432q-26-24-32-70z" fill="#6b4427" stroke="#38230f" stroke-width="3"/><path d="M408 626q170 14 340-8" stroke="#d9b56a" stroke-width="5" fill="none"/><g fill="#38230f"><rect x="470" y="638" width="14" height="10"/><rect x="530" y="640" width="14" height="10"/><rect x="590" y="640" width="14" height="10"/><rect x="650" y="636" width="14" height="10"/></g><path d="M640 392l-52 10 52 10z" fill="#1d2b33"/></g></g>`;

  return `<div class="pan"><svg class="scene" viewBox="0 0 1200 700" preserveAspectRatio="xMidYMax slice">
    <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fbcd6"/><stop offset=".55" stop-color="#cfe6e2"/><stop offset="1" stop-color="#f6e7c6"/></linearGradient>
    <linearGradient id="bay" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4aa7ac"/><stop offset="1" stop-color="#1c6484"/></linearGradient></defs>
    <rect width="1200" height="420" y="0" fill="url(#sky)"/><rect y="-400" width="1200" height="401" fill="#7fbcd6"/>
    <g class="clouds" fill="#fff" opacity=".75"><path d="M160 120q10-30 44-24 18-28 50-8 34-6 34 22 22 2 20 16H150q-6-6 10-6zM760 80q10-24 38-18 18-24 46-6 28-4 30 20 20 2 16 12H748q-4-8 12-8z"/></g>
    ${hills}<path d="M0 395q600-34 1200 0v170H0z" fill="#b9b06f"/>${homes}<path d="M0 446q600-16 1200 0v110H0z" fill="#d9c48d"/>
    ${palm(345, 470, 1.1)}${palm(850, 500, 1.25, -1)}${palm(30, 510, 1.4)}${palm(1185, 500, 1.3, -1)}
    ${governor}${tavern}${market}${yard}
    <rect y="548" width="1200" height="30" fill="#b9a888"/><g stroke="#8d7c5d" stroke-width="1.500">${Array.from({ length: 24 }, (_, i) => `<path d="M${i * 52} 548v30"/>`).join('')}<path d="M0 562h1200"/></g>
    <rect y="578" width="1200" height="130" fill="url(#bay)"/>${glints}${people}${ship}
  </svg></div>`;
}
