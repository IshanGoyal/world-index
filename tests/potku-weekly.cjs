"use strict";
// Rebuild only the signed-off standalone delivery. The original website
// cannot take the place of a missing or changed local artifact.
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {createHash}=require("node:crypto");
const {verifiedBuild,releases,review}=require("../scripts/creator-mirror.cjs");
const {probe}=require("./device-probes.cjs");

async function documentBytes(game,file=process.env.POTKU_HTML) {
  assert(game.mirrorOnly===true && game.id==="9e2b7fa1b098");
  const release=releases.find(r=>r.id===game.id);
  review(release);
  assert.equal(game.mirrorSha256,release.sha256);
  const bytes=file?readFileSync(file):(await verifiedBuild(release))?.bytes;
  assert(bytes && bytes.length<=4194304,"Missing reviewed offline copy");
  assert.equal(createHash("sha256").update(bytes).digest("hex"),release.sha256);
  return bytes;
}

async function check({browser,game,mobile,row,colors}) {
  assert(row.id===game.id && row.device===(mobile?"touch":"desktop"));
  const bytes=await documentBytes(game);
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:960,height:600},
    deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,permissions:[],serviceWorkers:"block",acceptDownloads:false});
  try {
    let failed=false;
    await context.routeWebSocket("**/*",socket=>{failed=true;return socket.close();});
    await context.route("**/*",route=>{failed=true;return route.abort();});
    const page=await context.newPage();
    page.on("pageerror",()=>{failed=true;});
    const started=Date.now();
    await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><style>*{margin:0;border:0}iframe{display:block;width:100vw;height:100vh}</style><iframe sandbox="allow-scripts"></iframe>');
    await page.locator("iframe").evaluate((el,html)=>{el.srcdoc=html;},bytes.toString("utf8"));
    const frame=page.frames().find(f=>f.parentFrame());
    await frame.locator("#go:enabled").waitFor({timeout:54000});
    assert.equal(frame.url(),"about:srcdoc");
    row.delivery="mirror";
    row.source=game.mirrorSha256;
    row.document=true;
    row.canvas=await frame.locator("#view").isVisible();
    const controls=mobile?game.touchControls:game.controls;
    if(!row.canvas || !controls || await probe(frame,game,mobile)!=="confirmed")return;
    row.colors=await colors(page,24000);
    if(failed || !(row.colors>4) || frame.isDetached() || frame.url()!=="about:srcdoc")return;
    row.ms=Date.now()-started;
    row.proof={action:mobile?"Tap Start and drag the sled right":"Click Start and hold W and D",
      result:"The sled moved and steered right under player control.",controls};
  } finally {await context.close();}
}
module.exports=check;
module.exports.documentBytes=documentBytes;
