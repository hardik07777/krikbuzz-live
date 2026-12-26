import {test} from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import {createApplication} from "./app.js";
import {openStore} from "./db/store.js";
import type {MatchEvent} from "@krikbuzz/shared";
test("chat requires auth, broadcasts clean messages, blocks abuse and limits five attempts",async()=>{
  const db=openStore(":memory:"),s=createApplication(db);const events:MatchEvent[]=[];s.setPublisher((_id,e)=>events.push(e));
  const signup=await request(s.app).post("/api/auth/signup").send({email:"fan@chat.test",password:"password123",name:"Fan"});
  const send=(text:string)=>request(s.app).post("/api/matches/demo/chat").set("Authorization",`Bearer ${signup.body.token}`).send({text});
  assert.equal((await request(s.app).post("/api/matches/demo/chat").send({text:"Hello"})).status,401);
  assert.equal((await send("you are an idiot")).status,422);
  for(let i=0;i<4;i++)assert.equal((await send("Great cricket!")).status,201);
  assert.equal((await send("Another message")).status,429);
  assert.equal(events.filter(e=>e.type==="chat").length,4);assert.equal((await request(s.app).get("/api/matches/demo/chat")).body.messages.length,4);
  db.close();
});
