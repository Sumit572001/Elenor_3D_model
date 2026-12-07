import { tour, useTour } from '../tour/bridge.js';
import { openBooking } from '../tour/shell.js';

/* Shown when the 3D view cannot start (no WebGL 2), or with the engine's own notice (e.g. the web folder opened from disk). */
export default function NoGL() {
  useTour();
  const N = tour.api ? tour.api.NOGL : { show: false };
  return (
    <div id="nogl" hidden={!N.show}>
      <div>
        <h2>{N.title || 'Your browser can’t show the 3D tour'}</h2>
        {N.html
          ? <p dangerouslySetInnerHTML={{ __html: N.html }} />   /* the engine's own fixed wording, never visitor input */
          : <p>The virtual tour needs WebGL 2, which is available in current versions of Chrome, Edge, Safari and Firefox. Please open this page in an up-to-date browser, or book a private tour and we&rsquo;ll walk you through Nyati Elenor in person.</p>}
        <p style={{ marginTop: 18 }}><button className="cta" id="bookBtn2" onClick={() => openBooking()}>Book Your Private Tour</button></p>
      </div>
    </div>
  );
}
