import { tour, useTour } from '../tour/bridge.js';
import { LOGO, openBooking } from '../tour/shell.js';

export default function Header() {
  useTour();
  const T = tour.api;
  const res = T ? T.RES.open || T.S.mode === 'int' : false;
  const ext = T ? T.S.mode === 'ext' && !T.RES.open : true;
  const go = m => T && T.setMode(m);
  return (
    <header className="hdr">
      <a className="brand" href="#" aria-label="Nyati Elenor, Lulla Nagar"><img src={LOGO} alt="Nyati Elenor · Lulla Nagar" /></a>
      <nav className="modes" aria-label="Tour sections">
        <button data-mode="ext" className={ext ? 'on' : undefined} onClick={() => go('ext')}>The Towers</button>
        <button data-mode="res" className={res ? 'on' : undefined} onClick={() => go('res')}>Residences</button>
      </nav>
      <div className="hdr-r">
        <div className="rera">MahaRERA Registration<b>P52100078873</b></div>
        <button className="cta" id="bookBtn" onClick={() => openBooking()}>
          <span className="long">Book Your Private Tour</span><span className="short">Book a Tour</span>
        </button>
      </div>
    </header>
  );
}
