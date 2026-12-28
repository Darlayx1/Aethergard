import * as THREE from 'three';
import { ENEMY_ARCHETYPES } from '../data/enemies';
import { getItemDef } from '../data/items';
import { NPCS } from '../data/npcs';
import { SKILLS } from '../data/skills';
import {
  getDistanceFromCenter,
  getSpecificSubAreaName,
  getZoneByPosition,
  LANDMARKS,
  WORLD_RADIUS,
} from '../data/zones';
import {
  calculateIncomingEnemyDamage,
  calculatePlayerAttack,
  canCastSkill,
  computeScaledEnemyStats,
  getSkillEffectivePower,
} from '../systems/CombatSystem';
import {
  addItemToInventory,
  computeDerivedStats,
  consumeItem,
  syncSurvivalCaps,
} from '../systems/InventorySystem';
import {
  grantExp,
  recordBestiaryKill,
  updateQuestProgress,
} from '../systems/ProgressionQuestSystem';
import { saveGameToSlot } from '../systems/SaveSystem';
import {
  applyStatusEffect,
  recoverFromDefeat,
  tickSurvival,
} from '../systems/SurvivalSystem';
import type {
  ActiveModal,
  EnemyArchetype,
  FloatingDamageText,
  GameSettings,
  HudSnapshot,
  HudToast,
  InteractPromptData,
  NpcDef,
  PlayerState,
} from '../types';
import { createEnemyModel, createNpcModel, type ArticulatedEntity } from '../world/EntityModels';
import { buildTerrainMesh, getTerrainHeight } from '../world/Terrain';
import { buildWorld, type BuiltWorld } from '../world/WorldBuilder';
import { AudioEngine } from './AudioEngine';
import { FirstPersonRig } from './FirstPersonRig';
import { SkyWeatherSystem } from './SkyWeatherSystem';
import { createMaterialLibrary, type MaterialLibrary } from './TextureFactory';

interface RuntimeNpc {
  def: NpcDef;
  entity: ArticulatedEntity;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  targetX: number;
  targetZ: number;
  waitTimer: number;
  walkPhase: number;
}

interface RuntimeEnemy {
  id: string;
  archetype: EnemyArchetype;
  entity: ArticulatedEntity;
  x: number;
  y: number;
  z: number;
  homeX: number;
  homeZ: number;
  yaw: number;
  level: number;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  expReward: number;
  goldMin: number;
  goldMax: number;
  state: 'idle' | 'chase' | 'windup' | 'recover' | 'stagger' | 'dead';
  stateTimer: number;
  respawnTimer: number;
  walkPhase: number;
  hitFlash: number;
  burnTimer: number;
  slowTimer: number;
  riposteWindow: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onPlayerSync: (player: PlayerState) => void;
  onOpenModal: (
    modal: ActiveModal,
    payload?: { npcId?: string; craftingStation?: 'cooking' | 'alchemy' },
  ) => void;
  onToast: (message: string, tone: HudToast['tone']) => void;
  onShortcutModal: (modal: ActiveModal) => void;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class GameEngine {
  readonly audio = new AudioEngine();

  private host: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private materials: MaterialLibrary;
  private skyWeather: SkyWeatherSystem;
  private world: BuiltWorld;
  private fpRig: FirstPersonRig;

  private player: PlayerState;
  private settings: GameSettings;
  private callbacks: EngineCallbacks;

  private npcs: RuntimeNpc[] = [];
  private enemies: RuntimeEnemy[] = [];

  private rafId = 0;
  private lastFrameMs = 0;
  private elapsed = 0;
  private hudEmitAccum = 0;
  private playerSyncAccum = 0;
  private autosaveAccum = 0;
  private footstepAccum = 0;

  private isMenuMode = true;
  private isPausedByModal = false;
  private pointerLocked = false;

  // Input state (Keyboard + Mobile Touch unified)
  private keys = new Set<string>();
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchSprint = false;

  // Physics & Combat transient state
  private velY = 0;
  private isGrounded = true;
  private attackCooldown = 0;
  private comboStep = 0;
  private comboResetTimer = 0;
  private isChargingAttack = false;
  private chargeElapsed = 0;
  private isBlocking = false;
  private blockElapsed = 0;
  private invulnTimer = 0;
  private cameraShake = 0;
  private damageFlashTimer = 0;
  private parryFlashTimer = 0;
  private currentPrompt: InteractPromptData | null = null;
  private floatingTexts: Array<FloatingDamageText & { worldPos: THREE.Vector3 }> = [];
  private floatIdCounter = 1;

  // Bound event listeners for clean teardown
  private boundResize: () => void;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundMouseMove: (e: MouseEvent) => void;
  private boundMouseDown: (e: MouseEvent) => void;
  private boundMouseUp: (e: MouseEvent) => void;
  private boundContextMenu: (e: MouseEvent) => void;
  private boundPointerLockChange: () => void;

  constructor(
    host: HTMLElement,
    initialPlayer: PlayerState,
    initialSettings: GameSettings,
    callbacks: EngineCallbacks,
  ) {
    this.host = host;
    this.player = initialPlayer;
    this.settings = initialSettings;
    this.callbacks = callbacks;

    this.audio.setVolume(initialSettings.masterVolume, initialSettings.muted);

    // 1. Renderer configured for realistic PBR ACES tone mapping + adaptive pixel ratio
    this.renderer = new THREE.WebGLRenderer({
      antialias: initialSettings.graphicsQuality !== 'mobile',
      powerPreference: 'high-performance',
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.applyGraphicsQuality(initialSettings.graphicsQuality);
    this.renderer.setSize(host.clientWidth || window.innerWidth, host.clientHeight || window.innerHeight);
    host.appendChild(this.renderer.domElement);

    // 2. Scene, PBR Environment Map & First-Person Perspective Camera
    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x9ab4cc);
    const envSky = new THREE.Mesh(
      new THREE.SphereGeometry(20, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe8c2, side: THREE.BackSide }),
    );
    const envGround = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshBasicMaterial({ color: 0x6b604e }),
    );
    envGround.rotation.x = -Math.PI / 2;
    envGround.position.y = -4;
    envScene.add(envSky, envGround);
    this.scene.environment = pmrem.fromScene(envScene, 0.04).texture;
    envSky.geometry.dispose();
    (envSky.material as THREE.Material).dispose();
    envGround.geometry.dispose();
    (envGround.material as THREE.Material).dispose();
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      70,
      (host.clientWidth || window.innerWidth) / Math.max(1, host.clientHeight || window.innerHeight),
      0.08,
      780,
    );
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // 3. PBR Textures, Sky/Weather, Terrain, Open World & First-Person Rig
    const texRes = initialSettings.graphicsQuality === 'mobile' ? 128 : 256;
    this.materials = createMaterialLibrary(texRes);
    this.skyWeather = new SkyWeatherSystem(this.scene, initialSettings.graphicsQuality);

    const { terrainMesh, riverMesh } = buildTerrainMesh(this.materials);
    this.scene.add(terrainMesh, riverMesh);

    this.world = buildWorld(
      this.materials,
      initialSettings.graphicsQuality,
      initialPlayer.openedChests,
    );
    this.scene.add(this.world.root);

    this.fpRig = new FirstPersonRig(this.camera, this.scene);
    this.fpRig.rigRoot.visible = false;

    // 4. Populate Living NPCs & Concentric Enemies + Bosses
    this.spawnAllNpcs();
    this.spawnAllEnemies();

    // 5. Bind Input Listeners
    this.boundResize = this.handleResize.bind(this);
    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundMouseMove = this.handleMouseMove.bind(this);
    this.boundMouseDown = this.handleMouseDown.bind(this);
    this.boundMouseUp = this.handleMouseUp.bind(this);
    this.boundContextMenu = (e: MouseEvent) => e.preventDefault();
    this.boundPointerLockChange = this.handlePointerLockChange.bind(this);

    window.addEventListener('resize', this.boundResize);
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('mousemove', this.boundMouseMove);
    this.renderer.domElement.addEventListener('mousedown', this.boundMouseDown);
    window.addEventListener('mouseup', this.boundMouseUp);
    this.renderer.domElement.addEventListener('contextmenu', this.boundContextMenu);
    document.addEventListener('pointerlockchange', this.boundPointerLockChange);

    // 6. Start Game Loop
    this.lastFrameMs = performance.now();
    this.loop(this.lastFrameMs);
  }

  // =========================================================================
  // PUBLIC ENGINE LIFECYCLE & STATE BRIDGE
  // =========================================================================

  getPlayer(): PlayerState {
    return this.player;
  }

  getSettings(): GameSettings {
    return this.settings;
  }

  loadPlayerState(nextPlayer: PlayerState): void {
    this.player = nextPlayer;
    this.player.y = getTerrainHeight(this.player.x, this.player.z);
    // Sync opened chests visually
    for (const chest of this.world.chests) {
      chest.opened = this.player.openedChests.includes(chest.id);
      chest.lidPivot.rotation.x = chest.opened ? -Math.PI * 0.52 : 0;
    }
    this.syncRig();
    this.callbacks.onPlayerSync({ ...this.player });
  }

  startPlaying(_isTouchMode: boolean): void {
    this.audio.unlock();
    this.isMenuMode = false;
    this.isPausedByModal = false;
    this.fpRig.rigRoot.visible = true;
    this.player.y = getTerrainHeight(this.player.x, this.player.z);
    this.camera.rotation.set(this.player.pitch, this.player.yaw, 0, 'YXZ');
    this.syncRig();
    this.callbacks.onPlayerSync({ ...this.player });
  }

  returnToMenu(): void {
    this.isMenuMode = true;
    this.isPausedByModal = false;
    this.fpRig.rigRoot.visible = false;
    this.releasePointerLock();
  }

  setModalPaused(paused: boolean): void {
    this.isPausedByModal = paused;
    if (paused) {
      this.keys.clear();
      this.touchMoveX = 0;
      this.touchMoveY = 0;
      this.isBlocking = false;
      this.isChargingAttack = false;
      this.chargeElapsed = 0;
      this.releasePointerLock();
    }
  }

  requestPointerLock(): void {
    if (this.isMenuMode || this.isPausedByModal) return;
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // Unsupported on mobile browsers — touch look handles camera instead.
    }
  }

  releasePointerLock(): void {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }

  applySettings(next: GameSettings): void {
    const qualityChanged = next.graphicsQuality !== this.settings.graphicsQuality;
    this.settings = next;
    this.audio.setVolume(next.masterVolume, next.muted);
    if (qualityChanged) {
      this.applyGraphicsQuality(next.graphicsQuality);
      this.skyWeather.applyShadowQuality(next.graphicsQuality);
    }
  }

  private applyGraphicsQuality(quality: GameSettings['graphicsQuality']): void {
    const maxDpr = quality === 'high' ? 2 : quality === 'medium' ? 1.5 : 1.15;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.shadowMap.enabled = quality !== 'mobile';
  }

  syncRig(): void {
    const derived = computeDerivedStats(this.player);
    this.fpRig.syncEquipment(this.player, derived);
  }

  fastTravelTo(x: number, z: number, destinationName: string): void {
    this.player.x = x;
    this.player.z = z + 4;
    this.player.y = getTerrainHeight(this.player.x, this.player.z);
    this.player.yaw = 0;
    this.audio.playSkill('heal');
    this.callbacks.onToast(`Berpindah cepat ke ${destinationName}`, 'success');
    this.callbacks.onPlayerSync({ ...this.player });
  }

  // =========================================================================
  // TOUCH & EXTERNAL ACTION API (MOBILE MULTI-TOUCH + HUD BUTTONS)
  // =========================================================================

  setTouchMove(x: number, y: number, sprint: boolean): void {
    this.touchMoveX = x;
    this.touchMoveY = y;
    this.touchSprint = sprint;
  }

  addLookDelta(dx: number, dy: number, isTouch = true): void {
    if (this.isMenuMode || this.isPausedByModal) return;
    const sens = (isTouch ? this.settings.touchSensitivity * 0.0046 : this.settings.mouseSensitivity * 0.0022);
    this.player.yaw -= dx * sens;
    this.player.pitch = THREE.MathUtils.clamp(
      this.player.pitch - dy * sens,
      -Math.PI * 0.44,
      Math.PI * 0.44,
    );
  }

  startAttackCharge(): void {
    this.audio.unlock();
    if (this.isMenuMode || this.isPausedByModal) return;
    this.isChargingAttack = true;
    this.chargeElapsed = 0;
  }

  releaseAttack(): void {
    if (!this.isChargingAttack) return;
    const heavy = this.chargeElapsed >= 0.42;
    this.isChargingAttack = false;
    this.chargeElapsed = 0;
    this.performMeleeAttack(heavy);
  }

  setBlocking(active: boolean): void {
    this.audio.unlock();
    if (this.isMenuMode || this.isPausedByModal) {
      this.isBlocking = false;
      return;
    }
    if (active && !this.isBlocking) {
      this.blockElapsed = 0;
    }
    this.isBlocking = active;
  }

  triggerJump(): void {
    this.audio.unlock();
    if (this.isMenuMode || this.isPausedByModal) return;
    if (this.isGrounded && this.player.survival.stamina >= 8) {
      this.velY = this.player.isMounted ? 8.6 : 7.2;
      this.isGrounded = false;
      this.player.survival.stamina = Math.max(0, this.player.survival.stamina - 8);
    }
  }

  toggleStealth(): void {
    if (this.player.isMounted) return;
    this.player.isStealth = !this.player.isStealth;
    this.callbacks.onPlayerSync({ ...this.player });
  }

  toggleTorch(): void {
    this.audio.unlock();
    this.player.torchLit = !this.player.torchLit;
    this.syncRig();
    this.callbacks.onToast(
      this.player.torchLit ? 'Obor dinyalakan.' : 'Obor dipadamkan.',
      'info',
    );
    this.callbacks.onPlayerSync({ ...this.player });
  }

  toggleHorse(): void {
    this.audio.unlock();
    if (!this.player.ownsHorse) {
      this.callbacks.onToast(
        'Belum punya kuda! Beli Kuda Perang di Jaka Pawang (Kandang Kuda Kota).',
        'warn',
      );
      return;
    }
    this.player.isMounted = !this.player.isMounted;
    if (this.player.isMounted) this.player.isStealth = false;
    this.syncRig();
    this.audio.playFootstep(false, true);
    this.callbacks.onToast(
      this.player.isMounted ? 'Menunggangi Kuda Perang Aethergard.' : 'Turun dari kuda.',
      'info',
    );
    this.callbacks.onPlayerSync({ ...this.player });
  }

  quickUsePotion(kind: 'hp' | 'mana'): void {
    this.audio.unlock();
    const preferredIds =
      kind === 'hp'
        ? ['hp_potion_small', 'hp_potion_large', 'roasted_meat', 'wheat_bread']
        : ['mana_potion_small', 'mana_potion_large'];
    for (const id of preferredIds) {
      const found = this.player.inventory.find((i) => i.itemId === id);
      if (found) {
        const res = consumeItem(this.player, found.uid);
        if (res.ok) {
          this.audio.playConsume();
          this.callbacks.onToast(res.message, 'success');
          this.callbacks.onPlayerSync({ ...this.player });
        }
        return;
      }
    }
    this.callbacks.onToast(
      kind === 'hp' ? 'Tidak ada Ramuan Nyawa di tas!' : 'Tidak ada Ramuan Mana di tas!',
      'warn',
    );
  }

  castSkillSlot(slotIndex: 0 | 1 | 2 | 3): void {
    this.audio.unlock();
    if (this.isMenuMode || this.isPausedByModal) return;
    const skillId = this.player.equippedSkills[slotIndex];
    const check = canCastSkill(this.player, skillId);
    if (!check.ok) {
      if (check.reason) this.callbacks.onToast(check.reason, 'warn');
      return;
    }

    const skill = SKILLS[skillId];
    const power = getSkillEffectivePower(this.player, skillId);
    this.player.survival.mana -= skill.manaCost;
    this.player.survival.stamina = Math.max(0, this.player.survival.stamina - skill.staminaCost);
    this.player.skillCooldowns[skillId] = skill.cooldown;
    this.fpRig.triggerCast();

    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();
    const playerPos = new THREE.Vector3(this.player.x, this.player.y + 1.35, this.player.z);

    if (skill.kind === 'heal') {
      const stats = syncSurvivalCaps(this.player);
      const healAmt = Math.round(power + this.player.attributes.int * 3.5);
      this.player.survival.hp = Math.min(stats.maxHp, this.player.survival.hp + healAmt);
      this.player.statusEffects = this.player.statusEffects.filter(
        (e) => e.id !== 'poison' && e.id !== 'burn' && e.id !== 'bleed',
      );
      this.audio.playSkill('heal');
      this.callbacks.onToast(`Cahaya Pemulih: +${healAmt} Nyawa!`, 'success');
    } else if (skill.kind === 'dash') {
      this.invulnTimer = 0.7;
      applyStatusEffect(this.player, {
        id: 'phantom_crit',
        label: 'Kritikal Bayangan',
        kind: 'positive',
        remaining: 5,
      });
      this.movePlayerWithCollision(forward.x * skill.range, forward.z * skill.range);
      this.audio.playSwing(true);
      this.callbacks.onToast('Langkah Bayangan! Serangan berikutnya 100% Kritikal.', 'info');
    } else if (skill.kind === 'projectile') {
      this.audio.playSkill('magic');
      this.fpRig.spawnSkillVfx('slash', playerPos, forward, 0x6ec4ff);
      for (const enemy of this.enemies) {
        if (enemy.state === 'dead') continue;
        const toEnemy = new THREE.Vector3(enemy.x - this.player.x, 0, enemy.z - this.player.z);
        const dist = toEnemy.length();
        if (dist <= skill.range && toEnemy.normalize().dot(forward) > 0.72) {
          this.damageEnemy(enemy, power, { isMagicSkill: true });
        }
      }
    } else if (skill.kind === 'aoe_self' || skill.kind === 'nova') {
      const isNova = skill.kind === 'nova';
      this.audio.playSkill(isNova ? 'nova' : 'magic');
      this.fpRig.spawnSkillVfx(
        isNova ? 'nova' : 'whirlwind',
        playerPos,
        forward,
        isNova ? 0xf2ca6b : 0xe6b868,
      );
      this.cameraShake = isNova ? 0.35 : 0.18;
      for (const enemy of this.enemies) {
        if (enemy.state === 'dead') continue;
        const dx = enemy.x - this.player.x;
        const dz = enemy.z - this.player.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= skill.range) {
          this.damageEnemy(enemy, power, { isMagicSkill: isNova, forceBurn: isNova });
          // Knockback
          if (dist > 0.1) {
            enemy.x += (dx / dist) * (isNova ? 3.5 : 2.2);
            enemy.z += (dz / dist) * (isNova ? 3.5 : 2.2);
          }
        }
      }
    } else if (skill.kind === 'bash') {
      this.audio.playParry();
      this.movePlayerWithCollision(forward.x * 2.4, forward.z * 2.4);
      for (const enemy of this.enemies) {
        if (enemy.state === 'dead') continue;
        const toEnemy = new THREE.Vector3(enemy.x - this.player.x, 0, enemy.z - this.player.z);
        const dist = toEnemy.length();
        if (dist <= skill.range && toEnemy.normalize().dot(forward) > 0.45) {
          this.damageEnemy(enemy, power, { isMagicSkill: false });
          enemy.state = 'stagger';
          enemy.stateTimer = 2.5;
          enemy.riposteWindow = 2.5;
          this.spawnFloatingText('STUN!', enemy.x, enemy.y + 2.4, enemy.z, '#f5d27a', 1.15);
        }
      }
    }

    this.callbacks.onPlayerSync({ ...this.player });
  }

  triggerInteract(): void {
    this.audio.unlock();
    if (this.isMenuMode || this.isPausedByModal || !this.currentPrompt) return;
    const p = this.currentPrompt;

    if (p.kind === 'npc') {
      const notes = updateQuestProgress(this.player, { kind: 'talk', npcId: p.id });
      notes.forEach((m) => this.callbacks.onToast(m, 'success'));
      this.callbacks.onOpenModal('dialogue', { npcId: p.id });
      this.callbacks.onPlayerSync({ ...this.player });
      return;
    }

    if (p.kind === 'anvil') {
      this.callbacks.onOpenModal('blacksmith');
      return;
    }

    if (p.kind === 'campfire') {
      this.callbacks.onOpenModal('crafting', { craftingStation: 'cooking' });
      return;
    }

    if (p.kind === 'wayshrine') {
      if (!this.player.discoveredWayshrines.includes(p.id)) {
        this.player.discoveredWayshrines.push(p.id);
        const notes = updateQuestProgress(this.player, { kind: 'wayshrine' });
        notes.forEach((m) => this.callbacks.onToast(m, 'success'));
        this.audio.playLevelUp();
        this.callbacks.onToast(`Kuil Aether dibuka: ${p.title}! Fast Travel kini aktif.`, 'success');
      } else {
        const stats = syncSurvivalCaps(this.player);
        this.player.survival.mana = stats.maxMana;
        this.audio.playSkill('heal');
        this.callbacks.onToast('Berkah Kuil Aether memulihkan Mana penuh. Membuka Peta Dunia...', 'info');
        this.callbacks.onOpenModal('map');
      }
      this.callbacks.onPlayerSync({ ...this.player });
      return;
    }

    if (p.kind === 'chest') {
      const chest = this.world.chests.find((c) => c.id === p.id);
      if (!chest || chest.opened) return;
      chest.opened = true;
      chest.lidPivot.rotation.x = -Math.PI * 0.52;
      this.player.openedChests.push(chest.id);
      this.player.gold += chest.gold;
      const itemLabels: string[] = [`+${chest.gold} Emas`];
      for (const it of chest.items) {
        addItemToInventory(this.player, it.itemId, it.quantity);
        itemLabels.push(`${it.quantity}× ${getItemDef(it.itemId).name}`);
      }
      this.audio.playCoin();
      this.callbacks.onToast(`Membuka ${chest.name}: ${itemLabels.join(', ')}`, 'success');
      const notes = updateQuestProgress(this.player, { kind: 'collect' });
      notes.forEach((m) => this.callbacks.onToast(m, 'success'));
      this.callbacks.onPlayerSync({ ...this.player });
      return;
    }

    if (p.kind === 'resource') {
      const node = this.world.resources.find((r) => r.id === p.id);
      if (!node || !node.available) return;
      if (this.player.survival.stamina < 8) {
        this.callbacks.onToast('Energi terlalu rendah untuk mengumpulkan bahan!', 'warn');
        return;
      }
      this.player.survival.stamina -= 8;
      node.available = false;
      node.respawnTimer = 85;
      node.mesh.visible = false;
      const qty =
        node.yieldMin + Math.floor(Math.random() * (node.yieldMax - node.yieldMin + 1));
      addItemToInventory(this.player, node.itemId, qty);
      this.audio.playGather();
      this.fpRig.triggerSwing(0, false);
      const itemDef = getItemDef(node.itemId);
      this.callbacks.onToast(`Mendapatkan ${qty}× ${itemDef.name}`, 'success');
      const notes = updateQuestProgress(this.player, { kind: 'collect' });
      notes.forEach((m) => this.callbacks.onToast(m, 'success'));
      this.callbacks.onPlayerSync({ ...this.player });
    }
  }

  // =========================================================================
  // COMBAT LOGIC
  // =========================================================================

  private performMeleeAttack(heavy: boolean): void {
    if (this.attackCooldown > 0) return;
    const staminaCost = heavy ? 20 : 10;
    if (this.player.survival.stamina < staminaCost) {
      this.callbacks.onToast('Energi tidak cukup untuk menyerang!', 'warn');
      return;
    }

    this.player.survival.stamina -= staminaCost;
    this.attackCooldown = heavy ? 0.52 : 0.34;
    this.comboResetTimer = 1.1;
    this.fpRig.triggerSwing(this.comboStep, heavy);
    this.comboStep = (this.comboStep + 1) % 3;
    this.audio.playSwing(heavy);

    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();

    const reach = heavy ? 3.9 : 3.35;
    let hitAny = false;

    for (const enemy of this.enemies) {
      if (enemy.state === 'dead') continue;
      const dx = enemy.x - this.player.x;
      const dz = enemy.z - this.player.z;
      const dist = Math.hypot(dx, dz);
      if (dist > reach + enemy.archetype.scale * 0.6) continue;

      const dot = (dx * forward.x + dz * forward.z) / Math.max(0.01, dist);
      if (dot < 0.42) continue;

      const isSneak = this.player.isStealth && enemy.state === 'idle';
      const isRiposte = enemy.riposteWindow > 0;
      this.damageEnemy(enemy, heavy ? 1.55 : 1.0, {
        isSneak,
        isRiposte,
      });
      hitAny = true;
      if (isSneak) this.player.isStealth = false;
      if (!heavy) break; // Light hits primary target; Heavy cleaves
    }

    if (hitAny) {
      // Consume Phantom Dash guaranteed crit buff on hit
      this.player.statusEffects = this.player.statusEffects.filter(
        (s) => s.id !== 'phantom_crit',
      );
    }
  }

  private damageEnemy(
    enemy: RuntimeEnemy,
    multiplier: number,
    opts: { isSneak?: boolean; isRiposte?: boolean; isMagicSkill?: boolean; forceBurn?: boolean } = {},
  ): void {
    const res = calculatePlayerAttack({
      player: this.player,
      enemyDefense: enemy.defense,
      enemyLevel: enemy.level,
      attackMultiplier: multiplier,
      isStealthSneak: opts.isSneak,
      isRiposte: opts.isRiposte,
      isMagicSkill: opts.isMagicSkill,
    });

    enemy.hp = Math.max(0, enemy.hp - res.damage);
    enemy.hitFlash = 0.16;
    enemy.riposteWindow = 0;

    if (enemy.state === 'idle') {
      enemy.state = 'chase';
    }

    // Rune Elemental Effects
    if (res.runeElement === 'fire' || opts.forceBurn) {
      enemy.burnTimer = 4.0;
    } else if (res.runeElement === 'frost') {
      enemy.slowTimer = 4.5;
    } else if (res.runeElement === 'lightning') {
      // Chain lightning small bonus arc to another close enemy
      for (const other of this.enemies) {
        if (other !== enemy && other.state !== 'dead' && Math.hypot(other.x - enemy.x, other.z - enemy.z) < 6.5) {
          const arcDmg = Math.round(res.damage * 0.35);
          other.hp = Math.max(0, other.hp - arcDmg);
          this.spawnFloatingText(`⚡${arcDmg}`, other.x, other.y + 2, other.z, '#8cc4ff', 0.95);
          if (other.hp <= 0) this.handleEnemyDeath(other);
          break;
        }
      }
    }

    if (res.lifestealHp > 0) {
      this.player.survival.hp = Math.min(
        this.player.survival.maxHp,
        this.player.survival.hp + res.lifestealHp,
      );
    }

    this.audio.playHit(res.isCrit || res.isSneak || res.isRiposte);
    this.fpRig.spawnSkillVfx(
      'spark',
      new THREE.Vector3(enemy.x, enemy.y + 1.2 * enemy.archetype.scale, enemy.z),
      new THREE.Vector3(0, 1, 0),
      res.isCrit ? 0xf5d682 : 0xffaa77,
    );

    const tag = res.isSneak
      ? `SENYAP ${res.damage}!`
      : res.isRiposte
        ? `RIPOSTE ${res.damage}!`
        : res.isCrit
          ? `${res.damage}!`
          : `${res.damage}`;
    const color = res.isSneak
      ? '#98e6a8'
      : res.isRiposte || res.isCrit
        ? '#f5d27a'
        : '#f4ede2';
    this.spawnFloatingText(tag, enemy.x, enemy.y + 1.8 * enemy.archetype.scale, enemy.z, color, res.isCrit ? 1.2 : 1.0);

    if (enemy.hp <= 0) {
      this.handleEnemyDeath(enemy);
    }
  }

  private handleEnemyDeath(enemy: RuntimeEnemy): void {
    enemy.state = 'dead';
    enemy.respawnTimer = enemy.archetype.isBoss ? 240 : 65;
    enemy.entity.group.visible = false;

    const goldDrop =
      enemy.goldMin +
      Math.floor(Math.random() * (enemy.goldMax - enemy.goldMin + 1));
    this.player.gold += goldDrop;
    const expRes = grantExp(this.player, enemy.expReward);

    const zone = getZoneByPosition(enemy.x, enemy.z);
    recordBestiaryKill(this.player, enemy.archetype.id, zone.name);

    const lootNames: string[] = [`+${enemy.expReward} EXP`, `+${goldDrop} Emas`];
    for (const drop of enemy.archetype.lootTable) {
      if (Math.random() <= drop.chance) {
        const qty = drop.min + Math.floor(Math.random() * (drop.max - drop.min + 1));
        addItemToInventory(this.player, drop.itemId, qty);
        lootNames.push(`${qty}× ${getItemDef(drop.itemId).name}`);
      }
    }

    this.callbacks.onToast(
      `Mengalahkan ${enemy.archetype.name} (Lv.${enemy.level}): ${lootNames.join(', ')}`,
      enemy.archetype.isBoss ? 'success' : 'info',
    );

    if (expRes.leveledUp) {
      this.audio.playLevelUp();
      this.callbacks.onToast(
        `NAIK LEVEL! Kini Level ${expRes.newLevel} (+3 Poin Atribut, +1 Poin Skill)`,
        'success',
      );
    }

    const qNotes = [
      ...updateQuestProgress(this.player, {
        kind: 'kill',
        archetypeId: enemy.archetype.id,
        zoneId: zone.id,
      }),
      ...updateQuestProgress(this.player, { kind: 'collect' }),
    ];
    qNotes.forEach((m) => this.callbacks.onToast(m, 'success'));
    this.callbacks.onPlayerSync({ ...this.player });
  }

  // =========================================================================
  // ENTITY SPAWNING (NPCS + CONCENTRIC ENEMIES & 3 WORLD BOSSES)
  // =========================================================================

  private spawnAllNpcs(): void {
    const castShadow = this.settings.graphicsQuality !== 'mobile';
    for (const def of NPCS) {
      const entity = createNpcModel(def, castShadow);
      const y = getTerrainHeight(def.x, def.z);
      entity.group.position.set(def.x, y, def.z);
      entity.group.rotation.y = def.facing;
      this.scene.add(entity.group);
      this.npcs.push({
        def,
        entity,
        x: def.x,
        z: def.z,
        homeX: def.x,
        homeZ: def.z,
        targetX: def.x,
        targetZ: def.z,
        waitTimer: 2 + Math.random() * 4,
        walkPhase: Math.random() * 6,
      });
    }
  }

  private spawnAllEnemies(): void {
    const castShadow = this.settings.graphicsQuality !== 'mobile';
    const rng = seededRand(887766);

    const addEnemyInstance = (archId: string, x: number, z: number, idx: number) => {
      const arch = ENEMY_ARCHETYPES[archId];
      const scaled = computeScaledEnemyStats(arch, getDistanceFromCenter(x, z));
      const entity = createEnemyModel(arch, castShadow);
      const y = getTerrainHeight(x, z);
      entity.group.position.set(x, y, z);
      this.scene.add(entity.group);
      this.enemies.push({
        id: `enemy_${archId}_${idx}`,
        archetype: arch,
        entity,
        x,
        y,
        z,
        homeX: x,
        homeZ: z,
        yaw: rng() * Math.PI * 2,
        level: scaled.level,
        hp: scaled.maxHp,
        maxHp: scaled.maxHp,
        attack: scaled.attack,
        defense: scaled.defense,
        expReward: scaled.expReward,
        goldMin: scaled.goldMin,
        goldMax: scaled.goldMax,
        state: 'idle',
        stateTimer: 1 + rng() * 3,
        respawnTimer: 0,
        walkPhase: rng() * 6,
        hitFlash: 0,
        burnTimer: 0,
        slowTimer: 0,
        riposteWindow: 0,
      });
    };

    const spawnRing = (
      archPool: string[],
      count: number,
      minR: number,
      maxR: number,
    ) => {
      let placed = 0;
      let tries = 0;
      while (placed < count && tries < count * 10) {
        tries += 1;
        const a = rng() * Math.PI * 2;
        const r = minR + rng() * (maxR - minR);
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        // Keep villages and Boss arenas clean of random mob clutter
        let nearSafeHub = false;
        for (const lm of LANDMARKS) {
          if (Math.hypot(x - lm.x, z - lm.z) < 42) {
            nearSafeHub = true;
            break;
          }
        }
        if (nearSafeHub) continue;
        const archId = archPool[placed % archPool.length];
        addEnemyInstance(archId, x, z, placed);
        placed += 1;
      }
    };

    // Zone 1: Outskirts (Lv 1–3)
    spawnRing(['young_wolf', 'bandit_scout'], 12, 108, 178);
    // Zone 2: Around the 4 Villages (Lv 4–8)
    spawnRing(['wild_boar', 'gray_wolf', 'highway_bandit', 'goblin_raider'], 18, 195, 302);
    // Zone 3: Deep Wilds (Lv 9–16)
    spawnRing(['shadow_wolf', 'bandit_chief', 'stone_golem', 'cursed_knight'], 18, 318, 434);
    // Zone 4: Blighted Lands (Lv 17–25)
    spawnRing(['ashen_stalker', 'corrupted_warden'], 14, 448, 545);

    // Three Iconic World Bosses at Outer Landmarks
    addEnemyInstance('boss_fenrir', 472, 28, 1);
    addEnemyInstance('boss_obsidian_golem', -475, -24, 2);
    addEnemyInstance('boss_malakor', 0, -512, 3);
  }

  // =========================================================================
  // MAIN SIMULATION & RENDER LOOP
  // =========================================================================

  private loop = (nowMs: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;
    this.elapsed += dt;

    if (this.isMenuMode) {
      // Cinematic Title Orbit around Pusat Kota Aethergard
      const orbitA = this.elapsed * 0.085;
      const camPos = new THREE.Vector3(Math.cos(orbitA) * 58, 22, Math.sin(orbitA) * 58);
      this.camera.position.copy(camPos);
      this.camera.lookAt(0, 6, -10);
      const { isNight } = this.skyWeather.update(
        dt,
        this.elapsed,
        new THREE.Vector3(0, 0, 0),
        9.2,
        getZoneByPosition(0, 0),
        'clear',
      );
      this.world.updateAnimations(dt, this.elapsed, isNight);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (!this.isPausedByModal) {
      this.updateGameplay(dt);
      this.renderer.render(this.scene, this.camera);
    }
  };

  private updateGameplay(dt: number): void {
    // 1. Advance World Clock (1 real second = 2.2 in-game minutes -> ~11 min full day-night cycle)
    this.player.worldTimeHours += (dt * 2.2) / 60;
    if (this.player.worldTimeHours >= 24) {
      this.player.worldTimeHours -= 24;
      this.player.dayCount += 1;
    }

    // 2. Player Movement (Keyboard + Touch Joystick Unified)
    const derived = computeDerivedStats(this.player);
    let moveForward = 0;
    let moveRight = 0;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;

    if (Math.abs(this.touchMoveX) > 0.05 || Math.abs(this.touchMoveY) > 0.05) {
      moveRight += this.touchMoveX;
      moveForward += this.touchMoveY;
    }

    const inputLen = Math.hypot(moveForward, moveRight);
    const isMoving = inputLen > 0.08;
    const wantsSprint =
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint) &&
      !this.player.isStealth &&
      !this.isBlocking &&
      this.player.survival.stamina > 3;
    const isSprinting = isMoving && wantsSprint;

    if (isMoving) {
      const normF = moveForward / Math.max(1, inputLen);
      const normR = moveRight / Math.max(1, inputLen);

      const sinY = Math.sin(this.player.yaw);
      const cosY = Math.cos(this.player.yaw);
      // Forward vector in Three.js standard yaw: (-sinY, -cosY)
      const dirX = -sinY * normF + cosY * normR;
      const dirZ = -cosY * normF - sinY * normR;

      let speed = derived.moveSpeed;
      if (this.player.isMounted) speed *= isSprinting ? 2.25 : 1.72;
      else if (this.player.isStealth) speed *= 0.56;
      else if (this.isBlocking) speed *= 0.6;
      else if (isSprinting) speed *= 1.56;

      this.movePlayerWithCollision(dirX * speed * dt, dirZ * speed * dt);

      // Adaptive Footsteps Audio
      this.footstepAccum += dt * (isSprinting ? 2.5 : this.player.isMounted ? 2.9 : 1.85);
      if (this.footstepAccum >= 1 && this.isGrounded) {
        this.footstepAccum = 0;
        const onStone = getDistanceFromCenter(this.player.x, this.player.z) < 95;
        this.audio.playFootstep(onStone, this.player.isMounted);
      }
    }

    // Vertical Gravity & Terrain Snapping (including wooden bridge over outskirts river!)
    let groundY = getTerrainHeight(this.player.x, this.player.z);
    if (Math.abs(this.player.x) < 5.2 && this.player.z > 136 && this.player.z < 160) {
      groundY = Math.max(groundY, 0.45);
    }

    this.velY -= 21 * dt;
    this.player.y += this.velY * dt;
    if (this.player.y <= groundY) {
      this.player.y = groundY;
      this.velY = 0;
      this.isGrounded = true;
    }

    // 3. Zone Discovery & Survival Tick
    const zone = getZoneByPosition(this.player.x, this.player.z);
    if (!this.player.discoveredZones.includes(zone.id)) {
      this.player.discoveredZones.push(zone.id);
      this.callbacks.onToast(`Memasuki wilayah baru: ${zone.name}`, 'info');
      const notes = updateQuestProgress(this.player, { kind: 'visit', zoneId: zone.id });
      notes.forEach((m) => this.callbacks.onToast(m, 'success'));
    }

    const nearCampfire = this.world.campfires.some(
      (c) => Math.hypot(c.x - this.player.x, c.z - this.player.z) < 7.5,
    );
    const nearWayshrine = this.world.wayshrines.some(
      (w) => Math.hypot(w.x - this.player.x, w.z - this.player.z) < 9,
    );

    const survivalRes = tickSurvival(this.player, {
      dt,
      isSprinting,
      isMoving,
      isBlocking: this.isBlocking,
      nearCampfire,
      nearWayshrine,
      inSafeCity: zone.id === 'city_center',
    });

    if (survivalRes.died) {
      const { goldLost } = recoverFromDefeat(this.player);
      this.audio.playHurt();
      this.callbacks.onToast(
        `Kamu pingsan dan diselamatkan ke Pusat Kota Aethergard (-${goldLost} Emas).`,
        'danger',
      );
      this.syncRig();
      this.callbacks.onPlayerSync({ ...this.player });
    }

    // 4. Timers (Attack, Charge, Block, Shake, Flash)
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.comboResetTimer = Math.max(0, this.comboResetTimer - dt);
    if (this.comboResetTimer <= 0) this.comboStep = 0;
    if (this.isChargingAttack) this.chargeElapsed = Math.min(1.0, this.chargeElapsed + dt);
    if (this.isBlocking) this.blockElapsed += dt;
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.cameraShake = Math.max(0, this.cameraShake - dt * 1.4);
    this.damageFlashTimer = Math.max(0, this.damageFlashTimer - dt);
    this.parryFlashTimer = Math.max(0, this.parryFlashTimer - dt);

    // 5. Update Camera First-Person Transform
    const eyeHeight = this.player.isMounted
      ? 2.48
      : this.player.isStealth
        ? 1.15
        : 1.72;
    const shakeX = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake * 0.2 : 0;
    const shakeY = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake * 0.2 : 0;

    this.camera.position.set(
      this.player.x + shakeX,
      this.player.y + eyeHeight + shakeY,
      this.player.z,
    );
    this.camera.rotation.set(this.player.pitch, this.player.yaw, 0, 'YXZ');

    // 6. Update Sky/Weather, World Animations, First-Person Rig, NPCs & Enemies
    const { isNight } = this.skyWeather.update(
      dt,
      this.elapsed,
      this.camera.position,
      this.player.worldTimeHours,
      zone,
      this.player.weather,
      (nextW) => {
        this.player.weather = nextW;
      },
      () => this.audio.playThunder(),
    );

    this.world.updateAnimations(dt, this.elapsed, isNight);
    this.fpRig.update(
      dt,
      this.elapsed,
      isMoving,
      isSprinting,
      this.isBlocking,
      this.isChargingAttack ? Math.min(1, this.chargeElapsed / 0.5) : 0,
      this.player.torchLit,
      this.player.isMounted,
    );

    this.updateNpcs(dt);
    const { stealthDetected, nearbyBoss } = this.updateEnemies(dt);
    this.scanInteractables();
    this.updateFloatingTexts(dt);

    // 7. Auto-Save every 45 seconds
    this.autosaveAccum += dt;
    if (this.autosaveAccum >= 45) {
      this.autosaveAccum = 0;
      saveGameToSlot('autosave', this.player, this.settings);
    }

    // 8. Throttled HUD & React State Sync (~18 Hz HUD, ~5 Hz player state)
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.055) {
      this.hudEmitAccum = 0;
      this.emitHudSnapshot(zone, stealthDetected, nearbyBoss);
    }

    this.playerSyncAccum += dt;
    if (this.playerSyncAccum >= 0.22) {
      this.playerSyncAccum = 0;
      this.callbacks.onPlayerSync({ ...this.player });
    }
  }

  private movePlayerWithCollision(dx: number, dz: number): void {
    let nx = this.player.x + dx;
    let nz = this.player.z + dz;

    // World boundary clamp
    const distFromOrigin = Math.hypot(nx, nz);
    if (distFromOrigin > WORLD_RADIUS - 12) {
      const scale = (WORLD_RADIUS - 12) / distFromOrigin;
      nx *= scale;
      nz *= scale;
    }

    // Resolve smooth sliding circle collisions
    const playerRadius = 0.65;
    for (const c of this.world.colliders) {
      const vx = nx - c.x;
      const vz = nz - c.z;
      const minDist = c.radius + playerRadius;
      const dSq = vx * vx + vz * vz;
      if (dSq < minDist * minDist && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        nx = c.x + (vx / d) * minDist;
        nz = c.z + (vz / d) * minDist;
      }
    }

    this.player.x = nx;
    this.player.z = nz;
  }

  private updateNpcs(dt: number): void {
    for (const npc of this.npcs) {
      const distPlayer = Math.hypot(npc.x - this.player.x, npc.z - this.player.z);
      if (distPlayer > 120) {
        npc.entity.group.visible = false;
        continue;
      }
      npc.entity.group.visible = true;

      // Floating diamond rotation
      const marker = npc.entity.group.getObjectByName('serviceMarker');
      if (marker) {
        marker.rotation.y += dt * 1.6;
        marker.position.y = 2.58 + Math.sin(this.elapsed * 3) * 0.08;
      }

      if (distPlayer < 6.5) {
        // Turn courteously toward player
        const targetYaw = Math.atan2(this.player.x - npc.x, this.player.z - npc.z);
        npc.entity.group.rotation.y = targetYaw;
        if (npc.entity.leftLeg && npc.entity.rightLeg) {
          npc.entity.leftLeg.rotation.x *= 0.85;
          npc.entity.rightLeg.rotation.x *= 0.85;
        }
        continue;
      }

      // Gentle local patrol for living city/village feel
      const distTarget = Math.hypot(npc.targetX - npc.x, npc.targetZ - npc.z);
      if (distTarget > 0.4) {
        const vx = (npc.targetX - npc.x) / distTarget;
        const vz = (npc.targetZ - npc.z) / distTarget;
        npc.x += vx * 1.45 * dt;
        npc.z += vz * 1.45 * dt;
        npc.entity.group.position.set(npc.x, getTerrainHeight(npc.x, npc.z), npc.z);
        npc.entity.group.rotation.y = Math.atan2(vx, vz);
        npc.walkPhase += dt * 5.2;
        if (npc.entity.leftLeg && npc.entity.rightLeg) {
          npc.entity.leftLeg.rotation.x = Math.sin(npc.walkPhase) * 0.45;
          npc.entity.rightLeg.rotation.x = -Math.sin(npc.walkPhase) * 0.45;
        }
      } else {
        npc.waitTimer -= dt;
        if (npc.waitTimer <= 0 && npc.def.patrolRadius > 0) {
          npc.waitTimer = 3.5 + Math.random() * 5;
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * npc.def.patrolRadius;
          npc.targetX = npc.homeX + Math.cos(a) * r;
          npc.targetZ = npc.homeZ + Math.sin(a) * r;
        }
      }
    }
  }

  private updateEnemies(dt: number): {
    stealthDetected: boolean;
    nearbyBoss: HudSnapshot['nearbyBoss'];
  } {
    let stealthDetected = false;
    let nearbyBoss: HudSnapshot['nearbyBoss'] = null;

    for (const enemy of this.enemies) {
      if (enemy.state === 'dead') {
        enemy.respawnTimer -= dt;
        if (enemy.respawnTimer <= 0) {
          const distP = Math.hypot(enemy.homeX - this.player.x, enemy.homeZ - this.player.z);
          if (distP > 42) {
            enemy.x = enemy.homeX;
            enemy.z = enemy.homeZ;
            enemy.y = getTerrainHeight(enemy.x, enemy.z);
            enemy.hp = enemy.maxHp;
            enemy.state = 'idle';
            enemy.burnTimer = 0;
            enemy.slowTimer = 0;
            enemy.entity.group.position.set(enemy.x, enemy.y, enemy.z);
            enemy.entity.group.visible = true;
          }
        }
        continue;
      }

      const distToPlayer = Math.hypot(enemy.x - this.player.x, enemy.z - this.player.z);
      if (distToPlayer > 145) {
        enemy.entity.group.visible = false;
        continue;
      }
      enemy.entity.group.visible = true;

      // Burn DoT from Fire Rune / Nova
      if (enemy.burnTimer > 0) {
        enemy.burnTimer -= dt;
        enemy.hp = Math.max(0, enemy.hp - 12 * dt);
        if (enemy.hp <= 0) {
          this.handleEnemyDeath(enemy);
          continue;
        }
      }
      if (enemy.slowTimer > 0) enemy.slowTimer -= dt;
      if (enemy.riposteWindow > 0) enemy.riposteWindow = Math.max(0, enemy.riposteWindow - dt);

      // Hit Flash Material Tint
      if (enemy.hitFlash > 0) {
        enemy.hitFlash -= dt;
        for (const m of enemy.entity.hitFlashMats) {
          m.emissive.setHex(enemy.hitFlash > 0 ? 0xaa2420 : 0x000000);
          m.emissiveIntensity = enemy.hitFlash > 0 ? 0.85 : 0;
        }
      }

      // Boss HUD Bar detection
      if (enemy.archetype.isBoss && distToPlayer < 45) {
        nearbyBoss = {
          name: enemy.archetype.name,
          title: enemy.archetype.title ?? 'World Boss',
          hp: Math.ceil(enemy.hp),
          maxHp: enemy.maxHp,
          level: enemy.level,
        };
      }

      // Update floating 3D HP bar for normal enemies
      if (enemy.entity.hpBarGroup && enemy.entity.hpBarFill) {
        const showBar = distToPlayer < 24 && (enemy.hp < enemy.maxHp || enemy.state !== 'idle');
        enemy.entity.hpBarGroup.visible = showBar;
        if (showBar) {
          enemy.entity.hpBarGroup.lookAt(this.camera.position);
          const ratio = Math.max(0.001, enemy.hp / enemy.maxHp);
          enemy.entity.hpBarFill.scale.x = ratio;
          enemy.entity.hpBarFill.position.x = -(1 - ratio) * 0.545;
        }
      }

      // AI State Machine
      const aggroRadius = this.player.isStealth
        ? enemy.archetype.aggroRange * 0.42
        : enemy.archetype.aggroRange;
      const distHome = Math.hypot(enemy.x - enemy.homeX, enemy.z - enemy.homeZ);
      const playerSafeInCity = getDistanceFromCenter(this.player.x, this.player.z) < 92;

      if (enemy.state === 'stagger') {
        enemy.stateTimer -= dt;
        enemy.entity.group.rotation.z = Math.sin(this.elapsed * 22) * 0.08;
        if (enemy.stateTimer <= 0) {
          enemy.entity.group.rotation.z = 0;
          enemy.state = 'chase';
        }
        continue;
      }

      if (enemy.state === 'idle') {
        if (!playerSafeInCity && distToPlayer < aggroRadius) {
          enemy.state = 'chase';
        } else {
          // Gentle ambient roam around home point
          enemy.stateTimer -= dt;
          if (enemy.stateTimer <= 0) {
            enemy.stateTimer = 2.5 + Math.random() * 4;
            enemy.yaw += (Math.random() - 0.5) * 2.2;
          }
          if (distHome < 12) {
            enemy.x += Math.sin(enemy.yaw) * 1.1 * dt;
            enemy.z += Math.cos(enemy.yaw) * 1.1 * dt;
            enemy.y = getTerrainHeight(enemy.x, enemy.z);
          }
        }
      } else if (enemy.state === 'chase') {
        stealthDetected = true;
        if (playerSafeInCity || distToPlayer > enemy.archetype.aggroRange * 2.2 || distHome > 68) {
          // Leash back to home
          const hx = enemy.homeX - enemy.x;
          const hz = enemy.homeZ - enemy.z;
          const hd = Math.hypot(hx, hz);
          if (hd < 2) {
            enemy.state = 'idle';
          } else {
            enemy.x += (hx / hd) * enemy.archetype.speed * dt;
            enemy.z += (hz / hd) * enemy.archetype.speed * dt;
            enemy.yaw = Math.atan2(hx, hz);
          }
        } else {
          const dx = this.player.x - enemy.x;
          const dz = this.player.z - enemy.z;
          enemy.yaw = Math.atan2(dx, dz);

          if (distToPlayer <= enemy.archetype.attackRange) {
            enemy.state = 'windup';
            enemy.stateTimer = enemy.archetype.isBoss ? 0.58 : 0.46; // Telegraphed for Perfect Parry!
          } else {
            const spd = enemy.archetype.speed * (enemy.slowTimer > 0 ? 0.65 : 1.0);
            const nextX = enemy.x + (dx / Math.max(0.01, distToPlayer)) * spd * dt;
            const nextZ = enemy.z + (dz / Math.max(0.01, distToPlayer)) * spd * dt;
            // Monsters respect city fortress wall perimeter
            if (getDistanceFromCenter(nextX, nextZ) > 93) {
              enemy.x = nextX;
              enemy.z = nextZ;
            }
          }
        }
        enemy.walkPhase += dt * 8.5;
      } else if (enemy.state === 'windup') {
        stealthDetected = true;
        enemy.stateTimer -= dt;
        // Raise arm/head as clear attack telegraph
        if (enemy.entity.rightArm) enemy.entity.rightArm.rotation.x = -1.65;
        if (enemy.stateTimer <= 0) {
          // Execute Attack Strike
          if (distToPlayer <= enemy.archetype.attackRange + 0.85) {
            const incoming = calculateIncomingEnemyDamage(
              this.player,
              enemy.attack,
              enemy.level,
              {
                isBlocking: this.isBlocking,
                blockElapsedSec: this.blockElapsed,
                isInvulnerable: this.invulnTimer > 0,
              },
            );

            this.player.survival.stamina = Math.max(
              0,
              this.player.survival.stamina - incoming.staminaSpent,
            );

            if (incoming.parried) {
              this.audio.playParry();
              this.parryFlashTimer = 0.35;
              enemy.state = 'stagger';
              enemy.stateTimer = 2.0;
              enemy.riposteWindow = 2.0;
              this.spawnFloatingText(
                'PARRY SEMPURNA!',
                enemy.x,
                enemy.y + 2.3 * enemy.archetype.scale,
                enemy.z,
                '#f5dc8c',
                1.2,
              );
              continue;
            } else if (incoming.damageTaken > 0) {
              this.player.survival.hp = Math.max(
                0,
                this.player.survival.hp - incoming.damageTaken,
              );
              if (incoming.blocked) {
                this.audio.playBlock();
              } else {
                this.audio.playHurt();
                this.damageFlashTimer = 0.28;
                this.cameraShake = 0.22;
                // Chance to inflict enemy status effect if unblocked
                if (enemy.archetype.statusOnHit && Math.random() < 0.32) {
                  const st = enemy.archetype.statusOnHit;
                  applyStatusEffect(this.player, {
                    id: st,
                    label: st === 'poison' ? 'Racun' : st === 'burn' ? 'Terbakar' : 'Berdarah',
                    kind: 'negative',
                    remaining: 6,
                  });
                }
              }
            }
          }
          enemy.state = 'recover';
          enemy.stateTimer = enemy.archetype.isBoss ? 0.72 : 0.88;
        }
      } else if (enemy.state === 'recover') {
        stealthDetected = true;
        enemy.stateTimer -= dt;
        if (enemy.entity.rightArm) enemy.entity.rightArm.rotation.x = 0.55;
        if (enemy.stateTimer <= 0) {
          if (enemy.entity.rightArm) enemy.entity.rightArm.rotation.x = 0;
          enemy.state = 'chase';
        }
      }

      enemy.y = getTerrainHeight(enemy.x, enemy.z);
      enemy.entity.group.position.set(enemy.x, enemy.y, enemy.z);
      enemy.entity.group.rotation.y = enemy.yaw;

      if (enemy.entity.leftLeg && enemy.entity.rightLeg) {
        const swing = enemy.state === 'chase' ? Math.sin(enemy.walkPhase) * 0.6 : 0;
        enemy.entity.leftLeg.rotation.x = swing;
        enemy.entity.rightLeg.rotation.x = -swing;
      }
    }

    return { stealthDetected, nearbyBoss };
  }

  private scanInteractables(): void {
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();

    let best: InteractPromptData | null = null;
    let bestScore = Infinity;

    const consider = (
      kind: InteractPromptData['kind'],
      id: string,
      title: string,
      subtitle: string,
      tx: number,
      tz: number,
      maxDist: number,
    ) => {
      const dx = tx - this.player.x;
      const dz = tz - this.player.z;
      const dist = Math.hypot(dx, dz);
      if (dist > maxDist) return;
      const dot = (dx * forward.x + dz * forward.z) / Math.max(0.01, dist);
      if (dot < 0.25 && dist > 2.2) return;
      const score = dist - dot * 1.4;
      if (score < bestScore) {
        bestScore = score;
        best = { kind, id, title, subtitle, distance: dist };
      }
    };

    for (const npc of this.npcs) {
      consider('npc', npc.def.id, npc.def.name, npc.def.role, npc.x, npc.z, 4.4);
    }
    for (const chest of this.world.chests) {
      if (!chest.opened) {
        consider('chest', chest.id, chest.name, 'Buka Peti Harta Karun', chest.x, chest.z, 3.8);
      }
    }
    for (const res of this.world.resources) {
      if (res.available) {
        consider('resource', res.id, res.name, `${res.actionLabel} Sumber Daya`, res.x, res.z, 3.9);
      }
    }
    for (const cf of this.world.campfires) {
      consider('campfire', cf.id, cf.name, 'Masak Makanan & Hangatkan Diri', cf.x, cf.z, 4.2);
    }
    for (const ws of this.world.wayshrines) {
      const unlocked = this.player.discoveredWayshrines.includes(ws.id);
      consider(
        'wayshrine',
        ws.id,
        ws.name,
        unlocked ? 'Kuil Aether — Pulihkan Mana & Fast Travel' : 'Aktifkan Kuil Aether',
        ws.x,
        ws.z,
        5.0,
      );
    }
    for (const anvil of this.world.anvils) {
      consider('anvil', anvil.id, 'Paron Penempaan', 'Perkuat Senjata & Armor (+0..+10)', anvil.x, anvil.z, 3.8);
    }

    this.currentPrompt = best;
  }

  private spawnFloatingText(
    text: string,
    x: number,
    y: number,
    z: number,
    color: string,
    scale = 1,
  ): void {
    this.floatingTexts.push({
      id: this.floatIdCounter++,
      text,
      x: 50,
      y: 50,
      color,
      scale,
      life: 0.95,
      worldPos: new THREE.Vector3(x, y, z),
    });
  }

  private updateFloatingTexts(dt: number): void {
    const v = new THREE.Vector3();
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.worldPos.y += dt * 1.15;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      v.copy(ft.worldPos).project(this.camera);
      ft.x = (v.x * 0.5 + 0.5) * 100;
      ft.y = (-v.y * 0.5 + 0.5) * 100;
      if (v.z > 1) ft.x = -999; // behind camera
    }
  }

  private emitHudSnapshot(
    zone: ReturnType<typeof getZoneByPosition>,
    stealthDetected: boolean,
    nearbyBoss: HudSnapshot['nearbyBoss'],
  ): void {
    const headingDeg = (((-this.player.yaw * 180) / Math.PI) % 360 + 360) % 360;
    const subAreaName = getSpecificSubAreaName(this.player.x, this.player.z);

    // Check if reticle points toward a close enemy
    let crosshairTarget: HudSnapshot['crosshairTarget'] = this.currentPrompt ? 'interact' : 'none';
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const dx = e.x - this.player.x;
      const dz = e.z - this.player.z;
      const d = Math.hypot(dx, dz);
      if (d < 8 && (dx * forward.x + dz * forward.z) / Math.max(0.01, d) > 0.85) {
        crosshairTarget = 'enemy';
        break;
      }
    }

    const minimapEnemies = this.enemies
      .filter((e) => e.state !== 'dead' && Math.hypot(e.x - this.player.x, e.z - this.player.z) < 88)
      .map((e) => ({ x: e.x, z: e.z, isBoss: Boolean(e.archetype.isBoss) }));

    const minimapNpcs = this.npcs
      .filter((n) => Math.hypot(n.x - this.player.x, n.z - this.player.z) < 88)
      .map((n) => ({ x: n.x, z: n.z, special: n.def.service !== 'none' }));

    this.callbacks.onHudUpdate({
      zone: { ...zone, name: subAreaName },
      distanceFromCenter: Math.round(getDistanceFromCenter(this.player.x, this.player.z)),
      headingDeg,
      stealthState: !this.player.isStealth
        ? 'off'
        : stealthDetected
          ? 'detected'
          : 'hidden',
      chargeRatio: this.isChargingAttack ? Math.min(1, this.chargeElapsed / 0.45) : 0,
      isBlocking: this.isBlocking,
      pointerLocked: this.pointerLocked,
      interactPrompt: this.currentPrompt,
      nearbyBoss,
      crosshairTarget,
      minimapEntities: {
        enemies: minimapEnemies,
        npcs: minimapNpcs,
      },
      damageFlash: this.damageFlashTimer > 0,
      parryFlash: this.parryFlashTimer > 0,
      floatingTexts: this.floatingTexts.map(({ worldPos: _wp, ...rest }) => rest),
    });
  }

  // =========================================================================
  // DOM INPUT HANDLERS (DESKTOP KEYBOARD & MOUSE)
  // =========================================================================

  private handleResize(): void {
    const w = this.host.clientWidth || window.innerWidth;
    const h = Math.max(1, this.host.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private handlePointerLockChange(): void {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.pointerLocked || this.isMenuMode || this.isPausedByModal) return;
    this.addLookDelta(e.movementX, e.movementY, false);
  }

  private handleMouseDown(e: MouseEvent): void {
    this.audio.unlock();
    if (this.isMenuMode || this.isPausedByModal) return;

    // On desktop, clicking the 3D canvas acquires Pointer Lock if not yet locked
    if (!this.pointerLocked && !('ontouchstart' in window)) {
      this.requestPointerLock();
      return;
    }

    if (e.button === 0) {
      this.startAttackCharge();
    } else if (e.button === 2) {
      this.setBlocking(true);
    }
  }

  private handleMouseUp(e: MouseEvent): void {
    if (e.button === 0) {
      this.releaseAttack();
    } else if (e.button === 2) {
      this.setBlocking(false);
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.isMenuMode) return;
    this.audio.unlock();

    // Global Modal Shortcuts
    if (e.code === 'Escape') {
      this.callbacks.onShortcutModal('pause');
      return;
    }
    if (e.code === 'KeyI') {
      this.callbacks.onShortcutModal('inventory');
      return;
    }
    if (e.code === 'KeyK') {
      this.callbacks.onShortcutModal('character');
      return;
    }
    if (e.code === 'KeyJ' || e.code === 'KeyB') {
      this.callbacks.onShortcutModal('quests');
      return;
    }
    if (e.code === 'KeyM') {
      this.callbacks.onShortcutModal('map');
      return;
    }

    if (this.isPausedByModal) return;
    this.keys.add(e.code);

    if (e.code === 'Space') this.triggerJump();
    else if (e.code === 'KeyE') this.triggerInteract();
    else if (e.code === 'KeyC' || e.code === 'ControlLeft') this.toggleStealth();
    else if (e.code === 'KeyT') this.toggleTorch();
    else if (e.code === 'KeyF') this.toggleHorse();
    else if (e.code === 'KeyQ') this.quickUsePotion('hp');
    else if (e.code === 'KeyR') this.quickUsePotion('mana');
    else if (e.code === 'Digit1') this.castSkillSlot(0);
    else if (e.code === 'Digit2') this.castSkillSlot(1);
    else if (e.code === 'Digit3') this.castSkillSlot(2);
    else if (e.code === 'Digit4') this.castSkillSlot(3);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('mousemove', this.boundMouseMove);
    this.renderer.domElement.removeEventListener('mousedown', this.boundMouseDown);
    window.removeEventListener('mouseup', this.boundMouseUp);
    this.renderer.domElement.removeEventListener('contextmenu', this.boundContextMenu);
    document.removeEventListener('pointerlockchange', this.boundPointerLockChange);
    this.releasePointerLock();
    this.skyWeather.dispose();
    this.materials.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
