import express from "express";
import {fileURLToPath} from "node:url";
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
import { createAI } from "./ai/service.js";
import type { Model } from "./ai/provider.js";
import {createPush} from "./push/push.js";

export function createApplication(db:DatabaseSync=openStore(":memory:"),secret=getSecret(db,config.JWT_SECRET),model?:Model) {
  const app=express(), auth=createAuth(db,secret), matches=createMatches(db), predictions=createPredictions(db,matches);
  let publisher:(id:string,event:MatchEvent)=>void=()=>{};
  const publish=(id:string,event:MatchEvent)=>publisher(id,event);
  const ai=createAI(db,matches,publish,model),chat=createChat(db,matches,ai.moderate),push=createPush(db,matches);
  const deliver=(id:string,d?:Delivery)=>{
    const result=matches.deliver(id,d,predictions.settle);
    publish(id,result.event);
    if(result.completedOver!==null||result.event.score.closed)publish(id,{type:"leaderboard",leaderboard:predictions.leaderboard(id)});
    ai.commentary(result.event);
    ai.summarize(result.event);
    push.wicket(result.event);
    return result.event;
  };
  app.disable("x-powered-by");
  if(config.TRUST_PROXY_HOPS>0)app.set("trust proxy",config.TRUST_PROXY_HOPS);
  app.use(helmet());
  app.use("/api",cors({origin:config.CLIENT_URL}));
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
  app.get("/api/matches/:id/summaries",(req,res)=>res.json({summaries:ai.summaries(req.params.id)}));
  app.get("/api/ai/status",(_req,res)=>res.json({configured:ai.configured}));
  const askAttempts=new Map<string,{count:number;until:number}>();
  app.post("/api/matches/:id/ask",async(req,res)=>{
    const ip=req.ip??"unknown",now=Date.now();
    if(askAttempts.size>2000)for(const [k,v] of askAttempts)if(v.until<=now)askAttempts.delete(k);
    const old=askAttempts.get(ip),current=old&&old.until>now?old:{count:0,until:now+60000};
    current.count++;askAttempts.set(ip,current);
    if(current.count>20){res.status(429).json({error:"Too many questions. Please try again shortly."});return;}
    const {question}=z.object({question:z.string().trim().min(1).max(300)}).parse(req.body);
    res.json(await ai.ask(req.params.id,question));
  });
  app.post("/api/matches/:id/simulate",auth.admin,(req,res)=>res.json({ball:deliver(String(req.params.id))}));
  app.get("/api/push/config",(_req,res)=>res.json({publicKey:push.publicKey}));
  app.post("/api/matches/:id/push",auth.authenticate,(req,res)=>{push.subscribe(String(req.params.id),res.locals.user.id,req.body);res.status(201).json({subscribed:true});});
  app.delete("/api/matches/:id/push",auth.authenticate,(req,res)=>{const {endpoint}=z.object({endpoint:z.string().url().max(2048)}).parse(req.body);push.unsubscribe(String(req.params.id),res.locals.user.id,endpoint);res.json({subscribed:false});});
  app.use(express.static(fileURLToPath(new URL("../../web/dist/",import.meta.url)),{index:"index.html",setHeaders(res,file){if(file.endsWith("sw.js")||file.endsWith("index.html"))res.setHeader("Cache-Control","no-cache");}}));
  app.use((_req,res)=>res.status(404).json({error:"Not found"}));
  app.use(errorHandler);
  return {app,auth,matches,predictions,chat,ai,push,deliver,publish,setPublisher(fn:typeof publisher){publisher=fn;}};
}
export function createApp(db?:DatabaseSync,secret?:string){return createApplication(db,secret).app;}
