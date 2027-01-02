let graphData = null, graphFor = "", graphWhen = 0, graphKind = "temp", graphFrom = 0;
const graphHours = 48, graphWide = 46;
const graphKinds = { temp: ["🌡️", "Temp"], wet: ["🌧️", "Rain, snow"], wind: ["💨", "Wind"], humid: ["💧", "Humidity"], uv: ["😎", "UV"] };

async function graphFetch() {
  if (graphData && graphFor == lat + "," + lon && Date.now() - graphWhen < 15 * 60 * 1000) return;
  let spot = lat + "," + lon;
  let link = "https://api.open-meteo.com/v1/forecast?latitude=" + lat + "&longitude=" + lon +
    "&hourly=temperature_2m,apparent_temperature,weather_code,is_day,precipitation_probability,rain,showers,snowfall,wind_speed_10m,wind_direction_10m,wind_gusts_10m,relative_humidity_2m,uv_index" +
    "&minutely_15=precipitation,snowfall&timezone=auto&forecast_days=4";
  let answer = await fetch(link);
  if (!answer.ok) throw new Error("no forecast");
  graphData = await answer.json();
  graphFor = spot;
  graphWhen = Date.now();
}

function graphNow() {
  return new Date(Date.now() + graphData.utc_offset_seconds * 1000).toISOString().substring(0, 16);
}

function graphList(name) {
  return graphData.hourly[name].slice(graphFrom, graphFrom + graphHours).map(function (v) { return v || 0; });
}

function graphTime(i) {
  let t = graphData.hourly.time[graphFrom + i], today = graphData.hourly.time[graphFrom].substring(0, 10);
  let name = new Date(t.substring(0, 10) + "T12:00").toLocaleDateString("en-CA", { weekday: "short" });
  return (t.substring(0, 10) == today ? "" : name + " ") + t.substring(11, 16);
}

function graphX(i) { return i * graphWide + graphWide / 2; }

function graphFrame(drawing, icons) {
  let time = graphList("weather_code").map(function (v, i) { return graphData.hourly.time[graphFrom + i]; });
  let code = graphList("weather_code"), day = graphList("is_day"), more = "";
  for (let i = 0; i < time.length; i++) {
    more += '<text class="gtime" x="' + graphX(i) + '" y="222">' + (i == 0 ? "Now" : time[i].substring(11, 16)) + '</text>';
    if (icons) more += '<text class="gicon" x="' + graphX(i) + '" y="40">' + icon(code[i], day[i] == 1) + '</text>';
    if (i > 0 && time[i].substring(11, 13) == "00") {
      let name = new Date(time[i].substring(0, 10) + "T12:00").toLocaleDateString("en-CA", { weekday: "long", month: "short", day: "numeric" });
      more += '<line class="gmid" x1="' + i * graphWide + '" y1="0" x2="' + i * graphWide + '" y2="206"/><text class="gday" x="' + (i * graphWide + 6) + '" y="12">' + name + '</text>';
    }
  }
  let wide = time.length * graphWide;
  return '<svg width="' + wide + '" height="230" viewBox="0 0 ' + wide + ' 230"><line class="gbase" x1="0" y1="206" x2="' + wide + '" y2="206"/>' + drawing + more + '</svg>';
}

function graphLine(list, y, colour, dashed) {
  let dots = list.map(function (v, i) { return graphX(i) + "," + y(v).toFixed(1); }).join(" ");
  return '<polyline class="gline' + (dashed ? ' gdash' : '') + '" stroke="' + colour + '" points="' + dots + '"/>';
}

function graphNumbers(list, y, end, under) {
  return list.map(function (v, i) {
    return '<text x="' + graphX(i) + '" y="' + (y(v) + (under(i) ? 19 : -9)).toFixed(1) + '">' + Math.round(v) + end + '</text>';
  }).join("");
}

function graphScale(low, high, top, bottom) {
  let gap = Math.max(1, high - low);
  return function (v) { return bottom - (v - low) / gap * (bottom - top); };
}

function graphPeak(list, way) {
  let best = 0;
  list.forEach(function (v, i) { if (v * way > list[best] * way) best = i; });
  return best;
}
function graphKey(colour, name) { return '<span><i style="background:' + colour + '"></i>' + name + '</span>'; }

function graphTemp() {
  let temp = graphList("temperature_2m"), feels = graphList("apparent_temperature"), all = temp.concat(feels);
  let y = graphScale(Math.min(...all), Math.max(...all), 72, 180), hot = graphPeak(temp, 1), cold = graphPeak(temp, -1);
  return ["Warmest " + Math.round(temp[hot]) + "° at " + graphTime(hot) + ", coldest " + Math.round(temp[cold]) + "° at " + graphTime(cold) + ".",
    graphKey("#FFB347", "Temperature") + graphKey("#7FC8FF", "Feels like"),
    graphFrame(graphLine(feels, y, "#7FC8FF", true) + graphLine(temp, y, "#FFB347", false) +
      graphNumbers(temp, y, "°", function (i) { return temp[i] < feels[i]; }) + graphNumbers(feels, y, "°", function (i) { return temp[i] >= feels[i]; }), true)];
}
function graphWet() {
  let pop = graphList("precipitation_probability"), snow = graphList("snowfall"), showers = graphList("showers"), rain = graphList("rain"), draw = "", cm = 0, mm = 0;
  for (let i = 0; i < pop.length; i++) {
    let wet = rain[i] + showers[i], tall = pop[i] * 1.1, white = snow[i] > 0;
    cm += snow[i];
    mm += wet;
    draw += '<rect x="' + (graphX(i) - 14) + '" y="' + (206 - tall) + '" width="28" height="' + tall + '" rx="5" fill="' + (white ? "#FFFFFF" : "#4FA3F7") + '" opacity="0.75"/>' +
      '<text x="' + graphX(i) + '" y="' + (199 - tall) + '">' + pop[i] + '%</text>';
    if (snow[i] >= 0.1 || wet >= 0.1) draw += '<text class="gtime" x="' + graphX(i) + '" y="60">' + (snow[i] >= 0.1 ? snow[i].toFixed(1) + " cm" : wet.toFixed(1) + " mm") + '</text>';
  }
  let sum = [], top = graphPeak(pop, 1);
  if (cm >= 0.1) sum.push(cm.toFixed(1) + " cm of snow");
  if (mm >= 0.1) sum.push(mm.toFixed(1) + " mm of rain");
  return [(sum.length ? "About " + sum.join(" and ") : "No rain or snow to speak of") + " in the next 48 hours. Highest chance " + pop[top] + "%" + (pop[top] ? " at " + graphTime(top) : "") + ".",
    graphKey("#4FA3F7", "Chance") + graphKey("#FFFFFF", "Chance, with snow"), graphFrame(draw, true)];
}
function graphWind() {
  let wind = graphList("wind_speed_10m"), gust = graphList("wind_gusts_10m"), from = graphList("wind_direction_10m");
  let y = graphScale(0, Math.max(20, ...gust, ...wind), 72, 190), top = graphPeak(gust, 1), arrows = "";

  from.forEach(function (deg, i) { arrows += '<path class="garrow" transform="translate(' + graphX(i) + ' 34) rotate(' + (deg + 180) + ')" d="M0 8 V-8 M-5 -3 L0 -8 L5 -3"/>'; });
  return ["Now " + compass(from[0]) + " " + Math.round(wind[0]) + " km/h. Strongest gust " + Math.round(gust[top]) + " km/h at " + graphTime(top) + ".",
    graphKey("#6FE0C0", "Wind, km/h") + graphKey("#C9A6FF", "Gusts"),
    graphFrame(graphLine(gust, y, "#C9A6FF", true) + graphLine(wind, y, "#6FE0C0", false) +
      graphNumbers(gust, y, "", function () { return false; }) + graphNumbers(wind, y, "", function (i) { return y(wind[i]) < 184; }) + arrows, false)];
}
function graphHumid() {
  let wet = graphList("relative_humidity_2m"), y = graphScale(0, 100, 50, 206), dry = graphPeak(wet, -1), damp = graphPeak(wet, 1);
  let under = '<polygon fill="#4FA3F7" opacity="0.2" points="' + graphX(0) + ',206 ' + wet.map(function (v, i) { return graphX(i) + "," + y(v).toFixed(1); }).join(" ") + ' ' + graphX(wet.length - 1) + ',206"/>';
  return ["Driest " + wet[dry] + "% at " + graphTime(dry) + ", most humid " + wet[damp] + "% at " + graphTime(damp) + ".",
    graphKey("#4FA3F7", "Humidity"), graphFrame(under + graphLine(wet, y, "#4FA3F7", false) + graphNumbers(wet, y, "%", function () { return false; }), false)];
}
function graphUv() {
  let uv = graphList("uv_index"), y = graphScale(0, Math.max(6, ...uv), 50, 206), top = graphPeak(uv, 1), draw = "";
  let colours = { "Low": "#7BD88F", "Moderate": "#FFD84D", "High": "#FF9F43", "Very high": "#FF5C5C", "Extreme": "#C77DFF" };
  uv.forEach(function (v, i) {
    let n = Math.round(v), tall = 206 - y(v);
    draw += '<rect x="' + (graphX(i) - 14) + '" y="' + y(v) + '" width="28" height="' + tall + '" rx="5" fill="' + colours[uvWord(n)] + '"/>';
    if (v > 0) draw += '<text x="' + graphX(i) + '" y="' + (y(v) - 7) + '">' + n + '</text>';
  });
  let most = Math.round(uv[top]);
  return ["Highest " + most + " (" + uvWord(most) + ")" + (uv[top] > 0 ? " at " + graphTime(top) : "") + ".",
    Object.keys(colours).map(function (name) { return graphKey(colours[name], name); }).join(" "), graphFrame(draw, false)];
}

function graphFour() {
  let q = graphData.minutely_15, now = graphNow(), from = 0, bars = "", first = -1, last = -1, cm = 0, any = false;

  while (from < q.time.length && q.time[from] <= now) from++;
  let most = Math.max(0.5, ...q.precipitation.slice(from, from + 16));
  for (let i = 0; i < 16; i++) {
    let mm = q.precipitation[from + i] || 0, snow = q.snowfall[from + i] || 0;
    if (mm > 0 || snow > 0) { if (first < 0) first = i; last = i; if (snow > 0) any = true; cm += snow; }
    let tall = mm > 0 || snow > 0 ? Math.max(6, mm / most * 80) : 2;
    bars += '<rect x="' + (12 + i * 21.5) + '" y="' + (96 - tall) + '" width="15" height="' + tall + '" rx="' + (tall > 5 ? 4 : 1) + '" fill="' + (snow > 0 ? "#FFFFFF" : mm > 0 ? "#4FA3F7" : "rgba(255,255,255,0.3)") + '"/>';
  }
  for (let h = 0; h <= 4; h++) bars += '<text class="gtime" x="' + (18 + h * 81) + '" y="116">' + (h == 0 ? "Now" : h + " h") + '</text>';
  let clockAt = function (i) { return i <= 0 ? "now" : q.time[from + i - 1].substring(11, 16); };
  let say = first < 0 ? "No rain or snow for the next 4 hours." :
    (any ? "Snow" : "Rain") + (first == 0 ? " now" : " from about " + clockAt(first)) + (last == 15 ? ", still going in 4 hours" : " until about " + clockAt(last + 1)) + (cm >= 0.1 ? ", about " + cm.toFixed(1) + " cm" : "") + ".";
  return '<p class="dplabel">Next 4 hours</p><div class="dpcard" id="g4"><p class="gsay">' + say + '</p><svg viewBox="0 0 360 122">' + bars + '</svg></div>';
}

function drawGraph() {
  let now = graphNow().substring(0, 13);
  graphFrom = Math.max(0, graphData.hourly.time.findIndex(function (t) { return t.substring(0, 13) == now; }));
  document.getElementById("gpicks").innerHTML = Object.keys(graphKinds).map(function (k) {
    return '<div class="' + (k == graphKind ? "yes" : "") + '" onclick="pickGraph(\'' + k + '\')">' + graphKinds[k][0] + '<small>' + graphKinds[k][1] + '</small></div>';
  }).join("");
  document.getElementById("gptitle").innerHTML = '<h2>Graphs</h2><small>Next 48 hours · ' + place + '</small>';
  let made = { temp: graphTemp, wet: graphWet, wind: graphWind, humid: graphHumid, uv: graphUv }[graphKind]();
  document.getElementById("graphbody").innerHTML = (graphKind == "wet" ? graphFour() + '<p class="dplabel">Next 48 hours</p>' : "") +
    '<div class="dpcard"><p class="gsay">' + made[0] + '</p><p class="gkey">' + made[1] + '</p><div id="gscroll">' + made[2] + '</div></div>';
}

function pickGraph(kind) {
  let old = document.getElementById("gscroll"), at = old ? old.scrollLeft : 0;
  graphKind = kind;
  drawGraph();
  document.getElementById("gscroll").scrollLeft = at;
}
async function openGraphs(kind) {
  graphKind = kind;
  let page = document.getElementById("graphpage");
  page.scrollTop = 0;
  page.classList.add("open");
  if (!graphData || graphFor != lat + "," + lon) document.getElementById("graphbody").innerHTML = '<p class="dpwait">Loading…</p>';
  try {
    await graphFetch();
    drawGraph();
  } catch (e) {
    document.getElementById("graphbody").innerHTML = '<p class="dpwait">No internet - close this and try again in a moment.</p>';
  }
}

async function graphFresh() {
  graphWhen = 0;
  try {
    await graphFetch();
    pickGraph(graphKind);
  } catch (e) { }
}

function graphsUnder() {
  let page = document.getElementById("graphpage");
  page.style.transition = "none";
  openGraphs(graphKind);
  page.offsetWidth;
  page.style.transition = "";
}
function closeGraphs() {
  document.getElementById("graphpage").classList.remove("open");
}

(function () {
  let page = document.createElement("div");
  page.id = "graphpage";
  page.innerHTML = '<div class="dphead"><div id="gptitle"></div><div class="dpx" onclick="closeGraphs()">✕</div></div><div id="gpicks"></div><div id="graphbody"></div>';
  document.body.appendChild(page);
  let link = document.createElement("div");
  link.id = "graphlink";
  link.textContent = "📈 Graphs ›";
  link.onclick = function () { openGraphs("temp"); };
  document.getElementById("hours").after(link);
  document.getElementById("hours").addEventListener("click", function () { openGraphs("temp"); });
  document.getElementById("wheel").addEventListener("click", function () { openGraphs("wet"); });

  window.addEventListener("touchend", function (e) {
    if (!e.target.closest("#graphpage")) return;
    e.stopPropagation();
    if (e.target.closest("#gscroll")) return;
    let dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(dy)) return;
    if (dx > 0) { go(3); closeGraphs(); return; }
    openSettings();

    setTimeout(function () { if (document.querySelector("#settings.open")) closeGraphs(); }, 400);
  }, true);
})();
