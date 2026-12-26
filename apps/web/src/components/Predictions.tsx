import {useEffect,useState} from "react";
import {BUCKETS,type AuthResponse,type Leader,type Prediction,type PredictionBucket,type Score} from "@krikbuzz/shared";
import {api,MATCH,post} from "../api";
export function Predictions({score,auth,leaders,online,readyTick,signIn,refreshLeaders}:{score:Score|null;auth:AuthResponse|null;leaders:Leader[];online:boolean;readyTick:number;signIn:()=>void;refreshLeaders:()=>void}){
  const [items,setItems]=useState<Prediction[]>([]),[bucket,setBucket]=useState<PredictionBucket|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const target=score?.nextPrediction;
  useEffect(()=>{setBucket(null);setError("");},[target?.innings,target?.over]);
  useEffect(()=>{
    let cancelled=false;if(!auth){setItems([]);return;}
    api<{predictions:Prediction[]}>(MATCH+"/predictions",{},auth.token).then(r=>{if(!cancelled)setItems(r.predictions);}).catch(()=>{});
    return()=>{cancelled=true;};
  },[auth,readyTick,score?.innings,score?.overs,score?.closed]);
  const existing=items.find(p=>p.innings===target?.innings&&p.over===target?.over);
  async function submit(){
    if(!auth){signIn();return;}if(!target||!bucket)return;setBusy(true);setError("");
    try{const {prediction}=await post<{prediction:Prediction}>(MATCH+"/predictions",{...target,bucket},auth.token);setItems(old=>[prediction,...old.filter(p=>p.id!==prediction.id)]);refreshLeaders();}catch(err){setError((err as Error).message);}finally{setBusy(false);}
  }
  return <>
    <section className="panel prediction-panel" id="predictions"><div className="panel-head"><div><h2>Predict the over</h2><p className="muted">Make your call before the first delivery.</p></div><span className="accent-tag">+10 pts</span></div>
    {target?<><div className="prediction-target"><span>Next available</span><strong>Innings {target.innings} · Over {target.over}</strong></div><p className="question-label">How many runs will this over score?</p><div className="bucket-grid" role="group" aria-label="Runs bucket">{BUCKETS.map(b=><button key={b} className={`bucket ${(existing?.bucket??bucket)===b?"selected":""}`} aria-pressed={(existing?.bucket??bucket)===b} disabled={!!existing||busy||!online} onClick={()=>setBucket(b)}><strong>{b}</strong><span>runs</span></button>)}</div>
    {existing?<div className="success-message">✓ Prediction locked: {existing.bucket} runs</div>:<button className="primary full" disabled={!online||busy||(!bucket&&!!auth)} onClick={submit}>{!auth?"Sign in to predict":busy?"Saving…":"Lock prediction"}</button>}
    {error&&<p className="error" role="alert">{error}</p>}</>:<p className="empty">The next prediction window opens after this innings.</p>}
    <p className="fineprint">Correct bucket: 10 pts · Adjacent: 3 pts</p>
    {!!items.length&&<div className="history"><h3>Your recent predictions</h3>{items.slice(0,3).map(p=><div className="history-row" key={p.id}><span>Inn {p.innings} · Ov {p.over} · {p.bucket}</span><strong className={p.points?"green":""}>{p.status==="pending"?"Pending":p.status==="void"?"Void":`+${p.points}`}</strong></div>)}</div>}
    </section>
    <section className="panel"><div className="panel-head"><h2>Leaderboard</h2><span className="soft-tag">Live</span></div>{!leaders.length?<p className="empty">No predictions yet. Be the first fan on the board.</p>:<ol className="leaders">{leaders.slice(0,10).map((l,i)=><li key={l.userId}><span className={`rank rank-${i+1}`}>{i+1}</span><span className="avatar">{l.name.slice(0,2).toUpperCase()}</span><div><strong>{l.name}{auth?.user.id===l.userId?" (you)":""}</strong><span>{l.correct} correct · {l.scored} scored</span></div><strong className="points">{l.points}<small>pts</small></strong></li>)}</ol>}</section>
  </>;
}
