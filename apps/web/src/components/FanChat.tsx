import {Icon} from "./Icon";
import {useEffect,useLayoutEffect,useRef,useState} from "react";
import type {AuthResponse,ChatMessage} from "@krikbuzz/shared";
import {MATCH,post} from "../api";
export function FanChat({messages,auth,online,signIn,addChat}:{messages:ChatMessage[];auth:AuthResponse|null;online:boolean;signIn:()=>void;addChat:(m:ChatMessage)=>void}){
  const [text,setText]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const feed=useRef<HTMLDivElement>(null);
  const followLatest=useRef(true);

  function scrollToLatest(element: HTMLDivElement){
    if(followLatest.current&&element.clientHeight>0) element.scrollTop=element.scrollHeight;
  }

  useLayoutEffect(()=>{
    if(feed.current) scrollToLatest(feed.current);
  },[messages]);

  useEffect(()=>{
    const element=feed.current;
    if(!element) return;
    // Mobile navigation hides the feed without unmounting it.
    const observer=new ResizeObserver(()=>scrollToLatest(element));
    observer.observe(element);
    return ()=>observer.disconnect();
  },[]);

  async function submit(e:React.FormEvent){
    e.preventDefault();
    if(!auth){signIn();return;}
    const messageText=text.trim();
    if(!online||busy||!messageText) return;
    setBusy(true);
    setError("");
    try{
      const {message}=await post<{message:ChatMessage}>(MATCH+"/chat",{text:messageText},auth.token);
      followLatest.current=true;
      addChat(message);
      setText("");
    }catch(err){
      setError((err as Error).message);
    }finally{
      setBusy(false);
    }
  }

  return <section className="panel" id="chat"><div className="panel-head"><div><h2><Icon name="chat"/>Fan chat</h2><p className="muted">The stands, in your pocket.</p></div><span className="soft-tag">Moderated</span></div><div className="chat-feed" ref={feed} aria-label="Fan messages" onScroll={event=>{
    const element=event.currentTarget;
    if(element.clientHeight>0) followLatest.current=element.scrollHeight-element.scrollTop-element.clientHeight<60;
  }}>
    {!messages.length?<div className="empty chat-empty">It's quiet in the stands. Start the conversation.</div>:messages.map(m=><div className="chat-message" key={m.id}><span className="avatar">{m.name.slice(0,2).toUpperCase()}</span><div><div className="message-meta"><strong>{m.name}</strong><time dateTime={m.createdAt}>{new Date(m.createdAt).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</time></div><p>{m.text}</p></div></div>)}</div>
    {auth?<form onSubmit={submit} className="chat-form"><label className="sr-only" htmlFor="chat-input">Chat message</label><input id="chat-input" value={text} maxLength={300} onChange={e=>setText(e.target.value)} placeholder="Say something…" disabled={!online||busy}/><button className="primary" disabled={!online||busy||!text.trim()} aria-label="Send chat message">{busy?"…":"Send"}</button></form>:<button className="secondary full" onClick={signIn}>Sign in to join chat</button>}
    {error&&<p className="error" role="alert">{error}</p>}<p className="fineprint">Keep it respectful · 5 messages / 10 sec</p>
  </section>;
}
