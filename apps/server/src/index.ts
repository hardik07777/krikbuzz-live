import { config } from "./config.js";
import { openStore } from "./db/store.js";
import { createRuntime } from "./runtime.js";
const db=openStore(config.DATABASE_PATH);
const runtime=createRuntime(db);
await runtime.auth.seedAdmin(config.ADMIN_EMAIL,config.ADMIN_PASSWORD);
if(config.REDIS_URL)await runtime.startRedis(config.REDIS_URL);
runtime.server.listen(config.PORT,"0.0.0.0",()=>{
  console.log(`Krikbuzz Live API and WebSocket on http://localhost:${config.PORT}`);
  if(config.SIMULATOR_ENABLED==="true")runtime.startSimulator(config.SIMULATOR_INTERVAL_MS);
});
let stopping=false;
for(const signal of ["SIGINT","SIGTERM"] as const)process.on(signal,async()=>{
  if(stopping)return;stopping=true;await runtime.close();db.close();process.exit(0);
});
