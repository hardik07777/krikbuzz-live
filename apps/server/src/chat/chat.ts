import type { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import type { ChatMessage,User } from "@krikbuzz/shared";
import { transaction } from "../db/store.js";
import { HttpError } from "../errors.js";
import type { Matches } from "../matches/matches.js";

// This is a deliberately conservative fallback, not a substitute for model moderation.
export function locallyAbusive(text:string):boolean {
  const normalized=text.normalize("NFKC").toLowerCase().replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g,"").replace(/[@4]/g,"a").replace(/[0]/g,"o").replace(/[1!]/g,"i").replace(/[$5]/g,"s");
  return /\b(?:fuck(?:ing|er)?|bitch(?:es)?|asshole|idiot|moron|retard(?:ed)?|cunt|bastard|chutiya|madarchod|behenchod|bhosdike|nigg[a-z]*|fagg?[a-z]*|kike)\b/i.test(normalized)
    || /\b(?:kill yourself|go die|i will kill|i'll kill|you deserve to die|go to hell)\b/i.test(normalized);
}
export function createChat(db:DatabaseSync,matches:Matches,moderate:(text:string)=>Promise<boolean>){
  function list(matchId:string):ChatMessage[]{
    matches.state(matchId);
    return db.prepare("SELECT c.*,u.name FROM chat c JOIN users u ON u.id=c.user_id WHERE c.match_id=? ORDER BY c.created_at DESC,c.rowid DESC LIMIT 80").all(matchId).reverse().map(row=>({
      id:String(row.id),matchId:String(row.match_id),userId:String(row.user_id),name:String(row.name),text:String(row.text),createdAt:String(row.created_at)
    }));
  }
  async function send(matchId:string,user:User,text:string):Promise<ChatMessage>{
    matches.state(matchId);
    transaction(db,()=>{
      const now=Date.now();
      db.prepare("DELETE FROM chat_attempts WHERE at<=?").run(now-10000);
      const count=Number(db.prepare("SELECT COUNT(*) AS count FROM chat_attempts WHERE user_id=? AND at>?").get(user.id,now-10000)!.count);
      if(count>=5)throw new HttpError(429,"Slow down: five messages per ten seconds.");
      db.prepare("INSERT INTO chat_attempts(user_id,at) VALUES(?,?)").run(user.id,now);
    });
    if(locallyAbusive(text)||!(await moderate(text)))throw new HttpError(422,"Message blocked by moderation. Keep the conversation respectful.");
    const message={id:randomUUID(),matchId,userId:user.id,name:user.name,text,createdAt:new Date().toISOString()};
    db.prepare("INSERT INTO chat(id,match_id,user_id,text,created_at) VALUES(?,?,?,?,?)").run(message.id,matchId,user.id,text,message.createdAt);
    return message;
  }
  return {list,send};
}
