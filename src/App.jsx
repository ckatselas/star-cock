import { useEffect, useRef, useState } from 'react';
import { createGame, W, H } from './engine.js';
import { initAudio, setMuted, music, suspendAudio, resumeAudio } from './audio.js';

const KEYS = {
  ArrowLeft: 'left', a: 'left', A: 'left',
  ArrowRight: 'right', d: 'right', D: 'right',
  ' ': 'flap', ArrowUp: 'flap', w: 'flap', W: 'flap', Enter: 'flap',
};

export default function App() {
  const canvasRef = useRef(null);
  const screenRef = useRef(null);
  const gameRef = useRef(null);
  const [muted, setMutedState] = useState(false);

  useEffect(() => {
    const game = createGame();
    gameRef.current = game;
    if (location.search.includes('debug')) window.__game = game;
    const ctx = canvasRef.current.getContext('2d');
    let raf = 0;
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      game.update(dt);
      game.draw(ctx);
      raf = requestAnimationFrame(loop);
    };
    const fontReady = document.fonts ? document.fonts.load('8px "Press Start 2P"') : Promise.resolve();
    fontReady.catch(() => {}).finally(() => { last = performance.now(); raf = requestAnimationFrame(loop); });

    const down = (e) => {
      const k = KEYS[e.key];
      if (!k) return;
      e.preventDefault();
      if (e.repeat) return;
      wake();
      game.press(k, true);
    };
    const up = (e) => { const k = KEYS[e.key]; if (k) game.press(k, false); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);

    // fit canvas to available space, keeping crisp pixels
    const fit = () => {
      const el = screenRef.current;
      if (!el) return;
      const scale = Math.min(el.clientWidth / W, el.clientHeight / H);
      canvasRef.current.style.width = `${Math.floor(W * scale)}px`;
      canvasRef.current.style.height = `${Math.floor(H * scale)}px`;
    };
    const ro = new ResizeObserver(fit);
    ro.observe(screenRef.current);
    fit();

    // stop sound and pause the game when the app is backgrounded / screen locked
    const onHide = () => { suspendAudio(); game.pause(); };
    const onVisibility = () => { if (document.hidden) onHide(); else resumeAudio(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onHide);

    const blockGesture = (e) => e.preventDefault();
    document.addEventListener('gesturestart', blockGesture);
    document.addEventListener('touchmove', blockGesture, { passive: false });

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('gesturestart', blockGesture);
      document.removeEventListener('touchmove', blockGesture);
      ro.disconnect();
      music.stop();
    };
  }, []);

  const firstTouch = useRef(true);
  function wake() {
    initAudio();
    if (firstTouch.current) {
      firstTouch.current = false;
      const g = gameRef.current;
      // first interaction on the title: kick off the theme tune
      if (g && g.s.mode === 'title') music.start();
    }
  }

  const bind = (btn) => ({
    onPointerDown: (e) => {
      e.preventDefault();
      wake();
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      gameRef.current?.press(btn, true);
    },
    onPointerUp: () => gameRef.current?.press(btn, false),
    onPointerCancel: () => gameRef.current?.press(btn, false),
    onLostPointerCapture: () => gameRef.current?.press(btn, false),
    onContextMenu: (e) => e.preventDefault(),
  });

  const toggleMute = (e) => {
    e.preventDefault();
    wake();
    const m = !muted;
    setMuted(m);
    setMutedState(m);
  };

  return (
    <div className="app">
      <div className="screen" ref={screenRef}>
        <canvas ref={canvasRef} width={W} height={H} {...bind('flap')} />
        <button className="mute" onPointerDown={toggleMute} aria-label="Toggle sound">
          {muted ? 'SND OFF' : 'SND ON'}
        </button>
      </div>
      <div className="controls">
        <button className="pad-btn" {...bind('left')} aria-label="Left">◀</button>
        <button className="pad-btn flap" {...bind('flap')}>FLAP</button>
        <button className="pad-btn" {...bind('right')} aria-label="Right">▶</button>
      </div>
    </div>
  );
}
