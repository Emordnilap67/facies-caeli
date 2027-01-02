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
  landTowns = mapTowns.split("\n").map(function (t) { let p = t.split("|"); return { name: p[0], people: p[1] * 100, at: [Number(p[2]), Number(p[3])] }; });
  let sheets = [new LandSheet({ tileSize: 512, attribution: "© OpenStreetMap, OpenMapTiles, GeoNames · Weather: Environment Canada" }), new LandSheet({ tileSize: 512, lines: true, pane: "lines" })];
  for (let s of sheets) s.on("tileerror", function () {

    if (!landAgain) landAgain = setTimeout(function () { landAgain = 0; for (let s of sheets) s.redraw(); }, 20000);
  }).addTo(map);
  map.on("moveend", landNames);
}

let landShown = {}, landPen = document.createElement("canvas").getContext("2d");

const landParts = ["Manitoba|54.9|97.6", "Ontario|50.2|87.5", "Saskatchewan|54.4|105.9", "Alberta|55.2|114.6", "British Columbia|54.6|124.6", "Quebec|51.6|73.5", "Nunavut|63.6|97.5", "Northwest Territories|63.4|118.5", "Yukon|63.3|135.8",
  "Labrador|53.6|61.6", "Newfoundland|48.7|56.2", "New Brunswick|46.6|66.4", "Nova Scotia|45.1|63.4", "North Dakota|47.45|100.5", "Minnesota|46.1|94.6", "Montana|47.1|109.4", "South Dakota|44.6|100.3", "Wisconsin|44.6|89.9", "Michigan|44.3|84.9",
  "Idaho|44.3|114.9", "Washington|47.3|120.3", "Oregon|43.9|120.5", "Wyoming|43.1|107.6", "Iowa|42.1|93.5", "Nebraska|41.6|99.8", "New York|42.9|75.6", "Maine|45.4|69.1",
  "Alaska|64.4|149.7", "Arizona|34.4|111.8", "Arkansas|35.2|92.4", "California|36.7|118.8", "Colorado|38.7|105.6", "Georgia|32.3|83.1", "Illinois|40.1|89.4", "Indiana|40.3|86.2", "Kansas|38.3|98.6", "Kentucky|37.6|85.2", "Louisiana|30.9|92.0", "Mississippi|33.0|89.7", "Missouri|38.8|92.6", "Nevada|39.5|116.9", "New Mexico|34.6|106.0", "North Carolina|35.7|79.0", "Ohio|40.2|82.7", "Oklahoma|35.0|97.3", "Pennsylvania|41.0|77.7", "South Carolina|33.7|80.4", "Tennessee|35.8|86.3", "Texas|31.3|98.5", "Utah|39.4|111.7", "Virginia|37.1|78.5", "West Virginia|38.5|80.8", "Alabama|33.3|86.8"].map(function (t) { let p = t.split("|"); return { name: p[0], at: [Number(p[1]), -p[2]], part: true }; });

const landCountries = "Argentina|-35.0|-65.0|2;Australia|-24.8|134.8|2;Belgium|50.6|4.7|2;Brazil|-10.3|-53.2|2;Canada|61.1|-108.0|2;Chile|-31.8|-71.3|2;China|34.5|108.9|2;Colombia|4.1|-72.9|2;DR Congo|-3.0|23.8|2;Egypt|26.3|29.3|2;Ethiopia|10.2|38.6|2;France|46.6|1.9|2;Germany|51.2|10.4|2;India|22.4|78.7|2;Indonesia|-2.5|117.9|2;Iran|32.6|54.6|2;Italy|42.6|12.7|2;Japan|36.6|139.2|2;Kenya|1.4|38.4|2;Mexico|23.7|-102.0|2;New Zealand|-41.5|172.8|2;Nigeria|9.6|8.0|2;Pakistan|30.3|71.2|2;Papua New Guinea|-5.7|144.3|2;Peru|-6.9|-75.0|2;Philippines|12.7|122.7|2;Portugal|39.7|-8.1|2;Russia|64.7|97.7|2;Saudi Arabia|25.6|42.4|2;South Africa|-28.8|25.0|2;South Korea|36.6|127.7|2;Spain|39.3|-4.8|2;Turkey|39.3|35.2|2;United Kingdom|54.7|-3.3|2;United States|39.8|-100.4|2;Vietnam|15.9|108.0|2;Afghanistan|33.8|66.2|4;Algeria|28.0|3.0|4;Angola|-11.9|17.6|4;Austria|47.6|14.1|4;Bangladesh|24.5|90.3|4;Belarus|53.4|27.7|4;Bolivia|-17.1|-65.0|4;Botswana|-23.2|24.6|4;Bulgaria|42.6|25.5|4;Burkina Faso|12.1|-1.7|4;Cambodia|12.5|104.8|4;Cameroon|4.6|13.2|4;Central African Republic|7.0|20.0|4;Chad|15.6|19.0|4;Cuba|23.0|-80.8|4;Côte d'Ivoire|8.0|-5.6|4;Denmark|55.7|10.3|4;Ecuador|-1.3|-79.4|4;Equatorial Guinea|1.6|10.5|4;Eritrea|16.0|38.0|4;Eswatini|-26.6|31.4|4;Finland|63.2|25.9|4;Gabon|-0.9|11.7|4;Ghana|8.0|-1.1|4;Greece|39.0|22.0|4;Greenland|77.6|-42.8|4;Guatemala|15.6|-90.3|4;Guinea|10.7|-10.7|4;Guyana|4.8|-58.6|4;Iceland|65.0|-18.1|4;Iraq|33.1|44.2|4;Ireland|52.9|-8.0|4;Israel|30.8|34.9|4;Jordan|31.2|36.9|4;Kazakhstan|48.1|66.8|4;Kyrgyzstan|41.5|74.7|4;Laos|20.0|103.4|4;Liberia|5.7|-9.4|4;Libya|26.8|18.1|4;Madagascar|-18.9|46.4|4;Malaysia|4.6|102.3|4;Mali|16.4|-2.3|4;Mauritania|20.3|-9.2|4;Mongolia|46.8|103.9|4;Morocco|31.2|-7.3|4;Mozambique|-19.3|34.9|4;Myanmar|17.2|96.0|4;Namibia|-23.2|17.3|4;Nepal|28.4|84.0|4;Niger|17.7|9.3|4;North Korea|40.4|127.1|4;Norway|61.2|8.8|4;Oman|21.0|57.0|4;Panama|8.6|-81.1|4;Paraguay|-23.3|-58.2|4;Poland|52.2|19.1|4;Congo|-0.7|15.6|4;Romania|46.0|24.7|4;Rwanda|-2.0|30.0|4;Senegal|14.5|-14.5|4;Sierra Leone|8.6|-11.8|4;South Sudan|7.9|29.7|4;Sri Lanka|7.6|80.7|4;Sudan|14.6|29.5|4;Suriname|4.1|-56.1|4;Sweden|59.7|14.5|4;Switzerland|46.8|8.2|4;Syria|34.6|39.0|4;Taiwan|24.0|121.0|4;Tajikistan|38.6|70.8|4;Tanzania|-6.5|35.8|4;Thailand|14.9|100.8|4;Tunisia|33.8|9.4|4;Turkmenistan|39.4|59.4|4;Uganda|1.5|32.2|4;Ukraine|49.5|31.3|4;United Arab Emirates|24.0|54.0|4;Uruguay|-32.9|-56.0|4;Uzbekistan|41.3|64.0|4;Venezuela|8.0|-66.1|4;Yemen|16.4|47.9|4;Zambia|-14.5|27.6|4;Zimbabwe|-18.5|29.8|4;Albania|41.2|19.9|6;Andorra|42.5|1.6|6;Armenia|40.8|44.7|6;Azerbaijan|40.4|47.8|6;Belize|17.1|-88.7|6;Benin|9.5|2.3|6;Bhutan|27.5|90.5|6;Bosnia and Herzegovina|44.3|17.6|6;Brunei|4.4|114.6|6;Burundi|-3.4|29.9|6;Costa Rica|10.3|-84.1|6;Croatia|45.4|15.7|6;Cyprus|35.0|33.1|6;Czechia|49.7|15.3|6;Djibouti|11.8|42.8|6;Dominican Republic|19.1|-70.3|6;El Salvador|13.8|-88.9|6;Estonia|58.8|25.3|6;Falkland Islands|-52.0|-59.5|6;Georgia|41.8|43.8|6;Gibraltar|36.1|-5.4|6;Guinea-Bissau|11.8|-15.2|6;Haiti|19.1|-72.4|6;Honduras|15.3|-86.1|6;Hungary|47.2|19.5|6;Jamaica|18.2|-77.4|6;Kosovo|42.6|20.9|6;Kuwait|29.3|47.5|6;Latvia|56.8|24.8|6;Lebanon|33.9|35.8|6;Lesotho|-29.6|28.3|6;Liechtenstein|47.1|9.6|6;Lithuania|55.3|23.8|6;Luxembourg|49.8|6.1|6;Malawi|-13.3|33.9|6;Moldova|47.3|28.6|6;Monaco|43.7|7.4|6;Montenegro|42.8|19.2|6;Netherlands|52.2|5.6|6;Nicaragua|12.4|-85.8|6;North Macedonia|41.6|21.7|6;Palestinian Territories|31.5|35.0|6;Qatar|25.3|51.2|6;San Marino|43.9|12.5|6;Serbia|44.2|20.6|6;Slovakia|48.7|19.5|6;Slovenia|46.1|14.8|6;Somalia|8.4|49.1|6;Gambia|13.5|-15.5|6;Timor-Leste|-8.7|126.1|6;Togo|8.8|1.0|6;Vatican City|41.9|12.4|6;Aruba|12.5|-70.0|8;Barbados|13.2|-59.5|8;Curaçao|12.1|-68.9|8;Mauritius|-20.3|57.6|8;Bahamas|24.8|-78.0|8;Trinidad and Tobago|10.7|-61.1|8".split(";").map(function (t) { let p = t.split("|"); return { name: p[0], at: [Number(p[1]), Number(p[2])], part: true, country: Number(p[3]) }; });

let landTowns = [], landSeen = [];
function landNames() {
  let zoom = map.getZoom(), area = map.getBounds().pad(0.1), taken = [], now = {}, seen = [];
  let least = zoom < 3 ? 3000000 : zoom < 4 ? 700000 : zoom < 5 ? 150000 : zoom < 6 ? 40000 : zoom < 7 ? 8000 : zoom < 8 ? 1500 : 0;
  let countries = landCountries.filter(function (t) { return zoom < 7 && t.country <= zoom * 2 - 2; }), parts = zoom > 3 && zoom < 9 ? landParts : [], list = landTowns;

  let first = zoom < 5 ? countries.filter(function (t) { return t.country == 2 && t.name.length < 14; }) : [];
  for (let t of first.concat(list.slice(0, zoom < 5 ? 130 : list.length), countries, zoom < 5 ? list.slice(130) : [], parts)) {
    if (t.people < least || !area.contains(t.at)) continue;
    let size = t.country ? 13 : t.part ? 12 : t.people > 300000 ? 20 : t.people > 40000 ? 17 : t.people > 8000 ? 15 : 14, p = map.latLngToContainerPoint(t.at);
    landPen.font = "bold " + size + "px sans-serif";
    let close = mapMe && p.distanceTo(map.latLngToContainerPoint(mapMe.getLatLng())) < 16;
    let long = landPen.measureText(t.name).width, box = t.country ? [p.x - long * 0.68, p.y - 9, p.x + long * 0.68, p.y + 9] : t.part ? [p.x - long, p.y - 10, p.x + long, p.y + 10] : [p.x - 12, p.y - size, p.x + 22 + long, p.y + size];
    if (taken.some(function (b) { return box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]; })) continue;
    taken.push(box);
    if (!t.part) seen.push(t);
    let key = t.name + t.at;
    now[key] = landShown[key] || L.marker(t.at, { interactive: false, keyboard: false, pane: "names", icon: L.divIcon({ className: t.country ? "mappart big" : t.part ? "mappart" : close ? "maptown me" : "maptown", iconSize: null, html: '<b style="font-size:' + size + 'px">' + t.name + '</b>' }) }).addTo(map);
  }
  for (let key in landShown) if (!now[key]) landShown[key].remove();
  landSeen = seen;
  landShown = now;
}
