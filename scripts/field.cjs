const { field } = require("./rehearsal.cjs");
const fs = require("node:fs");
const name = process.argv[3] || "premiere-" + Date.now();
if (!/^[a-z0-9-]{1,40}$/.test(name)) throw Error("Invalid show name");
const file = process.argv[2] || "data/premiere.json";
const actions = JSON.parse(fs.readFileSync(file));
if (file.endsWith("encore.json"))
  actions[0] = { ...actions[0], score: require("../data/tide.json") };
field(actions, name).then((events) => {
  fs.mkdirSync("exports", { recursive: true });
  fs.writeFileSync(
    "exports/" + name + ".json",
    JSON.stringify(events, null, 2),
  );
});
