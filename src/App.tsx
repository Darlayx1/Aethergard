import { useCallback, useEffect, useRef, useState } from 'react';
import { ZONES } from './game/data/zones';
import { GameEngine } from './game/engine/GameEngine';
import {
  buyHorse,
  buyShopItem,
  craftRecipe,
  sellInventoryItem,
} from './game/systems/CraftingEconomySystem';
import {
  consumeItem,
  equipItem,
  unequipSlot,
} from './game/systems/InventorySystem';
import {
  createDefaultSettings,
  createInitialPlayerState,
} from './game/systems/PlayerFactory';
import {
  acceptQuest,
  allocateAttribute,
  claimQuestReward,
  equipSkillToSlot,
  updateQuestProgress,
  upgradeSkillLevel,
} from './game/systems/ProgressionQuestSystem';
import {
  hasAnySave,
  loadGameFromSlot,
  loadLatestSave,
  saveGameToSlot,
  type SaveSlotId,
} from './game/systems/SaveSystem';
import { restAtInn } from './game/systems/SurvivalSystem';
import {
  attachRuneToWeapon,
  performEquipmentUpgrade,
} from './game/systems/UpgradeSystem';
import type {
  ActiveModal,
  Attributes,
  EquipmentSlotKey,
  GameSettings,
  HudSnapshot,
  HudToast,
  PlayerState,
  SaveData,
} from './game/types';
import { BlacksmithModal } from './ui/BlacksmithModal';
import { CraftingModal } from './ui/CraftingModal';
import { DialogueModal } from './ui/DialogueModal';
import { HudOverlay } from './ui/HudOverlay';
import { InventoryModal } from './ui/InventoryModal';
import { MainMenu } from './ui/MainMenu';
import { PauseSettingsModal } from './ui/PauseSettingsModal';
import { QuestBestiaryModal } from './ui/QuestBestiaryModal';
import { ShopModal } from './ui/ShopModal';
import { SkillCharacterModal } from './ui/SkillCharacterModal';
import { WorldMapModal } from './ui/WorldMapModal';

function createInitialHud(): HudSnapshot {
  return {
    zone: ZONES.city_center,
    distanceFromCenter: 36,
    headingDeg: 0,
    stealthState: 'off',
    chargeRatio: 0,
    isBlocking: false,
    pointerLocked: false,
    interactPrompt: null,
    nearbyBoss: null,
    crosshairTarget: 'none',
    minimapEntities: { enemies: [], npcs: [] },
    damageFlash: false,
    parryFlash: false,
    floatingTexts: [],
  };
}

function detectTouchViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  return hasTouch || window.innerWidth <= 860;
}

export function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [engineInstance, setEngineInstance] = useState<GameEngine | null>(null);
  const toastIdRef = useRef(1);

  const [inMenu, setInMenu] = useState(true);
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [activeNpcId, setActiveNpcId] = useState<string>('');
  const [craftingStation, setCraftingStation] = useState<'cooking' | 'alchemy'>('cooking');

  const [player, setPlayer] = useState<PlayerState>(() => createInitialPlayerState());
  const [settings, setSettings] = useState<GameSettings>(() => createDefaultSettings());
  const [hud, setHud] = useState<HudSnapshot>(() => createInitialHud());
  const [toasts, setToasts] = useState<HudToast[]>([]);
  const [autoTouch, setAutoTouch] = useState<boolean>(() => detectTouchViewport());
  const [saveExists, setSaveExists] = useState<boolean>(() => hasAnySave());

  const isTouchMode =
    settings.controlMode === 'touch'
      ? true
      : settings.controlMode === 'desktop'
        ? false
        : autoTouch;

  const pushToast = useCallback((message: string, tone: HudToast['tone'] = 'info') => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const openModal = useCallback(
    (
      modal: ActiveModal,
      payload?: { npcId?: string; craftingStation?: 'cooking' | 'alchemy' },
    ) => {
      if (payload?.npcId) setActiveNpcId(payload.npcId);
      if (payload?.craftingStation) setCraftingStation(payload.craftingStation);
      setActiveModal(modal);
      engineRef.current?.setModalPaused(modal !== 'none');
    },
    [],
  );

  const closeModal = useCallback(() => {
    setActiveModal('none');
    engineRef.current?.setModalPaused(false);
  }, []);

  const handleShortcutModal = useCallback((modal: ActiveModal) => {
    setActiveModal((current) => {
      const next: ActiveModal =
        current === modal ? 'none' : modal === 'pause' && current !== 'none' ? 'none' : modal;
      engineRef.current?.setModalPaused(next !== 'none');
      return next;
    });
  }, []);

  // Track responsive touch viewport automatically
  useEffect(() => {
    const onResize = () => setAutoTouch(detectTouchViewport());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Mount Three.js GameEngine once
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const engine = new GameEngine(host, player, settings, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onPlayerSync: (nextPlayer) => setPlayer({ ...nextPlayer }),
      onOpenModal: (modal, payload) => openModal(modal, payload),
      onToast: (msg, tone) => pushToast(msg, tone),
      onShortcutModal: (modal) => handleShortcutModal(modal),
    });

    engineRef.current = engine;
    setEngineInstance(engine);
    return () => {
      engine.dispose();
      engineRef.current = null;
      setEngineInstance(null);
    };
    // Intentionally mounted once for persistent WebGL context
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncFromEngine = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.syncRig();
    setPlayer({ ...eng.getPlayer() });
  }, []);

  // === MAIN MENU ACTIONS ===
  const handleStartNewGame = () => {
    const fresh = createInitialPlayerState();
    engineRef.current?.loadPlayerState(fresh);
    setPlayer({ ...fresh });
    setInMenu(false);
    setActiveModal('none');
    engineRef.current?.startPlaying(isTouchMode);
    pushToast('Selamat datang di Pusat Kota Aethergard! Temui Komandan Arga di utara alun-alun.', 'info');
  };

  const handleContinue = () => {
    const latest = loadLatestSave();
    if (!latest) {
      handleStartNewGame();
      return;
    }
    engineRef.current?.loadPlayerState(latest.player);
    engineRef.current?.applySettings(latest.settings);
    setPlayer({ ...latest.player });
    setSettings({ ...latest.settings });
    setInMenu(false);
    setActiveModal('none');
    engineRef.current?.startPlaying(isTouchMode);
    pushToast('Petualangan dilanjutkan.', 'success');
  };

  const handleLoadSlot = (slotId: SaveSlotId) => {
    const loaded = loadGameFromSlot(slotId);
    if (!loaded) return;
    engineRef.current?.loadPlayerState(loaded.player);
    engineRef.current?.applySettings(loaded.settings);
    setPlayer({ ...loaded.player });
    setSettings({ ...loaded.settings });
    setInMenu(false);
    setActiveModal('none');
    engineRef.current?.startPlaying(isTouchMode);
    pushToast('Catatan penyimpanan berhasil dimuat.', 'success');
  };

  const handleSaveSlot = (slotId: SaveSlotId) => {
    const eng = engineRef.current;
    if (!eng) return;
    const ok = saveGameToSlot(slotId, eng.getPlayer(), settings);
    if (ok) {
      setSaveExists(true);
      eng.audio.playCoin();
      pushToast('Permainan berhasil disimpan.', 'success');
    }
  };

  const handleImportSave = (data: SaveData) => {
    engineRef.current?.loadPlayerState(data.player);
    engineRef.current?.applySettings(data.settings);
    setPlayer({ ...data.player });
    setSettings({ ...data.settings });
    closeModal();
    pushToast('Save JSON berhasil diimpor!', 'success');
  };

  const handleReturnToMenu = () => {
    const eng = engineRef.current;
    if (eng) {
      saveGameToSlot('autosave', eng.getPlayer(), settings);
      setSaveExists(true);
      eng.returnToMenu();
    }
    setActiveModal('none');
    setInMenu(true);
  };

  // === RPG MODAL ACTION HANDLERS ===
  const handleUpgradeItem = (uid: string, useProtection: boolean) => {
    const eng = engineRef.current;
    if (!eng) return { ok: false, succeeded: false, message: 'Mesin belum siap.' };
    const p = eng.getPlayer();
    const res = performEquipmentUpgrade(p, uid, useProtection);
    if (res.ok) {
      eng.audio.playForge(res.succeeded);
      if (res.succeeded) {
        const notes = updateQuestProgress(p, { kind: 'upgrade' });
        notes.forEach((m) => pushToast(m, 'success'));
      }
      syncFromEngine();
    }
    return res;
  };

  const handleAttachRune = (weaponUid: string, runeItemId: string) => {
    const eng = engineRef.current;
    if (!eng) return { ok: false, message: 'Mesin belum siap.' };
    const res = attachRuneToWeapon(eng.getPlayer(), weaponUid, runeItemId);
    if (res.ok) {
      eng.audio.playSkill('magic');
      syncFromEngine();
    }
    return res;
  };

  const handleBuyItem = (itemId: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const p = eng.getPlayer();
    const res = buyShopItem(p, itemId, 1);
    if (res.ok) {
      eng.audio.playCoin();
      updateQuestProgress(p, { kind: 'collect' }).forEach((m) => pushToast(m, 'success'));
      pushToast(res.message, 'success');
      syncFromEngine();
    } else {
      pushToast(res.message, 'warn');
    }
  };

  const handleSellItem = (uid: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const res = sellInventoryItem(eng.getPlayer(), uid, 1);
    if (res.ok) {
      eng.audio.playCoin();
      pushToast(res.message, 'info');
      syncFromEngine();
    } else {
      pushToast(res.message, 'warn');
    }
  };

  const handleCraft = (recipeId: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const res = craftRecipe(eng.getPlayer(), recipeId);
    if (res.ok) {
      eng.audio.playForge(true);
      pushToast(res.message, 'success');
      syncFromEngine();
    } else {
      pushToast(res.message, 'warn');
    }
  };

  const handleEquip = (uid: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    if (equipItem(eng.getPlayer(), uid)) {
      eng.audio.playGather();
      syncFromEngine();
    }
  };

  const handleUnequip = (slot: EquipmentSlotKey) => {
    const eng = engineRef.current;
    if (!eng) return;
    unequipSlot(eng.getPlayer(), slot);
    syncFromEngine();
  };

  const handleConsume = (uid: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const res = consumeItem(eng.getPlayer(), uid);
    if (res.ok) {
      eng.audio.playConsume();
      pushToast(res.message, 'success');
      syncFromEngine();
    }
  };

  const handleRestInn = () => {
    const eng = engineRef.current;
    if (!eng) return;
    const res = restAtInn(eng.getPlayer(), 25);
    if (res.ok) {
      eng.audio.playSkill('heal');
      pushToast(res.message, 'success');
      syncFromEngine();
      closeModal();
    } else {
      pushToast(res.message, 'warn');
    }
  };

  const handleBuyHorse = () => {
    const eng = engineRef.current;
    if (!eng) return;
    const res = buyHorse(eng.getPlayer());
    if (res.ok) {
      eng.audio.playLevelUp();
      pushToast(res.message, 'success');
      syncFromEngine();
    } else {
      pushToast(res.message, 'warn');
    }
  };

  const handleAcceptQuest = (questId: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const res = acceptQuest(eng.getPlayer(), questId);
    if (res.ok) {
      eng.audio.playCoin();
      pushToast(res.message, 'info');
      syncFromEngine();
    }
  };

  const handleClaimQuest = (questId: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const res = claimQuestReward(eng.getPlayer(), questId);
    if (res.ok) {
      eng.audio.playLevelUp();
      pushToast(res.message, 'success');
      syncFromEngine();
    }
  };

  const handleAllocateAttr = (attr: keyof Attributes) => {
    const eng = engineRef.current;
    if (!eng) return;
    if (allocateAttribute(eng.getPlayer(), attr)) {
      eng.audio.playCoin();
      syncFromEngine();
    }
  };

  const handleUpgradeSkill = (skillId: string) => {
    const eng = engineRef.current;
    if (!eng) return;
    const res = upgradeSkillLevel(eng.getPlayer(), skillId);
    if (res.ok) {
      eng.audio.playLevelUp();
      pushToast(res.message, 'success');
      syncFromEngine();
    } else {
      pushToast(res.message, 'warn');
    }
  };

  const handleEquipSkill = (skillId: string, slot: 0 | 1 | 2 | 3) => {
    const eng = engineRef.current;
    if (!eng) return;
    if (equipSkillToSlot(eng.getPlayer(), skillId, slot)) {
      syncFromEngine();
    }
  };

  const handleUpdateSettings = (next: GameSettings) => {
    setSettings(next);
    engineRef.current?.applySettings(next);
  };

  return (
    <main className="game-root">
      {/* Real-Time Three.js 3D WebGL Viewport */}
      <div ref={canvasHostRef} className="game-canvas-host" />

      {/* Title Screen */}
      {inMenu && (
        <MainMenu
          hasSavedGame={saveExists}
          onNewGame={handleStartNewGame}
          onContinue={handleContinue}
          onLoadSlot={handleLoadSlot}
        />
      )}

      {/* Active In-Game HUD & Mobile Touch Layer */}
      {!inMenu && (
        <HudOverlay
          engine={engineInstance}
          player={player}
          hud={hud}
          toasts={toasts}
          isTouchMode={isTouchMode}
          onOpenModal={(modal) => openModal(modal)}
        />
      )}

      {/* Active RPG Modals */}
      {!inMenu && activeModal === 'dialogue' && activeNpcId && (
        <DialogueModal
          npcId={activeNpcId}
          player={player}
          onClose={closeModal}
          onOpenBlacksmith={() => openModal('blacksmith')}
          onOpenShop={(npcId) => openModal('shop', { npcId })}
          onOpenCrafting={(st) => openModal('crafting', { craftingStation: st })}
          onRestInn={handleRestInn}
          onBuyHorse={handleBuyHorse}
          onAcceptQuest={handleAcceptQuest}
          onClaimQuest={handleClaimQuest}
        />
      )}

      {!inMenu && activeModal === 'blacksmith' && (
        <BlacksmithModal
          player={player}
          onClose={closeModal}
          onUpgradeItem={handleUpgradeItem}
          onAttachRune={handleAttachRune}
        />
      )}

      {!inMenu && activeModal === 'shop' && activeNpcId && (
        <ShopModal
          npcId={activeNpcId}
          player={player}
          onClose={closeModal}
          onBuy={handleBuyItem}
          onSell={handleSellItem}
        />
      )}

      {!inMenu && activeModal === 'crafting' && (
        <CraftingModal
          station={craftingStation}
          player={player}
          onClose={closeModal}
          onCraft={handleCraft}
        />
      )}

      {!inMenu && activeModal === 'inventory' && (
        <InventoryModal
          player={player}
          onClose={closeModal}
          onEquip={handleEquip}
          onUnequip={handleUnequip}
          onConsume={handleConsume}
        />
      )}

      {!inMenu && activeModal === 'character' && (
        <SkillCharacterModal
          player={player}
          onClose={closeModal}
          onAllocateAttr={handleAllocateAttr}
          onUpgradeSkill={handleUpgradeSkill}
          onEquipSkill={handleEquipSkill}
        />
      )}

      {!inMenu && activeModal === 'quests' && (
        <QuestBestiaryModal
          player={player}
          onClose={closeModal}
          onTrackQuest={(qId) => {
            if (!engineRef.current) return;
            engineRef.current.getPlayer().trackedQuestId = qId;
            syncFromEngine();
          }}
          onClaimQuest={handleClaimQuest}
        />
      )}

      {!inMenu && activeModal === 'map' && (
        <WorldMapModal
          player={player}
          onClose={closeModal}
          onFastTravel={(x, z, name) => engineRef.current?.fastTravelTo(x, z, name)}
        />
      )}

      {!inMenu && activeModal === 'pause' && (
        <PauseSettingsModal
          player={player}
          settings={settings}
          onClose={closeModal}
          onUpdateSettings={handleUpdateSettings}
          onSaveSlot={handleSaveSlot}
          onLoadSlot={handleLoadSlot}
          onImportSave={handleImportSave}
          onReturnToMenu={handleReturnToMenu}
        />
      )}
    </main>
  );
}

export default App;
