import type {BallEvent,Score} from "@krikbuzz/shared";
import {Icon} from "./Icon";
export const teamName=(team:string)=>team==="IND"?"India":"Australia";

function Flag({team}:{team:string}){
  return <svg className="flag" aria-hidden="true" viewBox="0 0 60 60">
    {team==="IND"?<>
      <path fill="#ff9632" d="M0 0h60v20H0z"/>
      <path fill="white" d="M0 20h60v20H0z"/>
      <path fill="#089247" d="M0 40h60v20H0z"/>
      <circle cx="30" cy="30" r="8" fill="none" stroke="#142995" strokeWidth="1.2"/>
      {Array.from({length:24},(_,i)=><path key={i} transform={`rotate(${15*i} 30 30)`} stroke="#142995" strokeWidth=".6" d="M30 30v8"/>)}
    </>:<>
      <path fill="#082682" d="M0 0h60v60H0z"/>
      <svg x="-5" y="1" width="36" height="27" viewBox="0 0 36 27">
        <path stroke="white" strokeWidth="6" d="M0 0l36 27M0 27 36 0"/>
        <path stroke="#ef2439" strokeWidth="2" d="M0 0l36 27M0 27 36 0"/>
        <path stroke="white" strokeWidth="9" d="M18 0v27M0 14h36"/>
        <path stroke="#ef2439" strokeWidth="5" d="M18 0v27M0 14h36"/>
      </svg>
      {[[17,41,1.1],[43,13,.55],[34,28,.55],[53,24,.55],[43,46,.6],[47,33,.32]].map(([x,y,s])=><path key={y} fill="white" transform={`translate(${x} ${y}) scale(${s})`} d="M0-8 2-3 6-5 4 0 8 2 3 3 4 8 0 5 -4 8 -3 3 -8 2 -4 0 -6-5 -2-3Z"/>)}
    </>}
  </svg>;
}
export const ballLabel=(b:BallEvent)=>b.wicket?"W":b.extraType==="wide"?"WD":b.extraType==="no-ball"?"NB":String(b.batterRuns);
export const ballClass=(b:BallEvent)=>b.wicket?"wicket":b.extraType?"extra":b.batterRuns===6?"six":b.batterRuns===4?"boundary":"";
export function ballOutcome(ball: BallEvent){
  if(ball.wicket) return "Wicket";
  if(ball.extraType==="wide") return "Wide";
  if(ball.extraType==="no-ball") return "No-ball";
  if(ball.batterRuns===6) return "Six";
  if(ball.batterRuns===4) return "Four";
  return "";
}

export function Scoreboard({score,balls,status}:{score:Score;balls:BallEvent[];status:string}){
  const recent=balls.filter(b=>b.innings===score.innings).slice(-8);
  const opponent=score.firstInnings?.team===score.bowling?score.firstInnings:null;
  return <section className="scoreboard" aria-label="Live scoreboard">
    <div className="stadium">
      <div className="match-meta"><span role={status==="Live"?"status":undefined} className={status==="Live"?"on-air":""}>{status}</span>T20 • Match {score.cycle} • Demo Stadium</div>
      <h1 className="sr-only">India vs Australia</h1>
      <div className="score-main" aria-live="polite" aria-atomic="true">
        <div className="team"><Flag team={score.batting}/><div>
          <div className="team-label">{teamName(score.batting)}{!score.closed&&<span aria-label="Batting" role="img"><Icon name="bat"/></span>}</div>
          <div className="score-digits">{score.runs}<span>/{score.wickets}</span></div>
          <div className="overs">{score.overs} ov</div>
        </div></div>
        <div className="versus">VS</div>
        <div className="team opponent"><Flag team={score.bowling}/><div>
          <div className="team-label">{teamName(score.bowling)}</div>
          <div className="other-score">{opponent?`${opponent.runs}/${opponent.wickets}`:"—"}</div>
          <div className="overs">{opponent?`${opponent.overs} overs`:"Yet to bat"}</div>
        </div></div>
      </div>
      <div className="chase">{score.result??(score.target!==null?
        `${teamName(score.batting)} need ${Math.max(0,score.target-score.runs)} runs from ${120-score.legalBalls} balls`:
        `1st innings • ${teamName(score.batting)} ${score.closed?"finished batting":"batting"}`)}</div>
    </div>
    <div className="progress-track" role="progressbar" aria-label="Innings progress" aria-valuemin={0} aria-valuemax={120} aria-valuenow={score.legalBalls}><div style={{width:`${score.legalBalls/120*100}%`}}/></div>
    <div className="score-footer">
      <div className="stats"><span>Run rate <b>{score.runRate.toFixed(2)}</b></span><span>Legal balls <b>{score.legalBalls}/120</b></span><span>{score.target!==null?"Target":"Wickets"} <b>{score.target??score.wickets}</b></span></div>
      <div className="recent">Recent balls <div className="ball-strip">{recent.length?recent.map(b=><span key={b.seq} className={`ball-chip ${ballClass(b)}`} title={b.commentary}>{ballLabel(b)}</span>):"Waiting for first ball"}</div></div>
    </div>
  </section>;
}
export function BattingTable({score}:{score:Score}){
  const rows=score.batters.filter(b=>b.runs||b.balls||b.out||b.name===score.striker||b.name===score.nonStriker);
  return <section className="panel"><div className="panel-head"><h2>Batting scorecard</h2><span className="small-label">{score.batting}</span></div><div className="table-wrap"><table><thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead><tbody>{rows.map(b=><tr key={b.name}><td><strong>{b.name}{!b.out&&b.name===score.striker&&!score.closed?" *":""}</strong><span className="player-state">{b.out?"Out":score.closed?"Not out":b.name===score.striker?"On strike":"Not out"}</span></td><td className="numeric strong">{b.runs}</td><td>{b.balls}</td><td>{b.fours}</td><td>{b.sixes}</td><td>{b.balls?(b.runs/b.balls*100).toFixed(1):"—"}</td></tr>)}</tbody></table></div><div className="bowler"><span>Bowler</span><strong>{score.bowler}</strong></div></section>;
}
