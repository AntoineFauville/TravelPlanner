// How high the tide goes at each port: the usual range between low and high water at spring tides, in metres.
// Rounded planning values from tide tables and pilot books. The range hardly changes over the year:
// it follows the moon, bigger every two weeks (spring tides) and smaller in between (neap tides).
const RANGE = {
  bgo: 1.3, kie: 0.1, cux: 3.0, ijm: 1.8, kin: 3.9, fal: 5.0, bre: 6.5, lar: 5.5, cor: 3.6, lis: 3.3, gib: 0.9,
  pal: 0.2, cag: 0.3, tun: 0.3, sir: 0.3, mlt: 0.2, spl: 0.4, cfu: 0.3, pir: 0.2, her: 0.2, ist: 0.1, mrm: 0.2, lim: 0.4, psd: 0.4,
  rab: 3.3, aga: 3.0, fun: 2.2, lpa: 2.4, dak: 1.6, min: 1.0,
  bar: 0.9, slu: 0.6, mtq: 0.4, ant: 0.3, bvi: 0.3, gre: 0.4, tri: 1.1, cur: 0.3, dom: 0.6, jam: 0.3, cub: 0.4, isl: 0.3, bel: 0.3, rdu: 0.3,
  nas: 0.9, mia: 0.8, ctg: 0.4, sbl: 0.4, col: 0.4, bal: 5.5, gol: 3.0, pva: 1.2, sdg: 1.8, vic: 2.5, hon: 0.8,
  gal: 1.8, eas: 0.7, pit: 1.0, gam: 0.8, mqs: 1.4, tua: 0.5, tah: 0.3, bor: 0.3, rar: 0.9, niu: 1.3, api: 1.1, vav: 1.5, fij: 1.6,
  opu: 2.0, hob: 1.0, nou: 1.6, vil: 1.3, hir: 0.6, lou: 1.5, poh: 1.0, plw: 1.8, bri: 2.2, cns: 2.4, thu: 3.0, dar: 7.0,
  raj: 1.6, kup: 2.4, kom: 2.0, dps: 2.4, sem: 1.0, sin: 2.6, kkb: 1.8, pue: 1.5, oki: 2.0, jap: 3.5, cam: 1.0, lan: 2.6, phu: 2.6,
  gle: 0.7, coc: 0.8, uli: 1.0, cck: 1.2, sey: 1.6, zan: 4.0, kil: 3.5, nos: 3.8, mau: 0.6, reu: 0.8, ric: 1.8, cap: 1.6, wal: 1.6,
  hel: 0.8, asc: 0.6, ush: 2.0, bue: 1.0, rio: 1.2, rec: 2.2, bda: 1.1, hor: 1.6, sal: 1.8, dji: 2.0, ptg: 0.5, aqa: 0.8, sue: 1.6,
};
export const tideRange = id => RANGE[id];

const metres = r => `${r < 2 ? r.toFixed(1) : Math.round(r * 2) / 2} m`;
// "2.4 m (moderate)"
export function tideShort(id) {
  const r = RANGE[id];
  return r === undefined ? '' : `${metres(r)} (${r < 0.5 ? 'almost none' : r < 2 ? 'small' : r < 4 ? 'moderate' : 'big'})`;
}
// "Small tides, about 1.2 m between low and high water."
export function tideText(id) {
  const r = RANGE[id];
  if (r === undefined) return '';
  const m = metres(r);
  if (r < 0.5) return `Almost no tide (${m}).`;
  if (r < 2) return `Small tides, about ${m} between low and high water.`;
  if (r < 4) return `Tides of about ${m}: anchor with enough chain and mind the currents.`;
  return `Big tides, up to ${m}: plan entries, anchoring and passages with a tide table.`;
}
