"use strict";

// Only reviewed files may appear here. Never use a remote URL in a tile.
const TourArt = (() => {
  const covers=new Set([
    "dcbb67c3c4d1",
    "3cea76e8b96a",
    "5792634e6849",
    "78bda92a7b2b",
    "a877a82d3c01",
    "47990716abb4",
    "9da46753e5fd",
    "34ff8537d734",
    "6766f90ccc89",
    "e3a013f0e138",
    "ea525ea1ee97",
    "01a1f2ed759f",
    "40d23613bf27",
    "521b762c406f",
    "19db5f93604c",
    "a7597db7f759",
    "27700db72d06",
    "7da681e56ba3",
    "b845ba1dff7a",
    "d7f06f2b7cfd",
    "d968ef881ffb",
    "78c8183ba14d",
    "f4df86ff8d70",
    "3541ecddd2fd",
    "9223373b6de0",
    "a947f6997c9d",
    "6c67e2ca5074",
    "dc5cdf16edc7",
    "66aa85e95e9d",
    "f6d3b00eba72",
    "445275674258",
    "0fc54481951d",
    "9e2b7fa1b098",
    "c3e59f6a37d9",
    "ad68fceb7beb",
    "973a4e308ee5",
    "91d6ec148314",
    "b34a5e54cfd5",
    "ea7dbffeecda",
    "dac267b2f526",
    "af91987f18bc",
    "89a604c802f4",
    "a97cbe8759e2",
    "578a079f09ec",
    "5c0c18eb5431",
    "573e980c10b0",
    "fadf3be5590b",
    "bf17b66f68ad",
    "ceb28d1b8f51",
    "14886de2390d",
    "965f971ca369",
    "ff759acc25cf",
    "dcd5e1c8caad",
    "1972c896e01a",
    "0492c39504b9",
    "d732d04c8f02",
    "030e8a7e2812",
    "63c4c1227933",
    "55d410e92aac",
  ]);
  function path(world,featured) {
    if(covers.has(world.id))return "play/art/"+world.id+".webp";
    if(world.imageSource)return "assets/"+(featured.includes(world.id)?"":"tour/")+world.id+".webp";
    return "";
  }
  return {path};
})();
if(typeof module!=="undefined" && module.exports)module.exports=TourArt;
