import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import request from "supertest";
import {openStore} from "./db/store.js";
import {createRuntime} from "./runtime.js";
import {createApplication} from "./app.js";
test("auto simulator advances without clients, REST replay matches log, persisted accounts and score survive restart",async()=>{
  const dir=mkdtempSync(join(tmpdir(),"krikbuzz-persistence-"));
  const path=join(dir,"demo.sqlite");
  const db=openStore(path),runtime=createRuntime(db);
  try{
    const signup=await request(runtime.app).post("/api/auth/signup").send({email:"persist@example.test",password:"password123",name:"Persist Fan"});
    const token=signup.body.token;
    assert.equal((await request(runtime.app).post("/api/matches/demo/chat").set("Authorization",`Bearer ${token}`).send({text:"Hello from the test"})).status,201);
    assert.equal((await request(runtime.app).post("/api/matches/demo/predictions").set("Authorization",`Bearer ${token}`).send({innings:1,over:1,bucket:"6-10"})).status,201);
    runtime.startSimulator(250);
    await new Promise(r=>setTimeout(r,650));
    const current=runtime.matches.score("demo").seq;
    assert.ok(current>=3);const response=await request(runtime.app).get("/api/matches/demo/balls?since=1");
    assert.deepEqual(response.body.balls.map((b:{seq:number})=>b.seq),Array.from({length:current-1},(_,i)=>i+2));
    await runtime.close();db.close();
    const reopened=openStore(path),app=createApplication(reopened);
    assert.equal(app.matches.score("demo").seq,current);
    assert.equal((await request(app.app).get("/api/auth/me").set("Authorization",`Bearer ${token}`)).status,200);
    assert.equal((await request(app.app).get("/api/matches/demo/chat")).body.messages[0].text,"Hello from the test");
    assert.equal((await request(app.app).get("/api/matches/demo/predictions").set("Authorization",`Bearer ${token}`)).body.predictions.length,1);
    assert.equal(app.deliver("demo").seq,current+1);app.ai.stop();app.push.stop();reopened.close();
  }finally{rmSync(dir,{recursive:true,force:true});}
});
