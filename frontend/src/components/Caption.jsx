import { tour, useTour } from '../tour/bridge.js';

export default function Caption() {
  useTour();
  const T = tour.api;
  if (!T || !T.S.ready) {   // before the first view: the caption waits, empty, as it always has
    return (
      <section id="caption" aria-live="polite">
        <div className="cap-top"><span id="capKicker">The Towers</span><span id="capIdx">01 / 05</span></div>
        <h2 id="capTitle" /><p id="capLine" /><div id="capMeta" />
        <button id="capBtn">View rendition</button>
      </section>
    );
  }
  const c = T.captionData();
  // a new stop mounts a new caption (key), which replays its entrance animation
  return (
    <section id="caption" key={c.n} className="in" aria-live="polite">
      <div className="cap-top"><span id="capKicker">{c.kicker}</span><span id="capIdx">{c.idx}</span></div>
      <h2 id="capTitle">{c.title}</h2>
      <p id="capLine">{c.line}</p>
      <div id="capMeta">{c.meta}</div>
      <button id="capBtn" onClick={() => T.openCapMedia()}>{c.btn}</button>
    </section>
  );
}
