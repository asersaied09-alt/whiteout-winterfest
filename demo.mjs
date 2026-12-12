import { parseArgs } from "node:util";
import { comparePlans, DISTRICTS, ROOMS } from "./src/model.mjs";

const help = `Whiteout | fictional warming-centre experiment
Usage: node demo.mjs [--a=2,0,0] [--b=1,0,1] [--severity=1] [--demand=100] [--hour=3] [--access=local|shared]
Place ${ROOMS} rooms per plan in this order: ${DISTRICTS.join(", ")}.
Severity is 0–2. Demand is 0–150 percent. Inspect hours 1–6.`;

function integer(text) {
  if (!/^\d+$/.test(text.trim())) throw new TypeError(`Expected a whole number, received "${text}".`);
  return Number(text);
}

function percent(fraction) {
  return fraction === null ? "n/a" : (fraction * 100).toFixed(1) + "%";
}

function occupiedOverCapacity(row) {
  return `${row.occupied}/${row.capacity}`.padStart(6);
}

function report(values) {
  const planA = values.a.split(",").map(integer);
  const planB = values.b.split(",").map(integer);
  const settings = { access: values.access, severity: integer(values.severity), demandPercent: integer(values.demand) };
  const { frames, totals, modelVersion } = comparePlans(settings, planA, planB);
  const hour = integer(values.hour);
  if (hour < 1 || hour > frames.length) throw new RangeError(`Hour must be 1–${frames.length}.`);
  const frame = frames[hour - 1];
  const lines = [
    `Whiteout | fictional warming centres | ${modelVersion}`,
    `Rooms in ${DISTRICTS.join(" / ")} order: A ${planA.join("/")}   B ${planB.join("/")}`,
    `Access ${settings.access}, severity ${settings.severity}, demand ${settings.demandPercent}%`,
    "",
    `Hour ${hour}, storm intensity ${frame.intensity}. Each timeline shows occupied / available seats. Change counts residents served.`,
    "District    Requested      A      B    Change (B - A)",
  ];
  let net = 0;
  for (const { name, requested, a, b } of frame.districts) {
    const delta = b.served - a.served;
    net += delta;
    lines.push(`${name.padEnd(12)}${String(requested).padStart(9)} ${occupiedOverCapacity(a)} ${occupiedOverCapacity(b)}    ${delta > 0 ? "+" : ""}${delta}`);
  }
  lines.push(`Town change this hour: ${net} place-hour${Math.abs(net) === 1 ? "" : "s"}.`, "", "Six-hour totals");
  for (const [label, result] of Object.entries(totals)) {
    const district = result.leastServed.join(" and ") || "no requests";
    lines.push(`Plan ${label.toUpperCase()} served ${result.served}/${result.requested} requested place-hours (${percent(result.coverage)} coverage).`);
    lines.push(`  Used ${result.served}/${result.capacity} available place-hours (${percent(result.utilisation)} utilisation). Lowest district coverage: ${percent(result.floor)} (${district}).`);
  }
  return lines.join("\n");
}

try {
  const { values } = parseArgs({ options: {
    a: { type: "string", default: "2,0,0" },
    b: { type: "string", default: "1,0,1" },
    severity: { type: "string", default: "1" },
    demand: { type: "string", default: "100" },
    access: { type: "string", default: "local" },
    hour: { type: "string", default: "3" },
    help: { type: "boolean", short: "h" },
  } });
  console.log(values.help ? help : report(values));
} catch (error) {
  console.error(`${error.message}\n${help}`);
  process.exitCode = 1;
}
