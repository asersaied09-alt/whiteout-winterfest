import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { comparePlans } from "../src/model.mjs";

const centre = [2, 0, 0];
const split = [1, 0, 1];
const run = (settings = {}, a = centre, b = split) => comparePlans(settings, a, b);

test("the storm, building loss and hour-three arithmetic match a hand calculation", () => {
  const { frames } = run();
  assert.deepEqual(frames.map((frame) => frame.hour), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(frames.map((frame) => frame.intensity), [0, 1, 2, 3, 2, 1]);
  const rows = frames[2].districts;
  assert.deepEqual(rows.map((row) => row.requested), [11, 5, 4]);
  assert.deepEqual(rows.map((row) => row.fixedPlaces), [3, 3, 1]);
  assert.deepEqual(rows.map((row) => row.a.served), [11, 3, 1]);
  assert.deepEqual(rows.map((row) => row.b.served), [7, 3, 4]);
  assert.equal(rows[2].b.idle, 1);
  assert.deepEqual(frames[5].districts.map((row) => row.fixedPlaces), [4, 3, 2]);
});

test("six-hour counts and ratios use cumulative place-hours and identify the limiting district", () => {
  const { a, b } = run().totals;
  assert.deepEqual(a.districts.map((row) => row.requested), [60, 27, 21]);
  assert.deepEqual(a.districts.map((row) => row.served), [58, 18, 9]);
  assert.deepEqual(b.districts.map((row) => row.served), [44, 18, 21]);
  assert.equal(a.coverage, 85 / 108);
  assert.equal(b.coverage, 83 / 108);
  assert.equal(a.utilisation, 85 / 96);
  assert.equal(b.utilisation, 83 / 96);
  assert.equal(a.floor, 9 / 21);
  assert.equal(b.floor, 18 / 27);
  assert.deepEqual(a.leastServed, ["High Fell"]);
  assert.deepEqual(b.leastServed, ["Quay"]);
});

test("the first service difference redistributes requests while town totals still tie", () => {
  const { frames } = run();
  const deltas = (frame) => frame.districts.map((row) => row.b.served - row.a.served);
  assert.deepEqual(deltas(frames[0]), [0, 0, 0]);
  assert.deepEqual(deltas(frames[1]), [-1, 0, 1]);
});

test("replay uses fresh state, preserves caller input and swapping plans exchanges results", () => {
  const settings = Object.freeze({ severity: 2, demandPercent: 125 });
  const a = Object.freeze([...centre]);
  const b = Object.freeze([...split]);
  const first = run(settings, a, b);
  assert.deepEqual(run(first.settings, first.plans.a, first.plans.b), first);
  const replay = run(settings, a, b);
  assert.deepEqual(first, replay);
  const swapped = run(settings, b, a);
  assert.deepEqual(first.totals.a, swapped.totals.b);
  for (const [t, frame] of first.frames.entries()) {
    for (const [i, row] of frame.districts.entries()) {
      const other = swapped.frames[t].districts[i];
      assert.equal(row.requested, other.requested);
      assert.equal(row.fixedPlaces, other.fixedPlaces);
      assert.deepEqual(row.a, other.b);
      assert.deepEqual(row.b, other.a);
    }
  }
  first.frames[0].districts[0].a.served = -1;
  first.plans.a[0] = -1;
  assert.deepEqual(run(settings, a, b), replay);
});

test("identical placements have identical frames and totals", () => {
  const { frames, totals } = run({}, split, split);
  for (const frame of frames) {
    for (const row of frame.districts) assert.deepEqual(row.a, row.b);
  }
  assert.deepEqual(totals.a, totals.b);
});

test("severity and demand are independent controls with specified rounding", () => {
  const calm = run({ severity: 0 }).frames;
  assert.ok(calm.every((frame) => frame.intensity === 0));
  assert.deepEqual(calm[3].districts.map((row) => row.requested), [7, 3, 2]);
  const stronger = run({ severity: 2, demandPercent: 50 }).frames;
  assert.equal(stronger[3].intensity, 6);
  assert.deepEqual(stronger[3].districts.map((row) => row.requested), [10, 5, 4]);
  assert.deepEqual(stronger[3].districts.map((row) => row.fixedPlaces), [3, 3, 1]);
});

test("undefined coverage, mixed zero-demand districts and ties have explicit results", () => {
  const empty = run({ demandPercent: 0 }).totals.a;
  assert.equal(empty.served, 0);
  assert.equal(empty.coverage, null);
  assert.equal(empty.utilisation, 0);
  assert.equal(empty.floor, null);
  assert.deepEqual(empty.leastServed, []);
  const mixed = run({ severity: 0, demandPercent: 10 }).totals.a;
  assert.deepEqual(mixed.districts.map((row) => row.coverage), [1, null, null]);
  assert.deepEqual(mixed.leastServed, ["Millbank"]);
  const calm = run({ severity: 0 }).totals;
  assert.deepEqual(calm.b.leastServed, ["Millbank", "Quay", "High Fell"]);
  assert.equal(calm.a.coverage, calm.b.coverage);
});

test("all six placements conserve places and requests across a scenario grid", () => {
  const plans = [[2,0,0], [1,1,0], [1,0,1], [0,2,0], [0,1,1], [0,0,2]];
  let comparisons = 0;
  for (const severity of [0, 1, 2]) {
    for (const demandPercent of [0, 50, 100, 125, 150]) {
      for (const a of plans) {
        for (const b of plans) {
          const { frames } = run({ severity, demandPercent }, a, b);
          for (const { districts } of frames) {
            for (const side of ["a", "b"]) {
              const added = districts.reduce((n, row) => n + row[side].capacity - row.fixedPlaces, 0);
              assert.equal(added, 8);
              for (const row of districts) {
                const { served, idle, unmet, capacity } = row[side];
                assert.equal(served + idle, capacity);
                assert.equal(served + unmet, row.requested);
                assert.ok([served, idle, unmet, capacity].every((v) => Number.isInteger(v) && v >= 0));
              }
            }
          }
          comparisons += 1;
        }
      }
    }
  }
  assert.equal(comparisons, 540);
});

test("invalid settings and allocations are rejected before results are returned", () => {
  for (const settings of [null, [], 7, { severity: 3 }, { severity: -1 }, { demand: 100 },
    { demandPercent: 151 }, { demandPercent: NaN }, { demandPercent: 99.5 }]) {
    assert.throws(() => run(settings), /settings|severity|demand/i);
  }
  for (const plan of [null, [1, 0], [0, 0, 0], [1, 1, 1], [0, 0.5, 1.5], [2, , 0], [-1, 1, 2]]) {
    assert.throws(() => run({}, plan, split), /Plan A/);
    assert.throws(() => run({}, centre, plan), /Plan B/);
  }
});

test("the command-line entry point reports results and handles invalid user input", () => {
  const file = fileURLToPath(new URL("../demo.mjs", import.meta.url));
  const cli = (...args) => spawnSync(process.execPath, [file, ...args], { encoding: "utf8" });
  const normal = cli("--hour=3");
  assert.equal(normal.status, 0);
  assert.match(normal.stdout, /Town change this hour: -1 place-hour\./);
  assert.match(normal.stdout, /Plan B served 83\/108/);
  const custom = cli("--a=1,0,1", "--b=2,0,0", "--severity=0", "--demand=0", "--hour=6");
  assert.equal(custom.status, 0);
  assert.match(custom.stdout, /Hour 6, storm intensity 0/);
  assert.match(custom.stdout, /n\/a \(no requests\)/);
  for (const arg of ["--a=2,0,", "--b=2,1,0", "--demand=180", "--hour=7", "--typo"]) {
    const invalid = cli(arg);
    assert.equal(invalid.status, 1);
    assert.match(invalid.stderr, /Usage: node demo.mjs/);
  }
  assert.equal(cli("--help").status, 0);
});
