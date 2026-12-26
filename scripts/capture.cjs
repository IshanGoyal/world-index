"use strict";

const fs = require("node:fs");
const path = require("node:path");
const dns = require("node:dns").promises;
const { isIP } = require("node:net");
const { runInNewContext } = require("node:vm");
const art = require("../play/art.js");
const root = path.resolve(__dirname, "..");
const out = path.join(root, "test-results/covers");
const cdns = ["cdn.jsdelivr.net","unpkg.com","esm.sh","fonts.gstatic.com","fonts.googleapis.com","cdnjs.cloudflare.com","threejs.org"];
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const safeID = /^[0-9a-f]{12}$/;
function publicIP(ip) {
  if (isIP(ip) !== 4) return false;
  if (ip === "168.63.129.16") return false;
  const [a,b,c] = ip.split(".").map(Number);
  return !([0,10,127].includes(a) || a >= 224 || a===100 && b>=64 && b<=127 ||
    a===169 && b===254 || a===172 && b>=16 && b<=31 ||
    a===192 && (b===168 || b===0 || b===88 && c===99) ||
    a===198 && (b===18 || b===19 || b===51 && c===100) ||
    a===203 && b===0 && c===113);
}
function urlFor(raw) {
  const u = new URL(raw);
  if (u.protocol!=="https:" || u.username || u.password || u.port ||
      /(^|\.)(?:github\.com|githubusercontent\.com|googleapis\.com|azure\.com|amazonaws\.com|cloud\.google\.com|metadata|localhost)(?:\.|$)/.test(u.hostname) &&
      !cdns.includes(u.hostname) ||
      !/^[a-z0-9.-]+\.[a-z]{2,63}$/.test(u.hostname) ||
      /\.(?:local|internal|localhost|invalid|test|home|lan|arpa)$/.test(u.hostname)) throw Error("Unsupported origin");
  return u;
}
function allowed(req, site) {
  try {
    const u = urlFor(req.url());
    if (req.method()!=="GET" || req.redirectedFrom() || ["media","eventsource","websocket","ping","manifest"].includes(req.resourceType())) return false;
    if (req.isNavigationRequest()) return u.href.split("#")[0] === site.href.split("#")[0];
    return u.origin===site.origin || cdns.includes(u.hostname);
  } catch { return false; }
}
function targets(catalog, probes) {
  const index = new Map(catalog.worlds.map(w=>[w.id,w]));
  const all = new Map();
  for(const w of [...probes, ...catalog.worlds]) {
    if (!safeID.test(w.id)) throw Error("Invalid review ID");
    if (all.has(w.id)) continue;
    const listed = index.get(w.id);
    if (listed && new URL(listed.url).href !== new URL(w.url).href) throw Error("Conflicting URLs for "+w.id);
    const missing = !listed || !art.path(listed,catalog.featured);
    const probe = probes.some(p=>p.id===w.id);
    if (missing || probe) all.set(w.id, {id:w.id,url:w.url,missing,probe});
  }
  return [...all.values()];
}
async function resolveHost(host) {
  try {
    const ips = await Promise.race([dns.resolve4(host),delay(1800).then(()=>[])]);
    return ips.length && ips.every(publicIP) ? "MAP "+host+" "+ips[0] : "";
  } catch { return ""; }
}
function startChrome(rules=[]) {
  // System Chrome has a sandbox profile on hosted Ubuntu. Never disable it.
  const env = {PATH:process.env.PATH, HOME:process.env.HOME, LANG:"en_US.UTF-8"};
  return require("playwright").chromium.launch({channel:"chrome",chromiumSandbox:true, env, timeout:10000,
    args:["--mute-audio","--no-proxy-server","--use-angle=swiftshader","--disable-quic",
      "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
      "--host-resolver-rules="+[...rules.filter(Boolean),"MAP * ~NOTFOUND"].join(", ")]});
}
// Record successful graphics initialization. Do not query a context on a game
// canvas ourselves as this could prevent it from requesting its own renderer.
function instrument() {
  const get = HTMLCanvasElement.prototype.getContext;
  const types = new Set();
  HTMLCanvasElement.prototype.getContext = function(type,...args) {
    const ctx = get.call(this,type,...args);
    if(ctx && ["2d","webgl","webgl2","webgpu","experimental-webgl"].includes(type)) types.add(type);
    return ctx;
  };
  Object.defineProperty(window,"__tourGraphics",{value:()=>Array.from(types)});
}
function inspect() {
  const hasScene = el => {
    const b=el.getBoundingClientRect();
    return b.width>=innerWidth*.45 && b.height>=innerHeight*.45 && b.top<innerHeight && b.bottom>0 && b.right>0 && b.left<innerWidth;
  };
  const text=(document.body?.innerText || "").trim().slice(0,3000);
  return {
    body:!!document.body, canvas:[...document.querySelectorAll("canvas")].some(hasScene),
    svg:[...document.querySelectorAll("svg")].some(hasScene),
    gpu:!!navigator.gpu, contexts:window.__tourGraphics?.() || [],
    loading:/\b(?:loading|initializing|generating|preparing|compiling|fetching)\b|加载中|読み込み中/i.test(text),
    menu:/\b(?:click|tap|press .{1,12}) to (?:play|start|enter|begin)|^(?:start game|play now|start driving|play|start)$/im.test(text),
    blocked:/verify you are human|access denied|security checkpoint|browser not supported|webg(?:l|pu).{0,20}(?:required|not supported|unavailable)|page not found|502 bad gateway|sign in to continue/i.test(text)
  };
}
async function visit(item,cdnRules,stats) {
  const site = urlFor(item.url);
  if (cdns.includes(site.hostname)) throw Error("Invalid launch host");
  const dest = await resolveHost(site.hostname);
  if(!dest) {stats.result="dns";return;}
  const browser = await startChrome([dest,...cdnRules]);
  let timer;
  try {
    timer=setTimeout(()=>browser.close().catch(()=>{}),15500);
    const ctx=await browser.newContext({viewport:{width:864,height:486},acceptDownloads:false,
      serviceWorkers:"block", permissions:[], reducedMotion:"no-preference"});
    await ctx.routeWebSocket("**/*", socket=>socket.close());
    let requests=0, bytes=0;
    await ctx.route("**/*", route=>{
      if(++requests>340 || bytes>50000000 || !allowed(route.request(),site)) return route.abort();
      return route.continue();
    });
    await ctx.addInitScript(instrument);
    const p=await ctx.newPage();
    p.setDefaultTimeout(3500);
    p.on("pageerror",()=>stats.errors++);
    p.on("response",r=>{bytes+=Number(r.headers()["content-length"])||0;});
    p.on("popup",other=>other.close().catch(()=>{}));
    const resp=await p.goto(site.href,{waitUntil:"commit",timeout:7000});
    stats.http=resp?.status();
    if(!resp?.ok() || new URL(p.url()).origin!==site.origin){stats.result="unavailable";return;}
    await p.waitForLoadState("domcontentloaded",{timeout:4000}).catch(()=>{});
    await delay(1600);
    const button=p.getByRole("button",{name:/^(?:play|play now|start|start game|start driving|begin|explore|enter world|enter city|start exploring|start simulation|free roam|single player)$/i}).first();
    if(await button.isVisible()) {
      const anchor=await button.evaluate(el=>!!el.closest("a,form"));
      if(!anchor) await button.click({timeout:1200}).then(()=>stats.clicked=true).catch(()=>{});
    }
    await delay(3300);
    let state=await p.evaluate(inspect);
    if(!state.blocked && (!state.canvas || state.loading || state.menu)) {
      await delay(3000);
      state=await p.evaluate(inspect);
    }
    for(const k of ["body","canvas","svg","gpu","loading","blocked","menu"])stats[k]=state[k]===true;
    stats.contexts=["webgl","webgl2","webgpu","experimental-webgl","2d"].filter(k=>Array.isArray(state.contexts)&&state.contexts.includes(k));
    if(stats.blocked || stats.loading || stats.menu || (!stats.canvas&&!stats.svg)) {
      stats.result=stats.blocked?"blocked":stats.loading?"loading":stats.menu?"menu":"no-scene";return;
    }
    stats.result="scene-detected";
    if(!item.missing)return;
    return await p.screenshot({type:"jpeg",quality:91,timeout:4000});
  }finally{clearTimeout(timer);await browser.close().catch(()=>{});}
}

// Only trusted code runs on the compositing page. Never evaluate screenshots,
// response bodies or publisher text outside their disposable browser.
async function thumbnail(jpeg) {
  const img = new Image();
  img.src="data:image/jpeg;base64,"+jpeg;
  await img.decode();
  const tile=document.createElement("canvas");
  tile.width=480;tile.height=270;
  const g=tile.getContext("2d");
  g.drawImage(img,0,0,480,270);
  const rgba=g.getImageData(0,0,480,270).data;
  const colors=new Map();
  const cells=new Set();
  let total=0;
  for(let y=2;y<270;y+=3) for(let x=2;x<480;x+=3) {
    const i=4*(y*480+x);
    const rgb=(rgba[i]>>4)*256+(rgba[i+1]>>4)*16+(rgba[i+2]>>4);
    colors.set(rgb,(colors.get(rgb)||0)+1);total++;
    if(Math.abs(rgba[i]-rgba[i-8])+Math.abs(rgba[i+1]-rgba[i-7])+Math.abs(rgba[i+2]-rgba[i-6])>48)
      cells.add(Math.floor(y/45)*8+Math.floor(x/60));
  }
  if(colors.size<26 || Math.max(...colors.values())/total>.78 || cells.size<15)return null;
  const image=tile.toDataURL("image/webp",.79);
  return image.startsWith("data:image/webp;base64,")?image.split(",")[1]:null;
}
async function sheet(images) {
  const tile=document.createElement("canvas");
  tile.width=960;tile.height=Math.ceil(images.length/3)*204;
  const g=tile.getContext("2d");
  g.fillStyle="#14121b";g.fillRect(0,0,tile.width,tile.height);
  g.fillStyle="white";g.font="15px monospace";
  for(const [i,[id,data]] of images.entries()) {
    const img = new Image();
    img.src="data:image/webp;base64,"+data;await img.decode();
    const x=(i%3)*320, y=Math.floor(i/3)*204;
    g.drawImage(img,x,y,320,180);
    g.fillText(id,x+8,y+197);
  }
  return tile.toDataURL("image/jpeg",.8).split(",")[1];
}
function proof(id,b64) {
  if(!process.env.GITHUB_ACTIONS)return;
  console.log("::group::Review "+id);
  for(let i=0;i<b64.length;i+=6000) console.log("proof-"+id+" "+b64.slice(i,i+6000));
  console.log("::endgroup::");
}
async function main() {
  const batch=Number(process.argv[2]), count=Number(process.argv[3]);
  if(!Number.isInteger(count) || count<1 || count>100 || !Number.isInteger(batch) || batch<0 || batch>=count)
    throw Error("Invalid batch");
  const catalog=runInNewContext(fs.readFileSync(path.join(root,"data/catalog.js"),"utf8")+";catalog");
  const probeFile=path.join(root,"review/probes.json");
  const probes=fs.existsSync(probeFile)?JSON.parse(fs.readFileSync(probeFile,"utf8")):[];
  const list=targets(catalog,probes).filter((_,i)=>i%count===batch);
  fs.mkdirSync(out,{recursive:true});
  const manifest=[], images=[];
  const rules=await Promise.all(cdns.map(resolveHost));
  const compositor=await startChrome();
  try{
    const blank=await compositor.newPage();
    await blank.route("**/*",route=>route.abort());
    for(const item of list) {
      const stats={id:item.id,probe:item.probe,missing:item.missing,errors:0,clicked:false,result:"untested"};
      try {
        const jpeg=await visit(item,rules,stats);
        if(jpeg) {
          const data=await blank.evaluate(thumbnail,jpeg.toString("base64"));
          if(data) {
            fs.writeFileSync(path.join(out,item.id+".webp"),Buffer.from(data,"base64"));
            images.push([item.id,data]);
            stats.result="needs-review";
          }else stats.result="low-detail";
        } else if(item.missing && stats.result==="scene-detected")stats.result="capture-failed";
      } catch {stats.result="capture-failed";}
      manifest.push(stats);
      fs.writeFileSync(path.join(out,"results.json"),JSON.stringify(manifest,null,2)+"\n");
      console.log("probe-result",item.id,JSON.stringify(stats));
    }
    console.log("review-list",images.map(([id])=>id).join(" "));
    if(images.length) {
      const contact=await blank.evaluate(sheet,images);
      fs.writeFileSync(path.join(out,"sheet.jpg"),Buffer.from(contact,"base64"));
      proof("sheet",contact);
      for(const [id,data] of images)proof(id,data);
    }
  }finally{await compositor.close();}
}
module.exports={publicIP,urlFor,allowed,targets};
if(require.main===module)main().catch(()=>{console.error("Capture runner failed to initialize or compose review images.");process.exitCode=1;});
