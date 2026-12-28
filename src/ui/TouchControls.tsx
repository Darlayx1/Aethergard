import { useRef, useState } from 'react';
import {
  ArrowUp,
  EyeOff,
  Flame,
  Footprints,
  Heart,
  Shield,
  Sparkles,
  Sword,
  Zap,
} from 'lucide-react';
import { SKILLS } from '../game/data/skills';
import { countItem } from '../game/systems/InventorySystem';
import type { GameEngine } from '../game/engine/GameEngine';
import type { PlayerState } from '../game/types';

interface TouchControlsProps {
  engine: GameEngine | null;
  player: PlayerState;
  isBlocking: boolean;
}

export function TouchControls({ engine, player, isBlocking }: TouchControlsProps) {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [isSprinting, setIsSprinting] = useState(false);

  const joyTouchId = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const lookTouchId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });

  const maxRadius = 42;

  const handleJoyStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (joyTouchId.current !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    joyTouchId.current = t.identifier;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    updateJoystick(t.clientX, t.clientY);
  };

  const handleJoyMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (joyTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === joyTouchId.current) {
        updateJoystick(t.clientX, t.clientY);
        break;
      }
    }
  };

  const handleJoyEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (joyTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyTouchId.current) {
        joyTouchId.current = null;
        setKnobOffset({ x: 0, y: 0 });
        setIsSprinting(false);
        engine?.setTouchMove(0, 0, false);
        break;
      }
    }
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    const dx = clientX - joyOrigin.current.x;
    const dy = clientY - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);
    const ox = Math.cos(angle) * clamped;
    const oy = Math.sin(angle) * clamped;
    setKnobOffset({ x: ox, y: oy });

    const nx = ox / maxRadius;
    const ny = -oy / maxRadius; // Up on screen = forward (+1)
    const sprint = dist > maxRadius * 0.84;
    setIsSprinting(sprint);
    engine?.setTouchMove(nx, ny, sprint);
  };

  // Smooth Camera Look Pad (right half of screen)
  const handleLookStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchId.current !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    lookTouchId.current = t.identifier;
    lookLast.current = { x: t.clientX, y: t.clientY };
  };

  const handleLookMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchId.current) {
        const dx = t.clientX - lookLast.current.x;
        const dy = t.clientY - lookLast.current.y;
        lookLast.current = { x: t.clientX, y: t.clientY };
        engine?.addLookDelta(dx, dy, true);
        break;
      }
    }
  };

  const handleLookEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchId.current) {
        lookTouchId.current = null;
        break;
      }
    }
  };

  const hpPotCount =
    countItem(player, 'hp_potion_small') + countItem(player, 'hp_potion_large');
  const manaPotCount =
    countItem(player, 'mana_potion_small') + countItem(player, 'mana_potion_large');

  return (
    <div className="touch-layer" aria-label="Kontrol Layar Sentuh Mobile">
      {/* Right-screen Camera Look Touch Pad */}
      <div
        className="touch-look-zone"
        onTouchStart={handleLookStart}
        onTouchMove={handleLookMove}
        onTouchEnd={handleLookEnd}
        onTouchCancel={handleLookEnd}
      />

      {/* Left Virtual Analog Joystick */}
      <div
        className="touch-joystick-zone"
        onTouchStart={handleJoyStart}
        onTouchMove={handleJoyMove}
        onTouchEnd={handleJoyEnd}
        onTouchCancel={handleJoyEnd}
      >
        <div className={`touch-joystick-base ${isSprinting ? 'sprinting' : ''}`}>
          <span className="touch-sprint-tag">Lari</span>
          <div
            className="touch-joystick-knob"
            style={{
              transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
            }}
          />
        </div>
      </div>

      {/* Bottom-Center Utility Strip: Potions, Torch, Horse */}
      <div className="touch-utility-strip">
        <button
          className="touch-util-btn"
          aria-label="Ramuan Nyawa"
          onTouchStart={(e) => {
            e.stopPropagation();
            engine?.quickUsePotion('hp');
          }}
          onClick={() => engine?.quickUsePotion('hp')}
        >
          <Heart size={18} color="#e05c58" />
          <span className="touch-util-count">{hpPotCount}</span>
        </button>

        <button
          className="touch-util-btn"
          aria-label="Ramuan Mana"
          onTouchStart={(e) => {
            e.stopPropagation();
            engine?.quickUsePotion('mana');
          }}
          onClick={() => engine?.quickUsePotion('mana')}
        >
          <Sparkles size={18} color="#5da4e8" />
          <span className="touch-util-count">{manaPotCount}</span>
        </button>

        <button
          className={`touch-util-btn ${player.torchLit ? 'active' : ''}`}
          aria-label="Nyalakan Obor"
          onTouchStart={(e) => {
            e.stopPropagation();
            engine?.toggleTorch();
          }}
          onClick={() => engine?.toggleTorch()}
        >
          <Flame size={18} />
        </button>

        <button
          className={`touch-util-btn ${player.isMounted ? 'active' : ''}`}
          aria-label="Panggil Kuda"
          onTouchStart={(e) => {
            e.stopPropagation();
            engine?.toggleHorse();
          }}
          onClick={() => engine?.toggleHorse()}
        >
          <Footprints size={18} />
        </button>
      </div>

      {/* Right Thumb Ergonomic Action Cluster */}
      <div className="touch-action-cluster">
        {/* Primary Attack (Tap Combo / Hold Heavy Charge) */}
        <button
          id="touch-btn-attack"
          className="touch-btn touch-btn-attack"
          aria-label="Serang"
          onTouchStart={(e) => {
            e.stopPropagation();
            engine?.startAttackCharge();
          }}
          onTouchEnd={(e) => {
            e.stopPropagation();
            engine?.releaseAttack();
          }}
          onMouseDown={() => engine?.startAttackCharge()}
          onMouseUp={() => engine?.releaseAttack()}
        >
          <Sword size={26} />
          <span className="touch-btn-sub">Serang</span>
        </button>

        {/* Block / Perfect Parry */}
        <button
          id="touch-btn-block"
          className={`touch-btn touch-btn-block ${isBlocking ? 'active-state' : ''}`}
          aria-label="Blokir dan Parry"
          onTouchStart={(e) => {
            e.stopPropagation();
            engine?.setBlocking(true);
          }}
          onTouchEnd={(e) => {
            e.stopPropagation();
            engine?.setBlocking(false);
          }}
          onMouseDown={() => engine?.setBlocking(true)}
          onMouseUp={() => engine?.setBlocking(false)}
        >
          <Shield size={20} />
          <span className="touch-btn-sub">Parry</span>
        </button>

        {/* Jump */}
        <button
          className="touch-btn touch-btn-jump"
          aria-label="Lompat"
          onTouchStart={(e) => {
            e.stopPropagation();
            engine?.triggerJump();
          }}
          onClick={() => engine?.triggerJump()}
        >
          <ArrowUp size={20} />
        </button>

        {/* Stealth Toggle */}
        <button
          className={`touch-btn touch-btn-stealth ${player.isStealth ? 'active-state' : ''}`}
          aria-label="Mengendap"
          onTouchStart={(e) => {
            e.stopPropagation();
            engine?.toggleStealth();
          }}
          onClick={() => engine?.toggleStealth()}
        >
          <EyeOff size={17} />
        </button>

        {/* 4 Arc Skill Buttons */}
        {player.equippedSkills.map((skillId, idx) => {
          const def = SKILLS[skillId];
          const cd = player.skillCooldowns[skillId] ?? 0;
          const unlocked = (player.skillLevels[skillId] ?? 0) > 0;
          return (
            <button
              key={skillId}
              className={`touch-btn touch-btn-skill s${idx}`}
              disabled={!unlocked}
              aria-label={def?.name ?? 'Skill'}
              onTouchStart={(e) => {
                e.stopPropagation();
                engine?.castSkillSlot(idx as 0 | 1 | 2 | 3);
              }}
              onClick={() => engine?.castSkillSlot(idx as 0 | 1 | 2 | 3)}
            >
              <Zap size={16} color={def?.color ?? '#dfbe78'} />
              <span className="touch-btn-sub">{def?.shortName}</span>
              {cd > 0.05 && <div className="touch-cd-mask">{Math.ceil(cd)}</div>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
