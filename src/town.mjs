// Fixed art coordinates. The three centre windows read the selected engine frame.
const width = 600;
const height = 278;
export const centres = [
  { x: 169, y: 157, labelY: 94 },
  { x: 340, y: 224, labelY: 168 },
  { x: 447, y: 111, labelY: 65 },
];

function polygon(ctx, colour, points) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

function noise(index) {
  const value = Math.sin(index * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function pine(ctx, x, y, size) {
  polygon(ctx, "#89a7a4", [
    [x, y],
    [x + size * 0.7, y - 2],
    [x + 4, y - 6],
  ]);
  ctx.fillStyle = "#5f685d";
  ctx.fillRect(x - 1, y - size * 0.25, 2, size * 0.25);
  for (let k = 0; k < 3; k++) {
    const w = size * (0.32 - 0.065 * k),
      base = y - size * (0.13 + 0.2 * k),
      top = y - size * (0.68 + 0.17 * k);
    polygon(ctx, "#395d5f", [
      [x - w, base],
      [x, top],
      [x + w, base + 1],
      [x + 2, base + 4],
    ]);
    polygon(ctx, "#c2d7cd", [
      [x - w * 0.82, base - 3],
      [x, top],
      [x + w * 0.48, base - 7],
      [x + 1, base - 9],
    ]);
  }
}

function house(ctx, x, y, size, state, variant = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  const p = (colour, points) => polygon(ctx, colour, points);
  p("#9bafac", [
    [-20, -8],
    [13, 3],
    [39, -5],
    [7, -14],
  ]);
  if (state?.occupied) {
    const glow = ctx.createRadialGradient(-6, -8, 0, -6, -8, 31);
    glow.addColorStop(0, "#ffcf7ab0");
    glow.addColorStop(1, "#ffcf7a00");
    ctx.fillStyle = glow;
    ctx.fillRect(-40, -39, 70, 66);
  }
  p(variant % 2 ? "#83918a" : "#977e6c", [
    [-21, -24],
    [3, -15],
    [3, 0],
    [-21, -9],
  ]);
  p("#637675", [
    [3, -15],
    [24, -25],
    [24, -10],
    [3, 0],
  ]);
  p("#83908a", [
    [3, -15],
    [13, -34],
    [24, -25],
  ]);
  p("#a4b9b8", [
    [-24, -23],
    [-13, -43],
    [14, -33],
    [3, -13],
  ]);
  p("#f5f4e3", [
    [-14, -43],
    [-2, -34],
    [26, -24],
    [14, -34],
  ]);
  p("#dce8df", [
    [-24, -24],
    [-14, -43],
    [14, -34],
    [3, -15],
  ]);
  p("#72908c", [
    [-10, -38],
    [-10, -48],
    [-6, -49],
    [-6, -37],
  ]);
  p("#e5e9d8", [
    [-12, -48],
    [-8, -50],
    [-4, -48],
    [-8, -46],
  ]);
  if (state && variant === 0) {
    p("#766e67", [
      [-17, -36],
      [-17, -58],
      [-11, -60],
      [-11, -35],
    ]);
    p("#d3dcd4", [
      [-19, -59],
      [-13, -62],
      [-9, -60],
      [-15, -57],
    ]);
  }
  if (state && variant === 1) {
    p("#899e9a", [
      [8, -35],
      [8, -45],
      [16, -48],
      [16, -36],
    ]);
    p("#d9e6de", [
      [5, -45],
      [12, -53],
      [19, -48],
      [13, -44],
    ]);
  }
  if (state && variant === 2) {
    p("#8ca29f", [
      [-5, -38],
      [-5, -56],
      [3, -58],
      [3, -36],
    ]);
    p("#cfdbd6", [
      [-8, -55],
      [-2, -67],
      [6, -58],
      [-1, -54],
    ]);
  }
  if (state) {
    // At most twelve places fit on the front wall in this fixture.
    for (let i = 0; i < state.capacity; i++) {
      const col = i % 6,
        row = Math.floor(i / 6);
      const wx = -19 + col * 3.5,
        wy = -22 + col * 1.35 + row * 5;
      p(
        i < state.occupied - state.arrivals
          ? "#ffcd76"
          : i < state.occupied
            ? "#8fffea"
            : "#263e51",
        [
          [wx, wy],
          [wx + 2.6, wy + 1],
          [wx + 2.6, wy + 4.4],
          [wx, wy + 3.4],
        ],
      );
    }
  } else {
    p("#506768", [
      [-13, -17],
      [-9, -15.5],
      [-9, -11],
      [-13, -12.5],
    ]);
  }
  p("#465c5a", [
    [10, -11],
    [15, -13],
    [15, -5],
    [10, -3],
  ]);
  ctx.restore();
}

function landscape(ctx) {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#122336");
  gradient.addColorStop(0.4, "#4a6f86");
  gradient.addColorStop(1, "#b2c7c7");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  // Faint aurora and stars sit behind the ridges and do not encode demand.
  ctx.save();
  for (let band = 0; band < 34; band++) {
    ctx.strokeStyle =
      "rgba(102,208,186," + (0.015 + 0.045 * (1 - band / 34)) + ")";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, -4 + band * 0.5);
    ctx.bezierCurveTo(
      100,
      47 + band * 0.55,
      160,
      -20 + band * 0.8,
      285,
      4 + band * 0.55,
    );
    ctx.bezierCurveTo(
      398,
      28 + band * 0.45,
      477,
      -16 + band * 0.4,
      612,
      -10 + band * 0.55,
    );
    ctx.stroke();
  }
  for (let star = 0; star < 85; star++) {
    ctx.fillStyle = star % 4 ? "#f5edce70" : "#f5edcebb";
    ctx.fillRect(noise(star + 31) * 600, noise(star + 33) * 58, 1.1, 1.1);
  }
  ctx.restore();
  const halo = ctx.createRadialGradient(330, 19, 1, 330, 19, 57);
  halo.addColorStop(0, "#eadab9c0");
  halo.addColorStop(1, "#f4d5a500");
  ctx.fillStyle = halo;
  ctx.fillRect(268, 0, 124, 80);
  ctx.fillStyle = "#ede6c9";
  ctx.beginPath();
  ctx.arc(330, 17, 7, 0, Math.PI * 2);
  ctx.fill();
  for (let ridge = 0; ridge < 4; ridge++) {
    const points = [[-30, 100]];
    for (let i = -1; i <= 21; i++)
      points.push([
        i * 32,
        35 +
          ridge * 13 +
          16 * Math.sin(i * 0.65 + ridge * 3) +
          noise(i + ridge) * 12,
      ]);
    points.push([660, height], [-30, height]);
    polygon(ctx, ["#3b526c", "#596e82", "#78939d", "#9eb8c1"][ridge], points);
  }
  const shade = ctx.createLinearGradient(0, 104, 0, 278);
  shade.addColorStop(0, "#c9dacd00");
  shade.addColorStop(1, "#b6cbd599");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 104, width, height - 104);
  // Frozen river, with a bright bank below the settlement.
  const river = new Path2D(
    "M -20 65 Q 130 81 249 134 T 443 205 Q 522 215 626 263 L 626 293 Q 522 243 434 234 Q 328 215 228 154 Q 127 96 -20 78 Z",
  );
  ctx.fillStyle = "#51798e";
  ctx.fill(river);
  ctx.strokeStyle = "#f1f3df";
  ctx.lineWidth = 3;
  ctx.stroke(river);
  ctx.save();
  ctx.clip(river);
  for (let ice = 0; ice < 210; ice++) {
    const x = noise(ice + 13) * 600,
      y = noise(ice + 47) * 278;
    ctx.fillStyle = ice % 3 ? "#d0e4e575" : "#38556845";
    ctx.fillRect(x, y, 5 + noise(ice + 22) * 24, 0.85);
  }
  ctx.restore();
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = i % 3 ? "#f5f5e080" : "#819e9236";
    ctx.fillRect(
      noise(i) * 600,
      60 + noise(i + 900) * 220,
      1 + noise(i + 600) * 4,
      1,
    );
  }
  // Road and bridge share a continuous alignment.
  for (const [colour, stroke] of [
    ["#b4c3b9", 11],
    ["#f0eddd", 7],
  ]) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = stroke;
    ctx.stroke(
      new Path2D(
        "M -12 186 Q 101 166 171 169 Q 221 162 251 154 L 288 138 Q 357 108 452 119 T 619 99 M 108 286 Q 188 214 270 226 T 418 215",
      ),
    );
  }
  polygon(ctx, "#665f53", [
    [241, 156],
    [277, 140],
    [285, 144],
    [248, 162],
  ]);
  polygon(ctx, "#d4c8ae", [
    [239, 152],
    [277, 136],
    [286, 141],
    [247, 158],
  ]);
  for (let i = 0; i < 6; i++)
    polygon(ctx, "#9f9887", [
      [243 + i * 6, 151 - i * 2.6],
      [244 + i * 6, 150 - i * 2.6],
      [251 + i * 6, 155 - i * 2.6],
      [250 + i * 6, 156 - i * 2.6],
    ]);
}

const scenery = [];
for (const [x, y, spread, amount] of [
  [48, 100, 47, 38],
  [560, 83, 56, 48],
  [347, 71, 42, 19],
  [63, 236, 48, 31],
  [518, 223, 56, 26],
  [199, 268, 38, 12],
]) {
  for (let i = 0; i < amount; i++) {
    const key = x + i;
    scenery.push({
      x: x + (noise(key) - 0.5) * spread * 2,
      y: y + (noise(key + 140) - 0.5) * spread * 0.65,
      tree: 14 + noise(key + 420) * 25,
    });
  }
}
for (const [x, y, s] of [
  [93, 151, 0.56],
  [126, 134, 0.61],
  [110, 182, 0.68],
  [181, 192, 0.65],
  [215, 178, 0.57],
  [229, 208, 0.61],
  [295, 201, 0.68],
  [294, 250, 0.73],
  [391, 223, 0.68],
  [389, 248, 0.81],
  [364, 126, 0.64],
  [396, 105, 0.57],
  [489, 132, 0.73],
  [514, 111, 0.53],
  [424, 146, 0.6],
  [82, 206, 0.48],
]) {
  scenery.push({ x, y, house: s });
}
centres.forEach(({ x, y }, i) => scenery.push({ x, y, centre: i }));
scenery.sort((a, b) => a.y - b.y);
// A solid path, arrow and a small lit shuttle mark an actual completed trip.
function drawTrip(ctx) {
  const road = new Path2D(
    "M 170 160 L 171 169 Q 221 162 251 154 L 288 138 Q 357 108 443 119",
  );
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = "#173949";
  ctx.lineWidth = 7;
  ctx.stroke(road);
  ctx.strokeStyle = "#8fffea";
  ctx.lineWidth = 3;
  ctx.stroke(road);
  polygon(ctx, "#173949", [
    [432, 110],
    [451, 119],
    [432, 127],
  ]);
  polygon(ctx, "#8fffea", [
    [435, 114],
    [445, 119],
    [435, 123],
  ]);
  ctx.translate(272, 145);
  ctx.rotate(-0.42);
  polygon(ctx, "#f9df945c", [
    [8, -2],
    [27, -5],
    [27, 2],
    [8, 0],
  ]);
  ctx.fillStyle = "#193c4b";
  ctx.fillRect(-10, -8, 20, 10);
  ctx.fillStyle = "#f5c773";
  ctx.fillRect(-9, -7, 18, 6);
  ctx.fillStyle = "#275064";
  ctx.fillRect(-6, -6, 5, 3);
  ctx.fillRect(2, -6, 5, 3);
  ctx.restore();
}

// Paint fixed scenery once in depth order. The three centres are inserted
// between layers so their windows respond to the model without redrawing trees.
function sceneryLayer() {
  const canvas = document.createElement("canvas");
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);
  return ctx;
}

function prepareScenery() {
  let ctx = sceneryLayer();
  landscape(ctx);
  const layers = [];
  for (const item of scenery) {
    if (item.tree) pine(ctx, item.x, item.y, item.tree);
    else if (item.house)
      house(ctx, item.x, item.y, item.house, null, Math.round(item.x));
    else {
      layers.push({ image: ctx.canvas, centre: item.centre });
      ctx = sceneryLayer();
    }
  }
  layers.push({ image: ctx.canvas });
  return layers;
}

let layers;
export function drawTown(canvas, frame, side) {
  layers ??= prepareScenery();
  const ctx = canvas.getContext("2d");
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  for (const { image, centre } of layers) {
    ctx.drawImage(image, 0, 0, width, height);
    if (centre !== undefined) {
      const { x, y } = centres[centre];
      house(
        ctx,
        x,
        y,
        centre === 0 ? 1.35 : 1.12,
        frame.districts[centre][side],
        centre,
      );
    }
  }
  if (frame.districts[0][side].departures) drawTrip(ctx);
  for (let i = 0; i < frame.intensity * 22; i++) {
    const x = noise(i + 75) * width,
      y = noise(i + 2600) * height;
    ctx.fillStyle = "#ffffffad";
    ctx.fillRect(x, y, 1.2, 2.1);
  }
}
