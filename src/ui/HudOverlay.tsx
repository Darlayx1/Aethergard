import { useEffect, useRef } from 'react';
import {
  Backpack,
  BookOpen,
  CloudFog,
  CloudLightning,
  CloudRain,
  Coins,
  Eye,
  EyeOff,
  Flame,
  Footprints,
  Heart,
  Map as MapIcon,
  Moon,
  Settings,
  Shield,
  Sparkles,
  Sun,
  Utensils,
  Zap,
} from 'lucide-react';
import { QUESTS } from '../game/data/quests';
import { SKILLS } from '../game/data/skills';
import { LANDMARKS, ZONES } from '../game/data/zones';
import { getReputationRank } from '../game/systems/CraftingEconomySystem';
import { countItem } from '../game/systems/InventorySystem';
import type { GameEngine } from '../game/engine/GameEngine';
import type { ActiveModal, HudSnapshot, HudToast, PlayerState } from '../game/types';
import { TouchControls } from './TouchControls';

interface HudOverlayProps {
  engine: GameEngine | null;
  player: PlayerState;
  hud: HudSnapshot;
  toasts: HudToast[];
  isTouchMode: boolean;
  onOpenModal: (modal: ActiveModal) => void;
}

const DANGER_COLORS: Record<string, string> = {
  safe: 'var(--danger-safe)',
  low: 'var(--danger-low)',
  med: 'var(--danger-med)',
  high: 'var(--danger-high)',
  extreme: 'var(--danger-extreme)',
};

function formatClock(hours: number): string {
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function normalizeDegDiff(targetDeg: number, headingDeg: number): number {
  let d = ((targetDeg - headingDeg + 540) % 360) - 180;
  if (d < -180) d += 360;
  return d;
}

export function HudOverlay({
  engine,
  player,
  hud,
  toasts,
  isTouchMode,
  onOpenModal,
}: HudOverlayProps) {
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Render live circular Canvas Minimap
  useEffect(() => {
    const canvas = minimapCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = 0.56; // 1 meter -> 0.56px (~95m visible radius)

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#141310';
    ctx.fillRect(0, 0, w, h);

    // Subtle concentric zone ring guides relative to player
    const toMini = (wx: number, wz: number) => ({
      x: cx + (wx - player.x) * scale,
      y: cy + (wz - player.z) * scale,
    });

    const origin = toMini(0, 0);
    // City fortress ring
    ctx.strokeStyle = 'rgba(212, 176, 106, 0.36)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(origin.x, origin.y, 90 * scale, 0, Math.PI * 2);
    ctx.stroke();

    // Cardinal highways
    ctx.strokeStyle = 'rgba(195, 175, 138, 0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(origin.x - 480 * scale, origin.y);
    ctx.lineTo(origin.x + 480 * scale, origin.y);
    ctx.moveTo(origin.x, origin.y - 480 * scale);
    ctx.lineTo(origin.x, origin.y + 480 * scale);
    ctx.stroke();

    // Landmarks (Villages, Wayshrines, Bosses)
    for (const lm of LANDMARKS) {
      const p = toMini(lm.x, lm.z);
      if (Math.hypot(p.x - cx, p.y - cy) > cx - 4) continue;
      ctx.fillStyle =
        lm.kind === 'boss'
          ? '#e65249'
          : lm.kind === 'village'
            ? '#74c788'
            : '#e6c273';
      ctx.beginPath();
      ctx.arc(p.x, p.y, lm.kind === 'boss' ? 4 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Nearby NPCs
    for (const n of hud.minimapEntities.npcs) {
      const p = toMini(n.x, n.z);
      ctx.fillStyle = n.special ? '#f0cf7b' : '#b7c2cc';
      ctx.beginPath();
      ctx.arc(p.x, p.y, n.special ? 2.8 : 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Nearby Enemies
    for (const e of hud.minimapEntities.enemies) {
      const p = toMini(e.x, e.z);
      ctx.fillStyle = e.isBoss ? '#ff4642' : '#d9544c';
      ctx.beginPath();
      ctx.arc(p.x, p.y, e.isBoss ? 4.4 : 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player center directional chevron
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-player.yaw);
    ctx.fillStyle = '#f8e4b5';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.2, 4.5);
    ctx.lineTo(0, 2);
    ctx.lineTo(-4.2, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [player.x, player.z, player.yaw, hud.minimapEntities]);

  const sv = player.survival;
  const rank = getReputationRank(player.reputation);
  const trackedQuest = player.trackedQuestId ? player.quests[player.trackedQuestId] : null;
  const trackedQuestDef = trackedQuest ? QUESTS[trackedQuest.questId] : null;
  const hasReadyQuest = Object.values(player.quests).some(
    (q) => q.status === 'ready_to_turn_in',
  );
  const hasUnspentPoints = player.statPoints > 0 || player.skillPoints > 0;

  const hpPct = Math.max(0, Math.min(100, (sv.hp / Math.max(1, sv.maxHp)) * 100));
  const hungerPct = Math.max(0, Math.min(100, (sv.hunger / sv.maxHunger) * 100));
  const stamPct = Math.max(0, Math.min(100, (sv.stamina / Math.max(1, sv.maxStamina)) * 100));
  const manaPct = Math.max(0, Math.min(100, (sv.mana / Math.max(1, sv.maxMana)) * 100));
  const expPct = Math.max(0, Math.min(100, (player.exp / Math.max(1, player.expToNext)) * 100));

  const hpPotCount =
    countItem(player, 'hp_potion_small') + countItem(player, 'hp_potion_large');
  const manaPotCount =
    countItem(player, 'mana_potion_small') + countItem(player, 'mana_potion_large');

  // Compass Cardinals & Major Landmarks
  const cardinals = [
    { label: 'U', deg: 0 },
    { label: 'TL', deg: 45 },
    { label: 'T', deg: 90 },
    { label: 'TG', deg: 135 },
    { label: 'S', deg: 180 },
    { label: 'BD', deg: 225 },
    { label: 'B', deg: 270 },
    { label: 'BL', deg: 315 },
  ];

  const isNight = player.worldTimeHours < 6 || player.worldTimeHours >= 19.5;
  const WeatherIcon =
    player.weather === 'storm'
      ? CloudLightning
      : player.weather === 'rain'
        ? CloudRain
        : player.weather === 'fog'
          ? CloudFog
          : isNight
            ? Moon
            : Sun;

  return (
    <div className={`hud-layer ${isTouchMode ? 'touch-mode' : ''}`}>
      {/* Combat & Low-HP Atmospheric Vignettes */}
      <div className={`hud-vignette-damage ${hud.damageFlash ? 'active' : ''}`} />
      {hpPct < 24 && <div className="hud-vignette-lowhp" />}
      {hud.parryFlash && <div className="hud-vignette-parry" />}

      {/* Floating 3D-Projected Combat Damage Numbers */}
      <div className="floating-texts-layer">
        {hud.floatingTexts.map((ft) => (
          <div
            key={ft.id}
            className="floating-dmg"
            style={{
              left: `${ft.x}%`,
              top: `${ft.y}%`,
              color: ft.color,
              fontSize: `${Math.round(16 * ft.scale)}px`,
              opacity: Math.min(1, ft.life * 1.6),
            }}
          >
            {ft.text}
          </div>
        ))}
      </div>

      {/* Top Center: Skyrim-Inspired Compass, Zone Name, Distance & Boss Bar */}
      <div className="hud-top-center">
        <div className="compass-bar" aria-label="Kompas Arah">
          <div className="compass-center-tick" />
          <div className="compass-track">
            {cardinals.map((c) => {
              const diff = normalizeDegDiff(c.deg, hud.headingDeg);
              if (Math.abs(diff) > 85) return null;
              const leftPct = 50 + (diff / 85) * 50;
              return (
                <span
                  key={c.label}
                  className={`compass-marker ${c.label.length === 1 ? 'cardinal' : ''}`}
                  style={{ left: `${leftPct}%` }}
                >
                  {c.label}
                </span>
              );
            })}
            {LANDMARKS.filter((l) => l.kind === 'village' || l.kind === 'boss').map((lm) => {
              const dx = lm.x - player.x;
              const dz = lm.z - player.z;
              const dist = Math.hypot(dx, dz);
              if (dist < 22 || dist > 380) return null;
              const deg = (((Math.atan2(dx, -dz) * 180) / Math.PI) + 360) % 360;
              const diff = normalizeDegDiff(deg, hud.headingDeg);
              if (Math.abs(diff) > 82) return null;
              const leftPct = 50 + (diff / 85) * 50;
              return (
                <span
                  key={lm.id}
                  className={`compass-marker ${lm.kind === 'boss' ? 'poi-boss' : 'poi-village'}`}
                  style={{ left: `${leftPct}%`, top: '76%', fontSize: '9px' }}
                >
                  {lm.kind === 'boss' ? '◆' : '▲'}
                </span>
              );
            })}
          </div>
        </div>

        <div className="zone-meta-strip">
          <span className="zone-meta-name">{hud.zone.name}</span>
          <span className="zone-meta-dot" />
          <span
            className="zone-danger-pill"
            style={{ color: DANGER_COLORS[hud.zone.dangerLevel] }}
          >
            {hud.zone.dangerLabel}
          </span>
          <span className="zone-meta-dot" />
          <span>{hud.distanceFromCenter}m dari Kota</span>
          <span className="zone-meta-dot" />
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <WeatherIcon size={12} color="var(--text-gold)" />
            H{player.dayCount} • {formatClock(player.worldTimeHours)}
          </span>
        </div>

        {hud.nearbyBoss && (
          <div className="boss-bar-wrap">
            <div className="boss-bar-head">
              <span className="boss-bar-title">
                {hud.nearbyBoss.name} — {hud.nearbyBoss.title} (Lv.{hud.nearbyBoss.level})
              </span>
              <span className="boss-bar-hp-text">
                {hud.nearbyBoss.hp} / {hud.nearbyBoss.maxHp}
              </span>
            </div>
            <div className="boss-bar-track">
              <div
                className="boss-bar-fill"
                style={{
                  width: `${(hud.nearbyBoss.hp / Math.max(1, hud.nearbyBoss.maxHp)) * 100}%`,
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Desktop Pointer Lock Resume Pill (Non-intrusive, only when desktop mouse unlocked) */}
      {!isTouchMode && !hud.pointerLocked && (
        <button
          id="btn-lock-mouse"
          className="pointer-lock-banner hud-interactive"
          onClick={() => engine?.requestPointerLock()}
        >
          Klik layar 3D untuk menggerakkan kamera (First-Person) • [Esc] Menu
        </button>
      )}

      {/* Top-Left Desktop Active Quest Mini-Tracker */}
      {trackedQuest && trackedQuestDef && (
        <button
          className="hud-quest-tracker hud-interactive"
          onClick={() => onOpenModal('quests')}
          style={{ textAlign: 'left' }}
        >
          <div className="quest-tracker-label">
            {trackedQuest.status === 'ready_to_turn_in' ? 'Misi Siap Diklaim' : 'Misi Aktif'}
          </div>
          <div className="quest-tracker-title">{trackedQuestDef.title}</div>
          {trackedQuest.objectives.map((obj) => (
            <div key={obj.id} className="quest-tracker-step">
              <span>{obj.description}</span>
              <strong style={{ color: obj.current >= obj.required ? '#7ed195' : 'var(--text-gold)' }}>
                {obj.current}/{obj.required}
              </strong>
            </div>
          ))}
        </button>
      )}

      {/* Top-Right Minimap & Quick Menu Dock */}
      <div className="hud-top-right">
        <div className="minimap-row">
          <div className="quick-dock hud-interactive">
            <button
              id="hud-btn-inventory"
              className="quick-dock-btn"
              title="Inventaris & Peralatan (I)"
              onClick={() => onOpenModal('inventory')}
            >
              <Backpack size={18} />
              <span className="quick-dock-key">I</span>
            </button>
            <button
              id="hud-btn-character"
              className="quick-dock-btn"
              title="Karakter & Skill (K)"
              onClick={() => onOpenModal('character')}
            >
              <Zap size={18} />
              <span className="quick-dock-key">K</span>
              {hasUnspentPoints && <span className="quick-dock-badge" />}
            </button>
            <button
              id="hud-btn-quests"
              className="quick-dock-btn"
              title="Jurnal Quest & Bestiary (J)"
              onClick={() => onOpenModal('quests')}
            >
              <BookOpen size={18} />
              <span className="quick-dock-key">J</span>
              {hasReadyQuest && <span className="quick-dock-badge" />}
            </button>
            <button
              id="hud-btn-map"
              className="quick-dock-btn"
              title="Peta Dunia & Fast Travel (M)"
              onClick={() => onOpenModal('map')}
            >
              <MapIcon size={18} />
              <span className="quick-dock-key">M</span>
            </button>
            <button
              id="hud-btn-pause"
              className="quick-dock-btn"
              title="Menu & Pengaturan (Esc)"
              onClick={() => onOpenModal('pause')}
            >
              <Settings size={18} />
            </button>
          </div>

          <button
            className="minimap-btn hud-interactive"
            onClick={() => onOpenModal('map')}
            aria-label="Buka Peta Dunia"
            title="Ketuk untuk membuka Peta Dunia & Fast Travel"
          >
            <canvas
              ref={minimapCanvasRef}
              width={110}
              height={110}
              className="minimap-canvas"
            />
            <span className="minimap-north">U</span>
          </button>
        </div>
      </div>

      {/* Survival & Vitals Panel (Nyawa, Lapar, Energi, Mana) */}
      <div className="hud-vitals" aria-label="Status Karakter">
        <div className="vitals-header">
          <div className="vitals-level-group">
            <span className="vitals-level-badge">Lv.{player.level}</span>
            <span className="vitals-rank">{rank.title}</span>
          </div>
          <span className="vitals-gold">
            <Coins size={13} color="var(--text-gold)" />
            {player.gold}
          </span>
        </div>

        {/* Nyawa (HP) */}
        <div className={`vital-bar-row ${hpPct < 25 ? 'critical' : ''}`}>
          <span className="vital-icon" title="Nyawa">
            <Heart size={13} color="#e05c58" />
          </span>
          <div className="vital-track">
            <div className="vital-fill hp" style={{ width: `${hpPct}%` }} />
          </div>
          <span className="vital-val">
            {Math.ceil(sv.hp)}/{sv.maxHp}
          </span>
        </div>

        {/* Lapar (Hunger) */}
        <div className={`vital-bar-row ${hungerPct < 25 ? 'critical' : ''}`}>
          <span className="vital-icon" title="Lapar">
            <Utensils size={13} color="#e49e46" />
          </span>
          <div className="vital-track">
            <div className="vital-fill hunger" style={{ width: `${hungerPct}%` }} />
          </div>
          <span className="vital-val">{Math.round(sv.hunger)}%</span>
        </div>

        {/* Energi (Stamina) */}
        <div className="vital-bar-row">
          <span className="vital-icon" title="Energi">
            <Shield size={13} color="#54b575" />
          </span>
          <div className="vital-track">
            <div className="vital-fill stamina" style={{ width: `${stamPct}%` }} />
          </div>
          <span className="vital-val">
            {Math.round(sv.stamina)}/{sv.maxStamina}
          </span>
        </div>

        {/* Mana (MP) */}
        <div className="vital-bar-row">
          <span className="vital-icon" title="Mana">
            <Sparkles size={13} color="#589ce3" />
          </span>
          <div className="vital-track">
            <div className="vital-fill mana" style={{ width: `${manaPct}%` }} />
          </div>
          <span className="vital-val">
            {Math.round(sv.mana)}/{sv.maxMana}
          </span>
        </div>

        {/* Slim EXP Bar */}
        <div className="exp-slim-track" title={`EXP ${player.exp}/${player.expToNext}`}>
          <div className="exp-slim-fill" style={{ width: `${expPct}%` }} />
        </div>

        {/* Active Status Effect Tags */}
        {player.statusEffects.length > 0 && (
          <div className="status-effects-row">
            {player.statusEffects.map((eff) => (
              <span key={eff.id} className={`status-tag ${eff.kind}`}>
                {eff.label}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Center Reticle, Heavy Charge Gauge & Stealth Eye */}
      <div className="hud-reticle">
        <div
          className={`crosshair-dot ${
            hud.crosshairTarget === 'enemy'
              ? 'target-enemy'
              : hud.crosshairTarget === 'interact'
                ? 'target-interact'
                : ''
          }`}
        />
        {hud.chargeRatio > 0.05 && (
          <div className="charge-ring-bar">
            <div
              className="charge-ring-fill"
              style={{ width: `${Math.round(hud.chargeRatio * 100)}%` }}
            />
          </div>
        )}
        {hud.stealthState !== 'off' && (
          <div className={`stealth-indicator ${hud.stealthState}`}>
            {hud.stealthState === 'hidden' ? <EyeOff size={12} /> : <Eye size={12} />}
            <span>
              {hud.stealthState === 'hidden' ? 'Tersembunyi (2× Damage)' : 'Terdeteksi!'}
            </span>
          </div>
        )}
      </div>

      {/* Contextual Tappable Interaction Card */}
      {hud.interactPrompt && (
        <button
          id="btn-interact-prompt"
          className="interact-prompt hud-interactive"
          onClick={() => engine?.triggerInteract()}
        >
          <span className="interact-key-cap">{isTouchMode ? 'KETUK' : 'E'}</span>
          <span className="interact-text">
            <span className="interact-title">{hud.interactPrompt.title}</span>
            <span className="interact-sub">{hud.interactPrompt.subtitle}</span>
          </span>
        </button>
      )}

      {/* Desktop Bottom-Center Skill & Quick Utility Bar */}
      {!isTouchMode && (
        <div className="hud-bottom-bar hud-interactive" aria-label="Skill & Aksi Cepat">
          {player.equippedSkills.map((skillId, idx) => {
            const def = SKILLS[skillId];
            const cd = player.skillCooldowns[skillId] ?? 0;
            const unlocked = (player.skillLevels[skillId] ?? 0) > 0;
            return (
              <button
                key={skillId}
                className="skill-slot"
                disabled={!unlocked}
                title={`${def?.name} — Mana ${def?.manaCost}, Energi ${def?.staminaCost}`}
                onClick={() => engine?.castSkillSlot(idx as 0 | 1 | 2 | 3)}
              >
                <span className="skill-slot-key">{idx + 1}</span>
                <Zap size={18} color={def?.color ?? '#dfbe78'} />
                <span className="skill-slot-label">{def?.shortName}</span>
                {cd > 0.05 && <div className="skill-slot-cd">{cd.toFixed(1)}</div>}
              </button>
            );
          })}

          <div className="hotbar-divider" />

          <button
            className="skill-slot"
            title="Minum Ramuan Nyawa (Q)"
            onClick={() => engine?.quickUsePotion('hp')}
          >
            <span className="skill-slot-key">Q</span>
            <Heart size={18} color="#e05c58" />
            <span className="skill-slot-label">Nyawa</span>
            <span className="skill-slot-count">{hpPotCount}</span>
          </button>

          <button
            className="skill-slot"
            title="Minum Ramuan Mana (R)"
            onClick={() => engine?.quickUsePotion('mana')}
          >
            <span className="skill-slot-key">R</span>
            <Sparkles size={18} color="#589ce3" />
            <span className="skill-slot-label">Mana</span>
            <span className="skill-slot-count">{manaPotCount}</span>
          </button>

          <button
            className={`skill-slot ${player.torchLit ? 'active-toggle' : ''}`}
            title="Nyalakan / Padamkan Obor (T)"
            onClick={() => engine?.toggleTorch()}
          >
            <span className="skill-slot-key">T</span>
            <Flame size={18} />
            <span className="skill-slot-label">Obor</span>
          </button>

          <button
            className={`skill-slot ${player.isMounted ? 'active-toggle' : ''}`}
            title="Naik / Turun Kuda Perang (F)"
            onClick={() => engine?.toggleHorse()}
          >
            <span className="skill-slot-key">F</span>
            <Footprints size={18} />
            <span className="skill-slot-label">Kuda</span>
          </button>
        </div>
      )}

      {/* Multi-Touch Controls Layer (Active on Mobile / Touch Mode) */}
      {isTouchMode && (
        <TouchControls
          engine={engine}
          player={player}
          isBlocking={hud.isBlocking}
        />
      )}

      {/* Toast Notification Feed */}
      {toasts.length > 0 && (
        <div className="hud-toasts" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`hud-toast ${t.tone}`}>
              {t.message}
            </div>
          ))}
        </div>
      )}

      {/* Subtle Zone Legend Data attribute for debug/accessibility */}
      <span style={{ display: 'none' }}>{ZONES[hud.zone.id]?.name}</span>
    </div>
  );
}
