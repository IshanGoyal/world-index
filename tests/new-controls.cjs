exports.probe=async(f,game,mobile,cover)=>{
 if(game.i!==46)return null;
 const page=f.page(),pause=ms=>page.waitForTimeout(ms);
 const visible=async()=>{if(f.url()!==game.url||await f.locator('form:visible,input[type="password"]').count())throw Error("route");
 const s=await f.evaluate(()=>document.body.innerText.slice(0,560));console.log("UI_STATE",JSON.stringify(s));return s};
 const press=async b=>{if(f.url()!==game.url||await b.evaluate(e=>!!e.closest("a,form")))throw Error("link");await (mobile?b.tap({timeout:36000}):b.click({timeout:12000}))};
 if(!/ramen/i.test(await visible()))return;
 await press(f.getByRole("button",{name:"Start",exact:true}));
 const order=f.getByRole("button",{name:/^order a bowl$/i});
 await order.waitFor({timeout:145000});
 const welcome=await visible();if(!/order a bowl/i.test(welcome))return;
 await cover(page,game.id,"IMG0_").catch(()=>{});await press(order);
 for(let i=0;i<18;i++){
  await pause(2200);const scene=await visible();
  if(!/order a bowl/i.test(scene)&&/cancel order|broth|noodle|ramen|miso|shoyu|ticket|choice|topping|select|choose|machine|menu|cash|bowl|shio|tonkotsu|spicy/i.test(scene)){
   await pause(1600);const next=await visible();
   if(!/order a bowl/i.test(next)&&scene!==welcome)return {action:(mobile?"Tapped":"Clicked")+" Order a bowl at the ramen shop",result:next.replace(/\s+/g," ").slice(0,270),controls:(mobile?"Tap":"Click")+" Start, then Order a bowl."};
  }
 }
};