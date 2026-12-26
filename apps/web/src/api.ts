import type { AuthResponse } from "@krikbuzz/shared";
export const MATCH="/api/matches/demo";
export async function api<T>(path:string,options:RequestInit={},token?:string):Promise<T>{
  const headers=new Headers(options.headers);
  if(options.body)headers.set("Content-Type","application/json");
  if(token)headers.set("Authorization",`Bearer ${token}`);
  const response=await fetch(path,{...options,headers,signal:options.signal??AbortSignal.timeout(12000)});
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(data.error??`Request failed (${response.status})`);
  return data as T;
}
export const post=<T>(path:string,body:unknown,token?:string)=>api<T>(path,{method:"POST",body:JSON.stringify(body)},token);
export const authRequest=(mode:"login"|"signup",values:unknown)=>post<AuthResponse>(`/api/auth/${mode}`,values);
export function readLocal<T>(key:string):T|null{try{return JSON.parse(localStorage.getItem(key)??"null") as T|null;}catch{return null;}}
export function writeLocal(key:string,value:unknown){try{localStorage.setItem(key,JSON.stringify(value));}catch{/* private mode */}}
