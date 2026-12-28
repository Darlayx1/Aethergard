import { useState } from 'react';
import {
  Download,
  LogOut,
  Save,
  Settings,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  deserializeSaveData,
  listSaveSlotSummaries,
  SAVE_SLOTS,
  serializeSaveData,
  type SaveSlotId,
} from '../game/systems/SaveSystem';
import type {
  ControlMode,
  GameSettings,
  GraphicsQuality,
  PlayerState,
  SaveData,
} from '../game/types';

interface PauseSettingsModalProps {
  player: PlayerState;
  settings: GameSettings;
  onClose: () => void;
  onUpdateSettings: (next: GameSettings) => void;
  onSaveSlot: (slotId: SaveSlotId) => void;
  onLoadSlot: (slotId: SaveSlotId) => void;
  onImportSave: (data: SaveData) => void;
  onReturnToMenu: () => void;
}

const SLOT_NAMES: Record<SaveSlotId, string> = {
  autosave: 'Simpan Otomatis',
  slot_1: 'Slot Manual 1',
  slot_2: 'Slot Manual 2',
  slot_3: 'Slot Manual 3',
};

export function PauseSettingsModal({
  player,
  settings,
  onClose,
  onUpdateSettings,
  onSaveSlot,
  onLoadSlot,
  onImportSave,
  onReturnToMenu,
}: PauseSettingsModalProps) {
  const [tab, setTab] = useState<'settings' | 'save'>('settings');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const summaries = listSaveSlotSummaries();

  const handleExport = () => {
    const json = serializeSaveData(player, settings);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aethergard-save-lv${player.level}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('File penyimpanan JSON berhasil diunduh.');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = deserializeSaveData(String(reader.result ?? ''));
      if (!parsed) {
        setStatusMsg('File JSON tidak valid atau rusak.');
      } else {
        onImportSave(parsed);
        setStatusMsg('Berhasil memuat file penyimpanan!');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="ag-panel modal-shell narrow" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-header-left">
            <div className="modal-header-icon">
              <Settings size={18} />
            </div>
            <div>
              <h2 className="modal-title">Menu &amp; Pengaturan</h2>
              <div className="modal-subtitle">
                Permainan dijeda • Atur kontrol Desktop/Mobile, grafis, audio &amp; simpan data
              </div>
            </div>
          </div>
          <button className="ag-icon-btn" onClick={onClose} aria-label="Tutup">
            <X size={18} />
          </button>
        </div>

        <div className="modal-tabs">
          <button
            className={`modal-tab ${tab === 'settings' ? 'active' : ''}`}
            onClick={() => setTab('settings')}
          >
            <Settings size={14} /> Pengaturan
          </button>
          <button
            className={`modal-tab ${tab === 'save' ? 'active' : ''}`}
            onClick={() => setTab('save')}
          >
            <Save size={14} /> Simpan &amp; Muat
          </button>
        </div>

        <div className="modal-body single ag-scroll">
          {tab === 'settings' ? (
            <>
              <div className="setting-row">
                <div>
                  <div className="setting-label">Mode Kontrol</div>
                  <div className="setting-sub">
                    Ganti ke Sentuh untuk joystick &amp; tombol layar sentuh
                  </div>
                </div>
                <div className="ag-segmented">
                  {(
                    [
                      ['auto', 'Otomatis'],
                      ['desktop', 'Desktop'],
                      ['touch', 'Sentuh'],
                    ] as Array<[ControlMode, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      className={settings.controlMode === val ? 'active' : ''}
                      onClick={() => onUpdateSettings({ ...settings, controlMode: val })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="setting-row">
                <div>
                  <div className="setting-label">Kualitas Grafis 3D</div>
                  <div className="setting-sub">
                    Hemat Mobile dioptimalkan untuk baterai &amp; FPS ponsel
                  </div>
                </div>
                <div className="ag-segmented">
                  {(
                    [
                      ['high', 'Tinggi'],
                      ['medium', 'Sedang'],
                      ['mobile', 'Hemat'],
                    ] as Array<[GraphicsQuality, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      className={settings.graphicsQuality === val ? 'active' : ''}
                      onClick={() => onUpdateSettings({ ...settings, graphicsQuality: val })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="setting-row">
                <div>
                  <div className="setting-label">Sensitivitas Kamera Mouse</div>
                  <div className="setting-sub">{settings.mouseSensitivity.toFixed(2)}×</div>
                </div>
                <input
                  type="range"
                  className="ag-range"
                  min={0.35}
                  max={2.2}
                  step={0.05}
                  value={settings.mouseSensitivity}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      mouseSensitivity: parseFloat(e.target.value),
                    })
                  }
                />
              </div>

              <div className="setting-row">
                <div>
                  <div className="setting-label">Sensitivitas Geser Layar (Mobile)</div>
                  <div className="setting-sub">{settings.touchSensitivity.toFixed(2)}×</div>
                </div>
                <input
                  type="range"
                  className="ag-range"
                  min={0.4}
                  max={2.4}
                  step={0.05}
                  value={settings.touchSensitivity}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      touchSensitivity: parseFloat(e.target.value),
                    })
                  }
                />
              </div>

              <div className="setting-row">
                <div>
                  <div className="setting-label">Volume Audio &amp; Efek Suara</div>
                  <div className="setting-sub">
                    {settings.muted ? 'Bisukan' : `${Math.round(settings.masterVolume * 100)}%`}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <button
                    className="ag-icon-btn"
                    onClick={() => onUpdateSettings({ ...settings, muted: !settings.muted })}
                    aria-label="Bisukan atau Nyalakan Suara"
                  >
                    {settings.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                  </button>
                  <input
                    type="range"
                    className="ag-range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.masterVolume}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        masterVolume: parseFloat(e.target.value),
                        muted: false,
                      })
                    }
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
                <button className="ag-btn ag-btn-primary" style={{ flex: 1 }} onClick={onClose}>
                  Lanjutkan Permainan
                </button>
                <button className="ag-btn ag-btn-danger" onClick={onReturnToMenu}>
                  <LogOut size={15} /> Menu Utama
                </button>
              </div>
            </>
          ) : (
            <>
              {statusMsg && <div className="forge-result-banner ok">{statusMsg}</div>}

              <div className="ag-list">
                {SAVE_SLOTS.map((slot) => {
                  const info = summaries[slot];
                  return (
                    <div key={slot} className="ag-row">
                      <div className="ag-row-main">
                        <div className="ag-row-title">{SLOT_NAMES[slot]}</div>
                        <div className="ag-row-meta">
                          {info
                            ? `Lv.${info.level} • ${info.zoneName} • Hari ${info.dayCount} • ${info.gold} Emas`
                            : 'Slot kosong'}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {slot !== 'autosave' && (
                          <button
                            className="ag-btn ag-btn-primary ag-btn-sm"
                            onClick={() => {
                              onSaveSlot(slot);
                              setStatusMsg(`Permainan disimpan ke ${SLOT_NAMES[slot]}.`);
                            }}
                          >
                            Simpan
                          </button>
                        )}
                        <button
                          className="ag-btn ag-btn-secondary ag-btn-sm"
                          disabled={!info}
                          onClick={() => onLoadSlot(slot)}
                        >
                          Muat
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                <button className="ag-btn ag-btn-secondary" onClick={handleExport}>
                  <Download size={15} /> Ekspor Save JSON
                </button>
                <label className="ag-btn ag-btn-secondary" style={{ cursor: 'pointer' }}>
                  <Upload size={15} /> Impor Save JSON
                  <input
                    type="file"
                    accept="application/json"
                    style={{ display: 'none' }}
                    onChange={handleImportFile}
                  />
                </label>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
