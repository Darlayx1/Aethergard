import { useState } from 'react';
import { Award, BookOpen, CheckCircle2, Skull, X } from 'lucide-react';
import { ENEMY_ARCHETYPES } from '../game/data/enemies';
import { QUESTS } from '../game/data/quests';
import type { PlayerState } from '../game/types';

interface QuestBestiaryModalProps {
  player: PlayerState;
  onClose: () => void;
  onTrackQuest: (questId: string) => void;
  onClaimQuest: (questId: string) => void;
}

const CATEGORY_LABEL = {
  main: 'Cerita Utama',
  side: 'Misi Sampingan',
  bounty: 'Bounty Boss',
};

export function QuestBestiaryModal({
  player,
  onClose,
  onTrackQuest,
  onClaimQuest,
}: QuestBestiaryModalProps) {
  const [tab, setTab] = useState<'quests' | 'bestiary'>('quests');

  const activeQuests = Object.values(player.quests).filter((q) => q.status !== 'completed');
  const completedQuests = Object.values(player.quests).filter((q) => q.status === 'completed');
  const allEnemies = Object.values(ENEMY_ARCHETYPES);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="ag-panel modal-shell" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-header-left">
            <div className="modal-header-icon">
              <BookOpen size={18} />
            </div>
            <div>
              <h2 className="modal-title">Jurnal Petualangan &amp; Bestiary</h2>
              <div className="modal-subtitle">
                Misi aktif, catatan buruan, dan ensiklopedia monster Aethergard
              </div>
            </div>
          </div>
          <button className="ag-icon-btn" onClick={onClose} aria-label="Tutup">
            <X size={18} />
          </button>
        </div>

        <div className="modal-tabs">
          <button
            className={`modal-tab ${tab === 'quests' ? 'active' : ''}`}
            onClick={() => setTab('quests')}
          >
            <BookOpen size={14} /> Jurnal Misi ({activeQuests.length})
          </button>
          <button
            className={`modal-tab ${tab === 'bestiary' ? 'active' : ''}`}
            onClick={() => setTab('bestiary')}
          >
            <Skull size={14} /> Bestiary ({Object.keys(player.bestiary).length}/{allEnemies.length})
          </button>
        </div>

        <div className="modal-body single ag-scroll">
          {tab === 'quests' ? (
            <div className="ag-list">
              {activeQuests.map((q) => {
                const def = QUESTS[q.questId];
                if (!def) return null;
                const isTracked = player.trackedQuestId === q.questId;
                return (
                  <div
                    key={q.questId}
                    className={`ag-row ${isTracked ? 'selected' : ''}`}
                    style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div className="ag-row-title">
                        <span>{def.title}</span>
                        <span className="ag-chip">{CATEGORY_LABEL[def.category]}</span>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {q.status === 'ready_to_turn_in' ? (
                          <button
                            className="ag-btn ag-btn-primary ag-btn-sm"
                            onClick={() => onClaimQuest(q.questId)}
                          >
                            <Award size={14} /> Klaim Hadiah
                          </button>
                        ) : (
                          <button
                            className="ag-btn ag-btn-secondary ag-btn-sm"
                            disabled={isTracked}
                            onClick={() => onTrackQuest(q.questId)}
                          >
                            {isTracked ? 'Sedang Dilacak' : 'Lacak di HUD'}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="ag-row-meta">{def.description}</div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {q.objectives.map((obj) => (
                        <div
                          key={obj.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: 12.5,
                            color: obj.current >= obj.required ? '#7ed195' : 'var(--text-primary)',
                          }}
                        >
                          <span>• {obj.description}</span>
                          <strong>
                            {obj.current}/{obj.required}
                          </strong>
                        </div>
                      ))}
                    </div>

                    <div className="ag-row-meta" style={{ color: 'var(--text-gold)' }}>
                      Hadiah: +{def.rewards.exp} EXP • +{def.rewards.gold} Emas • +
                      {def.rewards.reputation} Reputasi
                    </div>
                  </div>
                );
              })}

              {completedQuests.length > 0 && (
                <>
                  <h3 className="ag-heading" style={{ fontSize: 13.5, marginTop: 8 }}>
                    Misi Selesai ({completedQuests.length})
                  </h3>
                  {completedQuests.map((q) => {
                    const def = QUESTS[q.questId];
                    if (!def) return null;
                    return (
                      <div key={q.questId} className="ag-row" style={{ opacity: 0.72 }}>
                        <div className="ag-row-title">
                          <CheckCircle2 size={15} color="#79d193" />
                          <span>{def.title}</span>
                        </div>
                        <span className="ag-chip">Selesai</span>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          ) : (
            <div className="ag-list">
              {allEnemies.map((arch) => {
                const record = player.bestiary[arch.id];
                return (
                  <div key={arch.id} className="ag-row" style={{ alignItems: 'flex-start' }}>
                    <div className="ag-row-main">
                      <div className="ag-row-title">
                        <span style={{ color: arch.isBoss ? '#f0827a' : 'var(--text-primary)' }}>
                          {arch.name}
                          {arch.title ? ` — ${arch.title}` : ''}
                        </span>
                        <span className="ag-chip">Lv.{arch.baseLevel}+</span>
                        {arch.isBoss && (
                          <span className="ag-chip" style={{ color: '#f0827a' }}>
                            WORLD BOSS
                          </span>
                        )}
                      </div>
                      <div className="ag-row-meta">
                        {record
                          ? arch.description
                          : 'Belum pernah dikalahkan. Jelajahi wilayah lebih jauh dari Pusat Kota untuk menemuinya.'}
                      </div>
                      <div className="ag-row-meta" style={{ marginTop: 4, color: 'var(--text-gold)' }}>
                        Kelemahan: {arch.weakness}
                      </div>
                    </div>
                    <span className="ag-chip">
                      {record ? `${record.kills}× Dikalahkan` : 'Belum Ditemui'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
