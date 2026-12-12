# Warming-centre model

Version `warming-2` is a fictional teaching model. All district names, capacities, requests and weather effects are invented. The experiment asks how placing the same two rooms in different districts changes access during one storm.

## What goes into one run

| District in plan order | Baseline requests each hour | Extra requests per intensity level | Fixed places | Fixed places lost at intensity 2 or above |
| --- | ---: | ---: | ---: | ---: |
| Millbank | 7 | 2 | 4 | 1 |
| Quay | 3 | 1 | 3 | 0 |
| High Fell | 2 | 1 | 2 | 1 |

Two temporary rooms add four places each, in every hour. A placement is three nonnegative integers adding to two, one count per district in table order. Both rooms can go to the same district. Plans are fixed before the storm. All hours start with the listed capacity available again. A request is for one place for that hour. Six requests can represent the same fictional person across six hours.

The six hourly storm levels are `[0, 1, 2, 3, 2, 1]` times a severity of 0, 1 or 2. A shared whole-number demand setting of 0–150 percent scales requests. Defaults are severity 1 and demand 100 percent. For the teaching fixture, reaching intensity 2 takes a small part of two buildings out of use. Those places return as soon as intensity falls below 2. There is no random sampling or real forecast.

## Local allocation at a district in a single hour

```text
intensity = storm_level[hour] × severity
requested = round((baseline + exposure × intensity) × demand_percent / 100)
fixed_places = fixed - peak_loss if intensity ≥ 2, otherwise fixed
capacity = fixed_places + 4 × rooms_placed_here
served = min(requested, capacity)
unmet = requested - served
idle = capacity - served
```

Round positive half units up once per district per hour. Build the first three values once and give both plans those conditions. Only room placement differs. At the end of each hour the time window for that request closes. Unused places expire at the end of the hour. Under local access they can only serve local requests. A later hour can have a new request.

## How to read the measures

Totals sum place-hours across the six hours. Ratios divide totals before rounding for display.

| Measure | Calculation | What it tells a viewer |
| --- | --- | --- |
| Town coverage | Total served / total requested | The share of requested place-hours that the town supplied. High-demand districts have more weight. |
| Capacity utilisation (efficiency) | Total occupied / total available capacity | The share of available place-hours used. A full building can still leave many requests unmet. |
| Lowest district coverage (fairness measure) | For each district, divide its cumulative served by its cumulative requested. Take the smallest of these ratios. | How much of its demand the least-served district received. Give the district name as well as the percentage. Ties include every district at the floor. |

Zero requests give undefined coverage, displayed as `n/a`. Exclude a district with zero requests from the fairness calculation. If every district has zero requests, the floor is also undefined. Empty buildings with available places have zero utilisation. The fairness measure assigns equal consideration to districts at the minimum. Its value depends on how district boundaries are drawn. With a fixed room budget and equal town-wide capacity at each hour, the two plans' utilisation and town coverage rank in the same order when demand is positive. Showing two percentages does not create two independent benefits.

## Check one hour with a pencil

Set severity to 1 and demand to 100. Place A's rooms in Millbank and B's in Millbank and High Fell. In hour three, the storm intensity is 2. Millbank has `7 + 2 × 2 = 11` requests and `4 − 1 = 3` fixed places.

| District | Requests | A available | A served | B available | B served | Change served (B minus A) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Millbank | 11 | 11 | 11 | 7 | 7 | −4 |
| Quay | 5 | 3 | 3 | 3 | 3 | 0 |
| High Fell | 4 | 1 | 1 | 5 | 4 | +3 |
| Town | 20 | 15 | 15 | 15 | 14 | −1 |

Millbank could use all four places it loses. High Fell can use three of the four it gains. The fourth remains idle there. The model generates the town difference by adding those two changes.

Over six hours, district requests total 60, 27 and 21. A serves 58, 18 and 9. B serves 44, 18 and 21. A serves 85 requests out of 108 and B serves 83. A's least-served district is High Fell at 9/21. B's is Quay at 18/27. The identity of the limiting district changes with the allocation. As a control, turn severity down to zero at default demand. Both example plans can meet every request in that setting.

## Reading hour three with shared access

In Plan B, Millbank has 11 requests and seven local seats. High Fell has four requests and five local seats. After those four requests are met, one Millbank resident can travel. Millbank now has eight residents served and seven occupied seats. High Fell has four residents served and five occupied seats. The same person appears once in the home ledger and once in the building ledger. Adding the two ledgers together would count everyone twice.

## Implementation contract

`comparePlans(settings, planA, planB)` in `src/model.mjs` validates the inputs and creates a fresh experiment. The returned `modelVersion`, `settings` and `plans` identify the example. The chronological `frames` array has one entry per hour with an intensity and three district rows. Each row has shared `requested` and `fixedPlaces`, then an `a` and a `b` containing capacity, served, unmet and idle. Here `served` counts requests met for residents of the district. `occupied` counts seats used in its centre. Each row also reports `departures` and `arrivals`. The UI can subtract the two served counts to explain the difference. Full-run `totals` contains both plans' district sums and metrics. Repeating the inputs recreates the frames. A renderer may scrub through them without stepping or mutating model state. Unsupported settings or invalid allocations raise descriptive errors.

## Model boundaries for discussion

Local-only service makes one spare place matter. If people could move between districts instantly, the hour-three difference might disappear. Real access also depends on travel time, staffing, duration of need, opening hours and many other factors this fixture omits. It models neither individual vulnerability nor health outcomes. The floor is one definition of fairness chosen for discussion. It cannot establish how fairly actual people were treated.

## Testing the shared-access hypothesis

The project author retained local-only access as the baseline. The optional shared-access rule allows one direct trip per hour from Millbank to High Fell after both centres have served local requests. A trip takes place within the same hour, uses one idle destination place and covers one unmet origin request. Quay has no route in this experiment. Attribute coverage to the request's home district and utilisation to the building providing the place. For a district, occupied seats plus departures minus arrivals equals home requests met. Add occupied seats across buildings to calculate efficiency, or add home requests met across districts to calculate town coverage. Both sums count a traveller once.

The project author predicted that Plan B’s lowest district coverage would stay the same because Quay would still be least served. This is testable by comparing the floor, its district and the served counts by home district at the end of the storm.

The predicted extra service each hour equals the smallest of three numbers: unmet Millbank requests, idle High Fell places, and the one-trip limit. The current model supplies the first two numbers. The following is a hand calculation for Plan B under default conditions, checked against the shared-access engine.

| Hour | Unmet in Millbank | Idle in High Fell | Predicted trips |
| ---: | ---: | ---: | ---: |
| 1 | 0 | 4 | 0 |
| 2 | 1 | 3 | 1 |
| 3 | 4 | 1 | 1 |
| 4 | 6 | 0 | 0 |
| 5 | 4 | 1 | 1 |
| 6 | 1 | 3 | 1 |

Under this assumption, B would serve 87 of 108 and use 87/96 available places. Its home-district totals would be 48, 18 and 21. Quay would still determine the floor at 18/27. Plan A would gain zero trips because High Fell has no idle place when Millbank has unmet demand. The ranking by efficiency would reverse while the floors hold steady. With zero demand both plans would still serve zero. Under this local-first rule, serving an extra request can only increase town utilisation and can only maintain or improve each home district's coverage.
