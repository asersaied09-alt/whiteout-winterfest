import { placementFrontier } from "./model.mjs";

// The picker and table expose every allocation, including coincident points.
export function setupPlacements({ placement, percent, applyPlan }) {
  const panel = document.querySelector("#placements");
  const plot = panel.querySelector("#plot");
  const picker = panel.querySelector("#candidate");
  const body = panel.querySelector("tbody");
  const detail = panel.querySelector("#point-detail");
  let rows = [];
  let previousSettings;
  let activePlans;

  function showAssignment() {
    const current = rows[picker.selectedIndex].plan.join(",");
    const sides = ["a", "b"].filter(
      (side) => activePlans[side].join(",") === current,
    );
    panel.querySelector("#assignment").textContent = sides.length
      ? "In use by " +
        sides.map((side) => "Plan " + side.toUpperCase()).join(" and ") +
        "."
      : "Available for either plan.";
  }

  function inspect(index) {
    picker.selectedIndex = index;
    const row = rows[index];
    detail.textContent =
      placement(row.plan) +
      " uses " +
      percent(row.utilisation) +
      " of capacity. " +
      (row.floor === null
        ? "Lowest coverage is undefined because no requests were made."
        : "Lowest coverage is " +
          percent(row.floor) +
          ". " +
          (row.frontier
            ? "On the frontier."
            : "Another placement matches or improves both measures and improves at least one."));
    [...body.rows].forEach((tr, i) =>
      tr.classList.toggle("inspected", i === index),
    );
    showAssignment();
    for (const point of plot.querySelectorAll("button")) {
      point.setAttribute(
        "aria-pressed",
        point.dataset.indices.split(",").includes(String(index)),
      );
    }
  }

  function build(settings, plans) {
    activePlans = plans;
    const key = JSON.stringify(settings);
    if (!panel.open) return;
    if (key === previousSettings) {
      showAssignment();
      return;
    }
    previousSettings = key;
    const index = Math.max(0, picker.selectedIndex);
    rows = placementFrontier(settings);
    const groups = new Map();
    body.replaceChildren();
    picker.replaceChildren();
    plot.replaceChildren();
    rows.forEach((row, i) => {
      picker.add(new Option(placement(row.plan), String(i)));
      const tr = body.insertRow();
      const th = document.createElement("th");
      th.scope = "row";
      th.textContent = placement(row.plan);
      tr.append(th);
      for (const value of [
        percent(row.utilisation),
        percent(row.floor),
        row.frontier === null ? "n/a" : row.frontier ? "Yes" : "No",
      ]) {
        tr.insertCell().textContent = value;
      }
      if (row.floor === null) return;
      const coords = [row.utilisation, row.floor].join(",");
      if (!groups.has(coords)) groups.set(coords, []);
      groups.get(coords).push(i);
    });

    for (const indices of groups.values()) {
      const row = rows[indices[0]];
      const point = document.createElement("button");
      point.className = "point " + (row.frontier ? "leading" : "");
      point.dataset.indices = indices.join(",");
      point.style.left = row.utilisation * 100 + "%";
      point.style.bottom = row.floor * 100 + "%";
      const names = indices.map((i) => placement(rows[i].plan)).join(" / ");
      point.title =
        names +
        (indices.length > 1 ? " · select again to cycle tied placements" : "");
      point.setAttribute(
        "aria-label",
        point.title +
          ", capacity used " +
          percent(row.utilisation) +
          ", lowest coverage " +
          percent(row.floor),
      );
      point.textContent = indices.length > 1 ? String(indices.length) : "";
      point.onclick = () =>
        inspect(
          indices[(indices.indexOf(picker.selectedIndex) + 1) % indices.length],
        );
      plot.append(point);
    }
    plot.classList.toggle("empty", groups.size === 0);
    if (!groups.size) plot.textContent = "No requests · fairness is undefined";
    inspect(index);
  }

  picker.onchange = () => inspect(picker.selectedIndex);
  for (const side of ["a", "b"]) {
    panel.querySelector("#use-" + side).onclick = () =>
      applyPlan(side, rows[picker.selectedIndex].plan);
  }
  return build;
}
