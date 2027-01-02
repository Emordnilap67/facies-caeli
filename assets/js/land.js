const landGrey = "#3C3E43", landWater = "#070E19";
let landLink = null, landHeld = new Map();

function landAsk() {
  if (!landLink) landLink = fetch("https://tiles.openfreemap.org/planet").then(function (r) { return r.json(); }).then(function (j) { return j.tiles[0]; });
  landLink.catch(function () { landLink = null; });
  return landLink;
}

function landSquare(c) {
  let zoom = c.z - 1, name = zoom + "/" + c.x + "/" + c.y;
  if (!landHeld.has(name)) {
    let got = landAsk().then(function (link) { return fetch(link.replace("{z}", zoom).replace("{x}", c.x).replace("{y}", c.y)); })
      .then(function (r) { return r.ok ? r.arrayBuffer() : new ArrayBuffer(0); }).then(function (b) { return landRead(new Uint8Array(b)); });
    got.catch(function () { landHeld.delete(name); });
    landHeld.set(name, got);
    if (landHeld.size > 80) landHeld.delete(landHeld.keys().next().value);
  }
  return landHeld.get(name);
}

function landRead(b) {
  let at = 0, out = { water: new Path2D(), country: new Path2D(), province: new Path2D(), road: new Path2D(), small: new Path2D() };
  function num() { let v = 0, s = 1, c; do { c = b[at++]; v += (c & 127) * s; s *= 128; } while (c > 127); return v; }
  function word(n) { let w = new TextDecoder().decode(b.subarray(at, at + n)); at += n; return w; }
  function each(end, take) {
    while (at < end) {
      let k = num(), what = k >> 3, how = k & 7;
      if (how == 2) { let n = num(), stop = at + n; take(what, n, stop); at = stop; }
      else if (how == 0) take(what, num(), at);
      else at += how == 5 ? 4 : 8;
    }
  }
  each(b.length, function (what, n, stop) {
    if (what != 3) return;
    let name = "", keys = [], values = [], shapes = [];
    each(stop, function (w, n2, stop2) {
      if (w == 1) name = word(n2);
      else if (w == 2) shapes.push([at, stop2]);
      else if (w == 3) keys.push(word(n2));
      else if (w == 4) { let v = ""; each(stop2, function (t, n3) { v = t == 1 ? word(n3) : n3; }); values.push(v); }
    });
    if (name != "water" && name != "boundary" && name != "transportation") return;
    for (let s of shapes) {
      let tags = {}, draw = 0, end = 0;
      at = s[0];
      each(s[1], function (w, n2, stop2) {
        if (w == 2) while (at < stop2) { let k = keys[num()]; tags[k] = values[num()]; }
        else if (w == 4) { draw = at; end = stop2; }
      });
      let path = name == "water" ? out.water : name == "boundary" ? (tags.maritime ? null : tags.admin_level == 2 ? out.country : tags.admin_level == 4 ? out.province : null) :
        tags.class == "motorway" || tags.class == "trunk" ? out.road : tags.class == "primary" ? out.small : null;
      if (!path) continue;
      let x = 0, y = 0;
      at = draw;
      while (at < end) {
        let c = num(), kind = c & 7, many = c >> 3;
        if (kind == 7) { path.closePath(); continue; }
        for (let i = 0; i < many; i++) {
          let dx = num(), dy = num();
          x += dx % 2 ? -(dx + 1) / 2 : dx / 2;
          y += dy % 2 ? -(dy + 1) / 2 : dy / 2;
          if (kind == 1) path.moveTo(x, y); else path.lineTo(x, y);
        }
      }
    }
  });
  return out;
}

const LandSheet = L.GridLayer.extend({
  createTile: function (c, done) {
    let paper = document.createElement("canvas"), size = this.getTileSize().x, sharp = Math.min(3, window.devicePixelRatio || 1), lines = this.options.lines;
    paper.width = paper.height = size * sharp;
    let pen = paper.getContext("2d"), one = 4096 / size, zoom = c.z;
    if (!lines) { pen.fillStyle = landGrey; pen.fillRect(0, 0, paper.width, paper.height); }
    landSquare(c).then(function (land) {
      pen.scale(paper.width / 4096, paper.height / 4096);
      pen.lineJoin = pen.lineCap = "round";
      function line(path, colour, wide) { pen.strokeStyle = colour; pen.lineWidth = wide * one; pen.stroke(path); }
      if (!lines) { pen.fillStyle = landWater; pen.fill(land.water, "evenodd"); }
      else {
        if (zoom > 6) line(land.small, "rgba(150, 155, 165, 0.35)", 0.8);
        if (zoom > 4) line(land.road, "rgba(150, 155, 165, 0.6)", 1.1);
        line(land.province, "rgba(12, 14, 18, 0.9)", 1.3);
        line(land.country, "rgba(12, 14, 18, 1)", 2);
      }
      done(null, paper);
    }).catch(function (e) { done(e, paper); });
    return paper;
  }
});
let landAgain = 0;
function landAdd() {
  let sheets = [new LandSheet({ tileSize: 512, attribution: "© OpenStreetMap, OpenMapTiles, GeoNames · Weather: Environment Canada" }), new LandSheet({ tileSize: 512, lines: true, pane: "lines" })];
  for (let s of sheets) s.on("tileerror", function () {

    if (!landAgain) landAgain = setTimeout(function () { landAgain = 0; for (let s of sheets) s.redraw(); }, 20000);
  }).addTo(map);
  map.on("moveend", landNames);
}

let landShown = {}, landPen = document.createElement("canvas").getContext("2d");

const landParts = ["Manitoba|54.9|97.6", "Ontario|50.2|87.5", "Saskatchewan|54.4|105.9", "Alberta|55.2|114.6", "British Columbia|54.6|124.6", "Quebec|51.6|73.5", "Nunavut|63.6|97.5", "Northwest Territories|63.4|118.5", "Yukon|63.3|135.8",
  "Labrador|53.6|61.6", "Newfoundland|48.7|56.2", "New Brunswick|46.6|66.4", "Nova Scotia|45.1|63.4", "North Dakota|47.45|100.5", "Minnesota|46.1|94.6", "Montana|47.1|109.4", "South Dakota|44.6|100.3", "Wisconsin|44.6|89.9", "Michigan|44.3|84.9",
  "Idaho|44.3|114.9", "Washington|47.3|120.3", "Oregon|43.9|120.5", "Wyoming|43.1|107.6", "Iowa|42.1|93.5", "Nebraska|41.6|99.8", "New York|42.9|75.6", "Maine|45.4|69.1"].map(function (t) { let p = t.split("|"); return { name: p[0], at: [Number(p[1]), -p[2]], part: true }; });
const landTowns = mapTowns.map(function (t) { let p = t.split("|"); return { name: p[0], people: p[1] * 100, at: [Number(p[2]), -p[3]] }; });
function landNames() {
  let zoom = map.getZoom(), area = map.getBounds().pad(0.1), taken = [], now = {};
  let least = zoom < 5 ? 150000 : zoom < 6 ? 40000 : zoom < 7 ? 8000 : zoom < 8 ? 1500 : 0;
  for (let t of zoom < 9 ? landTowns.concat(landParts) : landTowns) {
    if (t.people < least || !area.contains(t.at)) continue;
    let size = t.part ? 12 : t.people > 300000 ? 20 : t.people > 40000 ? 17 : t.people > 8000 ? 15 : 14, p = map.latLngToContainerPoint(t.at);
    landPen.font = "bold " + size + "px sans-serif";
    let close = mapMe && p.distanceTo(map.latLngToContainerPoint(mapMe.getLatLng())) < 16;
    let long = landPen.measureText(t.name).width, box = t.part ? [p.x - long, p.y - 10, p.x + long, p.y + 10] : [p.x - 12, p.y - size, p.x + 22 + long, p.y + size];
    if (taken.some(function (b) { return box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]; })) continue;
    taken.push(box);
    let key = t.name + t.at;
    now[key] = landShown[key] || L.marker(t.at, { interactive: false, keyboard: false, pane: "names", icon: L.divIcon({ className: t.part ? "mappart" : close ? "maptown me" : "maptown", iconSize: null, html: '<b style="font-size:' + size + 'px">' + t.name + '</b>' }) }).addTo(map);
  }
  for (let key in landShown) if (!now[key]) landShown[key].remove();
  landShown = now;
}
