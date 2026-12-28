import * as THREE from 'three';
import { getItemDef } from '../data/items';
import type { DerivedStats, PlayerState, RuneElement } from '../types';
import { getEquippedItem } from '../systems/InventorySystem';

interface ActiveVfx {
  mesh: THREE.Object3D;
  velocity?: THREE.Vector3;
  expandRate?: number;
  life: number;
  maxLife: number;
}

const RUNE_COLORS: Record<RuneElement, number> = {
  fire: 0xff7b29,
  frost: 0x6cd8ff,
  lightning: 0x7aa8ff,
  vampiric: 0xd93848,
};

export class FirstPersonRig {
  readonly rigRoot = new THREE.Group();
  private weaponPivot = new THREE.Group();
  private offhandPivot = new THREE.Group();
  private horseGroup = new THREE.Group();

  private weaponMeshGroup = new THREE.Group();
  private shieldGroup = new THREE.Group();
  private torchGroup = new THREE.Group();
  private torchFlame!: THREE.Mesh;
  private torchLight!: THREE.PointLight;

  private currentWeaponSig = '';
  private swingTimer = 0;
  private swingDuration = 0.3;
  private swingCombo = 0;
  private isHeavySwing = false;
  private castTimer = 0;
  private blockLerp = 0;
  private bobPhase = 0;

  private vfxList: ActiveVfx[] = [];
  private scene: THREE.Scene;

  constructor(camera: THREE.PerspectiveCamera, scene: THREE.Scene) {
    this.scene = scene;
    camera.add(this.rigRoot);

    this.weaponPivot.position.set(0.4, -0.4, -0.66);
    this.weaponPivot.scale.setScalar(0.82);
    this.weaponPivot.add(this.weaponMeshGroup);
    this.rigRoot.add(this.weaponPivot);

    this.offhandPivot.position.set(-0.5, -0.46, -0.66);
    this.offhandPivot.scale.setScalar(0.76);
    this.rigRoot.add(this.offhandPivot);

    this.buildShieldMesh();
    this.buildTorchMesh();
    this.buildHorseFirstPersonMesh();

    this.offhandPivot.add(this.shieldGroup);
    this.offhandPivot.add(this.torchGroup);
    this.rigRoot.add(this.horseGroup);
    this.horseGroup.visible = false;
  }

  private buildShieldMesh(): void {
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xb7c0c8,
      metalness: 0.45,
      roughness: 0.36,
    });
    const faceMat = new THREE.MeshStandardMaterial({
      color: 0x6f4b2f,
      roughness: 0.78,
    });
    const bossMat = new THREE.MeshStandardMaterial({
      color: 0xe0bc6e,
      metalness: 0.5,
      roughness: 0.32,
    });

    const board = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.05), faceMat);
    const rimTop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.065), rimMat);
    rimTop.position.y = 0.25;
    const rimBot = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.065), rimMat);
    rimBot.position.y = -0.25;
    const centerBoss = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), bossMat);
    centerBoss.position.z = 0.03;
    this.shieldGroup.add(board, rimTop, rimBot, centerBoss);
    this.shieldGroup.rotation.set(0.08, 0.48, -0.06);
  }

  private buildTorchMesh(): void {
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.02, 0.42, 7),
      new THREE.MeshStandardMaterial({ color: 0x4d3420, roughness: 0.9 }),
    );
    const wrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.032, 0.1, 7),
      new THREE.MeshStandardMaterial({ color: 0x2a221c, roughness: 0.95 }),
    );
    wrap.position.y = 0.2;

    this.torchFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.065, 0.19, 7),
      new THREE.MeshStandardMaterial({
        color: 0xffd278,
        emissive: 0xff771f,
        emissiveIntensity: 2.5,
        roughness: 0.2,
      }),
    );
    this.torchFlame.position.y = 0.31;

    this.torchLight = new THREE.PointLight(0xff9a3d, 0, 22, 1.5);
    this.torchLight.position.set(0, 0.38, 0);

    this.torchGroup.add(stick, wrap, this.torchFlame, this.torchLight);
    this.torchGroup.rotation.set(0.18, 0, 0.12);
    this.torchGroup.visible = false;
  }

  private buildHorseFirstPersonMesh(): void {
    const coat = new THREE.MeshStandardMaterial({ color: 0x5c3820, roughness: 0.78 });
    const mane = new THREE.MeshStandardMaterial({ color: 0x1e1510, roughness: 0.92 });
    const leather = new THREE.MeshStandardMaterial({ color: 0x332014, roughness: 0.85 });

    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.56, 0.48), coat);
    neck.position.set(0, -0.64, -0.96);
    neck.rotation.x = 0.45;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.56), coat);
    head.position.set(0, -0.44, -1.24);
    head.rotation.x = 0.28;
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 4), coat);
    earL.position.set(-0.1, -0.26, -1.06);
    const earR = earL.clone();
    earR.position.x = 0.1;
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.52, 0.14), mane);
    crest.position.set(0, -0.52, -0.82);
    crest.rotation.x = 0.45;

    const reinL = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.85, 5), leather);
    reinL.position.set(-0.18, -0.5, -0.68);
    reinL.rotation.x = Math.PI / 2 - 0.12;
    const reinR = reinL.clone();
    reinR.position.x = 0.18;

    this.horseGroup.add(neck, head, earL, earR, crest, reinL, reinR);
  }

  syncEquipment(player: PlayerState, derived: DerivedStats): void {
    const eqWeapon = getEquippedItem(player, 'weapon');
    const eqShield = getEquippedItem(player, 'shield');
    const sig = `${eqWeapon?.itemId ?? 'none'}_${eqWeapon?.upgradeLevel ?? 0}_${eqWeapon?.runeId ?? 'none'}`;

    if (sig !== this.currentWeaponSig) {
      this.currentWeaponSig = sig;
      this.rebuildWeaponMesh(eqWeapon?.itemId ?? null, eqWeapon?.upgradeLevel ?? 0, derived.runeElement);
    }

    // Off-hand displays Torch if lit, otherwise equipped Shield
    this.torchGroup.visible = player.torchLit;
    this.shieldGroup.visible = !player.torchLit && Boolean(eqShield);
    this.horseGroup.visible = player.isMounted;
  }

  private rebuildWeaponMesh(
    itemId: string | null,
    upgradeLevel: number,
    runeElement?: RuneElement,
  ): void {
    while (this.weaponMeshGroup.children.length > 0) {
      this.weaponMeshGroup.remove(this.weaponMeshGroup.children[0]);
    }

    if (!itemId) return;
    const def = getItemDef(itemId);

    // Emissive aura from Rune OR high Blacksmith upgrade (+4..+10)
    let emissiveColor = 0x000000;
    let emissiveIntensity = 0;
    if (runeElement) {
      emissiveColor = RUNE_COLORS[runeElement];
      emissiveIntensity = 0.85 + upgradeLevel * 0.1;
    } else if (upgradeLevel >= 4) {
      emissiveColor = upgradeLevel >= 8 ? 0x6ec4ff : 0xe3b864;
      emissiveIntensity = 0.28 + (upgradeLevel - 3) * 0.16;
    }

    const bladeMat = new THREE.MeshStandardMaterial({
      color: def.weaponColor ?? 0xc8d2dc,
      metalness: 0.48,
      roughness: Math.max(0.18, 0.34 - upgradeLevel * 0.015),
      emissive: emissiveColor,
      emissiveIntensity,
    });
    const guardMat = new THREE.MeshStandardMaterial({
      color: upgradeLevel >= 5 ? 0xe6c67c : 0xb39252,
      metalness: 0.52,
      roughness: 0.32,
    });
    const gripMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.9 });

    // Grip & Pommel
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.22, 7), gripMat);
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.036, 7, 7), guardMat);
    pommel.position.y = -0.12;
    this.weaponMeshGroup.add(grip, pommel);

    if (def.weaponStyle === 'axe') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.64, 7), gripMat);
      shaft.position.y = 0.22;
      const axeHead = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.24, 0.22), bladeMat);
      axeHead.position.set(0, 0.44, -0.09);
      this.weaponMeshGroup.add(shaft, axeHead);
    } else if (def.weaponStyle === 'spear') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.95, 7), gripMat);
      shaft.position.y = 0.32;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.28, 4), bladeMat);
      tip.position.y = 0.88;
      this.weaponMeshGroup.add(shaft, tip);
    } else {
      // Sword or Legendary Aether Blade
      const crossguard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.035, 0.045), guardMat);
      crossguard.position.y = 0.12;
      const bladeLength = def.weaponStyle === 'aether_blade' ? 0.78 : 0.64;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.058, bladeLength, 0.016), bladeMat);
      blade.position.y = 0.14 + bladeLength / 2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.14, 4), bladeMat);
      tip.position.y = 0.14 + bladeLength + 0.07;
      tip.rotation.y = Math.PI / 4;
      this.weaponMeshGroup.add(crossguard, blade, tip);

      if (def.weaponStyle === 'aether_blade' || runeElement) {
        const gem = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.038, 0),
          new THREE.MeshStandardMaterial({
            color: emissiveColor || 0x76c9ff,
            emissive: emissiveColor || 0x5eb8ff,
            emissiveIntensity: 2.0,
          }),
        );
        gem.position.set(0, 0.12, 0.025);
        this.weaponMeshGroup.add(gem);
      }
    }

    this.weaponMeshGroup.rotation.set(-0.22, -0.18, 0.08);
  }

  triggerSwing(comboStep: number, heavy: boolean): void {
    this.swingCombo = comboStep % 3;
    this.isHeavySwing = heavy;
    this.swingDuration = heavy ? 0.4 : 0.28;
    this.swingTimer = this.swingDuration;
  }

  triggerCast(): void {
    this.castTimer = 0.36;
  }

  spawnSkillVfx(
    kind: 'slash' | 'whirlwind' | 'nova' | 'heal' | 'spark',
    origin: THREE.Vector3,
    forward: THREE.Vector3,
    colorHex = 0x6ec4ff,
  ): void {
    if (kind === 'slash') {
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.08, 6, 18, Math.PI * 0.9),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.92 }),
      );
      arc.position.copy(origin).addScaledVector(forward, 1.4);
      arc.lookAt(origin.clone().addScaledVector(forward, 10));
      arc.rotateZ(Math.PI * 0.15);
      this.scene.add(arc);
      this.vfxList.push({
        mesh: arc,
        velocity: forward.clone().multiplyScalar(28),
        expandRate: 1.4,
        life: 0.58,
        maxLife: 0.58,
      });
    } else if (kind === 'whirlwind' || kind === 'nova') {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.6, kind === 'nova' ? 1.5 : 1.0, 24),
        new THREE.MeshBasicMaterial({
          color: colorHex,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.88,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(origin.x, origin.y - 0.85, origin.z);
      this.scene.add(ring);
      this.vfxList.push({
        mesh: ring,
        expandRate: kind === 'nova' ? 14 : 8,
        life: kind === 'nova' ? 0.62 : 0.42,
        maxLife: kind === 'nova' ? 0.62 : 0.42,
      });
    } else if (kind === 'spark') {
      const spark = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 0),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 }),
      );
      spark.position.copy(origin);
      this.scene.add(spark);
      this.vfxList.push({
        mesh: spark,
        expandRate: 4.5,
        life: 0.24,
        maxLife: 0.24,
      });
    }
  }

  update(
    dt: number,
    elapsed: number,
    isMoving: boolean,
    isSprinting: boolean,
    isBlocking: boolean,
    chargeRatio: number,
    torchLit: boolean,
    isMounted: boolean,
  ): void {
    // Walk/Gallop/Idle Bob
    const bobSpeed = isMoving ? (isMounted ? 11.5 : isSprinting ? 12.2 : 8.2) : 1.8;
    const bobAmp = isMoving ? (isSprinting || isMounted ? 0.032 : 0.018) : 0.005;
    this.bobPhase += dt * bobSpeed;
    const bobX = Math.cos(this.bobPhase * 0.5) * bobAmp;
    const bobY = Math.abs(Math.sin(this.bobPhase)) * bobAmp;

    // Right-hand Weapon Animation
    let wx = 0.4 + bobX;
    let wy = -0.4 - bobY;
    let wz = -0.66;
    let rx = 0;
    let ry = 0;
    let rz = 0;

    if (chargeRatio > 0.02) {
      // Pull weapon back as heavy attack charges
      wx += chargeRatio * 0.14;
      wy += chargeRatio * 0.14;
      wz += chargeRatio * 0.12;
      rx = -chargeRatio * 0.65;
      rz = -chargeRatio * 0.42;
    }

    if (this.swingTimer > 0) {
      this.swingTimer = Math.max(0, this.swingTimer - dt);
      const t = 1 - this.swingTimer / this.swingDuration;
      const arc = Math.sin(t * Math.PI);
      const power = this.isHeavySwing ? 1.35 : 1.0;

      if (this.swingCombo === 0) {
        wx -= arc * 0.46 * power;
        wz -= arc * 0.24;
        rx -= arc * 1.15 * power;
        ry += arc * 0.95;
        rz += arc * 0.85;
      } else if (this.swingCombo === 1) {
        wx -= arc * 0.34 * power;
        wy += arc * 0.12;
        wz -= arc * 0.28;
        rx -= arc * 0.85 * power;
        ry -= arc * 0.75;
        rz -= arc * 0.7;
      } else {
        // Thrust / Overhead Cleave
        wy -= arc * 0.16;
        wz -= arc * 0.46 * power;
        rx -= arc * 1.45 * power;
      }
    }

    if (this.castTimer > 0) {
      this.castTimer = Math.max(0, this.castTimer - dt);
      const p = Math.sin((1 - this.castTimer / 0.36) * Math.PI);
      wy += p * 0.2;
      wz -= p * 0.24;
      rx -= p * 0.5;
    }

    this.weaponPivot.position.set(wx, wy, wz);
    this.weaponPivot.rotation.set(rx, ry, rz);

    // Off-hand Shield Block / Torch Animation
    this.blockLerp = THREE.MathUtils.lerp(this.blockLerp, isBlocking && !torchLit ? 1 : 0, Math.min(1, dt * 14));
    this.offhandPivot.position.set(
      THREE.MathUtils.lerp(-0.5, -0.14, this.blockLerp) - bobX * 0.6,
      THREE.MathUtils.lerp(-0.46, -0.2, this.blockLerp) - bobY * 0.6,
      THREE.MathUtils.lerp(-0.66, -0.48, this.blockLerp),
    );
    this.offhandPivot.rotation.set(
      this.blockLerp * 0.12,
      this.blockLerp * -0.42,
      this.blockLerp * -0.12,
    );

    // Torch Flicker
    if (torchLit) {
      const f = 0.86 + Math.sin(elapsed * 18) * 0.14;
      this.torchFlame.scale.set(f, 0.85 + Math.cos(elapsed * 15) * 0.2, f);
      this.torchLight.intensity = 2.4 + f * 0.8;
    } else {
      this.torchLight.intensity = 0;
    }

    // Horse First-Person Head Bob
    if (isMounted) {
      this.horseGroup.position.y = Math.sin(this.bobPhase) * (isMoving ? 0.045 : 0.01);
    }

    // Update Active 3D VFX
    for (let i = this.vfxList.length - 1; i >= 0; i--) {
      const vfx = this.vfxList[i];
      vfx.life -= dt;
      if (vfx.life <= 0) {
        this.scene.remove(vfx.mesh);
        vfx.mesh.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
            (obj.material as THREE.Material).dispose();
          }
        });
        this.vfxList.splice(i, 1);
        continue;
      }
      if (vfx.velocity) {
        vfx.mesh.position.addScaledVector(vfx.velocity, dt);
      }
      if (vfx.expandRate) {
        const s = 1 + (1 - vfx.life / vfx.maxLife) * vfx.expandRate;
        vfx.mesh.scale.setScalar(s);
      }
      if (vfx.mesh instanceof THREE.Mesh && vfx.mesh.material instanceof THREE.Material) {
        vfx.mesh.material.opacity = Math.max(0, vfx.life / vfx.maxLife);
      }
    }
  }
}
