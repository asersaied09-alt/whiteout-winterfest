import test from "node:test";
import assert from "node:assert/strict";
import { comparePlans } from "../src/model.mjs";
const centre = [2, 0, 0],
  split = [1, 0, 1];
const shared = { access: "shared" };

test("one direct trip reverses default throughput and preserves each home district floor", () => {
  const local = comparePlans({}, centre, split);
  const run = comparePlans(shared, centre, split);
  assert.deepEqual(run.totals.a, local.totals.a);
  assert.equal(local.totals.b.served, 83);
  assert.equal(run.totals.a.served, 85);
  assert.equal(run.totals.b.served, 87);
  assert.equal(run.totals.b.requested, 108);
  assert.equal(run.totals.a.floor, 9 / 21);
  assert.equal(run.totals.b.floor, 18 / 27);
  assert.equal(run.totals.b.utilisation, 87 / 96);
  assert.deepEqual(
    run.totals.b.districts.map((d) => d.served),
    [48, 18, 21],
  );
  assert.deepEqual(
    run.totals.b.districts.map((d) => d.occupied),
    [44, 18, 25],
  );
  assert.deepEqual(
    run.frames.map((f) => f.districts[0].b.departures),
    [0, 1, 1, 0, 1, 1],
  );
  assert.deepEqual(run, comparePlans(run.settings, run.plans.a, run.plans.b));
  assert.throws(
    () => comparePlans({ access: "other" }, centre, split),
    /Access/,
  );
});

test("shared access conserves home requests and destination seats in every frame", () => {
  for (const plan of [
    centre,
    split,
    [1, 1, 0],
    [0, 2, 0],
    [0, 1, 1],
    [0, 0, 2],
  ]) {
    for (const demandPercent of [0, 50, 100, 150])
      for (const severity of [0, 1, 2]) {
        const settings = { severity, demandPercent };
        const local = comparePlans(settings, plan, plan);
        const run = comparePlans({ ...settings, ...shared }, plan, plan);
        for (const [i, frame] of run.frames.entries()) {
          const before = local.frames[i].districts;
          const trips = before[0].a.unmet > 0 && before[2].a.idle > 0 ? 1 : 0;
          for (const [d, row] of frame.districts.entries()) {
            const site = row.a;
            assert.deepEqual(site, row.b);
            assert.equal(site.departures, d === 0 ? trips : 0);
            assert.equal(site.arrivals, d === 2 ? trips : 0);
            assert.equal(site.occupied, before[d].a.occupied + site.arrivals);
            assert.equal(site.served, before[d].a.served + site.departures);
            assert.equal(site.occupied + site.idle, site.capacity);
            assert.equal(site.served + site.unmet, row.requested);
            assert.ok(site.unmet >= 0 && site.idle >= 0);
          }
        }
      }
  }
});

test("the six-placement frontier changes with access and handles absent demand", async () => {
  const { placementFrontier } = await import("../src/model.mjs");
  const winners = (settings) =>
    placementFrontier(settings)
      .filter((p) => p.frontier)
      .map((p) => p.plan);
  assert.deepEqual(winners({}), [centre, split]);
  assert.deepEqual(winners(shared), [split]);
  assert.ok(
    placementFrontier({ demandPercent: 0 }).every((p) => p.frontier === null),
  );
  // Identical objective values for two calm-weather placements preserve both.
  assert.ok(winners({ severity: 0 }).some((p) => String(p) === String(centre)));
  assert.ok(winners({ severity: 0 }).some((p) => String(p) === String(split)));
});

test("standard storm at 150% demand retains the trade-off with shared access", () => {
  const { a, b } = comparePlans(
    { access: "shared", demandPercent: 150 },
    centre,
    split,
  ).totals;
  assert.deepEqual(
    [a.served, b.served, a.requested, b.requested],
    [95, 94, 168, 168],
  );
  assert.equal((100 * a.floor).toFixed(1), "27.3");
  assert.equal((100 * b.floor).toFixed(1), "42.9");
});
