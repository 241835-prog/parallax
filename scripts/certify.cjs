const fs = require("node:fs"),
  { planner, model, validateScore } = require("../dist/stage"),
  { verify, failure } = require("./verify.cjs");
const sc = validateScore(
  JSON.parse(fs.readFileSync(process.argv[2] || "data/orbit.json")),
);
const cert = planner({
  score: sc,
  model,
  cells: sc.home,
  tick: 0,
  energy: 0,
  loss: 0,
  fault: false,
});
if (!cert.plan) cert.failure = failure(sc, model);
const result = verify(sc, model, cert);
fs.mkdirSync("exports", { recursive: true });
const file = process.argv[3] || "exports/certificate.json";
fs.writeFileSync(file, JSON.stringify(cert, null, 2));
console.log(JSON.stringify(result));
