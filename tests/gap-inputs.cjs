const prepareProbe=async()=>{},touchGameplay=new Set();
async function probe(f,g,mobile,onError){try{
 if(g.id!=="a823bd2c501a"||f.url()!=="https://maxmbay.github.io/la2point5/"||mobile)return 'unconfirmed';
 const link=f.getByRole('link',{name:/^Play$/i}).first();
 await link.waitFor({state:'visible',timeout:21000});
 if(!await link.evaluate(e=>e.href==="https://maxmbay.github.io/la2point5/play.html"&&!e.closest('form')))return 'unconfirmed';
 await link.evaluate(e=>e.getAttribute('aria-disabled')).then(()=>f.waitForFunction(()=>document.querySelector('#play')?.getAttribute('aria-disabled')===null,null,{timeout:90000}));const rect=await link.boundingBox();if(!rect||!await link.evaluate(e=>{let r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}))throw Error('not visible');await f.page().mouse.click(rect.x+rect.width/2,rect.y+rect.height/2); console.log("ENTERED");
 await f.waitForURL(url=>url.origin+url.pathname==="https://maxmbay.github.io/la2point5/play.html",{timeout:54000,waitUntil:"domcontentloaded"});
 await f.waitForFunction(()=>window.__dv?.tiles>0&&Number.isFinite(window.__dv.P.x)&&document.querySelector("canvas#v")?.offsetWidth>120,null,{timeout:65000});
 await f.page().waitForTimeout(1200);const host=await f.frameElement();await host.focus();await host.dispose();
 const pos=()=>f.evaluate(()=>[window.__dv.P.x,window.__dv.P.y]);
 const b=await pos(); console.log("STARTPOS",...b);
 for(const key of ["w","d"]){
 const k=f.page().keyboard;await k.down(key);try{await f.waitForFunction(([x,y])=>Math.hypot(window.__dv.P.x-x,window.__dv.P.y-y)>1.3,b,{timeout:12000}).catch(()=>{})}finally{await k.up(key)}
 const a=await pos();console.log("ENDPOS",...a);
 if(Math.hypot(b[0]-a[0],b[1]-a[1])>1.3&&f.url().split("#")[0]==="https://maxmbay.github.io/la2point5/play.html")return "confirmed"
 }
 }catch(e){console.log("GAME_ERROR",e.message.slice(0,150));onError(e)}return "unconfirmed"}
 module.exports={probe,prepareProbe,touchGameplay};