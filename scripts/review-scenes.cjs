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

// Exact launch and input pairs only. A Dark Room is text-only.
const targets = [
  ["c81cd424aab1", "https://akwa.jiordiviera.me/", /^Play$/i, "w", "v"],
  ["437cab632505", "https://www.umasssimulator.com/", /^Explore Solo$/i, "w", "v"],
  ["a823bd2c501a", "https://maxmbay.github.io/la2point5/", /^Play$/i, "w"],
  ["757edc90a387", "https://georgetownsimulator.netlify.app/", /^Play$/i, "w"],
  ["ec06ea8e9719", "https://skywing.dbilotti.chatgpt.site/", /^Free flight$/i, null, "v"],
  ["acc26c5ac5f7", "https://cuberun.adamkarlsten.com", /^Start$/i, "d"],
  ["899763c321b2", "https://killedbyapixel.github.io/BounceBack/", "canvas", "w"],
  ["71b55df338bc", "https://3d-maze-mainak.netlify.app/", null, "ArrowUp", "ArrowRight"],
  ["e1430a32a099", "https://3700.goncaloteixeira.eu/", /^Explore on foot$/i, "w", "3"],
  ["a9c104c7cdf0", "https://gutstomper.vercel.app/", /^Start Engine$/i, "w", "v"],
  ["145484a1d89a", "https://iron-maw.vercel.app/?track=frost", /^Start Race$/i, "w"],
  ["5f7cef06cb26", "https://hxtnv.github.io/citygen/"],
  ["0edb36d819f1", "https://uclasimulator.com/", /^Play$/i, "w"]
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

async function scan({id,site,start,key,view},rules,blank,result) {
  const ip = await resolveHost(site.hostname);
  if (!ip) { result.state = "dns"; return; }
  const browser = await startChrome([ip,...rules]);
  const timer = setTimeout(() => browser.close().catch(()=>{}),55000);
  try {
    const touch = id === "5f7cef06cb26";
    const context = await browser.newContext({
      viewport:{width:864,height:486},isMobile:touch,hasTouch:touch,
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
    await frame.waitForURL(u=>u.href===site.href,{waitUntil:"domcontentloaded",timeout:12500});
    if (!ok) { result.state="http"; return; }

    async function check() {
      const s=await frame.evaluate(inspect);
      result.state = frame.url().split("#")[0] !== site.href || frame.childFrames().length ? "changed" :
        s.blocked ? s.account ? "account" : "blocked" :
        s.loading ? "loading" : s.menu ? "menu" : s.canvas || s.svg ? "scene" : "document";
      return !["changed","account","blocked"].includes(result.state);
    }
    await wait(1800);
    if (!await check()) return;
    if (start) {
      const target=start==="canvas" ? frame.locator("canvas:visible").first() : frame.getByRole("button",{name:start}).first();
      await target.waitFor({state:"visible",timeout:15000}).catch(()=>{});
      if (!await check()) return;
      if (await target.isVisible()) {
        const el=await target.elementHandle();
        if (await el.evaluate(e=>!!e.closest("a,form,[contenteditable]") || !!e.form || e.hasAttribute("form"))) {
          result.state="form"; return;
        }
        await el.click({timeout:4500});
        result.started=true;
      }
    }
    let last;
    const until=Date.now()+22500;
    while (Date.now()<until && result.saved<2) {
      await wait(1800);
      if (!await check()) return;
      if (result.state!=="scene") continue;
      const change=result.saved && view;
      if (key || change) {
        await host.focus();
        if (await frame.evaluate(()=>!!document.activeElement?.closest("a,form,textarea,input,[contenteditable]"))) return;
        if (change) await page.keyboard.press(view,{delay:120});
        if (key) await page.keyboard.press(key,{delay:key==="d"?220:850});
        await wait(600);
        if (!await check()) return;
        if (result.state!=="scene") continue;
      }
      const image=await page.screenshot({type:"jpeg",quality:90,timeout:9000});
      if (!await check()) return;
      if (result.state!=="scene") continue;
      const candidate=await blank.evaluate(thumbnail,image.toString("base64"));
      if (candidate && candidate!==last) {
        save(id,++result.saved,candidate);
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
  if (arg==="--check") return console.log(jobs.length+" approved graphical targets, four batches");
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
