import { useEffect, useRef, useState } from 'react';

const OPTS = [
  ['auto', 'Auto', null],
  ['high', 'High', '4K materials · full effects'],
  ['mid', 'Balanced', '2K materials · lighter motion frames'],
  ['low', 'Performance', 'For older laptops and phones'],
];

export default function QualityMenu({ T }) {
  const [open, setOpen] = useState(false);
  const btn = useRef(null), menu = useRef(null);
  useEffect(() => {
    if (!open) return;
    const down = e => { if (!menu.current.contains(e.target) && !btn.current.contains(e.target)) setOpen(false); };
    const key = e => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', down); window.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down); window.removeEventListener('keydown', key); };
  }, [open]);
  const Q = T ? T.QUAL : { mode: 'auto', why: '' };
  const label = Q.mode === 'auto' ? 'Auto' : T.QNAME[Q.mode];
  const note = T && T.DEV.tier ? 'Now ' + T.QNAME[T.DEV.tier] + (Q.why === 'adapted' ? ' · adapted to this device' : ' · adapts to this device') : 'Adapts to this device';
  return (
    <div className="qwrap">
      <button ref={btn} className="tbtn icon" id="qBtn" aria-label="Graphics quality" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <svg viewBox="0 0 24 24"><path d="M4 7h9.2a2.5 2.5 0 0 1 4.6 0H20v2h-2.2a2.5 2.5 0 0 1-4.6 0H4zm0 8h2.2a2.5 2.5 0 0 1 4.6 0H20v2h-9.2a2.5 2.5 0 0 1-4.6 0H4z" /></svg>
        <span className="lbl" id="qLbl">{label}</span>
      </button>
      <div ref={menu} id="qMenu" role="menu" aria-label="Graphics quality" hidden={!open}>
        <div className="qh">Graphics quality</div>
        {OPTS.map(([q, name, small]) => (
          <button key={q} role="menuitemradio" data-q={q} className={Q.mode === q ? 'on' : undefined} aria-checked={Q.mode === q}
            onClick={e => { e.stopPropagation(); if (T) T.setQuality(q); setOpen(false); }}>
            <b>{name}</b><small id={q === 'auto' ? 'qAutoNote' : undefined}>{small || note}</small>
          </button>
        ))}
        <div className="qf">Same rooms, finishes and lighting in every mode.</div>
      </div>
    </div>
  );
}
