import { getItemDef } from '../data/items';
import type { InventoryItem, PlayerState } from '../types';
import {
  countItem,
  getEffectiveArmorDefense,
  getEffectiveWeaponAttack,
  removeItemById,
  syncSurvivalCaps,
} from './InventorySystem';

export const MAX_UPGRADE_LEVEL = 10;

export interface UpgradeRequirement {
  nextLevel: number;
  goldCost: number;
  materialId: string;
  materialQty: number;
  successRate: number; // 0.35..1.0
  canDegrade: boolean;
  currentStatLabel: string;
  currentStatValue: number;
  nextStatValue: number;
}

export function isUpgradeableItem(item: InventoryItem): boolean {
  const def = getItemDef(item.itemId);
  return (
    def.category === 'weapon' ||
    def.category === 'shield' ||
    def.category === 'helmet' ||
    def.category === 'chest' ||
    def.category === 'boots'
  );
}

export function getUpgradeRequirement(item: InventoryItem): UpgradeRequirement | null {
  if (!isUpgradeableItem(item) || item.upgradeLevel >= MAX_UPGRADE_LEVEL) {
    return null;
  }

  const def = getItemDef(item.itemId);
  const nextLevel = item.upgradeLevel + 1;

  let materialId = 'iron_ore';
  let materialQty = nextLevel;
  let successRate = 1.0;

  if (nextLevel <= 3) {
    materialId = 'iron_ore';
    materialQty = nextLevel;
    successRate = 1.0;
  } else if (nextLevel <= 6) {
    materialId = 'steel_ingot';
    materialQty = nextLevel - 2;
    successRate = nextLevel === 4 ? 0.95 : nextLevel === 5 ? 0.82 : 0.72;
  } else if (nextLevel <= 8) {
    materialId = 'mithril_ore';
    materialQty = nextLevel - 5;
    successRate = nextLevel === 7 ? 0.62 : 0.52;
  } else {
    materialId = 'aether_crystal';
    materialQty = nextLevel - 7;
    successRate = nextLevel === 9 ? 0.45 : 0.38;
  }

  const goldCost = Math.round(35 * nextLevel + def.price * 0.12 * nextLevel);
  const isWeapon = def.category === 'weapon';

  const currentStatValue = isWeapon
    ? getEffectiveWeaponAttack(item)
    : getEffectiveArmorDefense(item);
  const simulatedNext: InventoryItem = { ...item, upgradeLevel: nextLevel };
  const nextStatValue = isWeapon
    ? getEffectiveWeaponAttack(simulatedNext)
    : getEffectiveArmorDefense(simulatedNext);

  return {
    nextLevel,
    goldCost,
    materialId,
    materialQty,
    successRate,
    canDegrade: nextLevel >= 6,
    currentStatLabel: isWeapon ? 'Serangan' : 'Pertahanan',
    currentStatValue,
    nextStatValue,
  };
}

export interface UpgradeAttemptResult {
  ok: boolean;
  succeeded: boolean;
  degraded: boolean;
  newLevel: number;
  message: string;
}

export function performEquipmentUpgrade(
  player: PlayerState,
  itemUid: string,
  useProtectionStone: boolean,
  rng: () => number = Math.random,
): UpgradeAttemptResult {
  const item = player.inventory.find((i) => i.uid === itemUid);
  if (!item) {
    return {
      ok: false,
      succeeded: false,
      degraded: false,
      newLevel: 0,
      message: 'Peralatan tidak ditemukan.',
    };
  }

  const req = getUpgradeRequirement(item);
  if (!req) {
    return {
      ok: false,
      succeeded: false,
      degraded: false,
      newLevel: item.upgradeLevel,
      message: 'Peralatan sudah mencapai tingkat tempa maksimal (+10).',
    };
  }

  if (player.gold < req.goldCost) {
    return {
      ok: false,
      succeeded: false,
      degraded: false,
      newLevel: item.upgradeLevel,
      message: `Emas tidak mencukupi (butuh ${req.goldCost} Emas).`,
    };
  }

  const matDef = getItemDef(req.materialId);
  if (countItem(player, req.materialId) < req.materialQty) {
    return {
      ok: false,
      succeeded: false,
      degraded: false,
      newLevel: item.upgradeLevel,
      message: `Bahan tidak cukup: butuh ${req.materialQty}× ${matDef.name}.`,
    };
  }

  const protect = useProtectionStone && req.canDegrade;
  if (protect && countItem(player, 'protection_stone') < 1) {
    return {
      ok: false,
      succeeded: false,
      degraded: false,
      newLevel: item.upgradeLevel,
      message: 'Kamu tidak memiliki Batu Pelindung Tempa.',
    };
  }

  // Consume costs
  player.gold -= req.goldCost;
  removeItemById(player, req.materialId, req.materialQty);
  if (protect) {
    removeItemById(player, 'protection_stone', 1);
  }

  const def = getItemDef(item.itemId);
  const roll = rng();
  if (roll <= req.successRate) {
    item.upgradeLevel = req.nextLevel;
    syncSurvivalCaps(player);
    return {
      ok: true,
      succeeded: true,
      degraded: false,
      newLevel: item.upgradeLevel,
      message: `Penempaan berhasil! ${def.name} kini menjadi +${item.upgradeLevel}!`,
    };
  }

  // Failed upgrade
  if (req.canDegrade && !protect) {
    item.upgradeLevel = Math.max(0, item.upgradeLevel - 1);
    syncSurvivalCaps(player);
    return {
      ok: true,
      succeeded: false,
      degraded: true,
      newLevel: item.upgradeLevel,
      message: `Penempaan gagal! ${def.name} menurun ke +${item.upgradeLevel}.`,
    };
  }

  return {
    ok: true,
    succeeded: false,
    degraded: false,
    newLevel: item.upgradeLevel,
    message: protect
      ? `Penempaan gagal, tetapi Batu Pelindung menjaga ${def.name} tetap di +${item.upgradeLevel}.`
      : `Penempaan gagal! ${def.name} tetap berada di +${item.upgradeLevel}.`,
  };
}

export function attachRuneToWeapon(
  player: PlayerState,
  weaponUid: string,
  runeItemId: string,
): { ok: boolean; message: string } {
  const weapon = player.inventory.find((i) => i.uid === weaponUid);
  if (!weapon) return { ok: false, message: 'Senjata tidak ditemukan.' };
  const weaponDef = getItemDef(weapon.itemId);
  if (weaponDef.category !== 'weapon') {
    return { ok: false, message: 'Batu Rune Aether hanya dapat dipasang pada senjata.' };
  }

  const runeDef = getItemDef(runeItemId);
  if (runeDef.category !== 'rune') {
    return { ok: false, message: 'Item yang dipilih bukan Batu Rune Aether.' };
  }
  if (countItem(player, runeItemId) < 1) {
    return { ok: false, message: `Kamu tidak memiliki ${runeDef.name}.` };
  }

  const cost = 60;
  if (player.gold < cost) {
    return { ok: false, message: `Biaya pemasangan rune adalah ${cost} Emas.` };
  }

  player.gold -= cost;
  removeItemById(player, runeItemId, 1);
  weapon.runeId = runeItemId;
  syncSurvivalCaps(player);
  return {
    ok: true,
    message: `${runeDef.name} berhasil disematkan ke ${weaponDef.name}!`,
  };
}
