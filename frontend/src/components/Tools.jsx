import { useRef } from 'react';
import { tour, useTour } from '../tour/bridge.js';
import QualityMenu from './QualityMenu.jsx';

const TODS = [['day', 'Day'], ['dusk', 'Dusk'], ['night', 'Night']];
const FS_ON = <svg viewBox="0 0 24 24"><path d="M3 3h7v2H5v5H3zm11 0h7v7h-2V5h-5zM3 14h2v5h5v2H3zm16 0h2v7h-7v-2h5z" /></svg>;
const FS_OFF = <svg viewBox="0 0 24 24"><path d="M8 3h2v7H3V8h5zm6 0h2v5h5v2h-7zM3 14h7v7H8v-5H3zm11 0h7v2h-5v5h-2z" /></svg>;
const canFS = typeof document !== 'undefined' && !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);

function RenderSwitch({ T }) {
  const RV = T ? T.RV : { avail: false, on: false, busy: false };
  return (
    <div className={'seg' + (RV.busy ? ' busy' : '')} id="rview" role="group" aria-label="3D view or rendered image" hidden={!RV.avail}>
      <button data-rv="0" className={!RV.on ? 'on' : undefined} aria-pressed={!RV.on} title="The interactive 3D model" onClick={() => T && T.setShot(false)}>3D View</button>
      <button data-rv="1" className={RV.on ? 'on' : undefined} aria-pressed={RV.on} title="A single high-resolution rendered image of this view" onClick={() => T && T.setShot(true)}>Render</button>
    </div>
  );
}

function TimeOfDay({ T }) {
  const refs = useRef([]);
  const cur = T ? T.S.tod : 'dusk';
  const pick = i => {
    if (!T) return;
    // phones show only the current time of day: a tap on it moves on to the next one
    const solo = refs.current.every((x, j) => j === i || !x || !x.offsetWidth);
    T.setTod(TODS[solo ? (i + 1) % TODS.length : i][0]);
  };
  return (
    <div className="seg" id="tod" role="group" aria-label="Time of day" title="Time of day">
      {TODS.map(([k, label], i) => (
        <button key={k} ref={el => { refs.current[i] = el; }} data-tod={k} className={cur === k ? 'on' : undefined} aria-pressed={cur === k} onClick={() => pick(i)}>{label}</button>
      ))}
    </div>
  );
}

export default function Tools() {
  useTour();
  const T = tour.api;
  const auto = !!(T && T.S.auto), imm = !!(T && T.S.immersive);
  return (
    <div id="tools">
      <RenderSwitch T={T} />
      <TimeOfDay T={T} />
      <button className={'tbtn' + (auto ? ' on' : '')} id="autoBtn" aria-label="Play guided tour" onClick={() => T && T.toggleAuto()}>
        <svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z" /></svg><span className="lbl">{auto ? 'Pause' : 'Play tour'}</span>
      </button>
      <QualityMenu T={T} />
      <button className={'tbtn icon' + (imm ? ' on' : '')} id="fsBtn" onClick={() => T && T.toggleFS()}
        aria-label={imm ? 'Exit full screen' : canFS ? 'Full screen' : 'Immersive view'} title={imm ? 'Exit full screen (F)' : 'Full screen (F)'}>
        {imm ? FS_OFF : FS_ON}
      </button>
    </div>
  );
}
