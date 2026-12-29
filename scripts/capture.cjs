"use strict";

const fs = require("node:fs");
const path = require("node:path");
const dns = require("node:dns").promises;
const { isIP } = require("node:net");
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
// Parse both snapshots as data. Never execute a prior revision's JavaScript.
function parseCatalog(source) {
  const match = source.match(/^\s*(?:\/\/[^\n]*\n\s*)*const\s+catalog\s*=\s*(\{[\s\S]*\})\s*;?\s*$/);
  if (!match) throw Error("Unexpected catalog format");
  const catalog = JSON.parse(match[1]);
  if (!Array.isArray(catalog.worlds) || !Array.isArray(catalog.featured)) throw Error("Missing catalog inventory");
  const ids = new Set();
  for (const world of catalog.worlds) {
    if (!/^[0-9a-f]{12}$/.test(world.id) || ids.has(world.id)) throw Error("Invalid catalog ID");
    ids.add(world.id);
  }
  return catalog;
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
    if(!shown(el))return false;
    const b=el.getBoundingClientRect();
    return b.width>=innerWidth*.45 && b.height>=innerHeight*.45 && b.top<innerHeight && b.bottom>0 && b.right>0 && b.left<innerWidth;
  };
  const shown = el => {
    const b=el.getBoundingClientRect();
    if(!b.width || !b.height || b.bottom<=0 || b.top>=innerHeight || b.right<=0 || b.left>=innerWidth)return false;
    if(el.checkVisibility && !el.checkVisibility({opacityProperty:true,visibilityProperty:true}))return false;
    const style=getComputedStyle(el);
    return style.visibility!=="hidden" && style.display!=="none" && style.opacity!=="0";
  };
  const visible = selector => [...document.querySelectorAll(selector)].filter(shown);
  const text=(document.body?.innerText || "").trim().slice(0,20000).replace(/[ \t]+/g," ");
  const buttons=visible('button,[role="button"],input[type="button"],input[type="submit"],a[href]');
  const labels=buttons.map(el=>[el.innerText,el.getAttribute("aria-label"),el.getAttribute("title")].filter(Boolean).join(" ").trim().slice(0,160));
  const combined=text+"\n"+labels.join("\n");
  // Conservative by design. A missed scene stays a text listing. The image
  // review still catches custom menu text drawn directly inside a canvas.
  const account=visible('input[type="password"],input[type="email"],input[autocomplete="username"],form input:not([type="hidden"]),input[type="text"],input:not([type]),input[autocomplete="current-password"],input[autocomplete="new-password"],input[type="tel"],form textarea').length>0 ||
    /\b(?:log ?in|sign ?in|sign ?up|create (?:an? )?account|password|enter (?:your )?(?:name|email)|nickname|your username|connect (?:your )?wallet|anmelden|passwort|iniciar sesi[oó]n|contrase[nñ]a|mot de passe|se connecter|dein name)\b|登录|密码|ログイン|パスワード|로그인|войти|пароль|đăng nhập/i.test(combined);
  const loadError=/failed to (?:start|fetch|load|initialize)|(?:error|unable to) (?:loading|load|starting)|(?:unavailable|unsupported) (?:graphics|webgl|webgpu)|webg(?:l|pu).{0,35}(?:required|not supported|disabled|unavailable|error|not available|failed|did not start)|graphics.{0,32}(?:switched off|disabled|unsupported)|hardware acceleration|ohne grafikkarte|fehler beim laden|error al cargar|erreur de chargement|falha ao carregar|加载失败|読み込みに失敗|ошибка загрузки|unable to start|reload (?:the )?page/i.test(combined);
  const blocked=account || loadError || /verify you are human|access denied|security checkpoint|browser not supported|page not found|502 bad gateway|enable javascript|captcha|cloudflare ray id|forbidden/i.test(text);
  const loading=visible('progress,[role="progressbar"],[aria-busy="true"],#progress,.progress-bar,.loading-bar,.loader,#loader,#loading,.loading-screen,#loading-screen,.splash-loader').length>0 ||
    /(?:^|[^\d])(?:100|\d{1,2})(?:[.,]\d+)?\s*[%％]|\d+(\.\d+)?\s*\/\s*\d+(\.\d+)?\s*(?:MB|GB|MiB)|\b(?:loading|initializing|generating|preparing|compiling|fetching|downloading|please wait|starting webg|booting|mapping the|looking for change|cargando|carregando|chargement|wird geladen|bitte warten|caricamento|yükleniyor|memuat)\w*|planting\s+[\d,]+\s+trees|(?:building|laying|adding|assembling|streaming|spawning|starting|staging|stitching|mapping|baking)\s+(?:the\s+)?(?:campus|city|world|map|scene|environment|terrain|street|roads|town|meshes|houses|tiles|people|buildings|assets|shaders|game|footprints|3d)|загрузк|загружа|加载中|正在加载|载入中|読み込み中|ロード中|로딩|đang tải/i.test(combined);
  const select=/\b(?:pick|select|choose|choose your|choose a|pick a|select a|select your)\s+(?:an? |your )?(?:level|district|vehicle|route|character|mode|difficulty|city|game|map|stage|player|language|server|start|spawn)|(?:level|city|character|map|mode|route|vehicle) select(?:ion)?|new game|load game|continue game|quick play|single player|play alone|play online|multiplayer|free roam|race events|street league|begin story|begin expedition|start walking|play intro|play early|start driving|click to (?:walk|resume|ride)|(?:press|push|hit|tap|hold|click)\s*(?:the )?(?:any key|enter|space(?:bar)?|return|start)|(?:enter|space(?:bar)?|return)\s+(?:to|for)\s+(?:play|start|begin|continue|launch|enter)|(?:tap|click|touch|press|swipe)(?: .{0,24})? to (?:play|start|begin|continue|explore|enter|drive|launch|walk|resume)|start at\b|^(?:play|start|ride|begin|enter|launch|explore|continue|enter the .+|play now|start game|losspielen|spielen|jugar|comenzar|iniciar|jouer|commencer|jogar|inizia|spielen|beginnen|démarrer|başla|mulai|bắt đầu)\s*$/im.test(combined);
  const menu=select || /начать игру|новая игра|свободная езда|нажмите|режим аркады|开始游戏|进入游戏|点击开始|ゲーム開始|スタート|ゲームを始める|게임 시작|selecciona (?:un |tu )?(?:nivel|modo)|appuyez sur|drücke (?:die )?(?:eingabe|leertaste)|pulsa (?:espacio|intro)|aperte (?:espaço|enter)|pressione (?:espaço|enter)/i.test(combined) ||
    visible('dialog[open],[aria-modal="true"],[role="dialog"],.start-screen,#start-screen,#main-menu,.main-menu,.level-select,.title-screen').length>0 ||
    labels.some(label=>/^(?:[^\p{L}\d]*)?(?:play|start|enter|begin|launch|ride|continue|walk in|drive now|explore now|try now|starten|jugar|jouer|jogar|iniciar|comenzar|losspielen|bắt đầu)\b/iu.test(label));
  return {
    body:!!document.body, canvas:[...document.querySelectorAll("canvas")].some(hasScene),
    svg:[...document.querySelectorAll("svg")].some(hasScene),
    gpu:!!navigator.gpu, contexts:window.__tourGraphics?.() || [],
    loading, menu, blocked, account, loadError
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
    timer=setTimeout(()=>browser.close().catch(()=>{}),item.slow?35000:15500);
    const ctx=await browser.newContext({viewport:item.slow?{width:640,height:360}:{width:864,height:486},acceptDownloads:false,
      serviceWorkers:"block", permissions:[], reducedMotion:"no-preference"});
    await ctx.routeWebSocket("**/*", socket=>socket.close());
    let requests=0, bytes=0;
    await ctx.route("**/*", route=>{
      if(++requests>340 || bytes>50000000 || !allowed(route.request(),site)) return route.abort();
      return route.continue();
    });
    await ctx.addInitScript(instrument);
    const p=await ctx.newPage();
    p.setDefaultTimeout(item.slow?7500:3500);
    p.on("pageerror",()=>stats.errors++);
    p.on("response",r=>{bytes+=Number(r.headers()["content-length"])||0;});
    p.on("popup",other=>other.close().catch(()=>{}));
    const resp=await p.goto(site.href,{waitUntil:"commit",timeout:7000});
    stats.http=resp?.status();
    if(!resp?.ok() || new URL(p.url()).origin!==site.origin){stats.result="unavailable";return;}
    await p.waitForLoadState("domcontentloaded",{timeout:4000}).catch(()=>{});
    await delay(1600);
    // Public launch metadata only. Keep links and images scoped to the reviewed origin.
    try{
      const info=await p.evaluate(()=>({
        desc:(document.querySelector('meta[name=description]')?.content||"").slice(0,250),
        image:document.querySelector('meta[property="og:image"],meta[name="twitter:image"]')?.content||"",
        posts:[...document.links].map(a=>a.href).filter(s=>/^https:\/\/(?:www\.)?(?:x|twitter)\.com\/\w+\/status\/\d+$/.test(s)).slice(0,6)
      }));
      const u=info.image?new URL(info.image,site.href):null;
      const preview=u&&u.origin===site.origin&&!u.search&&!u.username&&!u.password&&/\.(?:png|jpe?g|webp)$/i.test(u.pathname)?u.href:null;
      console.log("PAGE",JSON.stringify({id:item.id,preview,posts:info.posts,desc:info.desc}).replaceAll("::","--"));
      if(preview)item.card=preview;
    }catch{}
    const button=p.getByRole("button",{name:/^(?:play|play now|start|start game|start driving|begin|explore|enter world|enter city|start exploring|start simulation|free roam|single player)$/i}).first();
    if(await button.isVisible() && !(await p.evaluate(inspect)).blocked) {
      const anchor=await button.evaluate(el=>!!el.closest("a,form") || !!el.form || el.hasAttribute("form"));
      if(!anchor) await button.click({timeout:1200}).then(()=>stats.clicked=true).catch(()=>{});
    }
    await delay(item.slow?8800:3300);
    let state=await p.evaluate(inspect);
    for(let round=0;round<(item.slow?2:1) && !state.blocked && (!state.canvas || state.loading || state.menu);round++) {
      await delay(item.slow?4000:3000);
      state=await p.evaluate(inspect);
    }
    for(const k of ["body","canvas","svg","gpu","loading","blocked","menu","account","loadError"])stats[k]=state[k]===true;
    stats.contexts=["webgl","webgl2","webgpu","experimental-webgl","2d"].filter(k=>Array.isArray(state.contexts)&&state.contexts.includes(k));
    if(stats.blocked || stats.loading || stats.menu || (!stats.canvas&&!stats.svg)) {
      stats.result=stats.blocked?"blocked":stats.loading?"loading":stats.menu?"menu":"no-scene";return;
    }
    stats.result="scene-detected";
    if(!item.missing && !item.refresh)return;
    const image=await p.screenshot({type:"jpeg",quality:91,timeout:item.slow?11000:4000});
    // A launch screen can appear after the canvas. Recheck at capture time.
    const end=await p.evaluate(inspect);
    if(end.blocked || end.loading || end.menu || (!end.canvas && !end.svg)){
      for(const key of ["loading","menu","account","loadError","blocked","canvas","svg"])stats[key]=end[key]===true;
      stats.result=end.blocked?"blocked":end.loading?"loading":end.menu?"menu":"no-scene";return;
    }
    return image;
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
async function card(item,rules){
  const site=urlFor(item.url),addr=await resolveHost(site.hostname);
  if(!addr||!item.card||urlFor(item.card).origin!==site.origin)return;
  const chrome=await startChrome([addr,...rules]);
  try{
    const page=await chrome.newPage({permissions:[],serviceWorkers:"block",acceptDownloads:false,javaScriptEnabled:false});
    await page.route("**/*",r=>r.request().url()===item.card&&r.request().method()==="GET"&&!r.request().redirectedFrom()?r.continue():r.abort());
    const r=await page.goto(item.card,{timeout:8000,waitUntil:"commit"});
    if(!r?.ok()||!/^image\/(jpeg|webp|png)/i.test(r.headers()["content-type"]||"")||+r.headers()["content-length"]>4200000)return;
    const b=await r.body();if(b.length<5000||b.length>4200000)return;
    return b;
  }finally{await chrome.close()}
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
function pageOf(list,batch,count,wave) {
  if(!Number.isInteger(count) || count<1 || count>12 || !Number.isInteger(batch) || batch<0 || batch>=count ||
     !Number.isSafeInteger(wave) || wave<0 || wave>10000)
    throw Error("Invalid batch");
  return list.slice(wave*20*count,(wave+1)*20*count).filter((_,i)=>i%count===batch);
}
async function main() {
  const batch=Number(process.argv[2]), count=Number(process.argv[3]), wave=Number(process.argv[4]??0);
  const catalog=parseCatalog(fs.readFileSync(path.join(root,"data/catalog.js"),"utf8"));
  const probeFile=path.join(root,"review/probes.json");
  const probes=fs.existsSync(probeFile)?JSON.parse(fs.readFileSync(probeFile,"utf8")):[];
  const all=targets(catalog,probes);
  const list=pageOf(all,batch,count,wave);
  console.log("Inventory",all.length,"pages",Math.ceil(all.length/(20*count)),"page",wave,"batch",batch);
  await capture(list,330000);
}
async function capture(list,budget=1350000) {
  if(!list.length)return;
  if(list.some(w=>!safeID.test(w.id)))throw Error("Invalid review ID");
  const deadline=Date.now()+budget;
  fs.mkdirSync(out,{recursive:true});
  const manifest=[], images=[];
  const rules=await Promise.all(cdns.map(resolveHost));
  const compositor=await startChrome();
  try{
    const blank=await compositor.newPage();
    await blank.route("**/*",route=>route.abort());
    for(const item of list) {
      const stats={id:item.id,probe:item.probe,missing:item.missing,refresh:!!item.refresh,errors:0,clicked:false,result:"untested"};
      if(Date.now()>=deadline)stats.result="deferred";
      else try {
        const jpeg=await visit(item,rules,stats);
        if(jpeg) {
          const data=await blank.evaluate(thumbnail,jpeg.toString("base64"));
          if(data) {
            fs.writeFileSync(path.join(out,item.id+".webp"),Buffer.from(data,"base64"));
            images.push([item.id,data]);
            stats.result="needs-review";
          }else stats.result="low-detail";
        } else if((item.missing||item.refresh) && stats.result==="scene-detected")stats.result="capture-failed";
      } catch {stats.result="capture-failed";}
      if(stats.result!=="needs-review"&&item.card&&!stats.account&&Date.now()<deadline)try{
        const bytes=await card(item,rules);
        if(bytes){
          const data=await blank.evaluate(thumbnail,bytes.toString("base64"));
          if(data){
           fs.writeFileSync(path.join(out,item.id+".webp"),Buffer.from(data,"base64"));
           images.push([item.id,data]);stats.result="published-card";
          }
        }
      }catch{}
      manifest.push(stats);
      fs.writeFileSync(path.join(out,"results.json"),JSON.stringify(manifest,null,2)+"\n");
      console.log("probe-result",item.id,JSON.stringify(stats));
    }
    console.log("review-list",images.map(([id])=>id).join(" "));
    for(const [id,b64] of images)for(let offset=0;offset<b64.length;offset+=6000)console.log("PROOF",id,offset,b64.slice(offset,offset+6000));
    if(images.length) {
      const contact=await blank.evaluate(sheet,images);
      fs.writeFileSync(path.join(out,"sheet.jpg"),Buffer.from(contact,"base64"));
    }
    if(manifest.some(row=>row.result==="deferred")){
      console.warn("::warning::Capture budget reached. The results file identifies deferred entries.");
    }
  }finally{await compositor.close();}
}
module.exports={publicIP,urlFor,allowed,targets,parseCatalog,capture,thumbnail,inspect,pageOf,startChrome,resolveHost,cdns};
if(require.main===module)main().catch(()=>{console.error("Capture runner failed to initialize or compose review images.");process.exitCode=1;});
