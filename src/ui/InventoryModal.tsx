import { useState } from 'react';
import { Backpack, Coins, Shield, Sword, Utensils, X } from 'lucide-react';
import { getItemDef, RARITY_LABEL } from '../game/data/items';
import { computeDefenseMitigation } from '../game/systems/CombatSystem';
import {
  computeDerivedStats,
  getEffectiveArmorDefense,
  getEffectiveWeaponAttack,
  getEquippedItem,
  isItemEquipped,
} from '../game/systems/InventorySystem';
import type { EquipmentSlotKey, PlayerState } from '../game/types';

interface InventoryModalProps {
  player: PlayerState;
  onClose: () => void;
  onEquip: (uid: string) => void;
  onUnequip: (slot: EquipmentSlotKey) => void;
  onConsume: (uid: string) => void;
}

const SLOT_LABELS: Record<EquipmentSlotKey, string> = {
  weapon: 'Senjata Utama',
  shield: 'Perisai',
  helmet: 'Helm / Pelindung Kepala',
  chest: 'Zirah Dada',
  boots: 'Sepatu / Kaki',
};

export function InventoryModal({
  player,
  onClose,
  onEquip,
  onUnequip,
  onConsume,
}: InventoryModalProps) {
  const [filter, setFilter] = useState<'all' | 'gear' | 'consumable' | 'material'>('all');
  const stats = computeDerivedStats(player);
  const mitigationPct = Math.round(computeDefenseMitigation(stats.defense, player.level) * 100);

  const filteredItems = player.inventory.filter((item) => {
    const cat = getItemDef(item.itemId).category;
    if (filter === 'gear') {
      return ['weapon', 'shield', 'helmet', 'chest', 'boots'].includes(cat);
    }
    if (filter === 'consumable') return cat === 'food' || cat === 'potion';
    if (filter === 'material') return cat === 'material' || cat === 'rune';
    return true;
  });

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="ag-panel modal-shell" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-header-left">
            <div className="modal-header-icon">
              <Backpack size={18} />
            </div>
            <div>
              <h2 className="modal-title">Inventaris &amp; Perlengkapan</h2>
              <div className="modal-subtitle">
                Kelola senjata, zirah pertahanan, makanan survival, dan bahan tempa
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
            className={`modal-tab ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            Semua ({player.inventory.length})
          </button>
          <button
            className={`modal-tab ${filter === 'gear' ? 'active' : ''}`}
            onClick={() => setFilter('gear')}
          >
            <Sword size={13} /> Senjata &amp; Zirah
          </button>
          <button
            className={`modal-tab ${filter === 'consumable' ? 'active' : ''}`}
            onClick={() => setFilter('consumable')}
          >
            <Utensils size={13} /> Makanan &amp; Ramuan
          </button>
          <button
            className={`modal-tab ${filter === 'material' ? 'active' : ''}`}
            onClick={() => setFilter('material')}
          >
            Bahan &amp; Rune
          </button>
        </div>

        <div className="modal-body">
          {/* Left: Equipment Slots & Total Combat Stats */}
          <div className="modal-pane ag-scroll">
            <h3 className="ag-heading" style={{ fontSize: 13.5 }}>
              Perlengkapan Terpasang
            </h3>
            <div className="equip-grid">
              {(Object.keys(SLOT_LABELS) as EquipmentSlotKey[]).map((slot) => {
                const eq = getEquippedItem(player, slot);
                const def = eq ? getItemDef(eq.itemId) : null;
                return (
                  <button
                    key={slot}
                    className="equip-slot-card"
                    onClick={() => eq && onUnequip(slot)}
                    title={eq ? 'Ketuk untuk melepas' : 'Slot kosong'}
                  >
                    <span className="equip-slot-label">{SLOT_LABELS[slot]}</span>
                    <span className={`equip-slot-name ${def ? `rarity-${def.rarity}` : ''}`}>
                      {def
                        ? `${def.name}${eq!.upgradeLevel > 0 ? ` +${eq!.upgradeLevel}` : ''}`
                        : '— Kosong —'}
                    </span>
                    {eq && def && (
                      <span className="equip-slot-sub">
                        {slot === 'weapon'
                          ? `Serangan ${getEffectiveWeaponAttack(eq)}${
                              eq.runeId ? ` • ${getItemDef(eq.runeId).name.replace('Batu ', '')}` : ''
                            }`
                          : `Pertahanan ${getEffectiveArmorDefense(eq)}`}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <h3 className="ag-heading" style={{ fontSize: 13.5, marginTop: 6 }}>
              Ringkasan Stat Tempur
            </h3>
            <div className="stat-summary-grid">
              <div className="stat-box">
                <span className="stat-box-label">Total Serangan</span>
                <span className="stat-box-val">{stats.attack}</span>
              </div>
              <div className="stat-box">
                <span className="stat-box-label">Pertahanan (Redam)</span>
                <span className="stat-box-val">
                  {stats.defense} ({mitigationPct}%)
                </span>
              </div>
              <div className="stat-box">
                <span className="stat-box-label">Peluang Kritikal</span>
                <span className="stat-box-val">{Math.round(stats.critChance * 100)}%</span>
              </div>
              <div className="stat-box">
                <span className="stat-box-label">Redam Blok Perisai</span>
                <span className="stat-box-val">{Math.round(stats.blockMitigation * 100)}%</span>
              </div>
            </div>
          </div>

          {/* Right: Bag Items List */}
          <div className="modal-pane ag-scroll">
            <div className="ag-list">
              {filteredItems.map((entry) => {
                const def = getItemDef(entry.itemId);
                const equipped = isItemEquipped(player, entry.uid);
                const isGear = ['weapon', 'shield', 'helmet', 'chest', 'boots'].includes(
                  def.category,
                );
                const isConsumable = def.category === 'food' || def.category === 'potion';
                return (
                  <div key={entry.uid} className="ag-row">
                    <div className="ag-row-main">
                      <div className="ag-row-title">
                        <span className={`rarity-${def.rarity}`}>
                          {def.name}
                          {entry.upgradeLevel > 0 ? ` +${entry.upgradeLevel}` : ''}
                          {entry.quantity > 1 ? ` ×${entry.quantity}` : ''}
                        </span>
                        {equipped && <span className="ag-chip">Dipakai</span>}
                      </div>
                      <div className="ag-row-meta">
                        {RARITY_LABEL[def.rarity]} • {def.description}
                      </div>
                    </div>
                    {isGear && !equipped && (
                      <button
                        className="ag-btn ag-btn-primary ag-btn-sm"
                        onClick={() => onEquip(entry.uid)}
                      >
                        <Shield size={13} /> Pakai
                      </button>
                    )}
                    {isConsumable && (
                      <button
                        className="ag-btn ag-btn-primary ag-btn-sm"
                        onClick={() => onConsume(entry.uid)}
                      >
                        {def.category === 'food' ? 'Makan' : 'Minum'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
