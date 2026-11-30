import { RankedRacerSnapshot, SecretConfig, Student } from '../types/race';
import { buildShortNameMap } from '../utils/nameFormat';

export interface BananaItem {
  id: number;
  progressX: number;
  laneIndex: number;
  active: boolean;
  flyTimer: number;
  flyStartX: number;
  flyStartY: number;
}

export interface FloatingCallout {
  text: string;
  progressX: number;
  laneYRatio: number;
  ttl: number;
  maxTtl: number;
  tone: 'funny' | 'sprint';
}

interface InternalRacer {
  id: string;
  fullName: string;
  shortName: string;
  isTargetLast: boolean;
  isPhotoRival: boolean;
  laneRatio: number;
  hairStyle: number;
  shirtTint: string;
  hopFreq: number;
  hopPhase: number;
  surgeTimer: number;
  surgeState: 'boost' | 'normal' | 'tired';
  surgeSpeedMult: number;
  baseChaosSpeed: number;
  progress: number;
  currentVel: number;
  sprintLocked: boolean;
  sprintStartPos: number;
  sprintStartVel: number;
  finishTime: number;
  coastDist: number;
  slipTimer: number;
  slipsTaken: number;
  labelWidthPx: number;
}

export interface RaceEngineCallbacks {
  onCountdownStep: (step: 3 | 2 | 1 | 'GO') => void;
  onBananaSlip: (studentShortName: string) => void;
  onSprintStart: () => void;
  onHudTick: (snapshot: {
    phase: 'ready' | 'countdown' | 'racing' | 'finished';
    countdownLabel: string;
    remainingSeconds: number;
    rankings: RankedRacerSnapshot[];
  }) => void;
  onFinish: (losers: Student[], finalRankings: RankedRacerSnapshot[]) => void;
}

const FUNNY_BANANA_MESSAGES = [
  'Coi chừng vỏ chuối!',
  'Té rồi... đứng dậy nhảy tiếp!',
  'Vấp nhẹ thôi, đuổi kịp ngay!',
  'Giữ chắc bao bố nha!',
];

const BOOST_MESSAGES = [
  'Bứt tốc thần sầu!',
  'Lội ngược dòng kìa!',
  'Nhảy cao quá đỉnh!',
];

const SPRINT_MESSAGES = [
  'Nước rút sát nút! Ai sẽ về cuối đây?!',
  'Cố lên! Vạch đích ngay trước mắt!',
];

function hashCode(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function cryptoRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const range = 0x100000000;
    const limit = Math.floor(range / maxExclusive) * maxExclusive;
    const buf = new Uint32Array(1);
    let val = 0;
    do {
      crypto.getRandomValues(buf);
      val = buf[0];
    } while (val >= limit);
    return val % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

export function cryptoRandomFloat(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] / 0x100000000;
  }
  return Math.random();
}

export function fairShuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function selectTargetLosers(
  activeStudents: Student[],
  requestedCallCount: number,
  secretConfig: SecretConfig
): Student[] {
  const count = Math.max(1, Math.min(requestedCallCount, activeStudents.length));
  if (!secretConfig.enabled || secretConfig.selectedIds.length === 0) {
    return fairShuffle(activeStudents).slice(0, count);
  }

  const secretSet = new Set(secretConfig.selectedIds);
  const prioritized = activeStudents.filter((s) => secretSet.has(s.id));
  const others = activeStudents.filter((s) => !secretSet.has(s.id));

  if (prioritized.length >= count) {
    return fairShuffle(prioritized).slice(0, count);
  }

  const chosen = [...fairShuffle(prioritized)];
  const needed = count - chosen.length;
  chosen.push(...fairShuffle(others).slice(0, needed));
  return chosen;
}

export class SackRaceEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private bgCanvas: HTMLCanvasElement;
  private bgCtx: CanvasRenderingContext2D;

  private width = 800;
  private height = 500;
  private trackLeft = 56;
  private trackRight = 744;
  private trackTop = 190;
  private trackBottom = 465;

  private durationSec: number;
  private callCount: number;
  private callbacks: RaceEngineCallbacks;
  private racers: InternalRacer[] = [];
  private targetLosers: Student[] = [];
  private bananas: BananaItem[] = [];
  private callouts: FloatingCallout[] = [];
  private petals: Float32Array;

  private labelX: Float32Array;
  private labelY: Float32Array;
  private labelW: Float32Array;
  private labelH: Float32Array;
  private drawOrder: Int32Array;
  private rankOrder: Int32Array;
  private rankOfIndex: Int32Array;

  private rafId: number | null = null;
  private lastFrameTs = 0;
  private paused = false;
  private destroyed = false;

  private phase: 'ready' | 'countdown' | 'racing' | 'finished' = 'ready';
  private countdownElapsed = 0;
  private lastCountdownStep = 4;
  private raceElapsed = 0;
  private sprintAnnounced = false;
  private hudEmitTimer = 0;
  private cheerBannerTimer = 0;

  constructor(
    canvas: HTMLCanvasElement,
    activeStudents: Student[],
    callCount: number,
    durationSec: number,
    secretConfig: SecretConfig,
    callbacks: RaceEngineCallbacks
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Canvas 2D context unavailable');
    }
    this.ctx = context;

    this.bgCanvas = document.createElement('canvas');
    const offCtx = this.bgCanvas.getContext('2d', { alpha: false });
    if (!offCtx) {
      throw new Error('Offscreen Canvas 2D context unavailable');
    }
    this.bgCtx = offCtx;

    this.durationSec = durationSec;
    this.callCount = Math.max(1, Math.min(callCount, activeStudents.length));
    this.callbacks = callbacks;

    this.targetLosers = selectTargetLosers(activeStudents, this.callCount, secretConfig);
    const loserIdSet = new Set(this.targetLosers.map((s) => s.id));
    const shortMap = buildShortNameMap(activeStudents);

    const n = activeStudents.length;
    this.labelX = new Float32Array(n);
    this.labelY = new Float32Array(n);
    this.labelW = new Float32Array(n);
    this.labelH = new Float32Array(n);
    this.drawOrder = new Int32Array(n);
    this.rankOrder = new Int32Array(n);
    this.rankOfIndex = new Int32Array(n);

    const safeStudents = activeStudents.filter((s) => !loserIdSet.has(s.id));
    const safeCount = safeStudents.length;
    const loserCount = this.targetLosers.length;

    const safeOrder = fairShuffle(safeStudents.map((s) => s.id));
    const loserOrder = fairShuffle(this.targetLosers.map((s) => s.id));

    const decoyCount = Math.min(safeCount, Math.max(3, loserCount + 3));
    const mainSafeCount = Math.max(0, safeCount - decoyCount);
    const photoRivalSet = new Set<string>();

    const finishTimeMap = new Map<string, { finishTime: number; coastDist: number }>();
    safeOrder.forEach((id, idx) => {
      if (idx < mainSafeCount) {
        const ratio = mainSafeCount <= 1 ? 0.5 : idx / (mainSafeCount - 1);
        const finishTime = durationSec * (0.912 + ratio * 0.062);
        const coastDist = 0.058 - ratio * 0.022;
        finishTimeMap.set(id, { finishTime, coastDist });
      } else {
        photoRivalSet.add(id);
        const dIdx = idx - mainSafeCount;
        const ratio = decoyCount <= 1 ? 0.5 : dIdx / (decoyCount - 1);
        const finishTime = durationSec * (0.979 + ratio * 0.012);
        const coastDist = 0.032 - ratio * 0.010;
        finishTimeMap.set(id, { finishTime, coastDist });
      }
    });

    loserOrder.forEach((id, idx) => {
      const ratio = loserCount <= 1 ? 1.0 : idx / (loserCount - 1);
      const finishTime = durationSec * (0.9965 + ratio * 0.0035);
      const coastDist = 0.014 - ratio * 0.010;
      finishTimeMap.set(id, { finishTime, coastDist });
    });

    const laneSlots = fairShuffle(Array.from({ length: n }, (_, i) => i));

    this.ctx.font = '700 11px "Be Vietnam Pro", system-ui, sans-serif';

    this.racers = activeStudents.map((stu, idx) => {
      const h = hashCode(stu.id + stu.fullName);
      const shortName = shortMap.get(stu.id) ?? stu.fullName;
      const isTargetLast = loserIdSet.has(stu.id);
      const isPhotoRival = photoRivalSet.has(stu.id);
      const slot = laneSlots[idx];
      const laneRatio = n <= 1 ? 0.52 : (slot + 0.5) / n;
      const timing = finishTimeMap.get(stu.id) ?? {
        finishTime: durationSec,
        coastDist: 0.01,
      };
      const measured = this.ctx.measureText(shortName).width;

      const initialRoll = cryptoRandomFloat();
      const initialBoost = isTargetLast
        ? 1.08 + cryptoRandomFloat() * 0.36
        : initialRoll < 0.32
        ? 1.25 + cryptoRandomFloat() * 0.35
        : initialRoll < 0.72
        ? 0.92 + cryptoRandomFloat() * 0.22
        : 0.68 + cryptoRandomFloat() * 0.18;

      return {
        id: stu.id,
        fullName: stu.fullName,
        shortName,
        isTargetLast,
        isPhotoRival,
        laneRatio,
        hairStyle: h % 4,
        shirtTint: h % 2 === 0 ? '#FFFFFF' : '#F8FAFC',
        hopFreq: 7.6 + ((h % 19) / 19) * 2.1,
        hopPhase: cryptoRandomFloat() * Math.PI * 2,
        surgeTimer: 0.7 + cryptoRandomFloat() * 1.1,
        surgeState: initialBoost > 1.22 ? 'boost' : initialBoost < 0.8 ? 'tired' : 'normal',
        surgeSpeedMult: initialBoost,
        baseChaosSpeed: 0.825 / (0.84 * durationSec),
        progress: 0,
        currentVel: 0,
        sprintLocked: false,
        sprintStartPos: 0,
        sprintStartVel: 0,
        finishTime: timing.finishTime,
        coastDist: timing.coastDist,
        slipTimer: 0,
        slipsTaken: 0,
        labelWidthPx: Math.ceil(measured + 14),
      };
    });

    for (let i = 0; i < n; i++) {
      this.drawOrder[i] = i;
      this.rankOrder[i] = i;
    }
    this.sortByDepth();
    this.spawnInitialBananas();

    this.petals = new Float32Array(24 * 5);
    for (let i = 0; i < 24; i++) {
      const base = i * 5;
      this.petals[base] = Math.random();
      this.petals[base + 1] = Math.random() * 0.45;
      this.petals[base + 2] = 0.015 + Math.random() * 0.025;
      this.petals[base + 3] = 0.025 + Math.random() * 0.03;
      this.petals[base + 4] = Math.random() * Math.PI * 2;
    }

    this.resize();
  }

  private sortByDepth(): void {
    for (let i = 1; i < this.drawOrder.length; i++) {
      const key = this.drawOrder[i];
      const keyY = this.racers[key].laneRatio;
      let j = i - 1;
      while (j >= 0 && this.racers[this.drawOrder[j]].laneRatio > keyY) {
        this.drawOrder[j + 1] = this.drawOrder[j];
        j--;
      }
      this.drawOrder[j + 1] = key;
    }
  }

  private updateRanks(): void {
    const n = this.rankOrder.length;
    for (let i = 1; i < n; i++) {
      const key = this.rankOrder[i];
      const keyProg = this.racers[key].progress;
      let j = i - 1;
      while (j >= 0 && this.racers[this.rankOrder[j]].progress < keyProg) {
        this.rankOrder[j + 1] = this.rankOrder[j];
        j--;
      }
      this.rankOrder[j + 1] = key;
    }
    for (let r = 0; r < n; r++) {
      this.rankOfIndex[this.rankOrder[r]] = r + 1;
    }
  }

  private spawnInitialBananas(): void {
    const n = this.racers.length;
    if (n === 0) return;
    const bananaTotal = Math.min(6, Math.max(2, Math.round(this.durationSec / 5)));
    const candidateIndices = fairShuffle(Array.from({ length: n }, (_, i) => i)).slice(0, bananaTotal);

    this.bananas = candidateIndices.map((racerIdx, idx) => ({
      id: idx + 1,
      progressX: 0.16 + ((idx + 0.4) / bananaTotal) * 0.54,
      laneIndex: racerIdx,
      active: true,
      flyTimer: 0,
      flyStartX: 0,
      flyStartY: 0,
    }));
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(300, Math.floor(rect.width));
    const h = Math.max(320, Math.floor(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    this.width = w;
    this.height = h;

    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isCompact = w < 640;
    this.trackLeft = isCompact ? 38 : 84;
    this.trackRight = isCompact ? w - 42 : w - 96;
    this.trackTop = Math.floor(h * (isCompact ? 0.30 : 0.36));
    this.trackBottom = Math.floor(h - (isCompact ? 18 : 24));

    this.bgCanvas.width = Math.floor(w * dpr);
    this.bgCanvas.height = Math.floor(h * dpr);
    this.bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.renderStaticSchoolyard();
  }

  private renderStaticSchoolyard(): void {
    const ctx = this.bgCtx;
    const w = this.width;
    const h = this.height;
    const horizonY = this.trackTop - 16;

    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    skyGrad.addColorStop(0, '#7DD3FC');
    skyGrad.addColorStop(0.65, '#BAE6FD');
    skyGrad.addColorStop(1, '#E0F2FE');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, horizonY);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    const cloudPositions = [0.14, 0.48, 0.82];
    for (const ratio of cloudPositions) {
      const cx = w * ratio;
      const cy = Math.max(28, horizonY * 0.24);
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.arc(cx + 16, cy - 5, 22, 0, Math.PI * 2);
      ctx.arc(cx + 36, cy, 16, 0, Math.PI * 2);
      ctx.fill();
    }

    const bldgWidth = Math.min(540, w * 0.66);
    const bldgX = (w - bldgWidth) * 0.5;
    const bldgHeight = Math.max(76, Math.min(125, horizonY * 0.62));
    const bldgY = horizonY - bldgHeight;

    ctx.fillStyle = '#FDE047';
    ctx.fillRect(bldgX, bldgY + 22, bldgWidth, bldgHeight - 22);
    ctx.strokeStyle = '#CA8A04';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bldgX, bldgY + 22, bldgWidth, bldgHeight - 22);

    const midFloorY = bldgY + 22 + (bldgHeight - 22) * 0.5;
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(bldgX - 3, midFloorY - 3, bldgWidth + 6, 6);

    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.moveTo(bldgX - 14, bldgY + 24);
    ctx.lineTo(bldgX + 18, bldgY);
    ctx.lineTo(bldgX + bldgWidth - 18, bldgY);
    ctx.lineTo(bldgX + bldgWidth + 14, bldgY + 24);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#991B1B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bldgX - 14, bldgY + 24);
    ctx.lineTo(bldgX + bldgWidth + 14, bldgY + 24);
    ctx.stroke();

    const winCount = w < 520 ? 5 : 8;
    const winGap = bldgWidth / (winCount + 1);
    const winW = Math.min(22, winGap * 0.55);
    const winH = Math.max(14, (bldgHeight - 36) * 0.32);

    ctx.fillStyle = '#15803D';
    for (let i = 1; i <= winCount; i++) {
      const wx = bldgX + i * winGap - winW * 0.5;
      ctx.fillRect(wx, bldgY + 30, winW, winH);
      ctx.fillRect(wx, midFloorY + 6, winW, winH);
    }

    if (bldgWidth > 210) {
      const bannerW = Math.min(230, bldgWidth * 0.58);
      const bannerX = w * 0.5 - bannerW * 0.5;
      const bannerY = midFloorY - 9;
      ctx.fillStyle = '#B91C1C';
      ctx.fillRect(bannerX, bannerY, bannerW, 14);
      ctx.fillStyle = '#FEF08A';
      ctx.font = '800 8.5px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('THI ĐUA DẠY TỐT - HỌC TỐT', w * 0.5, bannerY + 7.5);
    }

    this.drawPhuongTree(ctx, Math.max(42, bldgX * 0.46), horizonY, w < 520 ? 0.78 : 1.08);
    this.drawPhuongTree(ctx, Math.min(w - 42, bldgX + bldgWidth + (w - (bldgX + bldgWidth)) * 0.54), horizonY, w < 520 ? 0.78 : 1.08);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, horizonY * 0.34);
    ctx.quadraticCurveTo(w * 0.26, horizonY * 0.58, w * 0.5, horizonY * 0.38);
    ctx.quadraticCurveTo(w * 0.74, horizonY * 0.58, w, horizonY * 0.34);
    ctx.stroke();

    const flagPalette = ['#EF4444', '#FACC15', '#22C55E', '#3B82F6', '#F97316', '#EC4899'];
    const flagSteps = w < 520 ? 10 : 18;
    for (let f = 1; f < flagSteps; f++) {
      const u = f / flagSteps;
      const fx = u * w;
      const localU = u < 0.5 ? u * 2 : (u - 0.5) * 2;
      const startY = u < 0.5 ? horizonY * 0.34 : horizonY * 0.38;
      const endY = u < 0.5 ? horizonY * 0.38 : horizonY * 0.34;
      const ctrlY = horizonY * 0.58;
      const fy =
        (1 - localU) * (1 - localU) * startY +
        2 * (1 - localU) * localU * ctrlY +
        localU * localU * endY;
      ctx.fillStyle = flagPalette[f % flagPalette.length];
      ctx.beginPath();
      ctx.moveTo(fx - 6, fy);
      ctx.lineTo(fx + 6, fy);
      ctx.lineTo(fx, fy + 13);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#22C55E';
    ctx.fillRect(0, horizonY - 4, w, 22);

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, horizonY - 8);
    ctx.lineTo(w, horizonY - 8);
    ctx.moveTo(0, horizonY - 2);
    ctx.lineTo(w, horizonY - 2);
    for (let fx = 8; fx < w; fx += 18) {
      ctx.moveTo(fx, horizonY - 12);
      ctx.lineTo(fx, horizonY + 2);
    }
    ctx.stroke();

    const trackH = h - this.trackTop;
    ctx.fillStyle = '#EA580C';
    ctx.fillRect(0, this.trackTop, w, trackH);

    const visualLanes = 8;
    const laneHeight = (this.trackBottom - this.trackTop) / visualLanes;

    for (let l = 0; l < visualLanes; l++) {
      const ly = this.trackTop + l * laneHeight;
      ctx.fillStyle = l % 2 === 0 ? '#EA580C' : '#D94E08';
      ctx.fillRect(0, ly, w, laneHeight);

      if (l > 0) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([12, 10]);
        ctx.beginPath();
        ctx.moveTo(0, ly);
        ctx.lineTo(w, ly);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, this.trackTop - 3, w, 4);
    ctx.fillRect(0, this.trackBottom, w, 4);
    ctx.fillStyle = '#16A34A';
    ctx.fillRect(0, this.trackBottom + 4, w, Math.max(0, h - (this.trackBottom + 4)));

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(this.trackLeft - 3, this.trackTop, 5, this.trackBottom - this.trackTop);

    const checkerSize = 8;
    const finishX = this.trackRight;
    for (let y = this.trackTop; y < this.trackBottom; y += checkerSize) {
      const row = Math.floor((y - this.trackTop) / checkerSize);
      const hSeg = Math.min(checkerSize, this.trackBottom - y);
      ctx.fillStyle = row % 2 === 0 ? '#FFFFFF' : '#0F172A';
      ctx.fillRect(finishX - checkerSize, y, checkerSize, hSeg);
      ctx.fillStyle = row % 2 === 0 ? '#0F172A' : '#FFFFFF';
      ctx.fillRect(finishX, y, checkerSize, hSeg);
    }

    ctx.fillStyle = '#991B1B';
    ctx.fillRect(finishX - 2, this.trackTop - 16, 4, 18);
    ctx.fillRect(finishX - 2, this.trackBottom - 4, 4, 14);

    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.font = '800 10px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('XUẤT PHÁT', this.trackLeft, this.trackTop - 9);
    ctx.fillText('ĐÍCH', finishX, this.trackTop - 9);
    ctx.restore();
  }

  private drawPhuongTree(ctx: CanvasRenderingContext2D, x: number, groundY: number, scale: number): void {
    ctx.save();
    ctx.translate(x, groundY);
    ctx.scale(scale, scale);

    ctx.fillStyle = '#78350F';
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(-4, -56);
    ctx.lineTo(5, -56);
    ctx.lineTo(8, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#15803D';
    const greenBlobs = [
      [-28, -62, 22],
      [26, -60, 21],
      [0, -76, 26],
      [-16, -78, 20],
      [18, -76, 20],
    ];
    for (const [bx, by, br] of greenBlobs) {
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#EF4444';
    const redClusters = [
      [-24, -68, 13],
      [-6, -84, 15],
      [16, -80, 14],
      [28, -64, 12],
      [2, -66, 12],
    ];
    for (const [rx, ry, rr] of redClusters) {
      ctx.beginPath();
      ctx.arc(rx, ry, rr, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.arc(-12, -74, 9, 0, Math.PI * 2);
    ctx.arc(12, -72, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  public start(): void {
    this.lastFrameTs = performance.now();
    const tick = (now: number) => {
      if (this.destroyed) return;
      const rawDt = (now - this.lastFrameTs) / 1000;
      this.lastFrameTs = now;
      const dt = Math.min(0.05, Math.max(0, rawDt));

      if (!this.paused) {
        this.update(dt);
      }
      this.render(now / 1000);

      if (this.phase !== 'finished') {
        this.rafId = window.requestAnimationFrame(tick);
      }
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public triggerStartCountdown(): void {
    if (this.phase !== 'ready') return;
    this.phase = 'countdown';
    this.countdownElapsed = 0;
    this.lastCountdownStep = 4;
    this.lastFrameTs = performance.now();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.lastFrameTs = performance.now();
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private pushCallout(text: string, progressX: number, laneYRatio: number, tone: 'funny' | 'sprint' = 'funny'): void {
    if (this.callouts.length >= 4) {
      this.callouts.shift();
    }
    this.callouts.push({
      text,
      progressX: Math.max(0.12, Math.min(0.88, progressX)),
      laneYRatio: Math.max(0.08, Math.min(0.86, laneYRatio)),
      ttl: tone === 'sprint' ? 2.4 : 1.75,
      maxTtl: tone === 'sprint' ? 2.4 : 1.75,
      tone,
    });
  }

  private update(dt: number): void {
    for (let i = 0; i < 24; i++) {
      const b = i * 5;
      this.petals[b] += this.petals[b + 2] * dt;
      this.petals[b + 1] += this.petals[b + 3] * dt;
      this.petals[b + 4] += 1.8 * dt;
      if (this.petals[b] > 1.04 || this.petals[b + 1] > 0.55) {
        this.petals[b] = Math.random() * 0.95;
        this.petals[b + 1] = 0.04;
      }
    }

    if (this.phase === 'ready') {
      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.2) {
        this.hudEmitTimer = 0;
        this.emitHud('SẴN SÀNG');
      }
      return;
    }

    if (this.phase === 'countdown') {
      this.countdownElapsed += dt;
      const stepDuration = 0.78;
      const remainingSteps = 3 - Math.floor(this.countdownElapsed / stepDuration);

      if (remainingSteps >= 1 && remainingSteps <= 3 && remainingSteps < this.lastCountdownStep) {
        this.lastCountdownStep = remainingSteps;
        this.callbacks.onCountdownStep(remainingSteps as 3 | 2 | 1);
      }

      if (this.countdownElapsed >= stepDuration * 3) {
        this.phase = 'racing';
        this.callbacks.onCountdownStep('GO');
      }

      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.12) {
        this.hudEmitTimer = 0;
        const label = remainingSteps >= 1 ? String(remainingSteps) : 'XUẤT PHÁT!';
        this.emitHud(label);
      }
      return;
    }

    if (this.phase !== 'racing') return;

    this.raceElapsed += dt;
    const t = this.raceElapsed;
    const T = this.durationSec;
    const u = t / T;
    const splitTime = 0.84 * T;

    if (!this.sprintAnnounced && u >= 0.82) {
      this.sprintAnnounced = true;
      this.callbacks.onSprintStart();
      this.pushCallout(SPRINT_MESSAGES[0], 0.78, 0.16, 'sprint');
    }

    this.cheerBannerTimer += dt;
    if (this.cheerBannerTimer >= 3.4 && u > 0.14 && u < 0.78) {
      this.cheerBannerTimer = 0;
      const boosting = this.racers.filter((x) => x.surgeState === 'boost' && x.slipTimer <= 0);
      const pick =
        boosting.length > 0
          ? boosting[cryptoRandomInt(boosting.length)]
          : this.racers[cryptoRandomInt(this.racers.length)];
      if (pick) {
        const msg = BOOST_MESSAGES[cryptoRandomInt(BOOST_MESSAGES.length)];
        this.pushCallout(msg, pick.progress, pick.laneRatio, 'funny');
      }
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      this.callouts[i].ttl -= dt;
      if (this.callouts[i].ttl <= 0) {
        this.callouts.splice(i, 1);
      }
    }

    for (const b of this.bananas) {
      if (!b.active && b.flyTimer > 0) {
        b.flyTimer = Math.max(0, b.flyTimer - dt);
      }
    }

    let sumProg = 0;
    for (let i = 0; i < this.racers.length; i++) {
      sumProg += this.racers[i].progress;
    }
    const meanProg = this.racers.length > 0 ? sumProg / this.racers.length : 0;

    let allFinished = true;

    for (let i = 0; i < this.racers.length; i++) {
      const r = this.racers[i];

      if (t <= splitTime) {
        if (r.slipTimer > 0) {
          r.slipTimer = Math.max(0, r.slipTimer - dt);
          r.currentVel = 0.05 / T;
          r.progress = Math.min(0.87, r.progress + r.currentVel * dt);
          r.hopPhase += dt * 3.2;
          if (r.slipTimer <= 0) {
            r.surgeState = 'boost';
            r.surgeSpeedMult = 1.52;
            r.surgeTimer = 1.1;
          }
        } else {
          r.surgeTimer -= dt;
          if (r.surgeTimer <= 0) {
            r.surgeTimer = 0.95 + cryptoRandomFloat() * 1.25;
            const deltaFromPack = r.progress - meanProg;
            const roll = cryptoRandomFloat();

            if (deltaFromPack < -0.11) {
              r.surgeState = 'boost';
              r.surgeSpeedMult = 1.52 + cryptoRandomFloat() * 0.28;
            } else if (deltaFromPack > 0.11) {
              r.surgeState = roll < 0.72 ? 'tired' : 'normal';
              r.surgeSpeedMult = r.surgeState === 'tired' ? 0.56 + cryptoRandomFloat() * 0.18 : 0.92;
            } else if (r.isTargetLast && u < 0.62 && roll < 0.48) {
              r.surgeState = 'boost';
              r.surgeSpeedMult = 1.38 + cryptoRandomFloat() * 0.28;
            } else if (r.isPhotoRival && u > 0.68 && roll < 0.65) {
              r.surgeState = 'tired';
              r.surgeSpeedMult = 0.58 + cryptoRandomFloat() * 0.16;
            } else if (roll < 0.34) {
              r.surgeState = 'boost';
              r.surgeSpeedMult = 1.36 + cryptoRandomFloat() * 0.34;
            } else if (roll < 0.70) {
              r.surgeState = 'normal';
              r.surgeSpeedMult = 0.92 + cryptoRandomFloat() * 0.22;
            } else {
              r.surgeState = 'tired';
              r.surgeSpeedMult = 0.58 + cryptoRandomFloat() * 0.20;
            }
          }

          const targetVel = r.baseChaosSpeed * r.surgeSpeedMult;
          r.currentVel += (targetVel - r.currentVel) * Math.min(1, dt * 4.5);
          r.progress = Math.min(0.875, r.progress + r.currentVel * dt);
          r.hopPhase += dt * r.hopFreq * (0.75 + 0.32 * r.surgeSpeedMult);

          for (const b of this.bananas) {
            if (b.active && b.laneIndex === i && Math.abs(r.progress - b.progressX) < 0.018) {
              b.active = false;
              b.flyTimer = 0.45;
              b.flyStartX = b.progressX;
              b.flyStartY = r.laneRatio;
              r.slipTimer = 0.65;
              r.slipsTaken++;
              this.callbacks.onBananaSlip(r.shortName);
              const msg = FUNNY_BANANA_MESSAGES[(i + b.id) % FUNNY_BANANA_MESSAGES.length];
              this.pushCallout(msg, r.progress, r.laneRatio, 'funny');
              break;
            }
          }
        }
        allFinished = false;
      } else {
        if (!r.sprintLocked) {
          r.sprintLocked = true;
          r.slipTimer = 0;
          r.sprintStartPos = Math.min(0.885, Math.max(0.15, r.progress));
          r.sprintStartVel = Math.max(0.25 / T, r.currentVel);
        }

        const spanT = Math.max(0.18, r.finishTime - splitTime);
        const spanP = Math.max(0.09, 1.0 - r.sprintStartPos);

        if (t <= r.finishTime) {
          const s = Math.max(0, Math.min(1, (t - splitTime) / spanT));
          const rawM0 = (r.sprintStartVel * spanT) / spanP;
          const m0 = r.isPhotoRival
            ? Math.max(0.32, Math.min(1.15, rawM0 * 0.78))
            : r.isTargetLast
            ? Math.max(0.85, Math.min(2.15, rawM0 * 1.15))
            : Math.max(0.45, Math.min(2.1, rawM0));
          const m1 = r.isPhotoRival ? 1.68 : r.isTargetLast ? 0.52 : 1.05;

          r.surgeState =
            (r.isPhotoRival && s > 0.52) || (!r.isTargetLast && s > 0.65)
              ? 'boost'
              : r.isTargetLast && s > 0.72
              ? 'tired'
              : 'normal';

          const s2 = s * s;
          const s3 = s2 * s;
          const h10 = s3 - 2 * s2 + s;
          const h01 = -2 * s3 + 3 * s2;
          const h11 = s3 - s2;
          const hVal = h10 * m0 + h01 + h11 * m1;

          const nextProg = r.sprintStartPos + spanP * hVal;
          const prevProg = r.progress;
          r.progress = Math.max(prevProg, Math.min(1.0, nextProg));
          r.currentVel = (r.progress - prevProg) / Math.max(0.001, dt);
          r.hopPhase += dt * r.hopFreq * (r.surgeState === 'boost' ? 1.32 : 0.92);

          if (s < 1) {
            allFinished = false;
          }
        } else {
          r.surgeState = 'normal';
          const overT = t - r.finishTime;
          const decel = 1 - Math.exp(-overT * 5.5);
          r.progress = 1.0 + r.coastDist * decel;
          r.hopPhase += dt * 4.5;
        }
      }
    }

    this.updateRanks();

    if (allFinished && t >= T + 0.1) {
      this.phase = 'finished';
      const finalRankings = this.buildRankingSnapshots();
      this.emitHud('VỀ ĐÍCH!');
      this.callbacks.onFinish(this.targetLosers, finalRankings);
      return;
    }

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.1) {
      this.hudEmitTimer = 0;
      this.emitHud('');
    }
  }

  private buildRankingSnapshots(): RankedRacerSnapshot[] {
    const total = this.racers.length;
    const snapshots: RankedRacerSnapshot[] = new Array(total);
    for (let pos = 0; pos < total; pos++) {
      const idx = this.rankOrder[pos];
      const r = this.racers[idx];
      const rank = pos + 1;
      snapshots[pos] = {
        id: r.id,
        fullName: r.fullName,
        shortName: r.shortName,
        progress: Math.min(1, r.progress),
        rank,
        isDangerZone: rank > total - this.callCount,
        isSlipping: r.slipTimer > 0,
      };
    }
    return snapshots;
  }

  private emitHud(countdownLabel: string): void {
    const remaining = Math.max(0, this.durationSec - this.raceElapsed);
    this.callbacks.onHudTick({
      phase: this.phase,
      countdownLabel,
      remainingSeconds: remaining,
      rankings: this.buildRankingSnapshots(),
    });
  }

  private progressToScreenX(progress: number): number {
    return this.trackLeft + progress * (this.trackRight - this.trackLeft);
  }

  private laneRatioToScreenY(laneRatio: number): number {
    const usableTop = this.trackTop + 14;
    const usableBottom = this.trackBottom - 8;
    return usableTop + laneRatio * (usableBottom - usableTop);
  }

  private render(timeSec: number): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    ctx.drawImage(this.bgCanvas, 0, 0, w, h);

    const bldgWidth = Math.min(540, w * 0.66);
    this.drawSchoolFlagpole(ctx, Math.max(58, (w - bldgWidth) * 0.5 - 18), this.trackTop - 16, timeSec);

    ctx.fillStyle = '#EF4444';
    for (let i = 0; i < 24; i++) {
      const b = i * 5;
      const px = this.petals[b] * w;
      const py = this.petals[b + 1] * h;
      const rot = this.petals[b + 4];
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.2, 1.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const b of this.bananas) {
      if (b.active) {
        const racer = this.racers[b.laneIndex];
        if (!racer) continue;
        const bx = this.progressToScreenX(b.progressX);
        const by = this.laneRatioToScreenY(racer.laneRatio);
        this.drawBananaPeel(ctx, bx, by, 0);
      } else if (b.flyTimer > 0) {
        const progressFly = 1 - b.flyTimer / 0.45;
        const bx = this.progressToScreenX(b.flyStartX) + progressFly * 24;
        const by = this.laneRatioToScreenY(b.flyStartY) - Math.sin(progressFly * Math.PI) * 28;
        this.drawBananaPeel(ctx, bx, by, progressFly * 8);
      }
    }

    const isMobile = w < 640;
    const crowdScale = this.racers.length > 32 ? 0.88 : 1.06;
    const chibiScale = (isMobile ? 0.84 : 1.08) * crowdScale;
    const total = this.racers.length;

    for (let d = 0; d < total; d++) {
      const idx = this.drawOrder[d];
      const r = this.racers[idx];
      const x = this.progressToScreenX(r.progress);
      const baseY = this.laneRatioToScreenY(r.laneRatio);

      const hopHeight =
        this.phase === 'ready' || this.phase === 'countdown'
          ? Math.abs(Math.sin(timeSec * 3.5 + r.hopPhase)) * 2.5
          : r.slipTimer > 0
          ? 0
          : Math.abs(Math.sin(r.hopPhase)) * (11 * chibiScale);

      this.drawChibiSackRacer(ctx, r, x, baseY, hopHeight, chibiScale, timeSec);

      const isCrowded = total > 26;
      const lw = isCrowded ? Math.max(36, r.labelWidthPx - 6) : r.labelWidthPx;
      const lh = isCrowded ? 14 : isMobile ? 16 : 18;
      const staggerX = isCrowded ? ((d % 3) - 1) * 18 : 0;
      this.labelW[idx] = lw;
      this.labelH[idx] = lh;
      this.labelX[idx] = Math.max(lw * 0.5 + 3, Math.min(w - lw * 0.5 - 3, x + staggerX));
      this.labelY[idx] = baseY - (isCrowded ? 31 : 38) * chibiScale - hopHeight * 0.4;
    }

    const padX = 3;
    const padY = 2;
    const minTopY = Math.max(48, this.trackTop - 26);
    for (let iter = 0; iter < 8; iter++) {
      for (let a = 0; a < total; a++) {
        for (let b = a + 1; b < total; b++) {
          const dx = this.labelX[b] - this.labelX[a];
          const dy = this.labelY[b] - this.labelY[a];
          const minDx = (this.labelW[a] + this.labelW[b]) * 0.5 + padX;
          const minDy = (this.labelH[a] + this.labelH[b]) * 0.5 + padY;

          const overlapX = minDx - Math.abs(dx);
          const overlapY = minDy - Math.abs(dy);

          if (overlapX > 0 && overlapY > 0) {
            if (overlapX * 0.65 < overlapY) {
              const dirX = dx >= 0 ? 1 : -1;
              const pushX = overlapX * 0.52 * dirX;
              this.labelX[a] -= pushX;
              this.labelX[b] += pushX;
            } else {
              const dirY = dy >= 0 ? 1 : -1;
              const pushY = overlapY * 0.52 * dirY;
              this.labelY[a] -= pushY;
              this.labelY[b] += pushY;
              const nudgeX = (dx >= 0 ? 1 : -1) * 2.5;
              this.labelX[a] -= nudgeX;
              this.labelX[b] += nudgeX;
            }
          }
        }
      }
      for (let i = 0; i < total; i++) {
        const halfW = this.labelW[i] * 0.5;
        this.labelX[i] = Math.max(halfW + 3, Math.min(w - halfW - 3, this.labelX[i]));
        this.labelY[i] = Math.max(minTopY, Math.min(h - 12, this.labelY[i]));
      }
    }

    const labelFontPx = total > 26 ? 9.5 : isMobile ? 10 : 11;
    ctx.font = `700 ${labelFontPx}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let d = 0; d < total; d++) {
      const idx = this.drawOrder[d];
      const r = this.racers[idx];
      const headX = this.progressToScreenX(r.progress);
      const headY = this.laneRatioToScreenY(r.laneRatio) - 28 * chibiScale;
      const lx = this.labelX[idx];
      const ly = this.labelY[idx];
      const lw = this.labelW[idx];
      const lh = this.labelH[idx];

      const rank = this.rankOfIndex[idx] || 1;
      const inDanger = (this.phase === 'racing' || this.phase === 'finished') && rank > total - this.callCount;

      if (Math.hypot(lx - headX, ly - headY) > 12) {
        ctx.strokeStyle = inDanger ? 'rgba(220, 38, 38, 0.65)' : 'rgba(15, 23, 42, 0.32)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(lx, ly + lh * 0.5);
        ctx.lineTo(headX, headY);
        ctx.stroke();
      }

      const rx = lx - lw * 0.5;
      const ry = ly - lh * 0.5;

      ctx.fillStyle = inDanger ? '#FEF2F2' : 'rgba(255, 255, 255, 0.94)';
      ctx.strokeStyle = inDanger ? '#DC2626' : '#334155';
      ctx.lineWidth = inDanger ? 1.6 : 1;

      ctx.beginPath();
      ctx.roundRect(rx, ry, lw, lh, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = inDanger ? '#991B1B' : '#0F172A';
      ctx.fillText(r.shortName, lx, ly + 0.5);
    }

    for (const c of this.callouts) {
      const alpha = Math.min(1, c.ttl / 0.35);
      const cx = Math.max(95, Math.min(w - 95, this.progressToScreenX(c.progressX)));
      const cy = Math.max(72, this.laneRatioToScreenY(c.laneYRatio) - 52 - (1 - c.ttl / c.maxTtl) * 14);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 12px "Be Vietnam Pro", system-ui, sans-serif';
      const tw = ctx.measureText(c.text).width + 22;
      const th = 26;

      ctx.fillStyle = c.tone === 'sprint' ? '#DC2626' : '#FEF08A';
      ctx.strokeStyle = c.tone === 'sprint' ? '#FFFFFF' : '#CA8A04';
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.roundRect(cx - tw * 0.5, cy - th * 0.5, tw, th, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = c.tone === 'sprint' ? '#FFFFFF' : '#713F12';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.text, cx, cy + 0.5);
      ctx.restore();
    }

    if (this.phase === 'countdown') {
      const stepDuration = 0.78;
      const num = Math.max(1, 3 - Math.floor(this.countdownElapsed / stepDuration));
      const pulse = 1 + 0.12 * Math.sin((this.countdownElapsed % stepDuration) * Math.PI);

      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
      ctx.fillRect(0, 0, w, h);

      ctx.translate(w * 0.5, h * 0.48);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = isMobile ? '800 16px "Be Vietnam Pro", sans-serif' : '800 22px "Be Vietnam Pro", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CHUẨN BỊ XUẤT PHÁT!', 0, -48);

      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#991B1B';
      ctx.lineWidth = 6;
      ctx.font = isMobile ? '900 68px "Be Vietnam Pro", sans-serif' : '900 86px "Be Vietnam Pro", sans-serif';
      ctx.strokeText(String(num), 0, 26);
      ctx.fillText(String(num), 0, 26);
      ctx.restore();
    }
  }

  private drawSchoolFlagpole(ctx: CanvasRenderingContext2D, x: number, baseY: number, timeSec: number): void {
    const poleH = 68;
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x, baseY - poleH);
    ctx.stroke();

    const flagW = 26;
    const flagH = 16;
    const wave = Math.sin(timeSec * 5) * 2.2;
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.moveTo(x + 1, baseY - poleH + 2);
    ctx.quadraticCurveTo(x + flagW * 0.5, baseY - poleH + 2 + wave, x + flagW, baseY - poleH + 3 - wave * 0.5);
    ctx.lineTo(x + flagW, baseY - poleH + 3 + flagH - wave * 0.5);
    ctx.quadraticCurveTo(x + flagW * 0.5, baseY - poleH + 2 + flagH + wave, x + 1, baseY - poleH + 2 + flagH);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(x + flagW * 0.48, baseY - poleH + 2 + flagH * 0.5 + wave * 0.3, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawBananaPeel(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#A16207';
    ctx.lineWidth = 1.2;

    ctx.beginPath();
    ctx.moveTo(-7, 2);
    ctx.quadraticCurveTo(0, -6, 7, 2);
    ctx.quadraticCurveTo(0, 0, -7, 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-3, 3);
    ctx.quadraticCurveTo(1, -4, 5, 4);
    ctx.stroke();
    ctx.restore();
  }

  private drawChibiSackRacer(
    ctx: CanvasRenderingContext2D,
    r: InternalRacer,
    x: number,
    baseY: number,
    hopHeight: number,
    scale: number,
    timeSec: number
  ): void {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    const shadowRx = Math.max(5, (11 - hopHeight * 0.25) * scale);
    ctx.beginPath();
    ctx.ellipse(x, baseY + 2, shadowRx, 3.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(x, baseY - hopHeight);
    ctx.scale(scale, scale);

    if (r.slipTimer > 0) {
      ctx.rotate(-0.62);
    } else if (this.phase === 'racing' && r.surgeState === 'boost') {
      ctx.rotate(0.15);
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.92)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-22, -10);
      ctx.lineTo(-12, -10);
      ctx.moveTo(-26, -20);
      ctx.lineTo(-13, -20);
      ctx.moveTo(-20, -30);
      ctx.lineTo(-11, -30);
      ctx.stroke();
    } else if (hopHeight > 2) {
      ctx.rotate(0.08);
    }

    ctx.fillStyle = '#D97706';
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.quadraticCurveTo(-11, -9, -7, -16);
    ctx.lineTo(7, -16);
    ctx.quadraticCurveTo(11, -9, 9, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.ellipse(0, -16, 8, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(120, 53, 15, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-5, -8);
    ctx.lineTo(5, -8);
    ctx.moveTo(-2, -12);
    ctx.lineTo(-2, -4);
    ctx.moveTo(3, -12);
    ctx.lineTo(3, -4);
    ctx.stroke();

    ctx.fillStyle = r.shirtTint;
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(-6.5, -26, 13, 11, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.moveTo(-5.5, -25.5);
    ctx.lineTo(5.5, -25.5);
    ctx.lineTo(1.5, -18.5);
    ctx.lineTo(-1.5, -18.5);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-2, -24);
    ctx.lineTo(-9, -21 + Math.sin(timeSec * 10 + r.hopPhase) * 1.5);
    ctx.lineTo(-6, -18.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FDBA74';
    if (r.progress >= 1.0 && !r.isTargetLast) {
      ctx.beginPath();
      ctx.arc(-8, -26, 2.3, 0, Math.PI * 2);
      ctx.arc(8, -26, 2.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(-5.5, -16.5, 2.2, 0, Math.PI * 2);
      ctx.arc(5.5, -16.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#FED7AA';
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, -33, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(0, -34.5, 7.7, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fill();

    if (r.hairStyle === 1) {
      ctx.beginPath();
      ctx.arc(-8.5, -34, 2.8, 0, Math.PI * 2);
      ctx.arc(8.5, -34, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (r.hairStyle === 2) {
      ctx.beginPath();
      ctx.arc(-6.5, -39, 3.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#0F172A';
    if (r.slipTimer > 0) {
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-3.5, -33.5);
      ctx.lineTo(-1.5, -31.5);
      ctx.moveTo(1.5, -31.5);
      ctx.lineTo(3.5, -33.5);
      ctx.stroke();

      ctx.fillStyle = '#FACC15';
      const starX = Math.cos(timeSec * 12) * 6;
      ctx.beginPath();
      ctx.arc(starX, -44, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(-2.4, -32.5, 1.15, 0, Math.PI * 2);
      ctx.arc(2.8, -32.5, 1.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(244, 63, 94, 0.45)';
      ctx.beginPath();
      ctx.arc(-4.3, -30.5, 1.4, 0, Math.PI * 2);
      ctx.arc(4.5, -30.5, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
