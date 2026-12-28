import * as THREE from 'three';
import { LANDMARKS, WORLD_RADIUS } from '../data/zones';
import type { GraphicsQuality } from '../types';
import type { MaterialLibrary } from '../engine/TextureFactory';
import { getRiverDepth, getRoadFactor, getTerrainHeight } from './Terrain';

export interface WorldCollider {
  x: number;
  z: number;
  radius: number;
}

export interface WorldChest {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  tier: 'common' | 'rare' | 'epic' | 'legendary';
  opened: boolean;
  lidPivot: THREE.Object3D;
  gold: number;
  items: Array<{ itemId: string; quantity: number }>;
}

export interface WorldResourceNode {
  id: string;
  name: string;
  actionLabel: string;
  itemId: string;
  yieldMin: number;
  yieldMax: number;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Object3D;
  respawnTimer: number;
  available: boolean;
}

export interface WorldCampfire {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  flameMesh: THREE.Mesh;
  light?: THREE.PointLight;
}

export interface WorldWayshrine {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  crystalMesh: THREE.Mesh;
}

export interface WorldAnvil {
  id: string;
  x: number;
  y: number;
  z: number;
}

export interface BuiltWorld {
  root: THREE.Group;
  colliders: WorldCollider[];
  chests: WorldChest[];
  resources: WorldResourceNode[];
  campfires: WorldCampfire[];
  wayshrines: WorldWayshrine[];
  anvils: WorldAnvil[];
  updateAnimations: (dt: number, elapsed: number, isNight: boolean) => void;
}

function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildWorld(
  materials: MaterialLibrary,
  quality: GraphicsQuality,
  openedChestIds: string[],
): BuiltWorld {
  const root = new THREE.Group();
  const colliders: WorldCollider[] = [];
  const chests: WorldChest[] = [];
  const resources: WorldResourceNode[] = [];
  const campfires: WorldCampfire[] = [];
  const wayshrines: WorldWayshrine[] = [];
  const anvils: WorldAnvil[] = [];

  const windmillBlades: THREE.Object3D[] = [];
  const rotatingCrystals: THREE.Object3D[] = [];
  const lanternLights: THREE.PointLight[] = [];
  const lanternBulbs: THREE.MeshStandardMaterial[] = [];

  const castShadows = quality !== 'mobile';

  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    shadow = castShadows,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // === HELPER: MEDIEVAL HOUSE / BUILDING ===
  const createMedievalHouse = (
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rotY: number,
    style: 'city' | 'village' | 'stone',
    stories = 1,
  ) => {
    const y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;

    const wallMat =
      style === 'stone'
        ? materials.castleStone
        : style === 'city'
          ? materials.plasterTimber
          : materials.darkWood;
    const roofMat = style === 'village' ? materials.thatchRoof : materials.slateRoof;

    // Stone foundation plinth
    addBox(g, w + 0.5, 1.1, d + 0.5, materials.castleStone, 0, 0.55, 0);

    // Main body
    const bodyH = h * stories;
    addBox(g, w, bodyH, d, wallMat, 0, 1.0 + bodyH / 2, 0);

    // Second-story timber overhang for city buildings
    if (stories > 1) {
      addBox(g, w + 0.7, h * 0.95, d + 0.7, materials.plasterTimber, 0, 1.0 + h * 1.45, 0);
    }

    // Pitched Roof (Prism via 4-sided Cone rotated 45 deg)
    const roofH = Math.max(2.6, Math.min(w, d) * 0.42);
    const roofRadius = Math.hypot(w, d) * 0.58;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(roofRadius, roofH, 4), roofMat);
    roof.position.set(0, 1.0 + bodyH + roofH / 2 - 0.1, 0);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(w / Math.max(w, d) * 1.18, 1, d / Math.max(w, d) * 1.18);
    roof.castShadow = castShadows;
    roof.receiveShadow = true;
    g.add(roof);

    // Front Door
    addBox(g, 1.5, 2.5, 0.28, materials.darkWood, 0, 2.25, d / 2 + 0.08, false);
    // Warm Glowing Windows
    const winY = 2.6;
    addBox(g, 1.1, 1.1, 0.16, materials.glowWindow, -w * 0.28, winY, d / 2 + 0.06, false);
    addBox(g, 1.1, 1.1, 0.16, materials.glowWindow, w * 0.28, winY, d / 2 + 0.06, false);

    // Stone Chimney
    addBox(g, 1.1, bodyH + roofH + 1.2, 1.1, materials.castleStone, w * 0.3, (bodyH + roofH) * 0.55, -d * 0.24, false);

    root.add(g);
    colliders.push({ x, z, radius: Math.max(w, d) * 0.55 });
  };

  // === HELPER: CAMPFIRE ===
  const createCampfire = (id: string, name: string, x: number, z: number, withLight: boolean) => {
    const y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);

    // Ring of stones
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), materials.rock);
      stone.position.set(Math.cos(a) * 0.85, 0.15, Math.sin(a) * 0.85);
      g.add(stone);
    }
    // Crossed firewood logs
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.3, 6), materials.bark);
      log.position.set(0, 0.2, 0);
      log.rotation.z = Math.PI / 2 - 0.25;
      log.rotation.y = (i * Math.PI) / 3;
      g.add(log);
    }
    // Flickering Fire Cone
    const flameMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 1.15, 7),
      materials.glowFire,
    );
    flameMesh.position.y = 0.65;
    g.add(flameMesh);

    let light: THREE.PointLight | undefined;
    if (withLight) {
      light = new THREE.PointLight(0xff8e3c, 2.2, 16, 1.8);
      light.position.set(0, 1.4, 0);
      g.add(light);
    }

    root.add(g);
    campfires.push({ id, name, x, y, z, flameMesh, light });
  };

  // === HELPER: AETHER WAYSHRINE ===
  const createWayshrine = (id: string, name: string, x: number, z: number) => {
    const y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 0.6, 8), materials.castleStone);
    base.position.y = 0.3;
    base.receiveShadow = true;
    g.add(base);

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 2.1, 6), materials.castleStone);
    pillar.position.y = 1.5;
    pillar.castShadow = castShadows;
    g.add(pillar);

    const crystalMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.72, 0),
      materials.glowAether.clone(),
    );
    crystalMesh.position.y = 3.55;
    g.add(crystalMesh);
    rotatingCrystals.push(crystalMesh);

    if (quality !== 'mobile') {
      const light = new THREE.PointLight(0x5eb8ff, 1.8, 14, 1.8);
      light.position.set(0, 3.6, 0);
      g.add(light);
    }

    root.add(g);
    colliders.push({ x, z, radius: 1.5 });
    wayshrines.push({ id, name, x, y, z, crystalMesh });
  };

  // === HELPER: TREASURE CHEST ===
  const createChest = (
    id: string,
    name: string,
    x: number,
    z: number,
    tier: WorldChest['tier'],
    gold: number,
    items: Array<{ itemId: string; quantity: number }>,
  ) => {
    const y = getTerrainHeight(x, z);
    const opened = openedChestIds.includes(id);
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const trimMat = tier === 'legendary' || tier === 'epic' ? materials.agedGold : materials.forgedSteel;
    addBox(g, 1.4, 0.72, 0.9, materials.darkWood, 0, 0.36, 0, castShadows);
    addBox(g, 1.46, 0.14, 0.96, trimMat, 0, 0.68, 0, false);

    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.72, -0.45);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.28, 0.92), materials.darkWood);
    lid.position.set(0, 0.14, 0.45);
    lidPivot.add(lid);
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.1), trimMat);
    clasp.position.set(0, 0.08, 0.92);
    lidPivot.add(clasp);
    if (opened) lidPivot.rotation.x = -Math.PI * 0.52;
    g.add(lidPivot);

    root.add(g);
    chests.push({ id, name, x, y, z, tier, opened, lidPivot, gold, items });
  };

  // =========================================================================
  // 1. PUSAT KOTA AETHERGARD (r < 95m)
  // =========================================================================

  // Cobblestone Plaza Disc
  const plazaMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(89.5, 89.5, 0.16, 48),
    materials.cobblestone,
  );
  plazaMesh.position.y = 0.04;
  plazaMesh.receiveShadow = true;
  root.add(plazaMesh);

  // Central Alun-Alun Surya Fountain at (0, 0)
  {
    const f = new THREE.Group();
    const outerRim = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.2, 1.15, 12), materials.castleStone);
    outerRim.position.y = 0.58;
    outerRim.castShadow = castShadows;
    outerRim.receiveShadow = true;
    f.add(outerRim);

    const waterPool = new THREE.Mesh(new THREE.CylinderGeometry(6.1, 6.1, 0.15, 16), materials.water);
    waterPool.position.y = 1.05;
    f.add(waterPool);

    const centerSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.7, 4.4, 8), materials.castleStone);
    centerSpire.position.y = 2.4;
    centerSpire.castShadow = castShadows;
    f.add(centerSpire);

    const topCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), materials.glowAether);
    topCrystal.position.y = 5.9;
    f.add(topCrystal);
    rotatingCrystals.push(topCrystal);

    root.add(f);
    colliders.push({ x: 0, z: 0, radius: 7.2 });
  }

  // Fortress City Ring Wall (r = 90m) with 4 Open Cardinal Gates
  const wallSegments = 36;
  const wallRadius = 90;
  for (let i = 0; i < wallSegments; i++) {
    const angle = (i / wallSegments) * Math.PI * 2;
    const deg = ((angle * 180) / Math.PI + 360) % 360;
    // Leave clean gate openings at 0°, 90°, 180°, 270°
    const isGate =
      Math.abs(deg - 0) < 6 ||
      Math.abs(deg - 90) < 6 ||
      Math.abs(deg - 180) < 6 ||
      Math.abs(deg - 270) < 6 ||
      Math.abs(deg - 360) < 6;

    const wx = Math.cos(angle) * wallRadius;
    const wz = Math.sin(angle) * wallRadius;

    if (isGate) {
      // Grand Archway Gatehouse
      const gateGroup = new THREE.Group();
      gateGroup.position.set(wx, 0, wz);
      gateGroup.rotation.y = -angle + Math.PI / 2;

      // Twin Gate Towers (open 10m passage in the middle)
      addBox(gateGroup, 5.2, 14.5, 5.6, materials.castleStone, -7.8, 7.25, 0);
      addBox(gateGroup, 5.2, 14.5, 5.6, materials.castleStone, 7.8, 7.25, 0);
      // Gate overhead bridge & battlements
      addBox(gateGroup, 16.2, 3.8, 5.2, materials.castleStone, 0, 11.4, 0);
      // Hanging Royal Banners
      addBox(gateGroup, 1.5, 5.0, 0.14, materials.bannerCrimson, -7.8, 8.2, 2.95, false);
      addBox(gateGroup, 1.5, 5.0, 0.14, materials.bannerCrimson, 7.8, 8.2, 2.95, false);
      addBox(gateGroup, 1.5, 5.0, 0.14, materials.bannerCrimson, -7.8, 8.2, -2.95, false);
      addBox(gateGroup, 1.5, 5.0, 0.14, materials.bannerCrimson, 7.8, 8.2, -2.95, false);

      root.add(gateGroup);
      // Collide only the left & right gate towers, leaving center wide open!
      const perpX = -Math.sin(angle);
      const perpZ = Math.cos(angle);
      colliders.push({ x: wx + perpX * 7.8, z: wz + perpZ * 7.8, radius: 3.4 });
      colliders.push({ x: wx - perpX * 7.8, z: wz - perpZ * 7.8, radius: 3.4 });
    } else {
      const segLen = (2 * Math.PI * wallRadius) / wallSegments + 0.9;
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(segLen, 9.6, 3.6),
        materials.castleStone,
      );
      wall.position.set(wx, 4.8, wz);
      wall.rotation.y = -angle + Math.PI / 2;
      wall.castShadow = castShadows;
      wall.receiveShadow = true;
      root.add(wall);
      colliders.push({ x: wx, z: wz, radius: 4.4 });

      // Corner Watchtowers every 3 segments
      if (i % 3 === 1) {
        const tower = new THREE.Mesh(
          new THREE.CylinderGeometry(3.4, 3.9, 15.5, 8),
          materials.castleStone,
        );
        tower.position.set(wx, 7.75, wz);
        tower.castShadow = castShadows;
        tower.receiveShadow = true;
        root.add(tower);

        const cap = new THREE.Mesh(new THREE.ConeGeometry(4.4, 4.2, 8), materials.slateRoof);
        cap.position.set(wx, 17.4, wz);
        root.add(cap);
      }
    }
  }

  // Grand Citadel / Balai Serikat Petualang at (0, -52)
  {
    const cit = new THREE.Group();
    cit.position.set(0, 0, -52);
    addBox(cit, 24, 12, 16, materials.castleStone, 0, 6, 0);
    addBox(cit, 12, 22, 12, materials.castleStone, 0, 11, -3);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(8.5, 9, 4), materials.slateRoof);
    spire.position.set(0, 26.5, -3);
    spire.rotation.y = Math.PI / 4;
    cit.add(spire);
    // Flanking Towers
    for (const sx of [-11.5, 11.5]) {
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 16, 8), materials.castleStone);
      tw.position.set(sx, 8, 5);
      tw.castShadow = castShadows;
      cit.add(tw);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4, 4.5, 8), materials.slateRoof);
      roof.position.set(sx, 18.2, 5);
      cit.add(roof);
    }
    addBox(cit, 3.8, 5.2, 0.5, materials.darkWood, 0, 2.6, 8.1, false);
    addBox(cit, 1.8, 6.2, 0.14, materials.bannerBlue, -6, 6.5, 8.2, false);
    addBox(cit, 1.8, 6.2, 0.14, materials.bannerBlue, 6, 6.5, 8.2, false);
    root.add(cit);
    colliders.push({ x: 0, z: -52, radius: 12.2 });
  }

  // Bengkel Pandai Besi "Api Abadi" (34, -14) + Forge Furnace & Interactive Anvil
  createMedievalHouse(36, -14, 11, 5.4, 10, -Math.PI / 2, 'stone', 1);
  {
    const forge = new THREE.Group();
    forge.position.set(27.5, 0, -14);
    // Brick forge hearth
    addBox(forge, 2.6, 2.1, 2.6, materials.castleStone, 0, 1.05, -2.5);
    const coals = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.4, 1.5), materials.glowFire);
    coals.position.set(0, 2.15, -2.5);
    forge.add(coals);
    // Iron Anvil
    addBox(forge, 0.7, 0.6, 0.5, materials.darkWood, -1.2, 0.3, 0.6, false);
    addBox(forge, 1.1, 0.38, 0.52, materials.forgedSteel, -1.2, 0.78, 0.6, false);
    if (quality !== 'mobile') {
      const fLight = new THREE.PointLight(0xff7722, 2.5, 16, 1.7);
      fLight.position.set(0, 2.8, -2.5);
      forge.add(fLight);
    }
    root.add(forge);
    anvils.push({ id: 'anvil_city', x: 26.3, y: 0, z: -13.4 });
  }

  // Penginapan "Bintang Utara" (-36, -14) + Outdoor Hearth
  createMedievalHouse(-36, -14, 13, 5.0, 12, Math.PI / 2, 'city', 2);
  createCampfire('camp_inn', 'Tungku Penginapan Bintang Utara', -24, -8, quality !== 'mobile');

  // Gudang Senjata & Zirah (-28, 18) & Apotek Alkimia (-32, -36)
  createMedievalHouse(-29, 18, 11, 5.2, 10, Math.PI * 0.75, 'stone', 1);
  createMedievalHouse(-32, -36, 10, 4.8, 9, Math.PI * 0.28, 'city', 1);

  // Pasar Utama Stalls (23, 14) & Surrounding Residential City Houses
  for (let i = 0; i < 3; i++) {
    const sx = 23 + i * 6.5;
    const sz = 16 + (i % 2) * 5;
    const stall = new THREE.Group();
    stall.position.set(sx, 0, sz);
    stall.rotation.y = -Math.PI * 0.75;
    addBox(stall, 3.6, 1.0, 1.6, materials.darkWood, 0, 0.5, 0, false);
    addBox(stall, 0.16, 2.8, 0.16, materials.darkWood, -1.7, 1.4, -0.7, false);
    addBox(stall, 0.16, 2.8, 0.16, materials.darkWood, 1.7, 1.4, -0.7, false);
    addBox(stall, 0.16, 2.5, 0.16, materials.darkWood, -1.7, 1.25, 0.7, false);
    addBox(stall, 0.16, 2.5, 0.16, materials.darkWood, 1.7, 1.25, 0.7, false);
    const awning = addBox(
      stall,
      3.9,
      0.12,
      2.1,
      i % 2 === 0 ? materials.bannerCrimson : materials.bannerBlue,
      0,
      2.7,
      0,
      false,
    );
    awning.rotation.x = 0.2;
    root.add(stall);
    colliders.push({ x: sx, z: sz, radius: 1.9 });
  }

  // Kandang Kuda Kerajaan (36, 34) + 3D Horses in Paddock
  createMedievalHouse(40, 34, 12, 4.2, 8, -Math.PI * 0.75, 'village', 1);
  {
    const horsePositions: Array<[number, number, number]> = [
      [31, 32, -1.1],
      [33, 37, -2.1],
    ];
    const horseMat = new THREE.MeshStandardMaterial({ color: 0x5c3a22, roughness: 0.78 });
    const maneMat = new THREE.MeshStandardMaterial({ color: 0x221710, roughness: 0.9 });
    for (const [hx, hz, rot] of horsePositions) {
      const horse = new THREE.Group();
      horse.position.set(hx, 0, hz);
      horse.rotation.y = rot;
      addBox(horse, 0.72, 0.8, 1.85, horseMat, 0, 1.25, 0, false);
      addBox(horse, 0.42, 0.75, 0.48, horseMat, 0, 1.78, 0.88, false);
      addBox(horse, 0.36, 0.38, 0.68, horseMat, 0, 2.02, 1.18, false);
      addBox(horse, 0.14, 0.7, 0.2, maneMat, 0, 1.85, 0.65, false);
      for (const lx of [-0.24, 0.24]) {
        for (const lz of [-0.7, 0.7]) {
          addBox(horse, 0.16, 0.95, 0.16, horseMat, lx, 0.48, lz, false);
        }
      }
      root.add(horse);
    }
  }

  // Decorative Outer-Ring City Residences (fills the city richly!)
  const cityHouses: Array<[number, number, number, number, number, number]> = [
    [54, -42, 10, 4.8, 9, -2.2],
    [-54, -44, 11, 5.0, 9, 2.1],
    [58, 12, 10, 4.6, 10, -1.6],
    [-58, -2, 10, 5.0, 9, 1.5],
    [-54, 42, 11, 4.8, 9, 0.7],
    [52, 54, 10, 4.6, 9, -0.8],
    [-26, 56, 10, 4.6, 9, 0.1],
    [26, -54, 10, 5.2, 9, -3.0],
  ];
  for (const [hx, hz, w, h, d, ry] of cityHouses) {
    createMedievalHouse(hx, hz, w, h, d, ry, 'city', Math.abs(hx) > 55 ? 2 : 1);
  }

  // Medieval Street Lanterns in Pusat Kota
  const lanternCoords: Array<[number, number]> = [
    [13, 13],
    [-13, 13],
    [13, -13],
    [-13, -13],
    [11, 46],
    [-11, 46],
    [11, -30],
    [-11, -30],
    [48, 10],
    [-48, 10],
  ];
  lanternCoords.forEach(([lx, lz], idx) => {
    const post = new THREE.Group();
    post.position.set(lx, 0, lz);
    addBox(post, 0.22, 4.2, 0.22, materials.forgedSteel, 0, 2.1, 0, false);
    addBox(post, 0.8, 0.14, 0.14, materials.forgedSteel, 0.35, 4.1, 0, false);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xffd78a,
      emissive: 0xffa638,
      emissiveIntensity: 0.4,
      roughness: 0.25,
    });
    lanternBulbs.push(bulbMat);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.36), bulbMat);
    bulb.position.set(0.66, 3.85, 0);
    post.add(bulb);

    // Keep dynamic PointLights budget-friendly (4 on high/med, 0 extra on mobile)
    if (quality !== 'mobile' && idx < 4) {
      const pt = new THREE.PointLight(0xffaa44, 0.2, 22, 1.7);
      pt.position.set(0.66, 3.7, 0);
      post.add(pt);
      lanternLights.push(pt);
    }
    root.add(post);
  });

  // =========================================================================
  // 2. PINGGIRAN KOTA (95m – 185m): Windmills, River Bridge, Cottages, Wheat
  // =========================================================================

  // Wooden Bridge across southern outskirts river at (0, 148)
  {
    const bridge = new THREE.Group();
    bridge.position.set(0, -0.15, 148);
    addBox(bridge, 10.2, 0.55, 22, materials.darkWood, 0, 0.35, 0, castShadows);
    // Bridge railings & posts
    for (const bx of [-4.8, 4.8]) {
      addBox(bridge, 0.28, 1.25, 22, materials.darkWood, bx, 1.1, 0, false);
      for (let bz = -10; bz <= 10; bz += 5) {
        addBox(bridge, 0.45, 2.6, 0.45, materials.castleStone, bx, 0.8, bz, false);
      }
    }
    root.add(bridge);
  }

  // Two Rotating Windmills in the Outskirts
  const windmillCoords: Array<[number, number, number]> = [
    [-46, 128, 0.4],
    [54, 122, -0.5],
  ];
  for (const [wx, wz, rot] of windmillCoords) {
    const wy = getTerrainHeight(wx, wz);
    const mill = new THREE.Group();
    mill.position.set(wx, wy, wz);
    mill.rotation.y = rot;

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 4.5, 13, 10),
      materials.plasterTimber,
    );
    body.position.y = 6.5;
    body.castShadow = castShadows;
    body.receiveShadow = true;
    mill.add(body);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(3.8, 3.6, 10), materials.thatchRoof);
    cap.position.y = 14.8;
    mill.add(cap);

    const hub = new THREE.Group();
    hub.position.set(0, 11.4, 3.5);
    for (let b = 0; b < 4; b++) {
      const arm = new THREE.Group();
      arm.rotation.z = (b * Math.PI) / 2;
      addBox(arm, 0.26, 7.6, 0.18, materials.darkWood, 0, 3.8, 0, false);
      addBox(arm, 1.45, 6.0, 0.08, materials.wheat, 0.72, 4.2, 0.06, false);
      hub.add(arm);
    }
    mill.add(hub);
    windmillBlades.push(hub);

    root.add(mill);
    colliders.push({ x: wx, z: wz, radius: 4.8 });
  }

  // Outskirts Cottages & Traveler Campfires
  const outskirtHouses: Array<[number, number, number]> = [
    [22, 126, -1.2],
    [-26, 134, 1.1],
    [122, 22, -2.5],
    [-124, -22, 0.8],
    [24, -126, -0.4],
  ];
  for (const [hx, hz, ry] of outskirtHouses) {
    createMedievalHouse(hx, hz, 8.5, 4.0, 7.5, ry, 'village', 1);
  }
  createCampfire('camp_outskirts_south', 'Api Unggun Pinggiran Selatan', 14, 166, false);

  // =========================================================================
  // 3. EMPAT DESA SEKITAR (185m – 310m) & WAYSHRINES
  // =========================================================================
  for (const lm of LANDMARKS) {
    if (lm.wayshrine) {
      createWayshrine(lm.id, lm.name, lm.x, lm.z);
    }
  }

  // Helper to populate each of the 4 villages distinctively
  const buildVillageCluster = (
    cx: number,
    cz: number,
    style: 'village' | 'stone',
    campfireId: string,
    campfireLabel: string,
    addAnvil = false,
  ) => {
    const offsets: Array<[number, number, number]> = [
      [-18, -14, 0.6],
      [18, -14, -0.6],
      [-20, 14, 2.3],
      [20, 14, -2.3],
      [0, -24, 0],
    ];
    for (const [ox, oz, ry] of offsets) {
      createMedievalHouse(cx + ox, cz + oz, 8.2, 3.9, 7.4, ry, style, 1);
    }
    createCampfire(campfireId, campfireLabel, cx + 8, cz + 8, false);
    if (addAnvil) {
      const ay = getTerrainHeight(cx - 10, cz + 6);
      const ag = new THREE.Group();
      ag.position.set(cx - 10, ay, cz + 6);
      addBox(ag, 0.7, 0.6, 0.5, materials.darkWood, 0, 0.3, 0, false);
      addBox(ag, 1.1, 0.38, 0.52, materials.forgedSteel, 0, 0.78, 0, false);
      root.add(ag);
      anvils.push({ id: `anvil_${campfireId}`, x: cx - 10, y: ay, z: cz + 6 });
    }
  };

  buildVillageCluster(0, 242, 'village', 'camp_lembah', 'Api Unggun Desa Lembah Hijau');
  buildVillageCluster(245, 0, 'village', 'camp_rimba', 'Api Unggun Desa Rimba Kabut');
  buildVillageCluster(-245, 0, 'stone', 'camp_bukit', 'Api Unggun Desa Bukit Besi', true);
  buildVillageCluster(0, -242, 'stone', 'camp_utara', 'Api Unggun Desa Pos Utara');

  // =========================================================================
  // 4. RIMBA DALAM & TANAH KELAM: Ruins, Obelisks, Bandit Camps & Boss Arenas
  // =========================================================================

  // Boss Arenas & Blighted Obelisks
  const bossArenas: Array<[number, number, number]> = [
    [472, 28, 22], // Fenrir Rimba (East)
    [-475, -24, 24], // Golem Obsidian (West)
    [0, -512, 28], // Malakor Citadel (North)
  ];
  for (const [bx, bz, radius] of bossArenas) {
    const by = getTerrainHeight(bx, bz);
    const pillars = 10;
    for (let i = 0; i < pillars; i++) {
      const a = (i / pillars) * Math.PI * 2;
      const px = bx + Math.cos(a) * radius;
      const pz = bz + Math.sin(a) * radius;
      const py = getTerrainHeight(px, pz);
      const h = 7 + (i % 3) * 3.5;
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, h, 2.4),
        materials.blightedStone,
      );
      pillar.position.set(px, py + h / 2, pz);
      pillar.castShadow = castShadows;
      root.add(pillar);
      colliders.push({ x: px, z: pz, radius: 1.6 });

      if (i % 2 === 0) {
        const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), materials.glowFire);
        orb.position.set(px, py + h + 1.1, pz);
        root.add(orb);
        rotatingCrystals.push(orb);
      }
    }
    // Central Ritual Floor Ring
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.72, radius * 0.78, 0.35, 16),
      materials.blightedStone,
    );
    disc.position.set(bx, by + 0.1, bz);
    disc.receiveShadow = true;
    root.add(disc);
  }

  // Bandit Camps in Deep Wilds (with tents & chests)
  const banditCamps: Array<[number, number]> = [
    [220, 260],
    [-250, 250],
    [280, -240],
    [-270, -260],
  ];
  for (const [cx, cz] of banditCamps) {
    for (let t = 0; t < 3; t++) {
      const a = (t / 3) * Math.PI * 2;
      const tx = cx + Math.cos(a) * 10;
      const tz = cz + Math.sin(a) * 10;
      const ty = getTerrainHeight(tx, tz);
      const tent = new THREE.Mesh(new THREE.ConeGeometry(3.2, 3.6, 4), materials.bannerCrimson);
      tent.position.set(tx, ty + 1.8, tz);
      tent.rotation.y = a;
      root.add(tent);
      colliders.push({ x: tx, z: tz, radius: 2.5 });
    }
    createCampfire(`camp_bandit_${cx}`, 'Api Unggun Kamp Bandit', cx, cz, false);
  }

  // =========================================================================
  // 5. TREASURE CHESTS ACROSS ALL ZONES
  // =========================================================================
  createChest('chest_outskirts_1', 'Peti Bekal Pengembara', 76, 134, 'common', 65, [
    { itemId: 'wheat_bread', quantity: 2 },
    { itemId: 'iron_ore', quantity: 3 },
  ]);
  createChest('chest_outskirts_2', 'Peti Penjaga Sungai', -82, 138, 'common', 75, [
    { itemId: 'hp_potion_small', quantity: 2 },
    { itemId: 'leather_hood', quantity: 1 },
  ]);
  createChest('chest_village_south', 'Peti Lembah Tersembunyi', 62, 268, 'rare', 135, [
    { itemId: 'steel_ingot', quantity: 2 },
    { itemId: 'hunter_stew', quantity: 2 },
  ]);
  createChest('chest_village_east', 'Peti Pemburu Rimba', 284, -46, 'rare', 155, [
    { itemId: 'rune_frost', quantity: 1 },
    { itemId: 'stamina_tonic', quantity: 2 },
  ]);
  createChest('chest_village_west', 'Peti Tambang Bukit Besi', -288, 44, 'rare', 170, [
    { itemId: 'mithril_ore', quantity: 3 },
    { itemId: 'protection_stone', quantity: 1 },
  ]);
  createChest('chest_bandit_1', 'Peti Rampasan Bandit Timur', 222, 265, 'epic', 260, [
    { itemId: 'knight_steel_sword', quantity: 1 },
    { itemId: 'protection_stone', quantity: 2 },
  ]);
  createChest('chest_bandit_2', 'Peti Rampasan Bandit Barat', -252, 255, 'epic', 280, [
    { itemId: 'steel_aegis', quantity: 1 },
    { itemId: 'steel_ingot', quantity: 4 },
  ]);
  createChest('chest_deep_north', 'Peti Ksatria Terlupakan', 284, -236, 'epic', 340, [
    { itemId: 'rune_lightning', quantity: 1 },
    { itemId: 'hp_potion_large', quantity: 3 },
  ]);
  createChest('chest_blight_east', 'Peti Pusaka Fenrir', 462, 42, 'legendary', 450, [
    { itemId: 'aether_crystal', quantity: 3 },
    { itemId: 'knight_plate', quantity: 1 },
  ]);
  createChest('chest_blight_north', 'Peti Relik Malakor', 18, -504, 'legendary', 700, [
    { itemId: 'aether_striders', quantity: 1 },
    { itemId: 'aether_crystal', quantity: 4 },
    { itemId: 'royal_feast', quantity: 2 },
  ]);

  // =========================================================================
  // 6. INTERACTIVE GATHERABLE RESOURCE NODES (Ore, Trees, Herbs, Mushrooms)
  // =========================================================================
  const rng = seededRng(20261228);

  const isClearForPlacement = (x: number, z: number, minDist = 6.5): boolean => {
    const r = Math.hypot(x, z);
    if (r < 98 || r > WORLD_RADIUS - 20) return false;
    if (getRoadFactor(x, z) > 0.12) return false;
    if (getRiverDepth(x, z) > 0.25) return false;
    for (const lm of LANDMARKS) {
      if (Math.hypot(x - lm.x, z - lm.z) < 34) return false;
    }
    for (const c of colliders) {
      if (Math.hypot(x - c.x, z - c.z) < c.radius + minDist) return false;
    }
    return true;
  };

  const spawnResourceNode = (
    idx: number,
    kind: 'iron' | 'mithril' | 'aether' | 'herb' | 'mana_flower' | 'mushroom' | 'wood',
    x: number,
    z: number,
  ) => {
    const y = getTerrainHeight(x, z);
    const group = new THREE.Group();
    group.position.set(x, y, z);

    let name = '';
    let actionLabel = 'Kumpulkan';
    let itemId = '';
    let yieldMin = 1;
    let yieldMax = 2;

    if (kind === 'iron' || kind === 'mithril' || kind === 'aether') {
      actionLabel = 'Tambang';
      name =
        kind === 'iron'
          ? 'Urat Bijih Besi'
          : kind === 'mithril'
            ? 'Urat Bijih Mithril'
            : 'Klaster Kristal Aether';
      itemId =
        kind === 'iron' ? 'iron_ore' : kind === 'mithril' ? 'mithril_ore' : 'aether_crystal';
      yieldMin = 1;
      yieldMax = kind === 'iron' ? 3 : 2;

      const baseRock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.05, 0),
        kind === 'aether' ? materials.blightedStone : materials.rock,
      );
      baseRock.position.y = 0.62;
      baseRock.scale.set(1.2, 0.85, 1.0);
      group.add(baseRock);

      const veinMat =
        kind === 'iron'
          ? new THREE.MeshStandardMaterial({ color: 0x9c6d4a, metalness: 0.65, roughness: 0.4 })
          : kind === 'mithril'
            ? new THREE.MeshStandardMaterial({
                color: 0x9ecaff,
                emissive: 0x2c6bb5,
                emissiveIntensity: 0.45,
                metalness: 0.78,
                roughness: 0.25,
              })
            : materials.glowAether;

      for (let k = 0; k < 4; k++) {
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), veinMat);
        shard.position.set(
          Math.cos(k * 1.6) * 0.55,
          0.75 + (k % 2) * 0.35,
          Math.sin(k * 1.6) * 0.55,
        );
        group.add(shard);
      }
    } else if (kind === 'wood') {
      actionLabel = 'Tebang';
      name = 'Tumpukan Kayu Ek';
      itemId = 'oak_wood';
      yieldMin = 2;
      yieldMax = 3;
      for (let k = 0; k < 3; k++) {
        const log = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.28, 2.2, 7),
          materials.bark,
        );
        log.rotation.z = Math.PI / 2;
        log.position.set(0, 0.26 + (k === 2 ? 0.38 : 0), k === 2 ? 0 : (k - 0.5) * 0.52);
        group.add(log);
      }
    } else {
      actionLabel = 'Petik';
      name =
        kind === 'herb'
          ? 'Semak Herbal Merah'
          : kind === 'mana_flower'
            ? 'Bunga Embun Aether'
            : 'Jamur Hutan Wangi';
      itemId =
        kind === 'herb'
          ? 'healing_herb'
          : kind === 'mana_flower'
            ? 'mana_flower'
            : 'forest_mushroom';
      yieldMin = 1;
      yieldMax = 3;

      const petalMat = new THREE.MeshStandardMaterial({
        color: kind === 'herb' ? 0xc7423a : kind === 'mana_flower' ? 0x4ca6f0 : 0xc4a276,
        emissive: kind === 'mana_flower' ? 0x2a69b0 : 0x000000,
        emissiveIntensity: kind === 'mana_flower' ? 0.55 : 0,
        roughness: 0.7,
      });
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), materials.oakFoliage);
      bush.position.y = 0.35;
      if (kind !== 'mushroom') group.add(bush);

      for (let k = 0; k < 4; k++) {
        const cap = new THREE.Mesh(
          kind === 'mushroom'
            ? new THREE.ConeGeometry(0.24, 0.25, 7)
            : new THREE.SphereGeometry(0.16, 6, 6),
          petalMat,
        );
        cap.position.set(Math.cos(k * 1.55) * 0.38, 0.52, Math.sin(k * 1.55) * 0.38);
        group.add(cap);
      }
    }

    root.add(group);
    resources.push({
      id: `res_${kind}_${idx}`,
      name,
      actionLabel,
      itemId,
      yieldMin,
      yieldMax,
      x,
      y,
      z,
      mesh: group,
      respawnTimer: 0,
      available: true,
    });
  };

  // Curated resource distribution by biome ring
  const resourcePlan: Array<{
    kind: 'iron' | 'mithril' | 'aether' | 'herb' | 'mana_flower' | 'mushroom' | 'wood';
    count: number;
    minR: number;
    maxR: number;
    angleBias?: [number, number];
  }> = [
    { kind: 'herb', count: 9, minR: 110, maxR: 280 },
    { kind: 'wood', count: 8, minR: 112, maxR: 290 },
    { kind: 'mana_flower', count: 7, minR: 135, maxR: 320 },
    { kind: 'mushroom', count: 7, minR: 175, maxR: 370 },
    { kind: 'iron', count: 11, minR: 120, maxR: 310 },
    { kind: 'mithril', count: 8, minR: 300, maxR: 455 },
    { kind: 'aether', count: 8, minR: 425, maxR: 545 },
  ];

  let resIdx = 0;
  for (const plan of resourcePlan) {
    let placed = 0;
    let tries = 0;
    while (placed < plan.count && tries < 220) {
      tries += 1;
      const angle = rng() * Math.PI * 2;
      const dist = plan.minR + rng() * (plan.maxR - plan.minR);
      const rx = Math.cos(angle) * dist;
      const rz = Math.sin(angle) * dist;
      if (isClearForPlacement(rx, rz, 4.5)) {
        spawnResourceNode(resIdx++, plan.kind, rx, rz);
        placed += 1;
      }
    }
  }

  // =========================================================================
  // 7. INSTANCED FORESTS, BOULDERS & WHEAT FIELDS (60 FPS EVEN ON MOBILE)
  // =========================================================================
  const treeScale = quality === 'mobile' ? 0.55 : quality === 'medium' ? 0.78 : 1.0;
  const pineCount = Math.round(310 * treeScale);
  const oakCount = Math.round(150 * treeScale);
  const deadCount = Math.round(90 * treeScale);
  const rockCount = Math.round(155 * treeScale);
  const wheatCount = Math.round(180 * treeScale);

  const dummy = new THREE.Object3D();

  // Pine Trees (Trunk + 2 Foliage Cones instanced)
  const pineTrunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.32, 0.52, 5.2, 6),
    materials.bark,
    pineCount,
  );
  const pineLow = new THREE.InstancedMesh(
    new THREE.ConeGeometry(2.7, 6.2, 7),
    materials.pineFoliage,
    pineCount,
  );
  const pineHigh = new THREE.InstancedMesh(
    new THREE.ConeGeometry(1.9, 5.0, 7),
    materials.pineFoliage,
    pineCount,
  );
  pineTrunks.castShadow = castShadows;
  pineLow.castShadow = castShadows;
  pineLow.receiveShadow = true;

  let pIdx = 0;
  for (let tries = 0; tries < pineCount * 6 && pIdx < pineCount; tries++) {
    const a = rng() * Math.PI * 2;
    const d = 175 + rng() * 275;
    const tx = Math.cos(a) * d;
    const tz = Math.sin(a) * d;
    if (!isClearForPlacement(tx, tz, 4.2)) continue;
    const ty = getTerrainHeight(tx, tz);
    const s = 0.8 + rng() * 0.72;
    dummy.position.set(tx, ty + 2.5 * s, tz);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    pineTrunks.setMatrixAt(pIdx, dummy.matrix);

    dummy.position.set(tx, ty + 6.4 * s, tz);
    dummy.updateMatrix();
    pineLow.setMatrixAt(pIdx, dummy.matrix);

    dummy.position.set(tx, ty + 9.8 * s, tz);
    dummy.updateMatrix();
    pineHigh.setMatrixAt(pIdx, dummy.matrix);

    if (pIdx % 2 === 0) colliders.push({ x: tx, z: tz, radius: 0.9 * s });
    pIdx += 1;
  }
  pineTrunks.count = pIdx;
  pineLow.count = pIdx;
  pineHigh.count = pIdx;
  root.add(pineTrunks, pineLow, pineHigh);

  // Oak Trees (Outskirts & Villages)
  const oakTrunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.36, 0.56, 4.2, 6),
    materials.bark,
    oakCount,
  );
  const oakCrowns = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(3.0, 1),
    materials.oakFoliage,
    oakCount,
  );
  oakCrowns.castShadow = castShadows;
  oakCrowns.receiveShadow = true;

  let oIdx = 0;
  for (let tries = 0; tries < oakCount * 6 && oIdx < oakCount; tries++) {
    const a = rng() * Math.PI * 2;
    const d = 104 + rng() * 205;
    const tx = Math.cos(a) * d;
    const tz = Math.sin(a) * d;
    if (!isClearForPlacement(tx, tz, 4.6)) continue;
    const ty = getTerrainHeight(tx, tz);
    const s = 0.75 + rng() * 0.65;
    dummy.position.set(tx, ty + 2.0 * s, tz);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    oakTrunks.setMatrixAt(oIdx, dummy.matrix);

    dummy.position.set(tx, ty + 5.3 * s, tz);
    dummy.scale.set(s * 1.15, s * 0.92, s * 1.1);
    dummy.updateMatrix();
    oakCrowns.setMatrixAt(oIdx, dummy.matrix);

    if (oIdx % 2 === 0) colliders.push({ x: tx, z: tz, radius: 0.95 * s });
    oIdx += 1;
  }
  oakTrunks.count = oIdx;
  oakCrowns.count = oIdx;
  root.add(oakTrunks, oakCrowns);

  // Twisted Dead Trees in Blighted Lands (r > 430m)
  const deadTrees = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.18, 0.58, 7.5, 5),
    materials.deadWood,
    deadCount,
  );
  let dIdx = 0;
  for (let tries = 0; tries < deadCount * 6 && dIdx < deadCount; tries++) {
    const a = rng() * Math.PI * 2;
    const d = 435 + rng() * 130;
    const tx = Math.cos(a) * d;
    const tz = Math.sin(a) * d;
    if (!isClearForPlacement(tx, tz, 4.5)) continue;
    const ty = getTerrainHeight(tx, tz);
    const s = 0.8 + rng() * 0.85;
    dummy.position.set(tx, ty + 3.4 * s, tz);
    dummy.rotation.set((rng() - 0.5) * 0.35, rng() * Math.PI * 2, (rng() - 0.5) * 0.35);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    deadTrees.setMatrixAt(dIdx, dummy.matrix);
    dIdx += 1;
  }
  deadTrees.count = dIdx;
  root.add(deadTrees);

  // Natural Granite & Obsidian Boulders
  const boulders = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1.8, 0),
    materials.rock,
    rockCount,
  );
  boulders.receiveShadow = true;
  let bIdx = 0;
  for (let tries = 0; tries < rockCount * 5 && bIdx < rockCount; tries++) {
    const a = rng() * Math.PI * 2;
    const d = 115 + rng() * 445;
    const rx = Math.cos(a) * d;
    const rz = Math.sin(a) * d;
    if (!isClearForPlacement(rx, rz, 4.0)) continue;
    const ry = getTerrainHeight(rx, rz);
    const s = 0.6 + rng() * 1.9;
    dummy.position.set(rx, ry + 0.55 * s, rz);
    dummy.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    dummy.scale.set(s * 1.2, s * 0.72, s);
    dummy.updateMatrix();
    boulders.setMatrixAt(bIdx, dummy.matrix);
    if (s > 1.35) colliders.push({ x: rx, z: rz, radius: s * 1.3 });
    bIdx += 1;
  }
  boulders.count = bIdx;
  root.add(boulders);

  // Golden Wheat Patches in Outskirts & South Village
  const wheatMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.6, 1.05, 1.6),
    materials.wheat,
    wheatCount,
  );
  let wIdx = 0;
  const fieldCenters: Array<[number, number]> = [
    [-36, 118],
    [42, 114],
    [-36, 232],
    [38, 248],
  ];
  for (const [fx, fz] of fieldCenters) {
    for (let k = 0; k < Math.floor(wheatCount / fieldCenters.length) && wIdx < wheatCount; k++) {
      const wx = fx + (rng() - 0.5) * 26;
      const wz = fz + (rng() - 0.5) * 22;
      if (getRoadFactor(wx, wz) > 0.1 || getRiverDepth(wx, wz) > 0.1) continue;
      const wy = getTerrainHeight(wx, wz);
      dummy.position.set(wx, wy + 0.5, wz);
      dummy.rotation.set(0, rng() * Math.PI, 0);
      dummy.scale.set(0.8 + rng() * 0.6, 0.8 + rng() * 0.45, 0.8 + rng() * 0.6);
      dummy.updateMatrix();
      wheatMesh.setMatrixAt(wIdx, dummy.matrix);
      wIdx += 1;
    }
  }
  wheatMesh.count = wIdx;
  root.add(wheatMesh);

  // Animation callback
  const updateAnimations = (dt: number, elapsed: number, isNight: boolean) => {
    // Rotate windmill sails smoothly
    for (const hub of windmillBlades) {
      hub.rotation.z -= dt * 0.55;
    }

    // Float & spin Aether crystals
    for (let i = 0; i < rotatingCrystals.length; i++) {
      const c = rotatingCrystals[i];
      c.rotation.y += dt * 1.1;
      c.position.y += Math.sin(elapsed * 2.2 + i) * dt * 0.18;
    }

    // Flicker campfire flames & lights
    for (let i = 0; i < campfires.length; i++) {
      const cf = campfires[i];
      const flicker = 0.88 + Math.sin(elapsed * 14 + i * 2.1) * 0.14;
      cf.flameMesh.scale.set(flicker, 0.85 + Math.cos(elapsed * 11 + i) * 0.22, flicker);
      if (cf.light) cf.light.intensity = 1.9 + flicker * 0.9;
    }

    // Animate water scroll
    if (materials.water.map) {
      materials.water.map.offset.x = (elapsed * 0.04) % 1;
      materials.water.map.offset.y = (elapsed * 0.025) % 1;
    }

    // Smoothly turn on warm golden city lanterns & windows at night
    const targetWindowGlow = isNight ? 1.55 : 0.25;
    materials.glowWindow.emissiveIntensity = THREE.MathUtils.lerp(
      materials.glowWindow.emissiveIntensity,
      targetWindowGlow,
      dt * 2,
    );

    const targetLanternEmissive = isNight ? 2.4 : 0.25;
    for (const mat of lanternBulbs) {
      mat.emissiveIntensity = THREE.MathUtils.lerp(
        mat.emissiveIntensity,
        targetLanternEmissive,
        dt * 2.5,
      );
    }
    const targetLightIntensity = isNight ? 2.8 : 0.0;
    for (const pt of lanternLights) {
      pt.intensity = THREE.MathUtils.lerp(pt.intensity, targetLightIntensity, dt * 2.5);
    }

    // Respawn depleted resource nodes over time
    for (const res of resources) {
      if (!res.available) {
        res.respawnTimer -= dt;
        if (res.respawnTimer <= 0) {
          res.available = true;
          res.mesh.visible = true;
        }
      }
    }
  };

  return {
    root,
    colliders,
    chests,
    resources,
    campfires,
    wayshrines,
    anvils,
    updateAnimations,
  };
}
