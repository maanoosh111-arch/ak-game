import { useCallback, useRef, useState } from 'react';
import {
  Camera,
  Crosshair,
  Eye,
  Gauge,
  Hand,
  HelpCircle,
  Layers,
  RotateCcw,
  ShieldAlert,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import {
  AKWorkbenchCanvas,
  AKWorkbenchController,
  CameraPresetId,
} from './components/AKWorkbenchCanvas';
import {
  PART_METADATA,
  WeaponTelemetryState,
} from './types/weaponState';
import { InteractivePartId } from './three/buildAK47Model';
import { weaponAudio } from './audio/weaponAudio';

const INITIAL_TELEMETRY: WeaponTelemetryState = {
  selectorMode: 'AUTO',
  selectorNorm: 0.5,
  boltPosition: 0,
  hammerCocked: true,
  chamberState: 'LIVE',
  magState: 'LOCKED',
  magInsertionProgress: 1,
  magCatchProgress: 0,
  triggerProgress: 0,
  dustCoverProgress: 0,
  magAmmo: 30,
  totalShotsFired: 0,
  cutawayMode: false,
  slowMotion: false,
  activePart: null,
  hoveredPart: null,
  activePartScreenPos: null,
  hoveredPartScreenPos: null,
  lastAction: {
    title: 'WORKBENCH READY // 7.62×39MM',
    detail: 'Grab & drag any weapon part by hand, or drag the dark background to orbit 360°.',
    tone: 'neutral',
    timestamp: 0,
  },
};

export function App() {
  const controllerRef = useRef<AKWorkbenchController | null>(null);
  const [telemetry, setTelemetry] = useState<WeaponTelemetryState>(INITIAL_TELEMETRY);
  const [muted, setMuted] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [activeCameraPreset, setActiveCameraPreset] = useState<CameraPresetId>('profile');

  const handleTelemetryChange = useCallback((nextState: WeaponTelemetryState) => {
    setTelemetry(nextState);
  }, []);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    weaponAudio.muted = next;
  };

  const handlePresetClick = (preset: CameraPresetId) => {
    setActiveCameraPreset(preset);
    controllerRef.current?.setCameraPreset(preset);
  };

  // Compute live travel percentage for whichever mechanical part is currently hovered or grabbed
  const focusedPart: InteractivePartId | null = telemetry.activePart || telemetry.hoveredPart;
  const focusedScreenPos = telemetry.activePartScreenPos || telemetry.hoveredPartScreenPos;

  const getPartProgressInfo = (partId: InteractivePartId): { percent: number; label: string } => {
    switch (partId) {
      case 'bolt_carrier':
        return {
          percent: Math.round(telemetry.boltPosition * 100),
          label:
            telemetry.boltPosition >= 0.82
              ? 'FULL STROKE (RELEASE TO CHAMBER)'
              : telemetry.selectorMode === 'SAFE' && telemetry.boltPosition >= 0.24
                ? 'BLOCKED BY SAFETY LEVER'
                : `BOLT TRAVEL: ${Math.round(telemetry.boltPosition * 100)}%`,
        };
      case 'selector':
        return {
          percent:
            telemetry.selectorMode === 'SAFE'
              ? 15
              : telemetry.selectorMode === 'AUTO'
                ? 55
                : 100,
          label: `DETENT: ${telemetry.selectorMode} (${
            telemetry.selectorMode === 'SAFE'
              ? 'ПРЕД'
              : telemetry.selectorMode === 'AUTO'
                ? 'АВ - 600 RPM'
                : 'ОД - SINGLE'
          })`,
        };
      case 'mag_catch':
        return {
          percent: Math.round(telemetry.magCatchProgress * 100),
          label:
            telemetry.magState !== 'LOCKED'
              ? 'LATCH RELEASED — PULL MAG DOWN'
              : `CATCH DEPRESSION: ${Math.round(telemetry.magCatchProgress * 100)}%`,
        };
      case 'magazine':
        return {
          percent: Math.round(telemetry.magInsertionProgress * 100),
          label:
            telemetry.magState === 'LOCKED'
              ? `LOCKED IN WELL (${telemetry.magAmmo}/30 RDS)`
              : telemetry.magState === 'DETACHED'
                ? `DETACHED (${telemetry.magAmmo}/30 RDS) — DRAG UP TO LOCK`
                : `ROCKING LUG: ${Math.round(telemetry.magInsertionProgress * 100)}%`,
        };
      case 'trigger':
        return {
          percent: Math.round(telemetry.triggerProgress * 100),
          label:
            telemetry.selectorMode === 'SAFE'
              ? 'BLOCKED BY SAFETY (ПРЕД)'
              : telemetry.triggerProgress >= 0.72
                ? 'SEAR BREAK // FIRING'
                : `TRIGGER PULL: ${Math.round(telemetry.triggerProgress * 100)}%`,
        };
      case 'dust_cover':
        return {
          percent: Math.round(telemetry.dustCoverProgress * 100),
          label:
            telemetry.dustCoverProgress > 0.5
              ? 'COVER OPEN (INTERNALS EXPOSED)'
              : 'COVER LOCKED (DRAG UP TO OPEN)',
        };
    }
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#08090B] select-none">
      {/* 100vw x 100vh 3D Interactive AK-47 Workbench Canvas */}
      <AKWorkbenchCanvas
        onTelemetryChange={handleTelemetryChange}
        controllerRef={controllerRef}
      />

      {/* ====================================================================
          FLOATING 3D PART CALLOUT BADGE (Appears when hovering or grabbing a part)
          ==================================================================== */}
      {focusedPart && focusedScreenPos && (
        <div
          className="pointer-events-none fixed z-30 transition-transform duration-75"
          style={{
            left: `${Math.min(Math.max(focusedScreenPos.x, 160), window.innerWidth - 180)}px`,
            top: `${Math.min(Math.max(focusedScreenPos.y - 82, 76), window.innerHeight - 140)}px`,
            transform: 'translate(-50%, -100%)',
          }}
        >
          <div
            className={`px-3.5 py-2.5 rounded-lg min-w-[245px] max-w-[300px] ${
              telemetry.activePart ? 'hud-panel-amber' : 'hud-panel'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="font-mono-tech text-[10px] tracking-widest uppercase text-[#F59E0B] font-semibold flex items-center gap-1.5">
                <Hand className="w-3 h-3" />
                {telemetry.activePart ? 'GRABBED // DRAGGING' : 'GRABBABLE PART'}
              </span>
              <span className="font-mono-tech text-[10px] text-[#8E96A4]">
                {PART_METADATA[focusedPart].russianCode}
              </span>
            </div>

            <div className="font-display text-sm font-bold text-[#E6E8EC] tracking-wide">
              {PART_METADATA[focusedPart].name}
            </div>

            {/* Live mechanical travel progress bar */}
            {(() => {
              const info = getPartProgressInfo(focusedPart);
              return (
                <div className="mt-2">
                  <div className="flex items-center justify-between text-[10px] font-mono-tech text-[#8E96A4] mb-1">
                    <span>{info.label}</span>
                    <span className="text-[#E6E8EC] font-semibold">{info.percent}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-black/60 rounded-full overflow-hidden border border-white/10">
                    <div
                      className="h-full bg-gradient-to-r from-[#D97706] to-[#F59E0B] transition-all duration-75"
                      style={{ width: `${Math.max(6, info.percent)}%` }}
                    />
                  </div>
                </div>
              );
            })()}

            <div className="mt-1.5 text-[11px] text-[#E6E8EC]/85 font-mono-tech tracking-tight">
              → {PART_METADATA[focusedPart].dragHint}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          TOP-LEFT: WEAPON DESIGNATION & LIVE MECHANICAL EVENT FEED
          ==================================================================== */}
      <div className="pointer-events-none fixed top-4 left-4 z-20 flex flex-col gap-2.5 max-w-md">
        <div className="hud-panel px-4 py-3 rounded-lg pointer-events-auto">
          <div className="flex items-center gap-2.5">
            <span className="inline-block w-2 h-2 rounded-full bg-[#F59E0B] animate-pulse" />
            <h1 className="font-display text-base sm:text-lg font-bold tracking-wider uppercase text-[#E6E8EC]">
              AK-47 // 7.62×39MM{' '}
              <span className="text-[#8E96A4] font-normal text-xs sm:text-sm">
                TACTILE WORKBENCH
              </span>
            </h1>
          </div>
          <p className="mt-1 text-xs text-[#8E96A4] leading-relaxed">
            Grab &amp; drag parts directly by hand:{' '}
            <span className="text-[#E6E8EC]">Charging Handle</span>,{' '}
            <span className="text-[#E6E8EC]">Selector Lever</span>,{' '}
            <span className="text-[#E6E8EC]">Mag Catch</span>,{' '}
            <span className="text-[#E6E8EC]">Banana Magazine</span>,{' '}
            <span className="text-[#E6E8EC]">Trigger</span>, and{' '}
            <span className="text-[#E6E8EC]">Dust Cover</span>.
          </p>
        </div>

        {/* Live Action Feedback Pill */}
        <div
          className={`hud-panel px-3.5 py-2.5 rounded-lg border-l-2 transition-colors duration-200 ${
            telemetry.lastAction.tone === 'green'
              ? 'border-l-[#10B981]'
              : telemetry.lastAction.tone === 'amber'
                ? 'border-l-[#F59E0B]'
                : telemetry.lastAction.tone === 'red'
                  ? 'border-l-[#EF4444]'
                  : 'border-l-[#8E96A4]'
          }`}
        >
          <div className="font-mono-tech text-[11px] font-semibold uppercase tracking-wider text-[#E6E8EC]">
            {telemetry.lastAction.title}
          </div>
          <div className="text-xs text-[#8E96A4] mt-0.5 leading-snug">
            {telemetry.lastAction.detail}
          </div>
        </div>
      </div>

      {/* ====================================================================
          TOP-RIGHT: 360° CAMERA PRESETS & INSPECTION TOOLS (X-RAY / SLOW-MO)
          ==================================================================== */}
      <div className="fixed top-4 right-4 z-20 flex flex-col items-end gap-2">
        <div className="hud-panel p-1.5 rounded-lg flex flex-wrap items-center gap-1">
          <div className="px-2 py-1 flex items-center gap-1.5 text-[11px] font-mono-tech text-[#8E96A4] uppercase">
            <Camera className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span className="hidden sm:inline">360° View:</span>
          </div>
          {(
            [
              { id: 'profile', label: '¾ Profile' },
              { id: 'receiver', label: 'Breech Macro' },
              { id: 'operator', label: 'Iron Sights' },
              { id: 'left_side', label: 'Left Side' },
            ] as { id: CameraPresetId; label: string }[]
          ).map((cam) => (
            <button
              key={cam.id}
              onClick={() => handlePresetClick(cam.id)}
              className={`px-2.5 py-1 rounded text-xs font-mono-tech transition-colors cursor-pointer ${
                activeCameraPreset === cam.id
                  ? 'bg-[#D97706] text-white font-semibold'
                  : 'text-[#8E96A4] hover:text-[#E6E8EC] hover:bg-white/5'
              }`}
            >
              {cam.label}
            </button>
          ))}
        </div>

        {/* Inspection Mode Toggles */}
        <div className="hud-panel p-1.5 rounded-lg flex items-center gap-1.5">
          <button
            onClick={() => controllerRef.current?.toggleCutaway()}
            className={`px-2.5 py-1.5 rounded text-xs font-mono-tech flex items-center gap-1.5 transition-colors cursor-pointer ${
              telemetry.cutawayMode
                ? 'bg-[#F59E0B]/20 text-[#F59E0B] border border-[#F59E0B]/40'
                : 'text-[#8E96A4] hover:text-[#E6E8EC] hover:bg-white/5'
            }`}
            title="Toggle X-Ray Cutaway to see internal hammer, recoil spring, and chamber"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>X-Ray Cutaway</span>
          </button>

          <button
            onClick={() => controllerRef.current?.toggleSlowMotion()}
            className={`px-2.5 py-1.5 rounded text-xs font-mono-tech flex items-center gap-1.5 transition-colors cursor-pointer ${
              telemetry.slowMotion
                ? 'bg-[#F59E0B]/20 text-[#F59E0B] border border-[#F59E0B]/40'
                : 'text-[#8E96A4] hover:text-[#E6E8EC] hover:bg-white/5'
            }`}
            title="Slow down cyclic kinematics to 0.22x speed"
          >
            <Gauge className="w-3.5 h-3.5" />
            <span>{telemetry.slowMotion ? '0.22× Slow-Mo' : '1.0× Speed'}</span>
          </button>

          <button
            onClick={toggleMute}
            className="p-1.5 rounded text-[#8E96A4] hover:text-[#E6E8EC] hover:bg-white/5 transition-colors cursor-pointer"
            title={muted ? 'Unmute mechanical audio' : 'Mute mechanical audio'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-[#EF4444]" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            onClick={() => setShowGuide((v) => !v)}
            className={`px-2.5 py-1.5 rounded text-xs font-mono-tech flex items-center gap-1 transition-colors cursor-pointer ${
              showGuide
                ? 'bg-white/15 text-white'
                : 'text-[#8E96A4] hover:text-[#E6E8EC] hover:bg-white/5'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>Controls</span>
          </button>
        </div>
      </div>

      {/* ====================================================================
          INTERACTIVE MANUAL / PARTS DRAWER (Collapsible via 'Controls' button)
          ==================================================================== */}
      {showGuide && (
        <div className="fixed top-28 right-4 z-30 w-80 sm:w-96 hud-panel rounded-xl p-4 border border-white/15 shadow-2xl">
          <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Wrench className="w-4 h-4 text-[#F59E0B]" />
              <span className="font-display text-sm font-bold uppercase tracking-wider">
                Manual Manipulation Guide
              </span>
            </div>
            <button
              onClick={() => setShowGuide(false)}
              className="text-xs font-mono-tech text-[#8E96A4] hover:text-white cursor-pointer"
            >
              [CLOSE]
            </button>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="p-2 rounded bg-white/[0.03] border border-white/5">
              <div className="font-mono-tech text-[#F59E0B] font-semibold">
                1. 360° FREE CAMERA
              </div>
              <p className="text-[#8E96A4] mt-0.5">
                Drag anywhere on the dark studio background (or Right-Click drag) to orbit 360°.
                Scroll wheel to zoom in on receiver markings &amp; chamber.
              </p>
            </div>

            <div className="p-2 rounded bg-white/[0.03] border border-white/5">
              <div className="font-mono-tech text-[#E6E8EC] font-semibold">
                2. SAFETY / SELECTOR LEVER (ПРЕД / АВ / ОД)
              </div>
              <p className="text-[#8E96A4] mt-0.5">
                Grab the lever on the right side of the receiver and drag{' '}
                <strong className="text-white">UP</strong> for SAFE,{' '}
                <strong className="text-white">MIDDLE</strong> for FULL-AUTO (600 RPM), or{' '}
                <strong className="text-white">DOWN</strong> for SEMI-AUTO.
              </p>
            </div>

            <div className="p-2 rounded bg-white/[0.03] border border-white/5">
              <div className="font-mono-tech text-[#E6E8EC] font-semibold">
                3. CHARGING HANDLE &amp; BOLT CARRIER
              </div>
              <p className="text-[#8E96A4] mt-0.5">
                Grab the charging handle and pull it{' '}
                <strong className="text-white">REARWARD</strong> past 82% to eject any chambered
                round and cock the internal hammer. <strong className="text-white">RELEASE</strong>{' '}
                to let the recoil spring slam the bolt forward and feed a round!
              </p>
            </div>

            <div className="p-2 rounded bg-white/[0.03] border border-white/5">
              <div className="font-mono-tech text-[#E6E8EC] font-semibold">
                4. MAGAZINE RELEASE &amp; ROCK-AND-LOCK
              </div>
              <p className="text-[#8E96A4] mt-0.5">
                Push the <strong className="text-white">Mag Catch Paddle</strong> forward (or pull
                the <strong className="text-white">Curved Magazine</strong> firmly downward) to rock
                it out. Grab the detached magazine and drag it{' '}
                <strong className="text-white">UPWARD</strong> into the well to Rock-and-Lock a full
                30-round mag!
              </p>
            </div>

            <div className="p-2 rounded bg-white/[0.03] border border-white/5">
              <div className="font-mono-tech text-[#E6E8EC] font-semibold">
                5. TRIGGER &amp; DUST COVER
              </div>
              <p className="text-[#8E96A4] mt-0.5">
                Grab the <strong className="text-white">Trigger</strong> and pull rearward (or hold{' '}
                <code className="text-[#F59E0B]">Spacebar</code>) to fire. Grab the{' '}
                <strong className="text-white">Ribbed Dust Cover</strong> and pull UP to expose the
                internal recoil spring and hammer!
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          BOTTOM TELEMETRY STRIP: MECHANICAL STATUS & TACTILE ASSIST CONTROLS
          ==================================================================== */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[96vw] max-w-5xl">
        <div className="hud-panel rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-4">
          {/* 1. Fire Selector Readout */}
          <div className="flex items-center gap-3">
            <div className="flex flex-col">
              <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#8E96A4]">
                Fire Selector
              </span>
              <div className="flex items-center gap-1.5 mt-1">
                {(['SAFE', 'AUTO', 'SEMI'] as const).map((mode) => {
                  const active = telemetry.selectorMode === mode;
                  return (
                    <span
                      key={mode}
                      className={`px-2 py-0.5 rounded text-xs font-mono-tech font-semibold transition-all ${
                        active
                          ? mode === 'SAFE'
                            ? 'bg-white/15 text-white border border-white/30'
                            : 'bg-[#D97706] text-white shadow-sm'
                          : 'text-[#8E96A4]/60 bg-black/30'
                      }`}
                    >
                      {mode === 'SAFE' ? 'SAFE' : mode === 'AUTO' ? 'AUTO (АВ)' : 'SEMI (ОД)'}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="h-8 w-px bg-white/10 hidden sm:block" />

          {/* 2. Chamber & Hammer Telemetry */}
          <div className="flex items-center gap-5">
            <div>
              <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#8E96A4] block">
                Chamber (7.62×39mm)
              </span>
              <div className="flex items-center gap-1.5 mt-1">
                <span
                  className={`w-2 h-2 rounded-full ${
                    telemetry.chamberState === 'LIVE'
                      ? 'bg-[#10B981] shadow-[0_0_8px_#10B981]'
                      : 'bg-[#EF4444]'
                  }`}
                />
                <span
                  className={`font-mono-tech text-xs font-semibold ${
                    telemetry.chamberState === 'LIVE' ? 'text-[#10B981]' : 'text-[#8E96A4]'
                  }`}
                >
                  {telemetry.chamberState === 'LIVE' ? 'CHAMBERED: LIVE' : 'EMPTY (DRY)'}
                </span>
              </div>
            </div>

            <div>
              <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#8E96A4] block">
                Internal Hammer
              </span>
              <div className="font-mono-tech text-xs font-semibold mt-1 flex items-center gap-1.5">
                {telemetry.hammerCocked ? (
                  <span className="text-[#E6E8EC]">COCKED &amp; READY</span>
                ) : (
                  <span className="text-[#F59E0B] flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    UNCOCKED (RACK BOLT)
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="h-8 w-px bg-white/10 hidden md:block" />

          {/* 3. Magazine Status & Ammo Counter */}
          <div className="flex items-center gap-4">
            <div>
              <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#8E96A4] block">
                Curved Magazine ({telemetry.magState})
              </span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="font-mono-tech text-base font-bold text-[#E6E8EC]">
                  {telemetry.magAmmo}{' '}
                  <span className="text-xs font-normal text-[#8E96A4]">/ 30 RDS</span>
                </span>
                <span
                  className={`text-[10px] font-mono-tech px-1.5 py-0.5 rounded ${
                    telemetry.magState === 'LOCKED'
                      ? 'bg-[#10B981]/15 text-[#10B981]'
                      : 'bg-[#F59E0B]/20 text-[#F59E0B]'
                  }`}
                >
                  {telemetry.magState === 'LOCKED'
                    ? 'SEATED'
                    : telemetry.magState === 'UNLOCKED'
                      ? 'UNLATCHED'
                      : 'DETACHED'}
                </span>
              </div>
            </div>
          </div>

          {/* 4. Quick Mechanical Assist Buttons (Supplementing Direct Hand Dragging) */}
          <div className="flex items-center gap-2 ml-auto">
            <button
              onClick={() => controllerRef.current?.fieldRackBolt()}
              className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-mono-tech text-[#E6E8EC] flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Or grab and pull the Charging Handle directly on the 3D rifle!"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#F59E0B]" />
              <span>Rack Bolt</span>
            </button>

            {telemetry.magAmmo < 30 && (
              <button
                onClick={() => controllerRef.current?.refillMagazine()}
                className="px-3 py-1.5 rounded-lg bg-[#D97706]/20 hover:bg-[#D97706]/35 border border-[#F59E0B]/40 text-xs font-mono-tech text-[#F59E0B] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>Fill 30 Rds</span>
              </button>
            )}

            <div className="hidden lg:flex items-center gap-1.5 pl-2 text-[11px] font-mono-tech text-[#8E96A4]">
              <Eye className="w-3.5 h-3.5 text-[#8E96A4]" />
              <span>Drag bg = 360° • Drag part = Operate</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
