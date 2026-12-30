"use strict";

// A local review is tied to one exact launch and its reviewed frame captures.
// It never stands in for a CI job or a review of the other device.
const fs = require("node:fs");
const path = require("node:path");
const {createHash} = require("node:crypto");
const validID = id => typeof id==="string" && /^[a-f0-9]{12}$/.test(id);
const digest = s => createHash("sha256").update(s).digest("hex");
const source = id => "https://github.com/IshanGoyal/world-index/blob/main/review/local-controls/"+id+".json";

function receipt(id) {
  if (!validID(id)) return;
  const file = path.join(__dirname, "../review/local-controls", id+".json");
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
}

// A review may cross midnight. The earliest device sets the renewal date.
function reviewDate(row) {
  const dates = [row.desktop, row.touch].filter(Boolean).map(r => r.checked);
  if (!dates.every(d => typeof d==="string" && /^\d{4}-\d{2}-\d{2}$/.test(d) &&
      Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d)) return;
  return dates.sort()[0];
}

function reviewed(id, device, url, record) {
  if (!["desktop","touch"].includes(device) || !validID(id)) return false;
  const row = receipt(id);
  if (!row || row.id !== id || row.url !== url || row[device]?.local !== true ||
      !/^[a-f0-9]{40}$/.test(row.baseline) || !/^[a-f0-9]{64}$/.test(row.subject)) return false;
  const r = row[device];
  const sha = value => typeof value==="string" && /^[a-f0-9]{64}$/.test(value);
  return record === digest(JSON.stringify(r)) && row.checked && reviewDate(row) === row.checked &&
    r.profile === device && r.http === 200 && r.canvas === true &&
    Number.isInteger(r.colors) && r.colors > 4 && r.run === undefined && r.job === undefined &&
    Number.isSafeInteger(r.inputMs) && Number.isSafeInteger(r.ms) && r.ms > r.inputMs && r.inputMs > 0 &&
    sha(r.before) && sha(r.after) && r.before !== r.after &&
    [r.action,r.result,r.controls].every(v => typeof v==="string" && v.trim().length>=8 && v.length<=300 && !/[<>\p{Cc}]/u.test(v));
}
module.exports={source,receipt,reviewed,digest,reviewDate};
