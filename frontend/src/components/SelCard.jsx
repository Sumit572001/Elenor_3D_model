import { tour, useTour } from '../tour/bridge.js';

/* The chosen residence while its 3D tour is open; beside the cut-away model it lists the rooms to step into. */
export default function SelCard() {
  useTour();
  const T = tour.api, d = T.selCardData();
  return (
    <div id="selCard" hidden={!d} className={d && d.dh ? 'dh' : undefined}>
      <button id="selBack" onClick={() => T.selBack()}>{d ? d.back : '‹ Floor plan'}</button>
      <div className="sc-t"><b id="selTitle">{d && d.title}</b><span id="selMeta">{d && d.meta}</span></div>
      <nav id="selRooms" className="sc-rooms" aria-label="Rooms">
        {d && d.dh && (
          <>
            <div className="sc-rh">Step inside</div>
            {d.rooms.map((r, i) => (
              <button key={r.key} data-room={r.key} onClick={() => T.diveTo(r.key)}><span className="n">0{i + 1}</span><span>{r.name}</span><i>›</i></button>
            ))}
            <button className="sc-plan" data-plan="1" onClick={() => T.openCapMedia()}><span className="n">↗</span><span>Unit plan</span><i /></button>
          </>
        )}
      </nav>
      <button id="selEnq" className="sc-enq" onClick={() => T.openBooking()}>Enquire</button>
    </div>
  );
}
