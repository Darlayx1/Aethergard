import * as THREE from 'three';
import type { EnemyArchetype, NpcDef } from '../types';

export interface ArticulatedEntity {
  group: THREE.Group;
  leftLeg?: THREE.Object3D;
  rightLeg?: THREE.Object3D;
  leftArm?: THREE.Object3D;
  rightArm?: THREE.Object3D;
  head?: THREE.Object3D;
  hpBarFill?: THREE.Mesh;
  hpBarGroup?: THREE.Group;
  hitFlashMats: THREE.MeshStandardMaterial[];
}

function makeMat(
  color: number,
  roughness = 0.78,
  metalness = 0.08,
  emissive = 0x000000,
  emissiveIntensity = 0,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
  });
}

export function createNpcModel(npc: NpcDef, castShadow: boolean): ArticulatedEntity {
  const group = new THREE.Group();
  const hitFlashMats: THREE.MeshStandardMaterial[] = [];

  const skinMat = makeMat(0xdcb491, 0.82);
  const coatMat = makeMat(npc.coatColor, 0.82);
  const accentMat = makeMat(npc.accentColor, 0.55, 0.28);
  const pantsMat = makeMat(0x2e2a26, 0.88);
  const hairMat = makeMat(0x2c221b, 0.9);
  hitFlashMats.push(coatMat);

  const part = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    return m;
  };

  // Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.16, 0.85, 0);
  leftLeg.add(part(new THREE.BoxGeometry(0.22, 0.85, 0.24), pantsMat, 0, -0.42, 0));
  group.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.16, 0.85, 0);
  rightLeg.add(part(new THREE.BoxGeometry(0.22, 0.85, 0.24), pantsMat, 0, -0.42, 0));
  group.add(rightLeg);

  // Torso & Belt
  group.add(part(new THREE.BoxGeometry(0.58, 0.78, 0.34), coatMat, 0, 1.24, 0));
  group.add(part(new THREE.BoxGeometry(0.61, 0.14, 0.36), accentMat, 0, 0.94, 0));
  group.add(part(new THREE.BoxGeometry(0.62, 0.18, 0.38), accentMat, 0, 1.54, 0));

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.39, 1.54, 0);
  leftArm.add(part(new THREE.BoxGeometry(0.18, 0.68, 0.2), coatMat, 0, -0.32, 0));
  leftArm.add(part(new THREE.BoxGeometry(0.15, 0.14, 0.16), skinMat, 0, -0.68, 0));
  group.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.39, 1.54, 0);
  rightArm.add(part(new THREE.BoxGeometry(0.18, 0.68, 0.2), coatMat, 0, -0.32, 0));
  rightArm.add(part(new THREE.BoxGeometry(0.15, 0.14, 0.16), skinMat, 0, -0.68, 0));
  group.add(rightArm);

  // Head + Hat/Hood style
  const head = new THREE.Group();
  head.position.set(0, 1.78, 0);
  head.add(part(new THREE.BoxGeometry(0.36, 0.38, 0.36), skinMat, 0, 0.04, 0));
  head.add(part(new THREE.BoxGeometry(0.38, 0.14, 0.38), hairMat, 0, 0.2, -0.02));

  if (npc.hatStyle === 'guard') {
    head.add(part(new THREE.CylinderGeometry(0.24, 0.26, 0.26, 8), makeMat(0x88929b, 0.32, 0.8), 0, 0.2, 0));
    head.add(part(new THREE.BoxGeometry(0.08, 0.18, 0.32), accentMat, 0, 0.36, 0));
  } else if (npc.hatStyle === 'farmer') {
    head.add(part(new THREE.CylinderGeometry(0.42, 0.44, 0.05, 10), makeMat(0xb89a5a, 0.9), 0, 0.22, 0));
    head.add(part(new THREE.CylinderGeometry(0.2, 0.24, 0.16, 10), makeMat(0xa5874a, 0.9), 0, 0.3, 0));
  } else if (npc.hatStyle === 'hood') {
    head.add(part(new THREE.ConeGeometry(0.32, 0.42, 6), coatMat, 0, 0.28, -0.04));
  } else if (npc.hatStyle === 'smith') {
    // Blacksmith carries hammer in right hand
    rightArm.add(part(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 6), makeMat(0x523926), 0, -0.7, 0.22));
    rightArm.add(part(new THREE.BoxGeometry(0.16, 0.14, 0.24), makeMat(0x4b4f54, 0.4, 0.8), 0, -0.7, 0.48));
  }
  group.add(head);

  // Floating subtle golden diamond marker above Special Service NPCs
  if (npc.service !== 'none') {
    const markerColor =
      npc.service === 'guild'
        ? 0xf2ca68
        : npc.service === 'blacksmith'
          ? 0xf08c42
          : npc.service === 'alchemy_shop'
            ? 0x62c4e6
            : 0xd9b66b;
    const diamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      makeMat(markerColor, 0.2, 0.4, markerColor, 0.9),
    );
    diamond.position.set(0, 2.58, 0);
    diamond.name = 'serviceMarker';
    group.add(diamond);
  }

  return { group, leftLeg, rightLeg, leftArm, rightArm, head, hitFlashMats };
}

export function createEnemyModel(
  arch: EnemyArchetype,
  castShadow: boolean,
): ArticulatedEntity {
  const group = new THREE.Group();
  const hitFlashMats: THREE.MeshStandardMaterial[] = [];

  const bodyMat = makeMat(arch.primaryColor, 0.78, arch.modelType.includes('knight') ? 0.65 : 0.1);
  const accentMat = makeMat(
    arch.accentColor,
    0.45,
    0.35,
    arch.isBoss || arch.modelType === 'golem' || arch.modelType === 'wraith' ? arch.accentColor : 0x000000,
    arch.isBoss ? 1.1 : arch.modelType === 'golem' || arch.modelType === 'wraith' ? 0.85 : 0,
  );
  const eyeMat = makeMat(0xff5242, 0.2, 0, 0xff4538, 1.8);
  hitFlashMats.push(bodyMat);

  const part = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    return m;
  };

  let leftLeg: THREE.Object3D | undefined;
  let rightLeg: THREE.Object3D | undefined;
  let leftArm: THREE.Object3D | undefined;
  let rightArm: THREE.Object3D | undefined;
  let head: THREE.Object3D | undefined;
  let barHeight = 2.4;

  if (arch.modelType === 'wolf' || arch.modelType === 'boar' || arch.modelType === 'boss_wolf') {
    const isBoar = arch.modelType === 'boar';
    // Quadruped body
    group.add(
      part(
        new THREE.BoxGeometry(isBoar ? 0.74 : 0.54, isBoar ? 0.66 : 0.52, isBoar ? 1.25 : 1.38),
        bodyMat,
        0,
        0.72,
        0,
      ),
    );
    // Snout & Head
    head = new THREE.Group();
    head.position.set(0, 0.86, 0.72);
    head.add(part(new THREE.BoxGeometry(0.42, 0.38, 0.46), bodyMat, 0, 0, 0.1));
    head.add(part(new THREE.BoxGeometry(0.24, 0.22, 0.34), accentMat, 0, -0.05, 0.4));
    // Glowing eyes
    head.add(part(new THREE.BoxGeometry(0.08, 0.06, 0.06), eyeMat, -0.12, 0.08, 0.34));
    head.add(part(new THREE.BoxGeometry(0.08, 0.06, 0.06), eyeMat, 0.12, 0.08, 0.34));
    if (!isBoar) {
      // Pointed ears
      head.add(part(new THREE.ConeGeometry(0.08, 0.22, 4), bodyMat, -0.14, 0.26, 0.02));
      head.add(part(new THREE.ConeGeometry(0.08, 0.22, 4), bodyMat, 0.14, 0.26, 0.02));
    } else {
      // Tusks
      head.add(part(new THREE.ConeGeometry(0.05, 0.26, 5), accentMat, -0.14, -0.06, 0.56));
      head.add(part(new THREE.ConeGeometry(0.05, 0.26, 5), accentMat, 0.14, -0.06, 0.56));
    }
    group.add(head);

    // Tail
    group.add(part(new THREE.BoxGeometry(0.14, 0.14, 0.55), bodyMat, 0, 0.78, -0.82));

    // Legs paired into front/back pivot groups for galloping animation
    leftLeg = new THREE.Group();
    leftLeg.position.set(0, 0.58, 0.45);
    leftLeg.add(part(new THREE.BoxGeometry(0.16, 0.58, 0.16), bodyMat, -0.2, -0.29, 0));
    leftLeg.add(part(new THREE.BoxGeometry(0.16, 0.58, 0.16), bodyMat, 0.2, -0.29, 0));
    group.add(leftLeg);

    rightLeg = new THREE.Group();
    rightLeg.position.set(0, 0.58, -0.45);
    rightLeg.add(part(new THREE.BoxGeometry(0.16, 0.58, 0.16), bodyMat, -0.2, -0.29, 0));
    rightLeg.add(part(new THREE.BoxGeometry(0.16, 0.58, 0.16), bodyMat, 0.2, -0.29, 0));
    group.add(rightLeg);

    barHeight = 1.6;
  } else if (arch.modelType === 'golem' || arch.modelType === 'boss_golem') {
    // Massive Stone / Obsidian Golem with Glowing Core
    group.add(part(new THREE.DodecahedronGeometry(0.75, 0), bodyMat, 0, 1.55, 0));
    group.add(part(new THREE.OctahedronGeometry(0.32, 0), accentMat, 0, 1.55, 0.58));

    head = new THREE.Group();
    head.position.set(0, 2.38, 0.1);
    head.add(part(new THREE.DodecahedronGeometry(0.34, 0), bodyMat, 0, 0, 0));
    head.add(part(new THREE.BoxGeometry(0.28, 0.08, 0.1), accentMat, 0, 0.04, 0.3));
    group.add(head);

    leftLeg = new THREE.Group();
    leftLeg.position.set(-0.36, 0.95, 0);
    leftLeg.add(part(new THREE.BoxGeometry(0.42, 0.95, 0.44), bodyMat, 0, -0.48, 0));
    group.add(leftLeg);

    rightLeg = new THREE.Group();
    rightLeg.position.set(0.36, 0.95, 0);
    rightLeg.add(part(new THREE.BoxGeometry(0.42, 0.95, 0.44), bodyMat, 0, -0.48, 0));
    group.add(rightLeg);

    leftArm = new THREE.Group();
    leftArm.position.set(-0.92, 1.9, 0);
    leftArm.add(part(new THREE.BoxGeometry(0.42, 1.25, 0.42), bodyMat, 0, -0.55, 0));
    group.add(leftArm);

    rightArm = new THREE.Group();
    rightArm.position.set(0.92, 1.9, 0);
    rightArm.add(part(new THREE.BoxGeometry(0.42, 1.25, 0.42), bodyMat, 0, -0.55, 0));
    group.add(rightArm);

    barHeight = 3.0;
  } else {
    // Humanoid Enemies: Bandit, Goblin, Cursed Knight, Wraith, Malakor Boss
    const isWraith = arch.modelType === 'wraith';
    const isMalakor = arch.modelType === 'boss_malakor';
    const steelMat = makeMat(isMalakor ? 0xe6be67 : 0x9aa4ae, 0.25, 0.88, isMalakor ? 0xc48b2b : 0, isMalakor ? 0.55 : 0);

    leftLeg = new THREE.Group();
    leftLeg.position.set(-0.17, 0.88, 0);
    if (!isWraith) leftLeg.add(part(new THREE.BoxGeometry(0.22, 0.88, 0.24), bodyMat, 0, -0.44, 0));
    group.add(leftLeg);

    rightLeg = new THREE.Group();
    rightLeg.position.set(0.17, 0.88, 0);
    if (!isWraith) rightLeg.add(part(new THREE.BoxGeometry(0.22, 0.88, 0.24), bodyMat, 0, -0.44, 0));
    group.add(rightLeg);

    if (isWraith) {
      group.add(part(new THREE.ConeGeometry(0.55, 1.75, 7), bodyMat, 0, 1.15, 0));
    } else {
      group.add(part(new THREE.BoxGeometry(0.62, 0.84, 0.36), bodyMat, 0, 1.3, 0));
      group.add(part(new THREE.BoxGeometry(0.76, 0.24, 0.42), accentMat, 0, 1.65, 0));
    }

    head = new THREE.Group();
    head.position.set(0, 1.88, 0);
    head.add(part(new THREE.BoxGeometry(0.36, 0.38, 0.36), bodyMat, 0, 0.04, 0));
    head.add(part(new THREE.BoxGeometry(0.08, 0.06, 0.06), eyeMat, -0.09, 0.06, 0.19));
    head.add(part(new THREE.BoxGeometry(0.08, 0.06, 0.06), eyeMat, 0.09, 0.06, 0.19));
    if (isMalakor) {
      // Malakor horned Aether crown
      head.add(part(new THREE.ConeGeometry(0.07, 0.42, 5), accentMat, -0.18, 0.34, 0));
      head.add(part(new THREE.ConeGeometry(0.07, 0.42, 5), accentMat, 0.18, 0.34, 0));
      head.add(part(new THREE.ConeGeometry(0.06, 0.5, 5), accentMat, 0, 0.38, 0.06));
    }
    group.add(head);

    leftArm = new THREE.Group();
    leftArm.position.set(-0.44, 1.62, 0);
    leftArm.add(part(new THREE.BoxGeometry(0.2, 0.72, 0.22), bodyMat, 0, -0.34, 0));
    if (arch.modelType === 'knight' || isMalakor) {
      // Off-hand dark shield
      leftArm.add(part(new THREE.BoxGeometry(0.1, 0.78, 0.58), accentMat, -0.1, -0.5, 0.18));
    }
    group.add(leftArm);

    rightArm = new THREE.Group();
    rightArm.position.set(0.44, 1.62, 0);
    rightArm.add(part(new THREE.BoxGeometry(0.2, 0.72, 0.22), bodyMat, 0, -0.34, 0));
    // Enemy weapon blade
    const bladeLen = isMalakor ? 1.55 : arch.modelType === 'goblin' ? 0.65 : 1.05;
    rightArm.add(part(new THREE.BoxGeometry(0.08, 0.12, bladeLen), steelMat, 0, -0.66, bladeLen * 0.5 + 0.12));
    group.add(rightArm);

    barHeight = isMalakor ? 2.8 : 2.5;
  }

  group.scale.setScalar(arch.scale);

  // Floating 3D World-Space Health Bar (for non-boss enemies)
  let hpBarGroup: THREE.Group | undefined;
  let hpBarFill: THREE.Mesh | undefined;
  if (!arch.isBoss) {
    hpBarGroup = new THREE.Group();
    hpBarGroup.position.set(0, barHeight, 0);
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 0.13),
      new THREE.MeshBasicMaterial({ color: 0x161210, side: THREE.DoubleSide }),
    );
    hpBarGroup.add(bg);
    hpBarFill = new THREE.Mesh(
      new THREE.PlaneGeometry(1.09, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xd6433e, side: THREE.DoubleSide }),
    );
    hpBarFill.position.z = 0.01;
    hpBarGroup.add(hpBarFill);
    hpBarGroup.visible = false;
    group.add(hpBarGroup);
  }

  return { group, leftLeg, rightLeg, leftArm, rightArm, head, hpBarGroup, hpBarFill, hitFlashMats };
}
