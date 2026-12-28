import { getItemDef } from '../data/items';
import type {
  DerivedStats,
  EquipmentSlotKey,
  InventoryItem,
  ItemCategory,
  PlayerState,
} from '../types';
import { createItemUid } from './PlayerFactory';

const EQUIP_CATEGORIES: Record<EquipmentSlotKey, ItemCategory> = {
  weapon: 'weapon',
  shield: 'shield',
  helmet: 'helmet',
  chest: 'chest',
  boots: 'boots',
};

export function getUpgradeMultiplier(upgradeLevel: number): number {
  return 1 + upgradeLevel * 0.14;
}

export function getEffectiveWeaponAttack(item: InventoryItem): number {
  const def = getItemDef(item.itemId);
  const base = def.attack ?? 0;
  return Math.round(base * getUpgradeMultiplier(item.upgradeLevel) + item.upgradeLevel * 2);
}

export function getEffectiveArmorDefense(item: InventoryItem): number {
  const def = getItemDef(item.itemId);
  const base = def.defense ?? 0;
  return Math.round(base * getUpgradeMultiplier(item.upgradeLevel) + item.upgradeLevel * 1.5);
}

export function addItemToInventory(
  player: PlayerState,
  itemId: string,
  quantity = 1,
  upgradeLevel = 0,
): InventoryItem {
  const def = getItemDef(itemId);
  if (def.stackable) {
    const existing = player.inventory.find((entry) => entry.itemId === itemId);
    if (existing) {
      existing.quantity += quantity;
      return existing;
    }
    const created: InventoryItem = {
      uid: createItemUid(),
      itemId,
      quantity,
      upgradeLevel: 0,
    };
    player.inventory.push(created);
    return created;
  }

  let lastCreated!: InventoryItem;
  for (let i = 0; i < quantity; i++) {
    lastCreated = {
      uid: createItemUid(),
      itemId,
      quantity: 1,
      upgradeLevel,
    };
    player.inventory.push(lastCreated);
  }
  return lastCreated;
}

export function countItem(player: PlayerState, itemId: string): number {
  return player.inventory
    .filter((i) => i.itemId === itemId)
    .reduce((sum, i) => sum + i.quantity, 0);
}

export function removeItemById(
  player: PlayerState,
  itemId: string,
  quantity: number,
): boolean {
  if (countItem(player, itemId) < quantity) return false;
  let remaining = quantity;
  for (let i = player.inventory.length - 1; i >= 0 && remaining > 0; i--) {
    const entry = player.inventory[i];
    if (entry.itemId !== itemId) continue;
    // Do not remove equipped item implicitly
    if (isItemEquipped(player, entry.uid)) continue;
    if (entry.quantity <= remaining) {
      remaining -= entry.quantity;
      player.inventory.splice(i, 1);
    } else {
      entry.quantity -= remaining;
      remaining = 0;
    }
  }
  return remaining === 0;
}

export function removeItemByUid(
  player: PlayerState,
  uid: string,
  quantity = 1,
): boolean {
  const idx = player.inventory.findIndex((i) => i.uid === uid);
  if (idx === -1) return false;
  const entry = player.inventory[idx];
  if (entry.quantity < quantity) return false;

  // Unequip if fully removed
  if (entry.quantity === quantity) {
    for (const slot of Object.keys(player.equipment) as EquipmentSlotKey[]) {
      if (player.equipment[slot] === uid) {
        player.equipment[slot] = null;
      }
    }
    player.inventory.splice(idx, 1);
  } else {
    entry.quantity -= quantity;
  }
  return true;
}

export function isItemEquipped(player: PlayerState, uid: string): boolean {
  return (Object.values(player.equipment) as Array<string | null>).includes(uid);
}

export function getEquippedItem(
  player: PlayerState,
  slot: EquipmentSlotKey,
): InventoryItem | null {
  const uid = player.equipment[slot];
  if (!uid) return null;
  return player.inventory.find((i) => i.uid === uid) ?? null;
}

export function equipItem(player: PlayerState, uid: string): boolean {
  const item = player.inventory.find((i) => i.uid === uid);
  if (!item) return false;
  const def = getItemDef(item.itemId);
  const targetSlot = (Object.keys(EQUIP_CATEGORIES) as EquipmentSlotKey[]).find(
    (slot) => EQUIP_CATEGORIES[slot] === def.category,
  );
  if (!targetSlot) return false;
  player.equipment[targetSlot] = uid;
  syncSurvivalCaps(player);
  return true;
}

export function unequipSlot(player: PlayerState, slot: EquipmentSlotKey): void {
  player.equipment[slot] = null;
  syncSurvivalCaps(player);
}

export function computeDerivedStats(player: PlayerState): DerivedStats {
  const { attributes, level } = player;

  let attack = 6 + attributes.str * 2.4 + (level - 1) * 1.5;
  let defense = 2 + attributes.end * 1.3 + attributes.vit * 0.5;
  let critChance = 0.06 + attributes.agi * 0.012;
  let moveSpeed = 6.2 + attributes.agi * 0.08;
  let maxHp = 100 + attributes.vit * 12 + (level - 1) * 12;
  let maxStamina = 85 + attributes.end * 8 + (level - 1) * 4;
  let maxMana = 55 + attributes.int * 10 + (level - 1) * 5;
  let staminaRegen = 16 + attributes.end * 0.9;
  let manaRegen = 4.2 + attributes.int * 0.55;
  let blockMitigation = 0.35;
  let runeElement: DerivedStats['runeElement'];
  let runeBonusDamage = 0;
  let weaponUpgradeLevel = 0;

  const slots: EquipmentSlotKey[] = ['weapon', 'shield', 'helmet', 'chest', 'boots'];
  for (const slot of slots) {
    const eq = getEquippedItem(player, slot);
    if (!eq) continue;
    const def = getItemDef(eq.itemId);

    if (slot === 'weapon') {
      attack += getEffectiveWeaponAttack(eq);
      weaponUpgradeLevel = eq.upgradeLevel;
      if (eq.runeId) {
        const runeDef = getItemDef(eq.runeId);
        runeElement = runeDef.runeElement;
        runeBonusDamage = runeDef.runeBonusDamage ?? 0;
      }
    } else if (def.defense) {
      defense += getEffectiveArmorDefense(eq);
    }

    if (slot === 'shield' && def.blockMitigation) {
      blockMitigation = Math.min(0.9, def.blockMitigation + eq.upgradeLevel * 0.01);
    }
    if (def.maxHpBonus) maxHp += def.maxHpBonus;
    if (def.maxManaBonus) maxMana += def.maxManaBonus;
    if (def.staminaRegenBonus) staminaRegen += def.staminaRegenBonus;
    if (def.moveSpeedBonus) moveSpeed += def.moveSpeedBonus;
    if (def.critChanceBonus) critChance += def.critChanceBonus;
  }

  return {
    attack: Math.round(attack),
    defense: Math.round(defense),
    critChance: Math.min(0.75, critChance),
    moveSpeed,
    maxHp: Math.round(maxHp),
    maxStamina: Math.round(maxStamina),
    maxMana: Math.round(maxMana),
    staminaRegen,
    manaRegen,
    blockMitigation,
    runeElement,
    runeBonusDamage,
    weaponUpgradeLevel,
  };
}

export function syncSurvivalCaps(player: PlayerState): DerivedStats {
  const stats = computeDerivedStats(player);
  player.survival.maxHp = stats.maxHp;
  player.survival.maxStamina = stats.maxStamina;
  player.survival.maxMana = stats.maxMana;
  player.survival.hp = Math.min(player.survival.hp, stats.maxHp);
  player.survival.stamina = Math.min(player.survival.stamina, stats.maxStamina);
  player.survival.mana = Math.min(player.survival.mana, stats.maxMana);
  return stats;
}

export function consumeItem(
  player: PlayerState,
  uid: string,
): { ok: boolean; message: string } {
  const entry = player.inventory.find((i) => i.uid === uid);
  if (!entry) return { ok: false, message: 'Item tidak ditemukan.' };
  const def = getItemDef(entry.itemId);
  if (def.category !== 'food' && def.category !== 'potion') {
    return { ok: false, message: 'Item ini tidak bisa dikonsumsi.' };
  }

  const stats = syncSurvivalCaps(player);
  const parts: string[] = [];

  if (def.healHp) {
    player.survival.hp = Math.min(stats.maxHp, player.survival.hp + def.healHp);
    parts.push(`+${def.healHp} Nyawa`);
  }
  if (def.restoreHunger) {
    player.survival.hunger = Math.min(
      player.survival.maxHunger,
      player.survival.hunger + def.restoreHunger,
    );
    parts.push(`+${def.restoreHunger} Lapar`);
  }
  if (def.restoreStamina) {
    player.survival.stamina = Math.min(
      stats.maxStamina,
      player.survival.stamina + def.restoreStamina,
    );
    parts.push(`+${def.restoreStamina} Energi`);
  }
  if (def.restoreMana) {
    player.survival.mana = Math.min(stats.maxMana, player.survival.mana + def.restoreMana);
    parts.push(`+${def.restoreMana} Mana`);
  }
  if (def.cureStatuses) {
    player.statusEffects = player.statusEffects.filter(
      (e) => e.id !== 'poison' && e.id !== 'burn' && e.id !== 'bleed',
    );
    parts.push('Status negatif sembuh');
  }
  if (def.wellFedDuration) {
    const existing = player.statusEffects.find((e) => e.id === 'well_fed');
    if (existing) {
      existing.remaining = Math.max(existing.remaining, def.wellFedDuration);
    } else {
      player.statusEffects.push({
        id: 'well_fed',
        label: 'Kenyang',
        kind: 'positive',
        remaining: def.wellFedDuration,
      });
    }
  }

  removeItemByUid(player, uid, 1);
  return {
    ok: true,
    message: `Mengonsumsi ${def.name} (${parts.join(', ')})`,
  };
}
