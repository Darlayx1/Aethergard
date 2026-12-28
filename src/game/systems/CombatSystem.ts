import { getScaledEnemyLevel } from '../data/zones';
import { SKILLS } from '../data/skills';
import type { DerivedStats, EnemyArchetype, PlayerState, RuneElement } from '../types';
import { computeDerivedStats } from './InventorySystem';

export interface ScaledEnemyStats {
  level: number;
  maxHp: number;
  attack: number;
  defense: number;
  expReward: number;
  goldMin: number;
  goldMax: number;
}

export function computeScaledEnemyStats(
  archetype: EnemyArchetype,
  distanceFromCenter: number,
): ScaledEnemyStats {
  const level = archetype.isBoss
    ? archetype.baseLevel
    : getScaledEnemyLevel(distanceFromCenter, archetype.baseLevel);

  const delta = Math.max(0, level - archetype.baseLevel);
  const scaleFactor = 1 + delta * 0.16;

  return {
    level,
    maxHp: Math.round(archetype.baseHp * scaleFactor),
    attack: Math.round(archetype.baseAttack * (1 + delta * 0.13)),
    defense: Math.round(archetype.baseDefense * (1 + delta * 0.12)),
    expReward: Math.round(archetype.expReward * (1 + delta * 0.14)),
    goldMin: Math.round(archetype.goldRange[0] * (1 + delta * 0.12)),
    goldMax: Math.round(archetype.goldRange[1] * (1 + delta * 0.12)),
  };
}

/**
 * Diminishing-returns realistic Armor Defense mitigation formula.
 */
export function computeDefenseMitigation(defense: number, attackerLevel: number): number {
  const denom = Math.max(1, defense + 60 + attackerLevel * 4);
  return Math.max(0, Math.min(0.82, defense / denom));
}

export interface PlayerAttackInput {
  player: PlayerState;
  enemyDefense: number;
  enemyLevel: number;
  attackMultiplier?: number; // 1.0 light, 1.55 heavy, skill multiplier
  isStealthSneak?: boolean;
  isRiposte?: boolean;
  isMagicSkill?: boolean;
  rng?: () => number;
}

export interface PlayerAttackResult {
  damage: number;
  isCrit: boolean;
  isSneak: boolean;
  isRiposte: boolean;
  runeElement?: RuneElement;
  lifestealHp: number;
}

export function calculatePlayerAttack(input: PlayerAttackInput): PlayerAttackResult {
  const rng = input.rng ?? Math.random;
  const stats: DerivedStats = computeDerivedStats(input.player);
  const mult = input.attackMultiplier ?? 1.0;

  let raw = input.isMagicSkill
    ? (stats.attack * 0.72 + input.player.attributes.int * 4.2) * mult
    : stats.attack * mult;

  raw += stats.runeBonusDamage;

  const hasPhantomCrit = input.player.statusEffects.some(
    (s) => s.id === 'phantom_crit',
  );
  const isSneak = Boolean(input.isStealthSneak);
  const isRiposte = Boolean(input.isRiposte);
  const isCrit = hasPhantomCrit || isSneak || isRiposte || rng() < stats.critChance;

  if (isSneak) {
    raw *= 2.0;
  } else if (isRiposte) {
    raw *= 1.8;
  } else if (isCrit) {
    raw *= 1.55;
  }

  // Slight organic variance (0.94..1.06)
  const variance = 0.94 + rng() * 0.12;
  const enemyMitigation = computeDefenseMitigation(
    input.enemyDefense,
    input.player.level,
  );
  const finalDamage = Math.max(2, Math.round(raw * (1 - enemyMitigation) * variance));

  const lifestealHp =
    stats.runeElement === 'vampiric' ? Math.max(1, Math.round(finalDamage * 0.12)) : 0;

  return {
    damage: finalDamage,
    isCrit,
    isSneak,
    isRiposte,
    runeElement: stats.runeElement,
    lifestealHp,
  };
}

export interface EnemyAttackResult {
  damageTaken: number;
  parried: boolean;
  blocked: boolean;
  staminaSpent: number;
}

export function calculateIncomingEnemyDamage(
  player: PlayerState,
  enemyAttack: number,
  enemyLevel: number,
  options: {
    isBlocking: boolean;
    blockElapsedSec: number;
    isInvulnerable?: boolean;
  },
): EnemyAttackResult {
  if (options.isInvulnerable) {
    return { damageTaken: 0, parried: false, blocked: false, staminaSpent: 0 };
  }

  const stats = computeDerivedStats(player);

  // Perfect Parry within first 0.28s of raising guard
  if (options.isBlocking && options.blockElapsedSec <= 0.28 && player.survival.stamina >= 8) {
    return {
      damageTaken: 0,
      parried: true,
      blocked: true,
      staminaSpent: 6,
    };
  }

  const armorMitigation = computeDefenseMitigation(stats.defense, enemyLevel);
  let damage = enemyAttack * (1 - armorMitigation);

  if (options.isBlocking && player.survival.stamina >= 10) {
    damage *= 1 - stats.blockMitigation;
    return {
      damageTaken: Math.max(1, Math.round(damage)),
      parried: false,
      blocked: true,
      staminaSpent: 14,
    };
  }

  return {
    damageTaken: Math.max(1, Math.round(damage)),
    parried: false,
    blocked: false,
    staminaSpent: 0,
  };
}

export function getSkillEffectivePower(player: PlayerState, skillId: string): number {
  const skill = SKILLS[skillId];
  if (!skill) return 1;
  const lvl = Math.max(1, player.skillLevels[skillId] ?? 1);
  return skill.basePower + (lvl - 1) * skill.powerPerLevel;
}

export function canCastSkill(
  player: PlayerState,
  skillId: string,
): { ok: boolean; reason?: string } {
  const skill = SKILLS[skillId];
  if (!skill) return { ok: false, reason: 'Skill tidak ditemukan.' };
  const lvl = player.skillLevels[skillId] ?? 0;
  if (lvl <= 0 || player.level < skill.unlockLevel) {
    return { ok: false, reason: `Terbuka di Level ${skill.unlockLevel}.` };
  }
  const cd = player.skillCooldowns[skillId] ?? 0;
  if (cd > 0.05) {
    return { ok: false, reason: `Cooldown (${cd.toFixed(1)} dtk).` };
  }
  if (player.survival.mana < skill.manaCost) {
    return { ok: false, reason: 'Mana tidak cukup!' };
  }
  if (player.survival.stamina < skill.staminaCost) {
    return { ok: false, reason: 'Energi tidak cukup!' };
  }
  return { ok: true };
}
