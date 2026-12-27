"use strict";
// Offline regeneration only, never imported by the build. Run inside a
// disposable sandbox with Node >=24, no credentials and networking disabled.
// node scripts/harbin-record.cjs <path-to-pinned-NEFU-index.html>
const fs = require("node:fs");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { blob, original, install } = require("./harbin.cjs");

function runIsolated(code) {
  const program = `
    const vm = require('node:vm');
    let input = '';
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", c => input+=c).on("end", () => {
      const out = vm.runInNewContext(input, Object.create(null),
        { timeout:18000,contextCodeGeneration:{strings:false,wasm:false} });
      if (typeof out!=="string") process.exit(1);
      process.stdout.write(out);
    });
  `;
  const result = spawnSync(process.execPath,["--permission","--disable-proto=throw","--max-old-space-size=256","-e",program],
    {env:{},encoding:"utf8",timeout:22000,maxBuffer:3*1024*1024,input:code});
  assert.equal(result.status,0, result.stderr?.slice(-2000));
  return JSON.parse(result.stdout);
}

const setup = `
"use strict";
const window = {};
const ctx = new Proxy({measureText:()=>({width:50})}, {get:(t,k)=>k in t?t[k]:()=>ctx});
const document = {createElement:()=>({getContext:()=>ctx})};
`;
const draw = `
function grow(quality) {
  const exclusions=[];
  for(const h of Ac)exclusions.push([h.x,h.y,2.6]);
  for(const h of Cc)if(h.route)for(const d of h.route)exclusions.push([d[0],d[1],2.4]);
  exclusions.push([_i.x,_i.y,4.5]);
  const scene=new $h(), collision=new jp(oi.playBoundary);
  const veg=t3(scene,oi,{},collision,{exclusions,quality,density:quality==="high"?1:.62});
  return veg;
}
`;

function moduleCode(html) {
  return setup+html.split('<script type="module">')[1].split("</script>")[0].split("const b3=new y3;")[0]+draw;
}

function record(bytes) {
  assert.equal(blob(bytes),original);
  const html=install(bytes.toString("utf8"),`
    let bits=[], hash=0;
    function tourRecord(kind,x,y,keep) {
      hash=Math.imul(hash^Math.round(x*1000),31);
      hash=Math.imul(hash^Math.round(y*1000),31);
      hash=Math.imul(hash^((kind<<1)|Number(keep)),31);
      bits.push(Number(keep));
      return keep;
    }
    function t3(...args){return tourPlant(...args)}
  `,true);
  const rows = runIsolated(moduleCode(html)+`
    JSON.stringify(["standard","high"].map(q=>{
      hash=0; bits=[];
      const {treeStats}=grow(q);
      return {q,hash,bits,treeStats};
    }));
  `);
  const output={};
  for (const {q,hash,bits,treeStats} of rows) {
    console.error(q,treeStats,bits.length,hash);
    const b=Buffer.alloc(Math.ceil(bits.length/8));
    for(let i=0;i<bits.length;i++) b[i>>3] |= bits[i]<<(i&7);
    output[q]={count:bits.length,hash,bits:b.toString("base64")};
  }
  return output;
}
if(require.main===module) {
  assert(!process.env.VERCEL,"offline only");
  console.log(JSON.stringify(record(fs.readFileSync(process.argv[2]))));
}
module.exports={runIsolated,moduleCode,record};
