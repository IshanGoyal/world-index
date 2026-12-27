"use strict";
// Opt-in, read-only diagnostics. Self-reported marks never assert playability
// or control the production shell. This function runs in a test frame only.
function readCreatorSignals(){
  const root=document.documentElement;
  if(root.getAttribute("data-tab-tourist")!=="1")return null;
  const phases=["scene","controls","interactive"].map(name=>
    performance.getEntriesByName("tab-tourist:"+name,"mark")[0]?.startTime);
  if(phases.some(n=>!Number.isFinite(n)||n<0||n>performance.now()) ||
     phases[2]<Math.max(phases[0],phases[1]))return {version:1,valid:false};
  const [scene,controls,interactive]=phases.map(Math.round);
  return {version:1,valid:true,scene,controls,interactive};
}
module.exports={readCreatorSignals};
