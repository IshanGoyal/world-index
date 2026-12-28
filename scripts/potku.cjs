"use strict";
const assert=require("node:assert/strict");
const {createHash}=require("node:crypto");
const {Script}=require("node:vm");
const policy='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; base-uri \'none\'; form-action \'none\'; connect-src \'none\'; frame-src \'none\'; worker-src \'none\'"><meta name="tt-mirror">';
const blob=b=>createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");
// Only the reviewed modules may be combined. None of the upstream build
// scripts, audio code or hosted assets are build dependencies.
function review(r) {
  assert.equal(r.id,"9e2b7fa1b098");
  assert.equal(r.sha256,"604eb97beb808ad4068f5a405a4d32e9cce32ef6f9543d9b05fec5f84ba05cc6");
  assert.deepEqual(r.modules,[
    [
      "public/lib/three.core.js",
      "95a00ecfe7659c7ebad1b6a70825c21bba37e744"
    ],
    [
      "public/lib/three.module.js",
      "ad13abf7d128bee607a7672646ca543327e258d3"
    ],
    [
      "public/sim.js",
      "e788e7327fb43a8772f62a153f24d30aa8c7509d"
    ],
    [
      "public/world.js",
      "1d65f06736320b84a7b97af1a12e4aac6fb044f5"
    ],
    [
      "public/post.js",
      "350d6a40837aba7aa2b01e6d494befa2a927e7ad"
    ],
    [
      "public/main.js",
      "14c2c85add778e86dddf03e2748801b0f285bf42"
    ]
  ]);
  assert.deepEqual(r.entry,["public/index.html", "20c1d69bf91dead64f59415cfb648f20eead1e0b"]);
  assert.deepEqual(r.notices,[["LICENSE", "7b70ca7d52629cc4d55427985c9e3920a7e5c519"], ["public/lib/THREE-LICENSE.txt", "8ada2a5f982916b0ba4b7a0aa7de347587e745d7"]]);
  assert.equal(r.repo,"timborovkov/potkukelkka");
  assert.equal(r.ref,"4ec00d362001815c57032a01b332f52ef5c8c17f");
}
function assemble(r,files) {
  review(r);
  function get([file,sha]){
    const bytes=files.get(sha);
    assert(bytes && bytes.length<2*1024*1024,file);
    assert.equal(blob(bytes),sha,file);
    return new TextDecoder("utf-8",{fatal:true}).decode(bytes);
  }
  let [core,three,sim,world,post,main]=r.modules.map(get);
  // Resolve only the pinned files' static imports. No eval, code generation
  // from untrusted paths, third-party build tools or game execution.
  const props=s=>s.replace(/(\w+) as (\w+)/g,"$2:$1");
  core=core.replace(/^export \{ (.+) \};$/m,(_,names)=>"return {"+props(names)+"};");
  three=three.replace(/^import \{ (.+) \} from '\.\/three\.core\.js';$/m,(_,names)=>"const {"+names.replace(/ as /g,":")+"}=core;")
    .replace(/^export \{ (.+) \} from '\.\/three\.core\.js';$/m,"")
    .replace(/^export \{ (.+) \};$/m,(_,names)=>"return {...core,"+props(names)+"};");
  const unit=(name,code)=>"const "+name+"=(()=>{\n"+code+"\n})();\n";
  const moduleText=code=>code
    .replace(/^import \* as THREE from 'three';$/m,"")
    .replace(/^import \{ (.+) \} from '\.\/(sim|world|post)\.js';$/gm,"const { $1 }=__source_$2;")
    .replace(/^export /gm,"");
  function part(id,code){
    const names=[...code.matchAll(/^export (?:class|const|function) (\w+)/gm)].map(m=>m[1]);
    return unit("__source_"+id,moduleText(code)+"\nreturn {"+names.join(",")+"};");
  }
  // audio.js is deliberately not even a build input.
  main=main.replace(/^import \{ Audio \} from '\.\/audio\.js';$/m,"")
    .replace(/^\s*if \(!audio\) try .+$/m,"")
    .replace("audio?.c.resume(); ","")
    .replace(", audio = null, muted = false","")
    .replace("if (e.code === 'KeyM') return mute(); ","")
    .replace(/^function mute\(\).+$/m,"")
    .replace("$('mute').onclick = mute; ","")
    .replace(/^  if \(audio && .+$/gm,"")
    .replace("audio && mode === 'play' && audio.kick(audio.c.currentTime); ","")
    .replace(/^try \{ best = \+localStorage.+$/m,"")
    .replace("try { localStorage.setItem('potkukelkka-best', best); } catch { /* no storage */ }","");
  assert(!/audio|mute\(|localStorage|fetch\(/i.test(main));
  const code='"use strict";\n'+unit("core",core)+unit("THREE",three)+part("sim",sim)+part("world",world)+part("post",post)
    +unit("game",moduleText(main))+"const go=document.getElementById('go');go.disabled=false;go.textContent='Start';";
  assert(!/^import |^export |<\/script/i.test(code));
  new Script(code,{filename:"potkukelkka-inline.js"});
  let html=get(r.entry).replace("<head>","<head>"+policy)
    .replace(/^<(?:link |meta property=|meta name="twitter:).+$/gm,"")
    .replace(/<script type="importmap">.*?<\/script>/,"")
    .replace(/<script>[\s\S]*?<\/script>/,"")
    .replace(/<button id="mute"[^>]*>.*?<\/button>/,"")
    .replace(/<a href="https:\/\/timb\.dev"[^>]*>([^<]*)<\/a>/,"<span>$1</span>")
    .replace(/<script type="module">[\s\S]*?<\/script>/,()=>'<script type="module">\n'+code+'\n</script>');
  assert(!/<script\b[^>]*\bsrc=|googletagmanager|fonts\.googleapis|audio\.js|audio\.tune|<link /i.test(html));
  const notice=[r.name+" — "+r.license,r.credit,"https://github.com/"+r.repo+"/tree/"+r.ref,
    ...r.notices.map(t=>"https://github.com/"+r.repo+"/blob/"+r.ref+"/"+t[0]+"\n"+get(t))].join("\n\n");
  assert(!notice.includes("-->"));
  html=html.replace("</html>",()=>"</html>\n<!--\n"+notice+"\n-->\n");
  const bytes=Buffer.from(html);
  assert(bytes.length<=4194304);
  const sha256=createHash("sha256").update(bytes).digest("hex");
  if(r.sha256)assert.equal(sha256,r.sha256);
  return {bytes,notice,meta:{hash:blob(bytes),sha256,bytes:bytes.length}};
}
module.exports={assemble,review};
