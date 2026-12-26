import type { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import type { Leader, Prediction, PredictionBucket } from "@krikbuzz/shared";
import { transaction } from "../db/store.js";
import { HttpError } from "../errors.js";
import { bucketFor,predictionPoints,targetOver } from "../matches/engine.js";
import type { DeliveryResult,Matches } from "../matches/matches.js";

function serialize(row:Record<string,unknown>):Prediction{
  return {id:String(row.id),innings:Number(row.innings),over:Number(row.over_no),bucket:row.bucket as PredictionBucket,points:row.points===null?null:Number(row.points),status:row.status as Prediction["status"]};
}
export function createPredictions(db:DatabaseSync,matches:Matches){
  function list(matchId:string,userId:string){
    matches.state(matchId);
    return db.prepare("SELECT * FROM predictions WHERE match_id=? AND user_id=? ORDER BY innings DESC,over_no DESC LIMIT 100").all(matchId,userId).map(serialize);
  }
  function create(matchId:string,userId:string,innings:number,over:number,bucket:PredictionBucket):Prediction{
    return transaction(db,()=>{
      const next=targetOver(matches.state(matchId));
      if(!next||next.innings!==innings||next.over!==over)throw new HttpError(409,"Prediction window is closed. Predict the next unstarted over.");
      const existing=db.prepare("SELECT id FROM predictions WHERE match_id=? AND user_id=? AND innings=? AND over_no=?").get(matchId,userId,innings,over);
      if(existing)throw new HttpError(409,"You already predicted this over");
      const id=randomUUID();
      db.prepare("INSERT INTO predictions(id,match_id,user_id,innings,over_no,bucket,created_at) VALUES(?,?,?,?,?,?,?)").run(id,matchId,userId,innings,over,bucket,new Date().toISOString());
      return {id,innings,over,bucket,points:null,status:"pending"};
    });
  }
  // Called inside the transaction that persists the final delivery.
  function settle(result:DeliveryResult){
    const {event,completedOver,overTotal}=result;
    if(completedOver!==null&&overTotal!==null){
      const actual=bucketFor(overTotal);
      const pending=db.prepare("SELECT id,bucket FROM predictions WHERE match_id=? AND innings=? AND over_no=? AND status='pending'").all(event.matchId,event.innings,completedOver);
      const update=db.prepare("UPDATE predictions SET points=?,status='scored' WHERE id=?");
      for(const row of pending)update.run(predictionPoints(row.bucket as PredictionBucket,actual),String(row.id));
    }
    // An abandoned or incomplete final over is not a full over prediction.
    if(event.score.closed)db.prepare("UPDATE predictions SET status='void',points=NULL WHERE match_id=? AND innings=? AND status='pending'").run(event.matchId,event.innings);
  }
  function leaderboard(matchId:string):Leader[]{
    matches.state(matchId);
    return db.prepare(`SELECT u.id AS userId,u.name,COALESCE(SUM(p.points),0) AS points,
      SUM(CASE WHEN p.points=10 THEN 1 ELSE 0 END) AS correct,
      SUM(CASE WHEN p.status='scored' THEN 1 ELSE 0 END) AS scored
      FROM predictions p JOIN users u ON u.id=p.user_id WHERE p.match_id=?
      GROUP BY u.id,u.name ORDER BY points DESC,correct DESC,u.name COLLATE NOCASE,u.id LIMIT 100`).all(matchId).map(r=>({userId:String(r.userId),name:String(r.name),points:Number(r.points),correct:Number(r.correct),scored:Number(r.scored)}));
  }
  return {list,create,settle,leaderboard};
}
