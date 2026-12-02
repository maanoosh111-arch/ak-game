import { InteractivePartId } from '../three/buildAK47Model';

export type FireSelectorMode = 'SAFE' | 'AUTO' | 'SEMI';
export type ChamberStatus = 'LIVE' | 'SPENT' | 'EMPTY';
export type MagazineStatus = 'LOCKED' | 'UNLOCKED' | 'DETACHED';

export interface WeaponTelemetryState {
  selectorMode: FireSelectorMode;
  selectorNorm: number; // 0 = SAFE (top), 0.5 = AUTO (mid), 1.0 = SEMI (bottom)
  boltPosition: number; // 0 = Closed in battery, 1 = Full rear stroke
  hammerCocked: boolean;
  chamberState: ChamberStatus;
  magState: MagazineStatus;
  magInsertionProgress: number; // 1 = Fully locked in well, 0 = Detached in staging zone
  magCatchProgress: number; // 0 = Rest, 1 = Fully depressed forward
  triggerProgress: number; // 0 = Rest, 1 = Fully pulled rearward
  dustCoverProgress: number; // 0 = Closed, 1 = Lifted open for inspection
  magAmmo: number; // 0 - 30
  totalShotsFired: number;
  cutawayMode: boolean;
  slowMotion: boolean;
  activePart: InteractivePartId | null;
  hoveredPart: InteractivePartId | null;
  activePartScreenPos: { x: number; y: number } | null;
  hoveredPartScreenPos: { x: number; y: number } | null;
  lastAction: {
    title: string;
    detail: string;
    tone: 'neutral' | 'amber' | 'green' | 'red';
    timestamp: number;
  };
}

export interface PartMetadata {
  id: InteractivePartId;
  name: string;
  russianCode: string;
  instruction: string;
  dragHint: string;
}

export const PART_METADATA: Record<InteractivePartId, PartMetadata> = {
  selector: {
    id: 'selector',
    name: 'Safety / Fire Selector Lever',
    russianCode: 'ПЕРЕВОДЧИК (ПРЕД / АВ / ОД)',
    instruction: 'Grab & drag UP or DOWN to switch between SAFE, FULL-AUTO (АВ), and SEMI-AUTO (ОД)',
    dragHint: 'DRAG UP / DOWN',
  },
  bolt_carrier: {
    id: 'bolt_carrier',
    name: 'Charging Handle & Bolt Carrier',
    russianCode: 'ЗАТВОРНАЯ РАМА',
    instruction: 'Grab & pull REARWARD (left) to extract/cock hammer, then RELEASE to slam forward & chamber a round',
    dragHint: 'PULL REARWARD & RELEASE',
  },
  mag_catch: {
    id: 'mag_catch',
    name: 'Magazine Release Paddle',
    russianCode: 'ЗАЩЕЛКА МАГАЗИНА',
    instruction: 'Grab & push FORWARD (right) toward magazine to unlatch the rear magazine lug',
    dragHint: 'PUSH FORWARD TO UNLATCH',
  },
  magazine: {
    id: 'magazine',
    name: '30-Rd 7.62×39mm Curved Magazine',
    russianCode: 'МАГАЗИН 7.62×39 (30 ПАТР.)',
    instruction: 'Grab & drag DOWN/FORWARD to rock out, or drag UP/REARWARD into receiver well to Rock-and-Lock',
    dragHint: 'DRAG DOWN TO REMOVE / UP TO ROCK & LOCK',
  },
  trigger: {
    id: 'trigger',
    name: 'Trigger & Disconnector Assembly',
    russianCode: 'СПУСКОВОЙ КРЮЧОК',
    instruction: 'Grab & pull REARWARD (left) past the sear wall to release the hammer & fire',
    dragHint: 'PULL REARWARD TO FIRE',
  },
  dust_cover: {
    id: 'dust_cover',
    name: 'Ribbed Receiver Dust Cover',
    russianCode: 'КРЫШКА СТВОЛЬНОЙ КОРОБКИ',
    instruction: 'Grab & pull UPWARD to pop open the receiver cover and expose the internal recoil spring & hammer',
    dragHint: 'PULL UP / DOWN TO OPEN COVER',
  },
};
