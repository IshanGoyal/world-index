"use strict";
// Keep old /play/#world=… links working without loading the player twice.
location.replace("../" + location.hash);
