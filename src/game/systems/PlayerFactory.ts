import { QUESTS } from '../data/quests';
import type { ActiveQuestState, GameSettings, InventoryItem, PlayerState } from '../types';

let uidCounter = 1;

export function createItemUid(prefix = 'itm'): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter.toString(36)}`;
}

export function createDefaultSettings(): GameSettings {
  const isTouchCapable =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  const isCompact =
    typeof window !== 'undefined' &&
    Math.min(window.innerWidth, window.innerHeight) < 620;

  return {
    controlMode: 'auto',
    graphicsQuality: isTouchCapable && isCompact ? 'mobile' : 'high',
    mouseSensitivity: 1.0,
    touchSensitivity: 1.15,
    masterVolume: 0.65,
    muted: false,
  };
}

export function createInitialPlayerState(): PlayerState {
  const starterWeapon: InventoryItem = {
    uid: 'starter_weapon',
    itemId: 'rusty_sword',
    quantity: 1,
    upgradeLevel: 0,
  };
  const starterShield: InventoryItem = {
    uid: 'starter_shield',
    itemId: 'wooden_shield',
    quantity: 1,
    upgradeLevel: 0,
  };
  const starterChest: InventoryItem = {
    uid: 'starter_chest',
    itemId: 'leather_jerkin',
    quantity: 1,
    upgradeLevel: 0,
  };
  const starterBoots: InventoryItem = {
    uid: 'starter_boots',
    itemId: 'leather_boots',
    quantity: 1,
    upgradeLevel: 0,
  };

  const firstQuestDef = QUESTS.main_1_city;
  const firstQuest: ActiveQuestState = {
    questId: firstQuestDef.id,
    status: 'active',
    objectives: firstQuestDef.objectives.map((o) => ({ ...o, current: 0 })),
  };

  return {
    name: 'Ksatria Aethergard',
    x: 0,
    y: 0,
    z: 36, // Starts in southern plaza of Pusat Kota facing the Fountain & Citadel
    yaw: 0,
    pitch: 0,
    level: 1,
    exp: 0,
    expToNext: 100,
    statPoints: 2,
    skillPoints: 1,
    gold: 165,
    reputation: 0,
    attributes: {
      str: 6,
      vit: 6,
      agi: 5,
      int: 5,
      end: 6,
    },
    survival: {
      hp: 150,
      maxHp: 150,
      hunger: 88,
      maxHunger: 100,
      stamina: 115,
      maxStamina: 115,
      mana: 80,
      maxMana: 80,
    },
    equipment: {
      weapon: starterWeapon.uid,
      shield: starterShield.uid,
      helmet: null,
      chest: starterChest.uid,
      boots: starterBoots.uid,
    },
    inventory: [
      starterWeapon,
      starterShield,
      starterChest,
      starterBoots,
      { uid: 'init_bread', itemId: 'wheat_bread', quantity: 3, upgradeLevel: 0 },
      { uid: 'init_apple', itemId: 'apple', quantity: 3, upgradeLevel: 0 },
      { uid: 'init_hp', itemId: 'hp_potion_small', quantity: 3, upgradeLevel: 0 },
      { uid: 'init_mp', itemId: 'mana_potion_small', quantity: 2, upgradeLevel: 0 },
      { uid: 'init_iron', itemId: 'iron_ore', quantity: 3, upgradeLevel: 0 },
    ],
    skillLevels: {
      aether_slash: 1,
      whirlwind: 1,
      shield_bash: 1,
      aether_mend: 1,
      phantom_dash: 0,
      aether_nova: 0,
    },
    equippedSkills: ['aether_slash', 'whirlwind', 'shield_bash', 'aether_mend'],
    skillCooldowns: {},
    statusEffects: [
      { id: 'well_fed', label: 'Kenyang', kind: 'positive', remaining: 90 },
    ],
    quests: {
      [firstQuest.questId]: firstQuest,
    },
    trackedQuestId: firstQuest.questId,
    discoveredWayshrines: ['wayshrine_city'],
    discoveredZones: ['city_center'],
    openedChests: [],
    bestiary: {},
    ownsHorse: false,
    isMounted: false,
    torchLit: false,
    isStealth: false,
    worldTimeHours: 8.5, // Crisp golden morning in Aethergard
    dayCount: 1,
    weather: 'clear',
  };
}
