import { describe, expect, it } from 'vitest';
import { ENEMY_ARCHETYPES } from '../data/enemies';
import {
  getScaledEnemyLevel,
  getZoneByPosition,
} from '../data/zones';
import {
  calculateIncomingEnemyDamage,
  calculatePlayerAttack,
  canCastSkill,
  computeDefenseMitigation,
  computeScaledEnemyStats,
} from '../systems/CombatSystem';
import {
  buyHorse,
  buyShopItem,
  craftRecipe,
  getBuyPrice,
  getReputationRank,
  sellInventoryItem,
} from '../systems/CraftingEconomySystem';
import {
  addItemToInventory,
  computeDerivedStats,
  consumeItem,
  countItem,
  equipItem,
} from '../systems/InventorySystem';
import { createDefaultSettings, createInitialPlayerState } from '../systems/PlayerFactory';
import {
  acceptQuest,
  allocateAttribute,
  claimQuestReward,
  grantExp,
  updateQuestProgress,
  upgradeSkillLevel,
} from '../systems/ProgressionQuestSystem';
import { deserializeSaveData, serializeSaveData } from '../systems/SaveSystem';
import { recoverFromDefeat, restAtInn, tickSurvival } from '../systems/SurvivalSystem';
import {
  attachRuneToWeapon,
  getUpgradeRequirement,
  performEquipmentUpgrade,
} from '../systems/UpgradeSystem';

describe('1. Zona Konsentris & Skala Kesulitan Musuh Berbasis Jarak', () => {
  it('memetakan posisi radial dari Pusat Kota hingga Tanah Kelam secara akurat', () => {
    expect(getZoneByPosition(0, 0).id).toBe('city_center');
    expect(getZoneByPosition(40, 40).id).toBe('city_center');
    expect(getZoneByPosition(135, 0).id).toBe('outskirts');
    expect(getZoneByPosition(0, 242).id).toBe('villages');
    expect(getZoneByPosition(370, 0).id).toBe('deep_wilds');
    expect(getZoneByPosition(0, -512).id).toBe('blighted_lands');
  });

  it('meningkatkan level dan kekuatan musuh secara monoton semakin jauh dari Pusat Kota', () => {
    const l1 = getScaledEnemyLevel(120, 1);
    const l2 = getScaledEnemyLevel(240, 1);
    const l3 = getScaledEnemyLevel(380, 1);
    const l4 = getScaledEnemyLevel(510, 1);
    expect(l1).toBeLessThan(l2);
    expect(l2).toBeLessThan(l3);
    expect(l3).toBeLessThan(l4);

    const nearWolf = computeScaledEnemyStats(ENEMY_ARCHETYPES.young_wolf, 115);
    const farWolf = computeScaledEnemyStats(ENEMY_ARCHETYPES.young_wolf, 460);
    expect(farWolf.maxHp).toBeGreaterThan(nearWolf.maxHp);
    expect(farWolf.attack).toBeGreaterThan(nearWolf.attack);
  });
});

describe('2. Sistem Pertarungan, Armor Defense, Parry & Stealth', () => {
  it('meredam kerusakan musuh lebih besar saat Armor Defense meningkat', () => {
    const lowMit = computeDefenseMitigation(10, 5);
    const highMit = computeDefenseMitigation(120, 5);
    expect(highMit).toBeGreaterThan(lowMit);

    const player = createInitialPlayerState();
    const baseDmg = calculateIncomingEnemyDamage(player, 60, 5, {
      isBlocking: false,
      blockElapsedSec: 0,
    });

    const plate = addItemToInventory(player, 'aether_cuirass', 1);
    equipItem(player, plate.uid);
    const armoredDmg = calculateIncomingEnemyDamage(player, 60, 5, {
      isBlocking: false,
      blockElapsedSec: 0,
    });
    expect(armoredDmg.damageTaken).toBeLessThan(baseDmg.damageTaken);
  });

  it('memicu Perfect Parry (0 damage) saat menangkis tepat waktu', () => {
    const player = createInitialPlayerState();
    const parryRes = calculateIncomingEnemyDamage(player, 80, 10, {
      isBlocking: true,
      blockElapsedSec: 0.14,
    });
    expect(parryRes.parried).toBe(true);
    expect(parryRes.damageTaken).toBe(0);

    const normalBlock = calculateIncomingEnemyDamage(player, 80, 10, {
      isBlocking: true,
      blockElapsedSec: 0.9,
    });
    expect(normalBlock.parried).toBe(false);
    expect(normalBlock.blocked).toBe(true);
    expect(normalBlock.damageTaken).toBeGreaterThan(0);
  });

  it('menghasilkan 2x damage untuk Serangan Senyap (Stealth) dan lifesteal Rune Darah', () => {
    const player = createInitialPlayerState();
    const normal = calculatePlayerAttack({
      player,
      enemyDefense: 10,
      enemyLevel: 3,
      rng: () => 0.99, // no crit
    });
    const sneak = calculatePlayerAttack({
      player,
      enemyDefense: 10,
      enemyLevel: 3,
      isStealthSneak: true,
      rng: () => 0.99,
    });
    expect(sneak.isSneak).toBe(true);
    expect(sneak.damage).toBeGreaterThanOrEqual(normal.damage * 1.9);

    // Attach vampiric rune
    player.gold = 500;
    addItemToInventory(player, 'rune_vampiric', 1);
    const attach = attachRuneToWeapon(player, player.equipment.weapon!, 'rune_vampiric');
    expect(attach.ok).toBe(true);

    const vampHit = calculatePlayerAttack({
      player,
      enemyDefense: 5,
      enemyLevel: 1,
      rng: () => 0.5,
    });
    expect(vampHit.lifestealHp).toBeGreaterThan(0);
  });

  it('memvalidasi biaya Mana dan Level untuk Skill Khusus', () => {
    const player = createInitialPlayerState();
    expect(canCastSkill(player, 'aether_slash').ok).toBe(true);
    expect(canCastSkill(player, 'aether_nova').ok).toBe(false); // unlocks at Lv 5
    player.survival.mana = 5;
    expect(canCastSkill(player, 'aether_slash').ok).toBe(false);
  });
});

describe('3. Pandai Besi: Perkuat Senjata & Armor (+0..+10) & Batu Pelindung', () => {
  it('meningkatkan serangan senjata saat ditempa dan memotong emas + bijih', () => {
    const player = createInitialPlayerState();
    player.gold = 500;
    addItemToInventory(player, 'iron_ore', 10);
    const weaponUid = player.equipment.weapon!;
    const beforeAtk = computeDerivedStats(player).attack;
    const req = getUpgradeRequirement(player.inventory.find((i) => i.uid === weaponUid)!);
    expect(req).not.toBeNull();

    const res = performEquipmentUpgrade(player, weaponUid, false, () => 0.1);
    expect(res.ok).toBe(true);
    expect(res.succeeded).toBe(true);
    expect(res.newLevel).toBe(1);
    expect(computeDerivedStats(player).attack).toBeGreaterThan(beforeAtk);
  });

  it('melindungi level tempa +6 dari penurunan jika menggunakan Batu Pelindung Tempa', () => {
    const player = createInitialPlayerState();
    player.gold = 2000;
    addItemToInventory(player, 'steel_ingot', 10);
    addItemToInventory(player, 'protection_stone', 2);

    const weapon = player.inventory.find((i) => i.uid === player.equipment.weapon)!;
    weapon.upgradeLevel = 5; // Upgrading to +6 (can degrade on failure)

    const failProtected = performEquipmentUpgrade(player, weapon.uid, true, () => 0.99);
    expect(failProtected.ok).toBe(true);
    expect(failProtected.succeeded).toBe(false);
    expect(failProtected.degraded).toBe(false);
    expect(weapon.upgradeLevel).toBe(5);
    expect(countItem(player, 'protection_stone')).toBe(1);

    const failUnprotected = performEquipmentUpgrade(player, weapon.uid, false, () => 0.99);
    expect(failUnprotected.degraded).toBe(true);
    expect(weapon.upgradeLevel).toBe(4);
  });
});

describe('4. Status Survival: Nyawa, Lapar, Energi, Mana & Istirahat', () => {
  it('menurunkan Lapar saat bergerak dan menguras Nyawa saat Kelaparan (0%)', () => {
    const player = createInitialPlayerState();
    const initialHunger = player.survival.hunger;
    tickSurvival(player, {
      dt: 5,
      isSprinting: true,
      isMoving: true,
      isBlocking: false,
      nearCampfire: false,
      nearWayshrine: false,
      inSafeCity: false,
    });
    expect(player.survival.hunger).toBeLessThan(initialHunger);
    expect(player.survival.stamina).toBeLessThan(player.survival.maxStamina);

    // Starvation test
    player.survival.hunger = 0;
    player.statusEffects = [];
    const hpBefore = player.survival.hp;
    tickSurvival(player, {
      dt: 4,
      isSprinting: false,
      isMoving: false,
      isBlocking: false,
      nearCampfire: false,
      nearWayshrine: false,
      inSafeCity: false,
    });
    expect(player.survival.hp).toBeLessThan(hpBefore);
    expect(player.statusEffects.some((e) => e.id === 'starving')).toBe(true);
  });

  it('memulihkan Lapar lewat makanan dan pulih penuh saat istirahat di Penginapan', () => {
    const player = createInitialPlayerState();
    player.survival.hunger = 20;
    player.survival.hp = 60;
    const bread = player.inventory.find((i) => i.itemId === 'wheat_bread')!;
    const eatRes = consumeItem(player, bread.uid);
    expect(eatRes.ok).toBe(true);
    expect(player.survival.hunger).toBeGreaterThan(45);

    const restRes = restAtInn(player, 25);
    expect(restRes.ok).toBe(true);
    expect(player.survival.hp).toBe(player.survival.maxHp);
    expect(player.survival.mana).toBe(player.survival.maxMana);
    expect(player.worldTimeHours).toBe(7.0);

    const defeat = recoverFromDefeat(player);
    expect(defeat.goldLost).toBeGreaterThanOrEqual(0);
    expect(player.x).toBe(0);
  });
});

describe('5. Ekonomi, Crafting, Quest, Level Up & Integritas Save/Load', () => {
  it('menerapkan diskon Reputasi, jual-beli toko, memasak, dan membeli Kuda Perang', () => {
    const player = createInitialPlayerState();
    player.gold = 1000;
    const priceNoRep = getBuyPrice('iron_sword', 0);
    const priceHighRep = getBuyPrice('iron_sword', 200);
    expect(getReputationRank(200).shopDiscount).toBeGreaterThan(0);
    expect(priceHighRep).toBeLessThan(priceNoRep);

    const buyRes = buyShopItem(player, 'raw_meat', 2);
    expect(buyRes.ok).toBe(true);
    addItemToInventory(player, 'oak_wood', 2);
    const cookRes = craftRecipe(player, 'cook_roasted_meat');
    expect(cookRes.ok).toBe(true);
    expect(countItem(player, 'roasted_meat')).toBe(1);

    const meatEntry = player.inventory.find((i) => i.itemId === 'roasted_meat')!;
    const sellRes = sellInventoryItem(player, meatEntry.uid, 1);
    expect(sellRes.ok).toBe(true);

    const horseRes = buyHorse(player);
    expect(horseRes.ok).toBe(true);
    expect(player.ownsHorse).toBe(true);
  });

  it('menyelesaikan Quest Utama Babak I, membuka Babak II, dan menjaga integritas Save JSON', () => {
    const player = createInitialPlayerState();
    updateQuestProgress(player, { kind: 'talk', npcId: 'npc_arga' });
    updateQuestProgress(player, { kind: 'talk', npcId: 'npc_bram' });
    expect(player.quests.main_1_city.status).toBe('ready_to_turn_in');

    const claim = claimQuestReward(player, 'main_1_city');
    expect(claim.ok).toBe(true);
    expect(player.quests.main_1_city.status).toBe('completed');
    expect(player.quests.main_2_outskirts).toBeDefined();

    // Level up, attribute & skill upgrade
    const lvl = grantExp(player, 400);
    expect(lvl.leveledUp).toBe(true);
    expect(allocateAttribute(player, 'str')).toBe(true);
    expect(upgradeSkillLevel(player, 'aether_slash').ok).toBe(true);

    // Side quest accept
    expect(acceptQuest(player, 'side_iron_forge').ok).toBe(true);

    // Save/Load JSON round-trip
    const settings = createDefaultSettings();
    const raw = serializeSaveData(player, settings);
    const restored = deserializeSaveData(raw);
    expect(restored).not.toBeNull();
    expect(restored!.player.level).toBe(player.level);
    expect(restored!.player.gold).toBe(player.gold);
    expect(restored!.player.quests.main_1_city.status).toBe('completed');
  });
});
