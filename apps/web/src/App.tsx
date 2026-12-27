import {Icon} from "./components/Icon";
import {useEffect,useState} from "react";
import type {AuthResponse,User} from "@krikbuzz/shared";
import {api,MATCH,post,readLocal,writeLocal} from "./api";
import {useMatch} from "./hooks/useMatch";
import {AuthDialog} from "./components/AuthDialog";
import {Scoreboard} from "./components/Scoreboard";
import {Feed} from "./components/Feed";
import {Predictions} from "./components/Predictions";
import {FanChat} from "./components/FanChat";
import {Ask} from "./components/Ask";

type Tab="live"|"predict"|"chat"|"ask";
const tabs:{id:Tab;label:string;anchor:string}[]=[{id:"live",label:"Live",anchor:"feed"},{id:"predict",label:"Predict",anchor:"predictions"},{id:"chat",label:"Chat",anchor:"chat"},{id:"ask",label:"Ask",anchor:"ask"}];
export default function App(){
  const match=useMatch();const [auth,setAuth]=useState<AuthResponse|null>(()=>readLocal("krikbuzz-auth"));
  const [showAuth,setShowAuth]=useState(false),[tab,setTab]=useState<Tab>("live"),[notification,setNotification]=useState<"off"|"local"|"push">("off"),[actionError,setActionError]=useState(""),[simulateBusy,setSimulateBusy]=useState(false);
  const online=match.connection==="live";
  useEffect(()=>{if(auth)writeLocal("krikbuzz-auth",auth);else try{localStorage.removeItem("krikbuzz-auth");}catch{};},[auth]);
  useEffect(()=>{if(!auth)return;let cancel=false;api<{user:User}>("/api/auth/me",{},auth.token).then(({user})=>{if(!cancel&&user.role!==auth.user.role)setAuth({...auth,user});}).catch(err=>{if(!cancel&&/token|sign in/i.test(err.message))setAuth(null);});return()=>{cancel=true;};},[auth,match.readyTick]);
  useEffect(()=>{match.notify.current=notification==="local";},[notification,match.notify]);
  useEffect(()=>{if("serviceWorker" in navigator)void navigator.serviceWorker.getRegistration().then(reg=>reg?.pushManager.getSubscription()).then(sub=>{if(sub)setNotification("push");}).catch(()=>{});},[]);
  function selectTab(next:Tab,anchor:string){
    setTab(next);
    const behavior=window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth";
    if(next==="live") window.scrollTo({top:0,behavior});
    else requestAnimationFrame(()=>document.getElementById(anchor)?.scrollIntoView({behavior,block:"start"}));
  }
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
      <a className="brand" href="#" onClick={()=>setTab("live")} aria-label="Krikbuzz Live home"><img src="/icon.svg" width="44" alt=""/><span>Krikbuzz<span className="brand-live">Live</span></span></a>
      <nav className="desktop-nav" aria-label="Match navigation">{tabs.map(t=><button key={t.id} className={tab===t.id?"nav-active":""} onClick={()=>selectTab(t.id,t.anchor)}><Icon name={t.id}/>{{live:"Live match",predict:"Predict",chat:"Fan chat",ask:"Ask"}[t.id]}</button>)}</nav>
      <div className="header-actions"><div className="meta-actions"><button className="secondary compact" onClick={notify} aria-pressed={notification!=="off"} title={notification==="push"?"Web Push enabled":notification==="local"?"Alerts while site is open":"Enable wicket alerts"} aria-label="Wicket alerts"><Icon name="bell"/></button></div>{auth?<button className="secondary sign-in" onClick={()=>setAuth(null)} title={`Signed in as ${auth.user.name}; sign out`}><Icon name="user"/>Sign out</button>:<button className="primary sign-in" onClick={()=>setShowAuth(true)}><Icon name="user"/>Sign in</button>}</div>
    </div></header>
    <main className="main">

      {auth?.user.role==="admin"&&<button className="secondary compact simulate" disabled={simulateBusy||!online} onClick={simulate}>Simulate ball</button>}
      {actionError&&<div className="banner error" role="alert">{actionError}<button className="icon-btn" onClick={()=>setActionError("")} aria-label="Dismiss error">×</button></div>}
      {match.connection!=="live"&&<div className="banner"><span role="status">{match.connection==="offline"?(match.score?"Offline. Showing the last saved score.":"Offline. Waiting for a connection.") :match.connection==="replaying"?"Catching up on missed deliveries…":"Connecting to the match…"}</span><button className="secondary compact" onClick={match.reconnect}>Retry</button></div>}
      {match.score?<Scoreboard status={label} score={match.score} balls={match.balls}/>:<div className="panel loading" role="status"><div className="skeleton"/><div className="skeleton shorter"/><p>{match.connection==="offline"?"No saved score yet. Start the server and retry.":"Loading the live score…"}</p></div>}
      <nav className="mobile-nav" aria-label="Match sections">{tabs.map(t=><button key={t.id} aria-pressed={tab===t.id} onClick={()=>selectTab(t.id,t.anchor)} className={tab===t.id?"nav-active":""}><Icon name={t.id}/>{t.label}</button>)}</nav>
      <div className={`columns tab-${tab}`}>
        <div className="live-column"><Feed score={match.score} balls={match.balls} summaries={match.summaries} ai={match.ai}/></div>
        <aside className="side-column">
          <div className="predict-section"><Predictions score={match.score} auth={auth} leaders={match.leaders} online={online} readyTick={match.readyTick} signIn={()=>setShowAuth(true)} refreshLeaders={match.refreshLeaders}/></div>
          <div className="chat-section"><FanChat messages={match.chat} auth={auth} online={online} signIn={()=>setShowAuth(true)} addChat={match.addChat}/></div>
          <div className="ask-section"><Ask online={online} ai={match.ai}/></div>
        </aside>
      </div>
      <footer className="match-footer">
        <div className="footer-main">
          <div>
            <a className="brand footer-brand" href="#" onClick={()=>setTab("live")} aria-label="Krikbuzz Live home">
              <img src="/icon.svg" width="32" height="27" alt=""/>
              <span>Krikbuzz<span className="brand-live">Live</span></span>
            </a>
            <p>Simulated cricket match feed</p>
          </div>
          <nav aria-label="Footer match navigation">
            {tabs.map(t=><button key={t.id} onClick={()=>selectTab(t.id,t.anchor)}>{t.id==="chat"?"Fan chat":t.label}</button>)}
          </nav>
        </div>
        <div className="footer-meta">
          <span>Unofficial demo</span>
          {match.score&&<span>Update #{match.score.seq}</span>}
        </div>
      </footer>
    </main>
    {showAuth&&<AuthDialog onClose={()=>setShowAuth(false)} onSuccess={r=>{setAuth(r);setShowAuth(false);}}/>}
  </div>;
}
