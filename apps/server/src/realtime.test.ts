import {test} from "node:test";
import assert from "node:assert/strict";
import type {AddressInfo} from "node:net";
import {WebSocket} from "ws";
import {openStore} from "./db/store.js";
import {createRuntime} from "./runtime.js";
import type {MatchEvent} from "@krikbuzz/shared";
const wait=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function until(check:()=>boolean,ms=2000){const start=Date.now();while(!check()){if(Date.now()-start>ms)throw new Error("timed out");await wait(5);}}
test("50 native WebSocket clients receive the same ball in under one second; reconnect replays in order",async()=>{
  const db=openStore(":memory:"), runtime=createRuntime(db);const sockets:WebSocket[]=[];
  try{
    await new Promise<void>(resolve=>runtime.server.listen(0,"127.0.0.1",resolve));
    const url=`ws://127.0.0.1:${(runtime.server.address() as AddressInfo).port}/ws?matchId=demo`;
    function connect(since:number){const messages:MatchEvent[]=[];const socket=new WebSocket(url+`&since=${since}`);sockets.push(socket);socket.on("message",raw=>messages.push(JSON.parse(raw.toString())));return {socket,messages};}
    const clients=Array.from({length:50},()=>connect(0));
    await until(()=>clients.every(c=>c.messages.some(m=>m.type==="ready")),5000);
    const start=performance.now();runtime.deliver("demo");
    await until(()=>clients.every(c=>c.messages.some(m=>m.type==="ball"&&m.seq===1)),1000);
    const latency=performance.now()-start;assert.ok(latency<1000,`fan-out ${latency}ms`);
    console.log(`50-client local fan-out: ${latency.toFixed(1)} ms`);
    clients[0].socket.close();
    for(let i=0;i<205;i++)runtime.deliver("demo");
    const reconnected=connect(1);
    await until(()=>reconnected.messages.filter(m=>m.type==="ball").length>=200);
    runtime.deliver("demo");
    await until(()=>reconnected.messages.filter(m=>m.type==="ball").length===206);
    assert.deepEqual(reconnected.messages.filter(m=>m.type==="ball").map(m=>m.seq),Array.from({length:206},(_,i)=>i+2));
  }finally{for(const s of sockets)s.terminate();await runtime.close();db.close();}
});
