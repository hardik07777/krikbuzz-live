import {test} from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import {createApplication} from "./app.js";
import {openStore} from "./db/store.js";
import type {Model} from "./ai/provider.js";
import type {MatchEvent} from "@krikbuzz/shared";
const tick=()=>new Promise(r=>setTimeout(r,20));
test("LLM commentary follows the committed ball asynchronously; grounded Q&A never trusts generated numbers",async()=>{
  const db=openStore(":memory:"),events:MatchEvent[]=[];
  const model:Model=async(task,data)=>{
    if(task.startsWith("Choose")){await tick();return {line:(data as {options:string[]}).options[1]};}
    if(task.startsWith("Determine"))return {factId:(data as {fact:{id:string}}).fact.id,answer:"99999 runs"};
    if(task.startsWith("Moderate"))return {allowed:false};
    return {};
  };
  const s=createApplication(db,undefined,model);s.setPublisher((_id,e)=>events.push(e));
  const ball=s.deliver("demo",{batterRuns:4,extraRuns:0,extraType:null,wicket:false});
  assert.equal(ball.score.runs,4);assert.equal(events[0].type,"ball");assert.equal(events.length,1);
  await tick();await tick();
  assert.equal(s.matches.balls("demo",0)[0].commentarySource,"ai");assert.ok(events.some(e=>e.type==="commentary"));
  const answer=await request(s.app).post("/api/matches/demo/ask").send({question:"Who is the top scorer?"});
  assert.match(answer.body.answer,/Aarav Sharma.*4 runs/);assert.ok(!answer.body.answer.includes("99999"));
  const unknown=await request(s.app).post("/api/matches/demo/ask").send({question:"Who won the 2023 World Cup?"});
  assert.match(unknown.body.answer,/not available/);
  const signup=await request(s.app).post("/api/auth/signup").send({email:"ai@chat.test",password:"password123",name:"Fan"});
  assert.equal((await request(s.app).post("/api/matches/demo/chat").set("Authorization",`Bearer ${signup.body.token}`).send({text:"apparently harmless"})).status,422);
  s.ai.stop();db.close();
});
test("invalid model commentary is not persisted; innings summaries contain exactly three facts",async()=>{
  const db=openStore(":memory:"),s=createApplication(db,undefined,async()=>({line:"There are 999 runs"}));
  for(let i=0;i<10;i++)s.deliver("demo",{batterRuns:0,extraRuns:0,extraType:null,wicket:true});
  await tick();assert.equal(s.matches.balls("demo",0)[0].commentarySource,"fallback");
  const items=s.ai.summaries("demo");assert.equal(items.length,1);assert.equal(items[0].highlights.length,3);
  s.ai.stop();db.close();
});
