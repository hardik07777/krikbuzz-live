import type {BallEvent,Score} from "@krikbuzz/shared";
export const teamName=(team:string)=>team==="IND"?"India":"Australia";
export function Crest({team}:{team:string}){return <span className={`crest ${team.toLowerCase()}`} aria-label={teamName(team)}>{team}</span>;}
export const ballLabel=(b:BallEvent)=>b.wicket?"W":b.extraType==="wide"?"WD":b.extraType==="no-ball"?"NB":String(b.batterRuns);
export const ballClass=(b:BallEvent)=>b.wicket?"wicket":b.extraType?"extra":b.batterRuns>=4?"boundary":"";
export function Scoreboard({score,balls}:{score:Score;balls:BallEvent[]}){
  const recent=balls.filter(b=>b.innings===score.innings).slice(-8);
  const opponent=score.firstInnings?.team===score.bowling?score.firstInnings:null;
  return <section className="scoreboard" aria-label="Live scoreboard">
    <div className="score-top"><div><span className="eyebrow">T20 · SIMULATED MATCH</span><h1>India <span>vs</span> Australia</h1><p>Demo Stadium · Match {score.cycle} · Innings {score.inningsInCycle} of 2</p></div><span className="format-tag">20 OVERS</span></div>
    <div className="score-main" aria-live="polite" aria-atomic="true">
      <div className="score-team batting"><Crest team={score.batting}/><div><span className="team-label">{teamName(score.batting)} {score.closed?"":"· Batting"}</span><div className="score-digits">{score.runs}<span>/{score.wickets}</span></div><span className="muted">{score.overs} / 20 ov</span></div></div>
      <div className="versus">VS</div>
      <div className="score-team opponent"><Crest team={score.bowling}/><div><span className="team-label">{teamName(score.bowling)}</span><div className="opponent-score">{opponent?`${opponent.runs}/${opponent.wickets}`:"—"}</div><span className="muted">{opponent?`${opponent.overs} ov`:"Yet to bat"}</span></div></div>
    </div>
    <div className="score-stats"><div><span>Current run rate</span><strong>{score.runRate.toFixed(2)}</strong></div><div><span>Legal balls</span><strong>{score.legalBalls}<small>/120</small></strong></div><div><span>{score.target!==null?"Target":"Wickets lost"}</span><strong>{score.target??score.wickets}</strong></div></div>
    <div className="progress-track" role="progressbar" aria-label="Innings progress" aria-valuemin={0} aria-valuemax={120} aria-valuenow={score.legalBalls}><div style={{width:`${score.legalBalls/120*100}%`}}/></div>
    {score.target!==null&&!score.closed&&<p className="chase">{teamName(score.batting)} need <b>{Math.max(0,score.target-score.runs)} runs</b> from {120-score.legalBalls} legal balls.</p>}
    {score.result&&<p className="chase">{score.result}</p>}
    <div className="recent"><span>Recent balls</span><div className="ball-strip">{recent.length?recent.map(b=><span key={b.seq} className={`ball-chip ${ballClass(b)}`} title={b.commentary}>{ballLabel(b)}</span>):<span className="muted">Waiting for first ball</span>}</div></div>
  </section>;
}
export function BattingTable({score}:{score:Score}){
  const rows=score.batters.filter(b=>b.runs||b.balls||b.out||b.name===score.striker||b.name===score.nonStriker);
  return <section className="panel"><div className="panel-head"><h2>Batting scorecard</h2><span className="small-label">{score.batting}</span></div><div className="table-wrap"><table><thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead><tbody>{rows.map(b=><tr key={b.name}><td><strong>{b.name}{!b.out&&b.name===score.striker&&!score.closed?" *":""}</strong><span className="player-state">{b.out?"Out":score.closed?"Not out":b.name===score.striker?"On strike":"Not out"}</span></td><td className="numeric strong">{b.runs}</td><td>{b.balls}</td><td>{b.fours}</td><td>{b.sixes}</td><td>{b.balls?(b.runs/b.balls*100).toFixed(1):"—"}</td></tr>)}</tbody></table></div><div className="bowler"><span>Bowler</span><strong>{score.bowler}</strong></div></section>;
}
