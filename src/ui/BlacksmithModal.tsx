import { useState } from 'react';
import { Coins, Hammer, ShieldCheck, Sparkles, X } from 'lucide-react';
import { getItemDef, RARITY_LABEL } from '../game/data/items';
import {
  countItem,
  getEffectiveArmorDefense,
  getEffectiveWeaponAttack,
  isItemEquipped,
} from '../game/systems/InventorySystem';
import {
  getUpgradeRequirement,
  isUpgradeableItem,
} from '../game/systems/UpgradeSystem';
import type { PlayerState } from '../game/types';

interface BlacksmithModalProps {
  player: PlayerState;
  onClose: () => void;
  onUpgradeItem: (
    itemUid: string,
    useProtectionStone: boolean,
  ) => { ok: boolean; succeeded: boolean; message: string };
  onAttachRune: (
    weaponUid: string,
    runeItemId: string,
  ) => { ok: boolean; message: string };
}

export function BlacksmithModal({
  player,
  onClose,
  onUpgradeItem,
  onAttachRune,
}: BlacksmithModalProps) {
  const [tab, setTab] = useState<'forge' | 'rune'>('forge');
  const upgradeables = player.inventory.filter(isUpgradeableItem);
  const weapons = player.inventory.filter(
    (i) => getItemDef(i.itemId).category === 'weapon',
  );
  const ownedRunes = player.inventory.filter(
    (i) => getItemDef(i.itemId).category === 'rune',
  );

  const [selectedUid, setSelectedUid] = useState<string>(
    player.equipment.weapon ?? upgradeables[0]?.uid ?? '',
  );
  const [useProtect, setUseProtect] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  const selectedItem =
    (tab === 'forge' ? upgradeables : weapons).find((i) => i.uid === selectedUid) ??
    (tab === 'forge' ? upgradeables[0] : weapons[0]) ??
    null;

  const selectedDef = selectedItem ? getItemDef(selectedItem.itemId) : null;
  const req = selectedItem ? getUpgradeRequirement(selectedItem) : null;
  const protectionCount = countItem(player, 'protection_stone');

  const handleForge = () => {
    if (!selectedItem) return;
    const res = onUpgradeItem(selectedItem.uid, useProtect);
    setFeedback({ ok: res.succeeded, text: res.message });
  };

  const handleRune = (runeItemId: string) => {
    if (!selectedItem) return;
    const res = onAttachRune(selectedItem.uid, runeItemId);
    setFeedback({ ok: res.ok, text: res.message });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="ag-panel modal-shell" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-header-left">
            <div className="modal-header-icon">
              <Hammer size={18} />
            </div>
            <div>
              <h2 className="modal-title">Pandai Besi &amp; Penempaan</h2>
              <div className="modal-subtitle">
                Perkuat senjata &amp; zirah hingga +10 atau sematkan Batu Rune Aether
              </div>
            </div>
          </div>
          <div className="modal-header-right">
            <span className="ag-chip" style={{ color: 'var(--text-gold-bright)' }}>
              <Coins size={13} color="var(--text-gold)" /> {player.gold} Emas
            </span>
            <button className="ag-icon-btn" onClick={onClose} aria-label="Tutup">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="modal-tabs">
          <button
            className={`modal-tab ${tab === 'forge' ? 'active' : ''}`}
            onClick={() => {
              setTab('forge');
              setFeedback(null);
            }}
          >
            <Hammer size={14} /> Perkuat Senjata &amp; Armor
          </button>
          <button
            className={`modal-tab ${tab === 'rune' ? 'active' : ''}`}
            onClick={() => {
              setTab('rune');
              setFeedback(null);
            }}
          >
            <Sparkles size={14} /> Pasang Batu Rune Aether
          </button>
        </div>

        <div className="modal-body">
          {/* Left List */}
          <div className="modal-pane ag-scroll">
            <div className="ag-list">
              {(tab === 'forge' ? upgradeables : weapons).map((item) => {
                const def = getItemDef(item.itemId);
                const equipped = isItemEquipped(player, item.uid);
                const statVal =
                  def.category === 'weapon'
                    ? `Serangan ${getEffectiveWeaponAttack(item)}`
                    : `Pertahanan ${getEffectiveArmorDefense(item)}`;
                return (
                  <button
                    key={item.uid}
                    className={`ag-row ${selectedItem?.uid === item.uid ? 'selected' : ''}`}
                    onClick={() => {
                      setSelectedUid(item.uid);
                      setFeedback(null);
                    }}
                  >
                    <div className="ag-row-main">
                      <div className="ag-row-title">
                        <span className={`rarity-${def.rarity}`}>
                          {def.name}
                          {item.upgradeLevel > 0 ? ` +${item.upgradeLevel}` : ''}
                        </span>
                        {equipped && <span className="ag-chip">Dipakai</span>}
                      </div>
                      <div className="ag-row-meta">
                        {statVal}
                        {item.runeId ? ` • ${getItemDef(item.runeId).name}` : ''}
                      </div>
                    </div>
                  </button>
                );
              })}
              {(tab === 'forge' ? upgradeables : weapons).length === 0 && (
                <p style={{ color: 'var(--text-secondary)' }}>
                  Belum ada peralatan yang bisa ditempa.
                </p>
              )}
            </div>
          </div>

          {/* Right Forge / Rune Action Pane */}
          <div className="modal-pane ag-scroll">
            {selectedItem && selectedDef ? (
              tab === 'forge' ? (
                <>
                  <div>
                    <h3 className={`ag-heading rarity-${selectedDef.rarity}`} style={{ fontSize: 16 }}>
                      {selectedDef.name}
                      {selectedItem.upgradeLevel > 0 ? ` +${selectedItem.upgradeLevel}` : ''}
                    </h3>
                    <div className="modal-subtitle">
                      Tingkat Kelangkaan: {RARITY_LABEL[selectedDef.rarity]}
                    </div>
                  </div>

                  {req ? (
                    <div className="forge-compare">
                      <div className="forge-stat-diff">
                        <span>Tingkat Tempa</span>
                        <span>
                          +{selectedItem.upgradeLevel} →{' '}
                          <span className="forge-stat-next">+{req.nextLevel}</span>
                        </span>
                      </div>
                      <div className="forge-stat-diff">
                        <span>{req.currentStatLabel}</span>
                        <span>
                          {req.currentStatValue} →{' '}
                          <span className="forge-stat-next">
                            {req.nextStatValue} (+{req.nextStatValue - req.currentStatValue})
                          </span>
                        </span>
                      </div>
                      <div className="forge-stat-diff">
                        <span>Peluang Berhasil</span>
                        <strong style={{ color: req.successRate >= 0.8 ? '#79d193' : '#e8a750' }}>
                          {Math.round(req.successRate * 100)}%
                        </strong>
                      </div>
                      <div className="forge-stat-diff">
                        <span>Kebutuhan Bahan</span>
                        <span
                          style={{
                            color:
                              countItem(player, req.materialId) >= req.materialQty
                                ? 'var(--text-primary)'
                                : '#eb6d66',
                          }}
                        >
                          {getItemDef(req.materialId).name} ({countItem(player, req.materialId)}/
                          {req.materialQty})
                        </span>
                      </div>
                      <div className="forge-stat-diff">
                        <span>Biaya Emas</span>
                        <strong
                          style={{
                            color:
                              player.gold >= req.goldCost ? 'var(--text-gold-bright)' : '#eb6d66',
                          }}
                        >
                          {req.goldCost} Emas
                        </strong>
                      </div>

                      {req.canDegrade && (
                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            paddingTop: 6,
                            borderTop: '1px solid var(--border-subtle)',
                            fontSize: 12.5,
                            cursor: 'pointer',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={useProtect}
                            disabled={protectionCount < 1}
                            onChange={(e) => setUseProtect(e.target.checked)}
                          />
                          <ShieldCheck size={15} color="var(--text-gold)" />
                          <span>
                            Gunakan Batu Pelindung Tempa (Dimiliki: {protectionCount})
                          </span>
                        </label>
                      )}
                    </div>
                  ) : (
                    <div className="forge-result-banner ok">
                      Peralatan ini telah mencapai tingkat tempa legendaris +10!
                    </div>
                  )}

                  {feedback && (
                    <div className={`forge-result-banner ${feedback.ok ? 'ok' : 'fail'}`}>
                      {feedback.text}
                    </div>
                  )}

                  {req && (
                    <button
                      id="btn-forge-confirm"
                      className="ag-btn ag-btn-primary"
                      disabled={
                        player.gold < req.goldCost ||
                        countItem(player, req.materialId) < req.materialQty
                      }
                      onClick={handleForge}
                    >
                      <Hammer size={16} />
                      <span>Tempa ke +{req.nextLevel}</span>
                    </button>
                  )}
                </>
              ) : (
                <>
                  <div>
                    <h3 className="ag-heading" style={{ fontSize: 16 }}>
                      Sematkan Rune: {selectedDef.name}
                    </h3>
                    <div className="modal-subtitle">
                      Rune terpasang:{' '}
                      <strong>
                        {selectedItem.runeId ? getItemDef(selectedItem.runeId).name : 'Belum ada'}
                      </strong>{' '}
                      • Biaya pasang 60 Emas
                    </div>
                  </div>

                  {feedback && (
                    <div className={`forge-result-banner ${feedback.ok ? 'ok' : 'fail'}`}>
                      {feedback.text}
                    </div>
                  )}

                  <div className="ag-list">
                    {ownedRunes.map((r) => {
                      const rDef = getItemDef(r.itemId);
                      return (
                        <div key={r.uid} className="ag-row">
                          <div className="ag-row-main">
                            <div className={`ag-row-title rarity-${rDef.rarity}`}>
                              {rDef.name} (×{r.quantity})
                            </div>
                            <div className="ag-row-meta">{rDef.description}</div>
                          </div>
                          <button
                            className="ag-btn ag-btn-primary ag-btn-sm"
                            disabled={player.gold < 60}
                            onClick={() => handleRune(r.itemId)}
                          >
                            Pasang
                          </button>
                        </div>
                      );
                    })}
                    {ownedRunes.length === 0 && (
                      <div className="forge-compare" style={{ color: 'var(--text-secondary)' }}>
                        Kamu belum memiliki Batu Rune Aether. Beli di Apotek Tabib Nira atau
                        dapatkan dari Peti Harta Karun &amp; World Boss!
                      </div>
                    )}
                  </div>
                </>
              )
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
