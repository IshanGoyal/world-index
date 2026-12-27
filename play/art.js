"use strict";

// Only reviewed files may appear here. Never use a remote URL in a tile.
const TourArt = (() => {
  const covers=new Set([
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
  // Editorial illustrations are separate from the screenshot inventory.
  // The capture queue should still look for real gameplay for every one.
  const postcards = new Set([
    "578a079f09ec", "fadf3be5590b", "d732d04c8f02", "573e980c10b0",
    "5c0c18eb5431", "a16ee7a62ec1", "dcd5e1c8caad",
    "437cab632505", "19db5f93604c", "a823bd2c501a", "0edb36d819f1",
    "521b762c406f", "ad68fceb7beb", "8d4664dc526e", "757edc90a387",
    "40d23613bf27", "e3a013f0e138", "ec06ea8e9719", "34ff8537d734",
    "9da46753e5fd", "78c8183ba14d", "91d6ec148314", "c81cd424aab1",
    "78bda92a7b2b", "3cea76e8b96a", "dcbb67c3c4d1", "a7597db7f759",
    "973a4e308ee5", "ea525ea1ee97", "27700db72d06", "6766f90ccc89",
    "b76b7276fa0e", "7da681e56ba3", "a877a82d3c01", "b34a5e54cfd5",
    "0223f3dbc967", "acc26c5ac5f7", "01a1f2ed759f", "899763c321b2",
    "d7f06f2b7cfd", "71b55df338bc", "47990716abb4", "5f7cef06cb26",
    "35b3b6dcfb42", "80da6175ed3d", "f4df86ff8d70", "554076d38d45",
    "a78044091925", "b845ba1dff7a", "b3936d4fa7eb", "5792634e6849",
    "cbaf088e183e", "ea7dbffeecda",
    "a05538112662",
    "3d4df0e54509",
    "af644eb7765a",
    "66aa85e95e9d",
    "3541ecddd2fd",
    "f6d3b00eba72",
    "0d5b215b8628",
    "d968ef881ffb",
    "d9504b65bcec",
    "e1430a32a099",
    "1c9d90627c10",
    "dc5cdf16edc7",
    "6c67e2ca5074",
    "9223373b6de0",
    "0c1a0c087bab",
    "c69bdd1522f1",
    "39f7c230b3e3",
    "a947f6997c9d",
  ]);
  function postcard(id) {
    return postcards.has(id) ? "play/art/postcard-"+id+".webp" : "";
  }
  return {path,postcard};
})();
if(typeof module!=="undefined" && module.exports)module.exports=TourArt;

