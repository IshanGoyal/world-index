"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const paths = {
    down:"M6 9l6 6 6-6", back:"M19 12H5m6-6-6 6 6 6",
    share:"M12 15V2m-5 5 5-5 5 5M7 10H4v11h16V10h-3",
    x:"M6 6l12 12M6 18 18 6", search:"M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6",
    sliders:"M3 7h9m5 0h4M3 17h4m5 0h9M17 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM12 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z",
    world:"M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0ZM2 12h20M12 2q-9 10 0 20 9-10 0-20Z",
    book:"M5 5q0-2 2-2h12v18H7q-2 0-2-2ZM5 18q0-2 2-2h12M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
    play:"M7 4l12 8-12 8Z", out:"M5 19 19 5M6 5h13v13",
    info:"M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0ZM12 11v5m0-9v.3",
    car:"M3 11h18v7H3zM4 11l3-6h10l3 6M6 14h1m10 0h1M5 18v2m14-2v2",
    ship:"M2 13l10-4 10 4-4 6-6-1-6 1ZM6 11V6h12v5M12 6V3M12 10v7",
    hall:"M2 8l10-6 10 6ZM5 11v7m5-7v7m4-7v7m5-7v7M2 21h20",
    bridge:"M2 19h20M5 6v16m14-16v16M2 14 5 8q7 15 14 0l3 6M9 14v5m6-5v5",
    skyline:"M2 21h20M4 21V9h5v12m0-12V5h6v16m-3-16V1m3 11h5v9",
  };
  const svg = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="${name==="play"?"currentColor":"none"}" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
  document.querySelectorAll("[data-icon]").forEach(el => el.innerHTML = svg(el.dataset.icon));
  const plain = s => String(s ?? "").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
  const {worlds, featured} = catalog;
  const byId = new Map(worlds.map(w => [w.id,w]));
  const ids = LiveTour.lineup.filter(g=>byId.get(g.id)?.repo === "https://github.com/" + g.repo).map(g=>g.id);
  const live = w => ids.includes(w.id);
  const badges = {
    "578a079f09ec": ["car","#efb1fc",-8], "5c0c18eb5431":["ship","#95d9ff",8],
    d732d04c8f02:["hall","#ffb693",-6], fadf3be5590b:["bridge","#a4edc1",7],
    "573e980c10b0":["skyline","#ffdf88",-5]
  };
  let storage;
  try { storage = window.localStorage; } catch {}
  const passport = Travel.passport(ids,storage);
  const search = Travel.search(worlds,WorldSearch);
  const dir=$("directory"), input=$("query"), results=$("results");
  const filters = [...document.querySelectorAll("[data-scope]")];
  const scopes = {
    live, touch: w => w.phone === "touch", multi: w => !!w.multi,
  };
  const picks = ["fadf3be5590b","578a079f09ec","d3286bef41ff","5a7bf1eb690e","a68536ab70a0","5c0c18eb5431","573e980c10b0","d732d04c8f02"];
  const rank = w => picks.includes(w.id) ? picks.indexOf(w.id) : w.imageSource ? 10 : 20;
  const directory = worlds.slice().sort((a,b) => rank(a)-rank(b));
  let active, timer, suggestion="", selected=-1, pass=false, limit=24, rows=[], measure=0;
  let confirmClear=false;
  function worldImage(w) {
    if (live(w) && w.id !== "d732d04c8f02") return "art/"+w.id+".webp";
    if (w.imageSource) return "../assets/"+(featured.includes(w.id)?"":"tour/")+w.id+".webp";
    return "";
  }
  function tile(w,i,list) {
    const src=worldImage(w);
    const [symbol,color] = badges[w.id] || ["world","#c9b3e6"];
    const img=src ? `<img src="${window.tourInlineAssets?.[src] || src}" loading="${i<8?"eager":"lazy"}" alt="">`
      : `<span class="placeholder" style="--stamp:${color}">${svg(symbol)}</span>`;
    const internal=live(w);
    const icon=svg(internal?"play":"out");
    const tag=internal?"button":"a";
    const attrs=internal?'type="button"':`href="${plain(w.url)}" target="_blank" rel="noopener noreferrer"`;
    return `<${tag} ${attrs} data-world="${w.id}" id="result-${i}" class="tile" role="option" aria-label="${plain(w.name+", "+w.place+(internal?", play here":", opens creator site in a new tab"))}" title="${plain(w.name+" by "+w.maker+(internal?" · Play here":" · Opens in new tab"))}">
      <span class="thumb">${img}${list?"":`<b class="${internal?"live":""}">${icon}</b>`}</span>
      <span class="meta"><strong>${plain(w.name)}</strong><small>${plain(w.place+(list?" · "+w.maker:""))}</small></span>${list?icon:""}
    </${tag}>`;
  }
  function stamp(w,i) {
    const [symbol,color,angle]=badges[w.id]||["world","#eebcff",5];
    return `<button class="stamp" data-world="${w.id}" id="result-${i}" role="option" style="--stamp:${color};--angle:${angle}deg">
      <span>${svg(symbol)}<b>${plain(w.place)}</b></span><small>${plain(w.name)}</small></button>`;
  }
  function updateGhost() {
    const q=input.value;
    const match=(term)=>term && term.length>q.length && term.toLowerCase().startsWith(q.toLowerCase());
    suggestion="";
    if(q.length>=2 && input.selectionStart===q.length && input.selectionEnd===q.length && !input.scrollLeft) {
      const fields=["place","maker","name"];
      for (const key of fields) {
        const value=rows.find(w=>match(w[key]))?.[key];
        if(value) {suggestion=value; break;}
      }
    }
    $("ghost").firstElementChild.textContent=q;
    $("ghost").lastElementChild.textContent=suggestion.slice(q.length);
    $("accept").hidden=!suggestion;
    $("reset").hidden=!q || !!suggestion;
  }
  function choose(i) {
    const old=$("result-"+selected);
    if(old){old.classList.remove("active");old.setAttribute("aria-selected","false");}
    selected=i;
    const current=$("result-"+i);
    if(!current) return input.removeAttribute("aria-activedescendant");
    current.classList.add("active");
    current.setAttribute("aria-selected","true");
    input.setAttribute("aria-activedescendant",current.id);
    current.scrollIntoView({block:"nearest"});
  }
  function showRows(more=false) {
    const list=!!input.value.trim() && !pass;
    if(!more){limit=24;results.scrollTop=0;}
    results.classList.toggle("list",list);
    const count=rows.length, end=Math.min(count,limit);
    const start=more ? results.childElementCount : 0;
    const html=rows.slice(start,end).map((w,i)=>pass?stamp(w,i+start):tile(w,i+start,list)).join("");
    if(more)results.insertAdjacentHTML("beforeend",html);
    else results.innerHTML=html;
    if(!count)results.innerHTML=`<div class="empty">${pass?"Play a world to collect its stamp.":"No matching worlds."}<button id="again">${pass?"Explore worlds":"Clear search and filters"}</button></div>`;
    $("status").textContent=pass?count+" of "+ids.length+" stamps":count+(count===1?" world":" worlds");
    $("clearPass").hidden=!pass || !count;
    if(!more) choose(list && count?0:-1);
  }
  function render() {
    const enabled=filters.filter(b=>b.getAttribute("aria-pressed")==="true");
    $("tune").classList.toggle("filtered",!!enabled.length);
    const filtered=directory.filter(w=>enabled.every(b=>scopes[b.dataset.scope](w)));
    rows=pass?passport.visited().map(id=>byId.get(id)):search(input.value,filtered);
    if(input.value.trim() && !pass) {
      // Give matching in-player worlds and actual captures the first slots.
      const term=WorldSearch.norm(input.value);
      const priority=w=>WorldSearch.norm(w.name)===term ? -1 : live(w)?0:w.imageSource?1:2;
      const prefix=rows.filter(w=>[w.name,w.place,w.maker].some(s=>WorldSearch.norm(s).startsWith(term)));
      if(prefix.length && !rows.some(w=>WorldSearch.norm(w.name)===term)) rows=prefix;
      rows.sort((a,b)=>priority(a)-priority(b));
    }
    updateGhost();
    showRows();
  }
  function switchTab(book) {
    pass=book;
    $("worldsTab").setAttribute("aria-pressed",String(!pass));
    $("passportTab").setAttribute("aria-pressed",String(pass));
    $("finder").hidden=pass;
    $("filters").hidden=pass || $("tune").getAttribute("aria-expanded")!=="true";
    confirmClear=false;
    $("clearPass").textContent="Clear stamps";
    render();
  }
  function setMenu(open) {
    $("copy").hidden=true;
    $("leave").setAttribute("aria-expanded",String(open));
    dir.hidden=$("shade").hidden=!open;
    $("about").hidden=true;
    document.querySelector("main").inert=open;
    if(!open){player.focus();return;}
    if(document.pointerLockElement)document.exitPointerLock?.();
    switchTab(false);
    (matchMedia("(pointer: fine)").matches ? input : $("worldsTab")).focus({preventScroll:true});
  }
  function notice(message) {
    clearTimeout(timer);
    $("notice").textContent=message;
    $("notice").hidden=false;
    timer=setTimeout(()=>$("notice").hidden=true,1800);
  }
  const player=LiveTour.create(byId,$,{
    preview:true,order:ids,canFocus:()=>dir.hidden && $("copy").hidden,
    onMenu:()=>setMenu(true),
    onChange(w){
      active=w;measure=performance.now();
      document.title=w.name+" · Tab Tourist";
      $("maker").textContent=w.place+" · "+w.maker;
      $("gameName").textContent=w.name;
      $("notice").hidden=true;
      if(!matchMedia("(prefers-reduced-motion: reduce)").matches){
        $("liveNext").animate?.([{transform:"scale(.96)"},{transform:"scale(1)"}],{duration:145,easing:"ease-out"});
        $("leave").querySelector("img").animate?.([{transform:"translateY(0)"},{transform:"translateY(-2px)"},{transform:"translateY(0)"}],{duration:180});
      }
    },
    onReady(w){
      passport.stamp(w.id);
      if(!dir.hidden && pass)render();
      performance.clearMeasures?.("world-ready");
      try {performance.measure("world-ready",{start:measure,detail:{id:w.id}});} catch {}
    }
  });
  $("leave").onclick=()=>setMenu(dir.hidden);
  $("shade").onclick=$("close").onclick=()=>setMenu(false);
  for(const id of ["liveNext","livePrev"]) $(id).addEventListener("click",()=>{
    if(!dir.hidden)setMenu(false);
    $("copy").hidden=true;
  },true);
  $("tune").onclick=()=>{
    $("filters").hidden=!$("filters").hidden;
    $("tune").setAttribute("aria-expanded",String(!$("filters").hidden));
  };
  for(const b of filters)b.onclick=()=>{
    b.setAttribute("aria-pressed",String(b.getAttribute("aria-pressed")!=="true"));
    render();
  };
  $("passportTab").onclick=()=>switchTab(true);
  $("worldsTab").onclick=()=>switchTab(false);
  $("info").onclick=()=>{
    $("about").hidden=false;
    $("back").focus();
  };
  $("back").onclick=()=>{$("about").hidden=true;$("info").focus();};
  $("clearPass").onclick=()=>{
    if(!confirmClear){confirmClear=true;$("clearPass").textContent="Confirm clear";return;}
    passport.clear();switchTab(true);
  };
  $("reset").onclick=()=>{input.value="";input.focus();render();};
  function accept(){
    if(!suggestion)return;
    input.value=suggestion;input.focus();input.setSelectionRange(input.value.length,input.value.length);
    render();
  }
  $("accept").onclick=accept;
  input.oninput=render;
  input.addEventListener("click",updateGhost);
  input.addEventListener("keyup",e=>{if(["ArrowLeft","ArrowRight","Home","End"].includes(e.key))updateGhost();});
  input.onkeydown=e=>{
    if(e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey)return;
    if(e.key==="Tab" && (suggestion || e.repeat)){e.preventDefault();if(!e.repeat)accept();return;}
    if(["ArrowUp","ArrowDown"].includes(e.key) && rows.length){
      e.preventDefault();
      const next=Math.max(0,Math.min(rows.length-1,selected+(e.key==="ArrowDown"?1:-1)));
      if(next>=limit){limit+=24;showRows(true);}
      choose(next);return;
    }
    if(e.key==="Enter" && rows.length && !e.repeat){
      e.preventDefault();$("result-"+Math.max(0,selected))?.click();
    }
  };
  results.onscroll=()=>{
    if(rows.length>limit && results.scrollTop+results.clientHeight>results.scrollHeight-90){
      const top=results.scrollTop;limit+=24;showRows(true);results.scrollTop=top;
    }
  };
  results.onclick=e=>{
    if(e.target.id==="again"){
      input.value="";
      filters.forEach(b=>b.setAttribute("aria-pressed","false"));switchTab(false);return;
    }
    const target=e.target.closest("button[data-world]");
    if(target){setMenu(false);player.open(target.dataset.world);}
  };
  $("share").onclick=async()=>{
    try {
    const w=active;
    const url=location.protocol==="file:" ? w.url : Travel.link(location.href,w.id);
    if(navigator.share && matchMedia("(pointer: coarse)").matches){
      try{await navigator.share({title:w.name+" · Tab Tourist",url});return;}
      catch(error){if(error.name==="AbortError")return;}
    }
    try{
      await navigator.clipboard.writeText(url);
      notice(location.protocol==="file:"?"Creator link copied":"World link copied");
    }catch{
      $("copy").hidden=false;$("url").value=url;$("url").select();
    }
    } finally {
      if (document.activeElement===$("share") && dir.hidden && $("copy").hidden)player.focus();
    }
  };
  $("closeCopy").onclick=()=>{$("copy").hidden=true;if(dir.hidden)player.focus();else $("close").focus();};
  document.addEventListener("keydown",e=>{
    if(!dir.hidden || !$("copy").hidden){
      if(e.key==="Escape"){
        e.preventDefault();
        if(!e.repeat){
          if(!$("copy").hidden)$("closeCopy").click();
          else if(!$("about").hidden)$("back").click();
          else setMenu(false);
        }
      }
      return;
    }
    if(e.key==="Tab" && (e.target!==$("liveNext") || !$("retry").hidden) && e.target.closest?.("button,a"))return;
    player.keydown(e);
  });
  window.addEventListener("hashchange",()=>{
    const id=new URLSearchParams(location.hash.slice(1)).get("world");
    if(ids.includes(id)){setMenu(false);player.open(id);}
  });
  player.start(Travel.startId(ids,location.hash));
})();

