import {useEffect,useRef,useState} from "react";
import type {AuthResponse} from "@krikbuzz/shared";
import {authRequest} from "../api";
export function AuthDialog({onClose,onSuccess}:{onClose:()=>void;onSuccess:(r:AuthResponse)=>void}){
  const dialog=useRef<HTMLDialogElement>(null),[mode,setMode]=useState<"login"|"signup">("login");
  const [name,setName]=useState(""),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  useEffect(()=>{dialog.current?.showModal();return()=>{dialog.current?.close();};},[]);
  async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setError("");try{onSuccess(await authRequest(mode,{name,email,password}));}catch(err){setError((err as Error).message);}finally{setBusy(false);}}
  return <dialog ref={dialog} onCancel={onClose} className="auth-dialog">
    <div className="dialog-head"><div><span className="eyebrow">KRIKBUZZ LIVE</span><h2>{mode==="login"?"Welcome back":"Join the fan club"}</h2></div><button className="icon-btn" aria-label="Close sign-in" onClick={onClose}>×</button></div>
    <div className="switch"><button className={mode==="login"?"active":""} onClick={()=>{setMode("login");setError("");}}>Sign in</button><button className={mode==="signup"?"active":""} onClick={()=>{setMode("signup");setError("");}}>Create account</button></div>
    <form className="auth-form" onSubmit={submit}>
      {mode==="signup"&&<label>Name<input autoComplete="name" value={name} onChange={e=>setName(e.target.value)} required maxLength={60}/></label>}
      <label>Email<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label>
      <label>Password<input type="password" autoComplete={mode==="login"?"current-password":"new-password"} minLength={mode==="signup"?8:1} maxLength={128} required value={password} onChange={e=>setPassword(e.target.value)}/></label>
      {error&&<p role="alert" className="error">{error}</p>}
      <button className="primary" disabled={busy}>{busy?"Please wait…":mode==="login"?"Sign in":"Create account"}</button>
    </form>
  </dialog>;
}
