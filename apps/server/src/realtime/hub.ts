import type { Server } from "node:http";
import { WebSocket, WebSocketServer } from "ws";
import type { MatchEvent } from "@krikbuzz/shared";
import type { Matches } from "../matches/matches.js";

type Peer={ws:WebSocket;matchId:string;cursor:number;replaying:boolean;alive:boolean};
const MAX_BUFFER=2*1024*1024;
export function attachHub(server:Server,matches:Matches) {
  const wss=new WebSocketServer({noServer:true,maxPayload:4096,perMessageDeflate:false});
  const peers=new Set<Peer>();
  const send=(peer:Peer,json:string)=>{
    if(peer.ws.readyState!==WebSocket.OPEN) return false;
    if(peer.ws.bufferedAmount>MAX_BUFFER) { peer.ws.close(1013,"Slow client; reconnect to replay"); return false; }
    peer.ws.send(json);return true;
  };
  const pump=(peer:Peer)=>{
    if(!peers.has(peer)||peer.ws.readyState!==WebSocket.OPEN)return;
    // Re-read the durable log after each page: new deliveries get picked up even
    // while replay is yielding to the event loop. Switching to live is atomic.
    try {
      const page=matches.balls(peer.matchId,peer.cursor,200);
      if(!page.length) {
        peer.replaying=false;
        send(peer,JSON.stringify({type:"ready",seq:peer.cursor}));return;
      }
      for(const event of page){if(!send(peer,JSON.stringify(event)))return;peer.cursor=event.seq;}
      setImmediate(()=>pump(peer));
    } catch {peer.ws.close(1011,"Replay failed");}
  };
  server.on("upgrade",(req,socket,head)=>{
    let url:URL,matchId:string,since:number;
    try{
      url=new URL(req.url??"/","http://localhost");
      if(url.pathname!=="/ws")throw new Error();
      matchId=url.searchParams.get("matchId")??"";
      since=Number(url.searchParams.get("since")??"0");
      if(!Number.isSafeInteger(since)||since<0)throw new Error();
      const current=matches.score(matchId).seq;
      if(since>current)since=0; // client may have an obsolete cursor after a reset
    } catch {socket.write("HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n");socket.destroy();return;}
    wss.handleUpgrade(req,socket,head,ws=>{
      const peer:Peer={ws,matchId,cursor:since,replaying:true,alive:true};peers.add(peer);
      ws.on("close",()=>peers.delete(peer));ws.on("error",()=>peers.delete(peer));
      ws.on("pong",()=>{peer.alive=true;});
      pump(peer);
    });
  });
  const heartbeat=setInterval(()=>{
    for(const p of peers){if(!p.alive){p.ws.terminate();peers.delete(p);}else{p.alive=false;p.ws.ping();}}
  },25_000);heartbeat.unref();
  function publish(matchId:string,event:MatchEvent) {
    const json=JSON.stringify(event);
    for(const peer of peers){
      if(peer.matchId!==matchId||peer.replaying)continue;
      if(event.type==="ball"&&event.seq<=peer.cursor)continue;
      if(event.type==="ball"&&event.seq!==peer.cursor+1){peer.replaying=true;pump(peer);continue;}
      if(send(peer,json)&&event.type==="ball")peer.cursor=event.seq;
    }
  }
  function close(){clearInterval(heartbeat);for(const p of peers)p.ws.terminate();peers.clear();wss.close();}
  return {publish,close};
}
