import { createServer } from "node:http";
import type { DatabaseSync } from "node:sqlite";
import { createApplication } from "./app.js";
import { attachHub } from "./realtime/hub.js";

export function createRuntime(db:DatabaseSync, secret?:string){
  const service=createApplication(db,secret);
  const server=createServer(service.app);
  const hub=attachHub(server,service.matches);
  service.setPublisher(hub.publish);
  let timer:ReturnType<typeof setInterval>|undefined;
  return {...service,server,
    startSimulator(interval=2000){if(timer)return;const tick=()=>{try{service.deliver("demo");}catch(err){console.error("Simulator tick failed",err);}};tick();timer=setInterval(tick,interval);},
    close(){if(timer)clearInterval(timer);service.ai.stop();hub.close();return new Promise<void>(resolve=>server.close(()=>resolve()));}
  };
}
