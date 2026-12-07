import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { tour, useTour } from '../tour/bridge.js';
import { LOGO, PHONE, PHONE_HREF, bookingEndpoint, closeModals, shell } from '../tour/shell.js';

const RESIDENCES = ['3 BHK', '3.5 BHK', '4 BHK', '4.5 BHK', '4.5 BHK Grand', '5.5 BHK', '4.5 BHK Duplex', '6.5 BHK Duplex'];
const coarse = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const tomorrow = () => { const t = new Date(); t.setDate(t.getDate() + 1); return t.toISOString().slice(0, 10); };
const sendLabel = 'Request my private tour';

/* "Book your private tour": the request goes as JSON to the booking endpoint (the backend answers 201 {reference}).
   With no endpoint configured the form says plainly that nothing was sent and keeps what the visitor typed. */
export default function BookingModal() {
  useTour();
  const T = tour.api;
  const B = T ? T.BOOK : { open: shell.book, n: shell.bookN, sel: null, type: null, t0: 0, date: false };
  const types = T ? T.UNITS.map(u => u.name) : RESIDENCES;
  const u = T && B.sel ? T.INV.units[B.sel] : null;
  const selTxt = u ? `${u.cfg} · Tower ${u.tower} · ${T.ord(u.floor)} · Unit ${u.pos}` : null;

  const form = useRef(null), t0 = useRef(0);
  const [errs, setErrs] = useState({});
  const [msg, setMsg] = useState(null);        // { cls: 'warn' | 'err', body }
  const [done, setDone] = useState(null);      // { name, phone, ref }
  const [busy, setBusy] = useState(false);

  // each opening: a fresh message, the form (not the thank-you), and the residence on show
  useLayoutEffect(() => {
    if (!B.open) return;
    setMsg(null); setDone(null); setErrs({}); setBusy(false); t0.current = B.t0 || performance.now();
    const f = form.current; if (!f) return;
    f.residence.value = selTxt || B.type || 'Not sure yet';
    f.unit_id.value = u ? u.id : '';
  }, [B.n]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!B.open) return;
    const f = form.current;
    const id = setTimeout(() => {
      if (B.date) { const d = f.date; if (coarse()) d.scrollIntoView({ block: 'center' }); else d.focus(); }   // touch: no keyboard or date wheel popping up uninvited
      else if (!coarse()) f.name.focus();
    }, B.date ? 80 : 200);
    return () => clearTimeout(id);
  }, [B.n]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {   // Escape closes (the engine does this itself once it has loaded)
    if (!B.open || T) return;
    const k = e => { if (e.key === 'Escape') closeModals(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [B.open, T]);

  async function submit(e) {
    e.preventDefault();
    const f = e.currentTarget, phone = f.phone.value.replace(/\D/g, ''), bad = {};
    if (f.name.value.trim().length < 2) bad.name = 1;
    if (phone.length < 10) bad.phone = 1;
    if (f.email.value && !/^\S+@\S+\.\S+$/.test(f.email.value)) bad.email = 1;
    if (!f.consent.checked) bad.consent = 1;
    setErrs(bad); if (Object.keys(bad).length) return;
    const data = Object.fromEntries(new FormData(f).entries()); data.project = 'Nyati Elenor, Lulla Nagar'; data.source = '3D virtual tour';
    data.t = Math.round(performance.now() - t0.current); if (/^https?:/.test(location.protocol)) data.page = location.origin + location.pathname + location.hash;
    const su = T && data.unit_id && T.INV.units[data.unit_id];
    if (su) Object.assign(data, { tower: su.tower, floor: su.floor === 'D' ? 'Duplex level' : su.floor, unit: su.pos, configuration: su.cfg, brochure_page: su.page });
    const mention = su ? <> and mention <b>Unit {su.pos} · {T.ord(su.floor)} · Tower {su.tower}</b></> : null;
    const endpoint = bookingEndpoint();
    if (!endpoint) {
      setMsg({ cls: 'warn', body: <>Online requests are not connected on this version of the tour, so nothing has been sent. Please call <a href={PHONE_HREF}>{PHONE}</a>{mention}.</> });
      console.warn('booking: BOOKING_ENDPOINT is not configured; the request was not sent'); return;
    }
    setBusy(true); setMsg(null);
    let reply = null;
    try {
      const r = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      reply = await r.json().catch(() => null);
      if (r.status === 422 && reply && reply.fields) {   // the service checked the form and disagrees: show it on the fields, nothing was sent
        setBusy(false); setErrs(Object.fromEntries(Object.keys(reply.fields).map(k => [k, 1])));
        setMsg({ cls: 'err', body: Object.values(reply.fields).join('. ') + '.' }); return;
      }
      if (!r.ok) { const err = new Error(reply && reply.error ? reply.error : 'the booking service answered ' + r.status); err.shown = !!(reply && reply.error); throw err; }
    } catch (err) {
      console.error('booking:', err); setBusy(false);
      setMsg({ cls: 'err', body: err.shown ? err.message : <>We couldn’t send your request just now ({err.message}). Please try again, or call <a href={PHONE_HREF}>{PHONE}</a>.</> });
      return;
    }
    setBusy(false);
    setDone({ name: f.name.value.trim().split(' ')[0], phone: f.phone.value.trim(), ref: reply && reply.reference });
    f.reset();
  }

  const fc = (k, extra) => 'f' + (extra ? ' ' + extra : '') + (errs[k] ? ' err' : '');
  return (
    <div className={'modal' + (B.open ? ' open' : '')} id="bookModal" aria-hidden={!B.open} role="dialog" aria-labelledby="bookTitle"
      onClick={e => { if (e.target === e.currentTarget) closeModals(); }}>
      <div className="sheet book">
        <button className="x" data-close aria-label="Close" onClick={closeModals}>×</button>
        <div className="book-side">
          <img src={LOGO} alt="Nyati Elenor" />
          <h2>A private viewing, crafted around you</h2>
          <p>Walk the sample residence, the floating-gym clubhouse and the rooftop retreats with a relationship manager, at a time that suits you.</p>
          <div id="bookSel" className="book-sel" hidden={!u}>{u && <><small>Your selection</small><b>{T.unitTitle(u)}</b>{u.cfg} · {T.fmtSqft(u.plan.sqft)} sq.ft. carpet</>}</div>
          <div className="meta">Site · Nyati Elenor, Lulla Nagar,<br />South Pune 411040<br /><a href={PHONE_HREF}>{PHONE}</a> · <a href="https://www.nyatigroup.com" target="_blank" rel="noopener">nyatigroup.com</a><br />MahaRERA P52100078873</div>
        </div>
        <div className="book-main">
          <form id="bookForm" ref={form} noValidate hidden={!!done} onSubmit={submit}>
            <div className="kick">Book your private tour</div>
            <h3 id="bookTitle">Tell us when you'd like to visit</h3>
            <div className="grid">
              <div className={fc('name')}><label htmlFor="bfName">Full name</label><input id="bfName" name="name" autoComplete="name" required /><span className="em">Please enter your name</span></div>
              <div className={fc('phone')}><label htmlFor="bfPhone">Mobile number</label><input id="bfPhone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+91" required /><span className="em">Please enter a 10-digit mobile number</span></div>
              <div className={fc('email', 'full')}><label htmlFor="bfEmail">Email (optional)</label><input id="bfEmail" name="email" type="email" autoComplete="email" /><span className="em">Please check the email address</span></div>
              <div className={fc('residence')}><label htmlFor="bfUnit">Residence of interest</label>
                <select id="bfUnit" name="residence" defaultValue="Not sure yet">
                  <option>Not sure yet</option>
                  {selTxt && <option data-unit={u.id} value={selTxt}>{selTxt}</option>}
                  {types.map(n => <option key={n}>{n}</option>)}
                </select></div>
              <div className={fc('date')}><label htmlFor="bfDate">Preferred date</label><input id="bfDate" name="date" type="date" min={tomorrow()} /></div>
              <div className="f full"><label>Preferred time</label><div className="radios">
                <label><input type="radio" name="slot" value="Morning" defaultChecked /> Morning</label><label><input type="radio" name="slot" value="Afternoon" /> Afternoon</label><label><input type="radio" name="slot" value="Evening" /> Evening</label></div></div>
              <div className="f full"><label>Visit type</label><div className="radios">
                <label><input type="radio" name="visit" value="Site visit" defaultChecked /> Site visit</label><label><input type="radio" name="visit" value="Video walkthrough" /> Video walkthrough with an RM</label></div></div>
              <label className={'consent' + (errs.consent ? ' err' : '')}><input type="checkbox" name="consent" value="yes" /> I agree to be contacted by Nyati Group about Nyati Elenor by call, SMS, WhatsApp or email.</label>
              <input type="hidden" name="unit_id" id="bfUnitId" />
              <div className="hp" aria-hidden="true"><label>Leave this field empty<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
              <p id="bookMsg" className={'form-msg' + (msg ? ' ' + msg.cls : '')} role="alert" hidden={!msg}>{msg && msg.body}</p>
              <button className="submit" type="submit" disabled={busy}>{busy ? 'Sending…' : sendLabel}</button>
            </div>
          </form>
          <div id="bookDone" hidden={!done}>
            <div className="kick">Request received</div>
            <h3>Thank you, <span id="doneName">{done && done.name}</span>.</h3>
            <p>A relationship manager will call you on <b id="donePhone">{done && done.phone}</b> to confirm your private tour of Nyati Elenor.</p>
            <p id="doneRef" hidden={!(done && done.ref)}>Your reference: <b>{done && done.ref}</b></p>
            <p>Prefer to speak now? Call <a href={PHONE_HREF}>{PHONE}</a>.</p>
            <button className="submit" data-close type="button" onClick={closeModals}>Back to the tour</button>
          </div>
        </div>
      </div>
    </div>
  );
}
