import test from "node:test";
import assert from "node:assert/strict";
import { comparePlans } from "../src/model.mjs";

test("independent ledger agrees across the entire supported integer input space", () => {
  const plans = [
    [2, 0, 0],
    [0, 2, 0],
    [0, 0, 2],
    [1, 1, 0],
    [1, 0, 1],
    [0, 1, 1],
  ];
  let comparisons = 0;
  for (const severity of [0, 1, 2]) {
    for (let demandPercent = 0; demandPercent <= 150; demandPercent++) {
      for (const a of plans)
        for (const b of plans) {
          const run = comparePlans({ severity, demandPercent }, a, b);
          for (const side of ["a", "b"]) {
            const plan = side === "a" ? a : b;
            const demand = [0, 0, 0],
              available = [0, 0, 0],
              fulfilled = [0, 0, 0];
            for (const [t, frame] of run.frames.entries()) {
              const s = severity * [0, 1, 2, 3, 2, 1][t];
              const raw = [7 + 2 * s, 3 + s, 2 + s];
              const fixed = s < 2 ? [4, 3, 2] : [3, 3, 1];
              for (const [i, row] of frame.districts.entries()) {
                const requests = Math.floor(
                  (raw[i] * demandPercent + 50) / 100,
                );
                const cap = fixed[i] + 4 * plan[i];
                const missed = Math.max(0, requests - cap);
                const spare = Math.max(0, cap - requests);
                assert.equal(row.requested, requests);
                assert.equal(row[side].capacity, cap);
                assert.equal(row[side].served, requests - missed);
                assert.equal(row[side].unmet, missed);
                assert.equal(row[side].idle, spare);
                demand[i] += requests;
                available[i] += cap;
                fulfilled[i] += cap - spare;
              }
            }
            const total = run.totals[side];
            const sum = (values) => values.reduce((x, y) => x + y);
            assert.equal(total.served, sum(fulfilled));
            assert.equal(total.capacity, sum(available));
            assert.equal(total.requested, sum(demand));
            assert.equal(total.utilisation, sum(fulfilled) / sum(available));
            assert.equal(
              total.coverage,
              sum(demand) ? sum(fulfilled) / sum(demand) : null,
            );
            const rates = fulfilled.flatMap((n, i) =>
              demand[i] ? [n / demand[i]] : [],
            );
            assert.equal(total.floor, rates.length ? Math.min(...rates) : null);
          }
          comparisons++;
        }
    }
  }
  assert.equal(comparisons, 16308);
});
