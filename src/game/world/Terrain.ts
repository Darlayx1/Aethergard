import * as THREE from 'three';
import { LANDMARKS, WORLD_RADIUS, ZONES } from '../data/zones';
import type { MaterialLibrary } from '../engine/TextureFactory';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Checks proximity to the 4 cardinal stone/dirt highways connecting Pusat Kota to the 4 Villages & Outer Lands.
 */
export function getRoadFactor(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  if (dist > 495) return 0;
  const roadHalfWidth = dist < 105 ? 6.5 : 4.8;
  const minAxis = Math.min(Math.abs(x), Math.abs(z));
  if (minAxis > roadHalfWidth + 3.5) return 0;
  return 1 - smoothstep(roadHalfWidth * 0.55, roadHalfWidth + 3.2, minAxis);
}

/**
 * River running gently across the southern/eastern outskirts around radius ~148m.
 */
export function getRiverDepth(x: number, z: number): number {
  if (z < 70 || z > 205) return 0;
  const riverCenterZ = 148 + Math.sin(x * 0.022) * 14;
  const d = Math.abs(z - riverCenterZ);
  if (d > 11) return 0;
  return (1 - smoothstep(4.5, 11, d)) * 2.1;
}

/**
 * Deterministic heightfield for the entire 1200m x 1200m world of Aethergard.
 */
export function getTerrainHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  // Completely flat inside Pusat Kota Aethergard & wall approaches
  if (r < 98) return 0;

  // Base multi-octave natural hills
  const h1 = Math.sin(x * 0.015) * Math.cos(z * 0.015) * 4.5;
  const h2 = Math.sin(x * 0.038 + 1.4) * Math.sin(z * 0.031 - 0.7) * 2.0;
  const h3 = Math.cos((x + z) * 0.008) * 3.2;

  const outwardMask = smoothstep(98, 165, r);
  const wildElevation = smoothstep(285, 520, r) * 5.2;
  let height = (h1 + h2 + h3) * outwardMask + wildElevation * (0.4 + 0.6 * Math.sin(x * 0.019) * Math.cos(z * 0.017));

  // Flatten around the 4 villages & 3 Boss arenas for crisp architecture placement
  for (const lm of LANDMARKS) {
    if (lm.kind === 'village' || lm.kind === 'boss') {
      const dl = Math.hypot(x - lm.x, z - lm.z);
      if (dl < 52) {
        const flatMask = smoothstep(28, 52, dl);
        const anchorY = lm.kind === 'boss' ? 3.5 : 1.2;
        height = THREE.MathUtils.lerp(anchorY, height, flatMask);
      }
    }
  }

  // Gently level roads so walking/riding feels realistic
  const road = getRoadFactor(x, z);
  if (road > 0) {
    height = THREE.MathUtils.lerp(height, Math.max(0.2, height * 0.45), road * 0.75);
  }

  // Carve shallow river channel (except right under the southern bridge deck)
  const riverDepth = getRiverDepth(x, z);
  if (riverDepth > 0) {
    height -= riverDepth;
  }

  return height;
}

export function buildTerrainMesh(materials: MaterialLibrary): {
  terrainMesh: THREE.Mesh;
  riverMesh: THREE.Mesh;
} {
  const size = WORLD_RADIUS * 2 + 100;
  const segments = 176;
  const geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const cCobble = new THREE.Color(0x888175);
  const cRoad = new THREE.Color(0x8f7958);
  const cOutskirtGrass = new THREE.Color(0x5d7a42);
  const cVillageGrass = new THREE.Color(0x4c6b3a);
  const cDeepForest = new THREE.Color(0x354b32);
  const cRock = new THREE.Color(0x63605b);
  const cBlight = new THREE.Color(0x332d31);
  const cSand = new THREE.Color(0x8c8168);
  const temp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);

    const r = Math.hypot(x, z);
    const road = getRoadFactor(x, z);
    const riverDepth = getRiverDepth(x, z);

    if (r < ZONES.city_center.maxRadius - 3) {
      temp.copy(cCobble);
    } else if (r < ZONES.outskirts.maxRadius) {
      const t = smoothstep(ZONES.city_center.maxRadius - 4, ZONES.city_center.maxRadius + 10, r);
      temp.copy(cCobble).lerp(cOutskirtGrass, t);
    } else if (r < ZONES.villages.maxRadius) {
      const t = smoothstep(ZONES.outskirts.maxRadius, ZONES.villages.maxRadius, r);
      temp.copy(cOutskirtGrass).lerp(cVillageGrass, t);
    } else if (r < ZONES.deep_wilds.maxRadius) {
      const t = smoothstep(ZONES.villages.maxRadius, ZONES.deep_wilds.maxRadius, r);
      temp.copy(cVillageGrass).lerp(cDeepForest, t);
    } else {
      const t = smoothstep(ZONES.deep_wilds.maxRadius - 20, ZONES.deep_wilds.maxRadius + 55, r);
      temp.copy(cDeepForest).lerp(cBlight, t);
    }

    // Rocky slopes
    if (y > 4.6) {
      temp.lerp(cRock, smoothstep(4.6, 8.2, y) * 0.72);
    }

    // Riverbank pebbles & sand
    if (riverDepth > 0.2) {
      temp.lerp(cSand, Math.min(0.85, riverDepth * 0.65));
    }

    // Highway dirt/cobble blend
    if (road > 0.05 && r >= ZONES.city_center.maxRadius - 5) {
      temp.lerp(r < 140 ? cCobble : cRoad, road * 0.85);
    }

    // Subtle organic hue variation
    const n = Math.sin(x * 0.09) * Math.cos(z * 0.09) * 0.045;
    colors[i * 3] = Math.max(0, Math.min(1, temp.r + n));
    colors[i * 3 + 1] = Math.max(0, Math.min(1, temp.g + n));
    colors[i * 3 + 2] = Math.max(0, Math.min(1, temp.b + n * 0.7));
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainMesh = new THREE.Mesh(geo, materials.terrainSurface);
  terrainMesh.receiveShadow = true;

  // River Water Plane along southern outskirts
  const riverGeo = new THREE.PlaneGeometry(540, 26, 60, 4);
  riverGeo.rotateX(-Math.PI / 2);
  const rPos = riverGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const rx = rPos.getX(i);
    const rz = rPos.getZ(i);
    rPos.setZ(i, rz + 148 + Math.sin(rx * 0.022) * 14);
  }
  riverGeo.computeVertexNormals();

  const riverMesh = new THREE.Mesh(riverGeo, materials.water);
  riverMesh.position.y = -0.78;
  riverMesh.receiveShadow = true;

  return { terrainMesh, riverMesh };
}
