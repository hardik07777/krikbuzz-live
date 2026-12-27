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
  for(const width of [320,390,768,1440]){
    await page.setViewportSize({width,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`Viewport overflow at ${width}px`);
    assert.ok(await page.locator(".score-digits").isVisible(),`Score hidden at ${width}px`);
    assert.ok(await page.locator(".feed-tabs").evaluate(el=>el.getBoundingClientRect().top<innerHeight),`Commentary below the first screen at ${width}px`);
  }
  await page.setViewportSize({width:1440,height:1000});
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
  // Keep a signed-out mobile reader on Live while chat history loads.
  const readerContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const reader=await readerContext.newPage();
  await reader.goto(base);
  await reader.getByRole("status").filter({hasText:"Live"}).waitFor();
  const readerNav=reader.getByRole("navigation",{name:"Match sections"});
  const readerFeed=reader.locator(".chat-feed");
  for(let index=1;index<=3;index++){
    const message=`Delivery ${index}. `+"Great cricket from both teams today. ".repeat(6);
    await page.getByLabel("Chat message",{exact:true}).fill(message);
    await page.getByRole("button",{name:"Send chat message"}).click();
    await readerFeed.getByText(message,{exact:true}).waitFor({state:"attached"});
  }
  await readerNav.getByRole("button",{name:"Chat",exact:true}).click();
  await reader.getByRole("button",{name:"Sign in to join chat"}).click();
  await reader.locator("dialog").waitFor();
  await reader.keyboard.press("Escape");
  await reader.locator("dialog").waitFor({state:"hidden"});
  assert.equal(await readerFeed.getByText("Fantastic match!",{exact:true}).count(),1);
  const feedPosition=el=>({top:el.scrollTop,remaining:el.scrollHeight-el.clientHeight-el.scrollTop});
  const openedPosition=await readerFeed.evaluate(feedPosition);
  assert.ok(openedPosition.remaining<=1,`Opening mobile chat left ${openedPosition.remaining}px below the viewport`);
  await readerFeed.evaluate(el=>{el.scrollTop=0;});
  await readerContext.setOffline(true);
  await reader.getByRole("status").filter({hasText:"Offline"}).waitFor();
  await page.getByLabel("Chat message",{exact:true}).fill("Posted while the reader was offline.");
  await page.getByRole("button",{name:"Send chat message"}).click();
  const missed=page.locator(".chat-feed").getByText("Posted while the reader was offline.",{exact:true});
  await missed.waitFor();
  assert.equal(await readerFeed.getByText("Posted while the reader was offline.",{exact:true}).count(),0);
  await readerContext.setOffline(false);
  await readerFeed.getByText("Posted while the reader was offline.",{exact:true}).waitFor({state:"attached"});
  assert.equal((await readerFeed.evaluate(feedPosition)).top,0,"Reconnection moved the reader away from older messages");
  assert.equal(await missed.count(),1,"POST and WebSocket rendered the same message twice");
  await readerContext.close();
  const composer=page.getByLabel("Chat message",{exact:true});
  await composer.fill("Draft to keep during reconnect");
  await context.setOffline(true);
  await page.waitForFunction(()=>document.querySelector("#chat-input")?.disabled);
  assert.ok(await page.getByRole("button",{name:"Send chat message"}).isDisabled());
  await context.setOffline(false);
  await page.waitForFunction(()=>document.querySelector("#chat-input")?.disabled===false);
  assert.equal(await composer.inputValue(),"Draft to keep during reconnect");
  await composer.clear();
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
  const filter=page.getByLabel("Filter recent deliveries");
  for(const [option,selector] of [["Wickets",".wicket"],["Boundaries",".boundary,.six"]]){
    await filter.selectOption(option);
    assert.ok(await page.locator(".delivery").evaluateAll((rows,match)=>rows.every(row=>row.querySelector(match)),selector));
  }
  await filter.selectOption("All balls");
  await page.getByRole("button",{name:"Scorecard"}).click();
  await page.getByRole("heading",{name:"Batting scorecard"}).waitFor();
  await page.setViewportSize({width:320,height:640});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
  await page.getByRole("button",{name:"Commentary"}).click();
  await page.locator(".delivery").first().waitFor();
  await page.setViewportSize({width:390,height:844});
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
