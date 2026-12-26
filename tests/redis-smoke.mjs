// Run only against a real Redis instance: REDIS_URL=redis://127.0.0.1:6379 npm run test:redis
import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {WebSocket} from "ws";
import {openStore} from "../apps/server/dist/db/store.js";
import {createRuntime} from "../apps/server/dist/runtime.js";
const redis=process.env.REDIS_URL;
test("two hubs share database and fan out across Redis", {skip:!redis},async()=>{
  const dir=mkdtempSync(join(tmpdir(),"krikbuzz-redis-")),file=join(dir,"db.sqlite"),d1=openStore(file),d2=openStore(file),a=createRuntime(d1),b=createRuntime(d2);
  let ws;try{
    await Promise.all([a.startRedis(redis),b.startRedis(redis)]);
    await Promise.all([new Promise(r=>a.server.listen(0,"127.0.0.1",r)),new Promise(r=>b.server.listen(0,"127.0.0.1",r))]);
    ws=new WebSocket(`ws://127.0.0.1:${b.server.address().port}/ws?matchId=demo&since=0`);
    const events=[];ws.on("message",data=>events.push(JSON.parse(data.toString())));
    const wait=async fn=>{let start=Date.now();while(!fn()){if(Date.now()-start>2000)throw new Error("Timeout");await new Promise(r=>setTimeout(r,10));}};
    await wait(()=>events.some(e=>e.type==="ready"));
    a.deliver("demo");
    await wait(()=>events.some(e=>e.type==="ball"&&e.seq===1));
    assert.equal(b.matches.score("demo").seq,1);
  }finally{ws?.terminate();await Promise.all([a.close(),b.close()]);d1.close();d2.close();rmSync(dir,{recursive:true,force:true});}
});
