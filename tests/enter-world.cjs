"use strict";
// Only call inside verify-playable's disposable network-restricted sandbox.
// No game code, DOM mutations, synthetic events, arbitrary screen taps, or
// destination requests. An attempted entry is never gameplay evidence.
const fs=require("node:fs");
const path=require("node:path");
const root=path.basename(__dirname)==="tests"?path.join(__dirname,".."):path.join(__dirname,"max");
const record=(file,fallback)=>fs.existsSync(path.join(root,file))?require(path.join(root,file)):fallback;
let allowed;
function subject(game){
  if(!allowed){
    const worlds=new Map(require(path.join(root,"scripts/live-worlds.cjs")).inputs().worlds.map(w=>[w.id,w]));
    const queue=record("review/queue-dec27.json",{targets:[]});
    const excluded=new Set([...record("src/tour-picks.js",{}).arcade||[],"84aece4c4e21","c51e0f809bf7"]);
    allowed=new Map();
    for(const id of require(path.join(root,"scripts/review-gaps.cjs")).targets(queue))if(worlds.has(id))allowed.set(id,worlds.get(id));
    for(const w of record("review/candidates-dec27.json",[])){
      if(allowed.has(w.id)||worlds.has(w.id)){
        const old=allowed.get(w.id)||worlds.get(w.id);
        if(w.name!==old.name||w.url!==old.url||w.maker!==old.maker)excluded.add(w.id);
      }else allowed.set(w.id,w);
    }
    for(const a of record("src/hosted-list.js",[])){
      const w=worlds.get(a.id)||a.supplement||allowed.get(a.id);
      if(!w||a.url!==w.url||a.name!==w.name||a.maker!==w.maker||a.mirrorOnly)excluded.add(a.id);
      else allowed.set(a.id,{...w,...a});
    }
    for(const id of excluded)allowed.delete(id);
  }
  const w=allowed.get(game?.id);
  if(!w||w.name!==game.name||w.maker!==game.maker||w.url!==game.url||
     w.hostedUrl!==game.hostedUrl||w.mirrorOnly||w.interstitial||w.unconfirmed||
     w.contentAdvisory||w.status&&w.status!=="published")return null;
  const u=new URL(w.hostedUrl||w.url);
  if(u.protocol!=="https:"||u.username||u.password||u.port||
    /(^|\.)(?:localhost|internal|local|test|invalid|onion|tabtourist\.com|t\.co|x\.com|github\.com)$/.test(u.hostname))return null;
  return {url:u.href,names:[w.name,w.place].filter(s=>typeof s==="string"&&s.length>=2&&s.length<=75)};
}

// Exact labels only. City- and title-specific endings are compared against
// directory metadata by string equality, never interpolated as regex.
function classify(raw,names,mobile){
  const fold=s=>s.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").normalize("NFC")
    .toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu," ").trim();
  if(typeof raw!=="string"||raw.length>128)return null;
  const s=fold(raw);
  if(!s||s.length>96)return null;
  let command=s,mode="button";
  const key=s.match(/^(?:press|hit|push)\s+(?:the )?(enter|return|space(?:bar)?|any key)(?: key)?(?: to | )(.*)$/);
  const pointer=s.match(/^(?:click|tap|touch|click or tap|tap or click|click tap|tap click|tap the screen|click the screen|tap screen|touch screen|left click)(?: anywhere| here)?(?: to | and | )(.*)$/);
  if(key){
    if(mobile)return null;
    mode=key[1].startsWith("space")?"Space":"Enter";
    command=key[2];
  }else if(pointer){
    mode="pointer";
    command=pointer[1];
  }
  const dest=/^(?:enter|enter the|start|play|explore|visit|discover|walk|walk around|drive around|ride around|drive through|explore the|start exploring|start in|play in|explorar|entrar en|entrar a|entrar em|entrer dans|explorer|erkunde|decouvrir|entra in|verken) (.+)$/u.exec(command);
  if(dest&&names.some(n=>fold(n)===dest[1]||fold(n)===dest[1].replace(/^the /,"")))return {mode,label:s,rank:110};
  if(/^(?:start|begin|play|enter|explore|drive|ride|fly|walk|launch)(?: (?:the |a |your )?(?:game|city|world|campus|simulation|simulator|journey|adventure|race|mission|run|tour|drive|ride|shift|engine|flight|expedition|trip|demo|experience|exploration|walk|driving|riding|walking|cycling|playing|flying|exploring|now|solo|on foot|around|free drive|free roam|free ride|free flight|free play|single player))?$/u.test(command)){
    const generic=/^(drive|ride|fly|walk|launch|enter)$/.test(command);
    return {mode,label:s,rank:mode!=="button"?106:generic?38:command.includes(" ")?97:80};
  }
  if(/^(?:just walk|take a walk|dive in|start diving|begin dive|free roam(?: mode| on foot)?|free drive|free ride|free flight|free play|free exploration|single ?player|solo play|solo mode|play locally|play offline|explore freely|walk freely|drive now|go exploring|quick start|let the mischief begin|carry the light|come aboard|take flight|play early with reduced detail)$/u.test(command))
    return {mode,label:s,rank:102};
  if(/^(?:jugar(?: ahora)?|jogar(?: agora)?|iniciar(?: o jogo| jogo| juego| el juego| partida| aventura| simulacion| recorrido)?|comecar(?: o jogo)?|empezar(?: juego| el juego| partida)?|comenzar(?: juego| partida)?|entrar (?:en la ciudad|na cidade|no jogo|al juego)|explorar(?: la ciudad| a cidade)?|modo libre|paseo libre|arranque|jouer(?: maintenant)?|demarrer(?: le jeu)?|commencer(?: le jeu)?|explorer la ville|lancer le jeu|spielen|spiel starten|jetzt spielen|starten|erkunden|stadt erkunden|los geht s|freie fahrt|spelen|spel starten|verkennen|inizia(?: il gioco)?|gioca(?: ora)?|esplora|graj|rozpocznij gre|oyna|oyuna basla|basla|nalozi igru|mulai(?: permainan)?|main sekarang|bermain|начать(?: игру| смену)?|играть|свободная езда|запустить игру|грати|почати гру|ابدأ|ابدأ اللعبة|العب|खेल शुरू करें|खेलें|शुरू करें|开始|開始|开始游戏|開始遊戲|进入游戏|進入遊戲|开始探索|開始探索|自由探索|进入城市|開始漫遊|开始漫游|立即开始|スタート|ゲーム開始|ゲームスタート|プレイ|ゲームを始める|시작|게임 시작|시작하기|플레이)$/u.test(command))
    return {mode,label:s,rank:96};
  if(/^(?:haz clic para (?:iniciar|jugar|empezar)|toca para (?:jugar|empezar)|clique para (?:jogar|iniciar|comecar)|toque para jogar|cliquez pour (?:commencer|jouer)|cliquer pour jouer|zum starten klicken|klicken zum starten|tippen zum starten|нажмите чтобы начать|кликните чтобы начать|点击开始(?:游戏|探索)?|點擊開始|点击进入|タップしてスタート|タップして開始|クリックしてスタート|탭하여 시작|화면을 터치하세요)$/u.test(s))
    return {mode:"pointer",label:s,rank:105};
  return null;
}

// Serialized into the current frame for read-only inspection. Return DOM
// references, not selectors that might resolve to a different control later.
function inspect({doc,url}){
  const guard="a,area,[href],nav,form,button[form],[formaction],input,textarea,select,label,[contenteditable]:not([contenteditable=false]),[role=textbox],[role=link],[role=navigation],[role=checkbox],[role=switch],[inert],[disabled],[aria-disabled=true],[hidden],iframe,[download],[target],[data-url],[data-href],[data-link],[popovertarget]";
  const visible=n=>{
    if(!n.checkVisibility({opacityProperty:true,visibilityProperty:true})||!n.getClientRects().length)return false;
    const b=n.getBoundingClientRect();
    return b.width>2&&b.height>2&&b.right>0&&b.left<innerWidth&&b.bottom>0&&b.top<innerHeight;
  };
  const risky=/(?:\b(?:sign[ -]?(?:in|up)|log[ -]?(?:in|on)|register|registration|account|password|username|nickname|display name|player name|enter (?:a |your )?name|your name|your age|age verification|date of birth|age gate|wallet|metamask|connect to|connect with|consent|agree|accept|terms|privacy policy|cookie(?:s)?|captcha|purchase|buy now|checkout|subscribe|payment|pay now|unlock full|allow location|enable camera|enable microphone|share your location|oauth|iniciar sesion|registrarse|tu nombre|nombre de usuario|aceptar|terminos|privacidad|se connecter|connexion|votre nom|conditions d.utilisation|accepter|anmelden|registrieren|dein name|zustimmen|nutzungsbedingungen|aceitar|seu nome|termos|giris yap|uye ol)\b|18\s*\+|введите имя|войти|согласен|условия|登录|登入|注册|註冊|同意|隐私|條款|条款|输入姓名|昵称|ログイン|利用規約|お名前|로그인|이름 입력|تسجيل الدخول|اسم المستخدم)/iu;
  if(doc!==document||location.href!==url||document.hidden||!document.body||document.activeElement?.closest(guard))return {blocked:true};
  const fields="form,input:not([type=hidden]):not([type=range]),textarea,select,[role=textbox],[role=checkbox],[contenteditable=true],[role=alertdialog]";
  if(Array.from(document.querySelectorAll(fields)).some(visible))return {blocked:true};
  const text=document.body.innerText.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").normalize("NFC");
  if(text.length>52000||risky.test(text))return {blocked:true};
  const loading=/\b(?:loading|initializing|preparing|downloading|generating|building the city|compiling|streaming assets|chargement|cargando|carregando|wird geladen|загрузка)\b|加载中|載入中|読込中|로딩 중/i.test(text)||
    Array.from(document.querySelectorAll('progress,[aria-busy=true],[role=progressbar]')).some(visible);
  const menu=/\b(?:select|choose|pick) (?:a |your )?(?:character|mode|vehicle|game mode|starting point|way to|city)|\b(?:main menu|explore on foot|free roam|start screen)\b/i.test(text);
  function unsafe(n){
    if(!n||n.closest(guard)||n.form||n.isContentEditable)return true;
    for(let e=n;e;e=e.parentElement){
      const handler=[e.getAttribute("onclick"),e.getAttribute("ontouchstart"),e.getAttribute("onpointerdown")].join(" ");
      if(/href|location|open\s*\(|submit|navigate|redirect|logout|window\.|fetch\s*\(|new\s+XMLHttpRequest/i.test(handler))return true;
      if(risky.test([e.getAttribute("aria-label"),e.title,e.id,e.getAttribute("data-action")].join(" ")))return true;
    }
    return false;
  }
  const candidates=[];
  const controls='button,[role=button],[onclick],[tabindex],canvas,div,section,span,p,strong,b,h1,h2,h3,small';
  const nodes=document.querySelectorAll(controls);
  const canvases=[];
  for(let i=0;i<nodes.length&&i<2500;i++){
    const n=nodes[i],isCanvas=n.tagName==="CANVAS";
    const button=n.matches("button,[role=button]");
    if(!isCanvas&&!button&&(n.childElementCount>4||n.textContent.length>150))continue;
    if(!visible(n)||unsafe(n))continue;
    const b=n.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2;
    if(x<1||y<1||x>=innerWidth||y>=innerHeight)continue;
    const target=document.elementFromPoint(x,y);
    if(unsafe(target))continue;
    const hit=n.contains(target);
    const fullCanvas=isCanvas&&hit&&n.width>=128&&n.height>=96&&b.width>=innerWidth*.52&&b.height>=innerHeight*.45;
    if(fullCanvas)canvases.push(n);
    if(!hit&&target.tagName!=="CANVAS")continue;
    if(!isCanvas&&n.querySelector(guard+",button,[role=button],canvas"))continue;
    const label=(isCanvas?n.getAttribute("aria-label")||n.title:n.innerText||n.getAttribute("aria-label")||"").trim();
    if(!label||label.length>128||risky.test(label))continue;
    const interactive=button||n.hasAttribute("onclick")||getComputedStyle(n).cursor==="pointer";
    candidates.push({node:n,hit,target,button,interactive,isCanvas,fullCanvas,label});
    if(candidates.length>280)return {blocked:true};
  }
  return {blocked:false,candidates,canvases,loading,menu};
}

async function read(frame,options,mobile,previous){
  const snapshot=await frame.evaluateHandle(inspect,options);
  try{
    const view=await snapshot.evaluate(s=>s.blocked?{blocked:true}:{
      loading:s.loading,canvas:s.canvases.length>0,menu:s.menu,
      choices:s.candidates.map((c,i)=>({
        i,label:c.label,button:c.button,interactive:c.interactive,hit:c.hit,
        canvas:c.fullCanvas,through:!c.hit&&s.canvases.includes(c.target)
      }))
    });
    if(view.blocked)return view;
    let best;
    for(const c of view.choices){
      const m=classify(c.label,options.names,mobile);
      if(!m||previous.has(m.label))continue;
      // Don't press an in-game movement, radio, media or resume control.
      if(m.rank<50&&!view.menu)continue;
      if(m.mode==="button"&&(!c.hit||!c.interactive&&!c.canvas))continue;
      if(m.mode==="button"&&c.canvas&&m.rank<90)continue;
      if(m.mode==="pointer"&&!c.hit&&!c.through)continue;
      if(m.mode==="pointer"&&!c.interactive&&!view.canvas&&m.rank<100)continue;
      const score=m.rank+(c.button?10:c.interactive?5:0);
      if(!best||score>best.score)best={...c,...m,score};
    }
    if(!best)return view;
    // A click-through prompt must actually reveal this game's large canvas
    // at the prompt and at its center. Never click an unlabeled canvas.
    const node=await snapshot.evaluateHandle((s,i)=>{
      const c=s.candidates[i];return c.hit?c.node:c.target;
    },best.i);
    return {...view,best,element:node.asElement()};
  }finally{await snapshot.dispose();}
}
async function enterWorld(frame,game,mobile){
  let doc,host,attempted=false;
  const done=blocked=>({attempted,blocked});
  try{
    const bound=subject(game);
    if(!bound||typeof mobile!=="boolean"||!frame.parentFrame()||frame.isDetached()||frame.url()!==bound.url)return done(true);
    host=await frame.frameElement();
    // Require the same sandbox as verify-playable; do not grant any extra
    // embedding, form, download, modal, popup or navigation privileges.
    const same=async()=>!frame.isDetached()&&frame.url()===bound.url&&await host.evaluate((n,url)=>{
      const tokens=Array.from(n.sandbox);
      return n.isConnected&&n.tagName==="IFRAME"&&n.src===url&&n.hasAttribute("sandbox")&&
        tokens.includes("allow-scripts")&&tokens.every(t=>["allow-scripts","allow-same-origin","allow-pointer-lock"].includes(t));
    },bound.url);
    if(!await same())return done(true);
    doc=await frame.evaluateHandle(()=>document);
    const options={...bound,doc},previous=new Set();
    const page=frame.page(),start=Date.now(),wait=t=>page.waitForTimeout(t);
    let settled=0,last=start;
    while(Date.now()-start<12500){
      if(!await same())return done(true);
      const found=await read(frame,options,mobile,previous);
      if(found.blocked)return done(true);
      const {best,element}=found;
      if(!best){
        if(found.loading||!found.canvas||found.menu)settled=0;
        else if(!settled)settled=Date.now();
        if(settled&&Date.now()-settled>1900||!found.loading&&!found.menu&&!found.canvas&&Date.now()-last>5500)break;
        if(previous.size>=2&&!found.loading&&Date.now()-last>1600)break;
        await wait(found.loading?580:330);continue;
      }
      if(!element)return done(true);
      try{
        if(previous.size>=2)return done(false);
        if(!best.hit&&best.mode!=="pointer")return done(true);
        const key=best.mode==="Enter"||best.mode==="Space";
        if(key){
          if(mobile)return done(true);
          await host.focus();
        }else{
          // Playwright also checks ancestor-frame occlusion. Trial input
          // waits for stability but never dispatches the touch or click.
          const trial={trial:true,timeout:1100};
          if(mobile)await element.tap(trial);else await element.click(trial);
        }
        await wait(220);
        if(!await same())return done(true);
        // Re-read hazards and require the same DOM element and same prompt
        // after animations, delayed blockers, focus changes or replacements.
        const ready=await read(frame,options,mobile,previous);
        try{
          if(ready.blocked)return done(true);
          if(!ready.element||ready.best?.label!==best.label||ready.best?.mode!==best.mode||
             !await element.evaluate((n,other)=>n===other&&n.isConnected,ready.element))continue;
          if(key){
            if(!await frame.evaluate(()=>document.hasFocus()&&
              (document.activeElement===document.body||document.activeElement?.tagName==="CANVAS")))return done(true);
            await page.keyboard.press(best.mode,{delay:80});
          }else{
            if(mobile)await element.tap({timeout:1100});else await element.click({timeout:1100});
          }
        }finally{await ready.element?.dispose();}
        attempted=true;
        previous.add(best.label);
        last=Date.now();settled=0;
        await wait(950);
      }finally{await element.dispose();}
    }
    if(!await same())return done(true);
    const end=await frame.evaluateHandle(inspect,options);
    try{return done(await end.evaluate(s=>s.blocked));}finally{await end.dispose();}
  }catch{return done(true);}
  finally{
    await doc?.dispose().catch(()=>{});
    await host?.dispose().catch(()=>{});
  }
}
module.exports={enterWorld,subject,classify};
