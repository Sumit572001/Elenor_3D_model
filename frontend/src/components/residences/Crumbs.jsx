import { Fragment } from 'react';

/* Master plan / Towers › Tower A › 12th floor › Unit 04 — each step but the last goes back to it. */
export default function Crumbs({ T, first }) {
  const R = T.RES, items = [<button key="m" data-go="master" onClick={() => T.resCrumb('master')}>{first}</button>];
  if (R.tower) items.push(<button key="t" data-go="tower" onClick={() => T.resCrumb('tower')}>Tower {R.tower}</button>);
  if (R.floor != null) items.push(<button key="f" data-go="floor" onClick={() => T.resCrumb('floor')}>{T.ord(R.floor)}</button>);
  if (R.unit) items.push(<span key="u">Unit {T.INV.units[R.unit].pos}</span>);
  return items.map((el, i) => <Fragment key={i}>{i > 0 && <i>›</i>}{el}</Fragment>);
}
