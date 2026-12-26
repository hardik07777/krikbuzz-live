import type { DatabaseSync } from "node:sqlite";
import type { BallEvent, Score } from "@krikbuzz/shared";
import { transaction } from "../db/store.js";
import { HttpError } from "../errors.js";
import { applyDelivery, initialState, randomDelivery, snapshot, type Delivery, type State } from "./engine.js";

export type DeliveryResult=ReturnType<typeof applyDelivery>;
export function createMatches(db:DatabaseSync) {
  db.prepare("INSERT OR IGNORE INTO matches(id,state,seq) VALUES('demo',?,0)").run(JSON.stringify(initialState()));
  const state=(id:string):State=>{
    const row=db.prepare("SELECT state FROM matches WHERE id=?").get(id);
    if(!row) throw new HttpError(404,"Match not found");
    return JSON.parse(String(row.state));
  };
  const score=(id:string)=>snapshot(state(id),id);
  const list=()=>db.prepare("SELECT id,state FROM matches ORDER BY id").all().map(row=>({
    id:String(row.id),name:"India vs Australia",status:"live",format:"T20",venue:"Demo Stadium",simulated:true,
    score:snapshot(JSON.parse(String(row.state)),String(row.id))
  }));
  const balls=(id:string,since:number,limit?:number):BallEvent[]=>{
    state(id);
    const rows=limit===undefined?db.prepare("SELECT event,commentary,ai_commentary FROM balls WHERE match_id=? AND seq>? ORDER BY seq").all(id,since)
      :db.prepare("SELECT event,commentary,ai_commentary FROM balls WHERE match_id=? AND seq>? ORDER BY seq LIMIT ?").all(id,since,limit);
    return rows.map(row=>({...JSON.parse(String(row.event)),commentary:String(row.commentary),commentarySource:row.ai_commentary?"ai":"fallback"}));
  };
  const latest=(id:string,limit=40):BallEvent[]=>{
    const rows=db.prepare("SELECT event,commentary,ai_commentary FROM balls WHERE match_id=? ORDER BY seq DESC LIMIT ?").all(id,limit);
    return rows.reverse().map(row=>({...JSON.parse(String(row.event)),commentary:String(row.commentary),commentarySource:row.ai_commentary?"ai":"fallback"}));
  };
  const deliver=(id:string,delivery:Delivery=randomDelivery(),after?:(result:DeliveryResult)=>void):DeliveryResult=>transaction(db,()=>{
    const result=applyDelivery(state(id),delivery,new Date(),id);
    const {event}=result;
    db.prepare("INSERT INTO balls(match_id,seq,innings,over_no,event,commentary,created_at) VALUES(?,?,?,?,?,?,?)").run(id,event.seq,event.innings,event.over,JSON.stringify(event),event.commentary,event.createdAt);
    db.prepare("UPDATE matches SET state=?,seq=? WHERE id=?").run(JSON.stringify(result.state),event.seq,id);
    after?.(result); // settlement in the same transaction; publish only after commit
    return result;
  });
  return {state,score,list,balls,latest,deliver};
}
export type Matches=ReturnType<typeof createMatches>;
