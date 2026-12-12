import { comparePlans, DISTRICTS, ROOMS } from "./model.mjs";
import { setupPlacements } from "./placements.mjs";
import { centres, drawTown } from "./town.mjs";

const $ = (selector) => document.querySelector(selector);
const sides = ["a", "b"];
const initial = () => comparePlans({}, [2, 0, 0], [1, 0, 1]);
let experiment = initial();
let localReference = experiment;
let index = 2;
let selected = DISTRICTS.indexOf("High Fell");
let timer = null;
const percent = (value) =>
  value === null ? "n/a" : (100 * value).toFixed(1) + "%";
const announce = (message) => {
  $("#status").textContent = message;
};

function options(select, choices) {
  choices.forEach((value, i) => select.add(new Option(value, String(i))));
}

function selectDistrict(i) {
  selected = i;
  $("#district").selectedIndex = i;
  render();
}

function createView(side) {
  const view = document.createElement("article");
  view.className = "view";
  view.id = "view-" + side;
  view.innerHTML =
    '<div class="view-head"><span class="plan-id"></span><h3></h3><span class="map-hour"></span></div><div class="scene"><canvas width="1200" height="556" aria-hidden="true"></canvas><div class="seat-lens"><strong></strong><span class="seats" aria-hidden="true"></span></div></div><div class="route-note"></div><div class="view-foot"><span class="served"></span><span class="idle"></span></div>';
  view.querySelector(".plan-id").textContent = "PLAN " + side.toUpperCase();
  centres.forEach(({ x, labelY }, i) => {
    const pin = document.createElement("button");
    pin.className = "pin";
    pin.style.left = (100 * x) / 600 + "%";
    pin.style.top = `max(36px, ${(100 * labelY) / 278}%)`;
    pin.textContent = DISTRICTS[i];
    pin.append(document.createElement("span"));
    pin.setAttribute(
      "aria-label",
      "Inspect " + DISTRICTS[i] + " in plan " + side.toUpperCase(),
    );
    pin.onclick = () => {
      selectDistrict(i);
      announce($("#reason").textContent);
    };
    view.querySelector(".scene").append(pin);
  });
  $("#views").append(view);
}

function placement(counts) {
  return counts
    .flatMap((n, i) => (n ? [DISTRICTS[i] + (n > 1 ? " × " + n : "")] : []))
    .join(" + ");
}

function roomDescription(plan) {
  const full = plan.indexOf(ROOMS);
  if (full !== -1) return "puts both rooms in " + DISTRICTS[full];
  return (
    "splits the rooms between " +
    DISTRICTS.filter((_, i) => plan[i]).join(" and ")
  );
}

function fillTable(selector, rows) {
  const table = $(selector + " tbody");
  table.replaceChildren();
  rows.forEach(([label, ...values]) => {
    const row = table.insertRow();
    const header = document.createElement("th");
    header.scope = "row";
    header.textContent = label;
    row.append(header);
    values.forEach((value) => {
      row.insertCell().textContent = value;
    });
  });
}

function render() {
  $("#intro-copy").textContent =
    "Two warming rooms, one fictional snowstorm. Plan A " +
    roomDescription(experiment.plans.a) +
    ". Plan B " +
    roomDescription(experiment.plans.b) +
    ".";
  const frame = experiment.frames[index];
  const row = frame.districts[selected];
  $("#hour").textContent = "Hour " + frame.hour;
  $("#conditions").textContent =
    "Intensity " +
    frame.intensity +
    " · Demand " +
    experiment.settings.demandPercent +
    "%";
  $("#seek").value = frame.hour;
  $("#seek").setAttribute(
    "aria-valuetext",
    "Hour " + frame.hour + " of " + experiment.frames.length,
  );
  const shared = experiment.settings.access === "shared";
  $("#rule-description").textContent = shared
    ? "Both plans allow up to one trip per hour from Millbank to a spare High Fell seat. Local residents have first choice."
    : "Open the route to let one Millbank resident use a spare High Fell seat each hour. Local requests get first choice.";
  const served = {};
  for (const side of sides) {
    const view = $("#view-" + side);
    view.querySelector("h3").textContent = placement(experiment.plans[side]);
    view.querySelector(".map-hour").textContent = "Hour " + frame.hour;
    drawTown(view.querySelector("canvas"), frame, side);
    view.querySelectorAll(".pin").forEach((pin, i) => {
      pin.setAttribute("aria-pressed", i === selected);
      const site = frame.districts[i][side];
      const occupancy =
        i === selected ? site.occupied + "/" + site.capacity + " used" : "";
      const travel = site.departures
        ? "1 trip out"
        : site.arrivals
          ? "1 visitor in"
          : "";
      pin.querySelector("span").textContent = [occupancy, travel]
        .filter(Boolean)
        .join(" · ");
    });
    const inspected = row[side];
    const lens = view.querySelector(".seat-lens");
    lens.querySelector("strong").textContent = row.name + " seats";
    const seats = lens.querySelector(".seats");
    seats.replaceChildren();
    for (let seat = 0; seat < inspected.capacity; seat++) {
      const mark = document.createElement("i");
      mark.className =
        seat >= inspected.occupied
          ? "vacant"
          : seat >= inspected.occupied - inspected.arrivals
            ? "visitor"
            : "local";
      seats.append(mark);
    }
    lens.setAttribute(
      "aria-label",
      `${row.name}: ${inspected.occupied} occupied, including ${inspected.arrivals} visiting; ${inspected.idle} empty.`,
    );
    lens.setAttribute("role", "img");
    served[side] = frame.districts.reduce((sum, d) => sum + d[side].served, 0);
    const idle = frame.districts.reduce((sum, d) => sum + d[side].idle, 0);
    view.querySelector(".served").textContent =
      served[side] + " served · hour " + frame.hour;
    view.querySelector(".idle").textContent = idle + " idle";
    const origin = frame.districts[0][side];
    const destination = frame.districts[2][side];
    const route = view.querySelector(".route-note");
    route.dataset.active = String(origin.departures > 0);
    if (origin.departures) {
      route.textContent =
        "Millbank → High Fell · 1 trip. Spare seats: " +
        (destination.idle + destination.arrivals) +
        " → " +
        destination.idle +
        ".";
    } else if (shared) {
      route.textContent = origin.unmet
        ? "No trip · High Fell has no spare seat."
        : "No trip · Millbank’s local seats meet its demand.";
    } else {
      route.textContent =
        "Local only · " +
        origin.unmet +
        " unmet in Millbank, " +
        destination.idle +
        " spare in High Fell.";
    }
  }
  $("#reason").textContent =
    `${row.name} has ${row.requested} requests this hour. Under Plan B, ${row.b.served} are met. Its centre uses ${row.b.occupied} of ${row.b.capacity} seats.` +
    (row.b.departures
      ? " One resident takes a seat in High Fell."
      : row.b.arrivals
        ? " One seat goes to a visitor from Millbank."
        : "");
  const changes = frame.districts.map((d) => {
    const change = d.b.served - d.a.served;
    return d.name + " " + (change > 0 ? "+" : "") + change;
  });
  $("#net").textContent =
    "Change from A to B across town (" +
    (served.b - served.a) +
    " served). " +
    changes.join(", ") +
    ".";
  fillTable("#district-table", [
    ["Home requests", row.requested, row.requested],
    ...[
      ["Centre seats", "capacity"],
      ["Home requests met", "served"],
      ["Seats occupied here", "occupied"],
      ["Spare seats", "idle"],
      ["Unmet home requests", "unmet"],
      ["Trips out", "departures"],
      ["Visitors in", "arrivals"],
    ].map(([label, key]) => [label, row.a[key], row.b[key]]),
  ]);
  const totals = sides.map((side) => experiment.totals[side]);
  fillTable("#summary", [
    ["Requests served", ...totals.map((t) => t.served + " / " + t.requested)],
    ["Town coverage", ...totals.map((t) => percent(t.coverage))],
    ["Capacity used", ...totals.map((t) => percent(t.utilisation))],
    ["Lowest district coverage", ...totals.map((t) => percent(t.floor))],
    [
      "Least-served district",
      ...totals.map((t) => t.leastServed.join(", ") || "No requests"),
    ],
  ]);
  const [a, b] = totals;
  fillTable("#at-a-glance", [
    ["Requests met", ...totals.map((t) => t.served + " / " + t.requested)],
    ["Lowest coverage", ...totals.map((t) => percent(t.floor))],
  ]);
  const difference = b.served - a.served;
  const serviceWinner = difference > 0 ? "B" : "A";
  const fairWinner = b.floor > a.floor ? "B" : "A";
  let finding;
  if (a.floor === null) finding = "No requests this storm.";
  else if (!difference && a.floor === b.floor)
    finding = "Both plans tie on service and lowest coverage.";
  else if (!difference)
    finding = `The plans serve the same total. Plan ${fairWinner} has higher lowest coverage.`;
  else {
    const n = Math.abs(difference);
    finding = `${serviceWinner} meets ${n} more request${n === 1 ? "" : "s"}`;
    if (a.floor === b.floor) finding += " with the same lowest coverage.";
    else if (serviceWinner === fairWinner)
      finding += " and has better coverage in its least-served district.";
    else
      finding += `. ${fairWinner} does better for its least-served district.`;
  }
  $("#finding").textContent = finding;
  const gain = (t) =>
    t === 0
      ? "no extra requests"
      : t + (t === 1 ? " extra request" : " extra requests");
  const referenceFloor = localReference.totals.b.floor;
  const floorChange =
    b.floor === null
      ? ""
      : b.floor === referenceFloor
        ? ` B’s lowest coverage stays at ${percent(b.floor)}.`
        : ` B’s lowest coverage changes from ${percent(referenceFloor)} to ${percent(b.floor)}.`;
  $("#rule-effect").textContent = shared
    ? `Opening the route lets the town meet ${gain(a.served - localReference.totals.a.served)} in A and ${gain(b.served - localReference.totals.b.served)} in B.` +
      floorChange + (experiment.settings.demandPercent === 100 ? " Try High demand with the route open." : "")
    : "Start with requests met. Then compare the share met in each plan’s least-served district.";
  renderFrontier(experiment.settings, experiment.plans);
  $("#play").textContent =
    timer !== null
      ? "Pause"
      : index === experiment.frames.length - 1
        ? "Replay storm"
        : "Play storm";
}

function replaceRun(settings, plans, atHour = index) {
  pause();
  experiment = comparePlans(settings, plans.a, plans.b);
  localReference =
    settings.access === "shared"
      ? comparePlans({ ...settings, access: "local" }, plans.a, plans.b)
      : experiment;
  index = atHour;
  $("#access input[value=" + experiment.settings.access + "]").checked = true;
  const quick = $("#quick-demand");
  quick.querySelector("[data-custom]")?.remove();
  const demand = String(experiment.settings.demandPercent);
  if (![...quick.options].some((option) => option.value === demand)) {
    const custom = new Option("Custom · " + demand + "%", demand);
    custom.dataset.custom = "";
    quick.add(custom);
  }
  quick.value = demand;
  render();
}

const renderFrontier = setupPlacements({
  placement,
  percent,
  applyPlan(side, plan) {
    replaceRun(experiment.settings, { ...experiment.plans, [side]: plan });
    announce(
      "Applied " +
        placement(plan) +
        " to plan " +
        side.toUpperCase() +
        ". " +
        $("#finding").textContent,
    );
  },
});
$("#placements").ontoggle = () =>
  renderFrontier(experiment.settings, experiment.plans);
$("#map-choice").onchange = (e) => {
  $("#views").dataset.map = e.target.value;
};
$("#access").onchange = (e) => {
  replaceRun(
    { ...experiment.settings, access: e.target.value },
    experiment.plans,
  );
  announce(
    $("#rule-description").textContent + " " + $("#finding").textContent,
  );
};
$("#quick-demand").onchange = (e) => {
  const demandPercent = Number(e.target.value);
  replaceRun({ ...experiment.settings, demandPercent }, experiment.plans);
  announce(
    "Demand changed to " + demandPercent + "%. " + $("#finding").textContent,
  );
};
document.querySelector('nav a[href="#method"]').onclick = () => {
  $("#method").open = true;
};
$("#restore").onclick = () => {
  const example = initial();
  selected = DISTRICTS.indexOf("High Fell");
  $("#district").selectedIndex = selected;
  $("#map-choice input[value=b]").checked = true;
  $("#views").dataset.map = "b";
  $("#placements").open = false;
  $("#settings").hidden = true;
  $("#configure").setAttribute("aria-expanded", false);
  replaceRun(example.settings, example.plans, 2);
  announce(
    "Original example restored. Local access, standard demand, hour three.",
  );
};

function pause() {
  clearInterval(timer);
  timer = null;
}
$("#play").onclick = () => {
  if (timer !== null) pause();
  else {
    if (index === experiment.frames.length - 1) index = 0;
    timer = setInterval(() => {
      index++;
      if (index === experiment.frames.length - 1) pause();
      render();
    }, 1500);
  }
  render();
};
$("#seek").oninput = (event) => {
  pause();
  index = Number(event.target.value) - 1;
  render();
};
$("#reset").onclick = () => {
  pause();
  const { settings, plans } = experiment;
  experiment = comparePlans(settings, plans.a, plans.b);
  index = 0;
  render();
  announce("Experiment restarted at hour one with the same settings.");
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    pause();
    render();
  }
});

function roomSelects(side) {
  const fieldset = document.createElement("fieldset");
  fieldset.innerHTML = "<legend>Plan " + side.toUpperCase() + "</legend>";
  for (let room = 0; room < ROOMS; room++) {
    const label = document.createElement("label");
    label.textContent = "Room " + (room + 1);
    const select = document.createElement("select");
    select.name = side + room;
    options(select, DISTRICTS);
    label.append(select);
    fieldset.append(label);
  }
  $("#fields").append(fieldset);
}
function loadForm(model) {
  const fields = $("#settings").elements;
  for (const side of sides) {
    const locations = model.plans[side].flatMap((n, i) => Array(n).fill(i));
    locations.forEach((location, i) => {
      fields[side + i].value = location;
    });
  }
  fields.severity.value = model.settings.severity;
  fields.demand.value = model.settings.demandPercent;
}
function toggleForm(open) {
  $("#settings").hidden = !open;
  $("#configure").setAttribute("aria-expanded", open);
  if (open) {
    pause();
    render();
    loadForm(experiment);
    $("#settings").elements.a0.focus();
  } else $("#configure").focus();
}
$("#configure").onclick = () => toggleForm($("#settings").hidden);
$("#cancel").onclick = () => toggleForm(false);
$("#settings").onsubmit = (event) => {
  event.preventDefault();
  const fields = event.target.elements;
  const plans = sides.map((side) => {
    const counts = DISTRICTS.map(() => 0);
    for (let i = 0; i < ROOMS; i++) counts[Number(fields[side + i].value)]++;
    return counts;
  });
  try {
    replaceRun(
      {
        access: experiment.settings.access,
        severity: Number(fields.severity.value),
        demandPercent: fields.demand.valueAsNumber,
      },
      { a: plans[0], b: plans[1] },
      0,
    );
    toggleForm(false);
    announce("Both plans updated at hour one.");
  } catch (error) {
    $("#form-error").textContent = error.message;
  }
};

options($("#district"), DISTRICTS);
$("#district").onchange = (e) => selectDistrict(e.target.selectedIndex);
sides.forEach(createView);
sides.forEach(roomSelects);
$("#fields").insertAdjacentHTML(
  "beforeend",
  '<fieldset><legend>Shared conditions</legend><label>Severity<select name="severity"><option value="0">Calm</option><option value="1">Standard</option><option value="2">Severe</option></select></label><label>Demand (%)<input type="number" name="demand" min="0" max="150" step="1" required></label></fieldset>',
);
$("#cancel").insertAdjacentHTML(
  "afterend",
  ' <button type="button" id="example">Fill with original room and weather settings</button><span id="form-error" role="alert"></span>',
);
$("#example").onclick = () => loadForm(initial());
$("#seek").max = experiment.frames.length;
for (const frame of experiment.frames) {
  const tick = document.createElement("span");
  tick.textContent = frame.hour;
  $(".ticks").append(tick);
}
selectDistrict(selected);
