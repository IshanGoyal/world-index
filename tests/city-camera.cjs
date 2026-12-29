"use strict";
// A reversible change of viewpoint in a running city. Use only from
// verify-playable's isolated, credentialless, read-only test harness.
const {subject,safe,pause}=require("./scene-controls.cjs").helpers;
const budget={timeout:5800};
const width=64,height=48;
function response(a0,a1,b,a2) {
  if (![a0,a1,b,a2].every(s=>s?.pixels?.length===width*height &&
        typeof s.label==="string" && s.label.length>0))return 0;
  if(a0.label!==a1.label || a1.label!==a2.label || b.label===a1.label)return 0;
  const [p,q,r,s]=[a0,a1,b,a2].map(x=>x.pixels);
  // Only the middle portion of the scene is sampled. Discount background
  // animation, fades, icon changes, small overlays and uniform panels.
  const cols=new Set(), rows=new Set();
  let n=0;
  for(let y=0;y<height;y+=16)for(let x=0;x<width;x+=16){
    let idle=0,diff=0,back=0,alpha=0,beta=0,sa=0,sb=0;
    for(let i=0;i<16;i++)for(let j=0;j<16;j++){
      const k=(y+i)*width+x+j;
      idle+=Math.abs(p[k]-q[k]);
      diff+=Math.abs(q[k]-r[k]);
      back+=Math.abs(q[k]-s[k]);
      alpha+=q[k];sa+=q[k]*q[k];beta+=r[k];sb+=r[k]*r[k];
    }
    if(sa/256-(alpha/256)**2<64 || sb/256-(beta/256)**2<64)continue;
    if(diff>16*256 && idle<diff*.28 && back<diff*.40){n++;cols.add(x);rows.add(y);}
  }
  return n>=6 && cols.size>=3 && rows.size>=2?n:0;
}
async function probe(f,game,mobile) {
  let doc;
  try{
    const bound=subject(game);
    if(!bound || typeof mobile!=="boolean" || !f.parentFrame() || f.url()!==bound.url)return null;
    const page=f.page(), view=page.viewportSize();
    if(!await f.locator("#canvas-container").count() || !await f.locator("#hud-active-camera").count())return null;
    doc=await f.evaluateHandle(()=>document);
    const guard=async()=>{
      if(f.isDetached() || f.url()!==bound.url || !await doc.evaluate(d=>d===document))throw Error("route");
      await safe(f,true);
    };
    const label=async()=>{
      await guard();
      return f.evaluate(()=>{
        const on=n=>n && n.checkVisibility({opacityProperty:true,visibilityProperty:true}) && n.getClientRects().length>0;
        const hud=document.getElementById("hud-active-camera");
        const c=document.querySelector("#canvas-container canvas");
        if(!on(hud)||!on(c)||on(document.getElementById("loading-overlay"))||
           c.width<160||c.height<90)return "";
        const box=c.getBoundingClientRect();
        if(box.left>.2*innerWidth || box.right<.8*innerWidth ||
           box.top>.2*innerHeight || box.bottom<.8*innerHeight)return "";
        return hud.innerText.trim();
      });
    };
    const shot=async()=>{
      const name=await label();
      if(!name)throw Error("no scene");
      const bytes=await page.screenshot({type:"png",timeout:14000,clip:{
        x:Math.ceil(view.width*.2),y:Math.ceil(view.height*.2),
        width:Math.floor(view.width*.6),height:Math.floor(view.height*.6)}});
      const pixels=await page.evaluate(async({png,width,height})=>{
        const raw=Uint8Array.from(atob(png),x=>x.charCodeAt(0));
        const b=await createImageBitmap(new Blob([raw],{type:"image/png"}));
        const c=document.createElement("canvas");c.width=width;c.height=height;
        const ctx=c.getContext("2d");ctx.drawImage(b,0,0,width,height);b.close();
        const p=ctx.getImageData(0,0,width,height).data,out=[];
        for(let i=0;i<p.length;i+=4)out.push((p[i]+2*p[i+1]+p[i+2])>>2);
        return out;
      },{png:bytes.toString("base64"),width,height});
      if(await label()!==name)throw Error("unstable camera");
      return {label:name,pixels};
    };
    const press=async which=>{
      const el=f.locator("button#cam-"+which);
      if(!await label() || !await el.isVisible() || !await el.evaluate(n=>
        !n.disabled && !n.form && !n.closest("a,form,[form],[role=link],[inert],[contenteditable=true],[data-url],[data-href]") &&
        !n.hasAttribute("formaction") && !n.hasAttribute("popovertarget"),undefined,budget))throw Error("unsafe camera control");
      await guard();
      if(mobile)await el.tap(budget);else await el.click(budget);
      await pause(f,1600);
      return shot();
    };
    await f.locator("#canvas-container canvas").first().waitFor({state:"visible",timeout:22000});
    await f.locator("#loading-overlay").waitFor({state:"hidden",timeout:22000});
    const a0=await shot();await pause(f,860);
    const a1=await shot();
    if(a0.label!==a1.label)return null;
    const b=await press("next");
    if(b.label===a1.label)return null;
    const a2=await press("prev");
    const n=response(a0,a1,b,a2);
    await guard();
    if(!n)return null;
    const verb=mobile?"Tap":"Click";
    return {action:verb+" the next camera arrow, then the previous arrow.",
      result:"The camera label changed and returned. "+n+" of 12 scene regions changed with the view and returned to baseline.",
      controls:verb+" the arrows beside the camera name to switch views."};
  }catch{return null;}finally{await doc?.dispose().catch(()=>{});}
}
module.exports={probe,response};

