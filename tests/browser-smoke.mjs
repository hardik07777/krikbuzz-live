import {chromium} from "playwright";
import {spawn} from "node:child_process";
import {existsSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import assert from "node:assert/strict";
const cwd=resolve("apps/server");
const dir=mkdtempSync(join(tmpdir(),"krikbuzz-e2e-"));
const port=Number(process.env.E2E_PORT||4187);
const base=`http://127.0.0.1:${port}`;
const server=spawn(process.execPath,["dist/index.js"],{cwd,env:{...process.env,PORT:String(port),NODE_ENV:"production",JWT_SECRET:"browser-test-secret-only-1234567890abcdef",DATABASE_PATH:join(dir,"test.sqlite"),CLIENT_URL:base,SIMULATOR_ENABLED:"true",SIMULATOR_INTERVAL_MS:"1800",GEMINI_API_KEY:"",AI_REQUIRED:"false",REDIS_URL:"",VAPID_PUBLIC_KEY:"",VAPID_PRIVATE_KEY:""},stdio:"inherit"});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let browser;
try{
  for(let i=0;i<50;i++){try{const r=await fetch(base+"/api/health");if(r.ok)break;}catch{}if(i===49)throw new Error("Test server did not start");await sleep(200);}
  const executablePath=process.env.CHROMIUM_PATH||undefined;
  browser=await chromium.launch({executablePath,headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
  const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:"allow"});
  const page=await context.newPage();
  const errors=[];page.on("pageerror",err=>errors.push(err.message));page.on("console",msg=>{if(msg.type()==="error")console.log("browser:",msg.text())});
  await page.goto(base);
  await page.getByRole("status").filter({hasText:"Live"}).waitFor();
  await page.locator(".delivery").first().waitFor();
  assert.ok((await page.locator(".score-digits").textContent()).includes("/"));
  await page.screenshot({path:join(dir,"desktop.png"),fullPage:true});
  if(process.env.E2E_SCREENSHOT_DIR)await page.screenshot({path:join(process.env.E2E_SCREENSHOT_DIR,"desktop.png"),fullPage:true});
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await page.locator(".switch").getByRole("button",{name:"Create account"}).click();
  await page.getByLabel("Name",{exact:true}).fill("Smoke Fan");
  await page.getByLabel("Email",{exact:true}).fill("smoke@example.test");
  await page.getByLabel("Password",{exact:true}).fill("test-password-123");
  await page.locator("dialog form").getByRole("button",{name:"Create account"}).click();
  await page.getByRole("button",{name:"Sign out",exact:true}).waitFor();
  // Pick the upcoming over; if a delivery closes the window, try the next one.
  for(let i=0;i<3;i++){
    const bucket=page.locator(".bucket").filter({hasText:"6-10"});
    await bucket.click();
    await page.getByRole("button",{name:"Lock prediction",exact:true}).click();
    try{await page.locator(".history").waitFor({timeout:2500});break;}catch{if(i===2)throw new Error("Prediction was not saved");}
  }
  await page.getByLabel("Chat message",{exact:true}).fill("Fantastic match!");
  await page.getByRole("button",{name:"Send chat message"}).click();
  await page.locator(".chat-feed").getByText("Fantastic match!",{exact:true}).waitFor();
  await page.getByRole("button",{name:"Who is the top scorer?",exact:true}).click();
  await page.waitForFunction(()=>{const p=document.querySelector(".answer p");return !!p&&p.textContent!=="Checking match data…";});
  assert.ok((await page.locator(".answer p").textContent()).length>10);
  // Mobile: verify responsive navigation and no horizontal document overflow.
  await page.setViewportSize({width:390,height:844});
  const nav=page.getByRole("navigation",{name:"Match sections"});
  await nav.getByRole("button",{name:"Chat",exact:true}).click();
  assert.ok(await page.locator("#chat").isVisible());
  await nav.getByRole("button",{name:"Ask",exact:true}).click();
  assert.ok(await page.locator("#ask").isVisible());
  await nav.getByRole("button",{name:"Live",exact:true}).click();
  assert.ok(await page.locator("#feed").isVisible());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  await page.evaluate(()=>window.scrollTo(0,0));
  if(process.env.E2E_SCREENSHOT_DIR)await page.screenshot({path:join(process.env.E2E_SCREENSHOT_DIR,"mobile.png"),fullPage:true});
  // PWA: wait for the installed shell and verify a full offline reload.
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{timeout:15000});
  await page.waitForFunction(()=>!!localStorage.getItem("krikbuzz-score-v1"));
  console.log("PWA cached assets:",await page.evaluate(async()=>{const keys=await caches.keys();return (await Promise.all(keys.map(async k=>(await (await caches.open(k)).keys()).map(r=>new URL(r.url).pathname)))).flat();}));
  await context.setOffline(true);
  await page.reload({waitUntil:"domcontentloaded"});
  try{await page.locator(".score-digits").waitFor({timeout:10000});}catch(err){console.log("Offline page:",(await page.content()).slice(0,1500));throw err;}
  await page.getByRole("status").filter({hasText:"Offline"}).waitFor({timeout:20000});
  const offlineSeq=await page.evaluate(()=>JSON.parse(localStorage.getItem("krikbuzz-score-v1")).score.seq);
  await context.setOffline(false);
  await page.getByRole("status").filter({hasText:"Live"}).waitFor({timeout:20000});
  await page.waitForFunction(seq=>JSON.parse(localStorage.getItem("krikbuzz-score-v1")).score.seq>seq,offlineSeq,{timeout:10000});
  assert.equal(errors.length,0,errors.join("; "));
  console.log("PASS: desktop/mobile UI, signup, predictions, chat, Ask, offline reload and reconnection, zero page errors");
  await context.close();
}finally{await browser?.close();server.kill("SIGTERM");await new Promise(r=>{if(server.exitCode!==null)r();else server.once("exit",r);});rmSync(dir,{recursive:true,force:true});}
