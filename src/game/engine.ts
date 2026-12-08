import { PIKA_CUTOUT_DATA_URL } from '../assets/pikaCutout';
import type {
  CollectibleKind,
  GameCallbacks,
  GameSnapshot,
  GameStatus,
  ObstacleKind,
} from './types';

interface Obstacle {
  id: number;
  kind: ObstacleKind;
  x: number;
  y: number;
  w: number;
  h: number;
  isPairLead?: boolean;
}

interface Bird {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  wingPhase: number;
}

interface Collectible {
  id: number;
  kind: CollectibleKind;
  x: number;
  y: number;
  r: number;
  bobPhase: number;
  collected: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface Building {
  x: number;
  w: number;
  h: number;
  color: string;
  hasAntenna: boolean;
  hasWaterTank: boolean;
  windows: { rx: number; ry: number; lit: boolean; warm: boolean }[];
  neonSign?: 'PIZZA' | 'FISH' | 'CAFE';
}

interface Cloud {
  x: number;
  y: number;
  scale: number;
  speedFactor: number;
}

interface BgBird {
  x: number;
  y: number;
  speed: number;
  phase: number;
  scale: number;
}

interface StreetLamp {
  x: number;
}

interface Star {
  xFrac: number;
  yFrac: number;
  size: number;
  twinkleOffset: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpColor(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number
): string {
  const clamped = Math.max(0, Math.min(1, t));
  const r = Math.round(lerp(c1[0], c2[0], clamped));
  const g = Math.round(lerp(c1[1], c2[1], clamped));
  const b = Math.round(lerp(c1[2], c2[2], clamped));
  return `rgb(${r}, ${g}, ${b})`;
}

export class CatRunEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: GameCallbacks;
  private pikaImg: HTMLImageElement;
  private pikaReady = false;

  private rafId: number | null = null;
  private lastTimestamp = 0;

  // Logical viewport dimensions (adapts smoothly to landscape desktop vs portrait mobile)
  private width = 960;
  private height = 540;
  private dpr = 1;
  private groundY = 450;

  // Game state
  private status: GameStatus = 'START';
  private reducedMotion = false;
  private bestScore = 0;
  private isNewBest = false;

  // Run stats
  private distance = 0;
  private fishCount = 0;
  private bonusPoints = 0;
  private score = 0;
  private speed = 290;

  // Pika physics & animation
  private pikaX = 140;
  private pikaY = 0; // feet Y position
  private pikaVy = 0;
  private onGround = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private jumpHeld = false;
  private runPhase = 0;
  private squashX = 1;
  private squashY = 1;
  private tilt = 0;
  private dustAccum = 0;

  // Power-ups & hit feedback
  private shieldActive = false;
  private magnetTimer = 0;
  private invulnTimer = 0;
  private shakeTimer = 0;
  private flashAlpha = 0;

  // Entities
  private nextId = 1;
  private obstacles: Obstacle[] = [];
  private birds: Bird[] = [];
  private collectibles: Collectible[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private spawnCooldownDist = 360;
  private birdCooldownDist = 1400;

  // Parallax scenery
  private farBuildings: Building[] = [];
  private midBuildings: Building[] = [];
  private nearBuildings: Building[] = [];
  private clouds: Cloud[] = [];
  private bgBirds: BgBird[] = [];
  private streetLamps: StreetLamp[] = [];
  private stars: Star[] = [];
  private roadOffset = 0;
  private speedLineOffset = 0;
  private attractTime = 0;
  private lastUiSync = 0;

  constructor(
    canvas: HTMLCanvasElement,
    callbacks: GameCallbacks,
    initialBestScore: number
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Canvas 2D context unavailable');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    this.bestScore = Math.max(0, Math.floor(initialBestScore));

    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    this.pikaImg = new Image();
    this.pikaImg.onload = () => {
      this.pikaReady = true;
    };
    this.pikaImg.src = PIKA_CUTOUT_DATA_URL;

    this.initScenery();
    this.resize(canvas.clientWidth || 960, canvas.clientHeight || 540);
    this.resetRunState();
    this.emitSnapshot();
  }

  public setBestScore(best: number): void {
    this.bestScore = Math.max(this.bestScore, Math.floor(best));
    this.emitSnapshot();
  }

  public getStatus(): GameStatus {
    return this.status;
  }

  public resize(clientW: number, clientH: number): void {
    const safeW = Math.max(300, clientW);
    const safeH = Math.max(320, clientH);
    const aspect = safeW / safeH;

    // Adapt logical coordinate frame: taller portrait on mobile, panoramic on desktop
    if (aspect < 1) {
      this.width = 480;
      this.height = Math.max(600, Math.min(860, Math.round(480 / aspect)));
      this.pikaX = 96;
    } else {
      this.height = 540;
      this.width = Math.max(720, Math.min(1180, Math.round(540 * aspect)));
      this.pikaX = Math.round(this.width * 0.16);
    }

    this.groundY = Math.round(this.height * 0.835);
    if (this.onGround) {
      this.pikaY = this.groundY;
    }

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(safeW * this.dpr);
    this.canvas.height = Math.round(safeH * this.dpr);
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05); // Capped delta-time
      this.update(dt, now);
      this.render(now);
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public startGame(): void {
    this.resetRunState();
    this.status = 'PLAYING';
    this.emitSnapshot();
  }

  public restartGame(): void {
    this.resetRunState();
    this.status = 'PLAYING';
    this.emitSnapshot();
  }

  public pauseGame(): void {
    if (this.status === 'PLAYING') {
      this.status = 'PAUSED';
      this.jumpHeld = false;
      this.emitSnapshot();
    }
  }

  public resumeGame(): void {
    if (this.status === 'PAUSED') {
      this.status = 'PLAYING';
      this.lastTimestamp = performance.now();
      this.emitSnapshot();
    }
  }

  public pressJump(): void {
    if (this.status !== 'PLAYING') return;
    this.jumpHeld = true;
    this.jumpBufferTimer = 0.12;
  }

  public releaseJump(): void {
    this.jumpHeld = false;
    if (this.status === 'PLAYING' && this.pikaVy < -240) {
      this.pikaVy *= 0.52;
    }
  }

  private resetRunState(): void {
    this.distance = 0;
    this.fishCount = 0;
    this.bonusPoints = 0;
    this.score = 0;
    this.speed = 290;
    this.isNewBest = false;

    this.pikaY = this.groundY;
    this.pikaVy = 0;
    this.onGround = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jumpHeld = false;
    this.squashX = 1;
    this.squashY = 1;
    this.tilt = 0;

    this.shieldActive = false;
    this.magnetTimer = 0;
    this.invulnTimer = 0;
    this.shakeTimer = 0;
    this.flashAlpha = 0;

    this.obstacles = [];
    this.birds = [];
    this.collectibles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.spawnCooldownDist = 340;
    this.birdCooldownDist = 1320;
  }

  private initScenery(): void {
    // Stars for dusk transition
    this.stars = Array.from({ length: 42 }, (_, i) => ({
      xFrac: ((i * 73 + 19) % 100) / 100,
      yFrac: ((i * 41 + 7) % 52) / 100,
      size: (i % 3 === 0 ? 2.2 : 1.4),
      twinkleOffset: i * 0.7,
    }));

    // Clouds
    this.clouds = Array.from({ length: 6 }, (_, i) => ({
      x: i * 240 + 40,
      y: 45 + (i % 3) * 42,
      scale: 0.75 + (i % 3) * 0.25,
      speedFactor: 0.06 + (i % 2) * 0.03,
    }));

    // Background distant birds
    this.bgBirds = Array.from({ length: 5 }, (_, i) => ({
      x: 180 + i * 260,
      y: 70 + (i % 3) * 38,
      speed: 24 + (i % 3) * 9,
      phase: i * 1.4,
      scale: 0.75 + (i % 2) * 0.25,
    }));

    // 3 Skyline layers
    this.farBuildings = this.generateBuildingStrip(16, 75, 130, 140, 250, '#271759', false, true);
    this.midBuildings = this.generateBuildingStrip(15, 85, 145, 110, 200, '#20134c', true, false);
    this.nearBuildings = this.generateBuildingStrip(12, 110, 175, 82, 145, '#180d3b', false, false, true);

    // Street lamps
    this.streetLamps = Array.from({ length: 6 }, (_, i) => ({
      x: i * 280 + 80,
    }));
  }

  private generateBuildingStrip(
    count: number,
    minW: number,
    maxW: number,
    minH: number,
    maxH: number,
    color: string,
    allowTank: boolean,
    allowAntenna: boolean,
    allowNeon = false
  ): Building[] {
    const signs: ('PIZZA' | 'FISH' | 'CAFE')[] = ['PIZZA', 'FISH', 'CAFE'];
    const result: Building[] = [];
    let cursorX = 0;
    for (let i = 0; i < count; i++) {
      const w = minW + ((i * 37 + 13) % (maxW - minW));
      const h = minH + ((i * 53 + 29) % (maxH - minH));
      const cols = Math.max(2, Math.floor((w - 18) / 20));
      const rows = Math.max(2, Math.floor((h - 28) / 24));
      const windows: Building['windows'] = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const lit = (i + r * 3 + c * 7) % 5 !== 0;
          const warm = (r + c + i) % 3 !== 0;
          windows.push({
            rx: 12 + c * 20,
            ry: 16 + r * 24,
            lit,
            warm,
          });
        }
      }
      result.push({
        x: cursorX,
        w,
        h,
        color,
        hasAntenna: allowAntenna && i % 3 === 1,
        hasWaterTank: allowTank && i % 4 === 2,
        windows,
        neonSign: allowNeon && i % 3 === 0 ? signs[(i / 3) % signs.length] : undefined,
      });
      cursorX += w + (allowNeon ? 14 : 4);
    }
    return result;
  }

  private update(dt: number, now: number): void {
    this.attractTime += dt;

    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 3.8);
    }
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    if (this.status === 'PAUSED' || this.status === 'GAME_OVER') {
      this.updateParticles(dt);
      return;
    }

    // Attract mode on START screen keeps city & Pika running smoothly
    if (this.status === 'START') {
      const idleSpeed = 240;
      this.scrollScenery(idleSpeed, dt);
      this.runPhase += dt * 11;
      this.pikaY = this.groundY;
      this.updateParticles(dt);
      return;
    }

    // Active PLAYING update
    // Speed ramps smoothly from 290 to 740 as distance grows
    const targetSpeed = 290 + Math.min(450, this.distance * 0.125);
    this.speed = lerp(this.speed, targetSpeed, Math.min(1, dt * 4));

    const dx = this.speed * dt;
    this.distance += dx * 0.12;

    this.score =
      Math.floor(this.distance * 0.25) +
      this.fishCount * 10 +
      this.bonusPoints;

    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.isNewBest = true;
    }

    this.scrollScenery(this.speed, dt);
    this.updatePikaPhysics(dt);
    this.updateSpawners(dx);
    this.updateObstaclesAndBirds(dt, dx);
    this.updateCollectibles(dt, dx);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);

    if (this.magnetTimer > 0) {
      this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    }
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    }

    if (now - this.lastUiSync > 55) {
      this.lastUiSync = now;
      this.emitSnapshot();
    }
  }

  private scrollScenery(spd: number, dt: number): void {
    this.roadOffset = (this.roadOffset + spd * dt) % 90;
    this.speedLineOffset = (this.speedLineOffset + spd * 1.65 * dt) % 360;

    // Clouds & background birds
    for (const c of this.clouds) {
      c.x -= spd * c.speedFactor * dt;
      if (c.x < -180) c.x = this.width + 120;
    }
    for (const b of this.bgBirds) {
      b.x -= (b.speed + spd * 0.04) * dt;
      b.phase += dt * 6;
      if (b.x < -60) {
        b.x = this.width + 80 + Math.random() * 140;
        b.y = 55 + Math.random() * 120;
      }
    }

    this.scrollBuildingStrip(this.farBuildings, spd * 0.12 * dt, 4);
    this.scrollBuildingStrip(this.midBuildings, spd * 0.28 * dt, 4);
    this.scrollBuildingStrip(this.nearBuildings, spd * 0.52 * dt, 14);

    // Street lamps
    const lampSpan = 280 * this.streetLamps.length;
    for (const lamp of this.streetLamps) {
      lamp.x -= spd * 0.9 * dt;
      if (lamp.x < -80) {
        lamp.x += lampSpan;
      }
    }
  }

  private scrollBuildingStrip(
    strip: Building[],
    movePx: number,
    gap: number
  ): void {
    let maxRight = 0;
    for (const b of strip) {
      b.x -= movePx;
      if (b.x + b.w > maxRight) maxRight = b.x + b.w;
    }
    for (const b of strip) {
      if (b.x + b.w < -40) {
        b.x = maxRight + gap;
        maxRight = b.x + b.w;
      }
    }
  }

  private updatePikaPhysics(dt: number): void {
    if (this.onGround) {
      this.coyoteTimer = 0.1;
      this.runPhase += dt * (8.5 + (this.speed - 290) * 0.012);
      this.dustAccum += dt * (this.speed / 300);
      if (this.dustAccum >= 0.11) {
        this.dustAccum = 0;
        this.spawnDustPuff(this.pikaX - 18, this.groundY - 2, 1);
      }
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    // Execute buffered / coyote jump
    if (this.jumpBufferTimer > 0 && (this.onGround || this.coyoteTimer > 0)) {
      this.onGround = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.pikaVy = -805;
      this.squashX = 0.85;
      this.squashY = 1.17;
      this.spawnDustPuff(this.pikaX - 10, this.groundY - 2, 5);
      this.callbacks.onJumpSound();
    }

    if (!this.onGround) {
      const gravity = this.jumpHeld && this.pikaVy < 0 ? 2150 : 2550;
      this.pikaVy += gravity * dt;
      this.pikaY += this.pikaVy * dt;

      if (this.pikaY >= this.groundY) {
        this.pikaY = this.groundY;
        this.pikaVy = 0;
        this.onGround = true;
        this.squashX = 1.18;
        this.squashY = 0.84;
        this.spawnDustPuff(this.pikaX, this.groundY - 2, 7);
      }
    }

    // Smoothly relax squash/stretch & compute air tilt
    this.squashX = lerp(this.squashX, 1, Math.min(1, dt * 14));
    this.squashY = lerp(this.squashY, 1, Math.min(1, dt * 14));
    const targetTilt = this.onGround
      ? 0
      : Math.max(-0.22, Math.min(0.24, this.pikaVy * 0.00034));
    this.tilt = lerp(this.tilt, targetTilt, Math.min(1, dt * 14));
  }

  private updateSpawners(dx: number): void {
    this.spawnCooldownDist -= dx;
    if (this.spawnCooldownDist <= 0) {
      this.spawnObstaclePattern();
    }

    if (this.distance >= 1200) {
      this.birdCooldownDist -= dx;
      if (this.birdCooldownDist <= 0) {
        this.spawnRedBird();
        const minCooldown = Math.max(620, 1250 - (this.speed - 290) * 0.9);
        this.birdCooldownDist = minCooldown + Math.random() * 580;
      }
    }
  }

  private spawnObstaclePattern(): void {
    const spawnX = this.width + 80;
    const kinds: ObstacleKind[] = ['box', 'tallCrate', 'cone', 'barrier', 'roadblock'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    const spec = this.getObstacleSize(kind);

    const firstObs: Obstacle = {
      id: this.nextId++,
      kind,
      x: spawnX,
      y: this.groundY - spec.h,
      w: spec.w,
      h: spec.h,
    };
    this.obstacles.push(firstObs);

    let clusterWidth = spec.w;
    // Pairs of smaller/medium obstacles once speed > 330
    const canPair =
      this.speed > 330 &&
      (kind === 'cone' || kind === 'box' || kind === 'barrier') &&
      Math.random() < 0.36;

    if (canPair) {
      firstObs.isPairLead = true;
      const secondKind: ObstacleKind =
        kind === 'cone' ? 'cone' : kind === 'box' ? (Math.random() < 0.5 ? 'cone' : 'box') : 'cone';
      const spec2 = this.getObstacleSize(secondKind);
      const tightGap = 14 + Math.random() * 14;
      this.obstacles.push({
        id: this.nextId++,
        kind: secondKind,
        x: spawnX + spec.w + tightGap,
        y: this.groundY - spec2.h,
        w: spec2.w,
        h: spec2.h,
      });
      clusterWidth += tightGap + spec2.w;
    }

    // Spawn fish arc over obstacle or line of fish in the gap
    const roll = Math.random();
    if (roll < 0.65) {
      // Arc of 3 to 5 fish above the obstacle
      const count = clusterWidth > 70 ? 5 : 3;
      const centerX = spawnX + clusterWidth * 0.5;
      const peakH = spec.h + 74;
      for (let i = 0; i < count; i++) {
        const t = (i / (count - 1)) * 2 - 1; // -1 to 1
        const fx = centerX + t * (clusterWidth * 0.5 + 32);
        const fy = this.groundY - peakH + t * t * 34;
        const isGolden = i === Math.floor(count / 2) && Math.random() < 0.16;
        this.collectibles.push({
          id: this.nextId++,
          kind: isGolden ? 'goldenFish' : 'fish',
          x: fx,
          y: fy,
          r: isGolden ? 17 : 14,
          bobPhase: i * 0.5,
          collected: false,
        });
      }
    }

    // Gap scales cleanly with speed so every jump is clearable
    const minSafeGap = this.speed * 0.88 + clusterWidth + 70;
    const randomExtra = 120 + Math.random() * 220;
    const nextGap = minSafeGap + randomExtra;

    // Occasionally place a horizontal line of fish or a power-up in the clear runway
    const runwayStart = spawnX + clusterWidth + 110;
    const runwayLen = nextGap - clusterWidth - 220;
    if (runwayLen > 140) {
      const bonusRoll = Math.random();
      if (bonusRoll < 0.14) {
        const powerKind: CollectibleKind =
          !this.shieldActive && Math.random() < 0.52 ? 'shield' : 'magnet';
        this.collectibles.push({
          id: this.nextId++,
          kind: powerKind,
          x: runwayStart + runwayLen * 0.5,
          y: this.groundY - (Math.random() < 0.5 ? 58 : 110),
          r: 19,
          bobPhase: Math.random() * Math.PI * 2,
          collected: false,
        });
      } else if (bonusRoll < 0.58) {
        const lineCount = 3 + Math.floor(Math.random() * 3);
        const yPos = this.groundY - 40;
        for (let i = 0; i < lineCount; i++) {
          this.collectibles.push({
            id: this.nextId++,
            kind: 'fish',
            x: runwayStart + i * 38,
            y: yPos,
            r: 14,
            bobPhase: i * 0.4,
            collected: false,
          });
        }
      }
    }

    this.spawnCooldownDist = nextGap;
  }

  private getObstacleSize(kind: ObstacleKind): { w: number; h: number } {
    switch (kind) {
      case 'box':
        return { w: 46, h: 46 };
      case 'tallCrate':
        return { w: 44, h: 70 };
      case 'cone':
        return { w: 34, h: 42 };
      case 'barrier':
        return { w: 62, h: 46 };
      case 'roadblock':
        return { w: 74, h: 52 };
    }
  }

  private spawnRedBird(): void {
    // Avoid spawning right above a tall obstacle so player always has a fair ground lane
    const spawnX = this.width + 90;
    const birdCenterY = this.groundY - 122; // Above standing Pika, directly in jump path!
    this.birds.push({
      id: this.nextId++,
      x: spawnX,
      y: birdCenterY - 16,
      w: 44,
      h: 32,
      wingPhase: Math.random() * Math.PI * 2,
    });
  }

  private updateObstaclesAndBirds(dt: number, dx: number): void {
    // Pika forgiving hitbox (feet at this.pikaY)
    const pikaBox = {
      x: this.pikaX - 18,
      y: this.pikaY - 82,
      w: 36,
      h: 76,
    };

    for (const obs of this.obstacles) {
      obs.x -= dx;
      if (this.invulnTimer <= 0) {
        const padX = Math.min(7, obs.w * 0.16);
        const padY = Math.min(7, obs.h * 0.14);
        const obsBox = {
          x: obs.x + padX,
          y: obs.y + padY,
          w: obs.w - padX * 2,
          h: obs.h - padY,
        };
        if (this.aabbOverlap(pikaBox, obsBox)) {
          this.handleHazardHit();
          if (this.status === 'GAME_OVER') return;
        }
      }
    }
    this.obstacles = this.obstacles.filter((o) => o.x + o.w > -90);

    for (const bird of this.birds) {
      bird.x -= dx * 1.18;
      bird.wingPhase += dt * 16;
      if (this.invulnTimer <= 0) {
        const birdBox = {
          x: bird.x + 6,
          y: bird.y + 6,
          w: bird.w - 12,
          h: bird.h - 12,
        };
        if (this.aabbOverlap(pikaBox, birdBox)) {
          this.handleHazardHit();
          if (this.status === 'GAME_OVER') return;
        }
      }
    }
    this.birds = this.birds.filter((b) => b.x + b.w > -90);
  }

  private updateCollectibles(dt: number, dx: number): void {
    const pikaCenterX = this.pikaX;
    const pikaCenterY = this.pikaY - 48;

    for (const item of this.collectibles) {
      item.x -= dx;
      item.bobPhase += dt * 5;

      // Magnet pulls nearby fish toward Pika
      if (
        this.magnetTimer > 0 &&
        (item.kind === 'fish' || item.kind === 'goldenFish')
      ) {
        const vx = pikaCenterX - item.x;
        const vy = pikaCenterY - item.y;
        const dist = Math.hypot(vx, vy);
        if (dist < 290 && dist > 1) {
          const pullSpeed = Math.max(540, this.speed * 1.45);
          item.x += (vx / dist) * pullSpeed * dt;
          item.y += (vy / dist) * pullSpeed * dt;
        }
      }

      const bobY = item.y + Math.sin(item.bobPhase) * 4;
      const distToPika = Math.hypot(item.x - pikaCenterX, bobY - pikaCenterY);
      if (distToPika < item.r + 34) {
        item.collected = true;
        this.collectItem(item, bobY);
      }
    }

    this.collectibles = this.collectibles.filter(
      (c) => !c.collected && c.x + c.r > -60
    );
  }

  private collectItem(item: Collectible, yPos: number): void {
    if (item.kind === 'fish') {
      this.fishCount += 1;
      this.callbacks.onFishSound(false);
      this.spawnCollectBurst(item.x, yPos, '#FFD60A', 6);
      this.floatingTexts.push({
        x: item.x,
        y: yPos - 10,
        text: '+10',
        color: '#FFD60A',
        life: 0.65,
        maxLife: 0.65,
      });
    } else if (item.kind === 'goldenFish') {
      this.fishCount += 1;
      this.bonusPoints += 30; // +10 from fish + 30 bonus = +40 total points
      this.callbacks.onFishSound(true);
      this.spawnCollectBurst(item.x, yPos, '#FFF3B0', 12);
      this.floatingTexts.push({
        x: item.x,
        y: yPos - 14,
        text: '+40 GOLDEN!',
        color: '#FFE066',
        life: 0.9,
        maxLife: 0.9,
      });
    } else if (item.kind === 'shield') {
      this.shieldActive = true;
      this.callbacks.onPowerUpSound();
      this.spawnCollectBurst(item.x, yPos, '#38BDF8', 12);
      this.floatingTexts.push({
        x: item.x,
        y: yPos - 14,
        text: 'SHIELD!',
        color: '#38BDF8',
        life: 0.9,
        maxLife: 0.9,
      });
    } else if (item.kind === 'magnet') {
      this.magnetTimer = 8.0;
      this.callbacks.onPowerUpSound();
      this.spawnCollectBurst(item.x, yPos, '#F87171', 12);
      this.floatingTexts.push({
        x: item.x,
        y: yPos - 14,
        text: 'MAGNET 8s!',
        color: '#FB7185',
        life: 0.9,
        maxLife: 0.9,
      });
    }
    this.emitSnapshot();
  }

  private handleHazardHit(): void {
    if (this.shieldActive) {
      this.shieldActive = false;
      this.invulnTimer = 0.95;
      this.shakeTimer = this.reducedMotion ? 0.1 : 0.22;
      this.callbacks.onShieldBreakSound();
      this.spawnShieldShatter(this.pikaX, this.pikaY - 52);
      this.floatingTexts.push({
        x: this.pikaX,
        y: this.pikaY - 108,
        text: 'SHIELD SAVED!',
        color: '#38BDF8',
        life: 0.95,
        maxLife: 0.95,
      });
      this.emitSnapshot();
      return;
    }

    this.status = 'GAME_OVER';
    this.jumpHeld = false;
    this.shakeTimer = this.reducedMotion ? 0.12 : 0.34;
    this.flashAlpha = this.reducedMotion ? 0.35 : 0.78;
    this.spawnCollectBurst(this.pikaX, this.pikaY - 45, '#EF4444', 18);
    this.callbacks.onCrashSound();
    const snap = this.buildSnapshot();
    this.callbacks.onSnapshot(snap);
    this.callbacks.onGameOver(snap);
  }

  private aabbOverlap(
    a: { x: number; y: number; w: number; h: number },
    b: { x: number; y: number; w: number; h: number }
  ): boolean {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  private spawnDustPuff(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y - Math.random() * 6,
        vx: -60 - Math.random() * 90,
        vy: -18 - Math.random() * 48,
        size: 4 + Math.random() * 5,
        alpha: 0.75,
        life: 0.36 + Math.random() * 0.18,
        maxLife: 0.5,
        color: '#E2D4F8',
      });
    }
  }

  private spawnCollectBurst(
    x: number,
    y: number,
    color: string,
    count: number
  ): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 70 + Math.random() * 140;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3 + Math.random() * 3.5,
        alpha: 1,
        life: 0.42,
        maxLife: 0.42,
        color,
      });
    }
  }

  private spawnShieldShatter(x: number, y: number): void {
    for (let i = 0; i < 20; i++) {
      const ang = (Math.PI * 2 * i) / 20;
      const spd = 120 + Math.random() * 160;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 4 + Math.random() * 4,
        alpha: 1,
        life: 0.55,
        maxLife: 0.55,
        color: i % 2 === 0 ? '#38BDF8' : '#FFD60A',
      });
    }
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      p.alpha = Math.max(0, p.life / p.maxLife);
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  private updateFloatingTexts(dt: number): void {
    for (const ft of this.floatingTexts) {
      ft.y -= 42 * dt;
      ft.life -= dt;
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.life > 0);
  }

  private buildSnapshot(): GameSnapshot {
    return {
      status: this.status,
      score: this.score,
      fishCount: this.fishCount,
      bestScore: this.bestScore,
      distance: Math.floor(this.distance),
      speed: Math.round(this.speed),
      shieldActive: this.shieldActive,
      magnetTimeLeft: Math.ceil(this.magnetTimer * 10) / 10,
      isNewBest: this.isNewBest,
    };
  }

  private emitSnapshot(): void {
    this.callbacks.onSnapshot(this.buildSnapshot());
  }

  // ==================== RENDERING ====================
  private render(now: number): void {
    const ctx = this.ctx;
    const scaleX = this.canvas.width / this.width;
    const scaleY = this.canvas.height / this.height;

    ctx.save();
    ctx.scale(scaleX, scaleY);

    // Screen shake offset
    if (this.shakeTimer > 0) {
      const mag = (this.reducedMotion ? 4 : 12) * (this.shakeTimer / 0.34);
      ctx.translate(
        (Math.random() - 0.5) * mag * 2,
        (Math.random() - 0.5) * mag * 2
      );
    }

    // 1. Sky gradient shifting smoothly toward dusk
    const duskT = Math.min(1, this.distance / 3200);
    const skyGrad = ctx.createLinearGradient(0, 0, 0, this.groundY);
    skyGrad.addColorStop(
      0,
      lerpColor([52, 31, 114], [18, 9, 51], duskT)
    );
    skyGrad.addColorStop(
      0.55,
      lerpColor([118, 49, 130], [49, 25, 102], duskT)
    );
    skyGrad.addColorStop(
      1,
      lerpColor([244, 128, 86], [138, 48, 104], duskT)
    );
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, this.width, this.groundY);

    // 2. Twinkling stars as dusk deepens
    if (duskT > 0.15) {
      const starAlphaBase = Math.min(0.85, (duskT - 0.15) * 1.1);
      for (const s of this.stars) {
        const twinkle = 0.55 + 0.45 * Math.sin(now * 0.003 + s.twinkleOffset);
        ctx.fillStyle = `rgba(255, 248, 220, ${(starAlphaBase * twinkle).toFixed(2)})`;
        ctx.fillRect(s.xFrac * this.width, s.yFrac * this.groundY, s.size, s.size);
      }
    }

    // 3. Setting sun
    const sunX = this.width * 0.76;
    const sunY = lerp(this.groundY * 0.28, this.groundY * 0.64, duskT);
    const sunR = 46;
    ctx.fillStyle = 'rgba(255, 214, 10, 0.18)';
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR * 1.65, 0, Math.PI * 2);
    ctx.fill();
    const sunGrad = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
    sunGrad.addColorStop(0, '#FFD60A');
    sunGrad.addColorStop(1, '#FB7185');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();

    // 4. Drifting clouds & distant background birds
    for (const c of this.clouds) {
      this.drawCloud(ctx, c.x, c.y, c.scale, duskT);
    }
    for (const b of this.bgBirds) {
      this.drawBgBird(ctx, b);
    }

    // 5. Three parallax skyline layers
    this.drawBuildingStrip(ctx, this.farBuildings, false);
    this.drawBuildingStrip(ctx, this.midBuildings, true);
    this.drawBuildingStrip(ctx, this.nearBuildings, true);

    // 6. Street, sidewalk, and scrolling street lamps
    this.drawStreetAndLamps(ctx);

    // 7. Speed lines at high velocity
    if (this.status === 'PLAYING' && this.speed > 460 && !this.reducedMotion) {
      this.drawSpeedLines(ctx);
    }

    // 8. Dust & burst particles behind/around Pika
    for (const p of this.particles) {
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 9. Collectibles (fish, golden fish, shield, magnet)
    for (const item of this.collectibles) {
      this.drawCollectible(ctx, item, now);
    }

    // 10. Obstacles & head-height red birds
    for (const obs of this.obstacles) {
      this.drawObstacle(ctx, obs);
    }
    for (const bird of this.birds) {
      this.drawRedBird(ctx, bird);
    }

    // 11. Pika character rig + shield bubble + magnet pulse
    this.drawPika(ctx, now);

    // 12. Floating score popups
    for (const ft of this.floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = '800 18px "Baloo 2", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#1a0f40';
      ctx.fillText(ft.text, ft.x + 1.5, ft.y + 1.5);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    // 13. Hit white flash
    if (this.flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${this.flashAlpha.toFixed(2)})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    ctx.restore();
  }

  private drawCloud(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    duskT: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = duskT > 0.6 ? 'rgba(196, 155, 232, 0.22)' : 'rgba(255, 224, 210, 0.34)';
    ctx.beginPath();
    ctx.arc(0, 10, 18, 0, Math.PI * 2);
    ctx.arc(22, 4, 24, 0, Math.PI * 2);
    ctx.arc(48, 10, 19, 0, Math.PI * 2);
    ctx.arc(24, 15, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawBgBird(ctx: CanvasRenderingContext2D, b: BgBird): void {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(b.scale, b.scale);
    const flap = Math.sin(b.phase) * 5;
    ctx.strokeStyle = 'rgba(30, 16, 72, 0.55)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, flap);
    ctx.quadraticCurveTo(-5, -5, 0, 0);
    ctx.quadraticCurveTo(5, -5, 10, flap);
    ctx.stroke();
    ctx.restore();
  }

  private drawBuildingStrip(
    ctx: CanvasRenderingContext2D,
    strip: Building[],
    drawDetails: boolean
  ): void {
    for (const b of strip) {
      if (b.x > this.width + 20 || b.x + b.w < -20) continue;
      const topY = this.groundY - b.h;
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, topY, b.w, b.h);

      // Rooftop rim
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.fillRect(b.x, topY, b.w, 3);

      // Antenna
      if (b.hasAntenna) {
        const ax = b.x + b.w * 0.5;
        ctx.fillStyle = '#3b2878';
        ctx.fillRect(ax - 1.5, topY - 26, 3, 26);
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(ax, topY - 27, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Water tank
      if (b.hasWaterTank) {
        const tx = b.x + b.w * 0.25;
        ctx.strokeStyle = '#382570';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(tx + 4, topY);
        ctx.lineTo(tx + 8, topY - 12);
        ctx.moveTo(tx + 24, topY);
        ctx.lineTo(tx + 20, topY - 12);
        ctx.stroke();
        ctx.fillStyle = '#47308a';
        ctx.fillRect(tx + 2, topY - 30, 24, 18);
        ctx.beginPath();
        ctx.moveTo(tx, topY - 30);
        ctx.lineTo(tx + 14, topY - 38);
        ctx.lineTo(tx + 28, topY - 30);
        ctx.closePath();
        ctx.fill();
      }

      // Lit windows
      if (drawDetails) {
        for (const w of b.windows) {
          if (!w.lit) continue;
          ctx.fillStyle = w.warm
            ? 'rgba(255, 214, 10, 0.62)'
            : 'rgba(125, 211, 252, 0.45)';
          ctx.fillRect(b.x + w.rx, topY + w.ry, 10, 12);
        }
      }

      // Neon shop signs on near storefronts
      if (b.neonSign) {
        const sx = b.x + b.w * 0.5;
        const sy = this.groundY - 48;
        const signColors = {
          PIZZA: { border: '#EF4444', text: '#FFD60A', bg: '#2b0f2a' },
          FISH: { border: '#38BDF8', text: '#FFD60A', bg: '#0f2447' },
          CAFE: { border: '#F59E0B', text: '#FFF3B0', bg: '#2d1a14' },
        }[b.neonSign];

        ctx.fillStyle = signColors.bg;
        ctx.strokeStyle = signColors.border;
        ctx.lineWidth = 2.5;
        const sw = 66;
        const sh = 24;
        this.roundRect(ctx, sx - sw / 2, sy - sh / 2, sw, sh, 6);
        ctx.fill();
        ctx.stroke();

        ctx.font = '800 13px "Baloo 2", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = signColors.text;
        ctx.fillText(b.neonSign, sx, sy + 1);
      }
    }
  }

  private drawStreetAndLamps(ctx: CanvasRenderingContext2D): void {
    // Sidewalk top strip
    ctx.fillStyle = '#3a277a';
    ctx.fillRect(0, this.groundY - 10, this.width, 12);

    // Street lamps behind Pika
    for (const lamp of this.streetLamps) {
      if (lamp.x < -80 || lamp.x > this.width + 80) continue;
      const poleTop = this.groundY - 122;
      ctx.fillStyle = '#4c3596';
      ctx.fillRect(lamp.x - 3, poleTop, 6, 114);
      ctx.fillRect(lamp.x - 3, poleTop, 20, 5);

      // Soft warm light cone (translucent gradient, zero shadowBlur)
      const coneGrad = ctx.createLinearGradient(0, poleTop + 5, 0, this.groundY + 18);
      coneGrad.addColorStop(0, 'rgba(255, 214, 10, 0.32)');
      coneGrad.addColorStop(1, 'rgba(255, 214, 10, 0)');
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(lamp.x + 8, poleTop + 5);
      ctx.lineTo(lamp.x + 56, this.groundY + 18);
      ctx.lineTo(lamp.x - 32, this.groundY + 18);
      ctx.closePath();
      ctx.fill();

      // Bulb
      ctx.fillStyle = '#FFD60A';
      ctx.beginPath();
      ctx.arc(lamp.x + 12, poleTop + 6, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Asphalt road
    const roadHeight = this.height - this.groundY;
    const roadGrad = ctx.createLinearGradient(0, this.groundY, 0, this.height);
    roadGrad.addColorStop(0, '#241654');
    roadGrad.addColorStop(1, '#140b33');
    ctx.fillStyle = roadGrad;
    ctx.fillRect(0, this.groundY, this.width, roadHeight);

    // Bright curb edge
    ctx.fillStyle = '#FFD60A';
    ctx.fillRect(0, this.groundY, this.width, 3);

    // Scrolling dashed lane markings
    const laneY = this.groundY + Math.min(34, roadHeight * 0.42);
    ctx.fillStyle = 'rgba(255, 240, 175, 0.45)';
    for (let x = -this.roadOffset; x < this.width + 90; x += 90) {
      this.roundRect(ctx, x, laneY, 44, 6, 3);
      ctx.fill();
    }
  }

  private drawSpeedLines(ctx: CanvasRenderingContext2D): void {
    const intensity = Math.min(0.35, ((this.speed - 460) / 280) * 0.35);
    ctx.strokeStyle = `rgba(255, 255, 255, ${intensity.toFixed(2)})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const y = 65 + i * 62;
      const x = ((i * 210 - this.speedLineOffset + this.width * 2) % (this.width + 240)) - 120;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 75 + (i % 3) * 28, y);
      ctx.stroke();
    }
  }

  private drawObstacle(ctx: CanvasRenderingContext2D, obs: Obstacle): void {
    const { x, y, w, h, kind } = obs;
    ctx.save();
    if (kind === 'box' || kind === 'tallCrate') {
      ctx.fillStyle = kind === 'tallCrate' ? '#D97706' : '#F59E0B';
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 3;
      this.roundRect(ctx, x, y, w, h, 6);
      ctx.fill();
      ctx.stroke();
      // Wooden cross-brace
      ctx.fillStyle = '#B45309';
      ctx.fillRect(x + 5, y + 5, w - 10, 6);
      ctx.fillRect(x + 5, y + h - 11, w - 10, 6);
      ctx.beginPath();
      ctx.moveTo(x + 7, y + 7);
      ctx.lineTo(x + w - 7, y + h - 7);
      ctx.moveTo(x + w - 7, y + 7);
      ctx.lineTo(x + 7, y + h - 7);
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (kind === 'cone') {
      // Base
      ctx.fillStyle = '#EA580C';
      this.roundRect(ctx, x, y + h - 8, w, 8, 3);
      ctx.fill();
      // Cone body
      ctx.beginPath();
      ctx.moveTo(x + 5, y + h - 8);
      ctx.lineTo(x + w * 0.42, y);
      ctx.lineTo(x + w * 0.58, y);
      ctx.lineTo(x + w - 5, y + h - 8);
      ctx.closePath();
      ctx.fillStyle = '#FF6B1A';
      ctx.fill();
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // White reflective stripe
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(x + w * 0.28, y + h * 0.44);
      ctx.lineTo(x + w * 0.72, y + h * 0.44);
      ctx.lineTo(x + w * 0.78, y + h * 0.64);
      ctx.lineTo(x + w * 0.22, y + h * 0.64);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'barrier') {
      // Legs
      ctx.fillStyle = '#475569';
      ctx.fillRect(x + 8, y + 16, 6, h - 16);
      ctx.fillRect(x + w - 14, y + 16, 6, h - 16);
      // Striped top bar
      ctx.fillStyle = '#FFD60A';
      ctx.strokeStyle = '#1E1B4B';
      ctx.lineWidth = 2.5;
      this.roundRect(ctx, x, y, w, 22, 5);
      ctx.fill();
      ctx.save();
      this.roundRect(ctx, x, y, w, 22, 5);
      ctx.clip();
      ctx.fillStyle = '#1E1B4B';
      for (let sx = x - 12; sx < x + w + 12; sx += 16) {
        ctx.beginPath();
        ctx.moveTo(sx, y);
        ctx.lineTo(sx + 8, y);
        ctx.lineTo(sx - 2, y + 22);
        ctx.lineTo(sx - 10, y + 22);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      this.roundRect(ctx, x, y, w, 22, 5);
      ctx.stroke();
    } else {
      // Roadblock (red & white heavy barricade)
      ctx.fillStyle = '#334155';
      ctx.fillRect(x + 10, y + 24, 8, h - 24);
      ctx.fillRect(x + w - 18, y + 24, 8, h - 24);
      ctx.fillStyle = '#EF4444';
      ctx.strokeStyle = '#450A0A';
      ctx.lineWidth = 2.5;
      this.roundRect(ctx, x, y, w, 28, 6);
      ctx.fill();
      ctx.save();
      this.roundRect(ctx, x, y, w, 28, 6);
      ctx.clip();
      ctx.fillStyle = '#FFFFFF';
      for (let sx = x - 10; sx < x + w + 16; sx += 22) {
        ctx.beginPath();
        ctx.moveTo(sx, y);
        ctx.lineTo(sx + 10, y);
        ctx.lineTo(sx, y + 28);
        ctx.lineTo(sx - 10, y + 28);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      this.roundRect(ctx, x, y, w, 28, 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawRedBird(ctx: CanvasRenderingContext2D, bird: Bird): void {
    const cx = bird.x + bird.w * 0.5;
    const cy = bird.y + bird.h * 0.5;
    const wingY = Math.sin(bird.wingPhase) * 11;

    ctx.save();
    ctx.translate(cx, cy);

    // Subtle motion streak behind bird
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(18, -5);
    ctx.lineTo(42, -5);
    ctx.moveTo(22, 5);
    ctx.lineTo(46, 5);
    ctx.stroke();

    // Tail feathers
    ctx.fillStyle = '#B91C1C';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(27, -7);
    ctx.lineTo(25, 0);
    ctx.lineTo(28, 7);
    ctx.closePath();
    ctx.fill();

    // Body
    ctx.fillStyle = '#EF4444';
    ctx.strokeStyle = '#450A0A';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Beak pointing left toward Pika
    ctx.fillStyle = '#FFD60A';
    ctx.beginPath();
    ctx.moveTo(-15, -3);
    ctx.lineTo(-26, 2);
    ctx.lineTo(-15, 6);
    ctx.closePath();
    ctx.fill();

    // Eye
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-8, -3, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(-9, -3, 2, 0, Math.PI * 2);
    ctx.fill();

    // Flapping wing
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.moveTo(-2, -2);
    ctx.quadraticCurveTo(8, -14 + wingY, 14, wingY * 0.9);
    ctx.quadraticCurveTo(6, 4, -2, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  private drawCollectible(
    ctx: CanvasRenderingContext2D,
    item: Collectible,
    now: number
  ): void {
    const y = item.y + Math.sin(item.bobPhase) * 4;
    ctx.save();
    ctx.translate(item.x, y);

    if (item.kind === 'fish' || item.kind === 'goldenFish') {
      const isGold = item.kind === 'goldenFish';
      if (isGold) {
        const pulse = 1 + Math.sin(now * 0.01) * 0.12;
        ctx.fillStyle = 'rgba(255, 214, 10, 0.28)';
        ctx.beginPath();
        ctx.arc(0, 0, item.r * 1.45 * pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      // Tail fin
      ctx.fillStyle = isGold ? '#F59E0B' : '#0284C7';
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(18, -8);
      ctx.lineTo(18, 8);
      ctx.closePath();
      ctx.fill();

      // Fish body
      ctx.fillStyle = isGold ? '#FFD60A' : '#38BDF8';
      ctx.strokeStyle = isGold ? '#78350F' : '#0C4A6E';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Highlight & eye
      ctx.fillStyle = isGold ? '#FEF08A' : '#BAE6FD';
      ctx.beginPath();
      ctx.ellipse(-2, -2, 6, 3, -0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(-6, -1, 2, 0, Math.PI * 2);
      ctx.fill();

      if (isGold) {
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '800 11px "Baloo 2", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★', 0, -13);
      }
    } else if (item.kind === 'shield') {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.26)';
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();

      // Shield crest
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -15);
      ctx.lineTo(13, -10);
      ctx.quadraticCurveTo(13, 6, 0, 16);
      ctx.quadraticCurveTo(-13, 6, -13, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFD60A';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === 'magnet') {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();

      // U-shaped magnet
      ctx.lineCap = 'butt';
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, -1, 10, Math.PI, 0, false);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-10, -1);
      ctx.lineTo(-10, 9);
      ctx.moveTo(10, -1);
      ctx.lineTo(10, 9);
      ctx.stroke();
      // Silver tips
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(-13.5, 6, 7, 6);
      ctx.fillRect(6.5, 6, 7, 6);
    }

    ctx.restore();
  }

  private drawPika(ctx: CanvasRenderingContext2D, now: number): void {
    const heightAboveGround = Math.max(0, this.groundY - this.pikaY);
    const shadowScale = Math.max(0.35, 1 - heightAboveGround / 210);

    // 1. Dynamic ground drop shadow (shrinks & fades as Pika rises)
    ctx.save();
    ctx.fillStyle = `rgba(10, 4, 28, ${(0.48 * shadowScale).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(
      this.pikaX,
      this.groundY + 4,
      30 * shadowScale,
      8 * shadowScale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();

    // Blink briefly during post-shield invulnerability
    if (this.invulnTimer > 0 && Math.floor(now / 70) % 2 === 0) {
      return;
    }

    const bodyBob = this.onGround
      ? Math.abs(Math.sin(this.runPhase)) * -4.5
      : 0;
    const stride = this.onGround ? Math.sin(this.runPhase) : 0.72;
    const strideOpp = this.onGround ? Math.sin(this.runPhase + Math.PI) : -0.58;
    const tailWag = Math.sin(this.runPhase * 1.45 + this.attractTime * 4) * 0.25;

    ctx.save();
    ctx.translate(this.pikaX, this.pikaY + bodyBob);
    ctx.rotate(this.tilt);
    ctx.scale(this.squashX, this.squashY);

    // 2. Magnet aura rings
    if (this.magnetTimer > 0) {
      const pulse = (now % 900) / 900;
      ctx.strokeStyle = `rgba(251, 113, 133, ${(0.65 * (1 - pulse)).toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -52, 42 + pulse * 24, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3. Wagging tail behind Pika
    ctx.save();
    ctx.translate(-22, -32);
    ctx.rotate(-0.35 + tailWag);
    ctx.fillStyle = '#EAB308';
    ctx.strokeStyle = '#713F12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-24, -8, -32, -28);
    ctx.quadraticCurveTo(-22, -34, -14, -18);
    ctx.quadraticCurveTo(-8, -8, 4, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Brown base tip accent
    ctx.fillStyle = '#713F12';
    ctx.beginPath();
    ctx.arc(-28, -26, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. Back arm swinging
    this.drawArm(ctx, 14, -48, stride * 0.65, '#CA8A04');

    // 5. Animated legs with red sneakers
    this.drawLegWithSneaker(ctx, -8, -24, strideOpp, '#CA8A04', '#B91C1C');
    this.drawLegWithSneaker(ctx, 10, -24, stride, '#FACC15', '#EF4444');

    // 6. Pika authentic cutout artwork (head, beanie, name tag, Cokémon tee)
    const spriteW = 78;
    const spriteH = 88;
    const spriteTop = -108;
    if (this.pikaReady) {
      ctx.drawImage(
        this.pikaImg,
        -spriteW * 0.5,
        spriteTop,
        spriteW,
        spriteH
      );
    } else {
      ctx.fillStyle = '#FFD60A';
      ctx.beginPath();
      ctx.arc(0, -64, 30, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. Front arm swinging smoothly beside tee sleeve
    this.drawArm(ctx, -17, -46, strideOpp * 0.72, '#FACC15');

    // 8. Shield bubble
    if (this.shieldActive) {
      const shimmer = 0.5 + 0.3 * Math.sin(now * 0.008);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.strokeStyle = `rgba(56, 189, 248, ${shimmer.toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -56, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -56, 49, -2.35, -1.55);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawArm(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    color: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#713F12';
    ctx.lineWidth = 1.8;
    this.roundRect(ctx, -5, 0, 10, 22, 5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawLegWithSneaker(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    stride: number,
    legColor: string,
    shoeColor: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(stride * 0.62);

    // Yellow leg
    ctx.fillStyle = legColor;
    ctx.strokeStyle = '#713F12';
    ctx.lineWidth = 1.8;
    this.roundRect(ctx, -5.5, 0, 11, 16, 4);
    ctx.fill();
    ctx.stroke();

    // Red sneaker
    ctx.fillStyle = shoeColor;
    ctx.strokeStyle = '#450A0A';
    ctx.lineWidth = 2;
    this.roundRect(ctx, -6, 12, 20, 10, 4);
    ctx.fill();
    ctx.stroke();

    // White rubber sole & toe cap
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-5, 19, 18, 3);
    ctx.beginPath();
    ctx.arc(11, 17, 3.5, -Math.PI / 2, Math.PI / 2);
    ctx.fill();

    ctx.restore();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }
}
