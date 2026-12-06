'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import {
  Rocket,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Sun,
  Moon,
  Play,
  RotateCcw,
  Trophy,
  Zap,
} from 'lucide-react';

interface Bullet { x: number; y: number; }
interface Enemy { x: number; y: number; hp: number; speed: number; kind: 'scout' | 'heavy'; }

const W = 560;
const H = 340;

export default function SpaceImpactPage() {
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [wave, setWave] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [autoFire, setAutoFire] = useState(true);
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [isDark, setIsDark] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const keysRef = useRef<Record<string, boolean>>({});
  const stateRef = useRef({
    shipX: 50,
    shipY: H / 2,
    bullets: [] as Bullet[],
    enemies: [] as Enemy[],
    lastShot: 0,
    lastSpawn: 0,
    score: 0,
    lives: 3,
    wave: 1,
    highScore: 0,
  });

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
    try {
      const saved = localStorage.getItem('space_impact_best');
      if (saved) {
        const val = Number(saved) || 0;
        setHighScore(val);
        stateRef.current.highScore = val;
      }
    } catch {}
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('theme', next ? 'dark' : 'light');
    } catch {}
  };

  const resetGame = useCallback(() => {
    stateRef.current = {
      shipX: 50,
      shipY: H / 2,
      bullets: [],
      enemies: [],
      lastShot: 0,
      lastSpawn: 0,
      score: 0,
      lives: 3,
      wave: 1,
      highScore: stateRef.current.highScore,
    };
    setScore(0);
    setLives(3);
    setWave(1);
    setGameOver(false);
    setIsPlaying(true);
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => { keysRef.current[e.key.toLowerCase()] = true; };
    const up = (e: KeyboardEvent) => { keysRef.current[e.key.toLowerCase()] = false; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useEffect(() => {
    if (!isPlaying || gameOver) return;
    let raf = 0;

    const loop = (now: number) => {
      const s = stateRef.current;
      const k = keysRef.current;
      const spd = 4.2;

      if (k['arrowup'] || k['w']) s.shipY = Math.max(20, s.shipY - spd);
      if (k['arrowdown'] || k['s']) s.shipY = Math.min(H - 20, s.shipY + spd);
      if (k['arrowleft'] || k['a']) s.shipX = Math.max(20, s.shipX - spd);
      if (k['arrowright'] || k['d']) s.shipX = Math.min(W - 60, s.shipX + spd);

      if ((autoFire || k[' ']) && now - s.lastShot > 180) {
        s.bullets.push({ x: s.shipX + 22, y: s.shipY });
        s.lastShot = now;
      }

      const spawnInterval = Math.max(400, 1200 - s.wave * 90);
      if (now - s.lastSpawn > spawnInterval) {
        const heavy = Math.random() < 0.25;
        s.enemies.push({
          x: W + 20,
          y: 25 + Math.random() * (H - 50),
          hp: heavy ? 2 : 1,
          speed: (heavy ? 1.8 : 2.8) + s.wave * 0.25,
          kind: heavy ? 'heavy' : 'scout',
        });
        s.lastSpawn = now;
      }

      s.bullets = s.bullets.map((b) => ({ ...b, x: b.x + 8 })).filter((b) => b.x < W + 10);

      for (const e of s.enemies) e.x -= e.speed;

      // Bullet vs Enemy
      const nextEnemies: Enemy[] = [];
      for (const e of s.enemies) {
        let hit = false;
        s.bullets = s.bullets.filter((b) => {
          if (!hit && Math.abs(b.x - e.x) < 16 && Math.abs(b.y - e.y) < 16) {
            e.hp -= 1;
            hit = true;
            return false;
          }
          return true;
        });

        if (e.hp <= 0) {
          s.score += e.kind === 'heavy' ? 30 : 10;
          setScore(s.score);
          const nextWave = Math.floor(s.score / 150) + 1;
          if (nextWave !== s.wave) {
            s.wave = nextWave;
            setWave(nextWave);
          }
          if (s.score > s.highScore) {
            s.highScore = s.score;
            setHighScore(s.score);
            try { localStorage.setItem('space_impact_best', String(s.score)); } catch {}
          }
          continue;
        }

        // Ship collision
        if (Math.abs(e.x - s.shipX) < 20 && Math.abs(e.y - s.shipY) < 16) {
          s.lives -= 1;
          setLives(s.lives);
          if (s.lives <= 0) {
            setGameOver(true);
            setIsPlaying(false);
            return;
          }
          continue;
        }

        if (e.x > -20) nextEnemies.push(e);
      }
      s.enemies = nextEnemies;

      // Draw
      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#8fac0f';
        ctx.fillRect(0, 0, W, H);

        // Ship (retro pixel style)
        ctx.fillStyle = '#0f380f';
        ctx.fillRect(s.shipX - 14, s.shipY - 6, 22, 12);
        ctx.fillRect(s.shipX + 8, s.shipY - 2, 10, 4);
        ctx.fillRect(s.shipX - 18, s.shipY - 10, 6, 20);

        // Bullets
        ctx.fillStyle = '#0f380f';
        for (const b of s.bullets) ctx.fillRect(b.x, b.y - 2, 10, 4);

        // Enemies
        for (const e of s.enemies) {
          ctx.fillStyle = e.kind === 'heavy' ? '#0f380f' : '#1f4d1f';
          const sz = e.kind === 'heavy' ? 22 : 14;
          ctx.fillRect(e.x - sz / 2, e.y - sz / 2, sz, sz);
        }
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, gameOver, autoFire]);

  return (
    <div className="fixed inset-0 z-[90] w-full h-[100dvh] overflow-hidden flex flex-col bg-[#F3F5F8] dark:bg-[#0B0F17] text-[#0F172A] dark:text-slate-100 transition-colors">
      <header className="h-[52px] shrink-0 bg-white dark:bg-[#111827] border-b border-[#E5E7EB] dark:border-slate-800 px-3 sm:px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link href="/games" className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 text-[12px] font-semibold shrink-0">
            <ChevronLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Back to Arcade</span>
            <span className="sm:hidden">Arcade</span>
          </Link>
          <div className="min-w-0">
            <div className="text-[14px] font-bold truncate flex items-center gap-1.5">
              <Rocket className="w-4 h-4 text-emerald-500 shrink-0" />
              Space Impact Retro (Nokia 3310)
            </div>
            <div className="text-[11px] text-[#94A3B8] truncate">
              Wave {wave} • Lives: {'❤️'.repeat(Math.max(0, lives))} • Arrow/WASD Move • 100% Offline
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-xs font-mono font-bold">
            <span className="text-emerald-600 dark:text-emerald-400">Score: {score}</span>
            <span className="text-slate-400">•</span>
            <span className="text-amber-500">Best: {highScore}</span>
          </div>
          <button type="button" onClick={resetGame} className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer">
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Restart</span>
          </button>
          <button type="button" onClick={toggleTheme} className="p-2 rounded-lg bg-[#F8FAFC] dark:bg-slate-800 border border-[#CBD5E1] dark:border-slate-700 cursor-pointer">
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <aside className={`hidden md:flex flex-col shrink-0 bg-white dark:bg-[#111827] border-r border-[#E5E7EB] dark:border-slate-800 transition-all duration-200 ${railCollapsed ? 'w-[52px]' : 'w-[252px]'}`}>
          <div className="p-2.5 border-b border-[#E5E7EB] dark:border-slate-800 flex items-center justify-between">
            {!railCollapsed && <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1.5">Flight Deck</span>}
            <button type="button" onClick={() => setRailCollapsed((v) => !v)} className="p-1.5 rounded-lg hover:bg-[#F8FAFC] dark:hover:bg-slate-800 text-slate-500 ml-auto cursor-pointer">
              {railCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>
          {!railCollapsed && (
            <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
              <label className="p-2.5 rounded-lg bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E5E7EB] dark:border-slate-700 flex items-center justify-between cursor-pointer font-semibold">
                <span className="flex items-center gap-1.5"><Zap className="w-3.5 h-3.5 text-amber-500" /> Auto-Fire Laser</span>
                <input type="checkbox" checked={autoFire} onChange={(e) => setAutoFire(e.target.checked)} className="accent-emerald-600" />
              </label>
              <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E5E7EB] dark:border-slate-700 space-y-1">
                <div className="text-[11px] font-bold uppercase text-slate-400 flex items-center gap-1"><Trophy className="w-3.5 h-3.5 text-amber-500" /> Best Score</div>
                <div className="text-lg font-black font-mono text-emerald-600">{highScore}</div>
              </div>
              <div className="p-3 rounded-xl bg-[#EFF6FF] dark:bg-blue-600/10 border border-[#2563EB]/20 text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
                <div><strong>Arrow Keys / WASD</strong>: Fly</div>
                <div><strong>Space</strong>: Manual Fire</div>
              </div>
            </div>
          )}
        </aside>

        <main className="flex-1 flex flex-col items-center justify-center p-4 overflow-y-auto select-none">
          <div className="p-4 rounded-[2rem] bg-[#1d3f66] border-[10px] border-[#294c77] shadow-2xl relative max-w-full">
            <div className="bg-[#8fac0f] border-8 border-[#2b3310] rounded-xl overflow-hidden relative">
              <canvas ref={canvasRef} width={W} height={H} className="max-w-full h-auto block" />
              {(!isPlaying || gameOver) && (
                <div className="absolute inset-0 bg-[#0f380f]/80 flex flex-col items-center justify-center gap-3 text-[#8fac0f] p-4 text-center">
                  <div className="text-xl font-black font-mono">{gameOver ? 'GAME OVER' : 'SPACE IMPACT'}</div>
                  {gameOver && <div className="text-xs font-mono">FINAL SCORE: {score}</div>}
                  <button type="button" onClick={resetGame} className="px-5 py-2 rounded-xl bg-[#8fac0f] text-[#0f380f] font-black text-xs flex items-center gap-1.5 cursor-pointer">
                    <Play className="w-4 h-4 fill-current" /> {gameOver ? 'PLAY AGAIN' : 'LAUNCH MISSION'}
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex md:hidden items-center gap-3 mt-4">
            <button type="button" onTouchStart={() => (keysRef.current['arrowup'] = true)} onTouchEnd={() => (keysRef.current['arrowup'] = false)} onMouseDown={() => (keysRef.current['arrowup'] = true)} onMouseUp={() => (keysRef.current['arrowup'] = false)} className="p-3 rounded-xl bg-white dark:bg-slate-800 border"><ChevronUp className="w-5 h-5" /></button>
            <button type="button" onTouchStart={() => (keysRef.current['arrowdown'] = true)} onTouchEnd={() => (keysRef.current['arrowdown'] = false)} onMouseDown={() => (keysRef.current['arrowdown'] = true)} onMouseUp={() => (keysRef.current['arrowdown'] = false)} className="p-3 rounded-xl bg-white dark:bg-slate-800 border"><ChevronDown className="w-5 h-5" /></button>
          </div>
        </main>
      </div>
    </div>
  );
}

// Copyright (c) 2026 Isuru Sameera (https://adins.lk)
