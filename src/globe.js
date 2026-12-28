"use strict";
const WorldGlobe = {
  create($,pick,choose) {
    const root=$("globe"), button=$("atlas"), panel=$("planet"), label=$("pinLabel");
    const canvas=panel.querySelector("canvas");
    const ctx=canvas.getContext("2d");
    const rad=Math.PI/180;
    let yaw=0, pitch=.42, frame, last, drag, expanded=false, points=[], land=[], visible=[], hover;
    const pointers=new Map();
    let zoom=1, pixels, pinch;
    const mapWidth=3600, mapHeight=1460;
    const onLand=(lat,lon)=>pixels[Math.floor((84-lat)*10)*mapWidth+Math.floor(((lon+180)%360+360)%360*10)]>90;
    const limit=24, clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
    const motion=matchMedia("(prefers-reduced-motion: reduce)");
    function vector(lat,lon){
      const r=Math.cos(lat*rad);
      return [r*Math.sin(lon*rad),Math.sin(lat*rad),r*Math.cos(lon*rad)];
    }
    // Sample the local Natural Earth layer into a spherical point cloud.
    const image=new Image();
    image.onload=()=>{
      const mask=document.createElement("canvas");
      mask.width=mapWidth;mask.height=mapHeight;
      const g=mask.getContext("2d");
      g.drawImage(image,0,0,mapWidth,mapHeight);
      const data=g.getImageData(0,0,mapWidth,mapHeight).data;
      // Retain only the coastline mask, not the full RGBA image.
      pixels=new Uint8Array(mapWidth*mapHeight);
      for(let i=0;i<pixels.length;i++)pixels[i]=data[i*4+3];
      for(let lat=-61;lat<84;lat+=1.55){
        for(let lon=-180;lon<180;lon+=1.55/Math.cos(lat*rad)){
          if(onLand(lat,lon))
            land.push(vector(lat,lon));
        }
      }
    };
    // Fit the sphere to the shorter side. Zoomed maps can use the entire
    // viewport, with the same projection for drawing and picking.
    let scale=1, left=0, top=0;
    function resize(){
      if(panel.hidden)return;
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w || !h)return;
      scale=Math.min(w,h)/640;
      left=(w/scale-640)/2;
      top=(h/scale-640)/2;
      const density=Math.min(window.devicePixelRatio||1,2,3072/Math.max(w,h));
      canvas.width=Math.round(w*density);
      canvas.height=Math.round(h*density);
      ctx.setTransform(scale*density,0,0,scale*density,left*scale*density,top*scale*density);
      visible=[];
    }
    new ResizeObserver(resize).observe(canvas);
    function coords(x,y){
      const r=canvas.getBoundingClientRect();
      return [(x-r.left)/scale-left,(y-r.top)/scale-top];
    }
    function draw(t){
      if(panel.hidden)return;
      if(zoom===1 && !motion.matches && !drag && !hover)yaw-=Math.min(50,t-last)*.00018;
      last=t;
      const c=Math.cos(yaw),s=Math.sin(yaw),u=Math.sin(pitch),v=Math.cos(pitch);
      const radius=292*zoom;
      function project([x,y,z]){
        const depth=z*c-x*s;
        return [320+radius*(x*c+z*s),320-radius*(y*v-depth*u),depth*v+y*u];
      }
      ctx.clearRect(-left-1,-top-1,642+2*left,642+2*top);
      const gradient=ctx.createRadialGradient(200,155,15,320,320,radius+3);
      gradient.addColorStop(0,"#324d70");gradient.addColorStop(.92,"#111d36");gradient.addColorStop(1,"#446692");
      ctx.fillStyle=gradient;
      ctx.beginPath();ctx.arc(320,320,radius+1,0,7);ctx.fill();
      ctx.fillStyle="#9acbef";
      // At close range sample the land mask in screen space to keep dot
      // spacing and pin size stable while the distance between cities grows.
      if(zoom>1.5 && pixels){
        for(let y=4-top;y<640+top;y+=9)for(let x=4-left;x<640+left;x+=9){
          const a=(x-320)/radius,b=(320-y)/radius;
          if(a*a+b*b>=1)continue;
          const z=Math.sqrt(1-a*a-b*b);
          const lat=Math.asin(clamp(b*v+z*u,-1,1))/rad;
          if(lat>84 || lat<=-62)continue;
          const lon=(Math.atan2(a,z*v-b*u)-yaw)/rad;
          if(onLand(lat,lon)){
            ctx.globalAlpha=.22+.72*z;
            ctx.fillRect(x-2,y-2,4,4);
          }
        }
      }else for(const point of land){
        const [x,y,z]=project(point);
        if(z<=0)continue;
        ctx.globalAlpha=.22+.72*z;
        ctx.fillRect(x-2,y-2,4,4);
      }
      ctx.globalAlpha=1;
      visible=[];
      for(const place of points){
        const [x,y,z]=project(place.xyz);
        if(z<=0 || x< -left || y< -top || x>640+left || y>640+top)continue;
        visible.push({x,y,place});
        ctx.fillStyle=hover===place?"white":"#ffc675";
        ctx.beginPath();ctx.arc(x,y,hover===place?11:zoom>1?7:5.5,0,7);ctx.fill();
      }
      if(hover){
        const pin=visible.find(p=>p.place===hover);
        if(pin){
          const x=canvas.offsetLeft+(pin.x+left)*scale;
          const y=canvas.offsetTop+(pin.y+top)*scale;
          const half=label.offsetWidth/2+5;
          label.style.left=Math.max(half,Math.min(panel.clientWidth-half,x))+"px";
          label.style.top=(y<40?y+38:y-9)+"px";
        }
      }
      frame=requestAnimationFrame(draw);
    }
    function open(full=false){
      if(!panel.hidden && (!full || expanded))return;
      expanded=full;
      if(!image.src)image.src=location.protocol==="file:"?"assets/continents.svg":"/assets/continents.svg";
      button.setAttribute("aria-expanded","true");
      cancelAnimationFrame(frame);
      panel.hidden=false;
      $("closeGlobe").hidden=!full;
      panel.classList.toggle("expanded",full);
      if(full){
        // A hover preview must not move focus or make the list inert.
        panel.removeAttribute("open");
        panel.showModal();
        canvas.focus({preventScroll:true});
      }else panel.setAttribute("open","");
      resize();
      highlight(null);
      last=performance.now();
      frame=requestAnimationFrame(draw);
    }
    function close(){
      if(panel.hidden)return;
      cancelAnimationFrame(frame);
      panel.hidden=true;
      if(expanded)panel.close();
      else panel.removeAttribute("open");
      panel.classList.remove("expanded");
      expanded=false;
      drag=hover=pinch=null;
      pointers.clear();canvas.style.cursor="grab";
      button.setAttribute("aria-expanded","false");
      label.hidden=true;
    }
    function highlight(place){
      hover=place;
      label.hidden=!place && points.length>0;
      label.textContent=place?.name || (points.length?"":"No mapped cities");
      if(!points.length){label.style.left="50%";label.style.top="54%";}
    }
    function update(rows,allTour){
      let {places}=WorldPlaces.groups(rows);
      const fallback=!places.length;
      if(fallback)places=WorldPlaces.groups(allTour()).places;
      $("globeScope").hidden=!fallback || !places.length;
      // A single matching city can otherwise sit on the far side of the globe.
      if(places.length===1){
        yaw=-places[0].lon*rad;
        pitch=places[0].lat*rad;
      }
      points=places.map(p=>({
        name:p.name,world:choose(p.worlds),lat:p.lat,lon:p.lon,xyz:vector(p.lat,p.lon)
      })).sort((a,b)=>a.name.localeCompare(b.name));
      visible=[];
      highlight(null);
    }
    function hit(e){
      const [x,y]=coords(e.clientX,e.clientY);
      let best=Math.max(9,(e.pointerType==="touch"?17:10)/scale), place;
      for(const p of visible){
        const d=Math.hypot(p.x-x,p.y-y);
        if(d<best){best=d;place=p.place;}
      }
      return place;
    }
    function select(place){
      if(!place)return;
      close();
      pick(place.world);
    }
    // Inverse orthographic projection. Keep the same point on Earth
    // under the cursor or the midpoint of a two-finger pinch.
    function anchor(x,y){
      const [px,py]=coords(x,y);
      const a=(px-320)/(292*zoom), b=(320-py)/(292*zoom);
      const z=Math.sqrt(1-a*a-b*b);
      if(!Number.isFinite(z))return null;
      return {lat:Math.asin(clamp(b*Math.cos(pitch)+z*Math.sin(pitch),-1,1)),
        lon:Math.atan2(a,z*Math.cos(pitch)-b*Math.sin(pitch))-yaw};
    }
    function setZoom(value,at,x,y){
      zoom=clamp(value,1,limit);
      if(at){
        const [px,py]=coords(x,y);
        const a=(px-320)/(292*zoom), b=(320-py)/(292*zoom);
        const depth=Math.sqrt(Math.max(0,Math.cos(at.lat)**2-a*a));
        yaw=Math.atan2(a,depth)-at.lon;
        pitch=clamp(Math.atan2(Math.sin(at.lat),depth)-Math.atan2(b,Math.sqrt(Math.max(0,1-a*a-b*b))),-Math.PI/2,Math.PI/2);
      }
      highlight(null);
      $("zoomIn").disabled=zoom===limit;
      $("zoomOut").disabled=$("zoomReset").disabled=zoom===1;
      $("zoomReset").textContent=Number(zoom.toFixed(1))+"×";
      if(drag)drag.moved=true;
    }
    $("zoomIn").onclick=()=>setZoom(zoom*2);
    $("zoomOut").onclick=()=>setZoom(zoom/2);
    $("zoomReset").onclick=()=>setZoom(1);
    canvas.addEventListener("wheel",e=>{
      e.preventDefault();
      if(pointers.size)return;
      const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?320:1);
      const factor=Math.exp(clamp(-delta*(e.ctrlKey ? .015 : .003),-.7,.7));
      setZoom(zoom*factor,anchor(e.clientX,e.clientY),e.clientX,e.clientY);
      highlight(hit(e));
    },{passive:false});
    panel.addEventListener("keydown",e=>{
      if(e.ctrlKey || e.metaKey || e.altKey)return;
      const action={"+":"zoomIn","=":"zoomIn","-":"zoomOut","0":"zoomReset"}[e.key];
      if(action){e.preventDefault();$(action).click();}
    });
    canvas.onkeydown=e=>{
      if(e.key==="Enter" || e.key===" "){
        e.preventDefault();
        if(!e.repeat)select(hover);
        return;
      }
      if(!points.length || !e.key.startsWith("Arrow"))return;
      e.preventDefault();
      const step=["ArrowLeft","ArrowUp"].includes(e.key)?-1:1;
      const start=hover?points.indexOf(hover):step>0?-1:0;
      const place=points[(start+step+points.length)%points.length];
      yaw=-place.lon*rad;pitch=place.lat*rad;
      highlight(place);
    };
    function gesture(){
      const [a,b]=pointers.values();
      return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
    }
    canvas.onpointerdown=e=>{
      if(e.button!==0 || pointers.size>=2)return;
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(pointers.size===2){
        const {x,y,d}=gesture();
        pinch={at:anchor(x,y),zoom,d};
        drag.moved=true;
        highlight(null);
      }else drag={x:e.clientX,y:e.clientY,yaw,pitch,place:hit(e),moved:false};
    };
    canvas.onpointermove=e=>{
      if(drag){
        if(!pointers.has(e.pointerId))return;
        pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
        if(pinch){
          const {x,y,d}=gesture();
          setZoom(pinch.zoom*d/pinch.d,pinch.at,x,y);
          return;
        }
        const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
        if(Math.hypot(dx,dy)>=5)drag.moved=true;
        if(!drag.moved)return;
        const speed=1/(scale*292*zoom);
        yaw=drag.yaw+dx*speed/Math.max(.25,Math.cos(drag.pitch));
        pitch=clamp(drag.pitch+dy*speed,-Math.PI/2,Math.PI/2);
      }
      highlight(drag?null:hit(e));
      canvas.style.cursor=drag?"grabbing":hover?"pointer":"grab";
    };
    function release(e){
      if(!pointers.delete(e.pointerId))return;
      pinch=null;
      if(pointers.size){
        drag={...pointers.values().next().value,yaw,pitch,moved:true};
        return;
      }
      const target=e.type==="pointerup" && !drag.moved ? drag.place : null;
      drag=null;
      highlight(null);
      canvas.style.cursor="grab";
      select(target);
    }
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=release;
    canvas.onpointerleave=()=>highlight(null);
    root.onpointerenter=e=>{if(e.pointerType==="mouse")open();};
    root.onpointerleave=()=>{if(!expanded && !drag)close();};
    button.onclick=()=>open(true);
    $("closeGlobe").onclick=()=>{close();button.focus({preventScroll:true});};
    panel.oncancel=e=>{e.preventDefault();close();};
    document.addEventListener("pointerdown",e=>{if(!root.contains(e.target))close();});
    root.onfocusout=e=>{if(!expanded && e.relatedTarget && !root.contains(e.relatedTarget))close();};
    return {update,close};
  }
};
