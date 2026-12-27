const prepareProbe=async()=>{},touchGameplay=new Set(["c81cd424aab1"]);
async function probe(f,g,mobile,onError){
 const p=f.page(),base="https://akwa.jiordiviera.me/",game=u=>u.origin===new URL(base).origin&&/^\/jouer\/?$/.test(u.pathname)&&(!u.search||u.search==="?quality=light");
 const act=async(el)=>{await el.waitFor({state:"visible",timeout:11000});if(!await el.evaluate(e=>!e.closest('form,input,[contenteditable]')))throw Error('not a game control');if(mobile)await el.tap({timeout:12500,noWaitAfter:true});else await el.click({timeout:12500,noWaitAfter:true})};
 try{
  if(g.id!=="c81cd424aab1"||f.url()!==base)return "unconfirmed";
  const light=f.getByRole("button",{name:/^(Light|Léger)$/i}).first();if(await light.getAttribute('aria-pressed')!=='true')await act(light);
  const play=f.getByRole('link',{name:/^(Play|Jouer)$/i}).first();
  await f.waitForFunction(()=>[...document.querySelectorAll("a")].some(a=>/^(Play|Jouer)$/i.test(a.textContent.trim())&&new URL(a.href).searchParams.get('quality')==='light'),null,{timeout:8500});
  if(!game(new URL(await play.evaluate(e=>e.href))))return "unconfirmed";
  await act(play);await f.waitForURL(game,{waitUntil:"domcontentloaded",timeout:20000});
  console.log("JOUER",f.url());
  const state=()=>{
    const text=document.body.innerText;
    const distance=Number(text.match(/\b(\d+)\s*m\b/i)?.[1]);
    const talk=/(?:^|\n)\s*(?:E\s*:\s*)?(?:talk|parler)[ \t]*$/im.test(text);
    return {distance,talk,taxi:/taxi/i.test(text),objective:document.querySelector('[aria-live=polite]')?.textContent?.replace(/[^a-zA-Z0-9 .]/g,' ').slice(0,90)}
  };
  await f.waitForFunction(()=>/\b13\s*m\b/i.test(document.body.innerText)&&document.querySelector('canvas')&&/(?:talk|parler)/i.test(document.body.innerText),null,{timeout:39000,polling:260});
  const before=await f.evaluate(state);console.log("INITIAL",JSON.stringify(before));
  if(!before.talk||before.distance!==13||!/jouer/.test(f.url()))return "unconfirmed";
  const check=async()=>{for(let i=0;i<42;i++){
    await p.waitForTimeout(350);const s=await f.evaluate(state);
    if(Number.isFinite(s.distance)&&s.distance!==13&&!s.talk&&!s.taxi&&game(new URL(f.url()))){
     console.log("WALK",JSON.stringify(s));return "confirmed"
    }
  }return "unconfirmed"};
  if(mobile){
    const stick=f.getByRole("group",{name:/Joystick/i}).first();
    await stick.waitFor({state:"visible",timeout:5500});const b=await stick.boundingBox();
    if(!b||!await stick.evaluate(e=>{let r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}))return "unconfirmed";
    const c=await p.context().newCDPSession(p),send=(type,points)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:points});
    const x=b.x+b.width/2,y=b.y+b.height/2;
    try{await send('touchStart',[{x,y}]);for(let i=1;i<=6;i++){await p.waitForTimeout(65);await send('touchMove',[{x,y:y-i*10}])}return await check()}finally{await send('touchEnd',[]);await c.detach()}
  }
  const host=await f.frameElement();await host.focus();await host.dispose();await p.keyboard.down("Shift");await p.keyboard.down('w');
  try{return await check()}finally{await p.keyboard.up('w');await p.keyboard.up("Shift")}
 }catch(e){console.log('ACTERROR',e.message.slice(0,210));onError(e)}
 return "unconfirmed"
}
module.exports={probe,prepareProbe,touchGameplay};
