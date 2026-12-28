import { useState } from 'react';
import { Coins, ShoppingBag, Tag, X } from 'lucide-react';
import { getItemDef, RARITY_LABEL } from '../game/data/items';
import { getNpcById } from '../game/data/npcs';
import {
  getBuyPrice,
  getReputationRank,
  getSellPrice,
} from '../game/systems/CraftingEconomySystem';
import { isItemEquipped } from '../game/systems/InventorySystem';
import type { PlayerState } from '../game/types';

interface ShopModalProps {
  npcId: string;
  player: PlayerState;
  onClose: () => void;
  onBuy: (itemId: string) => void;
  onSell: (uid: string) => void;
}

export function ShopModal({ npcId, player, onClose, onBuy, onSell }: ShopModalProps) {
  const npc = getNpcById(npcId);
  const [tab, setTab] = useState<'buy' | 'sell'>('buy');

  if (!npc) return null;
  const shopIds = npc.shopInventory ?? [];
  const rank = getReputationRank(player.reputation);
  const sellableItems = player.inventory.filter((i) => !isItemEquipped(player, i.uid));

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="ag-panel modal-shell" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-header-left">
            <div className="modal-header-icon">
              <ShoppingBag size={18} />
            </div>
            <div>
              <h2 className="modal-title">{npc.name}</h2>
              <div className="modal-subtitle">
                {npc.role}
                {rank.shopDiscount > 0
                  ? ` • Diskon Reputasi ${Math.round(rank.shopDiscount * 100)}%`
                  : ''}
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
            className={`modal-tab ${tab === 'buy' ? 'active' : ''}`}
            onClick={() => setTab('buy')}
          >
            <ShoppingBag size={14} /> Beli Barang ({shopIds.length})
          </button>
          <button
            className={`modal-tab ${tab === 'sell' ? 'active' : ''}`}
            onClick={() => setTab('sell')}
          >
            <Tag size={14} /> Jual dari Tas ({sellableItems.length})
          </button>
        </div>

        <div className="modal-body single ag-scroll">
          {tab === 'buy' ? (
            <div className="ag-list">
              {shopIds.map((itemId) => {
                const def = getItemDef(itemId);
                const price = getBuyPrice(itemId, player.reputation);
                const statBits: string[] = [];
                if (def.attack) statBits.push(`Serangan +${def.attack}`);
                if (def.defense) statBits.push(`Pertahanan +${def.defense}`);
                if (def.restoreHunger) statBits.push(`Lapar +${def.restoreHunger}`);
                if (def.healHp) statBits.push(`Nyawa +${def.healHp}`);
                if (def.restoreMana) statBits.push(`Mana +${def.restoreMana}`);
                return (
                  <div key={itemId} className="ag-row">
                    <div className="ag-row-main">
                      <div className="ag-row-title">
                        <span className={`rarity-${def.rarity}`}>{def.name}</span>
                        <span className="ag-chip">{RARITY_LABEL[def.rarity]}</span>
                      </div>
                      <div className="ag-row-meta">
                        {statBits.length > 0 ? `${statBits.join(' • ')} — ` : ''}
                        {def.description}
                      </div>
                    </div>
                    <button
                      className="ag-btn ag-btn-primary ag-btn-sm"
                      disabled={player.gold < price}
                      onClick={() => onBuy(itemId)}
                    >
                      <Coins size={13} /> {price}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="ag-list">
              {sellableItems.map((entry) => {
                const def = getItemDef(entry.itemId);
                const sellVal = getSellPrice(entry.itemId, entry.upgradeLevel);
                return (
                  <div key={entry.uid} className="ag-row">
                    <div className="ag-row-main">
                      <div className={`ag-row-title rarity-${def.rarity}`}>
                        {def.name}
                        {entry.upgradeLevel > 0 ? ` +${entry.upgradeLevel}` : ''}
                        {entry.quantity > 1 ? ` (×${entry.quantity})` : ''}
                      </div>
                      <div className="ag-row-meta">{def.description}</div>
                    </div>
                    <button
                      className="ag-btn ag-btn-secondary ag-btn-sm"
                      onClick={() => onSell(entry.uid)}
                    >
                      Jual (+{sellVal})
                    </button>
                  </div>
                );
              })}
              {sellableItems.length === 0 && (
                <p style={{ color: 'var(--text-secondary)' }}>
                  Tidak ada barang tak terpakai yang bisa dijual.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
