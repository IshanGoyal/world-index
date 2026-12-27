"use strict";
// One supervised review pass. Never promote a capture or modify the catalog.
const fs = require("node:fs");
const { createHash } = require("node:crypto");
const { parseCatalog, inspect, thumbnail, startChrome, resolveHost, allowed, urlFor, cdns } = require("./capture.cjs");
const hosted = require("../src/hosted.js");
const art = require("../play/art.js");
const shell = new URL("https://tabtourist.com/");
const output = "test-results/scenes";
const wait = ms => new Promise(resolve => setTimeout(resolve,ms));

// Retry only confirmed in-page controls. LA and Akwa navigate via links,
// while UCLA requires a form. None of those paths is part of this check.
const targets = [
  ["e1430a32a099", "https://3700.goncaloteixeira.eu/", /\bExplore on foot\b/i, "w", "3"],
  ["437cab632505", "https://www.umasssimulator.com/", /\bExplore Solo\b/i, "w", "v"],
  ["ec06ea8e9719", "https://skywing.dbilotti.chatgpt.site/", /\bFree flight\b/i, null, "v"],
  ["35b3b6dcfb42", "https://adarkroom.doublespeakgames.com/", "#lightButton.button"]
];

function inventory() {
  const catalog = parseCatalog(fs.readFileSync("data/catalog.js","utf8"));
  hosted.extend(catalog.worlds);
  const seen = new Set();
  return targets.map(([id,url,start,key,view]) => {
    const game = hosted.approvals.find(g => g.id === id);
    const w = catalog.worlds.find(w => w.id === id);
    hosted.validate(game,shell.hostname);
    const { checked, expires } = hosted.validity(game);
    if (seen.has(id) || game.hostedUrl !== url || !w || w.url !== game.url ||
        w.name !== game.name || w.maker !== game.maker || (w.repo || null) !== game.repo ||
        (w.status && w.status !== "published") || w.contentAdvisory || w.unconfirmed || w.interstitial ||
        art.path(w,catalog.featured) || Date.now() < checked || Date.now() >= expires)
      throw Error("Ineligible target " + id);
    seen.add(id);
    const site = urlFor(url);
    if (site.origin === shell.origin || cdns.includes(site.hostname)) throw Error("Unexpected origin");
    return { id,site,start,key,view };
  });
}

// All exported pixels come from the trusted, offline compositor. No DOM text,
// raw screenshots, network responses or browser diagnostics in the logs.
function save(id,n,base64) {
  const bytes = Buffer.from(base64,"base64");
  if (bytes.length > 150000 || bytes.toString("base64") !== base64 ||
      bytes.toString("ascii",0,4) !== "RIFF" || bytes.toString("ascii",8,12) !== "WEBP")
    throw Error("Invalid thumbnail");
  const name = id + "-" + n;
  fs.writeFileSync(output + "/" + name + ".webp",bytes);
  const chunks = base64.match(/.{1,3000}/g);
  console.log("SCENE " + name + " " + chunks.length + " " + createHash("sha256").update(bytes).digest("hex"));
  chunks.forEach((part,i) => console.log("PIXELS " + name + " " + i + " " + part));
}

// A Dark Room is a monochrome text game. Require a real post-input change
// and visible narrative alongside the active control, then check both areas
// for ink on paper in the offline compositor. No synthetic copy or overlay.
async function textTile(jpeg) {
  const img=new Image();
  img.src="data:image/jpeg;base64,"+jpeg;
  await img.decode();
  const tile=document.createElement("canvas");
  tile.width=480; tile.height=270;
  const g=tile.getContext("2d");
  g.drawImage(img,0,0,480,270);
  const data=g.getImageData(0,0,480,270).data;
  let light=0;
  const ink=[0,0];
  for (let i=0;i<data.length;i+=4) {
    if (data[i]>232) light++;
    if (data[i]<140) ink[(i/4)%480<250?0:1]++;
  }
  if (light<100000 || Math.min(...ink)<80) return null;
  const image=tile.toDataURL("image/webp",.93);
  return image.startsWith("data:image/webp;base64,")?image.split(",")[1]:null;
}

async function scan({id,site,start,key,view},rules,blank,result) {
  const ip = await resolveHost(site.hostname);
  if (!ip) { result.state = "dns"; return; }
  const browser = await startChrome([ip,...rules]);
  const timer = setTimeout(() => browser.close().catch(()=>{}),95000);
  try {
    const room = id === "35b3b6dcfb42", maze = id === "71b55df338bc";
    const context = await browser.newContext({
      viewport:{width:864,height:486},deviceScaleFactor:room?2:1,
      serviceWorkers:"block",acceptDownloads:false,permissions:[]
    });
    await context.routeWebSocket("**/*",s=>s.close());
    const page = await context.newPage();
    page.setDefaultTimeout(4500);
    context.on("page",p=>p.close().catch(()=>{}));
    let requests=0, bytes=0, navigations=0, ok=false;
    await context.route("**/*",route => {
      const req=route.request();
      if (req.url() === shell.href && req.isNavigationRequest() && req.frame() === page.mainFrame())
        return route.fulfill({contentType:"text/html",body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body,iframe{border:0;margin:0;width:100vw;height:100vh;overflow:hidden}</style><body></body>'});
      if (++requests > 400 || bytes > 96000000 || !allowed(req,site) ||
          (req.isNavigationRequest() && ++navigations > 1)) return route.abort();
      return route.continue();
    });
    page.on("response",resp=>{
      bytes += Number(resp.headers()["content-length"]) || 0;
      if (resp.request().isNavigationRequest() && resp.url()===site.href) ok=resp.ok();
    });
    await page.goto(shell.href);
    await page.evaluate(src=>{
      const f=document.createElement("iframe");
      f.setAttribute("sandbox","allow-scripts allow-same-origin allow-pointer-lock");
      f.setAttribute("credentialless","");
      f.referrerPolicy="no-referrer";
      f.allow="autoplay 'none'; fullscreen 'none'; camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'; usb 'none'";
      f.src=src;
      document.body.append(f);
    },site.href);
    const host=await page.locator("iframe").elementHandle();
    const frame=await host.contentFrame();
    result.state="navigation";
    await frame.waitForURL(u=>u.href.split("#")[0]===site.href,{waitUntil:"domcontentloaded",timeout:12500});
    if (!ok) { result.state="http"; return; }

    async function check() {
      const s=await frame.evaluate(inspect);
      // Nested navigations are still blocked. Permit an invisible, empty
      // iframe only when there is no embedded document visible to capture.
      const nested=frame.childFrames();
      const foreign=nested.some(f=>!["","about:blank","chrome-error://chromewebdata/"].includes(f.url()));
      const visible=nested.length && await frame.locator("iframe:visible,frame:visible").count();
      result.state = frame.url().split("#")[0] !== site.href ? "changed" :
        foreign || visible ? "nested" :
        s.blocked ? s.account ? "account" : "blocked" :
        s.loading ? "loading" : s.menu ? "menu" : s.canvas || s.svg ? "scene" : "document";
      if (result.started && result.state==="menu" && id==="437cab632505" && s.canvas) {
        // UMass's in-game HUD title includes "character select" even when
        // that menu is closed. Require its active movement controls instead.
        const hud=await frame.locator('.view-hint button[title="Open menu, controls & character select"]:visible').count();
        const bike=await frame.locator('.view-hint button[aria-keyshortcuts="B"]:visible').count();
        if (hud && bike && !await frame.locator('dialog:visible,[role=dialog]:visible,[aria-modal=true]:visible').count())
          result.state="scene";
      }
      if (result.started && room && result.state==="document" &&
          await frame.getByText(/stoke fire/i).first().isVisible() &&
          await frame.locator("#notifications:visible").count() &&
          !await frame.locator(".eventPanel:visible, .menu:visible a:focus").count())
        result.state="scene";
      return !["changed","nested","account","blocked"].includes(result.state);
    }
    await wait(1800);
    if (!await check()) return;
    if (start) {
      const target=room ? frame.locator(start).filter({hasText:/^light fire/i}) : frame.getByRole("button",{name:start}).or(frame.locator("button:visible").filter({hasText:start})).first();
      await target.waitFor({state:"visible",timeout:47000}).catch(()=>{});
      if (!await check()) return;
      if (!await target.isVisible()) { result.state="no-start"; return; }
      const el=await target.elementHandle();
      if (await el.evaluate(e=>!!e.closest("a,form,[contenteditable]") || !!e.form || e.hasAttribute("form"))) {
        result.state="form"; return;
      }
      await el.click({timeout:10000});
      await target.waitFor({state:"hidden",timeout:8000});
      result.started=true;
      if (room) await page.mouse.move(810,300);
    }
    let last;
    let attempts=0;
    const until=Date.now()+22500;
    while (Date.now()<until && result.saved<(room?1:2)) {
      await wait(1800);
      if (!await check()) return;
      if (result.state!=="scene") continue;
      const change=(maze?attempts++>0:result.saved>0) && view;
      if (key || change) {
        await host.focus();
        if (await frame.evaluate(()=>!!document.activeElement?.closest("a,form,textarea,input,[contenteditable]"))) return;
        if (change) await page.keyboard.press(view,{delay:maze?420:120});
        if (key) await page.keyboard.press(key,{delay:850});
        await wait(600);
        if (!await check()) return;
        if (result.state!=="scene") continue;
      }
      const clip=room?{x:0,y:0,width:440,height:247.5}:undefined;
      const image=await page.screenshot({type:"jpeg",quality:90,timeout:9000,clip});
      if (!await check()) return;
      if (result.state!=="scene") continue;
      const candidate=await blank.evaluate(room?textTile:thumbnail,image.toString("base64"));
      if (candidate && candidate!==last) {
        save(id,++result.saved,candidate);
        const proof=await blank.evaluate(async data=>{
          const im=new Image();im.src="data:image/webp;base64,"+data;await im.decode();
          const c=document.createElement("canvas");c.width=480;c.height=270;
          c.getContext("2d").drawImage(im,0,0);
          return c.toDataURL("image/jpeg",.85).split(",")[1];
        },candidate);
        proof.match(/.{1,3000}/g).forEach((p,i)=>console.log("PROOF "+id+"-"+result.saved+" "+i+" "+p));
        last=candidate;
      } else if (last) break;
    }
  } finally {
    clearTimeout(timer);
    await browser.close().catch(()=>{});
  }
}

async function main(arg) {
  const jobs=inventory();
  if (arg==="--check") return console.log(jobs.length+" approved targets, four batches");
  if (!/^[0-3]$/.test(arg)) throw Error("Invalid batch");
  fs.mkdirSync(output,{recursive:true});
  const rules=await Promise.all(cdns.map(resolveHost));
  const compositor=await startChrome();
  try {
    const blank=await compositor.newPage();
    await blank.route("**/*",r=>r.abort());
    for (const game of jobs.filter((_,i)=>i%4===Number(arg))) {
      const result={id:game.id,state:"setup",started:false,saved:0};
      try { await scan(game,rules,blank,result); } catch { result.incomplete=true; }
      console.log("REVIEW "+JSON.stringify(result));
    }
  } finally { await compositor.close(); }
}
if(require.main===module) main(process.argv[2]).catch(()=>{console.error("Scene review setup failed");process.exitCode=1;});
