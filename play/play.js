"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const paths = {
    retry:"M4 10a8 8 0 1 1 2 8M4 4v6h6",
    down:"M6 9l6 6 6-6", forward:"M5 12h14m-6-6 6 6-6 6", back:"M19 12H5m6-6-6 6 6 6",
    share:"M12 15V2m-5 5 5-5 5 5M7 10H4v11h16V10h-3",
    x:"M6 6l12 12M6 18 18 6", search:"M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6",
    sliders:"M3 7h9m5 0h4M3 17h4m5 0h9M17 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM12 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z",
    map:"M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2ZM9 3v16M15 5v16",
    world:"M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0ZM2 12h20M12 2q-9 10 0 20 9-10 0-20Z",
    gamepad:"M8 6h8q4 0 5 5l1 6q0 4-4 2l-3-3H9l-3 3q-4 2-4-2l1-6q1-5 5-5ZM6 11h4m-2-2v4m7-1h.2M18 10h.2",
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
  const {featured} = catalog;
  // Keep the catalog and the verified tour intact. Additional entries can
  // join only this copy of the directory, never the pinned roster.
  const worlds = catalog.worlds.slice();
  const catalogById = new Map(worlds.map(w=>[w.id,w]));
  const hasHosted = typeof HostedPlayer !== "undefined" && $("hosted");
  if (hasHosted) HostedPlayer.extend(worlds);
  const byId = new Map(worlds.map(w => [w.id,w]));
  const ids = LiveTour.lineup.filter(g=>!g.disabled && catalogById.get(g.id)?.repo === "https://github.com/" + g.repo).map(g=>g.id);
  const catalogPage=location.protocol==="file:" ? "catalog.html" : "/catalog.html";
  if(!ids.length || Travel.catalogRoute(location.hash)){
    location.replace(catalogPage + (Travel.catalogRoute(location.hash) ? location.hash : ""));
    return;
  }
  const live = w => ids.includes(w.id) && !LiveTour.paused().includes(w.id);
  const failedHere=new Set();
  const mix=Travel.mixer(byId,{
    pins:ids,
    canPrime:()=>player.canPrime?.(),
    startersForDevice:()=>coarse.matches ? Travel.starters.touch : Travel.starters.desktop
  });
  function launchError(id){
    if(!document.hidden && window.navigator?.onLine!==false && !LiveTour.paused().includes(id)) {
      failedHere.add(id);
      mix.failed(id);
    }
  }
  const hosted = hasHosted
    ? HostedPlayer.create(byId, LiveTour.lineup.map(g=>g.id),{
        step, repeatNext, menu:()=>setMenu(true),
        touchVerified:id=>Travel.qualified(id,true),
        status:(id,status)=>{
          // Retrying an embed is a new foreground request. Discard a pin
          // still preparing behind it and retain the same reserved ID.
          if(status==="retry" && hosted.open && active?.id===id)player.park();
          if(status==="error")launchError(id);
          window.TourStats?.creatorStatus?.(id,status);
        },
        frame:(id,ms,path)=>{
          // Yield to the newly visible frame. Its load event says nothing
          // about gameplay. A retry or another jump invalidates this work.
          const resume=()=>{if(active?.id===id && hosted.frameLoaded)prepareNext();};
          if(window.requestIdleCallback)window.requestIdleCallback(resume,{timeout:120});
          else setTimeout(resume,32);
          window.TourStats?.frame?.(id,ms,path);
        }
      })
    : {count:0,has:()=>false,ids:()=>[],prepare(){},close(){},start:()=>false};
  const unavailable=w=>w.status==="paused" || (hasHosted && HostedPlayer.unavailable(w.url));
  const playable = w => live(w) || hosted.has(w.id);
  function refreshCount() {
    const count=worlds.filter(playable).length;
    $("leave").setAttribute("aria-description",count+" playable worlds");
    $("playHereCount").textContent=count;
  }
  refreshCount();
  const badges = {
    "578a079f09ec": ["car","#efb1fc",-8], "5c0c18eb5431":["ship","#95d9ff",8],
    d732d04c8f02:["hall","#ffb693",-6], fadf3be5590b:["bridge","#a4edc1",7],
    "573e980c10b0":["skyline","#ffdf88",-5]
  };
  let storage;
  try { storage = window.localStorage; } catch {}
  const passport = Travel.passport(ids,storage);
  let corrected=false, searchTimer;
  const search = Travel.search(worlds,WorldSearch,value=>{corrected=value;});
  function reportSearch(){
    if(searchTimer===undefined)return;
    clearTimeout(searchTimer);
    searchTimer=undefined;
    if(!pass && input.value.trim())window.TourStats?.search(rows.length,corrected);
  }
  function settleSearch(){
    clearTimeout(searchTimer);
    searchTimer=undefined;
    if(input.value.trim() && window.TourStats)searchTimer=setTimeout(reportSearch,800);
  }
  const dir=$("directory"), input=$("query"), results=$("results");
  const activity=$("activity");
  const filters = [...document.querySelectorAll("[data-scope]")];
  const playFilter = filters.find(b=>b.dataset.scope==="live");
  // All pinned builds exercise touch controls in tests/browser.cjs. When a
  // build is paused the tile opens the original, so its own rating applies.
  const scopes = {
    external:w=>!playable(w),
    live:playable, touch: w => playable(w) ? Travel.qualified(w.id,true) : !unavailable(w) && w.phone === "touch",
    multi: w => !!w.multi,
    new: w => !!catalog.latest && w.added === catalog.latest && (catalogById.has(w.id) || hosted.has(w.id)),
  };
  // Use primary input, not width. A narrow desktop still gets the full tour.
  const coarse=matchMedia("(pointer: coarse)");
  // Device checks govern the controls and filters. Only featured titles can
  // enter the tour, including warmup. Direct choices remain available.
  const canDraw=w=>!!w && !failedHere.has(w.id) && Travel.isFeatured(w.id,coarse.matches);
  const creatorPool=()=>hosted.ids().filter(id=>canDraw(byId.get(id)));
  const arrange=Travel.gallery(storage,catalog.latest);
  const photos = new Map(), failed = new Set();
  const scroll = $("scroll");
  let active, timer, suggestion="", selected=-1, pass=false, arcade=false, rows=[];
  const directoryTab=() => $(arcade?"arcadeTab":"worldsTab");
  let confirmClear=false, rendered=false, savedTop=0;
  function worldImage(w) {
    return TourArt.path(w,featured);
  }
  // Cover slots are sized before the request. Only decoded images enter
  // the DOM, so a slow or missing image cannot displace another result.
  function attach(node, w) {
    const img=photos.get(w.id);
    if(!img || !node)return;
    if(node.classList.contains("card")){
      const shown=node.querySelector("img");
      if(shown && shown!==img)shown.replaceWith(img);
      return;
    }
    node.classList.remove("noCover");
    node.prepend(img);
    node.classList.add("card");
  }
  const waiting=new Set();
  function hydrate(w, index) {
    const id=w.id;
    const node=$("result-"+index);
    if(photos.has(id)){attach(node,w);return;}
    if(waiting.has(id) || failed.has(id))return;
    const path=worldImage(w);
    if(!path)return;
    const img=new Image();
    waiting.add(id);
    img.alt="";
    img.fetchPriority=index<8?"high":"low";
    img.src=window.tourInlineAssets?.[path] || (location.protocol==="file:" ? path : "/"+path);
    img.decode().then(()=>{
      if(img.naturalWidth<200 || img.naturalHeight<100)throw Error("invalid cover");
      if(!photos.get(id)?.hasAttribute("data-session"))photos.set(id,img);
      const item=results.querySelector('.tile[data-world="'+id+'"]');
      if(item)attach(item,w);
    }).catch(()=>{
      if(photos.has(id))return;
      failed.add(id);
      results.querySelector('.tile[data-world="'+id+'"]')?.classList.add("noCover");
    }).finally(()=>waiting.delete(id));
  }
  // The current trip can supply its own covers. Keep them in memory and
  // only replace an existing shot after the new one has decoded.
  const captures=new Map();
  async function showScene(id,photo) {
    if(!ids.includes(id))return;
    const img=new Image();
    captures.set(id,img);
    img.alt="";
    img.dataset.session="";
    img.src=photo;
    try {
      await img.decode();
      if(img.naturalWidth!==400 || img.naturalHeight!==225 || captures.get(id)!==img)return;
      photos.set(id,img);
      failed.delete(id);
      const item=results.querySelector('.tile[data-world="'+id+'"]');
      attach(item,byId.get(id));
    } catch { /* Existing, reviewed preview stays in place. */ }
    finally { if(captures.get(id)===img)captures.delete(id); }
  }
  function tile(w,i) {
    const creator=hosted.has(w.id);
    const internal=live(w)||creator;
    const tag=internal?"button":"a";
    const attrs=internal?'type="button"':`href="${plain(w.url)}" target="_blank" rel="noopener noreferrer"`;
    const desktop=!live(w) && w.phone==="desktop" && !scopes.touch(w);
    const cover=worldImage(w);
    const device=unavailable(w)?"Temporarily unavailable":w.contentAdvisory ||
      (desktop?"Desktop only":coarse.matches && creator && !scopes.touch(w)?"Touch unverified":"");
    const place=!arcade && Travel.isArcade(w.id)?"Arcade":w.place===w.name?"":w.place;
    // Multi-activity worlds may match a secondary tag. Display the match
    // instead of an unrelated primary tag in compact results.
    const mode=cover?"":Travel.modeLabel(w,activity.value);
    const caption=plain([unavailable(w)?device:"",place,mode,device || (input.value.trim() || !place || !cover ? w.maker : "")]
      .filter((value,index,all)=>value && value!==w.name && all.indexOf(value)===index).join(" · "));
    const externalHost=creator && !(typeof CreatorMirror!=="undefined" && CreatorMirror.has(w.id));
    const label=[w.name,place,w.maker,mode,device,externalHost?"play here, hosted by creator":internal?"play here":"opens creator site in a new tab"];
    const classes=["tile",cover?"withCover":"",failed.has(w.id)?"noCover":""].filter(Boolean).join(" ");
    return `<${tag} ${attrs} data-world="${w.id}" id="result-${i}" class="${classes}" role="option" aria-label="${plain([...new Set(label.filter(Boolean))].join(", "))}">
      <span class="meta"><strong>${plain(w.name)}</strong>${caption?`<small>${caption}</small>`:""}</span>
      <span class="route${creator?" creator":""}">${svg(internal?"play":"out")}</span>
    </${tag}>`;
  }
  function resumable(){
    return hosted.open || (player.isPlaying() && $("loading").hidden);
  }
  function markCurrent(){
    const old=results.querySelector('[aria-current="true"]');
    if(old){
      old.removeAttribute("aria-current");
      old.removeAttribute("aria-description");
      old.querySelector(".resumeLabel")?.remove();
    }
    if(!active || pass || !resumable())return;
    const item=results.querySelector('button[data-world="'+active.id+'"]');
    if(!item)return;
    item.setAttribute("aria-current","true");
    item.setAttribute("aria-description","Resume current game");
    item.querySelector(".meta").insertAdjacentHTML("beforeend",'<span class="resumeLabel">Resume</span>');
  }
  function stamp(w,i) {
    if (!live(w)) return tile(w,i);
    const [symbol,color,angle]=badges[w.id]||["world","#eebcff",5];
    return `<button class="stamp" data-world="${w.id}" id="result-${i}" role="option" style="--stamp:${color};--angle:${angle}deg">
      <span>${svg(symbol)}<b>${plain(w.place)}</b></span><small>${plain(w.name)}</small></button>`;
  }
  let composing=false;
  function updateGhost() {
    const q=input.value;
    const current=rows[selected];
    suggestion="";
    if(!pass && !composing && current && q.length>=2 && input.selectionStart===q.length && input.selectionEnd===q.length && !input.scrollLeft) {
      // Tab completes the highlighted row only. Stop offering a longer title
      // once the user has accepted a city such as San Francisco.
      const value=[current.place,current.name,current.maker].find(s=>s?.toLowerCase().startsWith(q.toLowerCase()));
      if(value && value.length>q.length)suggestion=value;
    }
    $("ghost").firstElementChild.textContent=q;
    $("ghost").lastElementChild.textContent=suggestion.slice(q.length);
    $("accept").hidden=!suggestion;
    $("reset").hidden=!q;
  }
  function choose(i) {
    const old=$("result-"+selected);
    if(old){old.classList.remove("active");old.setAttribute("aria-selected","false");}
    selected=i;
    updateGhost();
    const current=$("result-"+i);
    if(!current) return input.removeAttribute("aria-activedescendant");
    current.classList.add("active");
    current.setAttribute("aria-selected","true");
    input.setAttribute("aria-activedescendant",current.id);
    current.scrollIntoView({block:"nearest"});
  }
  let showingSearch=false;
  function showRows(saved) {
    const count=rows.length;
    const list=!!input.value.trim() && !pass;
    showingSearch=list;
    // Search uses one list in score order. Artwork never changes which world
    // Enter opens, or how far the user moves with an arrow key.
    const section=(group,kind,offset)=>group.length
      ? '<div role="group" class="'+kind+'">'+group.map((w,i)=>tile(w,i+offset)).join("")+"</div>" : "";
    if(saved)results.replaceChildren(...saved.nodes);
    else if(pass)results.innerHTML='<div class="stamps">'+rows.map(stamp).join("")+'</div>';
    else if(list)results.innerHTML=section(rows,"searchResults",0);
    else {
      // Keep each result in the same slot as covers arrive or fail.
      const here=rows.filter(playable), away=rows.filter(w=>!playable(w));
      rows=[];
      const filtered=!!activity.value || filters.some(b=>b.getAttribute("aria-pressed")==="true");
      const group=(items,title,shelf)=>{
        if(!items.length)return "";
        const images=items.filter(worldImage);
        // A filtered deep link must not seed the next unfiltered rotation.
        const pictured=arrange(shelf,images,filtered);
        const textOnly=arrange(shelf+"-links",items.filter(w=>!worldImage(w)),filtered);
        const contents=Travel.sections(pictured,textOnly).map(block=>{
          const offset=rows.length;
          rows.push(...block.items);
          return section(block.items,block.kind,offset);
        }).join("");
        return '<section class="shelf" role="group" aria-label="'+title+'"><h2>'+title+
          ' <span>'+items.length+'</span></h2>'+contents+'</section>';
      };
      const picks=[], more=[], games=[];
      for(const w of here){
        if(!arcade && Travel.isArcade(w.id))games.push(w);
        else if(!arcade && canDraw(w))picks.push(w);
        else more.push(w);
      }
      const pane=arcade?"arcade-":"";
      const promoted=group(picks,"In the shuffle",coarse.matches?"featured-touch":"featured-desktop");
      const local=coarse.matches
        ? group(more.filter(scopes.touch),"Touch games",pane+"touch")+group(more.filter(w=>!scopes.touch(w)),"More games",pane+"other")
        : group(more,"Play here",pane+"desktop");
      results.innerHTML=promoted+local+group(games,"Arcade","new-arcade")+group(away,"Open in a new tab",pane+"external");
    }
    markCurrent();
    results.setAttribute("aria-label",pass?"Passport stamps":arcade?"Arcade games":"Worlds");
    if(!pass)rows.forEach((w,i)=>{if(worldImage(w))hydrate(w,i);});
    if(!count)results.innerHTML=`<div class="empty">${pass?"Play a world to collect its stamp.":arcade?"No matching games.":"No matching worlds."}<button id="again">${pass?"Explore worlds":"Clear search and filters"}</button></div>`;
    $("status").textContent=pass?count+" of "+ids.length+" tour stamps":count+(arcade?" game":" world")+(count===1?"":"s");
    // Keep the filtered count in view on short screens. The footer still
    // announces changes to assistive technology, even below the fold.
    const matches=$("playHereMatches");
    if(!pass)$("playHereCount").textContent=rows.filter(playable).length;
    matches.hidden=pass || playFilter.getAttribute("aria-pressed")!=="true";
    $("playHereCount").hidden=!matches.hidden;
    matches.textContent=matches.hidden?"":"("+count+")";
    $("clearPass").hidden=!pass || !count;
    choose(saved ? saved.selected : list && count ? 0 : -1);
    rendered=true;
  }
  function render(refining=false) {
    if(pass){
      rows=passport.visited().map(id=>byId.get(id));
      scroll.scrollTop=0;
      return showRows();
    }
    const before=rows;
    const enabled=filters.filter(b=>b.getAttribute("aria-pressed")==="true");
    const selectedActivity=activity.value || "";
    $("tune").classList.toggle("filtered",!!enabled.length || !!selectedActivity);
    activity.classList.toggle("filtered",!!selectedActivity);
    // Search and New span both collections from Worlds. New has a separate
    // Arcade shelf. The ordinary directory and Arcade never share entries.
    const all=!arcade && (!!input.value.trim() || enabled.some(b=>b.dataset.scope==="new"));
    const filtered=worlds.filter(w=>(catalogById.has(w.id) || hosted.has(w.id)) &&
      (all || Travel.isArcade(w.id)===arcade) &&
      enabled.every(b=>scopes[b.dataset.scope](w)));
    const groups=Travel.byActivity(search(input.value,filtered));
    activity.innerHTML=[...groups].map(([label,items])=>{
      const state=label===selectedActivity?" selected":label && !items.length?" disabled":"";
      return '<option value="'+plain(label)+'"'+state+'>'+plain(label || "All activities")+' ('+items.length+')</option>';
    }).join("");
    rows=groups.get(selectedActivity);
    if(input.value.trim()) {
      const term=WorldSearch.norm(input.value);
      const ranks=new Map();
      for(const w of rows) {
        const name=WorldSearch.norm(w.name);
        const title=name.startsWith(term);
        const prefix=title || [w.place,w.maker].some(s=>WorldSearch.norm(s).startsWith(term));
        // Keep activity, alias and mid-title matches behind direct prefixes.
        // A new place such as Road to Mars must not displace a matching game title.
        ranks.set(w,name===term ? -1 : (prefix ? 0 : 4)+(playable(w) ? 0 : 2)+(prefix && !title ? 1 : 0));
      }
      rows.sort((a,b)=>ranks.get(a)-ranks.get(b));
    }
    scroll.scrollTop=0;
    // Further letters can leave the same ordered matches. Keep the decoded
    // covers and only update keyboard selection and completion in that case.
    if(refining && showingSearch && input.value.trim() && rows.length===before.length &&
        rows.every((w,i)=>w===before[i])) {
      choose(rows.length?0:-1);
      return;
    }
    showRows();
  }
  // Reviews turn over on UTC days. Recheck long-lived or restored tabs.
  let lastCount=hosted.count, reviewTimer;
  function refreshReviews(){
    clearTimeout(reviewTimer);
    const count=hosted.count;
    if(count!==lastCount){
      lastCount=count;
      refreshCount();
      if(dir.hidden)rendered=false;
      else {
        offerOriginal();
        if(!pass)render();
      }
    }
    reviewTimer=setTimeout(refreshReviews,86400000-Date.now()%86400000+100);
  }
  document.addEventListener("visibilitychange",refreshReviews);
  refreshReviews();
  // A passport visit temporarily detaches the existing directory. Restore
  // its nodes only if the query, device and eligible destinations still match.
  let savedDirectory;
  function directoryKey() {
    return JSON.stringify([arcade,input.value,activity.value,coarse.matches,filters.map(b=>b.getAttribute("aria-pressed")),
      ids.filter(id=>player.has(id)),hosted.ids()]);
  }
  function switchTab(book) {
    if(book && !pass){
      savedTop=scroll.scrollTop;
      if(rendered && rows.length)
        savedDirectory={key:directoryKey(),rows,selected,nodes:[...results.children]};
    }
    const returning=pass && !book;
    pass=book;
    $("worldsTab").setAttribute("aria-pressed",String(!pass && !arcade));
    $("arcadeTab").setAttribute("aria-pressed",String(!pass && arcade));
    $("passportTab").setAttribute("aria-pressed",String(pass));
    input.placeholder=arcade?"Search arcade games":"Search worlds, cities, creators";
    input.setAttribute("aria-label",arcade?"Arcade game or creator":"World, city or creator");
    $("finder").hidden=pass;
    $("filters").hidden=pass || $("tune").getAttribute("aria-expanded")!=="true";
    confirmClear=false;
    $("clearPass").textContent="Clear stamps";
    if(returning && rendered && savedDirectory && savedDirectory.key===directoryKey()){
      rows=savedDirectory.rows;
      showRows(savedDirectory);
    } else render();
    if(returning){
      savedDirectory=undefined;
      scroll.scrollTop=savedTop;
    }
  }
  window.addEventListener("storage",e=>{
    if(e.storageArea!==storage || !passport.refresh(e.key) || dir.hidden || !pass)return;
    const focused=document.activeElement;
    const id=focused?.dataset.world;
    const restore=results.contains(focused) || focused===$("clearPass");
    switchTab(true);
    if(restore){
      const stamp=id && results.querySelector('[data-world="'+id+'"]');
      (stamp || $("passportTab")).focus({preventScroll:true});
    }
  });
  // Random always follows the device's curated tour, even though it opens
  // original URLs externally. Explicit directory links stay independent.
  const originals = new Map(worlds.filter(w=>/^https:\/\//.test(w.url) &&
    !unavailable(w) && !w.interstitial && !w.unconfirmed && !w.contentAdvisory && (!w.status || w.status==="published")).map(w=>[new URL(w.url).href,w]));
  const eligibleOriginal=w=>canDraw(w) && playable(w);
  const choices=()=>[...originals].filter(([,w])=>eligibleOriginal(w)).map(([url])=>url);
  const outbound=Travel.deck(choices,Math.random,choices,Travel.mixer(originals).next);
  const randomLink=$("randomOriginal");
  $("randomCount").textContent=choices().length;
  const onward=$("continueTour");
  let originalRoute="";
  // Keep the creator launch a normal, isolated link. No navigation supplied
  // by a hash or user input can become the address of a frame or a popup.
  function offerReturn(event){
    if(event && (event.type!=="click" || event.defaultPrevented || event.button ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey))return;
    randomLink.hidden=true;
    onward.hidden=false;
    if(event)onward.focus({preventScroll:true});
  }
  function continueTrip(){
    const id=trip.peek();
    if(!id || !visit(id,"next",performance.now()))notice("No other verified games on this device");
  }
  onward.onclick=continueTrip;
  function offerOriginal(){
    const count=choices().length;
    $("randomCount").textContent=count;
    randomLink.setAttribute("aria-label","Random original from "+count+(coarse.matches?" touch":"")+" worlds, opens creator site in a new tab");
    const url=outbound.peek();
    randomLink.hidden=dir.hidden || arcade || !onward.hidden || !url;
    if(url)randomLink.href=url;
    else randomLink.removeAttribute("href");
  }
  function launchOriginal(event){
    if(event.type==="auxclick" && event.button!==1 || event.defaultPrevented)return;
    const w=originals.get(randomLink.href);
    if(!eligibleOriginal(w)){
      event.preventDefault();
      offerOriginal();
      return;
    }
    outbound.arrive(randomLink.href,"next");
    window.TourStats?.outbound?.(w.id);
    // Preserve the actual link until the browser has followed it.
    offerReturn(event);
    setTimeout(offerOriginal,0);
  }
  randomLink.addEventListener("click",launchOriginal);
  randomLink.addEventListener("auxclick",launchOriginal);
  // The phone shortcut borrows the two existing filters for one visit.
  // Keep the regular directory's query, filters and scroll position intact.
  let returnToDirectory;
  $("touchGames").onclick=()=>{
    reportSearch();
    const query=input.value, previousActivity=activity.value, top=savedTop, expanded=$("tune").getAttribute("aria-expanded"), wasArcade=arcade;
    const pressed=filters.map(b=>b.getAttribute("aria-pressed"));
    returnToDirectory=()=>{
      arcade=wasArcade;
      input.value=query;
      activity.value=previousActivity;
      savedTop=top;
      $("tune").setAttribute("aria-expanded",expanded);
      filters.forEach((b,i)=>b.setAttribute("aria-pressed",pressed[i]));
      rendered=false;
    };
    arcade=Travel.isArcade(active.id);
    input.value="";
    activity.value="";
    savedTop=0;
    $("tune").setAttribute("aria-expanded","true");
    for(const b of filters)b.setAttribute("aria-pressed",String(["live","touch"].includes(b.dataset.scope)));
    rendered=false;
    setMenu(true);
  };
  function setMenu(open,resume=true) {
    if(!open && resume && !active)return continueTrip();
    if(!open || dir.hidden)onward.hidden=true;
    randomLink.hidden=true;
    if(open){
      player.capture();
      hosted.collapse?.();
    }
    $("copy").hidden=true;
    $("leave").setAttribute("aria-expanded",String(open));
    $("leave").setAttribute("aria-label",open?"Resume current world":"Search worlds and open passport");
    $("leave").title=open?"Resume (Esc)":"Explore worlds (Esc)";
    $("close").hidden=!open || !active;
    if(open && !active){
      $("leave").title="Start tour (Esc)";
      $("leave").setAttribute("aria-label","Start tour");
    }
    document.querySelector(".controls").hidden=open;
    $("about").hidden=true;
    if(!open && !pass && !dir.hidden)savedTop=scroll.scrollTop;
    $("player").classList.toggle("browsing",open);
    dir.hidden=!open;
    syncBrowsing();
    if(open)offerOriginal();
    document.querySelector("main").inert=open;
    if(!open){
      clearDirectoryLink();
      if(returnToDirectory){
        reportSearch();
        returnToDirectory();
        returnToDirectory=undefined;
      }
      // A new selection takes focus itself. Avoid briefly reactivating
      // the old game or starting a second reservation on its way out.
      if(!resume)return;
      if(hosted.open) $("liveNext").focus({preventScroll:true});
      else player.focus();
      Promise.resolve().then(prepareNext);
      return;
    }
    if(document.pointerLockElement)document.exitPointerLock?.();
    if(!rendered || pass)switchTab(false);
    else markCurrent();
    scroll.scrollTop=savedTop;
    (matchMedia("(pointer: fine)").matches ? input : directoryTab()).focus({preventScroll:true});
  }
  function notice(message) {
    clearTimeout(timer);
    $("notice").textContent=message;
    $("notice").hidden=false;
    timer=setTimeout(()=>$("notice").hidden=true,1800);
  }
  function changed(w,action,primed){
      const source=action==="next"?"shuffle":action==="previous"?"back":action==="retry"?"retry":
        !active ? (opening?"shared":"home") : "directory";
      window.TourStats?.stop?.(w.id,hosted.open?"creator":"pin",action,source);
      syncBrowsing();
      trip.arrive(w.id,action);
      // Pick once now. A later Tab uses this same reservation unless approval changes.
      reserve();
      $("player").dataset.world=w.id;
      $("credits").hidden=hosted.open;
      const shared = [...ids,...hosted.ids(),...(active ? [active.id] : [])];
      const address=Travel.address(location.href,w.id,!active,shared);
      if(address) {
        // A restricted history API must never interrupt the game.
        try { history.replaceState(history.state,"",address); } catch {}
      }
      active=w;
      $("loading").classList.toggle("quick",primed);
      $("loading").classList.toggle("backward",action==="previous");
      // A random trip keeps one recognizable tab. A shared trip names its destination.
      document.title=Travel.sharedId(shared,location.hash,location.pathname) ? Travel.tabTitle(w) : "Tab Tourist";
      $("maker").textContent=w.place+" · "+w.maker;
      $("gameName").textContent=w.name;
      $("loadOriginal").href=w.url;
      $("notice").hidden=true;
  }

  // The directory and both player types share one shuffle and one history.
  // Restrict random picks, including warmup. Never rewrite a shared link,
  // manual directory selection or history just because it needs a keyboard.
  const pins=()=>ids.filter(id=>player.eligible(id));
  const autoPins=()=>pins().filter(id=>canDraw(byId.get(id)));
  const trip=Travel.deck(()=>[...autoPins(),...creatorPool()],Math.random,()=>[...pins(),...hosted.ids()],mix.next);
  coarse.addEventListener?.("change",()=>{
    if(dir.hidden)rendered=false;
    else {
      offerOriginal();
      if(!pass)render();
    }
    reserve();
    prepareNext();
  });
  function reserve(){
    const id=trip.peek();
    hosted.prepare(id);
    return id;
  }
  function prepareNext(){
    if(!active || document.hidden || !dir.hidden || !$("copy").hidden)return;
    if(hosted.open && !hosted.frameLoaded)return;
    const id=reserve();
    if(ids.includes(id))player.prepare();
    else hosted.warm?.(id);
  }
  function syncBrowsing(){window.TourStats?.browse?.(!dir.hidden || !$("copy").hidden);}
  document.addEventListener("visibilitychange",prepareNext);
  // The OS owns repeat and release. Never start a timer that could outlive
  // focus or a frame. All paths, including trusted in-game relays, share a
  // single throttle. Deliberate separate taps are never throttled.
  let lastStep=-Infinity;
  function repeatNext(){
    if(document.hidden || document.hasFocus?.()===false || performance.now()-lastStep<190)return;
    step("next");
  }
  function step(action){
    const inputAt=performance.now();
    if(!dir.hidden || !$("copy").hidden)return;
    lastStep=inputAt;
    const id=action==="previous"?trip.back():trip.peek();
    if(id)visit(id,action,inputAt);
    else notice(action==="previous"?"First stop of this trip":"No other verified games on this device");
  }
  function visit(id,action="start",inputAt){
    const w=byId.get(id);
    if(!w || !playable(w))return false;
    if(document.pointerLockElement)document.exitPointerLock?.();
    const resume=id===active?.id && resumable();
    if(!dir.hidden)setMenu(false,resume);
    if(resume)return true;
    if(live(w)){
      hosted.close();
      hosted.prepare(null);
      player.visit(id,action,inputAt);
      return true;
    }
    player.park();
    if(!hosted.start(id))return false;
    changed(w,action,false);
    $("liveTitle").textContent=w.name;
    $("liveMaker").textContent=w.place+" · "+w.maker;
    $("liveHint").textContent=$("hostedHint").textContent;
    $("original").href=w.url;
    $("original").setAttribute("aria-label","Open "+w.name+" in a new tab");
    $("credits").hidden=true;
    return true;
  }
  const player=LiveTour.create(catalogById,$,{
    preview:true,prepare:true,bootClock:true,order:ids,canFocus:()=>!hosted.open && dir.hidden && $("copy").hidden,
    automatic:id=>canDraw(byId.get(id)),creatorIds:creatorPool, startCreator:id=>visit(id),
    chooseOpener:mix.opener,
    starters:()=>coarse.matches ? Travel.starters.touch : Travel.starters.desktop,
    onFail:w=>launchError(w.id),onCrash:w=>launchError(w.id),
    onScene:showScene,
    onRoster(){
      refreshCount();
      if(!dir.hidden){offerOriginal();render();}
      else rendered=false;
    },
    onMenu:()=>setMenu(true),
    onChange:changed,
    nextId:reserve,repeatNext,
    step,
    hasAlternatives:()=>hosted.count>0,
    canPrepare:()=>hosted.frameLoaded && !document.hidden && dir.hidden && $("copy").hidden,
    onReady(w,timing){
      failedHere.delete(w.id);
      if(!document.hidden)mix.ready(w.id,timing.total);
      // A connection hint for a creator doesn't require a second scene.
      // This also covers phones where pin prefetch is unavailable.
      if(!document.hidden && dir.hidden && $("copy").hidden)hosted.warm?.(reserve());
      passport.stamp(w.id);
      if(!dir.hidden && !pass)markCurrent();
      if(!dir.hidden && pass)render();
      performance.clearMeasures?.("world-ready");
      try {performance.measure("world-ready",{start:Math.max(0,performance.now()-timing.total),detail:{id:w.id,...timing}});} catch {}
    }
  });
  $("leave").onclick=()=>setMenu(dir.hidden);
  $("close").onclick=()=>setMenu(false);
  for(const id of ["liveNext","livePrev"]) $(id).addEventListener("click",()=>{
    if(!dir.hidden)setMenu(false);
    $("copy").hidden=true;
    syncBrowsing();
  },true);
  $("tune").onclick=()=>{
    $("filters").hidden=!$("filters").hidden;
    $("tune").setAttribute("aria-expanded",String(!$("filters").hidden));
  };
  activity.onchange=()=>render();
  for(const b of filters)b.onclick=()=>{
    b.setAttribute("aria-pressed",String(b.getAttribute("aria-pressed")!=="true"));
    if(b.dataset.scope==="external" || b.dataset.scope==="live"){
      const other=b.dataset.scope==="external"?"live":"external";
      filters.find(x=>x.dataset.scope===other).setAttribute("aria-pressed","false");
    }
    if(b.dataset.scope==="new" && b.getAttribute("aria-pressed")==="false" && location.hash==="#new")clearDirectoryLink();
    render();
  };
  $("passportTab").onclick=()=>switchTab(true);
  function browse(games){
    if(arcade===games){
      if(pass)switchTab(false);
      else input.focus();
      return;
    }
    reportSearch();
    clearDirectoryLink();
    arcade=games;
    activity.value="";
    savedTop=0;
    input.value="";
    for(const b of filters)b.setAttribute("aria-pressed","false");
    offerOriginal();
    switchTab(false);
  }
  $("worldsTab").onclick=()=>browse(false);
  $("arcadeTab").onclick=()=>browse(true);
  $("info").onclick=()=>{
    $("about").hidden=false;
    $("back").focus();
  };
  $("back").onclick=()=>{$("about").hidden=true;$("info").focus();};
  $("clearPass").onclick=()=>{
    if(!confirmClear){confirmClear=true;$("clearPass").textContent="Confirm clear";return;}
    passport.clear();switchTab(true);$("again")?.focus({preventScroll:true});
  };
  $("reset").onclick=()=>{input.value="";input.focus();render();};
  function accept(){
    if(!suggestion)return;
    input.value=suggestion;input.focus();input.setSelectionRange(input.value.length,input.value.length);
    render();
  }
  $("accept").onclick=accept;
  input.oninput=()=>{render(true);settleSearch();};
  input.addEventListener("compositionstart",()=>{composing=true;updateGhost();});
  input.addEventListener("compositionend",()=>{composing=false;updateGhost();});
  input.addEventListener("selectionchange",updateGhost);
  input.addEventListener("scroll",updateGhost);
  const typing=e=>composing || e.isComposing || e.keyCode===229;
  input.onkeydown=e=>{
    if(typing(e) || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey)return;
    if(e.key==="Tab")updateGhost();
    if(e.key==="Tab" && (suggestion || e.repeat)){e.preventDefault();if(!e.repeat)accept();return;}
    if(["ArrowUp","ArrowDown"].includes(e.key) && rows.length){
      e.preventDefault();
      const next=Math.max(0,Math.min(rows.length-1,selected+(e.key==="ArrowDown"?1:-1)));
      choose(next);return;
    }
    if(e.key==="Enter" && rows.length && !e.repeat){
      e.preventDefault();$("result-"+Math.max(0,selected))?.click();
    }
  };
  // On an intentional press, let the existing anonymous hint get a head
  // start. Never open a frame on hover, focus or a directory scroll.
  function hint(id) {
    if(id!==active?.id && hosted.has(id))hosted.prepare(id);
  }
  results.addEventListener("pointerdown",e=>{
    if(e.button===0 && e.pointerType!=="touch" && !dir.hidden)
      hint(e.target.closest("button[data-world]")?.dataset.world);
  });
  $("livePrev").addEventListener("pointerdown",e=>{
    if(e.button===0 && dir.hidden && $("copy").hidden)hint(trip.peekBack());
  });
  results.onclick=e=>{
    if(e.target.id==="again"){
      if(!pass){
        input.value="";
        activity.value="";
        filters.forEach(b=>b.setAttribute("aria-pressed","false"));
        if(location.hash==="#new")clearDirectoryLink();
      } else {
        arcade=false;
        offerOriginal();
      }
      switchTab(false);
      (matchMedia("(pointer: fine)").matches ? input : directoryTab()).focus({preventScroll:true});
      return;
    }
    if(e.target.closest("[data-world]"))reportSearch();
    const link=e.target.closest("a[data-world]");
    if(link){
      window.TourStats?.open(link.dataset.world);
      offerReturn(e);
    }
    const target=e.target.closest("button[data-world]");
    if(target){
      if(!visit(target.dataset.world)){
        render();notice("Review expired. Use the original link.");
      }
    }
  };
  for(const link of [$("original"),$("loadOriginal"),$("hostedOriginal")])link?.addEventListener("click",()=>window.TourStats?.open(active.id));
  $("share").onclick=async()=>{
    try {
    const w=active;
    const url=location.protocol==="file:" ? w.url : Travel.link(location.href,w.id);
    if(navigator.share && matchMedia("(pointer: coarse)").matches){
      try{await navigator.share({url});window.TourStats?.share?.(w.id,"native");return;}
      catch(error){if(error.name==="AbortError")return;}
    }
    try{
      await navigator.clipboard.writeText(url);
      window.TourStats?.share?.(w.id,"copy");
      notice(location.protocol==="file:"?"Creator link copied":"World link copied");
    }catch{
      $("copy").hidden=false;syncBrowsing();$("url").value=url;$("url").select();
    }
    } finally {
      if (document.activeElement===$("share") && dir.hidden && $("copy").hidden)
        hosted.open?$("liveNext").focus({preventScroll:true}):player.focus();
    }
  };
  $("closeCopy").onclick=()=>{$("copy").hidden=true;if(dir.hidden)setMenu(false);else $("close").focus();};
  document.addEventListener("keydown",e=>{
    if(typing(e))return;
    if(!dir.hidden || !$("copy").hidden){
      if(e.key==="Tab" && e.target===onward && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey){
        e.preventDefault();
        if(!e.repeat)continueTrip();
        return;
      }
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
    if(hosted.open) {
      if(e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey)return;
      if(e.key==="Escape"){
        e.preventDefault();
        if(!e.repeat){
          if(!$("hostedPanel").hidden){
            hosted.collapse();
            $("liveNext").focus({preventScroll:true});
          } else setMenu(true);
        }
      } else if(e.key==="Tab" && (e.target===$("liveNext") || !e.target.closest?.("input,textarea,select,[contenteditable],button,a"))){
        e.preventDefault();
        if(!e.repeat)step(e.shiftKey?"previous":"next");
        else if(!e.shiftKey && e.isTrusted)repeatNext();
      }
      return;
    }
    if(e.key==="Tab" && (e.target!==$("liveNext") || !$("retry").hidden) && e.target.closest?.("button,a"))return;
    player.keydown(e);
  });
  // Open a collection without replacing the active game. These fragments
  // never supply an iframe URL or a player approval.
  function clearDirectoryLink(){
    if(location.hash==="#new" || location.hash==="#arcade" || (originalRoute && originalRoute===location.hash)){
      originalRoute="";
      try { history.replaceState(history.state,"",location.pathname+location.search); } catch {}
    }
  }
  function directoryLink(){
    if(location.hash!=="#new" && location.hash!=="#arcade")return false;
    arcade=location.hash==="#arcade";
    input.value="";
    activity.value="";
    for(const b of filters)b.setAttribute("aria-pressed",String(!arcade && b.dataset.scope==="new"));
    $("tune").setAttribute("aria-expanded",String(!arcade));
    savedTop=0;
    rendered=false;
    setMenu(true);
    return true;
  }
  function originalFromLink(){
    const id=Travel.sharedId([...catalogById.keys()],location.hash);
    const w=catalogById.get(id);
    if(!w || playable(w))return false;
    arcade=Travel.isArcade(id);
    originalRoute=location.hash;
    if(!active)player.park();
    input.value=w.name;
    activity.value="";
    for(const b of filters)b.setAttribute("aria-pressed","false");
    savedTop=0;
    rendered=false;
    setMenu(true);
    offerReturn();
    const target=results.querySelector('a[data-world="'+id+'"]');
    if(target){
      choose(rows.indexOf(w));
      target.focus({preventScroll:true});
    }
    return true;
  }
  window.addEventListener("hashchange",()=>{
    if(directoryLink() || originalFromLink())return;
    if(Travel.catalogRoute(location.hash)){location.replace(catalogPage+location.hash);return;}
    const id=Travel.sharedId([...ids,...hosted.ids()],location.hash,location.pathname);
    if(id)visit(id);
  });
  if(location.hash==="#play") history.replaceState(null,"",location.pathname+location.search);
  const opening=Travel.sharedId([...ids,...hosted.ids()],location.hash,location.pathname);
  if(originalFromLink())return;
  if(hosted.has(opening))visit(opening);
  else if(opening || autoPins().length || creatorPool().length)player.start(opening);
  else setMenu(true);
  directoryLink();
})();
