import {useEffect,useState} from "react";
import type {AuthResponse,User} from "@krikbuzz/shared";
import {api,MATCH,post,readLocal,writeLocal} from "./api";
import {useMatch} from "./hooks/useMatch";
import {AuthDialog} from "./components/AuthDialog";
import {BattingTable,Scoreboard} from "./components/Scoreboard";
import {Feed} from "./components/Feed";
import {Predictions} from "./components/Predictions";
import {FanChat} from "./components/FanChat";
import {Ask} from "./components/Ask";

type Tab="live"|"predict"|"chat"|"ask";
const tabs:{id:Tab;label:string;icon:string;anchor:string}[]=[{id:"live",label:"Live",icon:"◉",anchor:"feed"},{id:"predict",label:"Predict",icon:"◇",anchor:"predictions"},{id:"chat",label:"Chat",icon:"◌",anchor:"chat"},{id:"ask",label:"Ask",icon:"✦",anchor:"ask"}];
export default function App(){
  const match=useMatch();const [auth,setAuth]=useState<AuthResponse|null>(()=>readLocal("krikbuzz-auth"));
  const [showAuth,setShowAuth]=useState(false),[tab,setTab]=useState<Tab>("live"),[notification,setNotification]=useState<"off"|"local"|"push">("off"),[actionError,setActionError]=useState(""),[simulateBusy,setSimulateBusy]=useState(false);
  const online=match.connection==="live";
  useEffect(()=>{if(auth)writeLocal("krikbuzz-auth",auth);else try{localStorage.removeItem("krikbuzz-auth");}catch{};},[auth]);
  useEffect(()=>{if(!auth)return;let cancel=false;api<{user:User}>("/api/auth/me",{},auth.token).then(({user})=>{if(!cancel&&user.role!==auth.user.role)setAuth({...auth,user});}).catch(err=>{if(!cancel&&/token|sign in/i.test(err.message))setAuth(null);});return()=>{cancel=true;};},[auth,match.readyTick]);
  useEffect(()=>{match.notify.current=notification==="local";},[notification,match.notify]);
  useEffect(()=>{if("serviceWorker" in navigator)void navigator.serviceWorker.getRegistration().then(reg=>reg?.pushManager.getSubscription()).then(sub=>{if(sub)setNotification("push");}).catch(()=>{});},[]);
  function selectTab(next:Tab,anchor:string){setTab(next);if(window.matchMedia("(min-width: 840px)").matches)document.getElementById(anchor)?.scrollIntoView({behavior:"smooth",block:"start"});}
  async function notify(){
    setActionError("");
    if(!("Notification" in window)){setActionError("Notifications are unavailable in this browser.");return;}
    try{
      const registration="serviceWorker" in navigator?await navigator.serviceWorker.getRegistration():undefined;
      if(notification!=="off"){
        if(notification==="push"&&registration){
          const sub=await registration.pushManager.getSubscription();
          if(sub){if(auth)await api(MATCH+"/push",{method:"DELETE",body:JSON.stringify({endpoint:sub.endpoint})},auth.token).catch(()=>{});await sub.unsubscribe();}
        }
        setNotification("off");return;
      }
      const permission=await Notification.requestPermission();
      if(permission!=="granted"){setActionError("Notification permission was not granted.");return;}
      const {publicKey}=await api<{publicKey:string|null}>("/api/push/config").catch(()=>({publicKey:null}));
      if(publicKey&&registration&&"PushManager" in window){
        if(!auth){setShowAuth(true);setActionError("Sign in, then enable wicket alerts again.");return;}
        const raw=atob(publicKey.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(publicKey.length/4)*4,"="));
        const key=Uint8Array.from(raw,c=>c.charCodeAt(0));
        const sub=await registration.pushManager.getSubscription()??await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
        await post(MATCH+"/push",sub.toJSON(),auth.token);setNotification("push");
      }else{setNotification("local");}
    }catch(err){setActionError((err as Error).message||"Notifications unavailable.");}
  }
  async function simulate(){if(!auth)return;setSimulateBusy(true);setActionError("");try{await post(MATCH+"/simulate",{},auth.token);}catch(err){setActionError((err as Error).message);}finally{setSimulateBusy(false);}}
  const label=match.connection==="live"?"Live":match.connection==="offline"?"Offline":match.connection==="replaying"?"Catching up":"Connecting";
  return <div className="app">
    <header className="site-header"><div className="header-inner">
      <a className="brand" href="#" onClick={()=>setTab("live")} aria-label="Krikbuzz Live home"><span className="brand-mark">K<span>.</span></span><span>Krikbuzz<span className="brand-live">Live</span></span></a>
      <nav className="desktop-nav" aria-label="Match navigation">{tabs.map(t=><button key={t.id} className={tab===t.id?"nav-active":""} onClick={()=>selectTab(t.id,t.anchor)}>{t.label}</button>)}</nav>
      <div className="header-actions"><span className={`status-pill ${match.connection}`} role="status"><i/>{label}</span>{auth?<button className="secondary sign-in" onClick={()=>setAuth(null)} title={`Signed in as ${auth.user.name}; sign out`}>Sign out</button>:<button className="primary sign-in" onClick={()=>setShowAuth(true)}>Sign in</button>}</div>
    </div></header>
    <main className="main">
      <div className="topline"><div className="breadcrumb">Cricket <span>›</span> Live match centre</div><div className="meta-actions">{auth?.user.role==="admin"&&<button className="secondary compact" disabled={simulateBusy||!online} onClick={simulate}>Simulate ball</button>}<button className="secondary compact" onClick={notify} aria-pressed={notification!=="off"} title={notification==="push"?"Web Push enabled":notification==="local"?"Alerts while site is open":"Enable wicket alerts"}>{notification!=="off"?"✓ Wicket alerts":"Wicket alerts"}</button></div></div>
      {actionError&&<div className="banner error" role="alert">{actionError}<button className="icon-btn" onClick={()=>setActionError("")} aria-label="Dismiss error">×</button></div>}
      {match.connection!=="live"&&<div className="banner" role="status"><span>{match.connection==="offline"?"Connection lost. Showing your last score; reconnecting automatically.":match.connection==="replaying"?"Catching up on missed deliveries…":"Connecting to the demo match…"}</span><button className="secondary compact" onClick={match.reconnect}>Retry</button></div>}
      {match.score?<Scoreboard score={match.score} balls={match.balls}/>:<div className="panel loading" role="status"><div className="skeleton"/><div className="skeleton shorter"/><p>{match.connection==="offline"?"No saved score yet. Start the server and retry.":"Loading the live score…"}</p></div>}
      <nav className="mobile-nav" aria-label="Match sections">{tabs.map(t=><button key={t.id} aria-pressed={tab===t.id} onClick={()=>selectTab(t.id,t.anchor)} className={tab===t.id?"nav-active":""}><span aria-hidden="true">{t.icon}</span>{t.label}</button>)}</nav>
      <div className={`columns tab-${tab}`}>
        <div className="live-column"><Feed balls={match.balls} summaries={match.summaries} ai={match.ai}/>{match.score&&<BattingTable score={match.score}/>}</div>
        <aside className="side-column">
          <div className="predict-section"><Predictions score={match.score} auth={auth} leaders={match.leaders} online={online} readyTick={match.readyTick} signIn={()=>setShowAuth(true)} refreshLeaders={match.refreshLeaders}/></div>
          <div className="chat-section"><FanChat messages={match.chat} auth={auth} online={online} signIn={()=>setShowAuth(true)} addChat={match.addChat}/></div>
          <div className="ask-section"><Ask online={online} ai={match.ai}/></div>
        </aside>
      </div>
      <footer><span>Krikbuzz Live</span><span>Demo simulation · Not an official match feed</span><span>Sequence #{match.score?.seq??0}</span></footer>
    </main>
    {showAuth&&<AuthDialog onClose={()=>setShowAuth(false)} onSuccess={r=>{setAuth(r);setShowAuth(false);}}/>}
  </div>;
}
