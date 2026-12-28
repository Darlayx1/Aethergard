import { QUESTS } from '../data/quests';
import { SKILLS } from '../data/skills';
import type { ActiveQuestState, Attributes, PlayerState, ZoneId } from '../types';
import { addItemToInventory, countItem, syncSurvivalCaps } from './InventorySystem';

export function grantExp(
  player: PlayerState,
  amount: number,
): { leveledUp: boolean; newLevel: number } {
  player.exp += amount;
  let leveledUp = false;

  while (player.exp >= player.expToNext) {
    player.exp -= player.expToNext;
    player.level += 1;
    player.statPoints += 3;
    player.skillPoints += 1;
    player.expToNext = Math.round(100 * Math.pow(1.28, player.level - 1));
    leveledUp = true;

    // Auto-unlock level-gated skills at Lv 1 when threshold reached
    for (const skill of Object.values(SKILLS)) {
      if (player.level >= skill.unlockLevel && (player.skillLevels[skill.id] ?? 0) === 0) {
        player.skillLevels[skill.id] = 1;
      }
    }

    const stats = syncSurvivalCaps(player);
    player.survival.hp = stats.maxHp;
    player.survival.stamina = stats.maxStamina;
    player.survival.mana = stats.maxMana;
  }

  return { leveledUp, newLevel: player.level };
}

export function allocateAttribute(
  player: PlayerState,
  attr: keyof Attributes,
): boolean {
  if (player.statPoints <= 0) return false;
  player.statPoints -= 1;
  player.attributes[attr] += 1;
  syncSurvivalCaps(player);
  return true;
}

export function upgradeSkillLevel(
  player: PlayerState,
  skillId: string,
): { ok: boolean; message: string } {
  const def = SKILLS[skillId];
  if (!def) return { ok: false, message: 'Skill tidak ditemukan.' };
  if (player.level < def.unlockLevel) {
    return { ok: false, message: `Terbuka di Level ${def.unlockLevel}.` };
  }
  const curr = player.skillLevels[skillId] ?? 0;
  if (curr >= 5) return { ok: false, message: 'Skill sudah mencapai Level Maksimal (Lv. 5).' };
  if (player.skillPoints <= 0) return { ok: false, message: 'Poin Skill tidak mencukupi.' };

  player.skillPoints -= 1;
  player.skillLevels[skillId] = curr + 1;
  return { ok: true, message: `${def.name} meningkat ke Level ${curr + 1}!` };
}

export function equipSkillToSlot(
  player: PlayerState,
  skillId: string,
  slotIndex: 0 | 1 | 2 | 3,
): boolean {
  if ((player.skillLevels[skillId] ?? 0) <= 0) return false;
  const existingIdx = player.equippedSkills.indexOf(skillId);
  if (existingIdx !== -1 && existingIdx !== slotIndex) {
    // Swap slots smoothly
    const prevInTarget = player.equippedSkills[slotIndex];
    player.equippedSkills[slotIndex] = skillId;
    player.equippedSkills[existingIdx] = prevInTarget;
    return true;
  }
  player.equippedSkills[slotIndex] = skillId;
  return true;
}

export function recordBestiaryKill(
  player: PlayerState,
  archetypeId: string,
  zoneName: string,
): void {
  const existing = player.bestiary[archetypeId];
  if (existing) {
    existing.kills += 1;
  } else {
    player.bestiary[archetypeId] = {
      archetypeId,
      kills: 1,
      firstSeenZone: zoneName,
    };
  }
}

// === QUEST SYSTEM ===

export function getAvailableQuestsForNpc(player: PlayerState, npcId: string): string[] {
  return Object.values(QUESTS)
    .filter((q) => {
      if (q.giverNpcId !== npcId) return false;
      if (player.quests[q.id]) return false;
      if (q.prerequisiteQuestId) {
        const pre = player.quests[q.prerequisiteQuestId];
        if (!pre || pre.status !== 'completed') return false;
      }
      return true;
    })
    .map((q) => q.id);
}

export function acceptQuest(
  player: PlayerState,
  questId: string,
): { ok: boolean; message: string } {
  const def = QUESTS[questId];
  if (!def) return { ok: false, message: 'Misi tidak ditemukan.' };
  if (player.quests[questId]) return { ok: false, message: 'Misi sudah diambil.' };

  const active: ActiveQuestState = {
    questId,
    status: 'active',
    objectives: def.objectives.map((o) => {
      let current = 0;
      if (o.kind === 'collect') {
        current = Math.min(o.required, countItem(player, o.targetId));
      } else if (o.kind === 'visit' && player.discoveredZones.includes(o.targetId as ZoneId)) {
        current = 1;
      } else if (o.kind === 'wayshrine') {
        const villageShrines = player.discoveredWayshrines.filter((id) => id !== 'wayshrine_city');
        current = Math.min(o.required, villageShrines.length);
      }
      return { ...o, current };
    }),
  };

  if (active.objectives.every((o) => o.current >= o.required)) {
    active.status = 'ready_to_turn_in';
  }

  player.quests[questId] = active;
  if (!player.trackedQuestId) {
    player.trackedQuestId = questId;
  }

  return { ok: true, message: `Misi baru diterima: ${def.title}` };
}

export function updateQuestProgress(
  player: PlayerState,
  event:
    | { kind: 'talk'; npcId: string }
    | { kind: 'kill'; archetypeId: string; zoneId: ZoneId }
    | { kind: 'collect' }
    | { kind: 'upgrade' }
    | { kind: 'visit'; zoneId: ZoneId }
    | { kind: 'wayshrine' },
): string[] {
  const notifications: string[] = [];

  for (const state of Object.values(player.quests)) {
    if (state.status === 'completed') continue;
    let changed = false;

    for (const obj of state.objectives) {
      if (obj.current >= obj.required && obj.kind !== 'collect') continue;

      if (event.kind === 'talk' && obj.kind === 'talk' && obj.targetId === event.npcId) {
        obj.current = Math.min(obj.required, obj.current + 1);
        changed = true;
      } else if (event.kind === 'kill') {
        if (obj.kind === 'kill' && obj.targetId === event.archetypeId) {
          obj.current = Math.min(obj.required, obj.current + 1);
          changed = true;
        } else if (obj.kind === 'kill_any_zone' && obj.targetId === event.zoneId) {
          obj.current = Math.min(obj.required, obj.current + 1);
          changed = true;
        }
      } else if (event.kind === 'collect' && obj.kind === 'collect') {
        const nextVal = Math.min(obj.required, countItem(player, obj.targetId));
        if (nextVal !== obj.current) {
          obj.current = nextVal;
          changed = true;
        }
      } else if (event.kind === 'upgrade' && obj.kind === 'upgrade') {
        obj.current = Math.min(obj.required, obj.current + 1);
        changed = true;
      } else if (event.kind === 'visit' && obj.kind === 'visit' && obj.targetId === event.zoneId) {
        obj.current = Math.min(obj.required, obj.current + 1);
        changed = true;
      } else if (event.kind === 'wayshrine' && obj.kind === 'wayshrine') {
        const villageShrines = player.discoveredWayshrines.filter((id) => id !== 'wayshrine_city');
        const nextVal = Math.min(obj.required, villageShrines.length);
        if (nextVal !== obj.current) {
          obj.current = nextVal;
          changed = true;
        }
      }
    }

    if (changed && state.status === 'active') {
      if (state.objectives.every((o) => o.current >= o.required)) {
        state.status = 'ready_to_turn_in';
        const def = QUESTS[state.questId];
        notifications.push(`Misi siap diklaim: ${def.title}`);
      }
    }
  }

  return notifications;
}

export function claimQuestReward(
  player: PlayerState,
  questId: string,
): { ok: boolean; message: string; leveledUp?: boolean } {
  const state = player.quests[questId];
  const def = QUESTS[questId];
  if (!state || !def) return { ok: false, message: 'Misi tidak ditemukan.' };
  if (state.status !== 'ready_to_turn_in') {
    return { ok: false, message: 'Objektif misi belum seluruhnya tercapai.' };
  }

  state.status = 'completed';
  player.gold += def.rewards.gold;
  player.reputation += def.rewards.reputation;
  const expRes = grantExp(player, def.rewards.exp);

  if (def.rewards.items) {
    for (const rewardItem of def.rewards.items) {
      addItemToInventory(player, rewardItem.itemId, rewardItem.quantity);
    }
  }

  // Auto-accept next Main Story chapter if available
  const nextMain = Object.values(QUESTS).find(
    (q) => q.category === 'main' && q.prerequisiteQuestId === questId && !player.quests[q.id],
  );
  if (nextMain) {
    acceptQuest(player, nextMain.id);
    player.trackedQuestId = nextMain.id;
  } else if (player.trackedQuestId === questId) {
    const remainingActive = Object.values(player.quests).find(
      (q) => q.status !== 'completed',
    );
    player.trackedQuestId = remainingActive ? remainingActive.questId : null;
  }

  return {
    ok: true,
    leveledUp: expRes.leveledUp,
    message: `Misi selesai: ${def.title}! (+${def.rewards.exp} EXP, +${def.rewards.gold} Emas, +${def.rewards.reputation} Reputasi)`,
  };
}
