import express from "express";
import cors from "cors";
import helmet from "helmet";
import { z } from "zod";
import type { DatabaseSync } from "node:sqlite";
import { BUCKETS, type HealthResponse, type MatchEvent } from "@krikbuzz/shared";
import { config } from "./config.js";
import { openStore, getSecret } from "./db/store.js";
import { createAuth } from "./auth/auth.js";
import { errorHandler } from "./errors.js";
import { createMatches } from "./matches/matches.js";
import type { Delivery } from "./matches/engine.js";
import { createPredictions } from "./predictions/predictions.js";
import { createChat } from "./chat/chat.js";

export function createApplication(db:DatabaseSync=openStore(":memory:"),secret=getSecret(db,config.JWT_SECRET)) {
  const app=express(), auth=createAuth(db,secret), matches=createMatches(db), predictions=createPredictions(db,matches), chat=createChat(db,matches,async()=>true);
  let publisher:(id:string,event:MatchEvent)=>void=()=>{};
  const publish=(id:string,event:MatchEvent)=>publisher(id,event);
  const deliver=(id:string,d?:Delivery)=>{
    const result=matches.deliver(id,d,predictions.settle);
    publish(id,result.event);
    if(result.completedOver!==null||result.event.score.closed)publish(id,{type:"leaderboard",leaderboard:predictions.leaderboard(id)});
    return result.event;
  };
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({origin:config.CLIENT_URL}));
  app.use(express.json({limit:"32kb"}));
  app.get("/api/health",(_req,res)=>{const response:HealthResponse={status:"ok"};res.json(response);});
  app.use("/api/auth",auth.router);
  app.get("/api/matches",(_req,res)=>res.json({matches:matches.list()}));
  app.get("/api/matches/:id",(req,res)=>res.json({score:matches.score(req.params.id),balls:matches.latest(req.params.id)}));
  app.get("/api/matches/:id/balls",(req,res)=>{
    const since=z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER).default(0).parse(req.query.since);
    res.json({balls:matches.balls(req.params.id,since)});
  });
  app.post("/api/matches/:id/predictions",auth.authenticate,(req,res)=>{
    const data=z.object({innings:z.number().int().positive(),over:z.number().int().min(1).max(20),bucket:z.enum(BUCKETS)}).parse(req.body);
    const prediction=predictions.create(String(req.params.id),res.locals.user.id,data.innings,data.over,data.bucket);
    publish(String(req.params.id),{type:"leaderboard",leaderboard:predictions.leaderboard(String(req.params.id))});
    res.status(201).json({prediction});
  });
  app.get("/api/matches/:id/predictions",auth.authenticate,(req,res)=>res.json({predictions:predictions.list(String(req.params.id),res.locals.user.id)}));
  app.get("/api/matches/:id/leaderboard",(req,res)=>res.json({leaderboard:predictions.leaderboard(req.params.id)}));
  app.get("/api/matches/:id/chat",(req,res)=>res.json({messages:chat.list(req.params.id)}));
  app.post("/api/matches/:id/chat",auth.authenticate,async(req,res)=>{
    const {text}=z.object({text:z.string().trim().min(1).max(300)}).parse(req.body);
    const message=await chat.send(String(req.params.id),res.locals.user,text);
    publish(String(req.params.id),{type:"chat",message});
    res.status(201).json({message});
  });
  app.post("/api/matches/:id/simulate",auth.admin,(req,res)=>res.json({ball:deliver(String(req.params.id))}));
  app.use((_req,res)=>res.status(404).json({error:"Not found"}));
  app.use(errorHandler);
  return {app,auth,matches,predictions,chat,deliver,publish,setPublisher(fn:typeof publisher){publisher=fn;}};
}
export function createApp(db?:DatabaseSync,secret?:string){return createApplication(db,secret).app;}
