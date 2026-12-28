import { useState } from 'react';
import { Award, Plus, Shield, Sparkles, X, Zap } from 'lucide-react';
import { SKILL_LIST } from '../game/data/skills';
import { getReputationRank, REPUTATION_RANKS } from '../game/systems/CraftingEconomySystem';
import { computeDerivedStats } from '../game/systems/InventorySystem';
import type { Attributes, PlayerState } from '../game/types';

interface SkillCharacterModalProps {
  player: PlayerState;
  onClose: () => void;
  onAllocateAttr: (attr: keyof Attributes) => void;
  onUpgradeSkill: (skillId: string) => void;
  onEquipSkill: (skillId: string, slot: 0 | 1 | 2 | 3) => void;
}

const ATTR_INFO: Array<{ key: keyof Attributes; label: string; desc: string }> = [
  { key: 'str', label: 'Kekuatan (STR)', desc: 'Meningkatkan serangan senjata & serangan berat' },
  { key: 'vit', label: 'Vitalitas (VIT)', desc: 'Meningkatkan Nyawa maksimal & daya tahan luka' },
  { key: 'agi', label: 'Kelincahan (AGI)', desc: 'Meningkatkan peluang Kritikal & kecepatan gerak' },
  { key: 'int', label: 'Kecerdasan (INT)', desc: 'Meningkatkan Mana maksimal, regen & damage Skill Aether' },
  { key: 'end', label: 'Daya Tahan (END)', desc: 'Meningkatkan Energi maksimal, regen & pertahanan dasar' },
];

export function SkillCharacterModal({
  player,
  onClose,
  onAllocateAttr,
  onUpgradeSkill,
  onEquipSkill,
}: SkillCharacterModalProps) {
  const [tab, setTab] = useState<'skills' | 'attributes' | 'reputation'>('skills');
  const stats = computeDerivedStats(player);
  const rank = getReputationRank(player.reputation);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="ag-panel modal-shell" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-header-left">
            <div className="modal-header-icon">
              <Zap size={18} />
            </div>
            <div>
              <h2 className="modal-title">Karakter &amp; Skill Khusus</h2>
              <div className="modal-subtitle">
                Lv. {player.level} • Poin Atribut: {player.statPoints} • Poin Skill:{' '}
                {player.skillPoints}
              </div>
            </div>
          </div>
          <button className="ag-icon-btn" onClick={onClose} aria-label="Tutup">
            <X size={18} />
          </button>
        </div>

        <div className="modal-tabs">
          <button
            className={`modal-tab ${tab === 'skills' ? 'active' : ''}`}
            onClick={() => setTab('skills')}
          >
            <Sparkles size={14} /> 6 Skill Aether
          </button>
          <button
            className={`modal-tab ${tab === 'attributes' ? 'active' : ''}`}
            onClick={() => setTab('attributes')}
          >
            <Shield size={14} /> Atribut ({player.statPoints})
          </button>
          <button
            className={`modal-tab ${tab === 'reputation' ? 'active' : ''}`}
            onClick={() => setTab('reputation')}
          >
            <Award size={14} /> Reputasi &amp; Gelar
          </button>
        </div>

        <div className="modal-body single ag-scroll">
          {tab === 'skills' && (
            <div className="ag-list">
              {SKILL_LIST.map((skill) => {
                const lvl = player.skillLevels[skill.id] ?? 0;
                const locked = player.level < skill.unlockLevel;
                const equippedSlot = player.equippedSkills.indexOf(skill.id);
                return (
                  <div key={skill.id} className="ag-row" style={{ alignItems: 'flex-start' }}>
                    <div className="ag-row-main">
                      <div className="ag-row-title">
                        <span style={{ color: skill.color }}>{skill.name}</span>
                        <span className="ag-chip">
                          {locked ? `Terbuka Lv.${skill.unlockLevel}` : `Lv.${lvl}/5`}
                        </span>
                        {equippedSlot !== -1 && (
                          <span className="ag-chip" style={{ color: 'var(--text-gold-bright)' }}>
                            Slot {equippedSlot + 1}
                          </span>
                        )}
                      </div>
                      <div className="ag-row-meta">{skill.description}</div>
                      <div className="ag-row-meta" style={{ marginTop: 4, color: 'var(--text-gold)' }}>
                        Mana: {skill.manaCost} • Energi: {skill.staminaCost} • Cooldown:{' '}
                        {skill.cooldown} dtk
                      </div>

                      {!locked && lvl > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                          {([0, 1, 2, 3] as const).map((slotIdx) => (
                            <button
                              key={slotIdx}
                              className={`ag-btn ag-btn-sm ${
                                equippedSlot === slotIdx ? 'ag-btn-primary' : 'ag-btn-secondary'
                              }`}
                              onClick={() => onEquipSkill(skill.id, slotIdx)}
                            >
                              Slot {slotIdx + 1}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      className="ag-btn ag-btn-primary ag-btn-sm"
                      disabled={locked || lvl >= 5 || player.skillPoints <= 0}
                      onClick={() => onUpgradeSkill(skill.id)}
                    >
                      <Plus size={14} /> Tingkatkan
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'attributes' && (
            <>
              <div className="stat-summary-grid">
                <div className="stat-box">
                  <span className="stat-box-label">Nyawa Maksimal</span>
                  <span className="stat-box-val">{stats.maxHp}</span>
                </div>
                <div className="stat-box">
                  <span className="stat-box-label">Mana Maksimal</span>
                  <span className="stat-box-val">{stats.maxMana}</span>
                </div>
                <div className="stat-box">
                  <span className="stat-box-label">Energi Maksimal</span>
                  <span className="stat-box-val">{stats.maxStamina}</span>
                </div>
                <div className="stat-box">
                  <span className="stat-box-label">Serangan / Pertahanan</span>
                  <span className="stat-box-val">
                    {stats.attack} / {stats.defense}
                  </span>
                </div>
              </div>

              <div className="ag-list">
                {ATTR_INFO.map((item) => (
                  <div key={item.key} className="ag-row">
                    <div className="ag-row-main">
                      <div className="ag-row-title">
                        {item.label}:{' '}
                        <span style={{ color: 'var(--text-gold-bright)' }}>
                          {player.attributes[item.key]}
                        </span>
                      </div>
                      <div className="ag-row-meta">{item.desc}</div>
                    </div>
                    <button
                      className="ag-btn ag-btn-primary ag-btn-sm"
                      disabled={player.statPoints <= 0}
                      onClick={() => onAllocateAttr(item.key)}
                    >
                      <Plus size={14} /> +1
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'reputation' && (
            <>
              <div className="forge-compare">
                <div className="forge-stat-diff">
                  <span>Gelar Saat Ini</span>
                  <strong style={{ color: 'var(--text-gold-bright)' }}>{rank.title}</strong>
                </div>
                <div className="forge-stat-diff">
                  <span>Total Reputasi Aethergard</span>
                  <strong>{player.reputation} Poin</strong>
                </div>
                <div className="forge-stat-diff">
                  <span>Diskon Seluruh Toko</span>
                  <strong style={{ color: '#79d193' }}>
                    {Math.round(rank.shopDiscount * 100)}%
                  </strong>
                </div>
              </div>

              <div className="ag-list">
                {REPUTATION_RANKS.map((r) => {
                  const reached = player.reputation >= r.minRep;
                  return (
                    <div
                      key={r.title}
                      className={`ag-row ${r.title === rank.title ? 'selected' : ''}`}
                    >
                      <div className="ag-row-main">
                        <div className="ag-row-title">{r.title}</div>
                        <div className="ag-row-meta">
                          Minimal {r.minRep} Reputasi • Diskon Toko{' '}
                          {Math.round(r.shopDiscount * 100)}%
                        </div>
                      </div>
                      <span className="ag-chip" style={{ color: reached ? '#79d193' : undefined }}>
                        {reached ? 'Tercapai' : 'Terkunci'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
