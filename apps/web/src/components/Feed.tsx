import type {BallEvent,InningsSummary} from "@krikbuzz/shared";
import {ballClass,ballLabel} from "./Scoreboard";
export function Feed({balls,summaries,ai}:{balls:BallEvent[];summaries:InningsSummary[];ai:boolean}){
  return <>
    <section className="panel feed" id="feed"><div className="panel-head"><div><h2>Ball-by-ball</h2><p className="muted">Live commentary · newest first</p></div><span className="soft-tag">{ai?"AI enabled":"Match data"}</span></div>
      {!balls.length?<p className="empty">The first delivery is on its way.</p>:<div className="feed-list">{[...balls].reverse().slice(0,50).map((b,i)=><article key={b.seq} className={`delivery ${i===0?"latest":""}`}><div className="delivery-number"><strong>{b.over-1}.{b.ball}</strong><span>#{b.seq}</span></div><span className={`ball-chip ${ballClass(b)}`}>{ballLabel(b)}</span><div className="delivery-body"><div className="delivery-name">{b.bowler} <span>to</span> {b.striker}</div><p>{b.commentary}</p><span className="delivery-meta">{b.score.batting} {b.score.runs}/{b.score.wickets} · Inn {b.innings}{b.commentarySource==="ai"?" · AI":""}</span></div></article>)}</div>}
    </section>
    {!!summaries.length&&<section className="panel"><div className="panel-head"><h2>Innings highlights</h2><span className="soft-tag">{summaries[0].source==="ai"?"AI summary":"Summary"}</span></div><p className="muted mb-3">Innings {summaries[0].innings}</p><ul className="highlights">{summaries[0].highlights.map(h=><li key={h}>{h}</li>)}</ul></section>}
  </>;
}
