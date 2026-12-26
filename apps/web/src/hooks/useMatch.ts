import {useCallback,useEffect,useRef,useState} from "react";
import type {BallEvent,ChatMessage,InningsSummary,Leader,MatchEvent,Score} from "@krikbuzz/shared";
import {api,MATCH,readLocal,writeLocal} from "../api";
type Snapshot={score:Score;balls:BallEvent[]};
export type Connection="connecting"|"replaying"|"live"|"offline";
const CACHE="krikbuzz-score-v1";
const mergeMessages=(old:ChatMessage[],incoming:ChatMessage[])=>[...new Map([...old,...incoming].map(m=>[m.id,m])).values()].sort((a,b)=>a.createdAt.localeCompare(b.createdAt)).slice(-80);
export function useMatch(){
  const [initial]=useState(()=>readLocal<Snapshot>(CACHE));
  const [score,setScore]=useState<Score|null>(initial?.score??null);
  const [balls,setBalls]=useState<BallEvent[]>(initial?.balls??[]);
  const [connection,setConnection]=useState<Connection>("connecting");
  const [chat,setChat]=useState<ChatMessage[]>([]);
  const [leaders,setLeaders]=useState<Leader[]>([]);
  const [summaries,setSummaries]=useState<InningsSummary[]>([]);
  const [ai,setAI]=useState(false);
  const [readyTick,setReadyTick]=useState(0);
  const [restart,setRestart]=useState(0);
  const cursor=useRef(initial?.score?.seq??0);
  const scoreRef=useRef(initial?.score??null);
  const notify=useRef(false);
  const addChat=useCallback((message:ChatMessage)=>setChat(old=>mergeMessages(old,[message])),[]);
  const reconnect=useCallback(()=>setRestart(n=>n+1),[]);
  const refreshLeaders=useCallback(async()=>{try{const r=await api<{leaderboard:Leader[]}>(MATCH+"/leaderboard");setLeaders(r.leaderboard);}catch{/* next socket event */}},[]);
  useEffect(()=>{if(score)writeLocal(CACHE,{score,balls:balls.slice(-60)});},[score,balls]);

  useEffect(()=>{
    let disposed=false, socket:WebSocket|undefined,timer:number|undefined,delay=500,caughtUp=false;
    const resetFromSnapshot=(data:Snapshot)=>{cursor.current=data.score.seq;scoreRef.current=data.score;setScore(data.score);setBalls(data.balls);};
    async function refresh(){
      const [c,l,s,a,latest]=await Promise.allSettled([
        api<{messages:ChatMessage[]}>(MATCH+"/chat"),api<{leaderboard:Leader[]}>(MATCH+"/leaderboard"),
        api<{summaries:InningsSummary[]}>(MATCH+"/summaries"),api<{configured:boolean}>("/api/ai/status"),api<Snapshot>(MATCH)
      ]);
      if(disposed)return;
      if(c.status==="fulfilled")setChat(old=>mergeMessages(old,c.value.messages));
      if(l.status==="fulfilled")setLeaders(l.value.leaderboard);
      if(s.status==="fulfilled")setSummaries(s.value.summaries);
      if(a.status==="fulfilled")setAI(a.value.configured);
      if(latest.status==="fulfilled"){
        if(!scoreRef.current)resetFromSnapshot(latest.value);
        else setBalls(old=>{
          const updated=new Map(latest.value.balls.filter(b=>b.seq<=cursor.current).map(b=>[b.seq,b]));
          // Retain every delivered event within the display window; merge completed commentary.
          for(const b of old)if(!updated.has(b.seq)||b.commentarySource==="ai")updated.set(b.seq,b);
          return [...updated.values()].sort((x,y)=>x.seq-y.seq).slice(-120);
        });
      }
    }
    function connect(){
      if(disposed)return;
      if(!navigator.onLine){setConnection("offline");return;}
      caughtUp=false;
      setConnection(scoreRef.current?"replaying":"connecting");
      const protocol=location.protocol==="https:"?"wss:":"ws:";
      const ws=new WebSocket(`${protocol}//${location.host}/ws?matchId=demo&since=${cursor.current}`);
      socket=ws;
      ws.onmessage=raw=>{
        if(disposed||socket!==ws)return;
        let event:MatchEvent;try{event=JSON.parse(raw.data);}catch{return;}
        if(event.type==="ball"){
          if(event.seq<=cursor.current)return;
          if(event.seq!==cursor.current+1){socket?.close(4000,"Sequence gap");return;}
          const live=socket?.readyState===WebSocket.OPEN&&caughtUp;
          cursor.current=event.seq;scoreRef.current=event.score;setScore(event.score);
          setBalls(old=>[...old.filter(b=>b.seq!==event.seq),event].slice(-120));
          if(live&&notify.current&&event.wicket&&"Notification" in window&&Notification.permission==="granted"&&document.hidden){
            // Only announce fresh live wickets, not replayed historical balls.
            if(Date.now()-Date.parse(event.createdAt)<5000)try{new Notification("Wicket! Krikbuzz Live",{body:`${event.striker} is out · ${event.score.batting} ${event.score.runs}/${event.score.wickets}`,icon:"/icon.svg"});}catch{/* unsupported platforms */}
          }
        }else if(event.type==="ready"){
          if(event.seq<cursor.current){
            void api<Snapshot>(MATCH).then(data=>{if(!disposed){resetFromSnapshot(data);socket?.close(4001,"Cursor reset");}}).catch(()=>socket?.close());
            return;
          }
          caughtUp=true;delay=500;setConnection("live");setReadyTick(n=>n+1);void refresh();
        }else if(event.type==="commentary"){
          setBalls(old=>old.map(b=>b.seq===event.seq?{...b,commentary:event.commentary,commentarySource:"ai"}:b));
        }else if(event.type==="chat"){addChat(event.message);}
        else if(event.type==="leaderboard"){setLeaders(event.leaderboard);}
        else if(event.type==="summary"){setSummaries(old=>[event.summary,...old.filter(s=>s.innings!==event.summary.innings)].sort((a,b)=>b.innings-a.innings).slice(0,4));}
      };
      ws.onerror=()=>ws.close();
      ws.onclose=()=>{if(disposed||socket!==ws)return;setConnection("offline");if(navigator.onLine){timer=window.setTimeout(connect,delay);delay=Math.min(delay*2,10000);}};
    }
    async function init(){
      if(!scoreRef.current){
        try{const data=await api<Snapshot>(MATCH);if(!disposed)resetFromSnapshot(data);}catch{/* WebSocket can still recover */}
      }
      if(!disposed)connect();
    }
    const offline=()=>{clearTimeout(timer);setConnection("offline");socket?.close();};
    const online=()=>{clearTimeout(timer);const old=socket;socket=undefined;old?.close();connect();};
    window.addEventListener("offline",offline);window.addEventListener("online",online);
    void init();
    return()=>{disposed=true;clearTimeout(timer);socket?.close();window.removeEventListener("offline",offline);window.removeEventListener("online",online);};
  },[restart,addChat]);
  return {score,balls,connection,chat,leaders,summaries,ai,readyTick,addChat,refreshLeaders,reconnect,notify};
}
