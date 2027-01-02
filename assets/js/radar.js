const radarPaint = {
  rain: [[1, "#8FBF2A"], [2, "#62A81E"], [3, "#2F8C16"], [4, "#166E10"], [5.3, "#0E560C"], [6.1, "#D2A81C"], [7, "#FFC800"], [8.5, "#FF8A00"], [10, "#F0240F"], [11.5, "#C40018"], [13, "#B3008C"]],
  snow: [[1, "#BADDF8"], [1.6, "#86C4F4"], [2.4, "#4A9DF2"], [3.4, "#2268EC"], [5, "#1B3FD0"], [7, "#2A1FA8"]],
  ice: [[1, "#F6C3DC"], [1.6, "#F093C2"], [2.4, "#E255A8"], [3.4, "#C02394"], [5, "#8E1580"]],
  mix: [[1, "#DABDF5"], [1.6, "#BE8EEE"], [2.4, "#9B58E4"], [3.4, "#7529D0"], [5, "#5212A6"]]
};
const radarKinds = ["rain", "snow", "ice", "mix"];
function radarHex(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substring(i, i + 2), 16); }); }

const radarInk = radarKinds.map(function (k) {
  let steps = radarPaint[k], ink = new Uint8ClampedArray(301 * 3);
  for (let n = 0; n <= 300; n++) {
    let v = n / 20, i = 0;
    while (i < steps.length - 2 && v > steps[i + 1][0]) i++;
    let part = Math.min(1, Math.max(0, (v - steps[i][0]) / (steps[i + 1][0] - steps[i][0]))), a = radarHex(steps[i][1]), b = radarHex(steps[i + 1][1]);
    for (let c = 0; c < 3; c++) ink[n * 3 + c] = a[c] + (b[c] - a[c]) * part;
  }
  return ink;
});

function radarScale(colours, from, to) { return colours.split(" ").map(function (c, i, all) { return [radarHex("#" + c), from + (to - from) * i / (all.length - 1)]; }); }
const radarRead = {
  radar: radarScale("97CBFF 6CBCFE 2CA7FE 0098FE 00C3BF 00E58C 00FA5D 00E533 00D411 00C300 00B000 009D00 008A00 007900 006600 559800 B4D200 FEFA00 FEE900 FED600 FEC500 FEB200 FE9F00 FE8E00 FE7B00 FE6800 FE4800 FE2200 FE0000 FE0139 FE0172 F6069D CF18B0 A92BC3 902AC3 7F19B2 6A049D 590085 460069 33004D", 1, 14),
  model: [["000078", 0.00], ["000094", 0.17], ["0000AE", 0.35], ["0000C9", 0.52], ["0000E7", 0.70], ["001AEC", 0.77], ["003AF1", 0.85], ["0059F7", 0.92], ["007EFD", 1.00], ["0598F8", 1.17], ["0BB7F2", 1.35], ["13DCEA", 1.52], ["19FCE4", 1.70], ["33FCCA", 1.77], ["53FCAA", 1.85], ["79FD84", 1.92], ["98FD65", 2.00], ["ADF850", 2.58], ["C7F236", 3.16], ["E0EB1D", 3.74], ["FDE400", 4.32], ["FDCA00", 4.57], ["FDA400", 4.82], ["FD8400", 5.12], ["FD6500", 5.55], ["F85000", 5.98], ["F33600", 6.57], ["ED1900", 7.12], ["E70000", 7.55], ["D10000", 8.16], ["B30000", 8.96], ["990000", 9.49], ["7F0000", 10.00]].map(function (c) { return [radarHex("#" + c[0]), c[1]]; }),
  radarKind: [["97FD9A", 0], ["00CB00", 0], ["008000", 0], ["FEC007", 0], ["7FE0EC", 1], ["47A5F1", 1], ["0000E0", 1], ["FFCCC9", 2], ["FE1E0D", 2], ["E0BDE6", 3], ["C36DD2", 3], ["9B27AF", 3]].map(function (c) { return [radarHex("#" + c[0]), c[1]]; }),
  modelKind: [["BCE7BE", 0], ["F9E176", 0], ["A6CEEE", 1], ["E97FD3", 2], ["F98824", 2], ["EE5E3E", 2]].map(function (c) { return [radarHex("#" + c[0]), c[1]]; })
};

const radarKnown = {};
function radarNumber(scale, smooth, r, g, b) {
  let known = radarKnown[scale] || (radarKnown[scale] = new Map()), name = r * 65536 + g * 256 + b, v = known.get(name);
  if (v !== undefined) return v;
  let list = radarRead[scale], best = 1e9;
  for (let i = 0; i < list.length - (smooth ? 1 : 0); i++) {
    let a = list[i][0], z = smooth ? list[i + 1][0] : a, d = [z[0] - a[0], z[1] - a[1], z[2] - a[2]], long = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
    let part = long ? Math.min(1, Math.max(0, ((r - a[0]) * d[0] + (g - a[1]) * d[1] + (b - a[2]) * d[2]) / long)) : 0;
    let off = (r - a[0] - d[0] * part) ** 2 + (g - a[1] - d[1] * part) ** 2 + (b - a[2] - d[2] * part) ** 2;
    if (off < best) { best = off; v = smooth ? list[i][1] + (list[i + 1][1] - list[i][1]) * part : list[i][1]; }
  }
  known.set(name, v);
  return v;
}

function radarSoft(field, w, h, reach, times) {
  let other = new Float32Array(field.length), many = reach * 2 + 1;
  for (let n = 0; n < times * 2; n++) {
    let across = n % 2 == 0, lines = across ? h : w, long = across ? w : h, step = across ? 1 : w, next = across ? w : 1;
    for (let l = 0; l < lines; l++) {
      let at = l * next, sum = 0;
      for (let i = -reach; i <= reach; i++) sum += field[at + Math.min(long - 1, Math.max(0, i)) * step];
      for (let i = 0; i < long; i++) {
        other[at + i * step] = sum / many;
        sum += field[at + Math.min(long - 1, i + reach + 1) * step] - field[at + Math.max(0, i - reach) * step];
      }
    }
    let t = field; field = other; other = t;
  }
  return field;
}

function radarGrow(field, w, h, k) {
  if (k == 1) return field;
  let W = w * k, H = h * k, out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    let fy = Math.min(h - 1.001, Math.max(0, (y + 0.5) / k - 0.5)), y0 = Math.floor(fy), py = fy - y0;
    for (let x = 0; x < W; x++) {
      let fx = Math.min(w - 1.001, Math.max(0, (x + 0.5) / k - 0.5)), x0 = Math.floor(fx), px = fx - x0, i = y0 * w + x0;
      out[y * W + x] = (field[i] * (1 - px) + field[i + 1] * px) * (1 - py) + (field[i + w] * (1 - px) + field[i + w + 1] * px) * py;
    }
  }
  return out;
}
function radarPicture(link) {
  return new Promise(function (good, bad) {
    let p = new Image();
    p.crossOrigin = "anonymous";
    p.onload = function () {
      let c = document.createElement("canvas");
      c.width = p.width;
      c.height = p.height;
      let pen = c.getContext("2d", { willReadFrequently: true });
      pen.drawImage(p, 0, 0);
      good(pen.getImageData(0, 0, c.width, c.height).data);
    };
    p.onerror = bad;
    p.src = link;
  });
}

function radarDraw(rate, kind, w, h, k, scale, cold) {
  let size = w * h, hard = new Float32Array(size), here = new Float32Array(size), part = radarKinds.map(function () { return null; });
  for (let i = 0, p = 0; i < size; i++, p += 4) {
    if (rate[p + 3] < 128) continue;
    let v = radarNumber(scale, true, rate[p], rate[p + 1], rate[p + 2]);
    if (v < 0.8) continue;
    hard[i] = v;
    here[i] = 1;
  }
  if (kind) for (let i = 0, p = 0; i < size; i++, p += 4) {
    if (kind[p + 3] < 128) continue;
    let n = radarNumber(scale + "Kind", false, kind[p], kind[p + 1], kind[p + 2]);
    (part[n] || (part[n] = new Float32Array(size)))[i] = 1;
  }
  hard = radarGrow(radarSoft(hard, w, h, 1, 2), w, h, k);
  here = radarGrow(radarSoft(here, w, h, 1, 2), w, h, k);

  part = part.map(function (f) { return f && radarGrow(radarSoft(f, w, h, 4, 2), w, h, k); });
  let d = new Uint8ClampedArray(here.length * 4);
  for (let i = 0, p = 0; i < here.length; i++, p += 4) {
    let seen = here[i];
    if (seen < 0.22) continue;
    let n = Math.min(300, Math.max(0, Math.round(hard[i] / seen * 20))) * 3, sum = 0, r = 0, g = 0, b = 0;
    for (let t = 0; t < 4; t++) {
      if (!part[t] || part[t][i] < 0.004) continue;
      let much = part[t][i] * part[t][i], ink = radarInk[t];
      sum += much;
      r += ink[n] * much;
      g += ink[n + 1] * much;
      b += ink[n + 2] * much;
    }
    if (!sum) { let ink = radarInk[cold ? 1 : 0]; sum = 1; r = ink[n]; g = ink[n + 1]; b = ink[n + 2]; }
    d[p] = r / sum;
    d[p + 1] = g / sum;
    d[p + 2] = b / sum;
    d[p + 3] = 255 * Math.min(1, (seen - 0.22) / 0.3);
  }
  return d;
}

let radarHelper = null, radarWaiting = {}, radarAsked = 0;
try {
  radarHelper = new Worker(URL.createObjectURL(new Blob(["const radarKinds = " + JSON.stringify(radarKinds) + ", radarRead = " + JSON.stringify(radarRead) + ", radarInk = " +
    JSON.stringify(radarInk.map(function (i) { return Array.from(i); })) + ", radarKnown = {};\n" + [radarNumber, radarSoft, radarGrow, radarDraw].join("\n") +
    "\nonmessage = function (m) { let dots = radarDraw(...m.data.what); postMessage({ n: m.data.n, dots: dots }, [dots.buffer]); };"])));
  radarHelper.onmessage = function (m) { radarWaiting[m.data.n].good(m.data.dots); delete radarWaiting[m.data.n]; };

  radarHelper.onerror = function () { radarHelper = null; for (let n in radarWaiting) radarWaiting[n].bad(); radarWaiting = {}; };
} catch (e) { radarHelper = null; }
function radarAsk(what) {
  if (!radarHelper) return radarDraw(...what);
  return new Promise(function (good, bad) {
    radarWaiting[++radarAsked] = { good: good, bad: bad };
    radarHelper.postMessage({ n: radarAsked, what: what }, [what[0], what[1]].filter(Boolean).map(function (b) { return b.buffer; }));
  });
}

function radarShot(item, kinds, layer, area, cold) {
  let paper = document.createElement("canvas"), shot = L.svgOverlay(paper, area, { opacity: 0 }), web = L.CRS.EPSG3857;
  let a = web.project(area.getSouthWest()), b = web.project(area.getNorthEast()), wide = map.getSize().x * 1.3, high = map.getSize().y * 1.3;

  let square = layer.square * 1000 / Math.cos(map.getCenter().lat * Math.PI / 180) / ((b.x - a.x) / wide), fine = Math.max(1.4, Math.sqrt(wide * high / 600000)), dot = Math.max(fine * 0.9, square * 0.8);
  let w = Math.round(wide / dot), h = Math.round(high / dot), k = Math.min(3, Math.max(1, Math.round(dot / fine))), same = kinds[0];
  for (let t of kinds) if (t.t <= item.t + 180000) same = t;
  Promise.all([item, same].map(function (i) { return i && radarPicture(mapLink(i, a, b, w, h)); })).then(function (got) {
    return radarAsk([got[0], got[1], w, h, k, layer.scale, cold]);
  }).then(function (dots) {
    paper.width = w * k;
    paper.height = h * k;
    paper.getContext("2d").putImageData(new ImageData(dots, w * k, h * k), 0, 0);
    shot.fire("load");
  }).catch(function () { shot.fire("error"); });
  return shot;
}
