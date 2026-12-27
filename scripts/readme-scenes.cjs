"use strict";
const sharp=require("sharp")
const rows=[["de995caae043","nguseyxc92/merkato_minibus"],["3d7082b92f62","bess1lie/bus_almaty_212"],["c12987599139","scootsmagoo/hood-sandbox"],["77241e1e3221","rayha-m/lone-star-run"],["4bf515be2750","junkibunki/Bamla.ch"],["d2b37c56b3f0","subho004/atlas"],["7e90bf79e382","contactnasriimen-ctrl/berlin-life-3d"],["20a3c262bc3d","orzelig/brushy-creek-adventures"],["c33678000d11","dev1niscool/harvard-simulator"],["fb658e6dbfd9","akashrajeev/messenger-hometown"],["8937f5d24ac7","11thandRagde/forever-to-thee"],["768d66bd38d8","dmoliveira/curvelo-3d-minas-gerais-brasil"],["d6199010485a","Dhruv2430/driveMyCity"],["90ba31eba854","djhfnzv/dhaka_escape"],["72120d1ebec6","nischalspk/ksu-3d-campus-map"],["8e43176f7fb3","sw573bfk-beep/gold-coast-streets"],["a3171f949037","mattias800/minigta"],["f95c9821338f","Skitourer/bus-17-simulator"],["eb5a3b6e9e49","NatusPella/GDE-Groningen"],["b1c0830cd862","MattiTynka/Helsinki-rides"],["66562a41c218","vinhwin1810/ba-son-world"],["20dba7c3101d","SiddhanthKapoor/kanpur-game"],["e4b6f8ba5cf7","Prensu/Khokana-3d-Atlas"],["5a022f475ab1","skulitom/Kuznechnoe"],["10cac96d6514","alive-einstein/higashiyama-blue-hour"],["19068000e4eb","abhishinde24/gta-latur"],["fbd49154a2b5","drcollect/bike-lisbon"],["b65d54684119","ricardosilva1998/lisboa-walk"],["eab63025112e","kamil2143/lublin-drive-game"],["978b23c25878","davidshang93/luoyang-city"],["6c1d322b8a2e","donmutti/city"],["72339da2d2cf","PeterKneale/insular-peninsula"],["bc91752b9ee5","silasedel/gta"],["b6366e7abcc4","mazarzycki/murcia3d"],["36f09e08a4dd","Robertboy18/caltech-explorer"],["488369d3010c","im-raphou/GT-Rivas-City"],["302c9c35d3fc","Phytonking/dawg-daze"],["0039301e0023","ajeemofbrunei-glitch/bejaurr"],["48b6991ae2f2","linranff/GTA_SZ"],["807afcd3d082","realityzero/vibe-city-sg"],["3ecf9e79434f","zmlsaggg/gtasochi"],["e3cc3006f865","earlsimms/stl-downtown-prototype"],["e85349608f5d","joroizin/beit-romano-teder"],["90554bbf6b21","ejekanshjain/gta-udaipur"],["76c0bcf4197b","ccp85/gt-vigo"],["9a81a431311f","VazgenBadalyan/barev-yerevan-game"],["418103d2353c","JasonMichalas/agent-demos"],["ca235d36747b","katadelos/oxford.js"],["c0f3f5c50be5","jamiesunderland/kowloon"],["ef7a8f89730a","greggman/gen-city-auto"],["f0af66485caf","anythingeverything556-blip/browser-flight-sim"],["bf9dc4e91984","simandebvu/harare"],["dfbb6f601bf6","Akay-mighty/Kaduna-need-for-speed-"],["bc737f2c4b3f","askonring/aalborg-twin"],["e5c8395cc25f","martincollignon/copenhagen-twin"],["f500a5a51cf0","rolandsmeenk/ede-in-3d"],["d1bb9dc841c1","basteau/leuven.social"],["40ebf1eecdfa","mrubens/go-to-ann-arbor"],["5b78854f7917","markleary/drive-boston"],["3568b4caba24","amaryland87/mpls-drive"],["3a7c4228219f","moeealii/little-mississauga"],["ce6e641bef85","Youseph-Elkhouly/gta-the-6"],["24fded51e0d5","gokayfem/hanamori"],["87649746febe","Parthgit0/marine-drive"],["51ed60c45714","erenciracioglu-dotcom/downhill"],["1c9d90627c10","Moh4696/cold-smoke"],["ad94235d4b1f","inkstaid/dust-and-lead"],["04c4658efce0","Yogeshwar-CM/moonfang-dojo"],["d2b292cff02a","takacookie0214-sketch/GoGo_Anthropic"],["3356cf848794","KeithMoc/big-blue-tales"],["054d06aac140","Toltecs101/dead-ronin"],["debad8e93a29","VaidikV/hush-bear"],["54de031f192d","osenbeiandtea/ladybug-manor"],["dfa349e642b9","n1tr0maverick/illegal-operation"],["f5c2c6184b65","liuzhao1225/flappy-car"],["8c3d54583ddd","djai32521/Find_The_Zoo_Keeper"],["69e96a1985f8","runtimeTerror-dev/astra-11"],["30c6a41b971d","kerem-turhan/fall-up"],["776ec4ebb554","rulkens/cosmomap"],["271b31f767ed","juniorvazprof-lgtm/Miniplanet"],["add561bda338","quimmedes/tidebloom"],["1405f2ede8c3","flxrnc/black-ice"],["62bf2fd44375","acoh64/Boston-Drive"]];
const raw="https://raw.githubusercontent.com/";
const github="https://github.com/";
const imagePath=/\.(webp|png|jpe?g|gif)(?:$|[?#])/i;
const marker=/(?:shot|gameplay|game-play|cover|preview|scene|social|demo|banner|^og(?:[-_.]|$)|open[-_]?graph|og[-_]?image|screen|thumbnail)/i;
async function get(url,limit){
  if(!url.startsWith(raw)&&!url.startsWith(github+"user-attachments/assets/")&&!url.startsWith("https://api.github.com/repos/"))return;
  try{
    let response=await fetch(url,{redirect:"manual",headers:{"user-agent":"TabTourist/DirectoryPreviewReview"},signal:AbortSignal.timeout(8500)});
    if(!response.ok||+response.headers.get("content-length")>limit){await response.body?.cancel();return;}
    const chunks=[];let bytes=0;
    for await(const x of response.body){
      if((bytes+=x.length)>limit)return;
      chunks.push(x);
    }
    return Buffer.concat(chunks);
  }catch{}
}
async function scan([id,repo]){
 if(!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo))throw Error("bad repo");
 const home=raw+repo+"/HEAD/";
 let page=await get(home+"README.md",200000), readme=page?.toString()||"", links=new Map();
 function add(src,type){
   try{
    if(!src||src.length>350)return;
    src=src.replace(/^<|>$/g,"").replaceAll("&amp;","&");
    if(src.startsWith(github+repo+"/blob/"))src=src.replace(github+repo+"/blob/", raw+repo+"/");
    if(src.startsWith("/"))src=src.slice(1);
    const u=new URL(src,home);
    if(u.protocol!=="https:"||u.username||u.password||u.port||u.hash||u.href.includes("%00"))return;
    if(u.href.startsWith(raw+repo+"/") && imagePath.test(u.href) && !/logo|badge|avatar|icon-|sponsor|favicon|\/assets\/tiles\/|\/sprites\//i.test(u.pathname)){
       u.search="";
       if(!links.has(u.href))links.set(u.href,type);
    }
    if(/^https:\/\/github\.com\/user-attachments\/assets\/[a-fA-F0-9-]+$/.test(u.href)&&type==="readme")links.set(u.href,type);
   }catch{}
 }
 for(const m of readme.matchAll(/!\[[^\]]*\]\(([^)\n]+)\)|<img[^>]*?\ssrc\s*=\s*["']([^"']+)["']|^\s*\[[^\]]+\]:\s*([^\s]+)\s*$/gim))add((m[1]||m[2]||m[3]).replace(/\s+["'].*$/,""),"readme");
 const html=(await get(home+"index.html",250000))?.toString()||"";
 for(const m of html.matchAll(/<meta\s[^>]*(?:og:image|twitter:image)[^>]*>/gi)){
    const src=m[0].match(/content\s*=\s*["']([^"']+)["']/i)?.[1];if(!src)continue;
    if(!/^https?:\/\//.test(src))add(src,"meta");else if(src.startsWith("https://"+repo.split("/")[0].toLowerCase()+".github.io/"+repo.split("/")[1]+"/"))add(src.split("/").slice(4).join("/"),"meta");
 }
 let treeOK=false;
 if(!links.size){
    let data=await get("https://api.github.com/repos/"+repo+"/git/trees/HEAD?recursive=1",3500000);
    let tree=[];
    try{tree=JSON.parse(data.toString()).tree;treeOK=true}catch{}
    if(tree)for(let node of tree){
      if(node.type!=="blob"||node.size<25000||node.size>7200000||!imagePath.test(node.path)||!marker.test(node.path)||/(node_modules|generated|dependencies|vendor|\.cache)\//.test(node.path))continue;
      add(node.path,"published-image");
    }
 }
 let n=0,candidates=[];
 for(let [src,type] of [...links].slice(0,5)){
   let bytes=await get(src,7500000);if(!bytes)continue;
   if(!(["GIF8","RIFF"].includes(bytes.toString("ascii",0,4)) || bytes[0]===255&&bytes[1]===216 || bytes[0]===137&&bytes[1]===80))continue;
   try{
     const img=sharp(bytes,{limitInputPixels:18000000,pages:1});
     const meta=await img.metadata();
     if(!["jpeg","png","webp","gif"].includes(meta.format)||meta.width<470||meta.height<255||meta.width/meta.height<1.05||meta.width/meta.height>3)continue;
     const webp=await img.resize(480,270,{fit:"cover"}).webp({quality:86}).toBuffer();
     if(webp.length<3000||webp.length>100000)continue;
     candidates.push({src,type,w:meta.width,h:meta.height,bytes:webp.length});
     let b64=webp.toString("base64");
     for(let i=0;i<b64.length;i+=5500)console.log((n?"ALT"+n:"SRC")+"-"+id+" "+b64.slice(i,i+5500));
     if(++n===3)break;
   }catch{}
 }
 console.log("FOUND",JSON.stringify({id,readme:!!page,treeOK,count:links.size,candidates}));
}
async function worker(){while(rows.length)await scan(rows.shift())}
Promise.all(Array.from({length:4},worker)).catch(e=>{console.error("scan error");process.exitCode=1})
