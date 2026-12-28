import { Flame, FlaskConical, X } from 'lucide-react';
import { getItemDef } from '../game/data/items';
import { RECIPES } from '../game/data/recipes';
import { canCraftRecipe } from '../game/systems/CraftingEconomySystem';
import { countItem } from '../game/systems/InventorySystem';
import type { PlayerState } from '../game/types';

interface CraftingModalProps {
  station: 'cooking' | 'alchemy';
  player: PlayerState;
  onClose: () => void;
  onCraft: (recipeId: string) => void;
}

export function CraftingModal({
  station,
  player,
  onClose,
  onCraft,
}: CraftingModalProps) {
  const recipes = RECIPES.filter((r) => r.station === station);
  const isCooking = station === 'cooking';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="ag-panel modal-shell narrow" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-header-left">
            <div className="modal-header-icon">
              {isCooking ? <Flame size={18} /> : <FlaskConical size={18} />}
            </div>
            <div>
              <h2 className="modal-title">
                {isCooking ? 'Tungku Memasak' : 'Meja Alkimia & Peleburan'}
              </h2>
              <div className="modal-subtitle">
                {isCooking
                  ? 'Olah bahan mentah menjadi hidangan hangat pengisi Lapar & buff Kenyang'
                  : 'Racik ramuan pemulihan dan lebur bijih besi menjadi baja tempa'}
              </div>
            </div>
          </div>
          <button className="ag-icon-btn" onClick={onClose} aria-label="Tutup">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body single ag-scroll">
          <div className="ag-list">
            {recipes.map((recipe) => {
              const ready = canCraftRecipe(player, recipe.id);
              const resultDef = getItemDef(recipe.resultItemId);
              return (
                <div key={recipe.id} className="ag-row">
                  <div className="ag-row-main">
                    <div className={`ag-row-title rarity-${resultDef.rarity}`}>
                      {recipe.name} (×{recipe.resultQty})
                    </div>
                    <div className="ag-row-meta">{recipe.description}</div>
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 6,
                        marginTop: 5,
                      }}
                    >
                      {recipe.ingredients.map((ing) => {
                        const owned = countItem(player, ing.itemId);
                        const ok = owned >= ing.quantity;
                        return (
                          <span
                            key={ing.itemId}
                            className="ag-chip"
                            style={{
                              color: ok ? '#8ee3a8' : '#eb7a74',
                              borderColor: ok
                                ? 'rgba(110, 200, 138, 0.3)'
                                : 'rgba(220, 86, 80, 0.35)',
                            }}
                          >
                            {getItemDef(ing.itemId).name}: {owned}/{ing.quantity}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                  <button
                    className="ag-btn ag-btn-primary ag-btn-sm"
                    disabled={!ready}
                    onClick={() => onCraft(recipe.id)}
                  >
                    {isCooking ? 'Masak' : 'Racik'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
