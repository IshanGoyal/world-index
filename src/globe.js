"use strict";
const WorldGlobe = {
  create($,onCity,launch) {
    const panel=$("planet"), label=$("pinLabel"), menu=$("cityMenu");
    const canvas=panel.querySelector("canvas");
    const ctx=canvas.getContext("2d");
    const rad=Math.PI/180;
    let yaw=1.84, pitch=.60, frame, last, drag, selected, points=[], land=[], visible=[], hover;
    let ordered=[];
    const touch=matchMedia("(pointer: coarse)");
    const pointers=new Map();
    let zoom=1, pixels, pinch;
    const mapWidth=3600, mapHeight=1460;
    const onLand=(lat,lon)=>pixels[Math.floor((84-lat)*10)*mapWidth+Math.floor(((lon+180)%360+360)%360*10)]>90;
    const limit=24, clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
    const motion=matchMedia("(prefers-reduced-motion: reduce)");
    const spinRate=.0000525, idleDelay=1000; // radians per ms at 1×, ms since input
    let spinning=!motion.matches,dirty=true,hoverPointer;
    motion.addEventListener?.("change",()=>{spinning=!motion.matches;});
    let flight,previous,scrollGoal,glide,resumeAt=0,pulse,focus=0;
    const pose=()=>({yaw,pitch,zoom,focus});
    function interrupt(){
      flight=glide=scrollGoal=pulse=null;
      resumeAt=performance.now()+idleDelay;
    }
    function fly(to){
      interrupt();
      const from=pose();
      to.yaw=yaw+Math.atan2(Math.sin(to.yaw-yaw),Math.cos(to.yaw-yaw));
      flight={from,to,start:performance.now()};
      dirty=true;
    }
    function advance(t){
      const dt=clamp(t-last,0,50);
      // Keep the drawn center fixed under a held finger, then let the globe
      // settle into the space freed by the city sheet independently of spin.
      if(!flight && !selected && !drag && focus){
        focus=motion.matches || focus<.3 ? 0 : focus*Math.exp(-dt/92);
        dirty=true;
      }
      if(flight){
        const {from,to,start}=flight;
        const f=motion.matches?1:clamp((t-start)/600,0,1);
        const mix=k=>from[k]+(to[k]-from[k])*f*f*(3-2*f);
        yaw=mix("yaw");pitch=mix("pitch");zoom=mix("zoom");focus=mix("focus");
        if(f===1)flight=null;
        dirty=true;
      }
      if(scrollGoal){
        const {value,at,x,y}=scrollGoal;
        const done=motion.matches || Math.abs(value-zoom)<.002;
        setZoom(done?value:value+(zoom-value)*Math.exp(-dt/65),at,x,y);
        if(done)scrollGoal=null;
      }
      if(glide){
        const decay=Math.exp(-dt/215);
        yaw+=glide.x*215*(1-decay);
        pitch=clamp(pitch+glide.y*215*(1-decay),-Math.PI/2,Math.PI/2);
        glide.x*=decay;glide.y*=decay;
        if(motion.matches || Math.hypot(glide.x,glide.y)<.000025){
          glide=null;resumeAt=t+idleDelay;
        }
        dirty=true;
      }
      if(pulse && t-pulse>1800)pulse=null;
      if(pulse)dirty=true;
    }
    function vector(lat,lon){
      const r=Math.cos(lat*rad);
      return [r*Math.sin(lon*rad),Math.sin(lat*rad),r*Math.cos(lon*rad)];
    }
    // Sample the local Natural Earth layer into a spherical point cloud.
    const image=new Image();
    image.onload=()=>{
      dirty=true;
      const mask=document.createElement("canvas");
      mask.width=mapWidth;mask.height=mapHeight;
      const g=mask.getContext("2d");
      g.drawImage(image,0,0,mapWidth,mapHeight);
      const data=g.getImageData(0,0,mapWidth,mapHeight).data;
      // Retain only the coastline mask, not the full RGBA image.
      pixels=new Uint8Array(mapWidth*mapHeight);
      for(let i=0;i<pixels.length;i++)pixels[i]=data[i*4+3];
      for(let lat=-61;lat<84;lat+=1.22){
        for(let lon=-180;lon<180;lon+=1.22/Math.cos(lat*rad)){
          if(onLand(lat,lon))
            land.push(vector(lat,lon));
        }
      }
    };
    // Fit the sphere to the shorter side. Zoomed maps can use the entire
    // viewport, with the same projection for drawing and picking.
    let scale=1, left=0, top=0, compact=false;
    function resize(){
      if(panel.hidden)return;
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w || !h)return;
      // A short portrait window still needs the full width for titles.
      // Keep the panel position and the camera axis in sync on rotation.
      compact=w<560 || (w<=1024 && window.innerHeight>=w);
      menu.dataset.layout=compact?"bottom":"side";
      dirty=true;
      scale=Math.min(w,h)/640;
      left=(w/scale-640)/2;
      top=(h/scale-640)/2;
      const density=Math.min(window.devicePixelRatio||1,2,3072/Math.max(w,h));
      canvas.width=Math.round(w*density);
      canvas.height=Math.round(h*density);
      ctx.setTransform(scale*density,0,0,scale*density,left*scale*density,top*scale*density);
      visible=[];
    }
    // Keep the pin centered in the space left by the actual sheet. A lone
    // world needs much less room than a full ranking.
    function menuOffset(){
      return compact?(canvas.clientHeight-menu.offsetTop)/2:(canvas.clientWidth-menu.offsetLeft)/2;
    }
    function fitMenu(){
      if(!selected)return;
      if(flight)flight.to.focus=menuOffset();
      else focus=menuOffset();
      dirty=true;
    }
    new ResizeObserver(()=>{resize();fitMenu();}).observe(canvas);
    new ResizeObserver(fitMenu).observe(menu);
    function coords(x,y){
      const r=canvas.getBoundingClientRect();
      return [(x-r.left)/scale-left,(y-r.top)/scale-top];
    }
    const centerX=()=>320-(compact?0:focus/scale);
    const centerY=()=>320-(compact?focus/scale:0);
    function draw(t){
      if(panel.hidden)return;
      advance(t);
      // Keyboard navigation holds the chosen city. Pointer hover only pauses
      // briefly so a stationary cursor cannot leave the globe stuck.
      const rotating=spinning && t>=resumeAt && !flight && !glide && !scrollGoal &&
        !selected && !drag && (!hover || hoverPointer);
      if(!dirty && (!rotating || t-last<15)){
        frame=requestAnimationFrame(draw);
        return;
      }
      dirty=false;
      // Keep the same screen speed when zoomed in so pins stay easy to hit.
      if(rotating)yaw-=clamp(t-Math.max(last,resumeAt),0,50)*spinRate/zoom;
      last=t;
      const c=Math.cos(yaw),s=Math.sin(yaw),u=Math.sin(pitch),v=Math.cos(pitch);
      const radius=292*zoom;
      const cx=centerX(),cy=centerY();
      function project([x,y,z]){
        const depth=z*c-x*s;
        return [cx+radius*(x*c+z*s),cy-radius*(y*v-depth*u),depth*v+y*u];
      }
      ctx.clearRect(-left-1,-top-1,642+2*left,642+2*top);
      function circle(x,y,r,color){
        ctx.fillStyle=color;
        ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();
      }
      const halo=ctx.createRadialGradient(cx,cy,radius,cx,cy,radius+42);
      halo.addColorStop(0,"#60b6ff55");halo.addColorStop(.35,"#3c94ed19");halo.addColorStop(1,"#228bff00");
      circle(cx,cy,radius+42,halo);
      const ocean=ctx.createRadialGradient(cx-radius*.31,cy-radius*.46,0,cx,cy,radius+1);
      ocean.addColorStop(0,"#203f63");ocean.addColorStop(.88,"#091a33");
      ocean.addColorStop(.975,"#153659");ocean.addColorStop(1,"#82c6ff");
      circle(cx,cy,radius+1,ocean);
      // Other pins cannot be opened while the sheet is up. Fade them over
      // the first part of the camera move, reversing it on dismissal.
      const otherPins=selected || flight ? clamp(1-focus/64,0,1) : 1;
      const dots=[[],[],[],[]];
      function dot(x,y,z){
        const light=clamp(.63*z+.18*(cx-x+cy-y)/radius+.18,0,.99);
        dots[Math.floor(4*light)].push(x,y);
      }
      // At close range sample the land mask in screen space to keep dot
      // spacing and pin size stable while the distance between cities grows.
      function paint(alpha){
        ctx.globalAlpha=alpha*(.7+.3*otherPins);
        dots.forEach((layer,i)=>{
          ctx.fillStyle=["#427199","#5187ac","#70a6c9","#a2cfed"][i];
          ctx.beginPath();
          for(let j=0;j<layer.length;j+=2){
            ctx.moveTo(layer[j]+1.25,layer[j+1]);
            ctx.arc(layer[j],layer[j+1],1.25,0,2*Math.PI);
          }
          ctx.fill();
          layer.length=0;
        });
      }
      const detail=pixels?clamp((zoom-1.25)/.55,0,1):0;
      if(detail>0){
        for(let y=4-top;y<640+top;y+=6)for(let x=4-left;x<640+left;x+=6){
          const a=(x-cx)/radius,b=(cy-y)/radius;
          if(a*a+b*b>=1)continue;
          const z=Math.sqrt(1-a*a-b*b);
          const lat=Math.asin(clamp(b*v+z*u,-1,1))/rad;
          if(lat>84 || lat<=-62)continue;
          const lon=(Math.atan2(a,z*v-b*u)-yaw)/rad;
          if(onLand(lat,lon))dot(x,y,z);
        }
        paint(detail);
      }
      if(detail<1){
        for(const point of land){
          const [x,y,z]=project(point);
          if(z>0)dot(x,y,z);
        }
        paint(1-detail);
      }
      ctx.globalAlpha=1;
      // Anchor clusters at the busiest city so the target stays on land.
      visible=[];
      const spacing=touch.matches || canvas.clientWidth<=500?44:34;
      const candidates=selected?[selected,...(otherPins?ordered.filter(p=>p!==selected):[])]:ordered;
      for(const place of candidates){
        const [x,y,z]=project(place.xyz);
        if(z<=0 || x< -left || y< -top || x>640+left || y>640+top)continue;
        const near=visible.find(p=>(p.x-x)**2+(p.y-y)**2<(spacing/scale)**2);
        if(near){
          near.members.push(place);
          near.count+=place.worlds.length;
        }else visible.push({x,y,place,members:[place],count:place.worlds.length});
      }
      if(rotating && hoverPointer && hit(hoverPointer)!==hover){
        highlight(null);
        canvas.style.cursor="grab";
      }
      // Arrow keys can select any city within a shared marker.
      const pin=hover && visible.find(p=>p.members.includes(hover));
      for(const {x,y,place,count} of visible){
        const active=selected===place;
        ctx.globalAlpha=active?1:otherPins;
        const r=(active?6:count>1?11:4)/scale;
        const glow=ctx.createRadialGradient(x,y,0,x,y,r+12/scale);
        glow.addColorStop(0,"#ffb64acf");glow.addColorStop(1,"#ff971000");
        circle(x,y,r+12/scale,glow);
        if(active || (pulse && place===ordered[0])){
          ctx.lineWidth=2/scale;
          const f=active?0:clamp((t-pulse)/1800,0,1);
          ctx.strokeStyle=active?"#ff8ec4":"rgba(255,193,92,"+(1-f)+")";
          ctx.beginPath();ctx.arc(x,y,(active?12:14+20*f)/scale,0,7);ctx.stroke();
        }
        circle(x,y,r,active || pin?.place===place?"#fff6d9":"#ffc369");
        if(!active && count>1){
          ctx.fillStyle="#2e1c10";ctx.font="600 "+11/scale+"px system-ui";
          ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(String(count),x,y);
        }
      }
      ctx.globalAlpha=1;
      if(pin){
        const x=canvas.offsetLeft+(pin.x+left)*scale;
        const y=canvas.offsetTop+(pin.y+top)*scale;
        const half=label.offsetWidth/2+5;
        label.style.left=Math.max(half,Math.min(panel.clientWidth-half,x))+"px";
        label.style.top=(y<40?y+47:y-17)+"px";
      }
      frame=requestAnimationFrame(draw);
    }
    function open(){
      if(!panel.hidden)return;
      if(!image.src && !motion.matches)pulse=performance.now();
      if(!image.src)image.src=location.protocol==="file:"?"assets/continents.svg":"/assets/continents.svg";
      canvas.classList.remove("keyboard");
      panel.hidden=false;
      resize();
      last=performance.now();
      frame=requestAnimationFrame(draw);
    }
    function close(){
      if(panel.hidden)return;
      cancelAnimationFrame(frame);
      panel.hidden=true;
      drag=pinch=null;
      pointers.clear();
      select(null);
    }
    function highlight(place,pointer){
      hoverPointer=place && pointer;
      if(hoverPointer)resumeAt=performance.now()+idleDelay;
      dirty=true;
      if(!place && !hover && label.hidden && points.length)return;
      hover=place;
      label.hidden=!place && points.length>0;
      const group=visible.find(p=>p.place===place);
      label.textContent=pointer && group?.members.length>1 && zoom<2?
        group.members.length+" cities":place?.name || (points.length?"":"No mapped cities");
      if(!points.length){label.style.left="50%";label.style.top="54%";}
    }
    const cities=$("cities");
    function update(rows){
      const {places}=WorldPlaces.groups(rows);
      points=places.map(p=>({...p,xyz:vector(p.lat,p.lon)}))
        .sort((a,b)=>a.name.localeCompare(b.name));
      ordered=points.slice().sort((a,b)=>b.worlds.length-a.worlds.length);
      cities.replaceChildren(new Option("Find a city",""),
        ...points.map((p,i)=>new Option(p.name===p.country?p.name:p.name+", "+p.country,String(i))));
      visible=[];
      highlight(null);
      if(selected)select(points.find(p=>p.id===selected.id),neighbors.map(n=>points.find(p=>n.id===p.id)).filter(Boolean));
    }
    cities.onchange=()=>{
      const place=points[cities.value];
      select(place);
    };
    function hit(e){
      const [x,y]=coords(e.clientX,e.clientY);
      let best=(e.pointerType==="touch"?22:14)/scale, place;
      for(const p of visible){
        const d=Math.hypot(p.x-x,p.y-y);
        if(d<best){best=d;place=p.place;}
      }
      return place;
    }
    const nearby=$("nearby");
    let neighbors=[];
    nearby.onchange=()=>select(neighbors[nearby.value],neighbors);
    // Only a deliberate pin activation can start a game. Data updates and
    // stepping through the accessible city list must never navigate on their own.
    function activate(place,choices=[]){
      if(place && choices.length<2 && launch?.(place))return;
      select(place,choices);
    }
    function select(place,choices=[]){
      neighbors=choices;
      nearby.hidden=choices.length<2;
      if(!nearby.hidden){
        nearby.replaceChildren(...choices.map((p,i)=>new Option(p.name,String(i))));
        nearby.value=String(choices.indexOf(place));
      }
      const moving=place && selected?.id!==place.id;
      if(moving && !selected)previous={...pose(),focus:0};
      selected=place;
      highlight(null);
      cities.value=place?String(points.indexOf(place)):"";
      onCity(place);
      if(moving){
        fly({yaw:-place.lon*rad,pitch:place.lat*rad,zoom:Math.min(limit,Math.max(previous.zoom*1.12,1.38)),focus:menuOffset()});
      }else if(!place && previous){
        fly(previous);
        previous=null;
      }
    }
    // A new gesture owns the current camera. Only an explicit close should
    // replay the trip back to the view saved before selecting the city.
    function explore(){
      interrupt();
      if(selected){
        previous=null;
        select(null);
        canvas.focus({preventScroll:true});
      }
    }
    function home(){
      explore();
      highlight(null);
      fly({yaw,pitch:.60,zoom:1,focus:0});
    }
    // Inverse orthographic projection. Keep the same point on Earth
    // under the cursor or the midpoint of a two-finger pinch.
    function anchor(x,y){
      const [px,py]=coords(x,y);
      const cx=centerX(),cy=centerY();
      const a=(px-cx)/(292*zoom), b=(cy-py)/(292*zoom);
      const z=Math.sqrt(1-a*a-b*b);
      if(!Number.isFinite(z))return null;
      const depth=z*Math.cos(pitch)-b*Math.sin(pitch);
      return {lat:Math.asin(clamp(b*Math.cos(pitch)+z*Math.sin(pitch),-1,1)),
        lon:Math.atan2(a,depth)-yaw,sign:depth<0?-1:1,cx,cy};
    }
    function setZoom(value,at,x,y){
      zoom=clamp(value,1,limit);
      if(at){
        const [px,py]=coords(x,y);
        const a=(px-at.cx)/(292*zoom), b=(at.cy-py)/(292*zoom);
        // Beyond a visible pole the anchor is on the far side of its latitude circle.
        const depth=at.sign*Math.sqrt(Math.max(0,Math.cos(at.lat)**2-a*a));
        yaw=Math.atan2(a,depth)-at.lon;
        pitch=clamp(Math.atan2(Math.sin(at.lat),depth)-Math.atan2(b,Math.sqrt(Math.max(0,1-a*a-b*b))),-Math.PI/2,Math.PI/2);
      }
      highlight(null);
      if(drag)drag.moved=true;
    }
    canvas.addEventListener("wheel",e=>{
      e.preventDefault();
      if(pointers.size || !e.deltaY)return;
      const base=scrollGoal?.value??zoom;
      const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?320:1);
      const factor=Math.exp(clamp(-delta*(e.ctrlKey ? .015 : .003),-.7,.7));
      const ceiling=selected && delta>0 ? previous.zoom : limit;
      const at=anchor(e.clientX,e.clientY);
      explore();
      scrollGoal={value:clamp(base*factor,1,ceiling),at,x:e.clientX,y:e.clientY};
    },{passive:false});
    canvas.onkeydown=e=>{
      canvas.classList.add("keyboard");
      if(e.ctrlKey || e.metaKey || e.altKey)return;
      if(selected && !["+","=","-","0"].includes(e.key))return;
      explore();
      if(["+","=","-","0"].includes(e.key)){
        e.preventDefault();
        setZoom(e.key==="0"?1:e.key==="-"?zoom/2:zoom*2);
        return;
      }
      if(e.key.toLowerCase()==="p"){
        e.preventDefault();
        if(!e.repeat){
          spinning=!spinning;
          if(spinning){highlight(null);resumeAt=0;}
        }
        return;
      }
      if(e.key==="Enter" || e.key===" "){
        e.preventDefault();
        if(!e.repeat)activate(hover);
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
      canvas.classList.remove("keyboard");
      if(!selected){interrupt();dirty=true;}
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(pointers.size===2){
        explore();
        const {x,y,d}=gesture();
        pinch={at:anchor(x,y),zoom,d};
        drag.moved=true;
        highlight(null);
      }else drag={time:e.timeStamp,x:e.clientX,y:e.clientY,yaw,pitch,place:hit(e),moved:false};
    };
    canvas.onpointermove=e=>{
      if(selected && !drag)return;
      if(drag){
        if(!pointers.has(e.pointerId))return;
        pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
        if(pinch){
          const {x,y,d}=gesture();
          setZoom(pinch.zoom*d/pinch.d,pinch.at,x,y);
          return;
        }
        const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
        if(!drag.moved){
          if(Math.hypot(dx,dy)<(e.pointerType==="touch"?5:3))return;
          // The camera may still have been flying when the press began.
          explore();
          drag.yaw=yaw;drag.pitch=pitch;
          drag.moved=true;
        }
        const speed=1/(scale*292*zoom);
        const oldYaw=yaw,oldPitch=pitch;
        yaw=drag.yaw+dx*speed/Math.max(.55,Math.cos(drag.pitch));
        pitch=clamp(drag.pitch+dy*speed,-Math.PI/2,Math.PI/2);
        // Blend recent movement in time, so a single noisy pointer event
        // can't reverse a flick or drop all momentum on a high-rate trackpad.
        const dt=Math.max(1,e.timeStamp-drag.time);
        const weight=drag.velocity ? 1-Math.exp(-dt/42) : 1;
        const blend=(old,change,max)=>old+(clamp(change/dt,-max,max)-old)*weight;
        drag.velocity={x:blend(drag.velocity?.x||0,yaw-oldYaw,.004/zoom),
                       y:blend(drag.velocity?.y||0,pitch-oldPitch,.003/zoom)};
        drag.time=e.timeStamp;
      }
      highlight(drag?null:hit(e),e);
      canvas.style.cursor=drag?"grabbing":hover?"pointer":"grab";
    };
    function release(e){
      if(!pointers.delete(e.pointerId))return;
      pinch=null;
      if(pointers.size){
        drag={...pointers.values().next().value,yaw,pitch,time:e.timeStamp,moved:true};
        return;
      }
      const tap=e.type==="pointerup" && !drag.moved;
      const target=drag.place;
      if(!tap && !motion.matches && e.type==="pointerup" && e.timeStamp-drag.time<80)
        glide=drag.velocity;
      resumeAt=performance.now()+idleDelay;
      drag=null;
      highlight(null);
      canvas.style.cursor="grab";
      if(!tap)return;
      const group=visible.find(p=>p.place===target);
      if(!selected && !target && zoom>1){
        fly({yaw,pitch,zoom:1,focus:0});
      }else if(!selected && group?.members.length>1 && zoom<2){
        fly({yaw:-target.lon*rad,pitch:target.lat*rad,zoom:Math.min(3,zoom*2.3),focus:0});
      }else activate(selected?null:target,selected?[]:group?.members);
    }
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=release;
    canvas.onblur=canvas.onpointerleave=()=>highlight(null);
    function dismiss(){
      select(null);
      canvas.focus({preventScroll:true});
    }
    $("dismissCity").onclick=dismiss;
    return {update,close,open,dismiss,home};
  }
};
