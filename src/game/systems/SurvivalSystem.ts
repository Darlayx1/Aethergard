import type { PlayerState, StatusEffect } from '../types';
import { syncSurvivalCaps } from './InventorySystem';

export interface SurvivalTickContext {
  dt: number;
  isSprinting: boolean;
  isMoving: boolean;
  isBlocking: boolean;
  nearCampfire: boolean;
  nearWayshrine: boolean;
  inSafeCity: boolean;
}

export function applyStatusEffect(
  player: PlayerState,
  effect: StatusEffect,
): void {
  const existing = player.statusEffects.find((e) => e.id === effect.id);
  if (existing) {
    existing.remaining = Math.max(existing.remaining, effect.remaining);
  } else {
    player.statusEffects.push({ ...effect });
  }
}

export function tickSurvival(
  player: PlayerState,
  ctx: SurvivalTickContext,
): { died: boolean } {
  const { dt } = ctx;
  const stats = syncSurvivalCaps(player);
  const sv = player.survival;

  // 1. Hunger decay (slow while idle, faster when sprinting/active)
  const hungerDecayRate = ctx.isSprinting
    ? 0.58
    : ctx.isMoving
      ? 0.24
      : ctx.inSafeCity
        ? 0.08
        : 0.14;
  sv.hunger = Math.max(0, sv.hunger - hungerDecayRate * dt);

  // 2. Sync condition-driven hunger & warmth tags
  player.statusEffects = player.statusEffects.filter((eff) => {
    if (eff.id === 'hungry' || eff.id === 'starving' || eff.id === 'warmth') {
      return false;
    }
    if (eff.remaining > 0) {
      eff.remaining -= dt;
      return eff.remaining > 0;
    }
    return true;
  });

  const isWellFed =
    sv.hunger >= 75 || player.statusEffects.some((e) => e.id === 'well_fed');

  if (sv.hunger <= 0.1) {
    player.statusEffects.push({
      id: 'starving',
      label: 'Kelaparan',
      kind: 'negative',
      remaining: -1,
    });
  } else if (sv.hunger < 25) {
    player.statusEffects.push({
      id: 'hungry',
      label: 'Lapar',
      kind: 'warn',
      remaining: -1,
    });
  }

  if (ctx.nearCampfire) {
    player.statusEffects.push({
      id: 'warmth',
      label: 'Hangat',
      kind: 'positive',
      remaining: -1,
    });
  }

  // 3. Stamina drain / regeneration
  const sprintDrain = player.isMounted ? 5.5 : 15;
  if (ctx.isSprinting && ctx.isMoving) {
    sv.stamina = Math.max(0, sv.stamina - sprintDrain * dt);
  } else if (!ctx.isBlocking) {
    let regenMult = 1.0;
    if (isWellFed) regenMult += 0.25;
    if (sv.hunger < 25) regenMult -= 0.4;
    if (sv.hunger <= 0.1) regenMult = 0.25;
    if (ctx.nearCampfire) regenMult += 0.3;
    sv.stamina = Math.min(stats.maxStamina, sv.stamina + stats.staminaRegen * regenMult * dt);
  }

  // 4. Mana regeneration
  let manaRegen = stats.manaRegen;
  if (ctx.nearWayshrine) manaRegen *= 2.6;
  if (ctx.inSafeCity) manaRegen *= 1.4;
  if (isWellFed) manaRegen *= 1.15;
  sv.mana = Math.min(stats.maxMana, sv.mana + manaRegen * dt);

  // 5. Passive HP regen & DoT damage
  let hpDelta = 0;
  if (ctx.inSafeCity) hpDelta += 2.2;
  if (ctx.nearCampfire) hpDelta += 3.5;
  if (isWellFed && sv.hunger >= 75) hpDelta += 1.0;

  if (sv.hunger <= 0.1) {
    hpDelta -= 1.2; // Starvation drain
  }

  for (const eff of player.statusEffects) {
    if (eff.id === 'poison') hpDelta -= 3.2;
    if (eff.id === 'burn') hpDelta -= 4.5;
    if (eff.id === 'bleed') hpDelta -= 2.8;
  }

  sv.hp = Math.max(0, Math.min(stats.maxHp, sv.hp + hpDelta * dt));

  // 6. Skill cooldown countdown
  for (const skillId of Object.keys(player.skillCooldowns)) {
    if (player.skillCooldowns[skillId] > 0) {
      player.skillCooldowns[skillId] = Math.max(0, player.skillCooldowns[skillId] - dt);
    }
  }

  return { died: sv.hp <= 0 };
}

export function restAtInn(
  player: PlayerState,
  cost = 25,
): { ok: boolean; message: string } {
  if (player.gold < cost) {
    return { ok: false, message: `Emas tidak cukup (butuh ${cost} Emas).` };
  }
  const stats = syncSurvivalCaps(player);
  player.gold -= cost;
  player.survival.hp = stats.maxHp;
  player.survival.stamina = stats.maxStamina;
  player.survival.mana = stats.maxMana;
  player.survival.hunger = Math.max(player.survival.hunger, 82);
  player.statusEffects = [
    { id: 'well_fed', label: 'Kenyang', kind: 'positive', remaining: 180 },
  ];

  // Advance to next crisp morning (07:00)
  if (player.worldTimeHours >= 7) {
    player.dayCount += 1;
  }
  player.worldTimeHours = 7.0;
  player.weather = 'clear';

  return {
    ok: true,
    message: 'Istirahat nyenyak hingga fajar! Nyawa, Energi, dan Mana pulih sepenuhnya.',
  };
}

export function recoverFromDefeat(player: PlayerState): { goldLost: number } {
  const stats = syncSurvivalCaps(player);
  const goldLost = Math.min(player.gold, Math.floor(player.gold * 0.12));
  player.gold -= goldLost;
  player.x = 0;
  player.z = 26;
  player.yaw = 0;
  player.pitch = 0;
  player.isMounted = false;
  player.survival.hp = Math.round(stats.maxHp * 0.75);
  player.survival.stamina = stats.maxStamina;
  player.survival.mana = Math.round(stats.maxMana * 0.75);
  player.survival.hunger = Math.max(55, player.survival.hunger);
  player.statusEffects = [];
  return { goldLost };
}
