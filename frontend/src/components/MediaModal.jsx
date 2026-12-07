import { tour, useTour } from '../tour/bridge.js';
import { closeModals } from '../tour/shell.js';

/* Brochure plans and architectural renditions, full size. */
export default function MediaModal() {
  useTour();
  const T = tour.api, M = T ? T.MEDIA : { open: false };
  return (
    <div className={'modal' + (M.open ? ' open' : '')} id="mediaModal" aria-hidden={!M.open} role="dialog" aria-labelledby="mediaTitle"
      onClick={e => { if (e.target === e.currentTarget) closeModals(); }}>
      <div className="sheet media">
        <button className="x" data-close aria-label="Close" onClick={closeModals}>×</button>
        <img id="mediaImg" alt="" src={M.src || undefined} />
        <div className="media-cap">
          <h3 id="mediaTitle">{M.title}</h3>
          <div id="mediaCap">{M.cap}</div>
          <div id="mediaExtra">
            {M.rows && <table><tbody>{M.rows.map(([k, v]) => <tr key={k}><td>{k}</td><td>{v}</td></tr>)}</tbody></table>}
            {M.links && <div className="fp">See also: {M.links.map(l => <button key={l.img} className="lnk" data-img={l.img} data-t={l.title} onClick={() => T.mediaShow(l.img, l.title)}>{l.title}</button>)}</div>}
          </div>
          <p className="disc">Images are architectural renditions and plans from the Nyati Elenor brochure. Furniture and finishes are indicative; dimensions are approximate.</p>
          <p className="disc">Surroundings: roads and building outlines © OpenStreetMap contributors (ODbL), placed on the real map of Lulla Nagar. Neighbouring buildings are shown as plain massing; their heights are indicative. Trees: Poly Haven models (CC0).</p>
        </div>
      </div>
    </div>
  );
}
