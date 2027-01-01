"use strict";

(() => {
  const isNew=Travel.firstVisit();
  const $ = id => document.getElementById(id);
  const paths = {
    down:"M6 9l6 6 6-6", forward:"M5 12h14m-6-6 6 6-6 6", previous:"M5 5v14M19 5 9 12l10 7Z",
    list:"M4 6h.5M9 6h11M4 12h.5M9 12h11M4 18h.5M9 18h11",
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

  // Keep the catalog and the verified tour intact. Additional entries can
  // join only this copy of the directory, never the pinned roster.
  let worlds = catalog.worlds.filter(w=>!Travel.isArcade(w.id));
  const catalogById = new Map(worlds.map(w=>[w.id,w]));
  // Keep the established short tab label after the static search card.
  if (document.title === "Tab Tourist | Explore Playable Worlds") document.title="Tab Tourist";
  const hasHosted = typeof HostedPlayer !== "undefined" && $("hosted");
  const coarse=matchMedia("(pointer: coarse)");
  const renewHere=location.origin==="https://tabtourist.com" && hasHosted;
  if (hasHosted) HostedPlayer.extend(worlds, Date.now(), !!renewHere || !!document.documentElement?.dataset?.worldId);
  worlds = worlds.filter(w=>!Travel.isArcade(w.id));
  const byId = new Map(worlds.map(w => [w.id,w]));
  // The public index includes direct links outside this device's shuffle.
  const worldTotal=$("worldTotal");
  if(worldTotal)worldTotal.textContent=byId.size.toLocaleString("en-US");
  const ids = LiveTour.lineup.filter(g=>!g.disabled && catalogById.get(g.id)?.repo === "https://github.com/" + g.repo).map(g=>g.id);
  const catalogPage=location.protocol==="file:" ? "catalog.html" : "/catalog.html";
  if(!ids.length || Travel.catalogRoute(location.hash)){
    location.replace(catalogPage + (Travel.catalogRoute(location.hash) ? location.hash : ""));
    return;
  }
  const live = w => ids.includes(w.id) && !LiveTour.paused().includes(w.id);
  const failedHere=new Set();
  let retryingCreator;
  // Device-specific history can be unavailable in private windows.
  let storage;
  try {storage=window.localStorage;} catch {}
  function launchError(id){
    if(!document.hidden && window.navigator?.onLine!==false && !LiveTour.paused().includes(id)) {
      failedHere.add(id);
      rendered=false;
    }
  }
  const hosted = hasHosted
    ? HostedPlayer.create(byId, LiveTour.lineup.map(g=>g.id),{
        step, repeatNext, menu:()=>setMenu(true),
        preloadEligible:id=>canDraw(byId.get(id)) && reservation()===id,
        returnEligible:id=>canDraw(byId.get(id)),
        touch:()=>coarse.matches, touchVerified:id=>Travel.qualified(id,true),
        status:(id,status)=>{
          // Retrying an embed is a new foreground request. Discard a pin
          // still preparing behind it and retain the same reserved ID.
          if(status==="retry" && hosted.open && active?.id===id){
            retryingCreator=id;
            player.park();
          }
          // Failed launches tear down their frame. A pending frame can already
          // accept input while a slow asset delays its load event.
          if(status==="error" && hosted.framePending)status="timeout";
          if(status==="error"){
            retryingCreator=undefined;
            launchError(id);
          }
          window.TourStats?.creatorStatus?.(id,status);
        },
        frame:(id,ms,path)=>{
          // A completed manual retry can clear this tab's launch failure.
          // The reviewed route and device rules still govern every draw.
          if(retryingCreator===id && active?.id===id && hosted.frameLoaded){
            retryingCreator=undefined;
            if(failedHere.delete(id)){
              rendered=false;
              refreshCount();
              if(!dir.hidden){offerRandom();render();}
            }
          }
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
  // List and Globe share the device check. Only Random and Tab require a shuffle pick.
  const here=w=>!failedHere.has(w.id) && !unavailable(w) && Travel.qualified(w.id,coarse.matches) && playable(w);
  function refreshCount() {
    const count=worlds.filter(inTour).length;
    $("tourView").setAttribute("aria-description",count+" playable worlds");
    $("playHereCount").textContent=count;
  }
  let corrected=false, searchTimer, lastCorrection;
  const makeSearch=()=>Travel.search(worlds,WorldSearch,value=>{lastCorrection=value;});
  let search=makeSearch(), loadingDetails=false;
  // The tour, shared links and basic ranking rows work offline. Load optional
  // directory fields once, on demand, and retry a failed request on reopen.
  async function loadDetails(){
    if(loadingDetails || !catalog.details)return;
    loadingDetails=true;
    try{
      const result=await fetch(catalog.details,{credentials:"omit",redirect:"error",mode:"same-origin",priority:"low"});
      if(!result.ok)return;
      const details=await result.json();
      for(const [id,fields] of Object.entries(details)){
        const row=catalogById.get(id);
        if(!row || !fields || ids.includes(id) || hosted.has(id))continue;
        for(const key of ["terms","summary","controls","post","creatorPosts","evidence"])
          if(Object.hasOwn(fields,key))row[key]=fields[key];
      }
      delete catalog.details;
      search=makeSearch();
      if(!$("planet").hidden){
        rendered=false;
        updatePlaces();
      }else if(originalRoute || input.value.trim()){
        rendered=false;
        if(!dir.hidden){
          const top=scroll.scrollTop;
          const focused=results.contains?.(document.activeElement) && document.activeElement?.dataset?.world;
          render();
          scroll.scrollTop=top;
          if(focused)results.querySelector('[data-world="'+focused+'"]')?.focus({preventScroll:true});
        }
      }
    }catch{/* Degraded connections retain all titles and original links. */}
    finally{loadingDetails=false;}
  }
  function reportSearch(){
    if(searchTimer===undefined)return;
    clearTimeout(searchTimer);
    searchTimer=undefined;
    if(input.value.trim())window.TourStats?.search(rows.length,corrected);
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
  const scopes = {
    live:here, touch:w=>Travel.qualified(w.id,true),
    multi: w => !!w.multi,
    new: w => !!catalog.latest && w.added === catalog.latest && (catalogById.has(w.id) || hosted.has(w.id)),
  };
  // Use primary input, not width. A narrow desktop still gets the full tour.
  // Rankings must never expand the device shuffle.
  const canDraw=w=>!!w && !failedHere.has(w.id) && !unavailable(w) && Travel.isFeatured(w.id,coarse.matches);
  const inTour=w=>canDraw(w) && playable(w);
  refreshCount();
  const creatorPool=()=>hosted.ids().filter(id=>canDraw(byId.get(id)));
  const scroll = $("scroll");
  let active, timer, suggestion="", selected=-1, rows=[], rendered=false, savedTop=0;
  const model=$("model"), source=$("source");
  const picker=$("modelPicker"), menu=$("modelMenu");
  const [anyModel]=menu.querySelectorAll("button");
  const options=[anyModel,...WorldModels.filters.filter(({key})=>key!=="known" && key!=="unknown")
    .map(({key,label})=>{
      const option=document.createElement("button");
      option.type="button";
      option.setAttribute("role","menuitemradio");
      option.tabIndex=-1;
      option.value=key;
      option.textContent=label;
      return option;
    })];
  let visibleOptions=[anyModel], modelCount;
  function updateModelCounts(){
    for(const option of options){
      const n=modelCount(option.value);
      option.dataset.count=String(n);
      option.setAttribute("aria-label",option.textContent+", "+n+(n===1?" world":" worlds"));
    }
    const named=options.slice(1).filter(option=>Number(option.dataset.count)>0)
      .sort((a,b)=>Number(b.dataset.count)-Number(a.dataset.count) || a.textContent.localeCompare(b.textContent));
    const next=[anyModel,...named.slice(0,3)];
    if(next.length===visibleOptions.length && next.every((option,i)=>option===visibleOptions[i]))return;
    const focused=document.activeElement;
    menu.replaceChildren(...next);
    if(visibleOptions.includes(focused)) (next.includes(focused)?focused:anyModel).focus();
    visibleOptions=next;
  }
  function syncModel(){
    for(const option of options){
      const selected=option.value===model.value;
      option.setAttribute("aria-checked",String(selected));
      if(selected){
        $("modelLabel").textContent=option.value ? option.textContent : "Built with";
        model.setAttribute("aria-label","Built with, "+option.textContent);
      }
    }
    model.classList.toggle("filtered",!!model.value);
  }
  function closePicker(){
    menu.hidden=true;
    model.setAttribute("aria-expanded","false");
  }
  function openPicker(choose){
    if(menu.hidden)updateModelCounts();
    const option=choose(visibleOptions);
    if(!option)return false;
    menu.hidden=false;
    model.setAttribute("aria-expanded","true");
    option.focus();
    return true;
  }
  model.onclick=()=>{
    if(menu.hidden)openPicker(choices=>choices.find(o=>o.value===model.value) || anyModel);
    else closePicker();
  };
  for(const option of options)option.onclick=()=>{
    model.value=option.value;
    closePicker();
    render();
    model.focus({preventScroll:true});
  };
  picker.onkeydown=e=>{
    if(e.ctrlKey || e.metaKey || e.altKey || e.isComposing)return;
    if((e.key==="Escape" || (e.key==="Tab" && e.shiftKey && visibleOptions.includes(document.activeElement))) && !menu.hidden){
      closePicker();
      model.focus({preventScroll:true});
    }else if(["ArrowDown","ArrowUp","Home","End"].includes(e.key) || /^[a-z]$/i.test(e.key)){
      const opened=openPicker(choices=>{
        const i=choices.indexOf(document.activeElement);
        if(e.key==="Home")return choices[0];
        if(e.key==="End")return choices.at(-1);
        if(e.key==="ArrowDown")return choices[(i+1)%choices.length];
        if(e.key==="ArrowUp")return choices[i<=0?choices.length-1:i-1];
        return choices.slice(i+1).concat(choices.slice(0,i+1))
          .find(o=>o.textContent.toLowerCase().startsWith(e.key.toLowerCase()));
      });
      if(!opened)return;
    }else return;
    e.preventDefault();
    e.stopPropagation();
  };
  function dismissPicker(e){
    if(!menu.hidden && !picker.contains(e.target))closePicker();
  }
  document.addEventListener("pointerdown",dismissPicker,true);
  document.addEventListener("focusin",dismissPicker);
  const visits=WorldRanking.create();
  const mappable=w=>!unavailable(w) && !w.interstitial && !w.contentAdvisory;
  let city;
  const cityRows=$("cityRows");
  cityRows.addEventListener("error",event=>{
    if(event.target.matches?.("img.cityThumb"))event.target.remove();
  },true);
  const counts=new Intl.NumberFormat("en-US");
  const thousands=new Intl.NumberFormat("en-US",{notation:"compact",maximumFractionDigits:1});
  const millions=new Intl.NumberFormat("en-US",{notation:"compact",maximumFractionDigits:2});
  function metric(w,mode){
    const measured=visits.count(w,mode);
    const fallback=mode==="day" && measured==null && visits.count(w,"total")!=null;
    const n=fallback?visits.count(w,"total"):measured;
    const description=visits.description(w,fallback?"total":mode);
    const exact=(fallback?"No 24h X reading. All-time total of ":"")+
      (n==null?description:counts.format(n)+" "+description);
    const value=n==null?"—":(n>=1e6?millions:thousands).format(n);
    const unit=fallback?"total":mode==="opens" && n!=null?(n===1?"open":"opens"):"";
    const style=n==null?" missing":fallback?" lifetime":mode==="day" && n>0?" gain":"";
    return `<span class="metric${style}" title="${plain(exact)}" aria-label="${plain(exact)}">${value}${unit?`<span class="unit"> ${unit}</span>`:""}</span>`;
  }
  function action(local){
    const label=local?"Play here":"Open creator site in a new tab";
    return `<span class="action" title="${label}">${svg(local?"play":"out")}<span class="srOnly">${label}</span></span>`;
  }
  function worldName(w,showCity=false){
    const details=[];
    if(showCity && unavailable(w))details.push("Temporarily unavailable");
    if(showCity && w.country && w.place && w.place!==w.name)details.push(`<span class="where">${plain(w.place)}</span>`);
    if(w.maker && w.maker!==w.name)details.push(plain(w.maker));
    const modelName=showCity && WorldModels.label(w);
    if(modelName)details.push(plain(modelName));
    const subtitle=details.length?`<small>${details.join('<span class="sep">·</span>')}</small>`:"";
    return `<span class="meta"><strong>${plain(w.name)}</strong>${subtitle}</span>`;
  }
  function updateRange(button,select,mode){
    const active=mode==="total" || mode==="day";
    select.value=active?mode:"";
    button.setAttribute("aria-pressed",String(active));
    button.textContent=mode==="day"?"X · 24h":"X views";
  }
  function renderCity(){
    if(!city)return;
    const items=city.worlds.slice();
    const views=items.some(w=>visits.count(w,"total")!=null);
    if(views)visits.sort(items,"total",false);
    $("cityName").textContent=city.name;
    $("cityMetric").hidden=!views;
    const focused=document.activeElement?.closest?.("#cityRows [data-world]")?.dataset.world;
    // Keep the five highest-ranked results, then include every other
    // game playable on this device in the same scrollable panel.
    cityRows.innerHTML=items.filter((w,i)=>i<5 || here(w)).map(w=>{
      const local=here(w);
      const tag=local?"button":"a";
      const attrs=local?'type="button"':`href="${plain(w.url)}" target="_blank" rel="noopener noreferrer"`;
      const cover=TourArt.path(w,catalog.featured || []);
      const thumb=cover?`<img class="cityThumb" src="${plain(cover)}" alt="" loading="lazy" decoding="async">`:"";
      return `<${tag} ${attrs} data-world="${w.id}">
        ${thumb}${worldName(w)}${views?metric(w,"total"):""}${action(local)}
      </${tag}>`;
    }).join("");
    if(focused)(cityRows.querySelector('[data-world="'+focused+'"]') || $("cityMenu")).focus({preventScroll:true});
  }
  const globe=WorldGlobe.create($,place=>{
    const changed=city?.id!==place?.id;
    city=place;
    $("cityMenu").hidden=!city;
    renderCity();
    if(city && changed){
      cityRows.scrollTop=0;
      if(document.activeElement!==$("nearby"))$("cityMenu").focus({preventScroll:true});
    }
  },place=>{
    const [world]=place.worlds;
    return place.worlds.length===1 && here(world) && visit(world.id);
  });
  cityRows.onclick=e=>{
    const target=e.target.closest("[data-world]");
    if(!target)return;
    const w=byId.get(target.dataset.world);
    if(target.tagName==="A"){
      window.TourStats?.open(w.id);
      offerReturn(e);
    }else if(!here(w) || !visit(w.id)){
      renderCity();
      notice("Availability changed. Choose again.");
    }
  };
  function showGlobe(){
    closePicker();
    if(dir.hidden)setMenu(true,true,true);
    else if($("planet").hidden)savedTop=scroll.scrollTop;
    updatePlaces();
    dir.classList.add("mapping");
    $("atlas").setAttribute("aria-pressed","true");
    $("listView").setAttribute("aria-pressed","false");
    globe.open();
    $("planet").querySelector("canvas").focus({preventScroll:true});
  }
  function updatePlaces(){
    globe.update(worlds.filter(w=>mappable(w) && !w.unconfirmed && /^https:\/\//.test(w.url) &&
      (catalogById.has(w.id) || hosted.has(w.id))));
  }
  $("atlas").onclick=showGlobe;
  // Keep the active trip in place. Opening List in another tab goes to the
  // standalone catalog, where no running player is needed.
  const listView=$("listView");
  listView.onclick=event=>{
    if(event && (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey))return;
    event?.preventDefault();
    setMenu(true);
  };
  // The anchor handles Enter natively. Preserve the toggle's Space shortcut.
  listView.onkeydown=event=>{if(event.key===" ")event.preventDefault();};
  listView.onkeyup=event=>{if(event.key===" ")listView.click();};
  $("tourView").onclick=()=>setMenu(false);
  let ranking="total", explicitSort=false;
  source.onclick=()=>{
    source.setAttribute("aria-pressed",String(source.getAttribute("aria-pressed")!=="true"));
    render();
  };
  function chooseSort(mode){
    ranking=mode;
    explicitSort=true;
    render();
  }
  $("views").onclick=()=>chooseSort("total");
  $("trending").onclick=()=>chooseSort("opens");
  $("viewWindow").onchange=()=>chooseSort($("viewWindow").value);
  function updateSort(){
    if(!explicitSort)ranking=input.value.trim()?"match":"total";
    updateRange($("views"),$("viewWindow"),ranking);
    $("trending").setAttribute("aria-pressed",String(ranking==="opens"));
    $("trending").title=visits.note("opens");
  }
  function tile(w,i,rank) {
    const internal=here(w);
    const tag=internal?"button":"a";
    const attrs=internal?'type="button"':`href="${plain(w.url)}" target="_blank" rel="noopener noreferrer"`;
    const hint=unavailable(w)?"Temporarily unavailable":w.contentAdvisory ||
      (coarse.matches && !scopes.touch(w) ? w.phone==="desktop"?"Desktop only":"Touch unverified":"");
    return `<${tag} ${attrs} data-world="${w.id}" id="result-${i}" class="entry" role="option" ${hint?`title="${plain(hint)}"`:""}>
      <span class="rank">${rank}</span>${worldName(w,true)}${metric(w,ranking)}${action(internal)}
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
    if(!active || !resumable())return;
    const item=results.querySelector('button[data-world="'+active.id+'"]');
    if(!item)return;
    item.setAttribute("aria-current","true");
    item.setAttribute("aria-description","Resume current game");
    item.querySelector(".meta").insertAdjacentHTML("beforeend",'<span class="resumeLabel">Resume</span>');
  }
  let composing=false;
  function updateGhost() {
    const q=input.value;
    const current=rows[selected];
    suggestion="";
    if(!composing && current && q.length>=2 && input.selectionStart===q.length && input.selectionEnd===q.length && !input.scrollLeft) {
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
  // Keep the chosen ranking while making Enter open an exact title.
  function chooseMatch(){
    if(!rows.length || !input.value.trim())return choose(-1);
    const term=WorldSearch.norm(input.value);
    // Separate creators can publish identical titles. Preserve the displayed
    // sort, but give Enter the first device-approved exact match.
    let exact=-1;
    for(const [index,w] of rows.entries()){
      if(WorldSearch.norm(w.name)!==term)continue;
      if(here(w))return choose(index);
      if(exact<0)exact=index;
    }
    choose(Math.max(0,exact));
  }
  let showingSearch=false;
  function showRows(){
    const count=rows.length;
    showingSearch=!!input.value.trim();
    let rank="",previous;
    if(count)results.innerHTML=rows.map((w,i)=>{
      const n=visits.count(w,ranking);
      if(n!==previous)rank=n==null || ranking==="match" || (ranking==="opens" && n===0)?"":i+1;
      previous=n;
      return tile(w,i,rank);
    }).join("");
    else results.innerHTML='<div class="empty">No matching worlds.<button id="again">Clear search and filters</button></div>';
    markCurrent();
    const summary=$("trendSummary");
    const waiting=ranking==="day" && count && !rows.some(w=>visits.count(w,"day")!=null);
    const quiet=ranking==="opens" && count && !rows.some(w=>visits.count(w,"opens")>0);
    summary.hidden=!(waiting || quiet);
    summary.textContent=quiet?(visits.count(rows[0],"opens")==null?"Recent opens unavailable":"No opens in the last 24 hours"):
      waiting?(visits.ready()?"Waiting for fresh X readings":"Loading X views…"):"";
    $("status").textContent=count+(count===1?" world":" worlds")+", "+(summary.textContent || visits.note(ranking,rows));
    const matches=$("playHereMatches");
    matches.hidden=playFilter.getAttribute("aria-pressed")!=="true";
    $("playHereCount").hidden=!matches.hidden;
    matches.textContent=matches.hidden?"":"("+count+")";
    $("playHereCount").textContent=rows.filter(here).length;
    chooseMatch();
    rendered=true;
  }
  function render(refining=false) {
    if(!$("planet").hidden){
      rendered=false;
      updatePlaces();
      return;
    }
    syncModel();
    updateSort();
    const before=rows;
    const enabled=filters.filter(b=>b.getAttribute("aria-pressed")==="true");
    const selectedActivity=activity.value || "";
    $("tune").classList.toggle("filtered",!!enabled.length || !!selectedActivity);
    activity.classList.toggle("filtered",!!selectedActivity);
    const linked=originalRoute?.href===location.href && originalRoute.world;
    const explicit=linked && input.value===linked.name && !enabled.length;
    const filtered=worlds.filter(w=>(!explicit || w===linked) &&
      (source.getAttribute("aria-pressed")!=="true" || !!w.license?.spdx) &&
      enabled.every(b=>scopes[b.dataset.scope](w)));
    // Spelling recovery depends on the model scope. Only calculate the other
    // scopes while the picker is open, keeping typing and first paint cheap.
    const query=input.value;
    function groupsFor(key){
      const scope=key?filtered.filter(w=>WorldModels.matches(w,key)):filtered;
      return Travel.byActivity(explicit?scope:search(query,scope));
    }
    const groups=groupsFor(model.value);
    corrected=!explicit && lastCorrection;
    activity.innerHTML=[...groups].map(([label,items])=>{
      const state=label===selectedActivity?" selected":label && !items.length?" disabled":"";
      return '<option value="'+plain(label)+'"'+state+'>'+plain(label || "All activities")+' ('+items.length+')</option>';
    }).join("");
    rows=groups.get(selectedActivity);
    modelCount=key=>key===model.value?rows.length:groupsFor(key).get(selectedActivity).length;
    if(!menu.hidden)updateModelCounts();
    if(ranking!=="match")visits.sort(rows,ranking,!!input.value.trim());
    if(ranking==="match") {
      const term=WorldSearch.norm(input.value);
      const ranks=new Map();
      for(const w of rows) {
        const name=WorldSearch.norm(w.name);
        const title=name.startsWith(term);
        const prefix=title || [w.place,w.maker].some(s=>WorldSearch.norm(s).startsWith(term));
        // Keep activity, alias and mid-title matches behind direct prefixes.
        // A new place such as Road to Mars must not displace a matching game title.
        const local=here(w);
        ranks.set(w,name===term ? (local ? -2 : -1) : (prefix ? 0 : 4)+(local ? 0 : 2)+(prefix && !title ? 1 : 0));
      }
      rows.sort((a,b)=>ranks.get(a)-ranks.get(b));
    }
    scroll.scrollTop=0;
    // Avoid rewriting identical results as the query narrows.
    if(rendered && refining && showingSearch && input.value.trim() && rows.length && rows.length===before.length &&
        rows.every((w,i)=>w===before[i])) {
      chooseMatch();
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
        offerRandom();
        render();
      }
    }
    reviewTimer=setTimeout(refreshReviews,86400000-Date.now()%86400000+100);
  }
  let nextReview=0, refreshTimer, initialReview;
  async function retrieveReviews(first=false){
    if(!renewHere || (!first && document.hidden) || Date.now()<nextReview)return;
    clearTimeout(refreshTimer);
    nextReview=Infinity;
    let retry=300000;
    try{
      const r=await fetch("/api/renewals",{credentials:"omit",redirect:"error",signal:AbortSignal.timeout(4000)});
      if(!r.ok || Number(r.headers.get("content-length"))>262144)return;
      const raw=await r.text();
      if(raw.length>262144)return;
      await hosted.renew(JSON.parse(raw));
      if(r.headers.get("X-Tour-Refresh")!=="retry")retry=3600000;
      refreshReviews();
    }catch{} // Existing approvals still expire at the last verified date.
    finally{
      nextReview=Date.now()+retry;
      refreshTimer=setTimeout(()=>retrieveReviews(),retry);
    }
  }
  document.addEventListener("visibilitychange",refreshReviews);
  if(renewHere){
    document.addEventListener("visibilitychange",()=>retrieveReviews());
    const aged=HostedPlayer.approvals.some(a=>Travel.isFeatured(a.id,coarse.matches)&&
      Date.now()>=HostedPlayer.validity(a).expires);
    // A current tour has no dependency on the next review snapshot.
    // Keep the synchronous eligibility gate for already-expired entries.
    if(aged)initialReview=retrieveReviews(true).finally(()=>{initialReview=undefined;});
    else refreshTimer=setTimeout(()=>retrieveReviews(),4000);
  }
  refreshReviews();
  // Random and Tab advance one in-page trip. Old creator links still
  // offer a return control, without adding the original to that trip.
  const randomButton=$("randomOriginal");
  const onward=$("continueTour");
  let originalRoute;
  // Keep the creator launch a normal, isolated link. No navigation supplied
  // by a hash or user input can become the address of a frame or a popup.
  function offerReturn(event){
    if(event && (event.type!=="click" || event.defaultPrevented || event.button ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey))return;
    randomButton.hidden=true;
    onward.hidden=false;
    if(event)onward.focus({preventScroll:true});
  }
  function continueTrip(){
    if(initialReview){
      const prior=active,here=location.href;
      initialReview.then(()=>{if(active===prior&&here===location.href)continueTrip();});
      return;
    }
    const id=trip.peek();
    if(!id || !visit(id,"next",performance.now()))notice("No other verified games on this device");
  }
  onward.onclick=continueTrip;
  function offerRandom(){
    const count=worlds.filter(inTour).length;
    $("randomCount").textContent=count;
    randomButton.setAttribute("aria-label","Play a random world from "+count+" on this device");
    randomButton.hidden=dir.hidden || !onward.hidden || !count;
  }
  randomButton.onclick=continueTrip;
  // The phone shortcut borrows the two existing filters for one visit.
  // Keep the regular directory's query, filters and scroll position intact.
  let returnToDirectory;
  $("touchGames").onclick=()=>{
    reportSearch();
    const query=input.value, previousActivity=activity.value, top=savedTop, expanded=$("tune").getAttribute("aria-expanded");
    const pressed=filters.map(b=>b.getAttribute("aria-pressed"));
    returnToDirectory=()=>{
      input.value=query;
      activity.value=previousActivity;
      savedTop=top;
      $("tune").setAttribute("aria-expanded",expanded);
      filters.forEach((b,i)=>b.setAttribute("aria-pressed",pressed[i]));
      rendered=false;
    };
    input.value="";
    activity.value="";
    savedTop=0;
    $("tune").setAttribute("aria-expanded","true");
    for(const b of filters)b.setAttribute("aria-pressed",String(["live","touch"].includes(b.dataset.scope)));
    rendered=false;
    setMenu(true);
  };
  function setMenu(open,resume=true,mapping=false) {
    // Read before the header changes width and wraps list rows on narrow screens.
    if(!open && !dir.hidden && $("planet").hidden)savedTop=scroll.scrollTop;
    closePicker();
    if(!open && resume && !active)return continueTrip();
    if(!open || dir.hidden)onward.hidden=true;
    randomButton.hidden=true;
    $("copy").hidden=true;
    $("close").hidden=!open || !active;
    document.querySelector(".controls").hidden=open;
    globe.close();
    dir.classList.remove("mapping");
    $("atlas").setAttribute("aria-pressed","false");
    $("listView").setAttribute("aria-pressed",String(open && !mapping));
    $("tourView").innerHTML=svg("play")+(active?'<span>Resume<span class="tourSuffix"> tour</span></span>':"Tab");
    $("player").classList.toggle("browsing",open);
    dir.hidden=!open;
    syncBrowsing();
    if(open){
      offerRandom();
      refreshVisits(!mapping);
      // City coordinates, covers and launch decisions are already in the
      // initial catalog. Fetch the extra search fields only on List.
      if(!mapping)loadDetails();
    }
    document.querySelector("main").inert=open;
    // A cached copy of the independently served player may predate suspension.
    player.setBrowsing?.(open,resume);
    if(!open){
      clearDirectoryLink(!resume);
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
    if(mapping)return;
    $("filters").hidden=$("tune").getAttribute("aria-expanded")!=="true";
    if(!rendered)render();
    else markCurrent();
    (matchMedia("(pointer: fine)").matches ? input : model).focus({preventScroll:true});
    scroll.scrollTop=savedTop;
  }
  function notice(message) {
    clearTimeout(timer);
    $("notice").textContent=message;
    $("notice").hidden=false;
    timer=setTimeout(()=>$("notice").hidden=true,1800);
  }
  const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)");
  let sweep, scenery;
  function signalTravel(w,backward,primed){
    // This script can arrive before a cached page has the new artwork.
    const journey=$("journey");
    if(journey){
      journey.dataset.place=w.place || "";
      journey.dataset.title=w.name;
      journey.classList.toggle("backward",backward);
      // The landscape fades in after 220 ms. Use the first two frames to
      // check for a busy renderer before allocating its full-screen layers.
      // Keep the traveller and title if either game startup or drawing stalls.
      if(scenery!=null)cancelAnimationFrame(scenery);
      journey.classList.add("simple");
      if(!primed){
        const start=performance.now();
        scenery=requestAnimationFrame(()=>{
          scenery=requestAnimationFrame(()=>{
            scenery=null;
            if(performance.now()-start<80)journey.classList.remove("simple");
          });
        });
      }
    }
    const glint=$("glint");
    sweep?.cancel();
    if(reducedMotion.matches || !glint?.animate)return;
    sweep=glint.animate([
      {transform:"translateX(-100%)",opacity:0},
      {opacity:1,offset:.35},
      {transform:"translateX(200%)",opacity:0}
    ],{duration:460,easing:"cubic-bezier(.3,.1,.3,1)",direction:backward?"reverse":"normal"});
  }
  function changed(w,action,primed,inputAt){
      retryingCreator=undefined;
      const source=action==="next"?"shuffle":action==="previous"?"back":action==="retry"?"retry":
        !active && opening ? "shared" : !active && autoPlay ? "home" : "directory";
      window.TourStats?.stop?.(w.id,hosted.open?"creator":"pin",action,source,{
        history:source==="home" ? trip.history() : undefined, inputAt
      });
      syncBrowsing();
      trip.arrive(w.id,action);
      // After Back, spend the same single preload slot in that direction.
      // Reading history here never consumes a stop or changes the Tab draw.
      retracing=hosted.open && action==="previous" ? trip.peekBack() : undefined;
      const next=reserve();
      if(hosted.open)hosted.anticipate?.(next);
      $("player").dataset.world=w.id;
      $("credits").hidden=hosted.open;
      const shared = [...ids,...hosted.ids(),...(active ? [active.id] : [])];
      const address=Travel.address(location.href,w.id,!active,shared);
      if(address) {
        // A restricted history API must never interrupt the game.
        try { history.replaceState(history.state,"",address); } catch {}
      }
      rendered=false;
      $("original").hidden=false;
      active=w;
      $("loading").classList.toggle("quick",primed);
      signalTravel(w,action==="previous",primed);
      // A random trip keeps one recognizable tab. A shared trip names its destination.
      document.title=Travel.sharedId(shared,location.hash,location.pathname) ? Travel.tabTitle(w) : "Tab Tourist";
      $("loadOriginal").href=w.url;
      $("notice").hidden=true;
  }

  // The directory and both player types share one shuffle and one history.
  // Restrict random picks, including warmup. Never rewrite a shared link,
  // manual directory selection or history just because it needs a keyboard.
  const pins=()=>ids.filter(id=>player.eligible(id));
  const autoPins=()=>pins().filter(id=>canDraw(byId.get(id)));
  const trip=Travel.deck(()=>[...autoPins(),...creatorPool()],Math.random,()=>[...pins(),...hosted.ids()],
    {storage,device:()=>coarse.matches?"touch":"desktop"});
  coarse.addEventListener?.("change",()=>{
    refreshCount();
    if(dir.hidden)rendered=false;
    else {
      offerRandom();
      render();
    }
    reserve();
    prepareNext();
  });
  let retracing;
  function reservation(){
    if(retracing && hosted.open && hosted.has(retracing) && canDraw(byId.get(retracing)))return retracing;
    return trip.peek();
  }
  function reserve(){
    const id=reservation();
    // Keep the selected origin's hint until its own request starts.
    // Eligible external games can then anticipate the next stop.
    if(!hosted.open || hosted.frameLoaded)hosted.prepare(id);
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
    if(!hosted.start(id,action))return false;
    changed(w,action,false,inputAt);
    $("liveTitle").textContent=w.name;
    $("original").href=w.url;
    $("original").setAttribute("aria-label","Open "+w.name+" in a new tab");
    $("credits").hidden=true;
    return true;
  }
  const player=LiveTour.create(catalogById,$,{
    preview:true,prepare:true,bootClock:true,order:ids,canFocus:()=>!hosted.open && dir.hidden && $("copy").hidden,
    automatic:id=>canDraw(byId.get(id)),creatorIds:creatorPool, startCreator:id=>visit(id),
    tourOpener:sample=>trip.peek(sample),
    onFail:w=>launchError(w.id),onCrash:w=>launchError(w.id),
    onRoster(){
      refreshCount();
      if(!dir.hidden){offerRandom();render();}
      else rendered=false;
    },
    onMenu:()=>setMenu(true),
    onChange:changed,
    nextId:reserve,repeatNext,
    warmMirror(){
      const id=trip.peek();
      if(typeof CreatorMirror!=="undefined" && CreatorMirror.has(id))hosted.warm?.(id);
    },
    step,
    hasAlternatives:()=>hosted.count>0,
    canPrepare:()=>hosted.frameLoaded && !document.hidden && dir.hidden && $("copy").hidden,
    onReady(w,timing){
      failedHere.delete(w.id);
      // A connection hint for a creator doesn't require a second scene.
      // This also covers phones where pin prefetch is unavailable.
      if(!document.hidden && dir.hidden && $("copy").hidden)hosted.warm?.(reserve());
      if(!dir.hidden)markCurrent();
      performance.clearMeasures?.("world-ready");
      try {performance.measure("world-ready",{start:Math.max(0,performance.now()-timing.total),detail:{id:w.id,...timing}});} catch {}
    }
  });
  if(typeof TourOpening!=="undefined" && TourOpening && location.hash==="#play")
    trip.peek(TourOpening.sample);
  $("leave").onclick=()=>{
    showGlobe();
    globe.home();
  };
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
    if(b.dataset.scope==="new" && b.getAttribute("aria-pressed")==="false" && location.hash==="#new")clearDirectoryLink();
    render();
  };
  $("reset").onclick=()=>{if(originalRoute)clearDirectoryLink();input.value="";input.focus();render();};
  function accept(){
    if(!suggestion)return;
    input.value=suggestion;input.focus();input.setSelectionRange(input.value.length,input.value.length);
    render();
  }
  $("accept").onclick=accept;
  input.oninput=()=>{if(originalRoute)clearDirectoryLink();render(true);settleSearch();};
  input.addEventListener("compositionstart",()=>{composing=true;updateGhost();});
  input.addEventListener("compositionend",()=>{composing=false;updateGhost();});
  input.addEventListener("selectionchange",updateGhost);
  input.addEventListener("scroll",updateGhost);
  const typing=e=>composing || e.isComposing || e.keyCode===229;
  input.onkeydown=e=>{
    if(typing(e) || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey)return;
    if(e.key==="Tab")updateGhost();
    if(e.key==="Tab" && !input.value && !e.repeat && !active && !randomButton.hidden){
      e.preventDefault();continueTrip();return;
    }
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
  // These buttons do not scroll a results list. A deliberate press can
  // warm one anonymous connection without launching or consuming a draw.
  for(const button of [$("tourView"),randomButton,onward]){
    button.addEventListener("pointerdown",e=>{
      if(e.button!==0 || e.isPrimary===false || dir.hidden || initialReview ||
          (button===$("tourView") && active) || !hasHosted || !HostedPlayer.allowHint())return;
      hint(trip.peek());
    });
    button.addEventListener("pointercancel",()=>{if(!dir.hidden)hosted.prepare(null);});
  }
  for(const list of [results,cityRows])list.addEventListener("pointerdown",e=>{
    if(e.button===0 && e.pointerType!=="touch" && !dir.hidden)
      hint(e.target.closest("button[data-world]")?.dataset.world);
  });
  $("livePrev").addEventListener("pointerdown",e=>{
    if(e.button===0 && dir.hidden && $("copy").hidden)hint(trip.peekBack());
  });
  results.onclick=e=>{
    if(e.target.id==="again"){
      input.value=model.value=activity.value="";
      source.setAttribute("aria-pressed","false");
      filters.forEach(b=>b.setAttribute("aria-pressed","false"));
      clearDirectoryLink();
      render();
      (matchMedia("(pointer: fine)").matches ? input : model).focus({preventScroll:true});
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
    if(e.key==="/" && !dir.hidden && e.target!==input && !e.metaKey && !e.ctrlKey){
      e.preventDefault();if(!$("planet").hidden)setMenu(true);input.select();
    }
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
          else if(!$("cityMenu").hidden)globe.dismiss();
          else if(!$("planet").hidden)setMenu(true);
          else if(input.value){$("reset").click();}
          else setMenu(false);
        }
      }
      return;
    }
    if(hosted.open) {
      if(e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey)return;
      if(e.key==="Escape"){
        e.preventDefault();
        if(!e.repeat)setMenu(true);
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
  function clearDirectoryLink(travelling=false){
    if(location.hash==="#directory" || location.hash==="#new" || location.hash==="#arcade" || originalRoute?.href===location.href){
      if(originalRoute){
        onward.hidden=true;
        offerRandom();
      }
      // Editing a linked listing leaves its address. On Next, preserve the
      // shared path until changed() replaces it with the selected world.
      const leavePath=originalRoute && !travelling && !location.hash;
      originalRoute=undefined;
      if(leavePath)document.title="Tab Tourist";
      try { history.replaceState(history.state,"",(leavePath?"/":location.pathname)+location.search); } catch {}
    }
  }
  function directoryLink(){
    if(!["#directory","#new","#arcade"].includes(location.hash))return false;
    if(!active)player.park();
    if(location.hash==="#arcade")history.replaceState(history.state,"","#directory");
    model.value="";
    source.setAttribute("aria-pressed","false");
    input.value="";
    activity.value="";
    for(const b of filters)b.setAttribute("aria-pressed",String(location.hash==="#new" && b.dataset.scope==="new"));
    $("tune").setAttribute("aria-expanded",String(location.hash==="#new"));
    savedTop=0;
    rendered=false;
    setMenu(true);
    return true;
  }
  function originalFromLink(){
    const id=Travel.sharedId([...byId.keys()],location.hash,location.pathname);
    const w=byId.get(id);
    if(!w || playable(w))return false;
    if(!location.hash){
      const address=Travel.address(location.href,id,true,[id]);
      if(address)try {history.replaceState(history.state,"",address);} catch {}
    }
    originalRoute={href:location.href,world:w};
    if(!active)player.park();
    explicitSort=false;
    model.value="";
    source.setAttribute("aria-pressed","false");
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
  // Defer a reorder while someone is browsing or focused on a result.
  // A changed snapshot only triggers one callback, even on subsequent polls.
  function applyReadings(){
    if(!rendered && !dir.hidden && $("planet").hidden && scroll.scrollTop<=0 && !results.contains?.(document.activeElement))render();
  }
  scroll.addEventListener("scroll",applyReadings,{passive:true});
  results.addEventListener("focusout",()=>queueMicrotask(applyReadings));
  // Rankings are only visible while browsing. Opening search refreshes them immediately.
  setInterval(refreshVisits,60000);
  document.addEventListener("visibilitychange",()=>refreshVisits());
  function showGlobeTip(){
    const guide=$("firstStop");
    const canvas=$("planet").querySelector("canvas");
    const listeners=new AbortController();
    const options={signal:listeners.signal};
    function dismiss(){
      const refocus=document.activeElement===$("dismissGuide");
      guide.hidden=true;
      canvas.removeAttribute("aria-describedby");
      listeners.abort();
      if(refocus)canvas.focus({preventScroll:true});
    }
    guide.hidden=false;
    canvas.setAttribute("aria-describedby","globeTip");
    window.addEventListener("pagehide",dismiss,options);
    window.addEventListener("hashchange",dismiss,options);
    $("dismissGuide").addEventListener("click",dismiss,options);
    $("viewsNav").addEventListener("click",dismiss,options);
    $("leave").addEventListener("click",dismiss,options);
    $("cities").addEventListener("focus",dismiss,options);
    canvas.addEventListener("pointerdown",e=>{if(e.button===0)dismiss();},options);
    canvas.addEventListener("wheel",dismiss,{...options,passive:true});
    document.addEventListener("keydown",event=>{
      if(event.key==="Escape"){
        event.preventDefault();
        event.stopPropagation();
        dismiss();
      }else if(event.key==="/" || (event.target===canvas &&
          (event.key.startsWith("Arrow") || ["+","=","-","0","Enter"," ","p","P"].includes(event.key))))dismiss();
    },{...options,capture:true});
  }
  let opening;
  const autoPlay=location.hash==="#play";
  function openInitialRoute(){
    if(location.hash==="#play")history.replaceState(null,"",location.pathname+location.search);
    opening=Travel.sharedId([...ids,...hosted.ids()],location.hash,location.pathname);
    if(directoryLink() || originalFromLink())return;
    if(!opening && !autoPlay && !location.hash){
      player.park();
      showGlobe();
      if(isNew)showGlobeTip();
    }
    else if(hosted.has(opening))visit(opening);
    else if(opening || (autoPlay && (autoPins().length || creatorPool().length)))player.start(opening);
    else {player.park();setMenu(true);}
  }
  // Keep the readable entry page until a usable player or directory opens.
  function finishOpening(){
    if($("player").open)$("intro")?.remove();
  }
  // Only a first draw or an expired creator link needs the renewal response.
  // A pinned world or a listing should never wait on an unrelated review.
  const pendingId=initialReview && Travel.sharedId([...byId.keys()],location.hash,location.pathname);
  if(initialReview && (autoPlay || (pendingId && HostedPlayer.approvals.some(a=>
    a.id===pendingId && Date.now()>=HostedPlayer.validity(a).expires)))){
    const here=location.href;
    let touched=false;
    const interrupt=()=>{touched=true;};
    const events=["keydown","pointerdown","hashchange"];
    for(const name of events)window.addEventListener(name,interrupt,true);
    initialReview.then(()=>{
      for(const name of events)window.removeEventListener(name,interrupt,true);
      if(!touched&&!active&&location.href===here)openInitialRoute();
      else if(!active&&dir.hidden&&location.href===here)setMenu(true);
      finishOpening();
    });
  }else{
    openInitialRoute();
    finishOpening();
  }
  function refreshVisits(list=$("planet").hidden){
    if(document.hidden || dir.hidden)return;
    function update(site){
      if(!site && city)renderCity();
      if((ranking==="opens")!==site)return;
      rendered=false;
      applyReadings();
    }
    visits.refresh(()=>update(false));
    // Only List offers sorting by opens. Cities use the view readings above.
    if(list)visits.refreshActivity(()=>update(true));
  }
})();
