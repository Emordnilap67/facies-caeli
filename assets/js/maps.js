const mapSite = "https://geo.weather.gc.ca/geomet?service=WMS&version=1.3.0";
let map = null, mapKind = "", mapMe = null, mapSpot = "", mapWhen = 0, mapAsk = 0;

let mapTimes = [], mapAt = 0, mapShots = {}, mapOn = null, mapExtra = null, mapPlaying = 0, mapKinds = [], mapCard = null, mapWorld = false, mapTurn = 0;

function mapMake() {
  map = L.map("map", { zoomControl: false, minZoom: 2, maxZoom: 10, maxBounds: [[-85, -180], [85, 180]], maxBoundsViscosity: 1 });
  mapLeast();
  map.on("resize", mapLeast);
  map.attributionControl.setPrefix(false);

  ["flow", "lines", "names"].forEach(function (name, i) {
    map.createPane(name).style.zIndex = 430 + i * 10;
    map.getPane(name).style.pointerEvents = "none";
  });

  landAdd();
  mapMe = L.marker([lat, lon], { interactive: false, icon: L.divIcon({ className: "mapme", iconSize: [18, 18] }) }).addTo(map);
  mapHome();
  map.on("movestart", flowStop);
  map.on("moveend", function () {

    clearTimeout(mapAsk);
    mapAsk = setTimeout(mapMoved, 350);
  });
  map.on("click", mapTap);
}

function mapLeast() { map.setMinZoom(Math.max(2, Math.ceil(Math.log2(Math.max(map.getSize().x, map.getSize().y) / 256)))); }

const mapSharp = [[-67, -66], [-71, -65], [-75, -63], [-78, -61], [-82, -59], [-88, -57], [-88, -55], [-133, -52], [-134, -49], [-135, -45], [-136, -42], [-137, -44], [-138, -47], [-139, -49], [-141, -52], [-142, -55], [-144, -59], [-146, -63], [-148, -69], [-148, -76], [-145, -84], [-130, -100]];

function mapFar() {
  let b = map.getBounds();
  for (let i = 0; i < 25; i++) {
    let row = (b.getSouth() + (b.getNorth() - b.getSouth()) * (i % 5) / 4 - 28) / 2, east = b.getWest() + (b.getEast() - b.getWest()) * Math.floor(i / 5) / 4;
    for (let r of [mapSharp[Math.floor(row)], mapSharp[Math.ceil(row)]]) if (!r || east < r[0] || east > r[1]) return true;
  }
  return false;
}

function mapLayer(kind, world) { let layer = mapLayers[kind]; return world && layer.world ? Object.assign({}, layer, layer.world) : layer; }
function mapHome() {
  mapSpot = lat + "," + lon;
  mapMe.setLatLng([lat, lon]);
  map.setView([lat, lon], 7);
}

async function mapAskTimes(shot) {
  let id = shot.west && lon < -112 ? shot.west : shot.id;
  let text = await (await fetch(mapSite + "&lang=en&request=GetCapabilities&layer=" + id)).text();
  let box = [...new DOMParser().parseFromString(text, "text/xml").getElementsByTagName("Dimension")].find(function (d) { return d.getAttribute("name") == "time"; });
  if (!box) throw new Error("no times");
  let all = [], now = Date.now();
  for (let piece of box.textContent.trim().split(",")) {
    let part = piece.split("/"), first = Date.parse(part[0]), last = Date.parse(part[1] || part[0]);
    let every = part[2] ? parseInt(part[2].substring(2)) * (part[2].endsWith("H") ? 60 : 1) * 60000 : 1;
    if (!(every > 0)) continue;
    for (let t = first; t <= last; t += every) if (t >= now + shot.from * 60000 && t <= now + shot.to * 60000) all.push(t);
  }

  let from = shot.to > 0 ? all[0] : all[all.length - 1];
  return all.filter(function (t) { return shot.at ? t / 60000 % 1440 == shot.at : Math.abs(t - from) % (shot.step * 60000) == 0; }).map(function (t) { return { t: t, id: id, style: shot.style }; });
}
async function mapPick(kind, keep) {
  let was = keep && mapTimes[mapAt] ? mapTimes[mapAt].t : 0, world = !!mapLayers[kind].world && mapFar(), layer = mapLayer(kind, world), turn = ++mapTurn;
  mapStop();
  mapKind = kind;
  mapWhen = Date.now();
  drawMapPicks();
  drawMapKey(layer);
  if (!was) { mapTimes = []; mapClear(); flowStop(); mapSay("", "Loading…"); }
  let times, kinds;
  try {

    kinds = layer.kinds ? await mapAskTimes(layer.kinds) : [];
    times = layer.still ? [{ t: 0, id: layer.still.id, style: layer.still.style }] : (await Promise.all(layer.shots.map(mapAskTimes))).reduce(function (before, more) {

      let last = before.length ? before[before.length - 1].t : 0;
      return before.concat(more.filter(function (m) { return m.t > last; }));
    });
  } catch (e) {

    if (turn == mapTurn && !was) mapSay("", "No internet - tap the map's name to try again");
    if (turn == mapTurn) mapWhen = 0;

    if (turn == mapTurn && was && world != mapWorld) mapSay(mapName(mapTimes[mapAt].t), "No internet - tap the map's name to try again");
    return;
  }
  if (turn != mapTurn) return;
  mapWorld = world;
  times.sort(function (a, b) { return a.t - b.t; });
  mapTimes = times;
  mapKinds = kinds;
  if (!times.length) { mapClear(); mapSay("", "Nothing to show right now"); return; }

  let now = was || Date.now() + 60000;
  mapAt = 0;
  for (let i = 0; i < times.length; i++) if (times[i].t <= now) mapAt = i;
  if (layer.last && !was) mapAt = times.length - 1;
  let slide = document.getElementById("mapslide");
  slide.max = times.length - 1;
  drawMapEnds();
  mapMoved();
}

function mapLink(item, a, b, wide, high) {
  return mapSite + "&request=GetMap&crs=EPSG:3857&format=image/png&transparent=true&layers=" + item.id + "&styles=" + item.style + "&width=" + wide + "&height=" + high +
    "&bbox=" + [a.x, a.y, b.x, b.y].map(Math.round).join(",") + (item.t ? "&time=" + new Date(item.t).toISOString().substring(0, 19) + "Z" : "");
}

function mapShot(item) {
  let layer = mapLayer(mapKind, mapWorld), web = L.CRS.EPSG3857, b = map.getBounds().pad(0.15);

  let area = L.latLngBounds([Math.max(-85, b.getSouth()), Math.max(-180, b.getWest())], [Math.min(85, b.getNorth()), Math.min(180, b.getEast())]);

  let box = { area: area, a: web.project(area.getSouthWest()), b: web.project(area.getNorthEast()), one: 156543 / Math.pow(2, map.getZoom()) };
  box.wide = (box.b.x - box.a.x) / box.one;
  box.high = (box.b.y - box.a.y) / box.one;

  box.square = (layer.square || 0) * 1000 / Math.cos(map.getCenter().lat * Math.PI / 180) / box.one;

  if (layer.scale) return radarShot(item, mapKinds, layer, box, !mapWorld && mapCold());

  let fine = box.square ? Math.min(layer.fine, 1.5 / box.square) : layer.fine;
  return L.imageOverlay(mapLink(item, box.a, box.b, Math.max(8, Math.round(box.wide * fine)), Math.max(8, Math.round(box.high * fine))), area, { opacity: 0, pane: item == layer.also ? "flow" : "overlayPane", className: layer.soft && item != layer.also ? "mapsoft" : "" });
}
function mapGet(i) {
  if (mapShots[i] || !mapTimes[i]) return mapShots[i];
  let shot = mapShots[i] = mapShot(mapTimes[i]);
  shot.on("load", function () { shot.ready = true; if (mapShots[mapAt] == shot) mapShow(mapAt); });
  shot.on("error", function () { shot.bad = true; shot.remove(); if (mapShots[mapAt] == shot) mapShow(mapAt); });
  return shot.addTo(map);
}
function mapShow(i) {
  mapAt = i;
  let shot = mapGet(i), slide = document.getElementById("mapslide");
  slide.value = i;
  mapSay(mapName(mapTimes[i].t), shot.bad ? "This picture did not come - try another time" : shot.ready ? "" : "Loading…");
  flowTime();
  mapCardSay();
  if (!shot.ready || shot == mapOn) return;

  let old = mapOn;
  mapOn = shot.bringToFront();
  shot.getElement().offsetWidth;

  map.getPane("overlayPane").style.opacity = mapLayers[mapKind].see;
  shot.setOpacity(1);
  if (old) setTimeout(function () {
    if (old == mapOn) return;
    if (Object.values(mapShots).includes(old)) old.setOpacity(0); else old.remove();
  }, 250);
}
function mapClear() {
  for (let i in mapShots) mapShots[i].remove();
  mapShots = {};
  if (mapOn) mapOn.remove();
  if (mapExtra) mapExtra.remove();
  mapOn = mapExtra = null;
}

function mapMoved() {
  if (!mapTimes.length) return;

  if (mapLayers[mapKind].world && mapFar() != mapWorld) {
    let going = mapPlaying, kind = mapKind;

    mapPick(kind, true).then(function () { if (going && !mapPlaying && mapKind == kind && tab == 3) mapPlay(); });
    return;
  }
  for (let i in mapShots) if (mapShots[i] != mapOn) mapShots[i].remove();
  mapShots = {};
  let old = mapExtra, more = mapLayers[mapKind].also;
  mapExtra = more ? mapShot(more).setOpacity(1).addTo(map) : null;
  if (old) old.remove();
  mapShow(mapAt);
  if (mapLayers[mapKind].flow) flowStart(); else flowStop();
}

function mapPlay() {
  if (mapPlaying) { mapStop(); return; }
  if (mapTimes.length < 2) return;
  document.getElementById("mapplay").textContent = "❚❚";
  let rest = 0;
  mapPlaying = setInterval(function () {
    if (mapCovered()) { mapStop(); return; }
    let next = (mapAt + 1) % mapTimes.length;
    for (let i = 0; i < 6; i++) mapGet((next + i) % mapTimes.length);
    if (next == 0 && rest++ < 4) return;
    if (!mapShots[next].ready && !mapShots[next].bad) return;
    rest = 0;
    mapShow(next);
  }, 320);
}
function mapStop() {
  clearInterval(mapPlaying);
  mapPlaying = 0;
  document.getElementById("mapplay").textContent = "▶︎";
}

function mapName(t) {
  if (!t) return "Now";
  let day = new Date(t), mins = Math.round((t - Date.now()) / 60000), far = Math.abs(mins);

  let name = (day.toDateString() == new Date().toDateString() ? "" : day.toLocaleDateString("en-US", far < 6 * 1440 ? { weekday: "short" } : { weekday: "short", month: "short", day: "numeric" }).replace(",", "") + " ") + day.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  if (far < 4) return name + " · now";
  let gap = far < 60 ? far + " min" : far < 72 * 60 ? Math.round(far / 60) + " h" : Math.round(far / 1440) + " days";
  return name + " · " + (mins < 0 ? gap + " ago" : "in " + gap);
}
function mapSay(time, line) {

  let bubble = document.getElementById("maptime"), part = mapTimes.length > 1 ? mapAt / (mapTimes.length - 1) * 100 : 0;
  bubble.textContent = time;
  bubble.style.left = part + "%";
  bubble.style.transform = "translateX(-" + part + "%)";
  document.getElementById("mapdone").style.width = part + "%";
  document.getElementById("mapline").textContent = line || (mapAway() ? "This map only covers " + mapLayers[mapKind].reach : mapLayer(mapKind, mapWorld).say);
}

function drawMapEnds() {
  let many = mapTimes.length - 1, hour = function (i) { return mapName(mapTimes[i].t).split(" · ")[0]; }, now = 0;
  if (many < 1) return;
  mapTimes.forEach(function (m, i) { if (m.t <= Date.now() + 60000) now = i; });
  let part = now / many * 100, ends = document.getElementById("mapends");
  ends.innerHTML = (part > 25 ? "<span>" + hour(0) + "</span>" : "") + (part < 75 ? '<span class="end">' + hour(many) + "</span>" : "") +
    (Math.abs(mapTimes[now].t - Date.now()) < 2 * 60 * 60 * 1000 ? '<b style="left:' + part + '%; transform: translateX(-' + part + '%)">NOW</b>' : "");
  document.getElementById("maprail").style.setProperty("--tick", 100 / Math.min(many, 48) + "%");
}

function mapAway() { let c = map.getCenter(); return !!mapLayers[mapKind].reach && !(c.lng > -170 && c.lng < -45 && (c.lat > 20 || mapKind == "space")); }

function mapCold() { return !(parseFloat(document.getElementById("temp").textContent.replace(/[^0-9.-]/g, "")) > 1); }
function drawMapPicks() {
  document.getElementById("mappicks").innerHTML = Object.keys(mapLayers).map(function (k) {
    return '<div class="' + (k == mapKind ? "yes" : "") + '" onclick="mapPick(\'' + k + '\')">' + mapLayers[k].name + '</div>';
  }).join("");

  let row = document.getElementById("mappicks"), yes = row.querySelector(".yes");
  row.scrollLeft = yes.offsetLeft - (row.clientWidth - yes.offsetWidth) / 2;
}
function drawMapKey(layer) {
  let key = layer.key, draw = "";
  if (key && key.dots) {

    for (let t of radarKinds) draw += "<span>" + t.charAt(0).toUpperCase() + t.slice(1) + key.dots[t].map(function (v) { return '<i style="background:rgb(' + Array.from(radarInk[radarKinds.indexOf(t)].slice(v * 20 * 3, v * 20 * 3 + 3)) + ')"></i>'; }).join("") + "</span>";
    draw = '<div class="dots">' + draw + "</div>";
  } else if (key && key.kinds) {
    for (let name in key.kinds) draw += '<span><i style="background:' + key.kinds[name] + '"></i>' + name + '</span>';
    draw = '<div class="kinds">' + draw + '</div>';
  } else if (key) {
    for (let at in key.marks) draw += '<span style="left:' + at + '%">' + key.marks[at] + '</span>';
    draw = '<p style="background: linear-gradient(90deg, ' + key.colours.join(", ") + ')"></p><div class="marks">' + draw + '</div>';
  }
  document.getElementById("mapkey").innerHTML = draw;
  document.getElementById("mapbar").classList.toggle("still", !!layer.still);
}

let flow = null, flowBits = [], flowGrid = null, flowHour = 0, flowTick = 0, flowAsk = 0;
async function flowStart() {
  flowStop();
  let ask = flowAsk, size = map.getSize(), lats = [], lons = [];
  for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) {
    let p = map.containerPointToLatLng([size.x * x / 7, size.y * y / 5]).wrap();
    lats.push(p.lat.toFixed(2));
    lons.push(p.lng.toFixed(2));
  }
  let got;
  try {
    got = await (await fetch("https://api.open-meteo.com/v1/forecast?latitude=" + lats + "&longitude=" + lons + "&hourly=wind_speed_10m,wind_direction_10m&timeformat=unixtime&forecast_days=" + (mapWorld ? 12 : 4))).json();
  } catch (e) { return; }

  if (ask != flowAsk || !Array.isArray(got)) return;
  flowGrid = got.map(function (g) { return g.hourly; });
  flowTime();
  if (!flow) flow = L.DomUtil.create("canvas", "", map.getPane("flow"));
  flow.width = size.x;
  flow.height = size.y;
  flow.hidden = false;
  L.DomUtil.setPosition(flow, map.containerPointToLayerPoint([0, 0]));
  flowBits = [];
  for (let i = 0; i < Math.min(900, size.x * size.y / 700); i++) flowBits.push({ x: Math.random() * size.x, y: Math.random() * size.y, age: Math.random() * 90 });
  flowDraw(0);
}
function flowStop() {
  flowAsk++;
  cancelAnimationFrame(flowTick);
  flowGrid = null;
  if (flow) flow.hidden = true;
}

function flowTime() {
  if (!flowGrid || !mapTimes[mapAt]) return;
  let hours = flowGrid[0].time;
  flowHour = 0;
  for (let i = 0; i < hours.length; i++) if (hours[i] * 1000 <= mapTimes[mapAt].t) flowHour = i;
}

function flowAt(x, y) {
  let gx = Math.min(6.999, Math.max(0, x / flow.width * 7)), gy = Math.min(4.999, Math.max(0, y / flow.height * 5));
  let cx = Math.floor(gx), cy = Math.floor(gy), right = 0, down = 0;
  for (let i = 0; i < 4; i++) {
    let px = i % 2, py = i >> 1, spot = flowGrid[(cy + py) * 8 + cx + px];
    let part = (px ? gx - cx : 1 - gx + cx) * (py ? gy - cy : 1 - gy + cy), turn = spot.wind_direction_10m[flowHour] * Math.PI / 180;

    right -= part * spot.wind_speed_10m[flowHour] * Math.sin(turn);
    down += part * spot.wind_speed_10m[flowHour] * Math.cos(turn);
  }
  return [right, down];
}
function flowDraw(n) {
  if (!flowGrid) return;
  flowTick = requestAnimationFrame(function () { flowDraw(n + 1); });

  if (n % 2 || mapCovered()) return;
  let pen = flow.getContext("2d");
  pen.globalCompositeOperation = "destination-in";
  pen.fillStyle = "rgba(0, 0, 0, 0.93)";
  pen.fillRect(0, 0, flow.width, flow.height);
  pen.globalCompositeOperation = "source-over";
  pen.strokeStyle = "rgba(255, 255, 255, 0.8)";
  pen.lineWidth = 1.3;
  pen.beginPath();
  for (let b of flowBits) {
    let go = flowAt(b.x, b.y);
    pen.moveTo(b.x, b.y);
    b.x += go[0] * 0.07;
    b.y += go[1] * 0.07;
    pen.lineTo(b.x, b.y);
    if (b.age++ > 90 || b.x < 0 || b.y < 0 || b.x > flow.width || b.y > flow.height) { b.x = Math.random() * flow.width; b.y = Math.random() * flow.height; b.age = Math.random() * 30; }
  }
  pen.stroke();
}

async function mapTap(e) {
  let p = e.latlng, card = L.popup({ maxWidth: 260, autoPanPaddingTopLeft: [10, 60], autoPanPaddingBottomRight: [80, 190] }).setLatLng(p).setContent("Loading…").openOn(map);

  let mine = mapCard = { card: card, at: p, hours: null, warned: [] };
  card.on("remove", function () { if (mapCard == mine) mapCard = null; });
  let reach = map.getZoom() > 7 ? 2000 : 9000, m = L.CRS.EPSG3857.project(p);
  let found = await Promise.all([
    fetch("https://api.open-meteo.com/v1/forecast?latitude=" + p.lat.toFixed(3) + "&longitude=" + p.lng.toFixed(3) + "&hourly=temperature_2m,apparent_temperature,relative_humidity_2m,dew_point_2m,weather_code,is_day,wind_speed_10m,wind_direction_10m,wind_gusts_10m&timeformat=unixtime&past_days=5&forecast_days=12").then(function (r) { return r.json(); }).catch(function () { return null; }),
    fetch(mapSite + "&request=GetFeatureInfo&crs=EPSG:3857&width=101&height=101&i=50&j=50&info_format=application/json&feature_count=5&layers=Current-Alerts&query_layers=Current-Alerts&bbox=" + [m.x - reach, m.y - reach, m.x + reach, m.y + reach].map(Math.round).join(",")).then(function (r) { return r.json(); }).catch(function () { return null; })
  ]);

  if (mapCard != mine) return;
  if (!found[0] || !found[0].hourly) { card.setContent("No internet - tap again in a moment"); return; }
  mine.hours = found[0].hourly;
  for (let f of found[1] && found[1].features || []) if (f.properties.alert_name_en && !mine.warned.some(function (a) { return a.alert_name_en == f.properties.alert_name_en; })) mine.warned.push(f.properties);
  mapCardSay();

  card.options.autoPan = false;
}

function mapCardSay() {
  if (!mapCard || !mapCard.hours || !mapTimes[mapAt]) return;

  let h = mapCard.hours, t = mapTimes[mapAt].t || Date.now(), i = 0, name = mapName(t).split(" · ");
  for (let k = 0; k < h.time.length; k++) if (h.time[k] * 1000 <= t + 1800000 && h.temperature_2m[k] !== null) i = k;
  let now = name[1] == "now", warnings = mapCard.warned.map(function (a) {
    return '<p><b>⚠️ ' + a.alert_name_en.charAt(0).toUpperCase() + a.alert_name_en.slice(1) + '</b>' + (now ? "" : " (on now)") + '<br>' + (a.alert_text_en || "").split("\n")[0] + '</p>';
  }).join("");
  mapCard.card.setContent('<b>' + mapWhere(mapCard.at) + '</b> · ' + (now ? "now" : name[0]) +
    '<div class="big">' + icon(h.weather_code[i], h.is_day[i] == 1) + ' ' + Math.round(h.temperature_2m[i]) + '°</div>' + words(h.weather_code[i]) + ', feels like ' + Math.round(h.apparent_temperature[i]) + '°<br>' +
    '💨 ' + compass(h.wind_direction_10m[i]) + ' ' + Math.round(h.wind_speed_10m[i]) + ' km/h, gusts ' + Math.round(h.wind_gusts_10m[i]) + '<br>' +
    '💧 Humidity ' + h.relative_humidity_2m[i] + '%, dew point ' + Math.round(h.dew_point_2m[i]) + '°' + warnings);
}

function mapWhere(p) {
  let from = L.latLng(lat, lon), name = place, far = map.distance(p, from) / 1000;
  if (far > 500) {
    let best = null, least = 1e9, wide = Math.cos(p.lat * Math.PI / 180);

    for (let towns of [landSeen, landTowns]) if (least > 1.35) for (let t of towns) { let d = Math.hypot(t.at[0] - p.lat, (t.at[1] - p.lng) * wide); if (d < least) { least = d; best = t; } }
    if (least < 5) { from = L.latLng(best.at); name = best.name; far = map.distance(p, from) / 1000; }
  }
  if (far < 8) return name;
  let turn = Math.atan2((p.lng - from.lng) * Math.cos(from.lat * Math.PI / 180), p.lat - from.lat) * 180 / Math.PI;
  return Math.round(far) + " km " + compass((turn + 360) % 360) + " of " + (name == "Here" ? "you" : name);
}

function mapOpen() {
  if (!map) mapMake();
  map.invalidateSize();

  if (mapSpot != lat + "," + lon) mapHome();
  if (!mapKind) {
    mapPick("radar");
  } else if (Date.now() - mapWhen > 5 * 60 * 1000) mapPick(mapKind, mapWhen && Math.abs(mapTimes[mapAt] ? mapTimes[mapAt].t - Date.now() : 0) > 15 * 60 * 1000);
  else if (mapLayers[mapKind].flow) flowStart();
}

function mapCovered() { return !!document.querySelector("#graphpage.open, #settings.open"); }
function mapRest() {
  if (!map) return;
  mapStop();
  flowStop();
}

(function () {
  let page = document.querySelectorAll(".page")[3];
  page.id = "mappage";
  page.innerHTML = '<div id="map"></div><div id="mappicks"></div>' +
    '<div id="mapbuttons"><div onclick="map.zoomIn()">+</div><div onclick="map.zoomOut()">−</div><div onclick="mapHome()">📍</div></div>' +
    '<div id="mapbar"><div id="mapline"></div><div class="maprow"><div id="mapplay" onclick="mapPlay()">▶︎</div>' +
    '<div id="maptrack"><b id="maptime"></b><div id="maprail"><div id="mapdone"></div></div><input type="range" id="mapslide" min="0" max="0" value="0"><div id="mapends"></div></div></div><div id="mapkey"></div></div>';
  document.getElementById("mapslide").addEventListener("input", function () {
    let i = Number(this.value);
    mapStop();

    if (mapShots[i] && mapShots[i].bad) delete mapShots[i];
    mapShow(i);
  });

  window.addEventListener("touchend", function (e) {
    if (!e.target.closest("#mappage")) return;
    x0 = e.changedTouches[0].clientX;
    y0 = e.changedTouches[0].clientY;
  }, true);

  let turnPage = go;
  go = function (n) {
    turnPage(n);
    if (n == 3) mapOpen(); else mapRest();
  };

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) mapRest(); else if (tab == 3) mapOpen();
  });
  window.addEventListener("online", function () { if (tab == 3 && !mapTimes.length && mapKind) mapPick(mapKind); });
})();
