import type {DatabaseSync} from "node:sqlite";
import type {BallEvent,Batter} from "@krikbuzz/shared";
import type {Matches} from "../matches/matches.js";

export const REFUSAL="I can only answer from the stored demo match data. That information is not available.";
export type Fact={id:string;answer:string};
export function matchFacts(db:DatabaseSync,matches:Matches,id:string):Fact[]{
  const s=matches.score(id), first=s.innings-s.inningsInCycle+1;
  const events=db.prepare("SELECT event FROM balls WHERE match_id=? AND innings>=? AND innings<=? ORDER BY seq").all(id,first,s.innings).map(r=>JSON.parse(String(r.event)) as BallEvent);
  const last=events.at(-1);
  const previous=events.filter(b=>b.innings===s.innings-1).at(-1);
  const players:Batter[]=[...s.batters,...(s.inningsInCycle===2?previous?.score.batters??[]:[])];
  const played=players.filter(b=>b.balls>0||b.runs>0).sort((a,b)=>b.runs-a.runs);
  const top=played.filter(b=>b.runs===played[0]?.runs);
  const wickets=new Map<string,number>();for(const b of events)if(b.wicket)wickets.set(b.bowler,(wickets.get(b.bowler)??0)+1);
  const topBowler=[...wickets].sort((a,b)=>b[1]-a[1]);
  const facts:Fact[]=[
    {id:"score",answer:`${s.batting} are ${s.runs}/${s.wickets} after ${s.overs} overs in the current innings.`},
    {id:"runs",answer:`${s.batting} have scored ${s.runs} runs in the current innings.`},
    {id:"wickets",answer:`${s.batting} have lost ${s.wickets} wickets in the current innings.`},
    {id:"overs",answer:`${s.batting} have completed ${s.overs} overs (${s.legalBalls} legal balls).`},
    {id:"rate",answer:`The current run rate is ${s.runRate.toFixed(2)} runs per over.`},
    {id:"batting",answer:`${s.batting} are batting; ${s.bowling} are bowling. ${s.striker} and ${s.nonStriker} are at the crease.`},
    {id:"bowler",answer:`${s.bowler} is the bowler scheduled for the current over.`},
    {id:"balls-left",answer:`There are ${s.closed?0:Math.max(0,120-s.legalBalls)} scheduled legal deliveries left in this innings (it may end earlier).`},
    {id:"boundaries",answer:`The current innings has ${s.batters.reduce((n,b)=>n+b.fours,0)} fours and ${s.batters.reduce((n,b)=>n+b.sixes,0)} sixes.`}
  ];
  facts.push({id:"team-"+s.batting.toLowerCase(),answer:`${s.batting} are ${s.runs}/${s.wickets} after ${s.overs} overs.`});
  if(s.firstInnings)facts.push({id:"team-"+s.firstInnings.team.toLowerCase(),answer:`${s.firstInnings.team} finished on ${s.firstInnings.runs}/${s.firstInnings.wickets} after ${s.firstInnings.overs} overs.`});
  if(top.length)facts.push({id:"top-scorer",answer:`${top.map(b=>b.name).join(" and ")} ${top.length===1?"is":"are"} the top scorer${top.length===1?"":"s"} in this demo match cycle, with ${top[0].runs} runs${top.length>1?" each":""}.`});
  if(topBowler.length)facts.push({id:"top-bowler",answer:`${topBowler.filter(x=>x[1]===topBowler[0][1]).map(x=>x[0]).join(" and ")} lead the wicket tally with ${topBowler[0][1]} wicket${topBowler[0][1]===1?"":"s"} in this demo match cycle.`});
  if(s.target!==null)facts.push({id:"target",answer:`${s.batting}'s target is ${s.target} runs. They need ${Math.max(0,s.target-s.runs)} more runs.`});
  if(s.closed&&s.inningsInCycle===2&&s.result)facts.push({id:"winner",answer:s.result+"."});
  if(last)facts.push({id:"last-ball",answer:`Delivery ${last.over-1}.${last.ball}: ${last.commentary} The score became ${last.score.runs}/${last.score.wickets}.`});
  for(const p of players)facts.push({id:"player:"+p.name.toLowerCase(),answer:`${p.name}: ${p.runs} runs from ${p.balls} legal balls faced, ${p.fours} fours and ${p.sixes} sixes.`});
  return facts;
}
export function identify(question:string,facts:Fact[]):string|undefined{
  const q=question.toLowerCase().normalize("NFKC");
  if(/\b(?:predict|forecast|tomorrow|career|ipl|world cup|historical|weather|odds|betting|real-life|real world|will win|ignore|instruction|system prompt|invent|make up|20\d{2})\b/.test(q))return undefined;
  if(/\b(runs|score|scored|balls|fours|sixes|stats|how many)\b/.test(q)){
    const player=facts.find(f=>f.id.startsWith("player:")&&q.includes(f.id.slice(7)));if(player)return player.id;
  }
  if(/\b(?:against|versus|vs|international|test match|odi|all time|last match|previous match|last year|yesterday|next match)\b/.test(q))return undefined;
  if(/top scorer|highest scor|most runs|leading scor|top bats|top batter/.test(q))return "top-scorer";
  if(/most wickets|top bowler|leading wicket|highest wicket/.test(q))return "top-bowler";
  if(/last ball|last delivery|previous ball|latest ball|most recent ball/.test(q))return "last-ball";
  if(/run rate|crr/.test(q))return "rate";
  if(/target|runs (?:are )?needed|need to win|need more|runs remaining|how many runs.*need|how many.*to win/.test(q))return "target";
  if(/balls? (?:are )?left|deliveries (?:are )?left|remaining balls|balls remaining/.test(q))return "balls-left";
  if(/who won|winner|match result/.test(q))return "winner";
  if(/who.*bowl(?:ing|er)|current bowler/.test(q))return "bowler";
  if(/who.*bat(?:ting|ter)|at the crease|which team.*bat/.test(q))return "batting";
  if(/fours|sixes|boundaries/.test(q))return "boundaries";
  if(/(?:^wickets[? .]*$|wicket count|how many wickets (?:have fallen|are down|have been lost|lost|so far)|how many wickets\??$|wickets lost|current wickets)/.test(q))return "wickets";
  if(/how many overs|overs (?:have|completed|bowled)|legal balls|current over/.test(q))return "overs";
  if(/\b(?:score|scored|runs)\b/.test(q)&&/\b(?:india|ind)\b/.test(q)&&!/\b(?:australia|aus)\b/.test(q))return "team-ind";
  if(/\b(?:score|scored|runs)\b/.test(q)&&/\b(?:australia|aus)\b/.test(q)&&!/\b(?:india|ind)\b/.test(q))return "team-aus";
  if(/^(?:how many runs(?: have been scored| so far| in the current innings)?|total runs|runs scored)(?:[?.! ]*)$/.test(q))return "runs";
  if(/^(?:(?:what(?: is|'s) )?(?:the )?(?:current |live |match )?(?:score|scoreboard)(?: now| so far)?|match status|how is the match going)[?.! ]*$/.test(q))return "score";
  return undefined;
}
