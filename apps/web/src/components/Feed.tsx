import {useState} from "react";
import type {BallEvent,InningsSummary,Score} from "@krikbuzz/shared";
import {ballClass,ballLabel,ballOutcome,BattingTable} from "./Scoreboard";
import {Icon} from "./Icon";

export function Feed({score,balls,summaries,ai}:{score:Score|null;balls:BallEvent[];summaries:InningsSummary[];ai:boolean}){
  const [card,setCard]=useState(false);
  const [filter,setFilter]=useState("All balls");
  const deliveries=balls.slice(-50).reverse().filter(b=>filter==="All balls"||
    (filter==="Wickets"?b.wicket:["boundary","six"].includes(ballClass(b))));
  return <>
    <section className="panel feed" id="feed">
      <div className="feed-tabs">
        <button aria-pressed={!card} onClick={()=>setCard(false)}><Icon name="live"/>Commentary</button>
        <button aria-pressed={card} disabled={!score} onClick={()=>setCard(true)}><Icon name="table"/>Scorecard</button>
        {!card&&<select aria-label="Filter recent deliveries" value={filter} onChange={e=>setFilter(e.target.value)}>
          <option>All balls</option><option>Boundaries</option><option>Wickets</option>
        </select>}
      </div>
      {card&&score?<BattingTable score={score}/>:!deliveries.length?
        <p className="empty">{balls.length?"No matching deliveries in the last 50 balls.":"The first delivery is on its way."}</p>:
        <div className="feed-list" key={filter}>{deliveries.map(b=>
          <article key={b.seq} className="delivery">
            <strong className="delivery-number">{b.over-1}.{b.ball}</strong>
            <span className={`ball-chip ${ballClass(b)}`} aria-hidden={!!ballOutcome(b)}>{ballLabel(b)}</span>
            <div className="delivery-body">
              <div className="delivery-name">
                {ballOutcome(b)&&<strong className={`outcome ${ballClass(b)}`}>{ballOutcome(b)}</strong>}
                {b.bowler} <span>to</span> {b.striker}
              </div>
              <p>{b.commentary}{b.commentarySource==="ai"&&<small> · AI</small>}</p>
            </div>
            <span className="delivery-meta" title={`Innings ${b.innings} • #${b.seq}`}>{b.score.batting} {b.score.runs}/{b.score.wickets}</span>
          </article>)}</div>}
      {ai&&!card&&<p className="fineprint">AI commentary enabled</p>}
    </section>
    {!!summaries.length&&<section className="panel"><div className="panel-head"><h2>Innings highlights</h2><span className="soft-tag">{summaries[0].source==="ai"?"AI summary":"Summary"}</span></div><p className="muted mb-3">Innings {summaries[0].innings}</p><ul className="highlights">{summaries[0].highlights.map(h=><li key={h}>{h}</li>)}</ul></section>}
  </>;
}
