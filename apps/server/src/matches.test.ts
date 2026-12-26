import {test} from "node:test";
import assert from "node:assert/strict";
import {openStore} from "./db/store.js";
import {applyDelivery,initialState,randomDelivery,snapshot,type Delivery} from "./matches/engine.js";
import {createMatches} from "./matches/matches.js";
const delivery=(batterRuns:number,wicket=false):Delivery=>({batterRuns,wicket,extraType:null,extraRuns:0});
test("only legal balls advance overs; extras, wickets, run rate and score are correct",()=>{
  let state=initialState();
  for(const d of [{batterRuns:0,extraType:"wide" as const,extraRuns:1,wicket:false},delivery(4),delivery(0,true),delivery(1),delivery(2),delivery(0),delivery(6)]) {
    const r=applyDelivery(state,d);state=r.state;
  }
  const s=snapshot(state);assert.equal(s.seq,7);assert.equal(s.runs,14);assert.equal(s.legalBalls,6);assert.equal(s.overs,"1.0");assert.equal(s.runRate,14);assert.equal(s.wickets,1);
  assert.equal(s.nextPrediction?.over,2);
});
test("innings rotate and sequence never resets",()=>{
  let s=initialState();
  for(let i=0;i<120;i++) s=applyDelivery(s,delivery(1)).state;
  assert.equal(s.closed,true);assert.equal(s.runs,120);
  s=applyDelivery(s,delivery(6)).state;
  assert.equal(s.innings,2);assert.equal(s.target,121);assert.equal(s.seq,121);
  for(let i=0;i<20;i++)s=applyDelivery(s,delivery(6)).state;
  assert.equal(s.closed,true);assert.equal(s.runs,126);
  s=applyDelivery(s,delivery(0)).state;
  assert.equal(s.innings,3);assert.equal(s.cycle,2);assert.equal(s.seq,142);
});
test("database retains ordered sequenced deliveries and stored snapshots",()=>{
  const db=openStore(":memory:"), m=createMatches(db);
  for(let i=0;i<12;i++)m.deliver("demo",delivery(1));
  assert.deepEqual(m.balls("demo",8).map(b=>b.seq),[9,10,11,12]);
  assert.equal(m.score("demo").overs,"2.0");
  assert.equal(createMatches(db).score("demo").seq,12); db.close();
});
