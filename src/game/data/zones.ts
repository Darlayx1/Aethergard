import type { WorldLandmark, ZoneDef, ZoneId } from '../types';

export const WORLD_RADIUS = 580;

export const ZONES: Record<ZoneId, ZoneDef> = {
  city_center: {
    id: 'city_center',
    name: 'Pusat Kota Aethergard',
    minRadius: 0,
    maxRadius: 95,
    dangerLabel: 'Wilayah Aman',
    dangerLevel: 'safe',
    levelRange: [0, 0],
    fogColor: 0xc9d3d9,
    fogDensity: 0.0022,
    description:
      'Jantung kerajaan yang dikelilingi tembok batu megah. Tempat berkumpulnya pandai besi, pedagang, tabib, penginapan, dan Balai Serikat Petualang.',
  },
  outskirts: {
    id: 'outskirts',
    name: 'Pinggiran Kota Aethergard',
    minRadius: 95,
    maxRadius: 185,
    dangerLabel: 'Ancaman Rendah',
    dangerLevel: 'low',
    levelRange: [1, 3],
    fogColor: 0xbfd0c8,
    fogDensity: 0.0027,
    description:
      'Hamparan ladang gandum, kincir angin, dan rumah pengrajin di luar empat gerbang kota. Hewan liar dan bandit pemula mulai mengintai.',
  },
  villages: {
    id: 'villages',
    name: 'Lingkar Empat Desa',
    minRadius: 185,
    maxRadius: 310,
    dangerLabel: 'Ancaman Sedang',
    dangerLevel: 'med',
    levelRange: [4, 8],
    fogColor: 0xadbda9,
    fogDensity: 0.0033,
    description:
      'Wilayah Desa Lembah Hijau, Desa Rimba Kabut, Desa Bukit Besi, dan Desa Pos Utara. Sumber bahan tempa dan herbal melimpah namun perampok kian berani.',
  },
  deep_wilds: {
    id: 'deep_wilds',
    name: 'Rimba Dalam & Ngarai Liar',
    minRadius: 310,
    maxRadius: 440,
    dangerLabel: 'Ancaman Tinggi',
    dangerLevel: 'high',
    levelRange: [9, 16],
    fogColor: 0x73817d,
    fogDensity: 0.0044,
    description:
      'Hutan pinus purba, kamp bandit bersenjata, dan reruntuhan menara pengawas. Hanya petualang bersenjata tempa dan zirah kuat yang mampu bertahan.',
  },
  blighted_lands: {
    id: 'blighted_lands',
    name: 'Tanah Kelam & Reruntuhan Kuno',
    minRadius: 440,
    maxRadius: WORLD_RADIUS,
    dangerLabel: 'Ancaman Ekstrem',
    dangerLevel: 'extreme',
    levelRange: [17, 25],
    fogColor: 0x3b353c,
    fogDensity: 0.0062,
    description:
      'Wilayah terluar yang diselimuti abu dan kabut kelam. Dihuni ksatria terkutuk, penjaga Aether yang korup, serta tiga Penguasa Wilayah (World Boss).',
  },
};

export const ZONE_ORDER: ZoneId[] = [
  'city_center',
  'outskirts',
  'villages',
  'deep_wilds',
  'blighted_lands',
];

export const LANDMARKS: WorldLandmark[] = [
  {
    id: 'wayshrine_city',
    name: 'Alun-Alun Surya Aethergard',
    subtitle: 'Kuil Aether Pusat Kota',
    kind: 'wayshrine',
    x: 0,
    z: 18,
    zoneId: 'city_center',
    wayshrine: true,
  },
  {
    id: 'landmark_blacksmith',
    name: 'Bengkel Api Abadi',
    subtitle: 'Pandai Besi & Penempaan',
    kind: 'shop',
    x: 28,
    z: -16,
    zoneId: 'city_center',
  },
  {
    id: 'landmark_guild',
    name: 'Balai Serikat Petualang',
    subtitle: 'Quest Utama & Papan Bounty',
    kind: 'city',
    x: 0,
    z: -42,
    zoneId: 'city_center',
  },
  {
    id: 'landmark_inn',
    name: 'Penginapan Bintang Utara',
    subtitle: 'Istirahat & Tungku Masak',
    kind: 'shop',
    x: -30,
    z: -16,
    zoneId: 'city_center',
  },
  // Four Thematic Villages
  {
    id: 'wayshrine_lembah_hijau',
    name: 'Desa Lembah Hijau',
    subtitle: 'Desa Pertanian & Herbal (Selatan)',
    kind: 'village',
    x: 0,
    z: 242,
    zoneId: 'villages',
    wayshrine: true,
  },
  {
    id: 'wayshrine_rimba_kabut',
    name: 'Desa Rimba Kabut',
    subtitle: 'Desa Pemburu & Hutan Pinus (Timur)',
    kind: 'village',
    x: 245,
    z: 0,
    zoneId: 'villages',
    wayshrine: true,
  },
  {
    id: 'wayshrine_bukit_besi',
    name: 'Desa Bukit Besi',
    subtitle: 'Desa Tambang Bijih & Baja (Barat)',
    kind: 'village',
    x: -245,
    z: 0,
    zoneId: 'villages',
    wayshrine: true,
  },
  {
    id: 'wayshrine_pos_utara',
    name: 'Desa Pos Utara',
    subtitle: 'Benteng Terdepan Veteran (Utara)',
    kind: 'village',
    x: 0,
    z: -242,
    zoneId: 'villages',
    wayshrine: true,
  },
  // Three Outer World Boss Landmarks
  {
    id: 'boss_fenrir_lair',
    name: 'Sarang Fenrir Rimba',
    subtitle: 'World Boss Lv. 14 (Timur Terluar)',
    kind: 'boss',
    x: 472,
    z: 28,
    zoneId: 'blighted_lands',
  },
  {
    id: 'boss_obsidian_canyon',
    name: 'Kawah Golem Obsidian',
    subtitle: 'World Boss Lv. 19 (Barat Terluar)',
    kind: 'boss',
    x: -475,
    z: -24,
    zoneId: 'blighted_lands',
  },
  {
    id: 'boss_malakor_citadel',
    name: 'Reruntuhan Singgasana Malakor',
    subtitle: 'Boss Utama Lv. 25 (Utara Terluar)',
    kind: 'boss',
    x: 0,
    z: -512,
    zoneId: 'blighted_lands',
  },
];

export function getDistanceFromCenter(x: number, z: number): number {
  return Math.hypot(x, z);
}

export function getZoneByDistance(distance: number): ZoneDef {
  if (distance < ZONES.city_center.maxRadius) return ZONES.city_center;
  if (distance < ZONES.outskirts.maxRadius) return ZONES.outskirts;
  if (distance < ZONES.villages.maxRadius) return ZONES.villages;
  if (distance < ZONES.deep_wilds.maxRadius) return ZONES.deep_wilds;
  return ZONES.blighted_lands;
}

export function getZoneByPosition(x: number, z: number): ZoneDef {
  return getZoneByDistance(getDistanceFromCenter(x, z));
}

/**
 * Computes scaled enemy level monotonically from radial distance outside the city walls.
 */
export function getScaledEnemyLevel(distance: number, baseLevel = 1): number {
  if (distance <= ZONES.city_center.maxRadius) return 1;
  const distFactor = Math.floor((distance - ZONES.city_center.maxRadius) / 18) + 1;
  return Math.max(baseLevel, Math.min(28, distFactor));
}

export function getSpecificSubAreaName(x: number, z: number): string {
  for (const lm of LANDMARKS) {
    if (lm.kind === 'village' && Math.hypot(x - lm.x, z - lm.z) < 58) {
      return lm.name;
    }
    if (lm.kind === 'boss' && Math.hypot(x - lm.x, z - lm.z) < 55) {
      return lm.name;
    }
  }
  return getZoneByPosition(x, z).name;
}
