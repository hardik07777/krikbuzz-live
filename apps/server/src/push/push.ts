import * as webpush from "web-push";
import {z} from "zod";
import type {DatabaseSync} from "node:sqlite";
import type {BallEvent} from "@krikbuzz/shared";
import {config} from "../config.js";
import {HttpError} from "../errors.js";
import type {Matches} from "../matches/matches.js";

const trusted=(endpoint:string)=>{
  try{const url=new URL(endpoint);const host=url.hostname;
    return url.protocol==="https:"&&!url.username&&!url.password&&(!url.port||url.port==="443")&&(
      host==="fcm.googleapis.com"||host==="updates.push.services.mozilla.com"||host.endsWith(".push.services.mozilla.com")||host==="web.push.apple.com"||host.endsWith(".push.apple.com")||host.endsWith(".notify.windows.com"));
  }catch{return false;}
};
const schema=z.object({endpoint:z.string().url().max(2048).refine(trusted,"Unsupported push service"),keys:z.object({p256dh:z.string().regex(/^[A-Za-z0-9_-]+$/).min(40).max(256),auth:z.string().regex(/^[A-Za-z0-9_-]+$/).min(16).max(128)})});
export function createPush(db:DatabaseSync,matches:Matches){
  const publicKey=config.VAPID_PUBLIC_KEY??null;
  if(publicKey&&config.VAPID_PRIVATE_KEY)webpush.setVapidDetails(config.VAPID_SUBJECT,publicKey,config.VAPID_PRIVATE_KEY);
  function subscribe(id:string,userId:string,input:unknown){
    matches.state(id);if(!publicKey)throw new HttpError(503,"Web Push is not configured");
    const sub=schema.parse(input);
    const count=Number(db.prepare("SELECT COUNT(*) AS n FROM push_subscriptions WHERE user_id=?").get(userId)!.n);
    if(count>=5&&!db.prepare("SELECT endpoint FROM push_subscriptions WHERE endpoint=? AND user_id=?").get(sub.endpoint,userId))throw new HttpError(429,"Too many registered devices");
    db.prepare("INSERT INTO push_subscriptions(endpoint,user_id,match_id,subscription,created_at) VALUES(?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id,match_id=excluded.match_id,subscription=excluded.subscription").run(sub.endpoint,userId,id,JSON.stringify(sub),new Date().toISOString());
  }
  function unsubscribe(id:string,userId:string,endpoint:string){db.prepare("DELETE FROM push_subscriptions WHERE endpoint=? AND user_id=? AND match_id=?").run(endpoint,userId,id);}
  let stopped=false;
  const pending:BallEvent[]=[];let running=false;
  async function drain(){
    if(running||stopped)return;running=true;
    try{while(!stopped&&pending.length){
      const ball=pending.shift()!;
      const rows=db.prepare("SELECT endpoint,subscription FROM push_subscriptions WHERE match_id=?").all(ball.matchId);
      const payload=JSON.stringify({title:"Wicket! Krikbuzz Live",body:`${ball.striker} is out · ${ball.score.batting} ${ball.score.runs}/${ball.score.wickets}`,seq:ball.seq,url:"/"});
      for(let i=0;i<rows.length&&!stopped;i+=20)await Promise.allSettled(rows.slice(i,i+20).map(async row=>{
        try{await webpush.sendNotification(JSON.parse(String(row.subscription)),payload,{TTL:60,timeout:8000});}
        catch(err){const status=(err as {statusCode?:number}).statusCode;if(!stopped&&(status===404||status===410))db.prepare("DELETE FROM push_subscriptions WHERE endpoint=?").run(String(row.endpoint));}
      }));
    }}finally{running=false;}
  }
  function wicket(ball:BallEvent){if(publicKey&&ball.wicket&&pending.length<30){pending.push(ball);void drain().catch(()=>{});}}
  return {publicKey,subscribe,unsubscribe,wicket,stop(){stopped=true;pending.length=0;}};
}
