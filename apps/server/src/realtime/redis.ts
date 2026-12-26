import {createClient} from "redis";
import {randomUUID} from "node:crypto";
import type {MatchEvent} from "@krikbuzz/shared";
const channel="krikbuzz:events:v1";
export async function connectRedis(url:string,receive:(id:string,event:MatchEvent)=>void){
  const origin=randomUUID();
  const pub=createClient({url,disableOfflineQueue:true}),sub=pub.duplicate();
  pub.on("error",err=>console.error("Redis publisher:",err.message));
  sub.on("error",err=>console.error("Redis subscriber:",err.message));
  try{
    await Promise.all([pub.connect(),sub.connect()]);
    await sub.subscribe(channel,message=>{
      try{const value=JSON.parse(message);if(value.origin!==origin&&typeof value.matchId==="string"&&value.event?.type)receive(value.matchId,value.event);}catch{/* invalid internal message */}
    });
  }catch(err){if(pub.isOpen)pub.destroy();if(sub.isOpen)sub.destroy();throw err;}
  return {
    publish(matchId:string,event:MatchEvent){void pub.publish(channel,JSON.stringify({origin,matchId,event})).catch(()=>{});},
    close(){if(pub.isOpen)pub.destroy();if(sub.isOpen)sub.destroy();}
  };
}
