import { useEffect, useRef } from 'react';
import { Compass, Map as MapIcon, Navigation, X } from 'lucide-react';
import { LANDMARKS, WORLD_RADIUS, ZONE_ORDER, ZONES } from '../game/data/zones';
import type { PlayerState } from '../game/types';

interface WorldMapModalProps {
  player: PlayerState;
  onClose: () => void;
  onFastTravel: (x: number, z: number, name: string) => void;
}

export function WorldMapModal({ player, onClose, onFastTravel }: WorldMapModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const half = size / 2;
    const scale = (half - 34) / WORLD_RADIUS;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#151311';
    ctx.fillRect(0, 0, size, size);

    // Draw 5 Concentric Zones from outermost to innermost
    const zoneColors: Record<string, string> = {
      blighted_lands: 'rgba(64, 46, 58, 0.72)',
      deep_wilds: 'rgba(42, 62, 48, 0.76)',
      villages: 'rgba(66, 94, 56, 0.74)',
      outskirts: 'rgba(94, 118, 68, 0.76)',
      city_center: 'rgba(138, 126, 106, 0.88)',
    };

    for (let i = ZONE_ORDER.length - 1; i >= 0; i--) {
      const z = ZONES[ZONE_ORDER[i]];
      ctx.fillStyle = zoneColors[z.id];
      ctx.beginPath();
      ctx.arc(half, half, z.maxRadius * scale, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(212, 176, 106, 0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Cardinal Highways
    ctx.strokeStyle = 'rgba(220, 198, 152, 0.42)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(half, half - 512 * scale);
    ctx.lineTo(half, half + 260 * scale);
    ctx.moveTo(half - 475 * scale, half);
    ctx.lineTo(half + 475 * scale, half);
    ctx.stroke();

    const shortLabels: Record<string, string> = {
      wayshrine_city: 'Pusat Kota',
      wayshrine_lembah_hijau: 'Lembah Hijau',
      wayshrine_rimba_kabut: 'Rimba Kabut',
      wayshrine_bukit_besi: 'Bukit Besi',
      wayshrine_pos_utara: 'Pos Utara',
      boss_fenrir_lair: 'Fenrir',
      boss_obsidian_canyon: 'Golem Obsidian',
      boss_malakor_citadel: 'Malakor',
    };

    // Landmarks (City, 4 Villages, 3 Bosses)
    ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    for (const lm of LANDMARKS) {
      if (lm.kind === 'shop' || lm.kind === 'city') continue;
      const mx = half + lm.x * scale;
      const my = half + lm.z * scale;
      const unlocked = lm.wayshrine && player.discoveredWayshrines.includes(lm.id);

      ctx.fillStyle =
        lm.kind === 'boss'
          ? '#e85850'
          : unlocked
            ? '#6ec8ff'
            : '#d7b269';
      ctx.beginPath();
      ctx.arc(mx, my, lm.kind === 'boss' ? 5.2 : 4.2, 0, Math.PI * 2);
      ctx.fill();

      const label = shortLabels[lm.id] ?? lm.name;
      const textW = ctx.measureText(label).width;
      const labelX = Math.max(textW / 2 + 8, Math.min(size - textW / 2 - 8, mx));
      const labelY = lm.id === 'wayshrine_city' ? my + 16 : my - 10;

      ctx.fillStyle = 'rgba(14, 12, 10, 0.78)';
      ctx.beginPath();
      ctx.roundRect(labelX - textW / 2 - 5, labelY - 10, textW + 10, 14, 4);
      ctx.fill();

      ctx.fillStyle = lm.kind === 'boss' ? '#f7b2ad' : '#f3ede2';
      ctx.fillText(label, labelX, labelY);
    }

    // Player Marker
    const px = half + player.x * scale;
    const py = half + player.z * scale;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-player.yaw);
    ctx.fillStyle = '#fff0c4';
    ctx.strokeStyle = '#141210';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5.5, 6);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-5.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [player.x, player.z, player.yaw, player.discoveredWayshrines]);

  const wayshrineLandmarks = LANDMARKS.filter((l) => l.wayshrine);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="ag-panel modal-shell" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-header-left">
            <div className="modal-header-icon">
              <MapIcon size={18} />
            </div>
            <div>
              <h2 className="modal-title">Peta Dunia &amp; Fast Travel</h2>
              <div className="modal-subtitle">
                Semakin jauh dari Pusat Kota Aethergard, semakin tangguh musuh dan besar hadiahnya
              </div>
            </div>
          </div>
          <button className="ag-icon-btn" onClick={onClose} aria-label="Tutup">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {/* Left: Interactive 5-Zone Map Canvas */}
          <div className="modal-pane ag-scroll" style={{ alignItems: 'center' }}>
            <div className="world-map-wrap">
              <canvas
                ref={canvasRef}
                width={420}
                height={420}
                className="world-map-canvas"
              />
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
              <span className="ag-chip">
                <Compass size={12} color="#6ec8ff" /> Kuil Aether Terbuka
              </span>
              <span className="ag-chip">
                <Compass size={12} color="#e85850" /> Arena World Boss
              </span>
            </div>
          </div>

          {/* Right: Fast Travel Wayshrines & Concentric Zone Guide */}
          <div className="modal-pane ag-scroll">
            <h3 className="ag-heading" style={{ fontSize: 13.5 }}>
              Kuil Aether (Fast Travel)
            </h3>
            <div className="ag-list">
              {wayshrineLandmarks.map((lm) => {
                const unlocked = player.discoveredWayshrines.includes(lm.id);
                return (
                  <div key={lm.id} className="ag-row">
                    <div className="ag-row-main">
                      <div className="ag-row-title">{lm.name}</div>
                      <div className="ag-row-meta">{lm.subtitle}</div>
                    </div>
                    <button
                      className="ag-btn ag-btn-primary ag-btn-sm"
                      disabled={!unlocked}
                      onClick={() => {
                        onFastTravel(lm.x, lm.z, lm.name);
                        onClose();
                      }}
                    >
                      <Navigation size={13} />
                      <span>{unlocked ? 'Pindah' : 'Belum Dibuka'}</span>
                    </button>
                  </div>
                );
              })}
            </div>

            <h3 className="ag-heading" style={{ fontSize: 13.5, marginTop: 8 }}>
              Tingkat Ancaman Zona
            </h3>
            <div className="ag-list">
              {ZONE_ORDER.map((zId) => {
                const z = ZONES[zId];
                return (
                  <div key={z.id} className="ag-row" style={{ padding: '8px 11px' }}>
                    <div className="ag-row-main">
                      <div className="ag-row-title" style={{ fontSize: 12.5 }}>
                        {z.name}
                      </div>
                      <div className="ag-row-meta">
                        Radius {z.minRadius}–{z.maxRadius}m • Musuh Lv.{z.levelRange[0]}–
                        {z.levelRange[1]}
                      </div>
                    </div>
                    <span className="ag-chip">{z.dangerLabel}</span>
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
