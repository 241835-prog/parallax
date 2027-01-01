const fs = require("node:fs"),
  crypto = require("node:crypto"),
  rows = require("../data/studio.json");
const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const features = (s) => [1, s.contrast / 100, s.focus / 100, s.haze / 25];
const key = (s) =>
  [
    Math.min(4, Math.floor(s.contrast / 20)),
    Math.min(4, Math.floor(s.focus / 25)),
    Math.min(2, Math.floor(s.haze / 9)),
  ].join(":");
const predict = (s, m) =>
  m.constant !== undefined
    ? m.constant
    : m.bins
      ? (m.bins[key(s)] ?? m.fallback)
      : 1 / (1 + Math.exp(-features(s).reduce((t, v, i) => t + v * m.w[i], 0)));
function fit(rows) {
  const constant = mean(rows.map((r) => r.visible)),
    w = [0, 0, 0, 0],
    bins = {};
  for (let epoch = 0; epoch < 180; epoch++)
    for (const r of rows) {
      const delta = r.visible - predict(r, { w });
      features(r).forEach((v, i) => (w[i] += 0.025 * v * delta));
    }
  for (const r of rows) (bins[key(r)] ??= []).push(r.visible);
  return [
    { version: "constant-2", constant },
    { version: "logit-2", w },
    {
      version: "histogram-2",
      bins: Object.fromEntries(
        Object.entries(bins).map(([k, v]) => [
          k,
          (v.reduce((a, b) => a + b, 0) + 2 * constant) / (v.length + 2),
        ]),
      ),
      fallback: constant,
    },
  ];
}
function summary(rows, m) {
  const bands = Array.from({ length: 5 }, () => []);
  for (const r of rows) {
    const p = predict(r, m);
    bands[Math.min(4, Math.floor(p * 5))].push({ p, y: r.visible });
  }
  return {
    n: rows.length,
    brier: mean(rows.map((r) => (predict(r, m) - r.visible) ** 2)),
    bands: bands.map((b, i) => ({
      lower: i / 5,
      upper: (i + 1) / 5,
      n: b.length,
      predicted: mean(b.map((x) => x.p)),
      observed: mean(b.map((x) => x.y)),
    })),
  };
}
const train = rows.filter((r) => r.batch <= 75),
  validation = rows.filter((r) => r.batch > 75 && r.batch <= 90),
  test = rows.filter((r) => r.batch > 90);
const candidates = fit(train),
  selection = candidates
    .map((m) => ({ version: m.version, ...summary(validation, m) }))
    .sort((a, b) => a.brier - b.brier);
const models = fit([...train, ...validation]),
  selected = models.find((m) => m.version === selection[0].version);
const final = models.map((m) => ({ version: m.version, ...summary(test, m) }));
const poor = Array.from({ length: 50 }, (_, i) => ({
  batch: 91 + i,
  ...summary(
    test.filter((r) => r.batch === 91 + i),
    selected,
  ),
})).sort((a, b) => b.brier - a.brier)[0];
const report = {
  training: train.length,
  selection: validation.length,
  evaluation: test.length,
  features:
    "contrast/100, focus/100, haze/25; intercept; histogram by 20/25/9 with smoothing",
  dataSha: crypto
    .createHash("sha256")
    .update(JSON.stringify(rows))
    .digest("hex"),
  selectionResults: selection,
  final,
  poor,
  selected: selected.version,
};
fs.writeFileSync(
  "data/model.json",
  JSON.stringify(
    {
      ...selected,
      trainingRows: 1800,
      featureVersion: "scaled-v2",
      calibration: final.find((x) => x.version === selected.version).bands,
    },
    null,
    2,
  ),
);
fs.writeFileSync("data/models.json", JSON.stringify(models, null, 2));
fs.writeFileSync("data/calibration.json", JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
