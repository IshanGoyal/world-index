exports.probe=async(f,game,mobile)=>{
 const page=f.page(), pause=ms=>page.waitForTimeout(ms);
 const observe=async()=>{const s=await f.evaluate(()=>document.body.innerText.slice(0,820));console.log("UI_LABELS",JSON.stringify(s));return s};
 const hit=async re=>{if(f.url()!==game.url)return false;
  const b=f.getByRole("button",{name:re}).first();if(!await b.isVisible()||await b.evaluate(el=>!!el.closest("a,form")))return false;
  await (mobile?b.tap({timeout:13000}):b.click({timeout:13000})); await pause(4500);return true};
 let s=await observe();if(!/bowl|ramen|amayo|ラーメン|一杯/i.test(s+" "+await f.title()))return;
 for(let i=0;i<5;i++){
  if(!await hit(/^(?:start|play|enter(?: (?:the )?shop)?|begin|open (?:the )?door|come in|sit down|take a seat|step inside|eat(?: noodles)?|take a bite|slurp(?: noodles)?|sip(?: broth)?|taste(?: broth)?|drink(?: broth)?)\s*[.→›!]*$/i))break;
  const next=await observe();
  if(/noodles|broth|ramen/i.test(s)&&/slurp|take a bite|sip broth/i.test(s)&&next!==s&&/bites? left|finished|remaining/i.test(next))return {action:"Taste ramen",result:"The remaining servings changed",controls:(mobile?"Tap":"Click")+" to eat."};
  s=next;
 }
};