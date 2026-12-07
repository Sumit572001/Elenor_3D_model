import { Component, Suspense, lazy, memo } from 'react';
import { setTourApi, tour, useTour } from './tour/bridge.js';
import { LOGO } from './tour/shell.js';
import Header from './components/Header.jsx';
import Tools from './components/Tools.jsx';
import Caption from './components/Caption.jsx';
import ViewChips from './components/ViewChips.jsx';
import UnitRail from './components/UnitRail.jsx';
import SelCard from './components/SelCard.jsx';
import NoGL from './components/NoGL.jsx';
import Hint from './components/Hint.jsx';
import BookingModal from './components/BookingModal.jsx';
import MediaModal from './components/MediaModal.jsx';
import ResPanel from './components/residences/ResPanel.jsx';
import ResBar from './components/residences/ResBar.jsx';
import FloorRail from './components/residences/FloorRail.jsx';
import UnitCard from './components/residences/UnitCard.jsx';
// React Three Fiber and three.js are their own chunk (preloaded with the page): the header, poster and loader draw without them
const TourCanvas = lazy(() => import('./components/TourCanvas.jsx'));

function noGL() {   // the 3D view cannot start here: the poster, the booking form and the "needs WebGL 2" note stay
  const l = document.getElementById('loader'); if (l) l.classList.add('done');
  const n = document.getElementById('nogl'); if (n) n.hidden = false;
}

let started = false;
/** called by the R3F canvas once its WebGL2 context exists: load the engine (its own chunk, already downloading) and start it */
function startEngine(host) {
  if (started) return; started = true;
  import('virtual:elenor-engine')
    .then(m => { setTourApi(m.default); m.default.boot(host); })
    .catch(err => { console.error('the 3D engine could not be loaded', err); noGL(); });
}

/** a browser without WebGL 2: R3F cannot create its renderer and throws; the rest of the page carries on */
class GLBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err) { console.error('3D view unavailable:', err && err.message); noGL(); }
  render() { return this.state.failed ? null : this.props.children; }
}

/* Elements the engine moves or fills every frame (cross-fade, rendered picture, hotspots, progress, tooltips, loader).
   React draws them once and never again, so it never overwrites what the engine has placed. */
const Stage = memo(function Stage() {
  return (
    <>
      <GLBoundary><Suspense fallback={null}><TourCanvas onReady={startEngine} /></Suspense></GLBoundary>
      <canvas id="xfade" aria-hidden="true" />
      <div id="shot" aria-label="Rendered image of this view" />
      <div className="vignette" />
      <div id="hotspots" />
      <div id="progress" />
    </>
  );
}, () => true);

const Static = (render) => memo(render, () => true);
const Tip = Static(function Tip() { return <div id="resTip" aria-hidden="true" />; });
const Stats = Static(function Stats() { return <div id="stats" hidden />; });
const Tail = Static(function Tail() {
  return (
    <>
      <div id="legal">3D visualisation for representation only · MahaRERA P52100078873</div>
      <div id="fader" />
      <div id="hdChip" aria-hidden="true"><span><i /></span><b /></div>
      <div id="loader">
        <img className="lg" src={LOGO} alt="" />
        <div className="mt" />
        <div id="loadMsg">Preparing your tour…</div>
        <div id="loadBar"><i /></div>
        <div id="loadPct">0%</div>
      </div>
    </>
  );
});

export default function App() {
  useTour();
  const ready = !!tour.api;
  return (
    <>
      <Header />
      <main id="tour" aria-label="Interactive 3D virtual tour">
        {/* same order as the tour has always had: panels that share a z-index stack in this order */}
        <Stage />
        {ready && <UnitRail />}
        {ready && <ResPanel />}
        {ready && <SelCard />}
        <Tip />
        {ready && <ResBar />}
        {ready && <FloorRail />}
        {ready && <UnitCard />}
        <Tools />
        <Stats />
        <Caption />
        <ViewChips />
        <Hint />
        <Tail />
        <NoGL />
      </main>
      <BookingModal />
      <MediaModal />
    </>
  );
}
