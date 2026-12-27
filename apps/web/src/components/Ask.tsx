import {Icon} from "./Icon";
import {useState} from "react";
import {MATCH,post} from "../api";
type Recognition={lang:string;interimResults:boolean;start():void;onresult:((e:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null;onerror:((e:unknown)=>void)|null;onend:(()=>void)|null};
type SpeechWindow=Window&{SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
export function Ask({online,ai}:{online:boolean;ai:boolean}){
  const [question,setQuestion]=useState(""),[answer,setAnswer]=useState(""),[asked,setAsked]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[listening,setListening]=useState(false);
  const speech=window as SpeechWindow,RecognitionClass=speech.SpeechRecognition??speech.webkitSpeechRecognition;
  async function ask(value:string){if(!value.trim()||!online||busy)return;setBusy(true);setError("");setAsked(value);setAnswer("");try{const r=await post<{answer:string}>(MATCH+"/ask",{question:value});setAnswer(r.answer);}catch(err){setError((err as Error).message);}finally{setBusy(false);}}
  function listen(){if(!RecognitionClass)return;try{const mic=new RecognitionClass();mic.lang="en-IN";mic.interimResults=false;mic.onresult=e=>{setQuestion(e.results[0][0].transcript);};mic.onerror=()=>{setError("Voice input unavailable. Check microphone permissions.");setListening(false);};mic.onend=()=>setListening(false);mic.start();setListening(true);}catch{setError("Could not start voice input.");}}
  return <section className="panel ask-panel" id="ask"><div className="panel-head"><div><h2><span className="spark">✦</span> Ask the match</h2><p className="muted">Answers from the stored scorecard.</p></div><span className="soft-tag">{ai?"AI-grounded":"Data mode"}</span></div>
    <div className="suggestions">{["Who is the top scorer?","Current run rate?","What was the last ball?"].map(q=><button onClick={()=>{setQuestion(q);void ask(q);}} disabled={!online||busy} key={q}>{q}</button>)}</div>
    {(asked||busy)&&<div className="answer" aria-live="polite"><strong>{asked}</strong><p>{busy?"Checking match data…":answer||"Unable to answer right now."}</p></div>}
    <form className="chat-form" onSubmit={e=>{e.preventDefault();void ask(question);}}><label className="sr-only" htmlFor="ask-input">Ask a question</label><input id="ask-input" placeholder="Ask a match question" maxLength={300} value={question} onChange={e=>setQuestion(e.target.value)} disabled={!online||busy}/>{RecognitionClass&&<button type="button" className="icon-btn mic" aria-label="Speak your question" onClick={listen} disabled={listening||!online}>{listening?"…":<Icon name="mic"/>}</button>}<button className="primary" disabled={!online||busy||!question.trim()}>Ask</button></form>
    {error&&<p className="error" role="alert">{error}</p>}
  </section>;
}
