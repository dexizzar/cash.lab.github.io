import { useState, useEffect, useRef, useCallback } from 'react';

// ==================== RUNNER CONSTANTS ====================
const CANVAS_W = 700;
const CANVAS_H = 260;
const GROUND_Y = 220;
const GRAVITY = 0.6;
const JUMP_FORCE = -11;
const GAME_SPEED_INIT = 4;
const SPAWN_INTERVAL = 90;
const CRASH_TRIGGER = 5; // every 5 coins → crash game

// ==================== DRAWING HELPERS ====================
const drawRocket = (ctx: CanvasRenderingContext2D, x: number, y: number, frame: number) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#a29bfe';
  ctx.beginPath();
  ctx.moveTo(0, -20); ctx.lineTo(12, 0); ctx.lineTo(8, 20); ctx.lineTo(-8, 20); ctx.lineTo(-12, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#00e5ff';
  ctx.beginPath(); ctx.arc(0, -4, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.arc(-1.5, -5.5, 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff5252';
  ctx.beginPath(); ctx.moveTo(-5, -20); ctx.lineTo(0, -30); ctx.lineTo(5, -20); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6c5ce7';
  ctx.beginPath(); ctx.moveTo(-8, 15); ctx.lineTo(-16, 24); ctx.lineTo(-6, 20); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(8, 15); ctx.lineTo(16, 24); ctx.lineTo(6, 20); ctx.closePath(); ctx.fill();
  const flicker = Math.sin(frame * 0.5) * 3;
  ctx.fillStyle = '#ffab40';
  ctx.beginPath(); ctx.moveTo(-5, 20); ctx.lineTo(0, 32 + flicker); ctx.lineTo(5, 20); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff5252';
  ctx.beginPath(); ctx.moveTo(-3, 20); ctx.lineTo(0, 26 + flicker * 0.5); ctx.lineTo(3, 20); ctx.closePath(); ctx.fill();
  ctx.restore();
};

const drawBitcoin = (ctx: CanvasRenderingContext2D, x: number, y: number, frame: number) => {
  ctx.save(); ctx.translate(x, y + Math.sin(frame * 0.08) * 2);
  ctx.shadowColor = '#f7931a'; ctx.shadowBlur = 8;
  ctx.fillStyle = '#f7931a';
  ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#ffc107'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 11px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('₿', 0.5, 0.5);
  ctx.restore();
};

const drawObstacle = (ctx: CanvasRenderingContext2D, x: number, y: number, h: number) => {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = '#3a3a52';
  ctx.beginPath();
  ctx.moveTo(-8, 0); ctx.lineTo(-12, -h * 0.4); ctx.lineTo(-4, -h * 0.7);
  ctx.lineTo(3, -h); ctx.lineTo(10, -h * 0.6); ctx.lineTo(14, -h * 0.3); ctx.lineTo(10, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2e2e44';
  ctx.beginPath(); ctx.moveTo(-4, -h * 0.3); ctx.lineTo(0, -h * 0.5); ctx.lineTo(5, -h * 0.25); ctx.closePath(); ctx.fill();
  ctx.restore();
};

interface Obstacle { x: number; h: number; type: 'rock' | 'coin'; coinY: number; collected: boolean; }
type Particle = { x: number; y: number; vx: number; vy: number; life: number; color: string };

// ==================== CRASH GAME COMPONENT ====================
function CrashGame({ balance, onFinish }: { balance: number; onFinish: (newBalance: number) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [bet, setBet] = useState(1);
  const [targetX, setTargetX] = useState(2.0);
  const [phase, setPhase] = useState<'betting' | 'flying' | 'crashed' | 'won'>('betting');
  const [currentX, setCurrentX] = useState(1.0);
  const [crashPoint, setCrashPoint] = useState(1.0);
  const animRef = useRef(0);
  const phaseRef = useRef(phase);
  const currentXRef = useRef(1.0);
  const crashPointRef = useRef(1.0);

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { currentXRef.current = currentX; }, [currentX]);
  useEffect(() => { crashPointRef.current = crashPoint; }, [crashPoint]);

  const startRound = () => {
    if (bet > balance || bet < 1) return;
    // Generate crash point: weighted towards lower values
    const r = Math.random();
    const cp = Math.max(1.05, 1 / (1 - r) * 0.97);
    setCrashPoint(parseFloat(cp.toFixed(2)));
    crashPointRef.current = cp;
    setCurrentX(1.0);
    currentXRef.current = 1.0;
    setPhase('flying');
  };

  const cashOut = () => {
    if (phaseRef.current !== 'flying') return;
    setPhase('won');
    const winnings = Math.floor(bet * currentXRef.current);
    setTimeout(() => onFinish(balance - bet + winnings), 2000);
  };

  // Canvas animation
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    let frame = 0;

    const loop = () => {
      frame++;
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

      // BG
      ctx.fillStyle = '#0a0a0f';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Stars
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      for (let i = 0; i < 40; i++) {
        const sx = (i * 73 + frame * 0.1) % CANVAS_W;
        const sy = (i * 41) % CANVAS_H;
        ctx.fillRect(sx, sy, 1, 1);
      }

      // Grid
      ctx.strokeStyle = 'rgba(255,255,255,0.03)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 10; i++) {
        const y = CANVAS_H - 30 - i * 22;
        ctx.beginPath(); ctx.moveTo(60, y); ctx.lineTo(CANVAS_W - 10, y); ctx.stroke();
      }

      const p = phaseRef.current;
      const cx = currentXRef.current;
      const cp = crashPointRef.current;

      if (p === 'betting') {
        // Show waiting state
        ctx.fillStyle = '#6c5ce7';
        ctx.font = 'bold 24px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🚀 CRASH', CANVAS_W / 2, 80);
        ctx.fillStyle = '#a29bfe';
        ctx.font = '13px Inter, sans-serif';
        ctx.fillText('Выберите ставку и множитель, затем нажмите «Старт»', CANVAS_W / 2, 110);
        ctx.fillStyle = '#3a3a52';
        ctx.font = '11px Inter, sans-serif';
        ctx.fillText('Ракета летит вверх — заберите выигрыш до крушения!', CANVAS_W / 2, 135);
      } else {
        // Draw trajectory
        const maxPts = 200;
        const pts: [number, number][] = [];
        const chartL = 70, chartR = CANVAS_W - 20, chartB = CANVAS_H - 30, chartT = 30;
        const maxX = Math.max(cx, 3);
        for (let i = 0; i <= maxPts; i++) {
          const t = i / maxPts;
          const val = 1 + t * (cx - 1);
          if (val > cx) break;
          const px = chartL + (t * (cx - 1) / (maxX - 1)) * (chartR - chartL);
          const py = chartB - ((val - 1) / (maxX - 1)) * (chartB - chartT);
          pts.push([px, py]);
        }

        // Line
        if (pts.length > 1) {
          ctx.strokeStyle = p === 'crashed' ? '#ff5252' : p === 'won' ? '#00e676' : '#6c5ce7';
          ctx.lineWidth = 3;
          ctx.shadowColor = ctx.strokeStyle;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.moveTo(pts[0][0], pts[0][1]);
          for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
          ctx.stroke();
          ctx.shadowBlur = 0;

          // Rocket at tip
          const tip = pts[pts.length - 1];
          if (p === 'flying') {
            drawRocket(ctx, tip[0], tip[1] - 15, frame);
          } else if (p === 'crashed') {
            // Explosion
            ctx.fillStyle = '#ff5252';
            for (let i = 0; i < 8; i++) {
              const a = (i / 8) * Math.PI * 2 + frame * 0.1;
              const r = 8 + Math.sin(frame * 0.3 + i) * 5;
              ctx.fillRect(tip[0] + Math.cos(a) * r, tip[1] + Math.sin(a) * r - 15, 3, 3);
            }
          }
        }

        // Multiplier display
        ctx.textAlign = 'center';
        if (p === 'crashed') {
          ctx.fillStyle = '#ff5252';
          ctx.font = 'bold 36px JetBrains Mono, monospace';
          ctx.fillText(`${cp.toFixed(2)}x`, CANVAS_W / 2, 60);
          ctx.fillStyle = '#ff5252';
          ctx.font = '14px Inter, sans-serif';
          ctx.fillText('КРУШЕНИЕ!', CANVAS_W / 2, 85);
        } else if (p === 'won') {
          ctx.fillStyle = '#00e676';
          ctx.font = 'bold 36px JetBrains Mono, monospace';
          ctx.fillText(`${cx.toFixed(2)}x`, CANVAS_W / 2, 60);
          ctx.font = '14px Inter, sans-serif';
          ctx.fillText(`Выигрыш: ₿ ${Math.floor(bet * cx)}!`, CANVAS_W / 2, 85);
        } else {
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 42px JetBrains Mono, monospace';
          ctx.fillText(`${cx.toFixed(2)}x`, CANVAS_W / 2, 60);
        }

        // Y axis labels
        ctx.fillStyle = '#3a3a52';
        ctx.font = '10px JetBrains Mono, monospace';
        ctx.textAlign = 'right';
        for (let i = 0; i < 6; i++) {
          const val = 1 + i * ((maxX - 1) / 5);
          const y = chartB - (i / 5) * (chartB - chartT);
          ctx.fillText(`${val.toFixed(1)}x`, chartL - 5, y + 3);
        }
      }

      animRef.current = requestAnimationFrame(loop);
    };

    animRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animRef.current);
  }, []);

  // Flying logic
  useEffect(() => {
    if (phase !== 'flying') return;
    const iv = setInterval(() => {
      setCurrentX(prev => {
        const next = parseFloat((prev + 0.02 + prev * 0.003).toFixed(2));
        if (next >= crashPoint) {
          setPhase('crashed');
          setTimeout(() => onFinish(balance - bet), 2000);
          return crashPoint;
        }
        return next;
      });
    }, 50);
    return () => clearInterval(iv);
  }, [phase, crashPoint, balance, bet, onFinish]);

  return (
    <div className="w-full max-w-lg mx-auto mt-4 mb-2">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[10px] text-gray-600 uppercase tracking-wider">Бонус-раунд • Crash</span>
        <span className="text-xs font-mono text-[#f7931a]">₿ {balance}</span>
      </div>
      <div className="rounded-xl border border-white/5 overflow-hidden">
        <canvas ref={canvasRef} width={CANVAS_W} height={CANVAS_H} className="w-full bg-[#0a0a0f]" />
      </div>

      {/* Controls */}
      {phase === 'betting' && (
        <div className="mt-3 space-y-3">
          <div className="flex gap-3">
            {/* Bet */}
            <div className="flex-1">
              <label className="block text-[10px] text-gray-500 uppercase mb-1">Ставка ₿</label>
              <div className="flex items-center gap-1">
                <button onClick={() => setBet(Math.max(1, bet - 1))} className="h-9 w-9 rounded-lg bg-white/5 text-gray-400 hover:bg-white/10 transition text-lg">−</button>
                <input type="number" value={bet} onChange={e => setBet(Math.max(1, Math.min(balance, parseInt(e.target.value) || 0)))}
                  className="flex-1 h-9 rounded-lg border border-white/5 bg-white/[0.03] text-center text-white font-mono text-sm focus:outline-none focus:border-[#6c5ce7]/50" />
                <button onClick={() => setBet(Math.min(balance, bet + 1))} className="h-9 w-9 rounded-lg bg-white/5 text-gray-400 hover:bg-white/10 transition text-lg">+</button>
              </div>
              <div className="flex gap-1 mt-1">
                {[1, 2, 5, Math.floor(balance / 2), balance].filter((v, i, a) => v > 0 && a.indexOf(v) === i).map(v => (
                  <button key={v} onClick={() => setBet(v)} className="text-[9px] px-2 py-0.5 rounded bg-white/5 text-gray-500 hover:bg-white/10 hover:text-gray-300 transition">{v === balance ? 'ALL' : v}</button>
                ))}
              </div>
            </div>
            {/* Target */}
            <div className="flex-1">
              <label className="block text-[10px] text-gray-500 uppercase mb-1">Авто-вывод</label>
              <div className="flex items-center gap-1">
                <button onClick={() => setTargetX(Math.max(1.1, parseFloat((targetX - 0.5).toFixed(1))))} className="h-9 w-9 rounded-lg bg-white/5 text-gray-400 hover:bg-white/10 transition text-lg">−</button>
                <input type="number" step="0.1" value={targetX} onChange={e => setTargetX(Math.max(1.1, parseFloat(e.target.value) || 1.1))}
                  className="flex-1 h-9 rounded-lg border border-white/5 bg-white/[0.03] text-center text-white font-mono text-sm focus:outline-none focus:border-[#6c5ce7]/50" />
                <button onClick={() => setTargetX(parseFloat((targetX + 0.5).toFixed(1)))} className="h-9 w-9 rounded-lg bg-white/5 text-gray-400 hover:bg-white/10 transition text-lg">+</button>
              </div>
              <div className="flex gap-1 mt-1">
                {[1.5, 2, 3, 5, 10].map(v => (
                  <button key={v} onClick={() => setTargetX(v)} className="text-[9px] px-2 py-0.5 rounded bg-white/5 text-gray-500 hover:bg-white/10 hover:text-gray-300 transition">{v}x</button>
                ))}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={startRound} disabled={bet > balance || bet < 1}
              className="flex-1 py-2.5 rounded-lg bg-gradient-to-r from-[#6c5ce7] to-[#a29bfe] text-sm font-bold text-white hover:brightness-110 disabled:opacity-30 transition">
              🚀 Старт
            </button>
            <button onClick={() => onFinish(balance)}
              className="px-4 py-2.5 rounded-lg border border-white/10 text-xs text-gray-400 hover:bg-white/5 transition">
              Пропустить
            </button>
          </div>
          <p className="text-[10px] text-gray-600 text-center">Потенциальный выигрыш: ₿ {Math.floor(bet * targetX)}</p>
        </div>
      )}

      {phase === 'flying' && (
        <div className="mt-3">
          <button onClick={cashOut} className="w-full py-3 rounded-lg bg-gradient-to-r from-[#00e676] to-[#00c853] text-sm font-bold text-white hover:brightness-110 transition animate-pulse">
            💰 Забрать ₿ {Math.floor(bet * currentX)} ({currentX.toFixed(2)}x)
          </button>
        </div>
      )}

      {(phase === 'crashed' || phase === 'won') && (
        <div className="mt-3 text-center">
          <p className={`text-sm font-semibold ${phase === 'won' ? 'text-[#00e676]' : 'text-[#ff5252]'}`}>
            {phase === 'won' ? `🎉 Вы забрали ₿ ${Math.floor(bet * currentX)}!` : `💥 Крушение на ${crashPoint.toFixed(2)}x — потеряно ₿ ${bet}`}
          </p>
          <p className="text-[10px] text-gray-600 mt-1">Возврат к раннеру через 2 сек...</p>
        </div>
      )}
    </div>
  );
}

// ==================== MAIN MINIGAME COMPONENT ====================
export default function MiniGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef({
    rocketY: GROUND_Y - 20,
    velocityY: 0,
    isJumping: false,
    obstacles: [] as Obstacle[],
    frame: 0,
    score: 0,
    totalScore: 0,
    lastCrashAt: 0,
    gameOver: false,
    speed: GAME_SPEED_INIT,
    spawnTimer: 0,
    started: false,
    particles: [] as Particle[],
  });
  const animRef = useRef(0);
  const [, setTick] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [showCrash, setShowCrash] = useState(false);
  const [crashBalance, setCrashBalance] = useState(0);

  const jump = useCallback(() => {
    const g = gameRef.current;
    if (g.gameOver) {
      g.rocketY = GROUND_Y - 20;
      g.velocityY = 0;
      g.isJumping = false;
      g.obstacles = [];
      g.frame = 0;
      g.score = 0; // reset balance on death
      g.totalScore = 0;
      g.lastCrashAt = 0;
      g.gameOver = false;
      g.speed = GAME_SPEED_INIT;
      g.spawnTimer = 0;
      g.particles = [];
      setGameOver(false);
      setTick(t => t + 1);
      return;
    }
    if (!g.started) {
      g.started = true;
      setTick(t => t + 1);
    }
    if (!g.isJumping) {
      g.velocityY = JUMP_FORCE;
      g.isJumping = true;
    }
  }, []);

  // Check if crash game should trigger
  const checkCrashTrigger = useCallback(() => {
    const g = gameRef.current;
    const scoreSinceLast = g.score - g.lastCrashAt;
    if (scoreSinceLast >= CRASH_TRIGGER && g.score > 0 && !g.gameOver) {
      g.lastCrashAt = g.score;
      setCrashBalance(g.score);
      setShowCrash(true);
      // Pause runner
      cancelAnimationFrame(animRef.current);
    }
  }, []);

  const handleCrashFinish = useCallback((newBalance: number) => {
    const g = gameRef.current;
    const bal = Math.max(0, newBalance);
    g.score = bal;
    g.totalScore = bal;
    g.lastCrashAt = bal; // reset crash progress
    setShowCrash(false);
    setCrashBalance(0);
    setTick(t => t + 1);
  }, []);

  useEffect(() => {
    if (showCrash) return; // don't run canvas when crash is active

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;

    const handleKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); jump(); }
    };
    window.addEventListener('keydown', handleKey);

    const loop = () => {
      const g = gameRef.current;
      g.frame++;
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

      // Stars
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      for (let i = 0; i < 30; i++) {
        ctx.fillRect((i * 97 + g.frame * (0.2 + (i % 3) * 0.1)) % CANVAS_W, (i * 31) % (GROUND_Y - 10), 1, 1);
      }

      // Ground
      ctx.strokeStyle = '#2e2e44'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, GROUND_Y); ctx.lineTo(CANVAS_W, GROUND_Y); ctx.stroke();
      ctx.fillStyle = '#242436';
      for (let i = 0; i < 20; i++) {
        ctx.fillRect(((i * 35 - g.frame * g.speed) % CANVAS_W + CANVAS_W) % CANVAS_W, GROUND_Y + 3, 2, 1);
      }

      if (!g.started) {
        drawRocket(ctx, 60, GROUND_Y - 20, g.frame);
        ctx.fillStyle = '#6c5ce7'; ctx.font = '12px Inter, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('Нажмите SPACE или тапните для старта', CANVAS_W / 2, GROUND_Y + 25);
        ctx.fillStyle = '#3a3a52'; ctx.font = '10px Inter, sans-serif';
        ctx.fillText('Собирайте ₿ и уклоняйтесь от астероидов', CANVAS_W / 2, GROUND_Y + 42);
        animRef.current = requestAnimationFrame(loop);
        return;
      }

      if (!g.gameOver) {
        g.velocityY += GRAVITY;
        g.rocketY += g.velocityY;
        if (g.rocketY >= GROUND_Y - 20) { g.rocketY = GROUND_Y - 20; g.velocityY = 0; g.isJumping = false; }
        g.speed = GAME_SPEED_INIT + g.frame * 0.002;

        g.spawnTimer++;
        if (g.spawnTimer >= SPAWN_INTERVAL / (g.speed / GAME_SPEED_INIT)) {
          g.spawnTimer = 0;
          if (Math.random() < 0.4) {
            g.obstacles.push({ x: CANVAS_W + 20, h: 0, type: 'coin', coinY: GROUND_Y - 20 - Math.random() * 80, collected: false });
          } else {
            g.obstacles.push({ x: CANVAS_W + 20, h: 20 + Math.random() * 30, type: 'rock', coinY: 0, collected: false });
          }
        }

        g.obstacles.forEach(ob => { ob.x -= g.speed; });
        g.obstacles = g.obstacles.filter(ob => ob.x > -30);

        const rocketBox = { x: 48, y: g.rocketY - 25, w: 24, h: 50 };
        for (const ob of g.obstacles) {
          if (ob.type === 'rock') {
            const obBox = { x: ob.x - 12, y: GROUND_Y - ob.h, w: 26, h: ob.h };
            if (rocketBox.x < obBox.x + obBox.w && rocketBox.x + rocketBox.w > obBox.x && rocketBox.y + rocketBox.h > obBox.y) {
              g.gameOver = true; setGameOver(true);
              for (let i = 0; i < 12; i++) g.particles.push({ x: 60, y: g.rocketY, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6, life: 30 + Math.random() * 20, color: ['#ff5252', '#ffab40', '#a29bfe'][Math.floor(Math.random() * 3)] });
            }
          } else if (ob.type === 'coin' && !ob.collected) {
            if (Math.sqrt((60 - ob.x) ** 2 + (g.rocketY - ob.coinY) ** 2) < 22) {
              ob.collected = true; g.score++; g.totalScore = g.score;
              setTick(t => t + 1);
              for (let i = 0; i < 6; i++) g.particles.push({ x: ob.x, y: ob.coinY, vx: (Math.random() - 0.5) * 4, vy: (Math.random() - 0.5) * 4, life: 15 + Math.random() * 10, color: '#f7931a' });
              // Check crash trigger after collecting
              checkCrashTrigger();
            }
          }
        }
      }

      for (const ob of g.obstacles) {
        if (ob.type === 'rock') drawObstacle(ctx, ob.x, GROUND_Y, ob.h);
        else if (ob.type === 'coin' && !ob.collected) drawBitcoin(ctx, ob.x, ob.coinY, g.frame);
      }

      g.particles = g.particles.filter(p => p.life > 0);
      for (const p of g.particles) { p.x += p.vx; p.y += p.vy; p.life--; ctx.globalAlpha = p.life / 40; ctx.fillStyle = p.color; ctx.fillRect(p.x - 2, p.y - 2, 4, 4); }
      ctx.globalAlpha = 1;

      if (!g.gameOver) drawRocket(ctx, 60, g.rocketY, g.frame);

      // Score top-left
      ctx.fillStyle = '#f7931a'; ctx.font = 'bold 14px JetBrains Mono, monospace'; ctx.textAlign = 'left';
      ctx.fillText(`₿ ${g.score}`, 10, 20);

      // Vertical progress bar on right side (crash meter)
      if (g.started && !g.gameOver) {
        const sinceLastCrash = g.score - g.lastCrashAt;
        const progress = Math.min(1, sinceLastCrash / CRASH_TRIGGER);
        const barX = CANVAS_W - 16;
        const barW = 8;
        const barTop = 10;
        const barBottom = GROUND_Y - 10;
        const barH = barBottom - barTop;
        const fillH = barH * progress;

        // Background
        ctx.fillStyle = '#1a1a27';
        ctx.beginPath();
        ctx.roundRect(barX - 1, barTop - 1, barW + 2, barH + 2, 4);
        ctx.fill();

        // Gradient fill (bottom=blue, top=red)
        if (fillH > 0) {
          const grad = ctx.createLinearGradient(0, barBottom, 0, barBottom - fillH);
          grad.addColorStop(0, '#6c5ce7');
          grad.addColorStop(0.5, '#a855f7');
          grad.addColorStop(0.8, '#ff5252');
          grad.addColorStop(1, '#ff1744');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.roundRect(barX, barBottom - fillH, barW, fillH, 3);
          ctx.fill();

          // Fire particles at the top of the bar
          if (progress > 0.3) {
            for (let i = 0; i < 3; i++) {
              const fx = barX + barW / 2 + (Math.random() - 0.5) * 10;
              const fy = barBottom - fillH - Math.random() * 8;
              const fs = 1.5 + Math.random() * 2;
              ctx.globalAlpha = 0.4 + Math.random() * 0.4;
              ctx.fillStyle = Math.random() > 0.5 ? '#ffab40' : '#ff5252';
              ctx.beginPath(); ctx.arc(fx, fy, fs, 0, Math.PI * 2); ctx.fill();
            }
            ctx.globalAlpha = 1;
          }

          // Glow
          ctx.shadowColor = progress > 0.7 ? '#ff5252' : '#6c5ce7';
          ctx.shadowBlur = 6;
          ctx.fillStyle = 'transparent';
          ctx.fillRect(barX, barBottom - fillH, barW, 1);
          ctx.shadowBlur = 0;
        }

        // Segments
        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        ctx.lineWidth = 1;
        for (let i = 1; i < CRASH_TRIGGER; i++) {
          const y = barBottom - (i / CRASH_TRIGGER) * barH;
          ctx.beginPath(); ctx.moveTo(barX, y); ctx.lineTo(barX + barW, y); ctx.stroke();
        }
      }

      if (g.gameOver) {
        ctx.fillStyle = 'rgba(10, 10, 15, 0.7)'; ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.fillStyle = '#ff5252'; ctx.font = 'bold 22px Inter, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('💥 Крушение!', CANVAS_W / 2, GROUND_Y / 2 - 15);
        ctx.fillStyle = '#ff8a80'; ctx.font = '13px Inter, sans-serif';
        ctx.fillText(`Баланс потерян`, CANVAS_W / 2, GROUND_Y / 2 + 10);
        ctx.fillStyle = '#a29bfe'; ctx.font = '11px Inter, sans-serif';
        ctx.fillText('Нажмите для рестарта', CANVAS_W / 2, GROUND_Y / 2 + 32);
      }

      animRef.current = requestAnimationFrame(loop);
    };

    animRef.current = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(animRef.current); window.removeEventListener('keydown', handleKey); };
  }, [jump, showCrash, checkCrashTrigger]);

  if (showCrash) {
    return <CrashGame balance={crashBalance} onFinish={handleCrashFinish} />;
  }

  return (
    <div className="w-full max-w-lg mx-auto mt-4 mb-2">
      <div className="mb-2">
        <span className="text-[10px] text-gray-600 uppercase tracking-wider">Мини-игра</span>
      </div>
      <div
        className={`rounded-xl border overflow-hidden cursor-pointer ${gameOver ? 'border-[#ff5252]/30' : 'border-white/5'}`}
        onClick={jump}
        onTouchStart={e => { e.preventDefault(); jump(); }}
      >
        <canvas ref={canvasRef} width={CANVAS_W} height={CANVAS_H} className="w-full h-auto bg-[#0a0a0f]" style={{ touchAction: 'none' }} />
      </div>
    </div>
  );
}
