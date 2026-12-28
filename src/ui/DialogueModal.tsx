import { useState } from 'react';
import {
  Award,
  BedDouble,
  Flame,
  FlaskConical,
  Footprints,
  Hammer,
  MessageSquare,
  ScrollText,
  ShoppingBag,
  X,
} from 'lucide-react';
import { getNpcById } from '../game/data/npcs';
import { QUESTS } from '../game/data/quests';
import { HORSE_PRICE } from '../game/systems/CraftingEconomySystem';
import { getAvailableQuestsForNpc } from '../game/systems/ProgressionQuestSystem';
import type { PlayerState } from '../game/types';

interface DialogueModalProps {
  npcId: string;
  player: PlayerState;
  onClose: () => void;
  onOpenBlacksmith: () => void;
  onOpenShop: (npcId: string) => void;
  onOpenCrafting: (station: 'cooking' | 'alchemy') => void;
  onRestInn: () => void;
  onBuyHorse: () => void;
  onAcceptQuest: (questId: string) => void;
  onClaimQuest: (questId: string) => void;
}

export function DialogueModal({
  npcId,
  player,
  onClose,
  onOpenBlacksmith,
  onOpenShop,
  onOpenCrafting,
  onRestInn,
  onBuyHorse,
  onAcceptQuest,
  onClaimQuest,
}: DialogueModalProps) {
  const npc = getNpcById(npcId);
  const [rumorIdx, setRumorIdx] = useState<number | null>(null);

  if (!npc) return null;

  const isNight = player.worldTimeHours < 6 || player.worldTimeHours >= 19;
  const greeting =
    player.reputation >= 180 && npc.greetings.highRep
      ? npc.greetings.highRep
      : isNight
        ? npc.greetings.night
        : npc.greetings.day;

  const displayedText = rumorIdx !== null ? npc.rumors[rumorIdx] : greeting;

  const availableQuests = getAvailableQuestsForNpc(player, npc.id);
  const turnInQuests = Object.values(player.quests).filter(
    (q) =>
      q.status === 'ready_to_turn_in' &&
      (QUESTS[q.questId]?.giverNpcId === npc.id || npc.service === 'guild'),
  );

  const cycleRumor = () => {
    if (npc.rumors.length === 0) return;
    setRumorIdx((prev) => (prev === null ? 0 : (prev + 1) % npc.rumors.length));
  };

  return (
    <div className="dialogue-backdrop" onClick={onClose}>
      <div className="ag-panel dialogue-box" onClick={(e) => e.stopPropagation()}>
        <div className="dialogue-speaker-row">
          <div>
            <h2 className="dialogue-speaker-name">{npc.name}</h2>
            <div className="dialogue-speaker-role">
              {npc.role} • {npc.locationName}
            </div>
          </div>
          <button className="ag-icon-btn" onClick={onClose} aria-label="Tutup dialog">
            <X size={18} />
          </button>
        </div>

        <p className="dialogue-text">“{displayedText}”</p>

        {/* Quest Turn-In & Accept Actions */}
        {(turnInQuests.length > 0 || availableQuests.length > 0) && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {turnInQuests.map((q) => {
              const def = QUESTS[q.questId];
              return (
                <button
                  key={q.questId}
                  className="ag-btn ag-btn-primary"
                  onClick={() => onClaimQuest(q.questId)}
                >
                  <Award size={16} />
                  <span>Klaim Hadiah Misi: {def.title}</span>
                </button>
              );
            })}
            {availableQuests.slice(0, 3).map((qId) => {
              const def = QUESTS[qId];
              return (
                <button
                  key={qId}
                  className="ag-btn ag-btn-secondary"
                  onClick={() => onAcceptQuest(qId)}
                >
                  <ScrollText size={15} color="var(--text-gold)" />
                  <span>
                    Terima {def.category === 'bounty' ? 'Bounty' : 'Misi'}: {def.title} (Lv.
                    {def.recommendedLevel})
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* NPC Service Actions */}
        <div className="dialogue-options">
          {npc.service === 'blacksmith' && (
            <button
              id="btn-open-blacksmith"
              className="ag-btn ag-btn-primary"
              onClick={onOpenBlacksmith}
            >
              <Hammer size={16} />
              <span>Tempa Senjata &amp; Zirah (+10 / Rune)</span>
            </button>
          )}

          {npc.shopInventory && npc.shopInventory.length > 0 && (
            <button
              id="btn-open-shop"
              className="ag-btn ag-btn-primary"
              onClick={() => onOpenShop(npc.id)}
            >
              <ShoppingBag size={16} />
              <span>Buka Toko &amp; Jual Barang</span>
            </button>
          )}

          {npc.service === 'alchemy_shop' && (
            <button
              className="ag-btn ag-btn-secondary"
              onClick={() => onOpenCrafting('alchemy')}
            >
              <FlaskConical size={16} />
              <span>Meja Alkimia &amp; Peleburan</span>
            </button>
          )}

          {npc.service === 'inn' && (
            <>
              <button className="ag-btn ag-btn-primary" onClick={onRestInn}>
                <BedDouble size={16} />
                <span>Istirahat Hingga Pagi (25 Emas)</span>
              </button>
              <button
                className="ag-btn ag-btn-secondary"
                onClick={() => onOpenCrafting('cooking')}
              >
                <Flame size={16} />
                <span>Gunakan Tungku Memasak</span>
              </button>
            </>
          )}

          {npc.service === 'stable' && (
            <button
              className="ag-btn ag-btn-primary"
              disabled={player.ownsHorse}
              onClick={onBuyHorse}
            >
              <Footprints size={16} />
              <span>
                {player.ownsHorse
                  ? 'Kuda Perang Sudah Dimiliki'
                  : `Beli Kuda Perang (${HORSE_PRICE} Emas)`}
              </span>
            </button>
          )}

          {npc.rumors.length > 0 && (
            <button className="ag-btn ag-btn-secondary" onClick={cycleRumor}>
              <MessageSquare size={15} />
              <span>Tanyakan Kabar &amp; Petunjuk</span>
            </button>
          )}

          <button className="ag-btn ag-btn-secondary" onClick={onClose}>
            Sampai Jumpa
          </button>
        </div>
      </div>
    </div>
  );
}
