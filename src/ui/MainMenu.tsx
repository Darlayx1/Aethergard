import { useState } from 'react';
import {
  Compass,
  FolderOpen,
  Gamepad2,
  Play,
  RotateCcw,
  Shield,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import {
  listSaveSlotSummaries,
  SAVE_SLOTS,
  type SaveSlotId,
} from '../game/systems/SaveSystem';

interface MainMenuProps {
  hasSavedGame: boolean;
  onNewGame: () => void;
  onContinue: () => void;
  onLoadSlot: (slotId: SaveSlotId) => void;
}

const SLOT_LABELS: Record<SaveSlotId, string> = {
  autosave: 'Simpan Otomatis',
  slot_1: 'Slot Petualangan 1',
  slot_2: 'Slot Petualangan 2',
  slot_3: 'Slot Petualangan 3',
};

export function MainMenu({
  hasSavedGame,
  onNewGame,
  onContinue,
  onLoadSlot,
}: MainMenuProps) {
  const [subPanel, setSubPanel] = useState<'none' | 'load' | 'guide'>('none');
  const summaries = listSaveSlotSummaries();

  return (
    <div className="main-menu-backdrop">
      <section className="main-menu-card" aria-label="Menu Utama Aethergard">
        <div>
          <div className="main-menu-eyebrow">First-Person 3D Action RPG</div>
          <h1 className="main-menu-title">AETHERGARD</h1>
        </div>

        <p className="main-menu-subtitle">
          Melangkahlah dari jantung Pusat Kota menuju Pinggiran, Empat Desa, hingga
          Tanah Kelam. Tempa senjata &amp; zirah, kuasai kekuatan Aether, berinteraksi
          dengan penduduk, dan bertahan hidup di alam terbuka.
        </p>

        <div className="main-menu-actions">
          {hasSavedGame && (
            <button
              id="btn-continue-game"
              className="ag-btn ag-btn-primary"
              onClick={onContinue}
            >
              <span>Lanjutkan Petualangan</span>
              <Play size={17} />
            </button>
          )}

          <button
            id="btn-new-game"
            className={`ag-btn ${hasSavedGame ? 'ag-btn-secondary' : 'ag-btn-primary'}`}
            onClick={onNewGame}
          >
            <span>Mulai Petualangan Baru</span>
            {hasSavedGame ? <RotateCcw size={16} /> : <Play size={17} />}
          </button>

          <button
            id="btn-open-load"
            className="ag-btn ag-btn-secondary"
            onClick={() => setSubPanel('load')}
          >
            <span>Muat Penyimpanan</span>
            <FolderOpen size={16} />
          </button>

          <button
            id="btn-open-guide"
            className="ag-btn ag-btn-secondary"
            onClick={() => setSubPanel('guide')}
          >
            <span>Panduan Kontrol (Desktop &amp; Mobile)</span>
            <Gamepad2 size={16} />
          </button>
        </div>

        <div className="main-menu-meta">
          <span className="ag-chip">
            <Compass size={12} /> Dunia 5 Zona Konsentris
          </span>
          <span className="ag-chip">
            <Shield size={12} /> Tempa +10 &amp; Zirah
          </span>
          <span className="ag-chip">
            <Sparkles size={12} /> 6 Skill Aether &amp; Rune
          </span>
          <span className="ag-chip">
            <Smartphone size={12} /> Desktop &amp; Layar Sentuh
          </span>
        </div>
      </section>

      {subPanel === 'load' && (
        <div className="modal-backdrop" onClick={() => setSubPanel('none')}>
          <div
            className="ag-panel modal-shell narrow"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div className="modal-header-left">
                <div className="modal-header-icon">
                  <FolderOpen size={18} />
                </div>
                <div>
                  <h2 className="modal-title">Muat Penyimpanan</h2>
                  <div className="modal-subtitle">Pilih catatan perjalanan terakhir Anda</div>
                </div>
              </div>
              <button className="ag-icon-btn" onClick={() => setSubPanel('none')} aria-label="Tutup">
                <X size={18} />
              </button>
            </div>
            <div className="modal-body single ag-scroll">
              <div className="ag-list">
                {SAVE_SLOTS.map((slot) => {
                  const info = summaries[slot];
                  return (
                    <div key={slot} className="ag-row">
                      <div className="ag-row-main">
                        <div className="ag-row-title">{SLOT_LABELS[slot]}</div>
                        <div className="ag-row-meta">
                          {info
                            ? `Lv. ${info.level} • ${info.zoneName} • Hari ${info.dayCount} • ${info.gold} Emas`
                            : 'Slot kosong'}
                        </div>
                      </div>
                      <button
                        className="ag-btn ag-btn-primary ag-btn-sm"
                        disabled={!info}
                        onClick={() => onLoadSlot(slot)}
                      >
                        Muat
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {subPanel === 'guide' && (
        <div className="modal-backdrop" onClick={() => setSubPanel('none')}>
          <div
            className="ag-panel modal-shell narrow"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div className="modal-header-left">
                <div className="modal-header-icon">
                  <Gamepad2 size={18} />
                </div>
                <div>
                  <h2 className="modal-title">Panduan Kontrol</h2>
                  <div className="modal-subtitle">Otomatis beradaptasi untuk PC maupun Smartphone</div>
                </div>
              </div>
              <button className="ag-icon-btn" onClick={() => setSubPanel('none')} aria-label="Tutup">
                <X size={18} />
              </button>
            </div>
            <div className="modal-body single ag-scroll">
              <div className="forge-compare">
                <div className="ag-row-title" style={{ color: 'var(--text-gold-bright)' }}>
                  Desktop (Keyboard &amp; Mouse)
                </div>
                <div className="ag-row-meta">
                  <strong>WASD</strong> Gerak • <strong>Shift</strong> Lari • <strong>Spasi</strong> Lompat • <strong>Ctrl / C</strong> Mengendap (Serangan Senyap 2×)
                </div>
                <div className="ag-row-meta">
                  <strong>Klik Kiri</strong> Serang Combo (Tahan = Serangan Berat) • <strong>Klik Kanan</strong> Tangkis Perisai / <em>Perfect Parry</em>
                </div>
                <div className="ag-row-meta">
                  <strong>E</strong> Interaksi NPC / Peti / Tambang / Masak • <strong>1–4</strong> Skill Khusus • <strong>Q / R</strong> Ramuan • <strong>T</strong> Obor • <strong>F</strong> Kuda
                </div>
                <div className="ag-row-meta">
                  <strong>I</strong> Inventaris • <strong>K</strong> Karakter &amp; Skill • <strong>J</strong> Quest &amp; Bestiary • <strong>M</strong> Peta &amp; Fast Travel • <strong>Esc</strong> Menu
                </div>
              </div>

              <div className="forge-compare">
                <div className="ag-row-title" style={{ color: 'var(--text-gold-bright)' }}>
                  Mobile &amp; Tablet (Layar Sentuh Multi-Touch)
                </div>
                <div className="ag-row-meta">
                  <strong>Joystick Kiri</strong>: Gerak 360° (dorong penuh ke tepi untuk lari otomatis).
                </div>
                <div className="ag-row-meta">
                  <strong>Geser Layar Kanan</strong>: Putar kamera pandangan orang pertama dengan halus.
                </div>
                <div className="ag-row-meta">
                  <strong>Tombol Kanan</strong>: Ketuk <em>Serang</em> untuk combo, tahan untuk serangan berat; tahan <em>Perisai</em> untuk blokir &amp; Parry; ketuk 4 tombol busur untuk Skill Aether.
                </div>
                <div className="ag-row-meta">
                  <strong>Tips</strong>: Anda juga dapat mengganti mode kontrol (Otomatis / Desktop / Sentuh) kapan saja di Menu Pengaturan.
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
