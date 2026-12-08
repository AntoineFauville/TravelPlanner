import { allPlaces, ports, verdict } from './data.js';
import { state, score, extra, onChange } from './store.js';
import { splitDateLine, esc } from './util.js';
import { levelOf, byN } from './scale.js';
import { DANGERS, LEVEL, dangerOn } from './danger.js';
import { loadWeather, weatherTiles, windArrows, windHere, stormAt, stormYears, stormKm, windColor, WIND_KEYS } from './weather.js';

/* global maplibregl, topojson */
export const COLORS = { sail: '#53cfe0', inland: '#9fe08a', drive: '#cda9ff', fly: '#ffb24d' };
export let map;
let ready = false;
export const events = new EventTarget();
const fire = (type, detail) => events.dispatchEvent(new CustomEvent(type, { detail }));
const wide = () => innerWidth > 760;
const fc = features => ({ type: 'FeatureCollection', features });
const empty = fc([]);
const nameField = ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name']];
const label = (size, color = '#fff', opacity = 1) => ({
  layout: { 'text-field': nameField, 'text-font': ['Noto Sans Regular'], 'text-size': size, 'text-max-width': 8 },
  paint: { 'text-color': color, 'text-opacity': opacity, 'text-halo-color': 'rgba(6,16,22,.85)', 'text-halo-width': 1.3 },
});

const style = {
  version: 8,
  projection: { type: 'globe' },
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sky: { 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0] },
  sources: {
    // far away: NASA Blue Marble (public domain). Close up: Sentinel-2 2016, which may be used commercially.
    // Newer Sentinel mosaics (2018 and later) look sharper but are for non-commercial use only.
    blue: {
      type: 'raster', tileSize: 256, maxzoom: 8, attribution: 'NASA Blue Marble',
      tiles: ['https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpg'],
    },
    sat: {
      type: 'raster', tileSize: 256, maxzoom: 14,
      tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'],
      attribution: '<a href="https://cloudless.eox.at">EOxCloudless</a> by EOX (modified Copernicus Sentinel data 2016), CC BY 4.0',
    },
    osm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
  },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': '#0b2233' } },
    { id: 'blue', type: 'raster', source: 'blue', paint: { 'raster-brightness-max': 0.92, 'raster-fade-duration': 0 } },
    { id: 'sat', type: 'raster', source: 'sat', minzoom: 5, paint: { 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 5, 0, 6.5, 1], 'raster-fade-duration': 0 } },
    { id: 'roads', type: 'line', source: 'osm', 'source-layer': 'transportation', minzoom: 11,
      filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'path']]],
      paint: { 'line-color': '#fff', 'line-opacity': 0.35, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.4, 16, 3] } },
    { id: 'borders', type: 'line', source: 'osm', 'source-layer': 'boundary',
      filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]],
      paint: { 'line-color': '#fff', 'line-opacity': 0.4, 'line-width': 0.8 } },
  ],
};

export function initMap() {
  map = new maplibregl.Map({
    container: 'map', style, center: [30, 24], zoom: innerWidth > 760 ? 2.1 : 1, minZoom: 0.6, maxZoom: 18,
    attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false,
  });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
  return new Promise(done => map.once('style.load', () => { build(); ready = true; pad();
    if (!wide()) document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'); drawPlaces(); done(); }));
}

function build() {
  for (const id of ['zones', 'danger', 'danger-names', 'wind-arrows', 'world', 'countries', 'route', 'ports', 'places', 'bases']) map.addSource(id, { type: 'geojson', data: empty });
  const add = l => map.addLayer(l);
  const bold = ['Noto Sans Bold'];
  add({ id: 'zones', type: 'fill', source: 'zones', paint: { 'fill-color': '#ff5a4d', 'fill-opacity': 0.26 } });
  // waters to avoid, and rough water
  const DCOL = ['match', ['get', 'level'], 'avoid', '#ff4040', 'care', '#ffb020', '#a58cff'];
  add({ id: 'danger', type: 'fill', source: 'danger', paint: { 'fill-color': DCOL, 'fill-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 0.42, 0.26] } });
  add({ id: 'danger-line', type: 'line', source: 'danger', paint: { 'line-color': DCOL, 'line-width': 1.4, 'line-dasharray': [3, 2] } });
  // wind arrows: few far away, more as you zoom in, with knots when close
  // one arrow picture per colour of the wind key: 0-5 knots, 5-10, ...
  [0, ...WIND_KEYS].forEach((kn, n) => {
    const img = document.createElement('canvas'); img.width = img.height = 40;
    const g = img.getContext('2d');
    g.beginPath(); g.moveTo(20, 3); g.lineTo(31, 19); g.lineTo(23.5, 17); g.lineTo(23.5, 37); g.lineTo(16.5, 37); g.lineTo(16.5, 17); g.lineTo(9, 19); g.closePath();
    g.fillStyle = windColor(kn + 2.5); g.strokeStyle = 'rgba(4,20,28,.9)'; g.lineWidth = 3; g.stroke(); g.fill();
    map.addImage(`arrow${n}`, g.getImageData(0, 0, 40, 40), { pixelRatio: 2 });
  });
  const pick = ['step', ['get', 'kn'], 'arrow0', ...WIND_KEYS.flatMap((k, n) => [k, `arrow${n + 1}`])];
  const arrow = (tier, min) => add({ id: `wind-${tier}`, type: 'symbol', source: 'wind-arrows', minzoom: min, filter: ['==', ['get', 'tier'], tier],
    layout: { 'icon-image': pick, 'icon-rotate': ['get', 'to'], 'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true,
      'icon-size': ['interpolate', ['linear'], ['get', 'kn'], 0, 0.45, 12, 0.8, 25, 1.2],
      'text-field': ['concat', ['to-string', ['get', 'kn']], ' kn'], 'text-font': bold, 'text-size': 11, 'text-offset': [0, 1.6], 'text-allow-overlap': true },
    paint: { 'icon-opacity': ['interpolate', ['linear'], ['get', 'steady'], 2, 0.45, 8, 1], 'text-opacity': ['interpolate', ['linear'], ['zoom'], 4, 0, 4.4, 1], 'text-color': '#fff', 'text-halo-color': 'rgba(4,20,28,.9)', 'text-halo-width': 1.3 } });
  arrow(0, 0); arrow(1, 2.6); arrow(2, 3.8);
  add({ id: 'danger-names', type: 'symbol', source: 'danger-names', minzoom: 2.2, layout: { 'text-field': ['get', 'name'], 'text-font': bold, 'text-size': 11.5, 'text-max-width': 9 },
    paint: { 'text-color': ['match', ['get', 'level'], 'avoid', '#ffb3ad', 'care', '#ffd98a', '#d3c7ff'], 'text-halo-color': 'rgba(4,20,28,.9)', 'text-halo-width': 1.4 } });
  add({ id: 'world', type: 'fill', source: 'world', layout: { visibility: 'none' },
    paint: { 'fill-color': ['case', ['get', 'on'], '#ffd166', '#ffffff'], 'fill-opacity': ['case', ['get', 'on'], ['case', ['boolean', ['feature-state', 'hover'], false], 0.55, 0.38], ['boolean', ['feature-state', 'hover'], false], 0.14, 0] } });
  add({ id: 'world-line', type: 'line', source: 'world', layout: { visibility: 'none' }, filter: ['get', 'on'], paint: { 'line-color': '#ffd166', 'line-width': 1, 'line-opacity': 0.8 } });
  add({ id: 'countries', type: 'fill', source: 'countries', layout: { visibility: 'none' },
    paint: { 'fill-color': COLORS.sail, 'fill-opacity': ['case', ['get', 'on'], 0.24, ['boolean', ['feature-state', 'hover'], false], 0.16, 0] } });
  add({ id: 'country-names', type: 'symbol', source: 'osm', 'source-layer': 'place', maxzoom: 6, filter: ['==', ['get', 'class'], 'country'],
    ...label(['interpolate', ['linear'], ['zoom'], 1, 9, 5, 14], '#e3ecec', 0.75) });
  add({ id: 'cities', type: 'symbol', source: 'osm', 'source-layer': 'place', minzoom: 5,
    filter: ['in', ['get', 'class'], ['literal', ['city', 'town', 'village']]], ...label(['interpolate', ['linear'], ['zoom'], 5, 10, 12, 14]) });
  const round = { 'line-cap': 'round', 'line-join': 'round' };
  add({ id: 'route-glow', type: 'line', source: 'route', layout: round, paint: { 'line-color': '#04141c', 'line-opacity': 0.55, 'line-width': 6 } });
  const lit = ['boolean', ['feature-state', 'hover'], false];
  add({ id: 'route', type: 'line', source: 'route', filter: ['!', ['get', 'dash']], layout: round, paint: { 'line-color': ['case', lit, '#fff', ['get', 'color']], 'line-width': ['case', lit, 4.5, 2.6] } });
  add({ id: 'route-dash', type: 'line', source: 'route', filter: ['get', 'dash'],
    paint: { 'line-color': ['get', 'color'], 'line-width': 2.2, 'line-dasharray': [2, 1.6] } });
  // an invisible wide line, so a leg is easy to point at
  add({ id: 'route-hit', type: 'line', source: 'route', filter: ['has', 'i'], layout: round, paint: { 'line-color': '#000', 'line-opacity': 0, 'line-width': 16 } });
  add({ id: 'places', type: 'circle', source: 'places', layout: { 'circle-sort-key': ['get', 'score'] }, paint: {
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, ['+', 2.2, ['*', 0.9, ['get', 'score']]], 6, ['+', 5, ['*', 1.5, ['get', 'score']]]],
    'circle-color': ['get', 'color'], 'circle-opacity': ['case', ['>', ['get', 'score'], 0], 1, 0.75],
    'circle-stroke-color': ['case', ['get', 'sel'], '#fff', '#04141c'], 'circle-stroke-width': ['case', ['get', 'sel'], 3, 1] } });
  add({ id: 'place-names', type: 'symbol', source: 'places', minzoom: 3.2, layout: { 'text-field': ['get', 'name'], 'text-font': bold,
    'text-size': 12, 'text-offset': [0, 1], 'text-anchor': 'top', 'symbol-sort-key': ['-', 0, ['get', 'score']] },
    paint: { 'text-color': '#fff', 'text-halo-color': 'rgba(4,20,28,.9)', 'text-halo-width': 1.5 } });
  add({ id: 'ports', type: 'circle', source: 'ports', layout: { visibility: 'none', 'circle-sort-key': ['case', ['get', 'on'], 1, 0] }, paint: {
    'circle-radius': ['case', ['get', 'on'], 6.5, 4], 'circle-color': ['case', ['get', 'on'], '#fff', '#12829a'],
    'circle-stroke-color': ['case', ['get', 'on'], '#0f6f84', '#d8f6fb'], 'circle-stroke-width': ['case', ['get', 'on'], 3, 1.2] } });
  add({ id: 'port-names', type: 'symbol', source: 'ports', layout: { visibility: 'none', 'text-field': ['get', 'text'], 'text-font': bold,
    'text-size': 12, 'text-offset': [0, 0.9], 'text-anchor': 'top', 'symbol-sort-key': ['case', ['get', 'on'], 0, 1] },
    paint: { 'text-color': '#fff', 'text-halo-color': 'rgba(4,20,28,.9)', 'text-halo-width': 1.5 } });

  add({ id: 'bases', type: 'circle', source: 'bases', paint: { 'circle-radius': 7, 'circle-color': '#fff', 'circle-stroke-color': '#0f6f84', 'circle-stroke-width': 3 } });
  add({ id: 'base-names', type: 'symbol', source: 'bases', layout: { 'text-field': ['get', 'text'], 'text-font': bold, 'text-size': 13, 'text-offset': [0, -1], 'text-anchor': 'bottom', 'text-allow-overlap': true },
    paint: { 'text-color': '#fff', 'text-halo-color': 'rgba(4,20,28,.95)', 'text-halo-width': 1.8 } });

  // one tooltip for what is under the mouse: a port, a place, or else a leg of the voyage
  const tip = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10, className: 'tip', maxWidth: '300px' });
  let shown = '', leg = null;
  const light = i => {
    if (i === leg) return;
    if (leg !== null) map.setFeatureState({ source: 'route', id: leg + 1 }, { hover: false });
    leg = i;
    if (i !== null) map.setFeatureState({ source: 'route', id: i + 1 }, { hover: true });
  };
  map.on('mousemove', e => {
    const first = l => map.getLayer(l) && map.getLayoutProperty(l, 'visibility') !== 'none' && map.queryRenderedFeatures(e.point, { layers: [l] })[0];
    const f = first('ports') || first('places'), r = !f && first('route-hit');
    let key = '', html = '', at = null;
    if (f) {
      const p = f.properties, more = f.layer.id === 'ports' && hoverInfo.port?.(p.id);
      key = `${f.layer.id}:${p.id}`; at = f.geometry.coordinates;
      html = `<b>${esc(p.name || p.text)}</b>${p.sub ? `<br><span class="soft">${esc(p.sub)}</span>` : ''}${more || ''}`;
    } else if (r && hoverInfo.leg) {
      key = `leg:${r.properties.i}`; html = hoverInfo.leg(r.properties.i); at = e.lngLat;
    }
    light(r && html ? r.properties.i : null);
    map.getCanvas().style.cursor = html ? 'pointer' : '';
    if (!html) { if (shown) tip.remove(); shown = ''; return; }
    tip.setLngLat(at);
    if (key !== shown) { tip.setHTML(html).addTo(map); shown = key; }
  });
  map.on('mouseout', () => { tip.remove(); shown = ''; light(null); map.getCanvas().style.cursor = ''; });
  let hov = null;
  const hover = (id, on) => id !== null && map.setFeatureState({ source: 'countries', id }, { hover: on });
  map.on('mousemove', 'countries', e => {
    const id = e.features[0].id;
    if (id === hov) return;
    hover(hov, false); hov = id; hover(id, true);
  });
  map.on('mouseleave', 'countries', () => { hover(hov, false); hov = null; });
  let wh = null;
  const whover = (id, on) => id !== null && id !== undefined && map.setFeatureState({ source: 'world', id }, { hover: on });
  map.on('mousemove', 'world', e => { const id = e.features[0].id; if (id !== wh) { whover(wh, false); wh = id; whover(id, true); } });
  map.on('mouseleave', 'world', () => { whover(wh, false); wh = null; });

  map.on('click', e => {
    const box = [[e.point.x - 5, e.point.y - 5], [e.point.x + 5, e.point.y + 5]];
    const hit = l => map.queryRenderedFeatures(box, { layers: [l] })[0];
    const top = (view === 'sailing' && hit('ports')) || hit('places');
    if (top) return fire(top.layer.id === 'ports' ? 'port' : 'place', top.properties.id);
    if (view === 'journal') {
      const c = map.queryRenderedFeatures(e.point, { layers: ['world'] })[0];
      if (c) fire('land', { name: c.properties.name, at: e.lngLat });
      return;
    }
    if (view === 'sailing') {
      const r = hoverInfo.leg && hit('route-hit');
      if (r) return popup(e.lngLat, hoverInfo.leg(r.properties.i));
      const z = wx.danger && map.queryRenderedFeatures(e.point, { layers: ['danger'] })[0];
      if (z) return dangerPopup(z.properties.id, e.lngLat);
      const c = map.queryRenderedFeatures(e.point, { layers: ['countries'] })[0];
      if (c) fire('country', { name: c.properties.name, at: e.lngLat });
    }
  });
  map.on('mousemove', e => { if (view === 'sailing') readout(e.lngLat); });
  let dh = null;
  map.on('mousemove', 'danger', e => {
    const id = e.features[0].id;
    if (id !== dh) { if (dh !== null) map.setFeatureState({ source: 'danger', id: dh }, { hover: false }); dh = id; map.setFeatureState({ source: 'danger', id }, { hover: true }); }
  });
  map.on('mouseleave', 'danger', () => { if (dh !== null) map.setFeatureState({ source: 'danger', id: dh }, { hover: false }); dh = null; });
  onChange(drawPlaces);
}

let view = 'travel', selected = null, filter = null;
export function setFilter(fn) { filter = fn; drawPlaces(); }
export function select(id) { selected = id; drawPlaces(); }

export function drawPlaces() {
  if (!ready) return;
  const list = allPlaces().filter(p => p.id === selected || !filter || filter(p));
  map.getSource('places').setData(fc(list.map(p => {
    const s = score(p.id);
    return { type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: {
      id: p.id, name: p.name, sub: `${p.country || ''}${s ? ` · ${byN(levelOf(p.id)).text}` : ''}`, score: s ? s - 1 : 0,   // 0 to 4: "not interested" stays small
      sel: p.id === selected, color: extra(p.id).visited ? '#b7c2c4' : COLORS[verdict(p).v] } };
  })));
}

export function drawPorts(on) {
  if (!ready) return;
  map.getSource('ports').setData(fc(ports.map(p => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
    properties: { id: p.id, text: p.label, sub: p.name, on: on.has(p.id) } }))));
  const names = new Set(ports.filter(p => on.has(p.id)).map(p => p.country));
  if (countries) {
    for (const f of countries.features) f.properties.on = names.has(f.properties.name);
    map.getSource('countries').setData(countries);
  }
}

// the bases of a trip, with their names
export function drawBases(list) {
  if (!ready) return;
  map.getSource('bases').setData(fc(list.map((b, i) => ({ type: 'Feature', properties: { text: `${list.length > 1 ? `${i + 1}. ` : ''}${b.name.replace(/ \(.*\)| again/, '')}` }, geometry: { type: 'Point', coordinates: [b.lon, b.lat] } }))));
}

// parts: [{ line:[[lon,lat]...], color, dash, i }]. With i, hovering the line asks hoverInfo.leg(i) what to say.
export const hoverInfo = { port: null, leg: null };
export function drawRoute(parts) {
  if (!ready) return;
  map.getSource('route').setData(fc(parts.map(p => ({ type: 'Feature', ...(p.i === undefined ? {} : { id: p.i + 1 }),
    properties: { color: p.color, dash: !!p.dash, ...(p.i === undefined ? {} : { i: p.i }) },
    geometry: { type: 'MultiLineString', coordinates: splitDateLine(p.line) } }))));
}

let countries = null, topo = null;
const getTopo = () => (topo ||= fetch('https://unpkg.com/world-atlas@2.0.2/countries-50m.json').then(r => r.json()).catch(e => { topo = null; throw e; }));
async function loadCountries() {
  if (countries) return;
  countries = await shapes(new Set(ports.map(p => p.country)));
}
// country outlines from world-atlas, only those named in keep (all when keep is null)
async function shapes(keep) {
  const t = await getTopo();
  const g = topojson.feature(t, t.objects.countries);
  if (keep) g.features = g.features.filter(f => keep.has(f.properties.name));
  // keep rings that touch the date line in one piece
  const fix = ring => {
    let off = 0;
    return ring.map(([x, y], i) => {
      if (i) { const d = x - ring[i - 1][0]; if (d > 180) off -= 360; if (d < -180) off += 360; }
      return [x + off, y];
    });
  };
  g.features.forEach((f, i) => {
    f.id = i + 1;
    f.properties = { name: f.properties.name, on: false };
    const c = f.geometry.coordinates;
    f.geometry.coordinates = f.geometry.type === 'Polygon' ? c.map(fix) : c.map(p => p.map(fix));
  });
  return g;
}

// ---- the journal: every country of the world, the ones you have been to coloured
let world = null;
export async function showWorld(isOn) {
  if (!ready) return null;
  world ||= await shapes(null);
  for (const f of world.features) f.properties.on = !!isOn(f.properties.name);
  map.getSource('world').setData(world);
  return world;
}

export async function setView(v) {
  view = v;
  if (!ready) return;
  const sail = v === 'sailing';
  for (const l of ['ports', 'port-names', 'countries']) map.setLayoutProperty(l, 'visibility', sail ? 'visible' : 'none');
  for (const l of ['world', 'world-line']) map.setLayoutProperty(l, 'visibility', v === 'journal' ? 'visible' : 'none');
  if (!sail) { showStorms(null); showWeather(null); return; }
  try { await loadCountries(); } catch { /* country shapes are optional: ports still work */ }
  drawPorts(new Set([state.sail.start, ...state.sail.stops]));
}

// Where tropical storms form, by month. Broad outlines for planning only.
export const ZONES = {
  NA: { name: 'hurricane season', months: [6, 7, 8, 9, 10, 11], box: [[-98, 18], [-98, 31], [-80, 36], [-60, 42], [-38, 36], [-18, 18], [-18, 9], [-60, 11.5], [-75, 12], [-84, 13], [-90, 16]] },
  NEP: { name: 'hurricane season', months: [5, 6, 7, 8, 9, 10, 11], box: [[-168, 10], [-168, 24], [-125, 25], [-108, 25], [-96, 15.5], [-92, 12], [-110, 9]] },
  NWP: { name: 'typhoon season', months: [5, 6, 7, 8, 9, 10, 11, 12], box: [[105, 9], [107, 18], [110, 21], [120, 28], [122, 34], [145, 42], [170, 36], [179, 18], [165, 8], [128, 7]] },
  NI: { name: 'cyclone and monsoon season', months: [5, 6, 7, 8, 9, 10, 11, 12], box: [[51, 10], [57, 20], [67, 24], [72.5, 18], [75, 9], [80, 7], [79.5, 12], [86, 21], [92, 22], [97, 15], [97, 8], [80, 4], [60, 5]] },
  SI: { name: 'cyclone season', months: [11, 12, 1, 2, 3, 4], box: [[36, -26], [41, -14], [50, -9], [90, -8], [125, -9], [137, -11], [137, -16], [122, -20], [113, -28], [80, -32], [45, -33]] },
  SP: { name: 'cyclone season', months: [11, 12, 1, 2, 3, 4], box: [[137, -11], [150, -9], [179, -7], [200, -9], [222, -14], [222, -24], [200, -28], [170, -32], [153, -30], [146, -19], [141, -15]] },
};
export function showStorms(month) {
  if (!ready) return;
  const on = month ? Object.values(ZONES).filter(z => z.months.includes(month)) : [];
  map.getSource('zones').setData(fc(on.map(z => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[...z.box, z.box[0]]] } }))));
}

// ---- the weather and danger layers of the sailing map
const wx = { month: 0, danger: false, storms: false, wind: false };
let wxKey = '';
export async function showWeather(o) {
  if (!ready) return;
  Object.assign(wx, o || { danger: false, storms: false, wind: false });
  const box = document.getElementById('wx');
  const key = JSON.stringify(wx);
  if (key === wxKey) return;
  wxKey = key;
  const m = wx.month, on = wx.danger ? DANGERS.filter(z => dangerOn(z, m)) : [];
  map.getSource('danger').setData(fc(on.map(z => ({ type: 'Feature', id: DANGERS.indexOf(z) + 1,
    properties: { id: z.id, level: z.level }, geometry: { type: 'Polygon', coordinates: [[...z.poly, z.poly[0]]] } }))));
  map.getSource('danger-names').setData(fc(on.map(z => ({ type: 'Feature', properties: { name: z.name, level: z.level },
    geometry: { type: 'Point', coordinates: [z.poly.reduce((a, p) => a + p[0], 0) / z.poly.length, z.poly.reduce((a, p) => a + p[1], 0) / z.poly.length] } }))));
  const need = m && (wx.storms || wx.wind);
  if (need) { weatherTiles(); await loadWeather(); if (key !== wxKey) return; }
  raster('wx-storm', need && wx.storms ? `wx://storm/${m}/{z}/{x}/{y}` : null);
  raster('wx-wind', need && wx.wind && !wx.storms ? `wx://wind/${m}/{z}/{x}/{y}` : null);
  map.getSource('wind-arrows').setData(need && wx.wind ? windArrows(m) : empty);
  if (box) box.hidden = !o;                       // the box holds the layer switches, so it stays while sailing
  last = null;
  map.triggerRepaint();
}
function raster(id, url) {
  if (map.getLayer(id)) map.removeLayer(id);
  if (map.getSource(id)) map.removeSource(id);
  if (!url) return;
  map.addSource(id, { type: 'raster', tiles: [url], tileSize: 256, maxzoom: 9 });
  map.addLayer({ id, type: 'raster', source: id, paint: { 'raster-opacity': id === 'wx-wind' ? 0.62 : 0.8, 'raster-fade-duration': 0 } }, 'danger');
}
// under the mouse: what the wind and the storms do here that month
let last = null;
function readout(at) {
  const el = document.getElementById('wxhere');
  if (!el || !wx.month || !(wx.storms || wx.wind)) { if (el) el.textContent = ''; return; }
  if (last && Math.abs(last.lng - at.lng) < 0.3 && Math.abs(last.lat - at.lat) < 0.3) return;
  last = at;
  const M = new Date(2000, wx.month - 1).toLocaleString('en', { month: 'long' }), parts = [];
  try {
    if (wx.wind) parts.push(`Wind in ${M}: ${windHere(at.lat, at.lng, wx.month).text}`);
    if (wx.storms) { const p = Math.round(stormAt(at.lat, at.lng, wx.month)); parts.push(p >= 2 ? `Tropical storm within ${stormKm()} km in ${p}% of ${M}s (${stormYears()})` : `No tropical storms here in ${M}`); }
  } catch { /* still loading */ }
  el.textContent = parts.join(' · ');
}
function dangerPopup(id, at) {
  const z = DANGERS.find(x => x.id === id);
  const months = z.months ? ` · ${z.months.map(n => new Date(2000, n - 1).toLocaleString('en', { month: 'short' })).join(', ')}` : '';
  popup(at, `<b>${esc(z.name)}</b><br><span class="sm soft">${esc(LEVEL[z.level])}${months}</span><p class="sm" style="margin:6px 0">${esc(z.why)}</p>${z.links.map(([t, u]) => `<a class="link" target="_blank" rel="noopener" href="${esc(u)}">${esc(t)}</a>`).join(' · ')}`);
}

// keep the globe centred in the part of the screen the panels leave free
export function pad() {
  if (!map) return;
  const detail = document.body.classList.contains('has-detail');
  map.setPadding(wide() ? { left: 394, right: detail && innerWidth > 1100 ? 374 : 0, top: 50, bottom: 0 } : { left: 0, right: 0, top: 96, bottom: innerHeight * 0.46 });
}
export function flyTo(p, zoom = 5.5) {
  if (!ready) return;
  pad();
  map.flyTo({ center: [p.lon, p.lat], zoom, duration: 1600 });
}

// Show a group of places. On a globe, fitting a box only works for groups smaller than a hemisphere.
export function fit(list) {
  if (!ready || !list.length) return;
  if (list.length === 1) return flyTo(list[0]);
  const ref = list[0].lon, b = new maplibregl.LngLatBounds();
  for (const p of list) {
    let lon = p.lon;
    while (lon - ref > 180) lon -= 360;
    while (lon - ref < -180) lon += 360;
    b.extend([lon, p.lat]);
  }
  const cam = map.cameraForBounds(b, { maxZoom: 7, padding: 60 });
  const c = b.getCenter(), zoom = Math.max(1.2, Math.min(7, (cam?.zoom ?? 3) - 0.35));
  flyTo({ lon: c.lng, lat: c.lat }, zoom);
}

// turn the globe without changing anything else
export const look = o => ready && map.easeTo(o);
export const zoomNow = () => (ready ? map.getZoom() : 2);
export const popup = (at, html) => new maplibregl.Popup({ className: 'pick', maxWidth: '260px' }).setLngLat(at).setHTML(html).addTo(map);
