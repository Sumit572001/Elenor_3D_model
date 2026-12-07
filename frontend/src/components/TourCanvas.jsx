import { memo, useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';

/* The 3D view: a React Three Fiber <Canvas>.

   R3F creates the WebGL2 context (a three.js WebGLRenderer), the canvas and the frame loop. The Elenor engine
   (src/engine) draws the towers, rooms, sky and every post-process pass through that same context, with its own
   shaders, so the tour looks exactly as it did. It runs inside R3F's loop through a useFrame subscriber with a
   positive priority, which tells R3F not to render its own (empty) three.js scene over it.

   The engine owns the canvas resolution: each frame it sizes the drawing buffer from the device's pixel ratio, the
   quality profile and its adaptive ladder (phones and tablets lighter, desktops sharper). R3F is given dpr 1 so its
   own resize never pushes the buffer above that. */

// the context the engine was written for: no MSAA or depth on the screen buffer (it renders into its own targets)
const GL = { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false };

// R3F writes position/size/overflow inline on its wrapper; cleared so the stylesheet places it (#glHost, and .fs #glHost in
// immersive mode, where the view runs under the header)
const NO_INLINE = { position: '', width: '', height: '', overflow: '' };

/* Frames on demand. While the view moves, refines its still or animates, the engine's frame() runs every display refresh.
   When a frame draws nothing and nothing is in motion, frame() says 'idle' and the loop drops to a slow tick (IDLE_MS): a
   finished picture costs no CPU, GPU or battery at 60-120 Hz any more. Input wakes it at once; anything else that changes the
   picture (materials or a sharper shader arriving, a booking-form action) is picked up on the next slow tick. */
const IDLE_MS = 100;
const WAKE = ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown', 'touchstart', 'touchmove', 'resize', 'focus'];

/** calls the engine's frame() once the engine has started (host.run): every refresh while busy, every IDLE_MS while idle */
function EngineLoop({ host }) {
  const invalidate = useThree(s => s.invalidate);
  useEffect(() => {
    const wake = () => { clearTimeout(host.idle); host.idle = 0; invalidate(); };
    host.wake = wake;
    for (const e of WAKE) window.addEventListener(e, wake, { passive: true, capture: true });
    document.addEventListener('visibilitychange', wake);
    if (host.frame) wake();
    return () => {
      for (const e of WAKE) window.removeEventListener(e, wake, { capture: true });
      document.removeEventListener('visibilitychange', wake);
      clearTimeout(host.idle); host.idle = 0; host.wake = null;
    };
  }, [host, invalidate]);
  useFrame(() => {
    const f = host.frame; if (!f) return;
    const r = f(performance.now());
    if (r === false) { host.frame = null; return; }   // ?still=N renders: the engine asks to stop after N frames
    if (r !== 'idle') invalidate();
    else if (!host.idle) host.idle = setTimeout(() => { host.idle = 0; invalidate(); }, IDLE_MS);
  }, 1);
  return null;
}

export default memo(function TourCanvas({ onReady }) {
  const host = useRef(null);
  if (!host.current) host.current = { frame: null, gl: null, renderer: null, idle: 0, wake: null, run(f) { this.frame = f; if (this.wake) this.wake(); } };
  return (
    <Canvas
      id="glHost"
      ref={el => { if (el) { el.id = 'gl'; el.setAttribute('aria-label', '3D view of Nyati Elenor. Drag to look around, scroll to zoom.'); } }}
      gl={GL}
      dpr={1}
      frameloop="demand"
      flat
      linear
      style={NO_INLINE}
      onCreated={({ gl }) => {
        const h = host.current;
        gl.resetState();   // three.js enables depth test and face culling when it starts; hand the engine WebGL's defaults
        h.renderer = gl; h.gl = gl.getContext();
        onReady(h);
      }}
    >
      <EngineLoop host={host.current} />
    </Canvas>
  );
}, () => true);
