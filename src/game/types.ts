export type ItemCategory =
  | 'weapon'
  | 'shield'
  | 'helmet'
  | 'chest'
  | 'boots'
  | 'food'
  | 'potion'
  | 'material'
  | 'rune';

export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type EquipmentSlotKey = 'weapon' | 'shield' | 'helmet' | 'chest' | 'boots';

export type RuneElement = 'fire' | 'frost' | 'lightning' | 'vampiric';

export type WeatherType = 'clear' | 'fog' | 'rain' | 'storm';

export type GraphicsQuality = 'high' | 'medium' | 'mobile';

export type ControlMode = 'auto' | 'desktop' | 'touch';

export type ZoneId =
  | 'city_center'
  | 'outskirts'
  | 'villages'
  | 'deep_wilds'
  | 'blighted_lands';

export type ActiveModal =
  | 'none'
  | 'dialogue'
  | 'blacksmith'
  | 'shop'
  | 'crafting'
  | 'inventory'
  | 'character'
  | 'quests'
  | 'map'
  | 'pause';

export interface ItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  rarity: ItemRarity;
  price: number;
  description: string;
  stackable: boolean;
  // Combat & Equipment Stats
  attack?: number;
  defense?: number;
  maxHpBonus?: number;
  maxManaBonus?: number;
  staminaRegenBonus?: number;
  moveSpeedBonus?: number;
  critChanceBonus?: number;
  blockMitigation?: number; // 0..0.85 for shields
  weaponStyle?: 'sword' | 'axe' | 'spear' | 'aether_blade';
  weaponColor?: number;
  // Consumable Effects
  healHp?: number;
  restoreHunger?: number;
  restoreStamina?: number;
  restoreMana?: number;
  cureStatuses?: boolean;
  wellFedDuration?: number;
  // Rune Properties
  runeElement?: RuneElement;
  runeBonusDamage?: number;
}

export interface InventoryItem {
  uid: string;
  itemId: string;
  quantity: number;
  upgradeLevel: number; // 0..10 for weapons/armor/shields
  runeId?: string; // attached rune item id for weapons
}

export interface Attributes {
  str: number; // Kekuatan — serangan fisik
  vit: number; // Vitalitas — Nyawa maksimal & ketahanan
  agi: number; // Kelincahan — Crit & kecepatan gerak
  int: number; // Kecerdasan — Mana maksimal & damage Skill Aether
  end: number; // Daya Tahan — Energi maksimal & pertahanan dasar
}

export interface StatusEffect {
  id: 'well_fed' | 'hungry' | 'starving' | 'warmth' | 'poison' | 'burn' | 'bleed' | 'phantom_crit';
  label: string;
  kind: 'positive' | 'warn' | 'negative';
  remaining: number; // seconds, -1 for condition-driven
}

export interface SurvivalStats {
  hp: number;
  maxHp: number;
  hunger: number; // 0..100
  maxHunger: number;
  stamina: number;
  maxStamina: number;
  mana: number;
  maxMana: number;
}

export interface SkillDef {
  id: string;
  name: string;
  shortName: string;
  description: string;
  manaCost: number;
  staminaCost: number;
  cooldown: number;
  unlockLevel: number;
  kind: 'projectile' | 'aoe_self' | 'bash' | 'heal' | 'dash' | 'nova';
  basePower: number;
  powerPerLevel: number;
  range: number;
  color: string;
}

export interface ZoneDef {
  id: ZoneId;
  name: string;
  minRadius: number;
  maxRadius: number;
  dangerLabel: string;
  dangerLevel: 'safe' | 'low' | 'med' | 'high' | 'extreme';
  levelRange: [number, number];
  fogColor: number;
  fogDensity: number;
  description: string;
}

export interface WorldLandmark {
  id: string;
  name: string;
  subtitle: string;
  kind: 'city' | 'village' | 'wayshrine' | 'boss' | 'shop' | 'camp';
  x: number;
  z: number;
  zoneId: ZoneId;
  wayshrine?: boolean;
}

export type NpcService =
  | 'none'
  | 'blacksmith'
  | 'general_shop'
  | 'armory_shop'
  | 'alchemy_shop'
  | 'inn'
  | 'guild'
  | 'stable'
  | 'village_shop';

export interface NpcDef {
  id: string;
  name: string;
  role: string;
  locationName: string;
  x: number;
  z: number;
  facing: number;
  service: NpcService;
  patrolRadius: number;
  coatColor: number;
  accentColor: number;
  hatStyle?: 'none' | 'guard' | 'farmer' | 'hood' | 'smith';
  shopInventory?: string[];
  greetings: {
    day: string;
    night: string;
    highRep?: string;
  };
  rumors: string[];
  questIds?: string[];
}

export interface EnemyArchetype {
  id: string;
  name: string;
  title?: string;
  zoneId: ZoneId;
  modelType: 'wolf' | 'bandit' | 'goblin' | 'boar' | 'golem' | 'knight' | 'wraith' | 'boss_wolf' | 'boss_golem' | 'boss_malakor';
  isBoss?: boolean;
  baseLevel: number;
  baseHp: number;
  baseAttack: number;
  baseDefense: number;
  speed: number;
  attackRange: number;
  aggroRange: number;
  expReward: number;
  goldRange: [number, number];
  statusOnHit?: 'poison' | 'burn' | 'bleed';
  weakness: string;
  description: string;
  primaryColor: number;
  accentColor: number;
  scale: number;
  lootTable: Array<{ itemId: string; chance: number; min: number; max: number }>;
}

export interface QuestObjective {
  id: string;
  description: string;
  kind: 'talk' | 'kill' | 'kill_any_zone' | 'collect' | 'upgrade' | 'visit' | 'wayshrine';
  targetId: string;
  required: number;
  current: number;
}

export interface QuestDef {
  id: string;
  title: string;
  category: 'main' | 'side' | 'bounty';
  giverNpcId: string;
  description: string;
  recommendedLevel: number;
  objectives: Omit<QuestObjective, 'current'>[];
  rewards: {
    exp: number;
    gold: number;
    reputation: number;
    items?: Array<{ itemId: string; quantity: number }>;
  };
  prerequisiteQuestId?: string;
}

export interface ActiveQuestState {
  questId: string;
  status: 'active' | 'ready_to_turn_in' | 'completed';
  objectives: QuestObjective[];
}

export interface RecipeDef {
  id: string;
  name: string;
  station: 'cooking' | 'alchemy';
  resultItemId: string;
  resultQty: number;
  ingredients: Array<{ itemId: string; quantity: number }>;
  description: string;
}

export interface BestiaryEntry {
  archetypeId: string;
  kills: number;
  firstSeenZone: string;
}

export interface GameSettings {
  controlMode: ControlMode;
  graphicsQuality: GraphicsQuality;
  mouseSensitivity: number;
  touchSensitivity: number;
  masterVolume: number;
  muted: boolean;
}

export interface PlayerState {
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  level: number;
  exp: number;
  expToNext: number;
  statPoints: number;
  skillPoints: number;
  gold: number;
  reputation: number;
  attributes: Attributes;
  survival: SurvivalStats;
  equipment: Record<EquipmentSlotKey, string | null>; // inventory item uids
  inventory: InventoryItem[];
  skillLevels: Record<string, number>; // skillId -> 1..5
  equippedSkills: [string, string, string, string];
  skillCooldowns: Record<string, number>;
  statusEffects: StatusEffect[];
  quests: Record<string, ActiveQuestState>;
  trackedQuestId: string | null;
  discoveredWayshrines: string[];
  discoveredZones: ZoneId[];
  openedChests: string[];
  bestiary: Record<string, BestiaryEntry>;
  ownsHorse: boolean;
  isMounted: boolean;
  torchLit: boolean;
  isStealth: boolean;
  worldTimeHours: number; // 0..24
  dayCount: number;
  weather: WeatherType;
}

export interface DerivedStats {
  attack: number;
  defense: number;
  critChance: number; // 0..0.75
  moveSpeed: number;
  maxHp: number;
  maxStamina: number;
  maxMana: number;
  staminaRegen: number;
  manaRegen: number;
  blockMitigation: number;
  runeElement?: RuneElement;
  runeBonusDamage: number;
  weaponUpgradeLevel: number;
}

export interface SaveSlotSummary {
  slotId: string;
  savedAt: string;
  level: number;
  zoneName: string;
  dayCount: number;
  gold: number;
}

export interface SaveData {
  version: number;
  savedAt: string;
  player: PlayerState;
  settings: GameSettings;
}

export interface InteractPromptData {
  kind: 'npc' | 'chest' | 'resource' | 'campfire' | 'wayshrine' | 'anvil';
  id: string;
  title: string;
  subtitle: string;
  distance: number;
}

export interface FloatingDamageText {
  id: number;
  text: string;
  x: number; // normalized screen 0..100
  y: number;
  color: string;
  scale: number;
  life: number;
}

export interface HudToast {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'warn' | 'danger';
}

export interface HudSnapshot {
  zone: ZoneDef;
  distanceFromCenter: number;
  headingDeg: number;
  stealthState: 'off' | 'hidden' | 'detected';
  chargeRatio: number; // 0..1 heavy attack charge
  isBlocking: boolean;
  pointerLocked: boolean;
  interactPrompt: InteractPromptData | null;
  nearbyBoss: {
    name: string;
    title: string;
    hp: number;
    maxHp: number;
    level: number;
  } | null;
  crosshairTarget: 'none' | 'enemy' | 'interact';
  minimapEntities: {
    enemies: Array<{ x: number; z: number; isBoss: boolean }>;
    npcs: Array<{ x: number; z: number; special: boolean }>;
  };
  damageFlash: boolean;
  parryFlash: boolean;
  floatingTexts: FloatingDamageText[];
}
