exports.probe=async(f,game,mobile,cover)=>{
const i=game.i,page=f.page(),pause=t=>page.waitForTimeout(t),start=Date.now();
const valid=async()=>!f.isDetached()&&f.url()===game.url&&await f.evaluate(()=>!document.querySelector('input[type=password],input[type=email],form[action*=login]')&&!/accept cookies|enter your (age|name)|sign in to play|permission to use|agree to the terms/i.test(document.body.innerText));
const log=async(step,screen=true)=>{
 if(!await valid())throw Error("navigation");
 const x=await f.evaluate(()=>({title:document.title,state:document.body.innerText.replace(/\s+/g," ").slice(0,510),buttons:[...document.querySelectorAll("button,[role=button]")].filter(b=>b.offsetWidth&&!b.disabled).map(b=>(b.id+" "+(b.textContent||b.title||b.ariaLabel||"")).trim().replace(/\s+/g," ").slice(0,25)).slice(0,15)}));
 console.log("STAGE",i,step,JSON.stringify(x));
 if(screen)await cover(page,game.id,"S"+step+"_").catch(()=>{});
 return x
};
const press=async key=>{
 if(!await valid())throw Error("guard");
 let v=typeof key==="string"?f.locator("#"+key):f.getByRole("button",{name:key});v=v.first();
 await v.waitFor({state:"visible",timeout:18000});
 const box=await v.boundingBox({timeout:7000});
 if(!box||!await v.evaluate(e=>!!e.matches("button,[role=button]")&&!e.disabled&&!e.form&&!e.closest('a,form,input,textarea,select,[role=link],[data-href],[formaction]')&&!/accept|allow access|sign in|save|share|connect|download|subscription/i.test(e.innerText)&&!e.isContentEditable))throw Error("guard");
 const x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height/2);
 if(!await v.evaluate((b,p)=>b.contains(document.elementFromPoint(...p)),[x,y]))throw Error("covered");
 if(mobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
 console.log("DID",i,String(key)); await pause(5600);
};
const sequences={
 3:["enter","ride"],4:["play"],5:["free"],7:["begin"],9:["start"],17:[/^Drive$/],19:[/^ENTER THE SQUARE$/i],
 22:["go"],25:["switch","switch"],26:[/^Explore Singapore$/i,/^Night$/i,/^Day$/i],
 27:[/1850.*Ottoman/i,/2026.*Today/i],29:["btnView","btnView"],31:[/^Yodobashi Camera$/i,/^Clock plaza$/i],
 34:["go"],35:[/^Baguio Cathedral$/i],36:[/^State Street/i,"time","time"],37:["go"],38:["go",/^Bỏ qua$/i],39:["fly","glide"],45:["air","air"]
};
let n=0;const first=await log(0,false);
for(const btn of sequences[i]||[]){
 try{await press(btn);const s=await log(++n);
 if(i===27&&n===1&&/Ottoman Chios|Ottoman (period|town|era)|the castle.{0,48}1850/i.test(s.state)&&!/Genoese Chios in 3D/.test(s.state))console.log("HISTORY",i,"1850");
 }catch(e){console.log("STOP",i,String(btn),e.name,e.message.slice(0,88));break}
}
if(!await valid())return;
const road=[3,4,5,7,9,17,19,22,29,34,35,36,37,38];
if(road.includes(i)){
 await pause(8200);
 const before=await log(4,true);
 const rect=await f.evaluate(()=>{const cv=[...document.querySelectorAll("canvas")].find(c=>c.getBoundingClientRect().width>235);
 if(!cv||document.activeElement?.closest("input,form,textarea,select,[contenteditable=true]"))return null;
 const b=cv.getBoundingClientRect(),ok=(x,y)=>document.elementFromPoint(x,y)===cv;
 for(let [fx,fy] of [[.5,.5],[.65,.45],[.45,.35]]){const x=Math.floor(b.x+fx*b.width),y=Math.floor(b.y+fy*b.height);
 if(ok(x,y)&&ok(x-50,y)&&ok(x+50,y))return {x,y}}
 return null});
 if(rect&&await valid()){
 const {x,y}=rect;
 const safe=async()=>f.evaluate(()=>!document.activeElement?.closest('input,textarea,select,form,[contenteditable=true]'));
 if(!mobile){
  if(!await f.evaluate(()=>document.hasFocus()))await page.mouse.click(x,y);
  if(!await safe()||!await valid())return;
  const key=i===7?"Space":i===9?"ArrowUp":"w";
  await page.keyboard.down(key);
  try{console.log("DID",i,"key",key);await pause(3400);await log(5);await pause(3200);await log(6)}finally{await page.keyboard.up(key)}
 }else{
  const driver=await page.context().newCDPSession(page);const send=(type,touchPoints)=>driver.send("Input.dispatchTouchEvent",{type,touchPoints});
  try{for(const dir of [-1,1]){if(!await valid()||!await safe())break;
    await send("touchStart",[{x:x-50*dir,y}]);for(let j=1;j<=10;j++){await pause(42);await send("touchMove",[{x:x+(-50+10*j)*dir,y}])}await send("touchEnd",[]);
    console.log("DID",i,dir===-1?"left":"right");await pause(1300);await log(dir===-1?5:6)}
  }finally{await send("touchEnd",[]).catch(()=>{});await driver.detach()}
 }
 }
}
console.log("END",i,Date.now()-start);
};