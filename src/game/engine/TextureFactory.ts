import * as THREE from 'three';

export interface MaterialLibrary {
  castleStone: THREE.MeshStandardMaterial;
  cobblestone: THREE.MeshStandardMaterial;
  plasterTimber: THREE.MeshStandardMaterial;
  darkWood: THREE.MeshStandardMaterial;
  slateRoof: THREE.MeshStandardMaterial;
  thatchRoof: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  pineFoliage: THREE.MeshStandardMaterial;
  oakFoliage: THREE.MeshStandardMaterial;
  deadWood: THREE.MeshStandardMaterial;
  rock: THREE.MeshStandardMaterial;
  blightedStone: THREE.MeshStandardMaterial;
  forgedSteel: THREE.MeshStandardMaterial;
  agedGold: THREE.MeshStandardMaterial;
  bannerCrimson: THREE.MeshStandardMaterial;
  bannerBlue: THREE.MeshStandardMaterial;
  terrainSurface: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  glowAether: THREE.MeshStandardMaterial;
  glowFire: THREE.MeshStandardMaterial;
  glowWindow: THREE.MeshStandardMaterial;
  wheat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function hash2d(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function createCanvasTexturePair(
  size: number,
  repeatX: number,
  repeatY: number,
  drawFn: (
    ctx: CanvasRenderingContext2D,
    bumpCtx: CanvasRenderingContext2D,
    s: number,
  ) => void,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bumpCtx = bumpCanvas.getContext('2d')!;

  drawFn(ctx, bumpCtx, size);

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repeatX, repeatY);

  return { map, bumpMap };
}

function addNoiseGrain(
  ctx: CanvasRenderingContext2D,
  bumpCtx: CanvasRenderingContext2D,
  s: number,
  alpha: number,
  seed: number,
): void {
  const step = Math.max(2, Math.floor(s / 96));
  for (let y = 0; y < s; y += step) {
    for (let x = 0; x < s; x += step) {
      const v = hash2d(x, y, seed);
      const shade = Math.floor(v * 255);
      ctx.fillStyle = `rgba(${shade},${shade},${shade},${alpha})`;
      ctx.fillRect(x, y, step, step);
      bumpCtx.fillStyle = `rgba(${shade},${shade},${shade},${Math.min(0.45, alpha * 2.2)})`;
      bumpCtx.fillRect(x, y, step, step);
    }
  }
}

export function createMaterialLibrary(resolution = 256): MaterialLibrary {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const track = <T extends THREE.Material>(mat: T): T => {
    materials.push(mat);
    return mat;
  };
  const trackPair = (p: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture }) => {
    textures.push(p.map, p.bumpMap);
    return p;
  };

  // 1. Weathered Ashlar Castle Stone
  const stoneTex = trackPair(
    createCanvasTexturePair(resolution, 3, 2, (ctx, bCtx, s) => {
      ctx.fillStyle = '#4c4943';
      ctx.fillRect(0, 0, s, s);
      bCtx.fillStyle = '#202020';
      bCtx.fillRect(0, 0, s, s);

      const rows = 8;
      const cols = 4;
      const rowH = s / rows;
      const colW = s / cols;

      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * (colW * 0.5);
        for (let c = -1; c <= cols; c++) {
          const x = c * colW + offset;
          const y = r * rowH;
          const n = hash2d(c + 10, r + 5, 11);
          const base = 112 + Math.floor(n * 34);
          const warm = Math.floor(hash2d(c, r, 3) * 14);
          ctx.fillStyle = `rgb(${base + warm}, ${base + Math.floor(warm * 0.7)}, ${base - 4})`;
          ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);

          const bVal = 165 + Math.floor(n * 65);
          bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
          bCtx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
        }
      }
      addNoiseGrain(ctx, bCtx, s, 0.12, 17);
    }),
  );

  // 2. Medieval Cobblestone Plaza
  const cobbleTex = trackPair(
    createCanvasTexturePair(resolution, 18, 18, (ctx, bCtx, s) => {
      ctx.fillStyle = '#38342e';
      ctx.fillRect(0, 0, s, s);
      bCtx.fillStyle = '#181818';
      bCtx.fillRect(0, 0, s, s);

      const rows = 10;
      const cols = 8;
      const rh = s / rows;
      const cw = s / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw * 0.45);
        for (let c = -1; c <= cols; c++) {
          const n = hash2d(c + 3, r + 7, 29);
          const l = 96 + Math.floor(n * 42);
          ctx.fillStyle = `rgb(${l + 8}, ${l + 4}, ${l - 3})`;
          ctx.beginPath();
          ctx.roundRect(c * cw + off + 2, r * rh + 2, cw - 4, rh - 4, 4);
          ctx.fill();

          const bv = 175 + Math.floor(n * 65);
          bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
          bCtx.beginPath();
          bCtx.roundRect(c * cw + off + 2, r * rh + 2, cw - 4, rh - 4, 4);
          bCtx.fill();
        }
      }
      addNoiseGrain(ctx, bCtx, s, 0.09, 31);
    }),
  );

  // 3. Half-Timbered Medieval Plaster Walls
  const plasterTex = trackPair(
    createCanvasTexturePair(resolution, 2, 1, (ctx, bCtx, s) => {
      ctx.fillStyle = '#cfc3ad';
      ctx.fillRect(0, 0, s, s);
      bCtx.fillStyle = '#b4b4b4';
      bCtx.fillRect(0, 0, s, s);
      addNoiseGrain(ctx, bCtx, s, 0.11, 41);

      // Dark Oak Timber Framing
      const beam = Math.max(8, Math.floor(s * 0.075));
      ctx.fillStyle = '#402f21';
      bCtx.fillStyle = '#f0f0f0';

      const drawBeam = (x: number, y: number, w: number, h: number) => {
        ctx.fillRect(x, y, w, h);
        bCtx.fillRect(x, y, w, h);
      };
      drawBeam(0, 0, s, beam);
      drawBeam(0, s - beam, s, beam);
      drawBeam(0, s * 0.5 - beam * 0.5, s, beam);
      drawBeam(0, 0, beam, s);
      drawBeam(s - beam, 0, beam, s);
      drawBeam(s * 0.5 - beam * 0.5, 0, beam, s);

      // Diagonal timber braces
      ctx.strokeStyle = '#3c2c1f';
      ctx.lineWidth = beam * 0.72;
      bCtx.strokeStyle = '#e8e8e8';
      bCtx.lineWidth = beam * 0.72;
      ctx.beginPath();
      ctx.moveTo(beam, s * 0.5);
      ctx.lineTo(s * 0.5, beam);
      ctx.moveTo(s - beam, s * 0.5);
      ctx.lineTo(s * 0.5, beam);
      ctx.stroke();
      bCtx.beginPath();
      bCtx.moveTo(beam, s * 0.5);
      bCtx.lineTo(s * 0.5, beam);
      bCtx.moveTo(s - beam, s * 0.5);
      bCtx.lineTo(s * 0.5, beam);
      bCtx.stroke();
    }),
  );

  // 4. Aged Dark Wood Planks
  const woodTex = trackPair(
    createCanvasTexturePair(resolution, 2, 2, (ctx, bCtx, s) => {
      ctx.fillStyle = '#5a412b';
      ctx.fillRect(0, 0, s, s);
      bCtx.fillStyle = '#909090';
      bCtx.fillRect(0, 0, s, s);

      const planks = 6;
      const ph = s / planks;
      for (let i = 0; i < planks; i++) {
        const n = hash2d(i, 2, 53);
        const r = 82 + Math.floor(n * 28);
        const g = 58 + Math.floor(n * 20);
        const b = 38 + Math.floor(n * 14);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(0, i * ph + 1, s, ph - 2);

        // Wood grain streaks
        for (let k = 0; k < 10; k++) {
          const gy = i * ph + 2 + hash2d(i, k, 59) * (ph - 4);
          ctx.fillStyle = 'rgba(28,18,10,0.22)';
          ctx.fillRect(0, gy, s, 1.5);
          bCtx.fillStyle = 'rgba(60,60,60,0.35)';
          bCtx.fillRect(0, gy, s, 1.5);
        }
        ctx.fillStyle = '#261a10';
        ctx.fillRect(0, i * ph, s, 2);
        bCtx.fillStyle = '#181818';
        bCtx.fillRect(0, i * ph, s, 2);
      }
    }),
  );

  // 5. Slate Roof Shingles
  const slateTex = trackPair(
    createCanvasTexturePair(resolution, 3, 3, (ctx, bCtx, s) => {
      ctx.fillStyle = '#2c3036';
      ctx.fillRect(0, 0, s, s);
      bCtx.fillStyle = '#303030';
      bCtx.fillRect(0, 0, s, s);
      const rows = 10;
      const cols = 8;
      const rh = s / rows;
      const cw = s / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const n = hash2d(c, r, 71);
          const v = 48 + Math.floor(n * 26);
          ctx.fillStyle = `rgb(${v + 4}, ${v + 8}, ${v + 15})`;
          ctx.fillRect(c * cw + off + 1, r * rh + 1, cw - 2, rh - 2);
          const bv = 140 + Math.floor(n * 90);
          bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
          bCtx.fillRect(c * cw + off + 1, r * rh + 1, cw - 2, rh - 2);
        }
      }
    }),
  );

  // 6. Thatch Village Roof
  const thatchTex = trackPair(
    createCanvasTexturePair(resolution, 3, 2, (ctx, bCtx, s) => {
      ctx.fillStyle = '#8b7346';
      ctx.fillRect(0, 0, s, s);
      bCtx.fillStyle = '#707070';
      bCtx.fillRect(0, 0, s, s);
      for (let i = 0; i < 420; i++) {
        const x = hash2d(i, 1, 83) * s;
        const y = hash2d(i, 2, 89) * s;
        const h = 14 + hash2d(i, 3, 97) * 28;
        const tone = Math.floor(110 + hash2d(i, 4, 101) * 65);
        ctx.fillStyle = `rgb(${tone + 26}, ${tone + 6}, ${Math.floor(tone * 0.55)})`;
        ctx.fillRect(x, y, 2, h);
        bCtx.fillStyle = `rgb(${tone + 40},${tone + 40},${tone + 40})`;
        bCtx.fillRect(x, y, 2, h);
      }
    }),
  );

  // 7. Furrowed Tree Bark
  const barkTex = trackPair(
    createCanvasTexturePair(resolution, 1, 2, (ctx, bCtx, s) => {
      ctx.fillStyle = '#473628';
      ctx.fillRect(0, 0, s, s);
      bCtx.fillStyle = '#606060';
      bCtx.fillRect(0, 0, s, s);
      for (let i = 0; i < 140; i++) {
        const x = hash2d(i, 1, 113) * s;
        const w = 2 + hash2d(i, 2, 127) * 5;
        const dark = hash2d(i, 3, 131) > 0.5;
        ctx.fillStyle = dark ? 'rgba(26,18,12,0.55)' : 'rgba(104,84,64,0.35)';
        ctx.fillRect(x, 0, w, s);
        bCtx.fillStyle = dark ? '#202020' : '#d8d8d8';
        bCtx.fillRect(x, 0, w, s);
      }
    }),
  );

  // 8. Terrain Micro-Detail Bump & Albedo Texture
  const terrainTex = trackPair(
    createCanvasTexturePair(resolution, 95, 95, (ctx, bCtx, s) => {
      ctx.fillStyle = '#d4d4d4';
      ctx.fillRect(0, 0, s, s);
      bCtx.fillStyle = '#808080';
      bCtx.fillRect(0, 0, s, s);
      addNoiseGrain(ctx, bCtx, s, 0.16, 151);
      for (let i = 0; i < 160; i++) {
        const x = hash2d(i, 1, 157) * s;
        const y = hash2d(i, 2, 163) * s;
        const r = 2 + hash2d(i, 3, 167) * 6;
        ctx.fillStyle = hash2d(i, 4, 173) > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.09)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }),
  );

  // 9. Blighted Obsidian Ruins Stone
  const blightedTex = trackPair(
    createCanvasTexturePair(resolution, 2, 2, (ctx, bCtx, s) => {
      ctx.fillStyle = '#252229';
      ctx.fillRect(0, 0, s, s);
      bCtx.fillStyle = '#404040';
      bCtx.fillRect(0, 0, s, s);
      addNoiseGrain(ctx, bCtx, s, 0.2, 191);
      ctx.strokeStyle = 'rgba(224, 118, 56, 0.42)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(hash2d(i, 1, 193) * s, hash2d(i, 2, 197) * s);
        ctx.lineTo(hash2d(i, 3, 199) * s, hash2d(i, 4, 211) * s);
        ctx.stroke();
      }
    }),
  );

  // 10. Animated Water Ripples
  const waterTex = trackPair(
    createCanvasTexturePair(resolution, 10, 4, (ctx, bCtx, s) => {
      ctx.fillStyle = '#2b6175';
      ctx.fillRect(0, 0, s, s);
      bCtx.fillStyle = '#707070';
      bCtx.fillRect(0, 0, s, s);
      for (let i = 0; i < 90; i++) {
        const x = hash2d(i, 1, 223) * s;
        const y = hash2d(i, 2, 227) * s;
        const w = 18 + hash2d(i, 3, 229) * 34;
        ctx.fillStyle = 'rgba(130, 195, 215, 0.16)';
        ctx.fillRect(x, y, w, 3);
        bCtx.fillStyle = 'rgba(220,220,220,0.45)';
        bCtx.fillRect(x, y, w, 3);
      }
    }),
  );

  const library: MaterialLibrary = {
    castleStone: track(
      new THREE.MeshStandardMaterial({
        map: stoneTex.map,
        bumpMap: stoneTex.bumpMap,
        bumpScale: 0.22,
        roughness: 0.86,
        metalness: 0.05,
      }),
    ),
    cobblestone: track(
      new THREE.MeshStandardMaterial({
        map: cobbleTex.map,
        bumpMap: cobbleTex.bumpMap,
        bumpScale: 0.16,
        roughness: 0.8,
        metalness: 0.05,
      }),
    ),
    plasterTimber: track(
      new THREE.MeshStandardMaterial({
        map: plasterTex.map,
        bumpMap: plasterTex.bumpMap,
        bumpScale: 0.18,
        roughness: 0.88,
      }),
    ),
    darkWood: track(
      new THREE.MeshStandardMaterial({
        map: woodTex.map,
        bumpMap: woodTex.bumpMap,
        bumpScale: 0.15,
        roughness: 0.84,
      }),
    ),
    slateRoof: track(
      new THREE.MeshStandardMaterial({
        map: slateTex.map,
        bumpMap: slateTex.bumpMap,
        bumpScale: 0.18,
        roughness: 0.72,
        metalness: 0.1,
      }),
    ),
    thatchRoof: track(
      new THREE.MeshStandardMaterial({
        map: thatchTex.map,
        bumpMap: thatchTex.bumpMap,
        bumpScale: 0.22,
        roughness: 0.96,
      }),
    ),
    bark: track(
      new THREE.MeshStandardMaterial({
        map: barkTex.map,
        bumpMap: barkTex.bumpMap,
        bumpScale: 0.28,
        roughness: 0.94,
      }),
    ),
    pineFoliage: track(
      new THREE.MeshStandardMaterial({
        color: 0x2e4a31,
        roughness: 0.88,
      }),
    ),
    oakFoliage: track(
      new THREE.MeshStandardMaterial({
        color: 0x486934,
        roughness: 0.85,
      }),
    ),
    deadWood: track(
      new THREE.MeshStandardMaterial({
        color: 0x352e2d,
        bumpMap: barkTex.bumpMap,
        bumpScale: 0.24,
        roughness: 0.95,
      }),
    ),
    rock: track(
      new THREE.MeshStandardMaterial({
        color: 0x6b6a66,
        bumpMap: stoneTex.bumpMap,
        bumpScale: 0.25,
        roughness: 0.9,
      }),
    ),
    blightedStone: track(
      new THREE.MeshStandardMaterial({
        map: blightedTex.map,
        bumpMap: blightedTex.bumpMap,
        bumpScale: 0.28,
        roughness: 0.82,
        metalness: 0.14,
      }),
    ),
    forgedSteel: track(
      new THREE.MeshStandardMaterial({
        color: 0xb7c0c8,
        roughness: 0.3,
        metalness: 0.85,
      }),
    ),
    agedGold: track(
      new THREE.MeshStandardMaterial({
        color: 0xd4ae62,
        roughness: 0.34,
        metalness: 0.78,
      }),
    ),
    bannerCrimson: track(
      new THREE.MeshStandardMaterial({
        color: 0x7c2325,
        roughness: 0.86,
        side: THREE.DoubleSide,
      }),
    ),
    bannerBlue: track(
      new THREE.MeshStandardMaterial({
        color: 0x23446c,
        roughness: 0.86,
        side: THREE.DoubleSide,
      }),
    ),
    terrainSurface: track(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: terrainTex.map,
        bumpMap: terrainTex.bumpMap,
        bumpScale: 0.24,
        roughness: 0.92,
        metalness: 0.02,
      }),
    ),
    water: track(
      new THREE.MeshStandardMaterial({
        map: waterTex.map,
        bumpMap: waterTex.bumpMap,
        bumpScale: 0.14,
        color: 0x3f849c,
        roughness: 0.18,
        metalness: 0.22,
        transparent: true,
        opacity: 0.86,
      }),
    ),
    glowAether: track(
      new THREE.MeshStandardMaterial({
        color: 0x76c9ff,
        emissive: 0x3b96e0,
        emissiveIntensity: 1.6,
        roughness: 0.2,
      }),
    ),
    glowFire: track(
      new THREE.MeshStandardMaterial({
        color: 0xffb357,
        emissive: 0xf06d1f,
        emissiveIntensity: 2.0,
        roughness: 0.3,
      }),
    ),
    glowWindow: track(
      new THREE.MeshStandardMaterial({
        color: 0xffe0a3,
        emissive: 0xe6a145,
        emissiveIntensity: 0.4,
        roughness: 0.35,
      }),
    ),
    wheat: track(
      new THREE.MeshStandardMaterial({
        color: 0xc29e4c,
        roughness: 0.9,
      }),
    ),
    dispose: () => {
      for (const t of textures) t.dispose();
      for (const m of materials) m.dispose();
    },
  };

  return library;
}
