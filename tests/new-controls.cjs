exports.probe=async(f,game,mobile,cover)=>{
 const page=f.page(), pause=ms=>page.waitForTimeout(ms);
 const valid=async()=>f.url()===game.url&&!await f.locator('form:visible, a:visible, input[type="password"]').count();
 const info=async(code)=>{if(!await valid())throw Error("route");
 const s=await f.evaluate(()=>document.body.innerText.slice(0,680));
 console.log("UI_"+code,JSON.stringify(s),JSON.stringify(await f.evaluate(()=>[...document.querySelectorAll("button,[role=button]")].filter(e=>e.offsetWidth).slice(0,18).map(e=>[e.id.slice(0,32),(e.innerText||e.getAttribute("aria-label")||e.title||"").slice(0,36)]))));
 await cover(page,game.id,"IMG"+code+"_").catch(()=>{});return s};
 const press=async b=>mobile?b.tap({timeout:12000}):b.click({timeout:12000});
 if(!await valid()||!/ramen/i.test(await f.locator("body").innerText()))return;
 await press(f.getByRole("button",{name:"Start",exact:true}));
 await pause(12500);
 let s=await info(0);
 const {width:w,height:h}=page.viewportSize();
 const gesture=async(x,y,end=null)=>{
   if(!await valid())throw Error("route");
   x=Math.round(x*w);y=Math.round(y*h);
   if(!await f.evaluate(({x,y})=>{const e=document.elementFromPoint(x,y);return !!e&&!e.closest("a,form,input,button,[role=button]")},{x,y}))return;
   if(!end)return mobile?page.touchscreen.tap(x,y):page.mouse.click(x,y);
   let ex=end*w;
   if(!mobile){await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(ex,y,{steps:18});await page.mouse.up();return}
   const driver=await page.context().newCDPSession(page);const send=(type,touchPoints)=>driver.send("Input.dispatchTouchEvent",{type,touchPoints});
   try{await send("touchStart",[{x,y}]);for(let i=1;i<=12;i++){await pause(44);await send("touchMove",[{x:x+(ex-x)*i/12,y}])}}finally{await send("touchEnd",[]);await driver.detach()}
 };
 let door=false;
 for(let i=1;i<=6;i++){
   const btn=f.getByRole("button",{name:/^(?:slide(?: (?:the )?door)?|enter(?: (?:the )?shop)?|open (?:the )?door|take a seat|sit down|come in|step inside|eat(?: noodles)?|slurp(?: noodles)?|sip broth|taste broth|drink broth|take a bite|ramen|shoyu(?: ramen)?|miso(?: ramen)?)\s*[.→›!]*$/i}).first();
   let before=s,op="";
   if(await btn.isVisible()){op=await btn.innerText();await press(btn)}
   else if(/door|slide|enter|open|swipe|drag/i.test(s)||i<=3&&s.trim()==="EN"){
    const right=/right/i.test(s)||i===3;
    if(i===1&&!/swipe|slide|drag/i.test(s)){op="door tap";await gesture(mobile?.77:.65,.56)}
    else{op=right?"slide right":"slide left";await gesture(right?.31:(mobile?.78:.63),.54,right?.89:.1)}
   }else if(/tap|click/i.test(s)&&/door|shop|ticket|seat|stool|menu|bowl/i.test(s)){op="center tap";await gesture(.5,.56)}else break;
   console.log("UI_ACTION",op);await pause(7500);
   s=await info(i);
   if((/door|slide|enter|open|swipe|drag/i.test(before)||/door|slide/.test(op))&&/ticket|vending|ramen|noodles|broth|seat|menu|order|counter|stool|welcome/i.test(s)&&s!==before&&!/opening the shop/i.test(s))door=true;
   if(door)return {action:op+" at the shop entrance",result:s.replace(/\s+/g," ").slice(0,165),controls:(mobile?"Tap":"Click")+" Start and open the shop door."};
 }
};