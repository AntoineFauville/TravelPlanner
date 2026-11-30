// Monthly wind and tropical storm chances for the sailing map (data/weather.json, from tools/build_weather.py).
// The colours are drawn as map tiles in the browser: the closer you zoom, the finer they are drawn.
/* global maplibregl */

let data = null, loading = null;
export const weatherReady = () => !!data;
export function loadWeather() {
  loading ||= fetch('data/weather.json').then(r => r.json()).then(d => { data = d; return d; });
  return loading;
}

const wrap = j => ((j % 360) + 360) % 360;
// value of one square, by row and column (columns wrap round the world)
function cell(g, m, i, j, k, n) {
  i = Math.max(0, Math.min(g.rows - 1, i));
  j = ((j % g.cols) + g.cols) % g.cols;
  return g.months[m - 1].charCodeAt((i * g.cols + j) * n + k) - 48;
}
// smooth value between the squares (wind data sits on the grid points, storm data in the middle of squares)
function smooth(g, m, lat, lon, k, n, mid) {
  const y = (g.lat0 - lat) / -g.dlat - mid, x = wrap(lon - g.lon0) / g.dlon - mid;
  const i = Math.floor(y), j = Math.floor(x), fy = y - i, fx = x - j;
  const v = (a, b) => Math.max(0, cell(g, m, a, b, k, n));            // a space (-16) means nothing there
  return (v(i, j) * (1 - fx) + v(i, j + 1) * fx) * (1 - fy) + (v(i + 1, j) * (1 - fx) + v(i + 1, j + 1) * fx) * fy;
}

export const windAt = (lat, lon, m) => smooth(data.wind, m, lat, lon, 0, 3, 0);
export const stormAt = (lat, lon, m) => smooth(data.storms, m, lat, lon, 0, 1, 0.5) * 2;

const POINTS = ['north', 'north-north-east', 'north-east', 'east-north-east', 'east', 'east-south-east', 'south-east', 'south-south-east',
  'south', 'south-south-west', 'south-west', 'west-south-west', 'west', 'west-north-west', 'north-west', 'north-north-west'];
// the nearest grid point, for words: "16 knots from the east-north-east, steady"
export function windHere(lat, lon, m) {
  const g = data.wind, i = Math.round((g.lat0 - lat) / -g.dlat), j = Math.round(wrap(lon - g.lon0) / g.dlon);
  const kn = Math.round(windAt(lat, lon, m)), from = cell(g, m, i, j, 1, 3) * 10, steady = cell(g, m, i, j, 2, 3);
  return { kn, from, steady, text: `${kn} knots${steady >= 4 ? ` from the ${POINTS[Math.round(from / 22.5) % 16]}` : ''}, ${steady >= 8 ? 'very steady' : steady >= 6 ? 'steady' : steady >= 4 ? 'often changing' : 'from any side'}` };
}
export const stormYears = () => data.storms.years.replace('-', '–');
export const stormKm = () => data.storms.km;

// one arrow per grid point over the sea, in three levels of detail
export function windArrows(m) {
  const g = data.wind, out = [];
  for (let i = 2; i < g.rows - 2; i++) {
    for (let j = 0; j < g.cols; j++) {
      if (data.wind.land[i * g.cols + j] === '1') continue;
      const kn = cell(g, m, i, j, 0, 3), from = cell(g, m, i, j, 1, 3) * 10, steady = cell(g, m, i, j, 2, 3);
      const tier = i % 4 === 0 && j % 4 === 0 ? 0 : i % 2 === 0 && j % 2 === 0 ? 1 : 2;
      out.push({ type: 'Feature', properties: { kn, to: (from + 180) % 360, steady, tier }, geometry: { type: 'Point', coordinates: [g.lon0 + j * g.dlon > 180 ? g.lon0 + j * g.dlon - 360 : g.lon0 + j * g.dlon, g.lat0 + i * g.dlat] } });
    }
  }
  return { type: 'FeatureCollection', features: out };
}

// ---- colours
const WIND = [[0, [70, 110, 220]], [6, [50, 170, 210]], [11, [80, 205, 120]], [16, [240, 215, 70]], [21, [245, 150, 60]], [26, [232, 72, 74]], [32, [170, 50, 150]]];
const STORM = [[2, [255, 230, 120, 0]], [5, [255, 215, 100, 60]], [12, [255, 150, 60, 125]], [25, [240, 70, 60, 185]], [45, [170, 20, 60, 220]]];
function ramp(stops, v) {
  if (v <= stops[0][0]) return stops[0][1];
  for (let k = 1; k < stops.length; k++) {
    if (v <= stops[k][0]) {
      const [a, ca] = stops[k - 1], [b, cb] = stops[k], f = (v - a) / (b - a);
      return ca.map((c, n) => c + (cb[n] - c) * f);
    }
  }
  return stops[stops.length - 1][1];
}
export const windColor = kn => `rgb(${ramp(WIND, kn).map(Math.round).join(',')})`;
export const WIND_KEYS = [5, 10, 15, 20, 25, 30];
export const STORM_KEYS = [5, 12, 25, 45];
export const stormColor = p => `rgba(${ramp(STORM, p).slice(0, 3).map(Math.round).join(',')},1)`;

// ---- map tiles: wx://wind/3/{z}/{x}/{y} draws March wind
const S = 256;
async function tile(params) {
  await loadWeather();
  const [kind, m, z, x, y] = params.url.slice(5).split('/').map((v, i) => (i ? +v : v));
  const c = new OffscreenCanvas(S, S), g = c.getContext('2d'), img = g.createImageData(S, S), D = img.data, n = 2 ** z;
  const step = z < 3 ? 4 : z < 5 ? 2 : 1;                       // far away: fewer points, it looks the same
  for (let py = 0; py < S; py += step) {
    const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + (py + step / 2) / S) / n))) * 180 / Math.PI;
    for (let px = 0; px < S; px += step) {
      const lon = (x + (px + step / 2) / S) / n * 360 - 180;
      let r, gg, b, a;
      if (kind === 'wind') { [r, gg, b] = ramp(WIND, windAt(lat, lon, m)); a = 150; } else { [r, gg, b, a] = ramp(STORM, stormAt(lat, lon, m)); }
      for (let dy = 0; dy < step; dy++) {
        for (let dx = 0; dx < step; dx++) {
          const o = ((py + dy) * S + px + dx) * 4;
          D[o] = r; D[o + 1] = gg; D[o + 2] = b; D[o + 3] = a;
        }
      }
    }
  }
  g.putImageData(img, 0, 0);
  return { data: await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer() };
}
let added = false;
export function weatherTiles() {
  if (!added) { maplibregl.addProtocol('wx', tile); added = true; }
}
