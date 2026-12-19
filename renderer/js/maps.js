// Map artwork is loaded at runtime from MurkyYT/cs2-map-icons, which is rebuilt from the
// game files on every CS2 update. The images belong to Valve and are not bundled.
const IMAGE_BASE = 'https://raw.githubusercontent.com/MurkyYT/cs2-map-icons/main/images';
const MAPS_WITH_IMAGES = new Set([
  'ar_baggage',
  'ar_pool_day',
  'ar_shoots',
  'ar_shoots_night',
  'cs_agency',
  'cs_alpine',
  'cs_italy',
  'cs_office',
  'cs_shelter',
  'de_ancient',
  'de_ancient_night',
  'de_anubis',
  'de_assembly',
  'de_basalt',
  'de_boulder',
  'de_brewery',
  'de_cache',
  'de_canals',
  'de_cbble',
  'de_debris',
  'de_dogtown',
  'de_dust',
  'de_dust2',
  'de_edin',
  'de_eldorado',
  'de_fachwerk',
  'de_golden',
  'de_grail',
  'de_inferno',
  'de_jura',
  'de_lake',
  'de_memento',
  'de_mills',
  'de_mirage',
  'de_nuke',
  'de_overpass',
  'de_palacio',
  'de_palais',
  'de_poseidon',
  'de_rooftop',
  'de_sanctum',
  'de_stronghold',
  'de_sugarcane',
  'de_thera',
  'de_train',
  'de_transit',
  'de_vertigo',
  'de_warden',
  'de_whistle',
]);

const FALLBACK_COLORS = {
  mirage: '#b5813f',
  inferno: '#a5452a',
  dust2: '#c4a05a',
  nuke: '#3b7a8b',
  ancient: '#4b7b3e',
  anubis: '#3d7f9e',
  train: '#6b6f78',
  overpass: '#5c8a4b',
  vertigo: '#4e6c9e',
  cache: '#7a8a55',
  office: '#5d6b80',
  italy: '#a86a3c',
};

/** "de_dust2" -> "dust2" */
export const mapKey = (map) => String(map || '').replace(/^(de|cs|ar)_/, '');
export const sameMap = (a, b) => Boolean(a && b) && mapKey(a) === mapKey(b);

export function mapName(map) {
  const key = mapKey(map);
  return key === 'dust2' ? 'Dust II' : key.charAt(0).toUpperCase() + key.slice(1);
}

function imageId(map) {
  const id = String(map || '').toLowerCase();
  if (MAPS_WITH_IMAGES.has(id)) return id;
  return ['de_', 'cs_', 'ar_'].map((prefix) => prefix + id).find((m) => MAPS_WITH_IMAGES.has(m));
}

export function mapImageUrl(map) {
  const id = imageId(map);
  return id ? `${IMAGE_BASE}/thumbs/${id}_png.png` : null;
}

export function mapIconUrl(map) {
  const id = imageId(map);
  return id ? `${IMAGE_BASE}/${id}.png` : null;
}

const fallbackGradient = (map) =>
  `linear-gradient(120deg, ${FALLBACK_COLORS[mapKey(map)] || '#4b5563'}, #1b2030 110%)`;

/** CSS background with the map image; the gradient shows while loading or if it fails. */
export function mapBackground(map, { shade = null } = {}) {
  const url = mapImageUrl(map);
  if (!url) return fallbackGradient(map);
  const overlay =
    shade === null
      ? ''
      : `linear-gradient(rgba(10,12,18,${shade}), rgba(10,12,18,${shade + 0.3})), `;
  return `${overlay}url('${url}') center/cover, ${fallbackGradient(map)}`;
}

export const mapThumbnail = (map) =>
  `<span class="map-thumb" style="background:${mapBackground(map)}"></span>`;
