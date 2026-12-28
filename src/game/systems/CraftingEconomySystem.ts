import { getItemDef } from '../data/items';
import { RECIPES } from '../data/recipes';
import type { PlayerState } from '../types';
import {
  addItemToInventory,
  countItem,
  isItemEquipped,
  removeItemById,
  removeItemByUid,
} from './InventorySystem';

export interface ReputationRank {
  title: string;
  minRep: number;
  shopDiscount: number; // 0..0.22
}

export const REPUTATION_RANKS: ReputationRank[] = [
  { title: 'Pengembara Baru', minRep: 0, shopDiscount: 0 },
  { title: 'Penjaga Perbatasan', minRep: 60, shopDiscount: 0.06 },
  { title: 'Ksatria Aethergard', minRep: 180, shopDiscount: 0.12 },
  { title: 'Komandan Empat Desa', minRep: 380, shopDiscount: 0.18 },
  { title: 'Pelindung Alam Aether', minRep: 650, shopDiscount: 0.24 },
];

export function getReputationRank(reputation: number): ReputationRank {
  let current = REPUTATION_RANKS[0];
  for (const rank of REPUTATION_RANKS) {
    if (reputation >= rank.minRep) current = rank;
  }
  return current;
}

export function getBuyPrice(itemId: string, reputation: number): number {
  const def = getItemDef(itemId);
  const rank = getReputationRank(reputation);
  return Math.max(1, Math.round(def.price * (1 - rank.shopDiscount)));
}

export function getSellPrice(itemId: string, upgradeLevel = 0): number {
  const def = getItemDef(itemId);
  const base = Math.max(1, Math.round(def.price * 0.48));
  return Math.round(base * (1 + upgradeLevel * 0.2));
}

export function buyShopItem(
  player: PlayerState,
  itemId: string,
  quantity = 1,
): { ok: boolean; message: string } {
  const def = getItemDef(itemId);
  const unitPrice = getBuyPrice(itemId, player.reputation);
  const totalCost = unitPrice * quantity;
  if (player.gold < totalCost) {
    return {
      ok: false,
      message: `Emas tidak cukup (butuh ${totalCost} Emas).`,
    };
  }
  player.gold -= totalCost;
  addItemToInventory(player, itemId, quantity);
  return {
    ok: true,
    message: `Membeli ${quantity}× ${def.name} seharga ${totalCost} Emas.`,
  };
}

export function sellInventoryItem(
  player: PlayerState,
  uid: string,
  quantity = 1,
): { ok: boolean; message: string } {
  const entry = player.inventory.find((i) => i.uid === uid);
  if (!entry) return { ok: false, message: 'Item tidak ditemukan.' };
  if (isItemEquipped(player, uid)) {
    return { ok: false, message: 'Lepas peralatan terlebih dahulu sebelum menjualnya.' };
  }
  const sellQty = Math.min(quantity, entry.quantity);
  const def = getItemDef(entry.itemId);
  const totalGold = getSellPrice(entry.itemId, entry.upgradeLevel) * sellQty;
  removeItemByUid(player, uid, sellQty);
  player.gold += totalGold;
  return {
    ok: true,
    message: `Menjual ${sellQty}× ${def.name} seharga ${totalGold} Emas.`,
  };
}

export function canCraftRecipe(player: PlayerState, recipeId: string): boolean {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return false;
  return recipe.ingredients.every(
    (ing) => countItem(player, ing.itemId) >= ing.quantity,
  );
}

export function craftRecipe(
  player: PlayerState,
  recipeId: string,
): { ok: boolean; message: string } {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return { ok: false, message: 'Resep tidak ditemukan.' };
  if (!canCraftRecipe(player, recipeId)) {
    return { ok: false, message: 'Bahan yang diperlukan belum lengkap.' };
  }
  for (const ing of recipe.ingredients) {
    removeItemById(player, ing.itemId, ing.quantity);
  }
  addItemToInventory(player, recipe.resultItemId, recipe.resultQty);
  const resultDef = getItemDef(recipe.resultItemId);
  return {
    ok: true,
    message: `Berhasil membuat ${recipe.resultQty}× ${resultDef.name}!`,
  };
}

export const HORSE_PRICE = 280;

export function buyHorse(player: PlayerState): { ok: boolean; message: string } {
  if (player.ownsHorse) {
    return { ok: false, message: 'Kamu sudah memiliki Kuda Perang Aethergard!' };
  }
  if (player.gold < HORSE_PRICE) {
    return {
      ok: false,
      message: `Emas tidak mencukupi (harga Kuda Perang: ${HORSE_PRICE} Emas).`,
    };
  }
  player.gold -= HORSE_PRICE;
  player.ownsHorse = true;
  return {
    ok: true,
    message: 'Selamat! Kuda Perang Aethergard kini milikmu. Tekan [F] atau ikon Kuda untuk menungganginya.',
  };
}
