import { getZoneByPosition } from '../data/zones';
import type { GameSettings, PlayerState, SaveData, SaveSlotSummary } from '../types';

const STORAGE_PREFIX = 'aethergard_save_v1_';
const SAVE_VERSION = 1;

export const SAVE_SLOTS = ['autosave', 'slot_1', 'slot_2', 'slot_3'] as const;
export type SaveSlotId = (typeof SAVE_SLOTS)[number];

export function serializeSaveData(player: PlayerState, settings: GameSettings): string {
  const payload: SaveData = {
    version: SAVE_VERSION,
    savedAt: new Date().toISOString(),
    player,
    settings,
  };
  return JSON.stringify(payload);
}

export function deserializeSaveData(raw: string): SaveData | null {
  try {
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (
      !parsed ||
      typeof parsed.version !== 'number' ||
      !parsed.player ||
      typeof parsed.player.level !== 'number' ||
      !parsed.player.survival ||
      !Array.isArray(parsed.player.inventory)
    ) {
      return null;
    }
    return parsed as SaveData;
  } catch {
    return null;
  }
}

export function saveGameToSlot(
  slotId: SaveSlotId,
  player: PlayerState,
  settings: GameSettings,
): boolean {
  try {
    localStorage.setItem(
      `${STORAGE_PREFIX}${slotId}`,
      serializeSaveData(player, settings),
    );
    return true;
  } catch {
    return false;
  }
}

export function loadGameFromSlot(slotId: SaveSlotId): SaveData | null {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${slotId}`);
    if (!raw) return null;
    return deserializeSaveData(raw);
  } catch {
    return null;
  }
}

export function listSaveSlotSummaries(): Record<SaveSlotId, SaveSlotSummary | null> {
  const result = {} as Record<SaveSlotId, SaveSlotSummary | null>;
  for (const slotId of SAVE_SLOTS) {
    const data = loadGameFromSlot(slotId);
    if (!data) {
      result[slotId] = null;
    } else {
      result[slotId] = {
        slotId,
        savedAt: data.savedAt,
        level: data.player.level,
        zoneName: getZoneByPosition(data.player.x, data.player.z).name,
        dayCount: data.player.dayCount,
        gold: data.player.gold,
      };
    }
  }
  return result;
}

export function hasAnySave(): boolean {
  return SAVE_SLOTS.some((slot) => loadGameFromSlot(slot) !== null);
}

export function loadLatestSave(): SaveData | null {
  let latest: SaveData | null = null;
  for (const slot of SAVE_SLOTS) {
    const data = loadGameFromSlot(slot);
    if (!data) continue;
    if (!latest || new Date(data.savedAt).getTime() > new Date(latest.savedAt).getTime()) {
      latest = data;
    }
  }
  return latest;
}
