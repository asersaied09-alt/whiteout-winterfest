// Fictional teaching fixture. The units and coefficients are defined in SIMULATION_MODEL.md.
export const MODEL_VERSION = "warming-2";
export const ROOMS = 2;
const PLACES_PER_ROOM = 4;
const STORM = [0, 1, 2, 3, 2, 1];
const SITES = [
  { name: "Millbank", baseline: 7, exposure: 2, fixed: 4, peakLoss: 1 },
  { name: "Quay", baseline: 3, exposure: 1, fixed: 3, peakLoss: 0 },
  { name: "High Fell", baseline: 2, exposure: 1, fixed: 2, peakLoss: 1 },
];
export const DISTRICTS = Object.freeze(SITES.map((site) => site.name));

function integerInRange(label, value, min, max) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new RangeError(`${label} must be a whole number from ${min} to ${max}.`);
  }
}

function validatePlan(plan, label) {
  if (!Array.isArray(plan) || plan.length !== DISTRICTS.length) {
    throw new TypeError(`${label} needs one room count per district (${DISTRICTS.join(", ")}).`);
  }
  let total = 0;
  for (const [index, count] of plan.entries()) {
    integerInRange(`${label}, ${DISTRICTS[index]}`, count, 0, ROOMS);
    total += count;
  }
  if (total !== ROOMS) throw new RangeError(`${label} must place exactly ${ROOMS} rooms.`);
}

function readSettings(settings) {
  if (settings === null || typeof settings !== "object" || Array.isArray(settings)) {
    throw new TypeError("Settings must be an object.");
  }
  for (const key of Object.keys(settings)) {
    if (!["severity", "demandPercent", "access"].includes(key)) throw new RangeError(`Unknown setting: ${key}`);
  }
  const { severity = 1, demandPercent = 100, access = "local" } = settings;
  integerInRange("Severity", severity, 0, 2);
  integerInRange("Demand percent", demandPercent, 0, 150);
  if (!["local", "shared"].includes(access)) throw new RangeError("Access must be local or shared.");
  return { severity, demandPercent, access };
}

function buildConditions({ severity, demandPercent }) {
  return STORM.map((pulse, index) => {
    const intensity = pulse * severity;
    const districts = SITES.map((site) => ({
      name: site.name,
      requested: Math.round((site.baseline + site.exposure * intensity) * demandPercent / 100),
      fixedPlaces: site.fixed - (intensity >= 2 ? site.peakLoss : 0),
    }));
    return { hour: index + 1, intensity, districts };
  });
}

function allocate(requested, fixedPlaces, rooms) {
  const capacity = fixedPlaces + rooms * PLACES_PER_ROOM;
  const served = Math.min(requested, capacity);
  return { capacity, served, occupied: served, arrivals: 0, departures: 0, unmet: requested - served, idle: capacity - served };
}

function fraction(numerator, denominator) {
  return denominator === 0 ? null : numerator / denominator;
}

function summarise(frames, side) {
  const districts = DISTRICTS.map((name, index) => {
    let requested = 0;
    let capacity = 0;
    let served = 0;
    let occupied = 0;
    for (const frame of frames) {
      const row = frame.districts[index];
      requested += row.requested;
      capacity += row[side].capacity;
      served += row[side].served;
      occupied += row[side].occupied;
    }
    return { name, requested, capacity, served, occupied, coverage: fraction(served, requested) };
  });
  const sum = (field) => districts.reduce((total, row) => total + row[field], 0);
  const served = sum("served");
  const requested = sum("requested");
  const capacity = sum("capacity");
  const active = districts.filter((row) => row.coverage !== null);
  const floor = active.length ? Math.min(...active.map((row) => row.coverage)) : null;
  return {
    districts, requested, capacity, served,
    coverage: fraction(served, requested),
    occupied: sum("occupied"),
    utilisation: fraction(sum("occupied"), capacity),
    floor,
    leastServed: active.filter((row) => row.coverage === floor).map((row) => row.name),
  };
}

/**
 * Compare two pre-storm room placements. Each array follows DISTRICTS order.
 * Both plans read each hour's common conditions. Every call starts a fresh run.
 * @param {{severity?: number, demandPercent?: number, access?: "local"|"shared"}} settings
 * @param {number[]} planA
 * @param {number[]} planB
 */
export function comparePlans(settings, planA, planB) {
  validatePlan(planA, "Plan A");
  validatePlan(planB, "Plan B");
  const inputs = readSettings(settings);
  const frames = buildConditions(inputs).map(({ hour, intensity, districts }) => {
    const rows = districts.map(({ name, requested, fixedPlaces }, i) => ({
      name, requested, fixedPlaces,
      a: allocate(requested, fixedPlaces, planA[i]),
      b: allocate(requested, fixedPlaces, planB[i]),
    }));
    if (inputs.access === "shared") {
      for (const side of ["a", "b"]) {
        const origin = rows[0][side];
        const destination = rows[2][side];
        const trips = Math.min(1, origin.unmet, destination.idle);
        origin.departures = trips;
        origin.served += trips;
        origin.unmet -= trips;
        destination.arrivals = trips;
        destination.occupied += trips;
        destination.idle -= trips;
      }
    }
    return { hour, intensity, districts: rows };
  });
  return {
    modelVersion: MODEL_VERSION, settings: inputs, frames,
    plans: { a: [...planA], b: [...planB] },
    totals: { a: summarise(frames, "a"), b: summarise(frames, "b") },
  };
}

// A placement is on the frontier when no other one matches both measures
// and improves at least one. With no requests the fairness axis is undefined.
export function placementFrontier(settings) {
  const placements = [];
  for (let first = ROOMS; first >= 0; first--) {
    for (let second = ROOMS - first; second >= 0; second--) {
      const plan = [first, second, ROOMS - first - second];
      const {utilisation, floor} = comparePlans(settings, plan, plan).totals.a;
      placements.push({plan, utilisation, floor});
    }
  }
  return placements.map(row => ({
    ...row,
    frontier: row.floor === null ? null : !placements.some(other =>
      other.utilisation >= row.utilisation && other.floor >= row.floor &&
      (other.utilisation > row.utilisation || other.floor > row.floor)),
  }));
}
