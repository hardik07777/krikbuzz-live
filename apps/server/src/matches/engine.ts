import type { BallEvent, Batter, Score, PredictionBucket } from "@krikbuzz/shared";

const lineups: Record<string, string[]> = {
  IND: ["Aarav Sharma","Vihaan Patel","Kabir Rao","Ishaan Verma","Arjun Mehta","Rohan Singh","Advik Nair","Dev Kumar","Neil Joshi","Reyansh Shah","Yash Das"],
  AUS: ["Liam Carter","Noah Brooks","Jack Wilson","Oliver Hayes","Henry Scott","Leo Mitchell","Ethan Clarke","Max Reed","Oscar Taylor","Hugo King","Finn Cooper"]
};
export const OVERS = 20;
export type Delivery = { batterRuns: number; extraType: "wide" | "no-ball" | null; extraRuns: number; wicket: boolean };
export interface State {
  seq:number; cycle:number; innings:number; inningsInCycle:1|2; batting:string; bowling:string;
  runs:number; wickets:number; legalBalls:number; startedOver:number; overRuns:number;
  strikerIndex:number; nonStrikerIndex:number; nextBatter:number; batters:Batter[];
  firstInnings:Score["firstInnings"]; target:number|null; closed:boolean; result:string|null;
}

function fresh(seq=0, cycle=1, innings=1, inningsInCycle:1|2=1, firstInnings:Score["firstInnings"]=null): State {
  const batting = inningsInCycle===1 ? "IND" : "AUS", bowling = batting === "IND" ? "AUS" : "IND";
  return { seq,cycle,innings,inningsInCycle,batting,bowling,runs:0,wickets:0,legalBalls:0,startedOver:0,overRuns:0,
    strikerIndex:0,nonStrikerIndex:1,nextBatter:2,batters:lineups[batting].map(name=>({name,runs:0,balls:0,fours:0,sixes:0,out:false})),
    firstInnings,target:firstInnings ? firstInnings.runs+1:null,closed:false,result:null };
}
export const initialState = () => fresh();
const overNumber = (s:State) => Math.floor(s.legalBalls/6)+1;
export const oversText = (legalBalls:number) => `${Math.floor(legalBalls/6)}.${legalBalls%6}`;
const currentBowler = (s:State) => lineups[s.bowling][6+((overNumber(s)-1)%5)];
export function targetOver(s:State):Score["nextPrediction"] {
  if(s.closed) return {innings:s.innings+1,over:1};
  const over=overNumber(s)+(s.startedOver===overNumber(s)?1:0);
  return over<=OVERS ? {innings:s.innings,over}:null;
}
export function snapshot(s:State, matchId="demo"):Score {
  return {matchId,seq:s.seq,cycle:s.cycle,innings:s.innings,inningsInCycle:s.inningsInCycle,batting:s.batting,bowling:s.bowling,
    runs:s.runs,wickets:s.wickets,legalBalls:s.legalBalls,overs:oversText(s.legalBalls),runRate:s.legalBalls?Number((s.runs*6/s.legalBalls).toFixed(2)):0,
    target:s.target,closed:s.closed,result:s.result,striker:s.batters[s.strikerIndex]?.name??"—",nonStriker:s.batters[s.nonStrikerIndex]?.name??"—",
    bowler:currentBowler(s),batters:s.batters,firstInnings:s.firstInnings,nextPrediction:targetOver(s)};
}
export function randomDelivery(random=Math.random):Delivery {
  const x=random();
  if(x<.035) return {batterRuns:0,extraType:"wide",extraRuns:1,wicket:false};
  if(x<.05) return {batterRuns:random()<.35?4:0,extraType:"no-ball",extraRuns:1,wicket:false};
  if(x<.085) return {batterRuns:0,extraType:null,extraRuns:0,wicket:true};
  const n=random();
  const runs=n<.31?0:n<.65?1:n<.78?2:n<.80?3:n<.94?4:6;
  return {batterRuns:runs,extraType:null,extraRuns:0,wicket:false};
}
export function fallbackCommentary(b:{striker:string;bowler:string;batterRuns:number;extraType:Delivery["extraType"];extraRuns:number;wicket:boolean}) {
  if(b.wicket) return `Wicket! ${b.bowler} dismisses ${b.striker}.`;
  if(b.extraType==="wide") return `Wide from ${b.bowler}; one extra run.`;
  if(b.extraType==="no-ball") return `No-ball from ${b.bowler}; ${b.batterRuns+b.extraRuns} runs added.`;
  if(b.batterRuns===4) return `Four runs for ${b.striker}!`;
  if(b.batterRuns===6) return `Six! ${b.striker} clears the boundary.`;
  if(b.batterRuns===0) return `${b.bowler} delivers a dot ball to ${b.striker}.`;
  return `${b.striker} scores ${b.batterRuns} run${b.batterRuns===1?"":"s"}.`;
}
export function bucketFor(runs:number):PredictionBucket { return runs<=5?"0-5":runs<=10?"6-10":"11+"; }
export function predictionPoints(prediction:PredictionBucket, actual:PredictionBucket) {
  const values:PredictionBucket[]=["0-5","6-10","11+"];
  const distance=Math.abs(values.indexOf(prediction)-values.indexOf(actual));
  return distance===0?10:distance===1?3:0;
}
export function applyDelivery(previous:State, delivery:Delivery, date=new Date(), matchId="demo"): {state:State; event:BallEvent; completedOver:number|null; overTotal:number|null} {
  let s=structuredClone(previous);
  if(s.closed) {
    s=s.inningsInCycle===1?fresh(s.seq,s.cycle,s.innings+1,2,{team:s.batting,runs:s.runs,wickets:s.wickets,overs:oversText(s.legalBalls)}):fresh(s.seq,s.cycle+1,s.innings+1,1);
  }
  const over=overNumber(s), ball=s.legalBalls%6+1, legal=delivery.extraType===null;
  if(s.startedOver!==over) { s.startedOver=over; s.overRuns=0; }
  const striker=s.batters[s.strikerIndex], bowler=currentBowler(s);
  const total=delivery.batterRuns+delivery.extraRuns;
  s.runs+=total; s.overRuns+=total;
  striker.runs+=delivery.batterRuns;
  if(legal) { s.legalBalls++; striker.balls++; }
  if(delivery.batterRuns===4) striker.fours++;
  if(delivery.batterRuns===6) striker.sixes++;
  if(delivery.wicket) {
    striker.out=true; s.wickets++;
    if(s.nextBatter<s.batters.length) s.strikerIndex=s.nextBatter++;
  } else if(delivery.batterRuns%2===1) [s.strikerIndex,s.nonStrikerIndex]=[s.nonStrikerIndex,s.strikerIndex];
  const completedOver=legal&&s.legalBalls%6===0?over:null;
  if(completedOver!==null) [s.strikerIndex,s.nonStrikerIndex]=[s.nonStrikerIndex,s.strikerIndex];
  s.closed=s.wickets>=10||s.legalBalls>=OVERS*6||(s.target!==null&&s.runs>=s.target);
  if(s.closed) {
    if(s.inningsInCycle===1) s.result="Innings complete";
    else if(s.runs>=s.target!) s.result=`${s.batting} won by ${10-s.wickets} wicket${10-s.wickets===1?"":"s"}`;
    else if(s.runs===s.target!-1) s.result="Match tied";
    else s.result=`${s.bowling} won by ${s.target!-1-s.runs} runs`;
  }
  s.seq++;
  const core={...delivery,striker:striker.name,bowler};
  const event:BallEvent={type:"ball",matchId,seq:s.seq,innings:s.innings,over,ball,legal,...core,
    createdAt:date.toISOString(),score:snapshot(s,matchId),commentary:fallbackCommentary(core),commentarySource:"fallback"};
  return {state:s,event,completedOver,overTotal:completedOver===null?null:s.overRuns};
}
