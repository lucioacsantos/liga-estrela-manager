import React, { useEffect, useRef } from 'react';
import { Club, GameState, LiveMatchState, PitchPlayer, Player } from '../types/game';
import { GOAL_HEIGHT, GOAL_Y_MAX, GOAL_Y_MIN, PITCH_H, PITCH_W, stepLiveMatch } from '../engine/matchEngine';

export type CameraMode = 'ACTION' | 'WIDE';

interface MatchCanvasProps {
  matchRef: React.MutableRefObject<LiveMatchState>;
  gameState: GameState;
  cameraMode: CameraMode;
  onUiSync: () => void;
}

interface TurfParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

const LOGICAL_W = 1140;
const LOGICAL_H = 640;

export const MatchCanvas: React.FC<MatchCanvasProps> = ({ matchRef, gameState, cameraMode, onUiSync }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const camXRef = useRef(PITCH_W / 2);
  const camYRef = useRef(PITCH_H / 2);
  const camZoomRef = useRef(cameraMode === 'ACTION' ? 1.48 : 1.0);
  const cameraModeRef = useRef<CameraMode>(cameraMode);
  const frameTimeRef = useRef(0);
  const particlesRef = useRef<TurfParticle[]>([]);
  const ballSpinRef = useRef(0);

  cameraModeRef.current = cameraMode;

  const logicalW = cameraMode === 'ACTION' ? 880 : LOGICAL_W;
  const logicalH = cameraMode === 'ACTION' ? 600 : LOGICAL_H;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(logicalW * dpr);
    canvas.height = Math.round(logicalH * dpr);

    let rafId = 0;
    let lastTs = performance.now();
    let syncAccum = 0;
    let dustAccum = 0;

    const loop = (now: number) => {
      const rawDt = Math.min(0.04, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      frameTimeRef.current += rawDt;

      const state = matchRef.current;
      const isActionCam = cameraModeRef.current === 'ACTION';

      // Fixed sub-stepping for ultra-consistent, butter-smooth motion on 60/120/144Hz screens
      const subSteps = state.speedMultiplier >= 2.5 ? 2 : 1;
      const subDt = rawDt / subSteps;
      for (let s = 0; s < subSteps; s++) {
        stepLiveMatch(state, gameState, subDt);
      }

      // Smooth PlayStation broadcast camera: close-up Action Cam for smartphones, Wide TV Cam for desktop
      const targetCamX = isActionCam
        ? Math.max(16, Math.min(PITCH_W - 16, state.ball.x))
        : Math.max(33, Math.min(PITCH_W - 33, state.ball.x * 0.62 + PITCH_W * 0.19));
      const targetCamY = isActionCam
        ? Math.max(14, Math.min(PITCH_H - 14, state.ball.y))
        : Math.max(24, Math.min(PITCH_H - 24, state.ball.y * 0.28 + PITCH_H * 0.36));
      const inFinalThird = state.ball.x < 24 || state.ball.x > PITCH_W - 24;
      const baseZoom = isActionCam ? 1.48 : 1.0;
      const targetZoom = state.phase === 'STOPPAGE_PENALTY' ? baseZoom + 0.1 : inFinalThird ? baseZoom + 0.05 : baseZoom;

      const camBlend = 1 - Math.exp(-(isActionCam ? 4.4 : 3.4) * rawDt);
      camXRef.current += (targetCamX - camXRef.current) * camBlend;
      camYRef.current += (targetCamY - camYRef.current) * camBlend;
      camZoomRef.current += (targetZoom - camZoomRef.current) * (1 - Math.exp(-2.6 * rawDt));

      // Update ball visual spin
      const bSpeed = Math.hypot(state.ball.vx, state.ball.vy);
      ballSpinRef.current += bSpeed * rawDt * 1.4;

      // Spawn subtle turf dust puffs under sprinting players
      dustAccum += rawDt;
      if (dustAccum >= 0.08 && !state.paused && state.phase === 'LIVE') {
        dustAccum = 0;
        const pts = particlesRef.current;
        for (const p of state.players) {
          if (p.sentOff) continue;
          const sp = Math.hypot(p.vx, p.vy);
          if (sp > 6.6 && Math.random() < 0.35) {
            pts.push({
              x: p.x - Math.cos(p.facing) * 0.5,
              y: p.y - Math.sin(p.facing) * 0.5,
              vx: -p.vx * 0.12 + (Math.random() - 0.5) * 0.8,
              vy: -p.vy * 0.12 + (Math.random() - 0.5) * 0.8,
              life: 0.42,
              maxLife: 0.42,
              size: p.isPowerMove ? 4.5 : 2.8,
              color: p.isPowerMove ? 'rgba(251, 191, 36, 0.55)' : 'rgba(220, 252, 231, 0.42)',
            });
          }
        }
        if (pts.length > 65) pts.splice(0, pts.length - 65);
      }

      // Step particles
      const pts = particlesRef.current;
      for (let i = pts.length - 1; i >= 0; i--) {
        const pt = pts[i];
        pt.x += pt.vx * rawDt;
        pt.y += pt.vy * rawDt;
        pt.life -= rawDt;
        if (pt.life <= 0) pts.splice(i, 1);
      }

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawPitchScene(
          ctx,
          logicalW,
          logicalH,
          state,
          gameState,
          camXRef.current,
          camYRef.current,
          camZoomRef.current,
          isActionCam,
          frameTimeRef.current,
          ballSpinRef.current,
          particlesRef.current
        );
        ctx.restore();
      }

      // Sync React HUD ~10 times/sec
      syncAccum += rawDt;
      if (syncAccum >= 0.1) {
        syncAccum = 0;
        onUiSync();
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [gameState, logicalH, logicalW, matchRef, onUiSync]);

  return (
    <canvas
      ref={canvasRef}
      className="match-canvas"
      style={{
        width: '100%',
        aspectRatio: `${logicalW} / ${logicalH}`,
        display: 'block',
        borderRadius: '12px',
      }}
    />
  );
};

// Perspective projection mimicking Winning Eleven / PES HD broadcast camera
function makeProjector(w: number, h: number, camX: number, camY: number, zoom: number, isActionCam: boolean) {
  const topY = isActionCam ? h * 0.11 : h * 0.165;
  const botY = isActionCam ? h * 0.91 : h * 0.875;
  const baseScreenH = botY - topY;
  const pitchScreenH = baseScreenH * zoom;
  const topWidth = w * 0.86 * zoom;
  const botWidth = w * 1.12 * zoom;
  const camShiftX = (camX - PITCH_W / 2) / PITCH_W;
  const camShiftY = isActionCam
    ? ((camY - PITCH_H / 2) / PITCH_H) * Math.max(48, pitchScreenH - baseScreenH) * 0.88 + (pitchScreenH - baseScreenH) * 0.42
    : ((camY - PITCH_H / 2) / PITCH_H) * 24;

  const panXFactor = isActionCam ? 0.9 : 0.5;

  return (mx: number, my: number, mz = 0) => {
    const ny = my / PITCH_H;
    const perspY = Math.pow(Math.max(0, Math.min(1.2, ny)), 1.05);
    const sy = topY + (ny < 0 ? ny * pitchScreenH * 0.85 : perspY * pitchScreenH) - camShiftY;
    const rowWidth = topWidth + (botWidth - topWidth) * Math.max(0, perspY);
    const scale = (0.82 + 0.34 * Math.max(0, perspY)) * zoom;

    const nx = mx / PITCH_W - 0.5 - camShiftX * panXFactor;
    const sx = w * 0.5 + nx * rowWidth;
    const sz = mz * 11.5 * scale;
    return { x: sx, y: sy - sz, groundY: sy, scale };
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [128, 128, 128];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function colorDist(a: string, b: string): number {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

interface ResolvedTeamKit {
  primary: string;
  secondary: string;
  accent: string;
  shorts: string;
  shortsTrim: string;
  socks: string;
  socksBand: string;
  pattern: Club['pattern'];
  gkPrimary: string;
  gkSecondary: string;
  gkGloves: string;
}

// Guarantees 100% uniform kits across all 10 outfield players per team, prevents kit clashes,
// and gives both goalkeepers high-visibility standout uniforms that never blend into the pitch!
function resolveMatchKits(homeClub: Club, awayClub: Club): { home: ResolvedTeamKit; away: ResolvedTeamKit } {
  const homePrimary = homeClub.primaryColor;
  const homeSecondary = homeClub.secondaryColor;

  // If away primary clashes with home primary, switch away to its crisp Uniforme 2 (Away Kit)
  const clashes = colorDist(homePrimary, awayClub.primaryColor) < 135;
  let awayPrimary = awayClub.primaryColor;
  let awaySecondary = awayClub.secondaryColor;
  let awayPattern = awayClub.pattern;

  if (clashes) {
    if (colorDist(homePrimary, awayClub.secondaryColor) >= 145) {
      awayPrimary = awayClub.secondaryColor;
      awaySecondary = awayClub.primaryColor;
    } else {
      // Fallback high-contrast white/slate Away Kit
      const homeIsLight = colorDist(homePrimary, '#ffffff') < 140;
      awayPrimary = homeIsLight ? '#0f172a' : '#f8fafc';
      awaySecondary = awayClub.primaryColor;
      awayPattern = 'sash';
    }
  }

  // Pick distinct high-visibility Goalkeeper kits that clash with NEITHER outfield kit NOR the green pitch!
  const gkCandidates = [
    { primary: '#facc15', secondary: '#18181b', gloves: '#ffffff' }, // High-vis Gold & Black
    { primary: '#fb923c', secondary: '#18181b', gloves: '#fef08a' }, // Bright Keeper Orange
    { primary: '#22d3ee', secondary: '#0f172a', gloves: '#ffffff' }, // Electric Cyan
    { primary: '#e879f9', secondary: '#1e1b4b', gloves: '#ffffff' }, // Neon Magenta
    { primary: '#a3e635', secondary: '#0f172a', gloves: '#ffffff' }, // Volt Lime
  ];

  const pickGkKit = (avoid: string[]) => {
    let best = gkCandidates[0];
    let bestScore = -1;
    for (const cand of gkCandidates) {
      const minD = Math.min(...avoid.map((c) => colorDist(cand.primary, c)));
      if (minD > bestScore) {
        bestScore = minD;
        best = cand;
      }
    }
    return best;
  };

  const homeGk = pickGkKit([homePrimary, awayPrimary, '#208641']);
  const awayGk = pickGkKit([homePrimary, awayPrimary, homeGk.primary, '#208641']);

  return {
    home: {
      primary: homePrimary,
      secondary: homeSecondary,
      accent: homeClub.accentColor,
      shorts: homeSecondary,
      shortsTrim: homePrimary,
      socks: homePrimary,
      socksBand: homeSecondary,
      pattern: homeClub.pattern,
      gkPrimary: homeGk.primary,
      gkSecondary: homeGk.secondary,
      gkGloves: homeGk.gloves,
    },
    away: {
      primary: awayPrimary,
      secondary: awaySecondary,
      accent: awayClub.accentColor,
      shorts: awaySecondary,
      shortsTrim: awayPrimary,
      socks: awayPrimary,
      socksBand: awaySecondary,
      pattern: awayPattern,
      gkPrimary: awayGk.primary,
      gkSecondary: awayGk.secondary,
      gkGloves: awayGk.gloves,
    },
  };
}

function darkenHex(hex: string, factor = 0.26): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - factor)));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - factor)));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function drawPitchScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: LiveMatchState,
  gameState: GameState,
  camX: number,
  camY: number,
  zoom: number,
  isActionCam: boolean,
  time: number,
  ballSpin: number,
  particles: TurfParticle[]
) {
  const homeClub = gameState.clubs[state.homeClubId];
  const awayClub = gameState.clubs[state.awayClubId];
  const kits = resolveMatchKits(homeClub, awayClub);
  const proj = makeProjector(w, h, camX, camY, zoom, isActionCam);

  // 1. Stadium Atmosphere & Architectural Stands
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
  skyGrad.addColorStop(0, '#060a14');
  skyGrad.addColorStop(0.18, '#0f172a');
  skyGrad.addColorStop(1, '#09150e');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Upper Stadium Roof & Tiered Stands
  const standGrad = ctx.createLinearGradient(0, 0, 0, h * 0.17);
  standGrad.addColorStop(0, '#0a101f');
  standGrad.addColorStop(1, '#1a263d');
  ctx.fillStyle = standGrad;
  ctx.fillRect(0, 0, w, h * 0.168);

  // Stadium Roof Truss Accent
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1.5;
  for (let rx = 0; rx < w; rx += 95) {
    ctx.beginPath();
    ctx.moveTo(rx, 0);
    ctx.lineTo(rx + 48, 22);
    ctx.lineTo(rx + 95, 0);
    ctx.stroke();
  }

  // Animated Crowd Rows with Team Banners & Camera Flashes
  const celebrating = state.phase === 'GOAL_CELEBRATION';
  for (let row = 0; row < 4; row++) {
    const ry = 24 + row * 18;
    ctx.fillStyle = row % 2 === 0 ? 'rgba(30, 41, 59, 0.92)' : 'rgba(20, 29, 46, 0.92)';
    ctx.fillRect(0, ry, w, 14);
    for (let cx = 12; cx < w; cx += 15) {
      const wave = Math.sin(time * (celebrating ? 10 : 3.2) + cx * 0.14 + row) * (celebrating ? 3.2 : 0.7);
      const isHomeSector = cx < w * 0.64;
      const hash = (cx * 13 + row * 31) % 17;
      ctx.fillStyle =
        hash < 5
          ? isHomeSector
            ? homeClub.primaryColor
            : awayClub.primaryColor
          : hash < 9
            ? isHomeSector
              ? homeClub.secondaryColor
              : awayClub.secondaryColor
            : hash === 10
              ? '#facc15'
              : '#64748b';
      ctx.beginPath();
      ctx.arc(cx, ry + 6 + wave, 3.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle Crowd Camera Flashes
  for (let f = 0; f < 4; f++) {
    const pulse = Math.sin(time * 5.3 + f * 2.7);
    if (pulse > 0.96) {
      const fx = ((f * 287 + Math.floor(time * 3) * 73) % (w - 80)) + 40;
      const fy = 28 + (f * 17) % 58;
      const fg = ctx.createRadialGradient(fx, fy, 1, fx, fy, 14);
      fg.addColorStop(0, 'rgba(255,255,255,0.9)');
      fg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(fx, fy, 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // LED Perimeter Ad Boards along top touchline
  const tlBoard = proj(-5, -3.6);
  const trBoard = proj(PITCH_W + 5, -3.6);
  const ledGrad = ctx.createLinearGradient(tlBoard.x, tlBoard.y - 18, tlBoard.x, tlBoard.y);
  ledGrad.addColorStop(0, '#091122');
  ledGrad.addColorStop(1, '#111d38');
  ctx.fillStyle = ledGrad;
  ctx.beginPath();
  ctx.moveTo(tlBoard.x, tlBoard.y - 17);
  ctx.lineTo(trBoard.x, trBoard.y - 17);
  ctx.lineTo(trBoard.x, trBoard.y);
  ctx.lineTo(tlBoard.x, tlBoard.y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  const adTexts = [
    'LIGA ESTRELA HD',
    `${homeClub.name.toUpperCase()}`,
    `CRAQUES (Cr$)`,
    `${homeClub.sponsor.name.toUpperCase()}`,
    `${homeClub.stadiumName.toUpperCase()}`,
  ];
  ctx.font = '700 10px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  adTexts.forEach((txt, idx) => {
    const px = ((idx + 0.5) / adTexts.length) * PITCH_W;
    const p = proj(px, -3.6);
    ctx.fillStyle = idx % 2 === 0 ? '#facc15' : '#38bdf8';
    ctx.fillText(txt, p.x, p.y - 5);
  });

  // 2. Outer Pitch Apron (Deep Rich Stadium Turf Border)
  const aTL = proj(-8, -4.2);
  const aTR = proj(PITCH_W + 8, -4.2);
  const aBR = proj(PITCH_W + 8, PITCH_H + 8);
  const aBL = proj(-8, PITCH_H + 8);
  const apronGrad = ctx.createLinearGradient(0, aTL.y, 0, aBL.y);
  apronGrad.addColorStop(0, '#124a27');
  apronGrad.addColorStop(1, '#0d3b1e');
  ctx.fillStyle = apronGrad;
  ctx.beginPath();
  ctx.moveTo(aTL.x, aTL.y);
  ctx.lineTo(aTR.x, aTR.y);
  ctx.lineTo(aBR.x, aBR.y);
  ctx.lineTo(aBL.x, aBL.y);
  ctx.closePath();
  ctx.fill();

  // 3. Lush Mowed Grass Stripes (16 smooth stripes + stadium spotlight wash)
  const stripes = 16;
  const stripeW = PITCH_W / stripes;
  for (let i = 0; i < stripes; i++) {
    const x0 = i * stripeW;
    const x1 = (i + 1) * stripeW;
    const p0 = proj(x0, 0);
    const p1 = proj(x1, 0);
    const p2 = proj(x1, PITCH_H);
    const p3 = proj(x0, PITCH_H);

    const gGrad = ctx.createLinearGradient(0, p0.y, 0, p3.y);
    if (i % 2 === 0) {
      gGrad.addColorStop(0, '#1c7839');
      gGrad.addColorStop(0.5, '#208641');
      gGrad.addColorStop(1, '#1a7236');
    } else {
      gGrad.addColorStop(0, '#228b45');
      gGrad.addColorStop(0.5, '#27994c');
      gGrad.addColorStop(1, '#20823f');
    }
    ctx.fillStyle = gGrad;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.closePath();
    ctx.fill();
  }

  // Soft Stadium Floodlight Illumination Wash across Pitch Center
  const centerProj = proj(PITCH_W / 2, PITCH_H / 2);
  const turfGlow = ctx.createRadialGradient(centerProj.x, centerProj.y, 30, centerProj.x, centerProj.y, w * 0.56);
  turfGlow.addColorStop(0, 'rgba(255, 255, 230, 0.11)');
  turfGlow.addColorStop(0.65, 'rgba(255, 255, 230, 0.02)');
  turfGlow.addColorStop(1, 'rgba(0, 10, 5, 0.22)');
  ctx.fillStyle = turfGlow;
  ctx.fillRect(0, aTL.y, w, aBL.y - aTL.y);

  // Subtle Grass Wear around both goalmouths
  [2.5, PITCH_W - 2.5].forEach((gx) => {
    const gp = proj(gx, 34);
    const wear = ctx.createRadialGradient(gp.x, gp.y, 2, gp.x, gp.y, 28 * gp.scale);
    wear.addColorStop(0, 'rgba(133, 108, 66, 0.19)');
    wear.addColorStop(1, 'rgba(133, 108, 66, 0)');
    ctx.fillStyle = wear;
    ctx.beginPath();
    ctx.ellipse(gp.x, gp.y, 24 * gp.scale, 34 * gp.scale, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // 4. Crisp Anti-Aliased Chalk Pitch Markings
  ctx.save();
  ctx.strokeStyle = 'rgba(248, 252, 255, 0.92)';
  ctx.lineWidth = 2.1;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(255, 255, 255, 0.25)';
  ctx.shadowBlur = 3;

  const lineP = (x1: number, y1: number, x2: number, y2: number) => {
    const a = proj(x1, y1);
    const b = proj(x2, y2);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };

  lineP(0, 0, PITCH_W, 0);
  lineP(PITCH_W, 0, PITCH_W, PITCH_H);
  lineP(PITCH_W, PITCH_H, 0, PITCH_H);
  lineP(0, PITCH_H, 0, 0);
  lineP(PITCH_W / 2, 0, PITCH_W / 2, PITCH_H);

  // Center circle & spot
  ctx.beginPath();
  for (let a = 0; a <= 48; a++) {
    const ang = (a / 48) * Math.PI * 2;
    const p = proj(PITCH_W / 2 + Math.cos(ang) * 9.15, PITCH_H / 2 + Math.sin(ang) * 9.15);
    if (a === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  const cSpot = proj(PITCH_W / 2, PITCH_H / 2);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(cSpot.x, cSpot.y, 3.8, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawBox = (isLeft: boolean) => {
    const gx = isLeft ? 0 : PITCH_W;
    const dir = isLeft ? 1 : -1;
    lineP(gx, 13.84, gx + dir * 16.5, 13.84);
    lineP(gx + dir * 16.5, 13.84, gx + dir * 16.5, 54.16);
    lineP(gx + dir * 16.5, 54.16, gx, 54.16);
    lineP(gx, 24.84, gx + dir * 5.5, 24.84);
    lineP(gx + dir * 5.5, 24.84, gx + dir * 5.5, 43.16);
    lineP(gx + dir * 5.5, 43.16, gx, 43.16);
    const pSpot = proj(gx + dir * 11, 34);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(pSpot.x, pSpot.y, 3.0, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    let started = false;
    for (let deg = -55; deg <= 55; deg += 4) {
      const rad = (deg * Math.PI) / 180;
      const ax = gx + dir * 11 + Math.cos(rad) * 9.15 * dir;
      const ay = 34 + Math.sin(rad) * 9.15;
      if ((isLeft && ax >= 16.5) || (!isLeft && ax <= PITCH_W - 16.5)) {
        const pt = proj(ax, ay);
        if (!started) {
          ctx.moveTo(pt.x, pt.y);
          started = true;
        } else {
          ctx.lineTo(pt.x, pt.y);
        }
      }
    }
    ctx.stroke();

    // Corner arcs
    [0, PITCH_H].forEach((cy) => {
      ctx.beginPath();
      for (let i = 0; i <= 10; i++) {
        const t = (i / 10) * (Math.PI / 2);
        const rx = gx + dir * Math.cos(t) * 1.4;
        const ry = cy + (cy === 0 ? 1 : -1) * Math.sin(t) * 1.4;
        const pt = proj(rx, ry);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
    });
  };
  drawBox(true);
  drawBox(false);
  ctx.restore();

  // Corner Flags
  [
    [0, 0],
    [PITCH_W, 0],
    [0, PITCH_H],
    [PITCH_W, PITCH_H],
  ].forEach(([cx, cy]) => {
    const base = proj(cx, cy, 0);
    const top = proj(cx, cy, 2.2);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(top.x, top.y);
    ctx.stroke();
    const wave = Math.sin(time * 6.5 + cx) * 2.5;
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.quadraticCurveTo(top.x + 5, top.y + 1 + wave * 0.4, top.x + 11, top.y + 3 + wave * 0.6);
    ctx.lineTo(top.x, top.y + 8);
    ctx.closePath();
    ctx.fill();
  });

  // 5. Dugouts & Technical Area (Bottom Touchline)
  const drawDugout = (x1: number, x2: number, color: string, label: string) => {
    const pL = proj(x1, PITCH_H + 2.4);
    const pR = proj(x2, PITCH_H + 2.4);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(pL.x, pL.y, pR.x - pL.x, 18, 4);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.font = '700 8.5px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, (pL.x + pR.x) / 2, pL.y + 12);
  };
  drawDugout(20, 35, homeClub.primaryColor, `BANCO ${homeClub.shortName}`);
  drawDugout(70, 85, awayClub.primaryColor, `BANCO ${awayClub.shortName}`);

  // 4th Official & Illuminated LED Board
  const fourthPos = proj(52.5, PITCH_H + 3.0);
  drawHDAssistantOfficial(ctx, fourthPos.x, fourthPos.y, fourthPos.scale, '#1e293b', '#38bdf8', false, 0, '4º');
  if (state.fourthOfficialBoard) {
    const b = state.fourthOfficialBoard;
    const bx = fourthPos.x - 42;
    const by = fourthPos.y - 54;
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.roundRect(bx, by, 84, 24, 5);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.font = '800 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ef4444';
    ctx.fillText(`▼${b.outShirt}`, bx + 22, by + 16);
    ctx.fillStyle = '#22c55e';
    ctx.fillText(`▲${b.inShirt}`, bx + 62, by + 16);
  }

  // 6. Turf Dust Particles
  particles.forEach((pt) => {
    const p = proj(pt.x, pt.y, 0.15);
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.beginPath();
    ctx.arc(p.x, p.y, pt.size * p.scale, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;

  // 7. 3D Goals with Ground Shadows & Smooth Billowing Nets
  drawGoal3D(ctx, proj, 'left', state.netRipple?.side === 'left' ? state.netRipple.intensity : 0, time);
  drawGoal3D(ctx, proj, 'right', state.netRipple?.side === 'right' ? state.netRipple.intensity : 0, time);

  // 8. Depth-Sorted Renderables: Players, Referees, Ball
  type RenderItem = { y: number; draw: () => void };
  const items: RenderItem[] = [];

  // Assistant Referees (Bandeirinhas)
  state.linesmen.forEach((lm) => {
    items.push({
      y: lm.y,
      draw: () => {
        const pt = proj(lm.x, lm.y, 0);
        drawHDAssistantOfficial(ctx, pt.x, pt.y, pt.scale, '#facc15', '#18181b', lm.flagRaised, lm.flagAngle, 'AUX');
      },
    });
  });

  // Main Referee
  items.push({
    y: state.mainRef.y,
    draw: () => {
      const pt = proj(state.mainRef.x, state.mainRef.y, 0);
      drawHDMainReferee(ctx, pt.x, pt.y, pt.scale, state, time);
    },
  });

  // All 22 HD Cel-Shaded Anime Players (Unified Team Kits + Standout Goalkeeper Kits)
  const ballOwner = state.players.find((pl) => pl.playerId === state.ball.ownerId) || null;
  state.players.forEach((p) => {
    if (p.sentOff) return;
    const plData = gameState.players[p.playerId];
    const teamKit = p.teamSide === 'home' ? kits.home : kits.away;
    const hasBall = state.ball.ownerId === p.playerId;
    const nearBall = Math.hypot(p.x - state.ball.x, p.y - state.ball.y) < 12;
    const showLabel = Boolean(hasBall || p.slotIndex === 0 || (state.userSide === p.teamSide && (nearBall || plData.isIconic)));
    items.push({
      y: p.y,
      draw: () => {
        const pt = proj(p.x, p.y, 0);
        drawHDAnimePlayer(
          ctx,
          pt.x,
          pt.y,
          pt.scale,
          p,
          plData,
          teamKit,
          hasBall,
          state.userSide === p.teamSide,
          showLabel,
          state.phase === 'GOAL_CELEBRATION',
          time
        );
      },
    });
  });

  // Ball with Altitude Shadow, Realistic Rotation & Anime Power Trail
  items.push({
    y: state.ball.y + 0.12,
    draw: () => {
      // Smooth tapered ribbon trail
      if (state.ball.trail.length > 1) {
        for (let i = 0; i < state.ball.trail.length; i++) {
          const t = state.ball.trail[i];
          const tp = proj(t.x, t.y, t.z);
          const ratio = (i + 1) / state.ball.trail.length;
          ctx.fillStyle = state.ball.isPowerShot ? (i % 2 === 0 ? '#facc15' : '#ef4444') : '#e0f2fe';
          ctx.globalAlpha = Math.max(0, t.alpha * ratio * 0.65);
          ctx.beginPath();
          ctx.arc(tp.x, tp.y, (state.ball.isPowerShot ? 8.5 : 4.5) * ratio * tp.scale, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      const bp = proj(state.ball.x, state.ball.y, state.ball.z);
      const shadowScale = Math.max(0.55, 1 - state.ball.z * 0.08);

      // Soft Contact Shadow on Grass
      const shGrad = ctx.createRadialGradient(bp.x, bp.groundY + 2, 1, bp.x, bp.groundY + 2, 7.5 * bp.scale * shadowScale);
      shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.5)');
      shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = shGrad;
      ctx.beginPath();
      ctx.ellipse(bp.x, bp.groundY + 2, 7.5 * bp.scale * shadowScale, 3.4 * bp.scale * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Anime Meteor Shot Glow
      if (state.ball.isPowerShot) {
        const g = ctx.createRadialGradient(bp.x, bp.y, 2, bp.x, bp.y, 18 * bp.scale);
        g.addColorStop(0, '#fef9c3');
        g.addColorStop(0.45, 'rgba(249, 115, 22, 0.9)');
        g.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, 18 * bp.scale, 0, Math.PI * 2);
        ctx.fill();
      }

      // Detailed Soccer Ball with 3D Shading + Pentagon Patches
      const r = 5.4 * bp.scale;
      const bGrad = ctx.createRadialGradient(bp.x - r * 0.35, bp.y - r * 0.35, r * 0.1, bp.x, bp.y, r);
      bGrad.addColorStop(0, '#ffffff');
      bGrad.addColorStop(0.75, '#e2e8f0');
      bGrad.addColorStop(1, '#94a3b8');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Rotating classic pentagon patches
      ctx.fillStyle = '#0f172a';
      const px1 = bp.x + Math.cos(ballSpin) * r * 0.38;
      const py1 = bp.y + Math.sin(ballSpin) * r * 0.34;
      ctx.beginPath();
      ctx.arc(px1, py1, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      const px2 = bp.x + Math.cos(ballSpin + 2.3) * r * 0.56;
      const py2 = bp.y + Math.sin(ballSpin + 2.3) * r * 0.48;
      ctx.beginPath();
      ctx.arc(px2, py2, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    },
  });

  items.sort((a, b) => a.y - b.y);
  items.forEach((it) => it.draw());

  // Subtle Floodlight Lens Rays from top corners
  [w * 0.14, w * 0.86].forEach((fx) => {
    const grad = ctx.createRadialGradient(fx, 0, 4, fx, h * 0.24, w * 0.28);
    grad.addColorStop(0, 'rgba(255, 255, 235, 0.16)');
    grad.addColorStop(1, 'rgba(255, 255, 235, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h * 0.45);
  });

  // 9. Sleek PlayStation Broadcast Radar Minimap (Bottom-Center)
  drawPlaystationRadar(ctx, w, h, state, kits.home, kits.away, ballOwner?.playerId || null, isActionCam);
}

function drawGoal3D(
  ctx: CanvasRenderingContext2D,
  proj: (x: number, y: number, z?: number) => { x: number; y: number; groundY: number; scale: number },
  side: 'left' | 'right',
  ripple: number,
  time: number
) {
  const gx = side === 'left' ? 0 : PITCH_W;
  const backX = side === 'left' ? -2.6 : PITCH_W + 2.6;
  const rOff = ripple > 0 ? Math.sin(time * 36) * ripple * 5.2 : 0;

  const pTopBase = proj(gx, GOAL_Y_MIN, 0);
  const pBotBase = proj(gx, GOAL_Y_MAX, 0);
  const pTopBar = proj(gx, GOAL_Y_MIN, GOAL_HEIGHT);
  const pBotBar = proj(gx, GOAL_Y_MAX, GOAL_HEIGHT);

  const bTopBase = proj(backX, GOAL_Y_MIN, 0);
  const bBotBase = proj(backX, GOAL_Y_MAX, 0);
  const bTopBar = proj(backX, GOAL_Y_MIN, GOAL_HEIGHT * 0.9);
  const bBotBar = proj(backX, GOAL_Y_MAX, GOAL_HEIGHT * 0.9);

  // Soft Ground Shadow Inside Goal
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.beginPath();
  ctx.moveTo(pTopBase.x, pTopBase.y);
  ctx.lineTo(bTopBase.x, bTopBase.y);
  ctx.lineTo(bBotBase.x, bBotBase.y);
  ctx.lineTo(pBotBase.x, pBotBase.y);
  ctx.closePath();
  ctx.fill();

  // Translucent Goal Net Fill
  ctx.fillStyle = 'rgba(241, 245, 249, 0.17)';
  ctx.beginPath();
  ctx.moveTo(pTopBar.x, pTopBar.y);
  ctx.lineTo(bTopBar.x + rOff, bTopBar.y);
  ctx.lineTo(bBotBar.x + rOff, bBotBar.y);
  ctx.lineTo(bBotBase.x + rOff, bBotBase.y);
  ctx.lineTo(pBotBase.x, pBotBase.y);
  ctx.lineTo(pBotBar.x, pBotBar.y);
  ctx.closePath();
  ctx.fill();

  // Crisp Net Mesh (Vertical + Horizontal Strands)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.lineWidth = 0.95;
  for (let i = 1; i <= 7; i++) {
    const t = i / 8;
    const ny = GOAL_Y_MIN + (GOAL_Y_MAX - GOAL_Y_MIN) * t;
    const front = proj(gx, ny, GOAL_HEIGHT);
    const backTop = proj(backX, ny, GOAL_HEIGHT * 0.9);
    const backBot = proj(backX, ny, 0);
    ctx.beginPath();
    ctx.moveTo(front.x, front.y);
    ctx.lineTo(backTop.x + rOff, backTop.y);
    ctx.lineTo(backBot.x + rOff, backBot.y);
    ctx.stroke();
  }
  for (let z = 1; z <= 3; z++) {
    const hz = (z / 4) * GOAL_HEIGHT * 0.9;
    const b1 = proj(backX, GOAL_Y_MIN, hz);
    const b2 = proj(backX, GOAL_Y_MAX, hz);
    ctx.beginPath();
    ctx.moveTo(b1.x + rOff, b1.y);
    ctx.lineTo(b2.x + rOff, b2.y);
    ctx.stroke();
  }

  // Rear Stanchions
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(pTopBar.x, pTopBar.y);
  ctx.lineTo(bTopBar.x, bTopBar.y);
  ctx.lineTo(bTopBase.x, bTopBase.y);
  ctx.moveTo(pBotBar.x, pBotBar.y);
  ctx.lineTo(bBotBar.x, bBotBar.y);
  ctx.lineTo(bBotBase.x, bBotBase.y);
  ctx.stroke();

  // Front Metallic White Goalposts & Crossbar with Subtle Outline
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.lineWidth = 5.4;
  ctx.beginPath();
  ctx.moveTo(pTopBase.x, pTopBase.y);
  ctx.lineTo(pTopBar.x, pTopBar.y);
  ctx.lineTo(pBotBar.x, pBotBar.y);
  ctx.lineTo(pBotBase.x, pBotBase.y);
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(pTopBase.x, pTopBase.y);
  ctx.lineTo(pTopBar.x, pTopBar.y);
  ctx.lineTo(pBotBar.x, pBotBar.y);
  ctx.lineTo(pBotBase.x, pBotBase.y);
  ctx.stroke();
}

// =========================================================================
// HD CEL-SHADED ANIME PITCH CHARACTER RENDERER
// =========================================================================
function drawHDAnimePlayer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rawScale: number,
  p: PitchPlayer,
  plData: Player,
  teamKit: ResolvedTeamKit,
  hasBall: boolean,
  isUserTeam: boolean,
  showLabel: boolean,
  isCelebrating: boolean,
  time: number
) {
  // Upscaled sprite proportions so anime faces, hair & kits look super crisp and readable!
  const s = rawScale * 1.32;
  const isGK = p.slotIndex === 0;
  const speed = Math.hypot(p.vx, p.vy);
  const isMoving = speed > 0.55;
  const runAmp = Math.min(1, speed / 6.5);
  const stride = isMoving ? Math.sin(p.animPhase) * 5.2 * s * runAmp : 0;
  const bounce = isMoving ? Math.abs(Math.sin(p.animPhase)) * 2.1 * s * runAmp : isCelebrating ? Math.abs(Math.sin(time * 9)) * 4 * s : 0;
  const leanX = Math.cos(p.facing) * 1.4 * s * runAmp;
  const dirX = Math.cos(p.facing);
  const skin = plData.appearance.skinTone;
  const skinShade = darkenHex(skin, 0.16);

  // 100% uniform kit for all 10 outfield players of the team; distinct high-vis kit for the Goalkeeper!
  const kitPrimary = isGK ? teamKit.gkPrimary : teamKit.primary;
  const kitSecondary = isGK ? teamKit.gkSecondary : teamKit.secondary;
  const shortsColor = isGK ? '#111827' : teamKit.shorts;
  const shortsTrim = isGK ? teamKit.gkPrimary : teamKit.shortsTrim;
  const socksColor = isGK ? teamKit.gkPrimary : teamKit.socks;
  const socksBand = isGK ? '#111827' : teamKit.socksBand;

  // 1. Feathered Contact Ground Shadow
  const shGrad = ctx.createRadialGradient(x, y + 2 * s, 1, x, y + 2 * s, 11.5 * s);
  shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.45)');
  shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shGrad;
  ctx.beginPath();
  ctx.ellipse(x, y + 2 * s, 11.5 * s, 4.8 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Subtle Team Ground Ring + PlayStation Ball-Carrier Directional Ring
  if (hasBall) {
    const ringColor = isUserTeam ? '#facc15' : '#38bdf8';
    ctx.save();
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 2.4;
    ctx.shadowColor = ringColor;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.ellipse(x, y + 1.6 * s, 14.2 * s, 6.2 * s, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Directional facing chevron on the ground ring
    const ax = x + Math.cos(p.facing) * 15.5 * s;
    const ay = y + 1.6 * s + Math.sin(p.facing) * 6.8 * s;
    ctx.fillStyle = ringColor;
    ctx.beginPath();
    ctx.arc(ax, ay, 2.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (isGK) {
    // Subtle standout goalkeeper turf ring
    ctx.save();
    ctx.strokeStyle = teamKit.gkPrimary;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.ellipse(x, y + 1.6 * s, 12.2 * s, 5.2 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (isUserTeam) {
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.25)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(x, y + 1.6 * s, 10.5 * s, 4.4 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 3. Anime Power Aura (Meteor Shot / Lightning Dribble)
  if (p.isPowerMove) {
    const aura = ctx.createRadialGradient(x, y - 16 * s, 3 * s, x, y - 16 * s, 21 * s);
    aura.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
    aura.addColorStop(0.6, 'rgba(239, 68, 68, 0.42)');
    aura.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.ellipse(x, y - 15 * s, 18 * s, 22 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const by = y - bounce; // bouncing body baseline

  // 4. Legs, Striped Socks & Football Cleats
  const drawLeg = (hipOffsetX: number, footShiftX: number, liftY: number) => {
    const hx = x + hipOffsetX * s;
    const hy = by - 7.5 * s;
    const fx = hx + footShiftX;
    const fy = by + 1.2 * s - liftY;
    const mx = (hx + fx) * 0.5;
    const my = (hy + fy) * 0.5;

    // Thigh (skin)
    ctx.strokeStyle = skin;
    ctx.lineWidth = 3.2 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(mx, my);
    ctx.stroke();

    // High Sock (uniform team sock + matching top stripe band)
    ctx.strokeStyle = socksColor;
    ctx.lineWidth = 3.1 * s;
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(fx, fy - 1.2 * s);
    ctx.stroke();

    // Sock top trim band
    ctx.strokeStyle = socksBand;
    ctx.lineWidth = 3.2 * s;
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(mx + (fx - mx) * 0.26, my + (fy - 1.2 * s - my) * 0.26);
    ctx.stroke();

    // Cleat / Boot
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(fx + dirX * 1.2 * s, fy, 3.1 * s, 1.8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isGK ? teamKit.gkPrimary : teamKit.accent;
    ctx.fillRect(fx - 1 * s, fy - 0.8 * s, 2.2 * s, 0.9 * s);
  };

  const leftLift = Math.max(0, Math.sin(p.animPhase)) * 2.2 * s * runAmp;
  const rightLift = Math.max(0, -Math.sin(p.animPhase)) * 2.2 * s * runAmp;
  drawLeg(-2.9, stride, leftLift);
  drawLeg(2.9, -stride, rightLift);

  // 5. Athletic Shorts with Uniform Trim & Ink Outline
  ctx.fillStyle = shortsColor;
  ctx.beginPath();
  ctx.roundRect(x - 6.2 * s + leanX * 0.3, by - 11.8 * s, 12.4 * s, 5.4 * s, 2 * s);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.25;
  ctx.stroke();
  // Shorts accent stripes
  ctx.fillStyle = shortsTrim;
  ctx.fillRect(x - 6.0 * s + leanX * 0.3, by - 11.2 * s, 1.6 * s, 4.4 * s);
  ctx.fillRect(x + 4.4 * s + leanX * 0.3, by - 11.2 * s, 1.6 * s, 4.4 * s);

  // 6. Back Arm (drawn behind torso) — Goalkeepers wear full-length GK sleeves & prominent gloves!
  const armSwing = isCelebrating ? -8 * s : -stride * 0.75;
  const drawArm = (sideSign: -1 | 1, swingOffset: number) => {
    const sx = x + sideSign * 6.5 * s + leanX * 0.5;
    const sy = by - 19.2 * s;
    const ex = sx + sideSign * (isGK ? 3.0 : 2.2) * s + swingOffset * 0.65;
    const ey = isCelebrating ? sy - 7.5 * s : sy + 6.5 * s;

    if (isGK) {
      // Full-length Goalkeeper Long Sleeve with dark wrist cuff
      ctx.strokeStyle = kitPrimary;
      ctx.lineWidth = 3.7 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      // Contrasting GK wrist cuff
      ctx.strokeStyle = kitSecondary;
      ctx.lineWidth = 3.8 * s;
      ctx.beginPath();
      ctx.moveTo(sx + (ex - sx) * 0.72, sy + (ey - sy) * 0.72);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      // Prominent Padded Goalkeeper Glove!
      ctx.fillStyle = teamKit.gkGloves;
      ctx.beginPath();
      ctx.arc(ex, ey, 3.0 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else {
      // Outfield short jersey sleeve + skin forearm (proper linear interpolation!)
      const elbowX = sx + (ex - sx) * 0.5;
      const elbowY = sy + (ey - sy) * 0.5;

      // Subtle dark outline behind arm for crisp cel-shaded definition
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4.6 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(elbowX, elbowY);
      ctx.stroke();

      ctx.strokeStyle = kitPrimary;
      ctx.lineWidth = 3.2 * s;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(elbowX, elbowY);
      ctx.stroke();

      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.6 * s;
      ctx.beginPath();
      ctx.moveTo(elbowX, elbowY);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      ctx.strokeStyle = skin;
      ctx.lineWidth = 2.4 * s;
      ctx.beginPath();
      ctx.moveTo(elbowX, elbowY);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(ex, ey, 1.7 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  };

  drawArm(-1, armSwing);

  // 7. Athletic Cel-Shaded Anime Jersey Torso (100% Unified per Team + Special GK Chevron Kit!)
  const tx = x + leanX * 0.5;
  const ty = by - 21.8 * s;
  const tw = 14.0 * s;
  const th = 11.4 * s;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(tx - tw / 2, ty, tw, th, [4 * s, 4 * s, 2 * s, 2 * s]);
  ctx.clip();

  // Base jersey fill
  ctx.fillStyle = kitPrimary;
  ctx.fillRect(tx - tw / 2, ty, tw, th);

  if (isGK) {
    // Iconic Goalkeeper Chest Chevron & Shoulder Bars!
    ctx.fillStyle = kitSecondary;
    ctx.fillRect(tx - tw / 2, ty, tw, th * 0.24);
    ctx.beginPath();
    ctx.moveTo(tx - tw * 0.5, ty + th * 0.28);
    ctx.lineTo(tx, ty + th * 0.62);
    ctx.lineTo(tx + tw * 0.5, ty + th * 0.28);
    ctx.lineTo(tx + tw * 0.5, ty + th * 0.45);
    ctx.lineTo(tx, ty + th * 0.79);
    ctx.lineTo(tx - tw * 0.5, ty + th * 0.45);
    ctx.closePath();
    ctx.fill();
  } else {
    // Unified team kit pattern for all 10 outfielders
    ctx.fillStyle = kitSecondary;
    if (teamKit.pattern === 'stripes') {
      ctx.fillRect(tx - tw * 0.34, ty, tw * 0.18, th);
      ctx.fillRect(tx + tw * 0.16, ty, tw * 0.18, th);
    } else if (teamKit.pattern === 'hoops') {
      ctx.fillRect(tx - tw / 2, ty + th * 0.35, tw, th * 0.28);
    } else if (teamKit.pattern === 'sash') {
      ctx.beginPath();
      ctx.moveTo(tx - tw * 0.45, ty);
      ctx.lineTo(tx - tw * 0.12, ty);
      ctx.lineTo(tx + tw * 0.48, ty + th);
      ctx.lineTo(tx + tw * 0.15, ty + th);
      ctx.closePath();
      ctx.fill();
    } else if (teamKit.pattern === 'half') {
      ctx.fillRect(tx, ty, tw / 2, th);
    }
  }

  // Cel-shading side shadow for crisp anime depth
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.fillRect(tx + tw * 0.22, ty, tw * 0.3, th);
  ctx.restore();

  // Jersey crisp ink outline & collar
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(tx - tw / 2, ty, tw, th, [4 * s, 4 * s, 2 * s, 2 * s]);
  ctx.stroke();

  // V-neck collar
  ctx.strokeStyle = kitSecondary;
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  ctx.moveTo(tx - 3.2 * s, ty + 0.8 * s);
  ctx.lineTo(tx, ty + 3.6 * s);
  ctx.lineTo(tx + 3.2 * s, ty + 0.8 * s);
  ctx.stroke();

  // Crisp Outlined Shirt Number
  ctx.font = `800 ${Math.round(7.8 * s)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = '#0f172a';
  ctx.strokeText(String(plData.shirtNumber), tx, ty + 9.4 * s);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(plData.shirtNumber), tx, ty + 9.4 * s);

  // Front Arm
  drawArm(1, -armSwing);

  // 8. High-Definition Cel-Shaded Anime Head, Eyes & Hair!
  const hx = x + leanX * 0.85;
  const hy = by - 29.2 * s;
  const hr = 8.4 * s;
  const hairColor = plData.appearance.hairColor;
  const hairHi = plData.appearance.hairHighlight;
  const hairDark = darkenHex(hairColor, 0.28);
  const hs = plData.appearance.hairStyle;

  // Back hair layer (for long hair, ponytails, afro, dreadlocks, wild mane)
  if (hs === 'long_flowing') {
    const sway = -p.vx * 0.45 * s;
    ctx.fillStyle = hairDark;
    ctx.beginPath();
    ctx.moveTo(hx - hr * 0.95, hy - hr * 0.2);
    ctx.quadraticCurveTo(hx - hr * 1.1 + sway, hy + hr * 1.3, hx - hr * 0.55 + sway, hy + hr * 1.75);
    ctx.lineTo(hx + hr * 0.65 + sway, hy + hr * 1.75);
    ctx.quadraticCurveTo(hx + hr * 1.15 + sway, hy + hr * 1.2, hx + hr * 0.95, hy - hr * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  } else if (hs === 'ponytail') {
    const tailSide = dirX >= 0 ? -1 : 1;
    const wag = Math.sin(p.animPhase) * 2.2 * s;
    ctx.fillStyle = hairColor;
    ctx.beginPath();
    ctx.moveTo(hx + tailSide * hr * 0.7, hy - hr * 0.35);
    ctx.quadraticCurveTo(hx + tailSide * hr * 1.65, hy - hr * 0.15 + wag, hx + tailSide * hr * 1.45, hy + hr * 0.95 + wag);
    ctx.quadraticCurveTo(hx + tailSide * hr * 1.0, hy + hr * 0.45, hx + tailSide * hr * 0.6, hy + hr * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else if (hs === 'afro') {
    ctx.fillStyle = hairColor;
    ctx.beginPath();
    ctx.arc(hx, hy - hr * 0.22, hr * 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  } else if (hs === 'dreadlocks') {
    ctx.fillStyle = hairDark;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.1;
    [-1.05, -0.78, 0.78, 1.05].forEach((off) => {
      ctx.beginPath();
      ctx.roundRect(hx + off * hr - 1.5 * s, hy - 1 * s, 3.0 * s, 10.5 * s, 1.5 * s);
      ctx.fill();
      ctx.stroke();
    });
  }

  // Neck
  ctx.fillStyle = skinShade;
  ctx.fillRect(hx - 2.3 * s, hy + hr * 0.65, 4.6 * s, 3.4 * s);

  // Ears
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(hx - hr * 0.92, hy + 1 * s, 2.0 * s, 0, Math.PI * 2);
  ctx.arc(hx + hr * 0.92, hy + 1 * s, 2.0 * s, 0, Math.PI * 2);
  ctx.fill();

  // Anime Face Contour (slightly pointed anime chin!)
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.moveTo(hx - hr * 0.92, hy - hr * 0.1);
  ctx.quadraticCurveTo(hx - hr * 0.92, hy - hr * 1.02, hx, hy - hr * 1.02);
  ctx.quadraticCurveTo(hx + hr * 0.92, hy - hr * 1.02, hx + hr * 0.92, hy - hr * 0.1);
  ctx.quadraticCurveTo(hx + hr * 0.86, hy + hr * 0.78, hx, hy + hr * 0.98);
  ctx.quadraticCurveTo(hx - hr * 0.86, hy + hr * 0.78, hx - hr * 0.92, hy - hr * 0.1);
  ctx.closePath();
  ctx.fill();

  // Subtle Anime Chin Shadow
  ctx.fillStyle = skinShade;
  ctx.beginPath();
  ctx.ellipse(hx, hy + hr * 0.78, hr * 0.34, hr * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Face crisp ink outline
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.45;
  ctx.beginPath();
  ctx.moveTo(hx - hr * 0.92, hy - hr * 0.1);
  ctx.quadraticCurveTo(hx - hr * 0.92, hy - hr * 1.02, hx, hy - hr * 1.02);
  ctx.quadraticCurveTo(hx + hr * 0.92, hy - hr * 1.02, hx + hr * 0.92, hy - hr * 0.1);
  ctx.quadraticCurveTo(hx + hr * 0.86, hy + hr * 0.78, hx, hy + hr * 0.98);
  ctx.quadraticCurveTo(hx - hr * 0.86, hy + hr * 0.78, hx - hr * 0.92, hy - hr * 0.1);
  ctx.closePath();
  ctx.stroke();

  // Expressive HD Anime Eyes (white sclera + colored iris + pupil + sparkle catchlight + brow)
  const lookX = dirX * 2.2 * s;
  const eyeY = hy + 0.6 * s;
  const eyeOffsets = [-2.75 * s, 2.75 * s];
  eyeOffsets.forEach((eo, idx) => {
    const ex = hx + eo + lookX;
    // Sclera
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, 2.0 * s, 2.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // Colored Anime Iris
    ctx.fillStyle = idx === 1 && plData.appearance.eyeColorRight ? plData.appearance.eyeColorRight : plData.appearance.eyeColor;
    ctx.beginPath();
    ctx.ellipse(ex + dirX * 0.35 * s, eyeY + 0.15 * s, 1.35 * s, 1.65 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // Pupil
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(ex + dirX * 0.4 * s, eyeY + 0.25 * s, 0.72 * s, 0, Math.PI * 2);
    ctx.fill();
    // Anime Catchlight Sparkle
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 0.55 * s, eyeY - 0.65 * s, 0.58 * s, 0, Math.PI * 2);
    ctx.fill();
    // Upper Lash
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(ex - 2.0 * s, eyeY - 1.5 * s);
    ctx.quadraticCurveTo(ex, eyeY - 2.6 * s, ex + 2.0 * s, eyeY - 1.5 * s);
    ctx.stroke();
  });

  // Mouth (determined / celebration shout!)
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.1;
  if (isCelebrating || p.isPowerMove) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(hx + lookX * 0.65, hy + 4.5 * s, 1.9 * s, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(hx - 1.4 * s + lookX * 0.65, hy + 4.8 * s);
    ctx.quadraticCurveTo(hx + lookX * 0.65, hy + 5.2 * s, hx + 1.5 * s + lookX * 0.65, hy + 4.6 * s);
    ctx.stroke();
  }

  // Front Sculpted Anime Hair Silhouette + Gloss Highlight!
  drawPitchAnimeHair(ctx, hx, hy, hr, s, hs, hairColor, hairHi);

  // Accessories on Pitch!
  const acc = plData.appearance.accessory;
  if (acc === 'headband' || acc === 'bandana') {
    ctx.fillStyle = plData.appearance.accessoryColor;
    ctx.fillRect(hx - hr * 0.94, hy - hr * 0.52, hr * 1.88, 2.5 * s);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(hx - hr * 0.94, hy - hr * 0.52, hr * 1.88, 2.5 * s);
    // Fluttering headband tail
    const tailDir = dirX >= 0 ? -1 : 1;
    ctx.fillStyle = plData.appearance.accessoryColor;
    ctx.beginPath();
    ctx.moveTo(hx + tailDir * hr * 0.9, hy - hr * 0.42);
    ctx.lineTo(hx + tailDir * (hr + 4.8 * s), hy - hr * 0.52 + Math.sin(time * 9 + p.slotIndex) * 1.6 * s);
    ctx.lineTo(hx + tailDir * (hr + 3.5 * s), hy - hr * 0.15 + Math.sin(time * 9 + p.slotIndex) * 1.6 * s);
    ctx.closePath();
    ctx.fill();
  } else if (acc === 'goggles') {
    ctx.fillStyle = plData.appearance.accessoryColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.roundRect(hx - 5.2 * s, hy - 5.4 * s, 4.4 * s, 2.8 * s, 1 * s);
    ctx.roundRect(hx + 0.8 * s, hy - 5.4 * s, 4.4 * s, 2.8 * s, 1 * s);
    ctx.fill();
    ctx.stroke();
  } else if (acc === 'glasses') {
    ctx.strokeStyle = plData.appearance.accessoryColor;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(hx - 5.0 * s + lookX, eyeY - 1.8 * s, 4.0 * s, 3.2 * s);
    ctx.strokeRect(hx + 1.0 * s + lookX, eyeY - 1.8 * s, 4.0 * s, 3.2 * s);
  } else if (acc === 'nose_bandage') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(hx - 2.2 * s + lookX * 0.8, eyeY + 1.8 * s, 4.4 * s, 1.4 * s);
  } else if (acc === 'scar_cheek' || acc === 'scar_eye') {
    ctx.strokeStyle = '#b91c1c';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(hx + 2.8 * s + lookX * 0.7, eyeY + 1.2 * s);
    ctx.lineTo(hx + 5.2 * s + lookX * 0.7, eyeY + 3.0 * s);
    ctx.stroke();
  }

  // Fatigue Anime Sweat Drop when stamina < 42%
  if (p.stamina < 42) {
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(hx + hr * 0.95, hy - 5 * s);
    ctx.quadraticCurveTo(hx + hr * 1.25, hy - 1 * s, hx + hr * 0.95, hy - 0.2 * s);
    ctx.quadraticCurveTo(hx + hr * 0.65, hy - 1 * s, hx + hr * 0.95, hy - 5 * s);
    ctx.fill();
  }

  // 9. PlayStation Floating Cursor Arrow above Active Ball Carrier
  if (hasBall) {
    const arrowY = hy - hr - 8.5 * s + Math.sin(time * 8) * 1.8;
    ctx.fillStyle = isUserTeam ? '#facc15' : '#38bdf8';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(hx, arrowY + 7 * s);
    ctx.lineTo(hx - 5 * s, arrowY);
    ctx.lineTo(hx + 5 * s, arrowY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 10. Crisp Stamina Bar + Card/Injury Indicators + Floating Nameplate
  const barW = 20 * rawScale;
  const barY = y + 4.8 * rawScale;
  ctx.fillStyle = 'rgba(6, 10, 18, 0.72)';
  ctx.beginPath();
  ctx.roundRect(x - barW / 2, barY, barW, 3.2 * rawScale, 2);
  ctx.fill();
  ctx.fillStyle = p.stamina > 60 ? '#22c55e' : p.stamina > 35 ? '#f59e0b' : '#ef4444';
  ctx.beginPath();
  ctx.roundRect(x - barW / 2, barY, barW * (p.stamina / 100), 3.2 * rawScale, 2);
  ctx.fill();

  if (p.yellowCards > 0) {
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.8;
    ctx.fillRect(x + barW / 2 + 2.5, barY - 2, 4.4 * rawScale, 6.2 * rawScale);
    ctx.strokeRect(x + barW / 2 + 2.5, barY - 2, 4.4 * rawScale, 6.2 * rawScale);
  }
  if (p.injured) {
    ctx.fillStyle = '#ef4444';
    ctx.font = `800 ${Math.round(10 * rawScale)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('✚', x - barW / 2 - 6, barY + 4);
  }

  if (showLabel) {
    const shortLabel = isGK ? `GOL ${plData.name.split(' ')[0]}` : plData.name.split(' ')[0];
    ctx.font = `700 ${Math.round(9.4 * rawScale)}px "Inter", sans-serif`;
    ctx.textAlign = 'center';
    const tw = ctx.measureText(shortLabel).width + 10;
    const ly = barY + 5 * rawScale;
    ctx.fillStyle = hasBall ? 'rgba(9, 13, 24, 0.92)' : isGK ? 'rgba(9, 13, 24, 0.85)' : 'rgba(9, 13, 24, 0.74)';
    ctx.beginPath();
    ctx.roundRect(x - tw / 2, ly, tw, 13 * rawScale, 4);
    ctx.fill();
    if (hasBall || isGK) {
      ctx.strokeStyle = hasBall ? (isUserTeam ? '#facc15' : '#38bdf8') : teamKit.gkPrimary;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.fillStyle = hasBall ? '#fef08a' : isGK ? teamKit.gkPrimary : '#f1f5f9';
    ctx.fillText(shortLabel, x, ly + 9.8 * rawScale);
  }

  // 11. Anime Action Bubble
  if (p.actionBubble) {
    ctx.font = '800 10.5px "Chakra Petch", sans-serif';
    const bw = ctx.measureText(p.actionBubble.text).width + 14;
    const bubbleY = hy - hr - 17 * s;
    ctx.fillStyle = 'rgba(9, 13, 24, 0.94)';
    ctx.beginPath();
    ctx.roundRect(x - bw / 2, bubbleY - 12, bw, 17, 6);
    ctx.fill();
    ctx.strokeStyle = p.actionBubble.color;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = p.actionBubble.color;
    ctx.textAlign = 'center';
    ctx.fillText(p.actionBubble.text, x, bubbleY + 0.5);
  }
}

function drawPitchAnimeHair(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  hr: number,
  s: number,
  style: Player['appearance']['hairStyle'],
  color: string,
  highlight: string
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.3;
  ctx.lineJoin = 'round';

  if (style === 'spiky' || style === 'messy_shonen') {
    ctx.beginPath();
    ctx.moveTo(hx - hr * 1.0, hy - hr * 0.05);
    ctx.lineTo(hx - hr * 1.25, hy - hr * 0.65);
    ctx.lineTo(hx - hr * 0.65, hy - hr * 0.72);
    ctx.lineTo(hx - hr * 0.45, hy - hr * 1.38);
    ctx.lineTo(hx - hr * 0.05, hy - hr * 0.95);
    ctx.lineTo(hx + hr * 0.25, hy - hr * 1.48);
    ctx.lineTo(hx + hr * 0.52, hy - hr * 0.85);
    ctx.lineTo(hx + hr * 1.2, hy - hr * 0.75);
    ctx.lineTo(hx + hr * 0.98, hy - hr * 0.05);
    ctx.lineTo(hx + hr * 0.6, hy - hr * 0.35);
    ctx.lineTo(hx + hr * 0.2, hy - hr * 0.08);
    ctx.lineTo(hx - hr * 0.2, hy - hr * 0.38);
    ctx.lineTo(hx - hr * 0.6, hy - hr * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 'twin_spike' || style === 'wild_mane') {
    ctx.beginPath();
    ctx.moveTo(hx - hr * 1.02, hy);
    ctx.lineTo(hx - hr * 1.38, hy - hr * 0.92);
    ctx.lineTo(hx - hr * 0.48, hy - hr * 0.85);
    ctx.lineTo(hx, hy - hr * 1.35);
    ctx.lineTo(hx + hr * 0.48, hy - hr * 0.85);
    ctx.lineTo(hx + hr * 1.38, hy - hr * 0.92);
    ctx.lineTo(hx + hr * 1.02, hy);
    ctx.lineTo(hx + hr * 0.45, hy - hr * 0.35);
    ctx.lineTo(hx, hy - hr * 0.02);
    ctx.lineTo(hx - hr * 0.45, hy - hr * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 'mohawk') {
    ctx.beginPath();
    ctx.moveTo(hx - hr * 0.32, hy - hr * 0.45);
    ctx.lineTo(hx - hr * 0.38, hy - hr * 1.48);
    ctx.lineTo(hx, hy - hr * 1.62);
    ctx.lineTo(hx + hr * 0.38, hy - hr * 1.48);
    ctx.lineTo(hx + hr * 0.32, hy - hr * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 'pompadour') {
    ctx.beginPath();
    ctx.moveTo(hx - hr * 0.9, hy - hr * 0.2);
    ctx.quadraticCurveTo(hx - hr * 0.85, hy - hr * 1.55, hx + hr * 0.25, hy - hr * 1.45);
    ctx.quadraticCurveTo(hx + hr * 1.15, hy - hr * 1.35, hx + hr * 0.92, hy - hr * 0.25);
    ctx.quadraticCurveTo(hx, hy - hr * 0.65, hx - hr * 0.9, hy - hr * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 'flat_top') {
    ctx.beginPath();
    ctx.moveTo(hx - hr * 0.95, hy - hr * 0.25);
    ctx.lineTo(hx - hr * 0.95, hy - hr * 1.25);
    ctx.lineTo(hx + hr * 0.95, hy - hr * 1.25);
    ctx.lineTo(hx + hr * 0.95, hy - hr * 0.25);
    ctx.lineTo(hx + hr * 0.65, hy - hr * 0.55);
    ctx.lineTo(hx - hr * 0.65, hy - hr * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 'curtain') {
    ctx.beginPath();
    ctx.arc(hx, hy - hr * 0.18, hr * 1.08, Math.PI, Math.PI * 2);
    ctx.lineTo(hx + hr * 1.05, hy + hr * 0.22);
    ctx.quadraticCurveTo(hx + hr * 0.45, hy - hr * 0.45, hx, hy - hr * 0.15);
    ctx.quadraticCurveTo(hx - hr * 0.45, hy - hr * 0.45, hx - hr * 1.05, hy + hr * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (style === 'afro') {
    // Front hairline edge over afro back sphere
    ctx.beginPath();
    ctx.arc(hx, hy - hr * 0.18, hr * 0.98, Math.PI * 1.08, Math.PI * 1.92);
    ctx.quadraticCurveTo(hx, hy - hr * 0.62, hx - hr * 0.95, hy - hr * 0.42);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'buzz') {
    ctx.beginPath();
    ctx.arc(hx, hy - hr * 0.16, hr * 0.96, Math.PI * 1.06, Math.PI * 1.94);
    ctx.quadraticCurveTo(hx, hy - hr * 0.62, hx - hr * 0.92, hy - hr * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Swept / side_part / undercut / bob / long_flowing / ponytail / slick_back
    ctx.beginPath();
    ctx.arc(hx, hy - hr * 0.18, hr * 1.06, Math.PI * 0.96, Math.PI * 2.04);
    ctx.lineTo(hx + hr * 0.85, hy - hr * 0.15);
    ctx.lineTo(hx + hr * 0.35, hy - hr * 0.42);
    ctx.lineTo(hx - hr * 0.05, hy - hr * 0.12);
    ctx.lineTo(hx - hr * 0.55, hy - hr * 0.4);
    ctx.lineTo(hx - hr * 0.95, hy - hr * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Crisp Anime Specular Hair Highlight Arc
  if (style !== 'buzz') {
    ctx.strokeStyle = highlight;
    ctx.lineWidth = 1.6 * s;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.moveTo(hx - hr * 0.48, hy - hr * 0.72);
    ctx.quadraticCurveTo(hx, hy - hr * 0.94, hx + hr * 0.48, hy - hr * 0.72);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHDMainReferee(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rawScale: number,
  state: LiveMatchState,
  time: number
) {
  const s = rawScale * 1.24;
  const ref = state.mainRef;
  const stride = Math.sin(ref.animPhase) * 3.5 * s;

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2 * s, 9.5 * s, 4.0 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs & Black Socks
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 3.0 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 2.6 * s, y - 8 * s);
  ctx.lineTo(x - 2.6 * s + stride, y + 1 * s);
  ctx.moveTo(x + 2.6 * s, y - 8 * s);
  ctx.lineTo(x + 2.6 * s - stride, y + 1 * s);
  ctx.stroke();

  // Black Shorts
  ctx.fillStyle = '#09090b';
  ctx.fillRect(x - 5.8 * s, y - 11.5 * s, 11.6 * s, 5 * s);

  // Referee Striped Yellow/Black Kit
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.roundRect(x - 6.6 * s, y - 21 * s, 13.2 * s, 10.6 * s, 3 * s);
  ctx.fill();
  ctx.fillStyle = '#facc15';
  ctx.fillRect(x - 4.4 * s, y - 20.5 * s, 2.2 * s, 9.6 * s);
  ctx.fillRect(x - 1.1 * s, y - 20.5 * s, 2.2 * s, 9.6 * s);
  ctx.fillRect(x + 2.2 * s, y - 20.5 * s, 2.2 * s, 9.6 * s);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Animated Arms (Raised for Cards / Advantage!)
  const isCard = ref.signal === 'YELLOW' || ref.signal === 'RED';
  const isAdv = ref.signal === 'ADVANTAGE';
  ctx.strokeStyle = state.referee.appearance.skinTone;
  ctx.lineWidth = 2.6 * s;
  if (isAdv) {
    // Both arms outstretched forward (Advantage signal!)
    ctx.beginPath();
    ctx.moveTo(x - 6.5 * s, y - 18 * s);
    ctx.lineTo(x - 13 * s, y - 23 * s);
    ctx.moveTo(x + 6.5 * s, y - 18 * s);
    ctx.lineTo(x + 13 * s, y - 23 * s);
    ctx.stroke();
  } else if (isCard) {
    // Right arm raised high holding card!
    ctx.beginPath();
    ctx.moveTo(x + 6.5 * s, y - 18 * s);
    ctx.lineTo(x + 9.5 * s, y - 32 * s);
    ctx.stroke();
    ctx.fillStyle = ref.signal === 'YELLOW' ? '#facc15' : '#ef4444';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.1;
    ctx.fillRect(x + 7 * s, y - 39 * s, 6.2 * s, 8.8 * s);
    ctx.strokeRect(x + 7 * s, y - 39 * s, 6.2 * s, 8.8 * s);
  }

  // Referee Head + Anime Hair
  const hy = y - 27.5 * s;
  const hr = 7.4 * s;
  ctx.fillStyle = state.referee.appearance.skinTone;
  ctx.beginPath();
  ctx.arc(x, hy, hr, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Eyes
  const lookX = Math.cos(ref.facing) * 1.8 * s;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(x - 2.8 * s + lookX, hy - 0.2 * s, 1.8 * s, 2.2 * s);
  ctx.fillRect(x + 1.0 * s + lookX, hy - 0.2 * s, 1.8 * s, 2.2 * s);

  drawPitchAnimeHair(
    ctx,
    x,
    hy,
    hr,
    s,
    state.referee.appearance.hairStyle,
    state.referee.appearance.hairColor,
    '#94a3b8'
  );

  // Referee Signal Pill
  if (ref.signal !== 'NONE') {
    const labelMap: Record<string, { text: string; bg: string; fg: string }> = {
      WHISTLE: { text: 'APITO!', bg: '#0f172a', fg: '#f8fafc' },
      YELLOW: { text: '🟨 AMARELO', bg: '#facc15', fg: '#09090b' },
      RED: { text: '🟥 VERMELHO!', bg: '#ef4444', fg: '#ffffff' },
      ADVANTAGE: { text: '🙌 VANTAGEM!', bg: '#10b981', fg: '#ffffff' },
      PENALTY: { text: '⚠️ PÊNALTI!', bg: '#f59e0b', fg: '#09090b' },
      GOAL: { text: '⚽ GOL VÁLIDO!', bg: '#facc15', fg: '#09090b' },
      SUB_OK: { text: '🔄 SUBST. OK', bg: '#22c55e', fg: '#09090b' },
      OFFSIDE: { text: '🚩 IMPEDIMENTO', bg: '#f97316', fg: '#ffffff' },
    };
    const info = labelMap[ref.signal];
    if (info) {
      const bob = Math.sin(time * 9) * 1.5;
      ctx.font = '800 10.5px "Chakra Petch", sans-serif';
      const tw = ctx.measureText(info.text).width + 14;
      const py = hy - hr - 17 * s + bob;
      ctx.fillStyle = info.bg;
      ctx.beginPath();
      ctx.roundRect(x - tw / 2, py - 11, tw, 17, 6);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = info.fg;
      ctx.textAlign = 'center';
      ctx.fillText(info.text, x, py + 1);
    }
  }
}

function drawHDAssistantOfficial(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rawScale: number,
  shirt: string,
  trim: string,
  flagRaised: boolean,
  flagAngle: number,
  tag: string
) {
  const s = rawScale * 1.1;
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(x, y + 1.5 * s, 7.5 * s, 3.2 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#09090b';
  ctx.fillRect(x - 4.2 * s, y - 9 * s, 8.4 * s, 9 * s);

  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.roundRect(x - 5.8 * s, y - 18.5 * s, 11.6 * s, 10.5 * s, 2.8 * s);
  ctx.fill();
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  ctx.fillStyle = '#f5cba7';
  ctx.beginPath();
  ctx.arc(x, y - 24 * s, 6.0 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(x, y - 25.2 * s, 6.1 * s, Math.PI, Math.PI * 2);
  ctx.fill();

  if (tag === 'AUX') {
    const ang = flagRaised ? flagAngle : 0.85;
    const fx = x + Math.cos(ang) * 16 * s;
    const fy = y - 16 * s + Math.sin(ang) * 16 * s;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(x + 4.5 * s, y - 14.5 * s);
    ctx.lineTo(fx, fy);
    ctx.stroke();

    // Checkered Linesman Flag!
    ctx.fillStyle = flagRaised ? '#ef4444' : '#f97316';
    ctx.fillRect(fx - 4, fy - 4, 10, 7);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(fx - 4, fy - 4, 5, 3.5);
    ctx.fillRect(fx + 1, fy - 0.5, 5, 3.5);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(fx - 4, fy - 4, 10, 7);
  }
}

function drawPlaystationRadar(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: LiveMatchState,
  homeKit: ResolvedTeamKit,
  awayKit: ResolvedTeamKit,
  ballOwnerId: string | null,
  isActionCam = false
) {
  const rw = isActionCam ? 168 : 204;
  const rh = isActionCam ? 62 : 76;
  const rx = (w - rw) / 2;
  const ry = h - rh - 8;

  ctx.save();
  ctx.fillStyle = 'rgba(7, 13, 24, 0.82)';
  ctx.beginPath();
  ctx.roundRect(rx, ry, rw, rh, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Mini pitch lines
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(rx + rw / 2, ry + 4);
  ctx.lineTo(rx + rw / 2, ry + rh - 4);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(rx + rw / 2, ry + rh / 2, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeRect(rx + 4, ry + rh * 0.24, 22, rh * 0.52);
  ctx.strokeRect(rx + rw - 26, ry + rh * 0.24, 22, rh * 0.52);

  state.players.forEach((p) => {
    if (p.sentOff) return;
    const px = rx + 5 + (p.x / PITCH_W) * (rw - 10);
    const py = ry + 5 + (p.y / PITCH_H) * (rh - 10);
    const isOwner = p.playerId === ballOwnerId;
    const kit = p.teamSide === 'home' ? homeKit : awayKit;
    ctx.fillStyle = p.slotIndex === 0 ? kit.gkPrimary : kit.primary;
    ctx.beginPath();
    ctx.arc(px, py, isOwner ? 4.0 : p.slotIndex === 0 ? 3.7 : 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isOwner ? '#facc15' : p.slotIndex === 0 ? '#0f172a' : '#ffffff';
    ctx.lineWidth = isOwner ? 1.4 : 0.9;
    ctx.stroke();
  });

  const bx = rx + 5 + (state.ball.x / PITCH_W) * (rw - 10);
  const by = ry + 5 + (state.ball.y / PITCH_H) * (rh - 10);
  ctx.fillStyle = '#fef08a';
  ctx.shadowColor = '#facc15';
  ctx.shadowBlur = 5;
  ctx.beginPath();
  ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
