let airData = null, airFor = "", airWhen = 0;
const airColours = ["#33D1FF", "#2FB4E6", "#4C9BE0", "#FFF04D", "#FFCC00", "#FF9933", "#FF7A7A", "#FF5252", "#F03A3A", "#D92B2B", "#C2185B"];

const airKinds = {
  pm2_5: ["Fine dust (PM2.5)", "Smoke, exhaust, wood stoves", 15],
  pm10: ["Coarse dust (PM10)", "Roads, sand, pollen", 45],
  ozone: ["Ozone", "Sun on exhaust, mostly in summer", 100],
  nitrogen_dioxide: ["Nitrogen dioxide", "Cars, trucks, furnaces", 25],
  sulphur_dioxide: ["Sulphur dioxide", "Factories, smelters", 40],
  carbon_monoxide: ["Carbon monoxide", "Engines, fires", 4000]
};

const airAdvice = {
  "Low": ["Ideal air quality for outdoor activities.",
    "Enjoy your usual outdoor activities."],
  "Moderate": ["No need to modify your usual outdoor activities unless you experience symptoms such as coughing and throat irritation.",
    "Consider reducing or rescheduling strenuous activities outdoors if you are experiencing symptoms."],
  "High": ["Consider reducing or rescheduling strenuous activities outdoors if you experience symptoms such as coughing and throat irritation.",
    "Reduce or reschedule strenuous activities outdoors. Children and the elderly should also take it easy."],
  "Very high": ["Reduce or reschedule strenuous activities outdoors, especially if you experience symptoms such as coughing and throat irritation.",
    "Avoid strenuous activities outdoors. Children and the elderly should also avoid outdoor physical exertion."]
};

function airWhole(v) { return Math.min(11, Math.max(1, Math.round(v))); }
function airShow(v) { return airWhole(v) > 10 ? "10+" : String(airWhole(v)); }
function airColour(v) { return airColours[airWhole(v) - 1]; }
function airRisk(v) {
  let n = airWhole(v);
  return n <= 3 ? "Low" : n <= 6 ? "Moderate" : n <= 10 ? "High" : "Very high";
}

async function airCanada() {
  let site = "https://api.weather.gc.ca/collections/", best = null, far = 99;
  let box = (lon - 0.9) + "," + (lat - 0.6) + "," + (+lon + 0.9) + "," + (+lat + 0.6);
  let seen = await (await fetch(site + "aqhi-observations-realtime/items?f=json&lang=en&latest=true&limit=100&bbox=" + box)).json();
  for (let f of seen.features) {
    let p = f.properties, gap = Math.hypot(f.geometry.coordinates[0] - lon, f.geometry.coordinates[1] - lat);

    if (p.aqhi == null || Date.now() - Date.parse(p.observation_datetime) > 3 * 3600 * 1000) continue;
    if (gap < far) { far = gap; best = p; }
  }
  if (!best) return null;
  let found = { now: best.aqhi, at: Date.parse(best.observation_datetime), from: "Environment Canada, " + best.location_name_en, note: best.special_notes_en || "", hours: [] };
  try {
    let next = await (await fetch(site + "aqhi-forecasts-realtime/items?f=json&lang=en&skipGeometry=true&properties=forecast_datetime,publication_datetime,aqhi&sortby=-publication_datetime&limit=120&location_id=" + best.location_id)).json();
    let had = {};

    for (let f of next.features) {
      let p = f.properties, time = Date.parse(p.forecast_datetime);
      if (p.aqhi == null || !(time > Date.now()) || had[time]) continue;
      had[time] = true;
      found.hours.push({ time: time, v: p.aqhi });
    }
    found.hours.sort(function (a, b) { return a.time - b.time; });
  } catch (e) { }
  return found;
}

function airGuess(om) {
  let h = om.hourly, hours = [], now = null;
  let mean = function (name, i) {
    let list = h[name].slice(Math.max(0, i - 2), i + 1).filter(function (v) { return v != null; });
    return list.length ? list.reduce(function (a, b) { return a + b; }, 0) / list.length : 0;
  };
  for (let i = 0; i < h.time.length; i++) {
    if (h.pm2_5[i] == null) continue;
    let time = Date.parse(h.time[i] + "Z") - om.utc_offset_seconds * 1000;

    let v = 1000 / 10.4 * (Math.exp(0.000537 * mean("ozone", i) / 1.96) + Math.exp(0.000871 * mean("nitrogen_dioxide", i) / 1.88) + Math.exp(0.000487 * mean("pm2_5", i)) - 3);

    v = Math.max(v, h.pm2_5[i] / 10);
    if (time <= Date.now()) now = { time: time, v: v };
    else if (hours.length < 48) hours.push({ time: time, v: v });
  }
  return now ? { now: now.v, at: now.time, from: "Estimated from the forecast", note: "", hours: hours } : null;
}

async function airFetch() {
  let spot = lat + "," + lon;
  if (airData && airFor == spot && Date.now() - airWhen < 15 * 60 * 1000) return;
  let link = "https://air-quality-api.open-meteo.com/v1/air-quality?latitude=" + lat + "&longitude=" + lon +
    "&current=us_aqi," + Object.keys(airKinds).join(",") + "&hourly=pm2_5,ozone,nitrogen_dioxide&timezone=auto&forecast_days=4";
  let both = await Promise.all([
    airCanada().catch(function () { return null; }),
    fetch(link).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
  ]);
  let made = both[0] || (both[1] ? airGuess(both[1]) : null);
  if (!made) throw new Error("no air quality");
  made.bits = both[1] ? both[1].current : null;
  made.shift = both[1] ? both[1].utc_offset_seconds * 1000 : -new Date().getTimezoneOffset() * 60000;

  if (spot != lat + "," + lon) return airFetch();
  airData = made;
  airFor = spot;
  airWhen = Date.now();
}

function airTime(time) {
  let there = new Date(time + airData.shift).toISOString(), today = new Date(Date.now() + airData.shift).toISOString();
  let name = new Date(there.substring(0, 10) + "T12:00").toLocaleDateString("en-CA", { weekday: "short" });
  return (there.substring(0, 10) == today.substring(0, 10) ? "" : name + " ") + there.substring(11, 16);
}
function airNumber(v) { return '<span class="airnum" style="background:' + airColour(v) + '">' + airShow(v) + '</span>'; }

function drawAirCard() {
  let box = document.getElementById("aircard");
  box.innerHTML = airNumber(airData.now) + '<div><b>🍃 Air quality</b><span class="big">' + airRisk(airData.now) + ' risk</span><small>' + airAhead() + '</small></div>';
  box.hidden = false;
}

function airAhead() {
  let list = airData.hours;
  if (!list.length) return airData.from;
  let top = list[0], low = list[0], now = airWhole(airData.now), end = airTime(list[list.length - 1].time);
  for (let h of list) {
    if (airWhole(h.v) > airWhole(top.v)) top = h;
    if (airWhole(h.v) < airWhole(low.v)) low = h;
  }
  if (airWhole(top.v) > now) return "Goes up to " + airShow(top.v) + " (" + airRisk(top.v).toLowerCase() + " risk) at " + airTime(top.time);
  if (airWhole(low.v) < now) return "Goes down to " + airShow(low.v) + " (" + airRisk(low.v).toLowerCase() + " risk) at " + airTime(low.time);
  return "Stays at " + airShow(now) + " until " + end;
}

function airUs(n) {
  return n <= 50 ? "Good" : n <= 100 ? "Moderate" : n <= 150 ? "Unhealthy for sensitive groups" : n <= 200 ? "Unhealthy" : n <= 300 ? "Very unhealthy" : "Hazardous";
}

function airTiles() {
  let bits = airData.bits;
  if (!bits) return "";
  let tiles = "";
  for (let key in airKinds) {
    if (bits[key] == null) continue;
    let kind = airKinds[key], part = bits[key] / kind[2], colour = part <= 1 ? "#7BD88F" : part <= 2 ? "#FFD84D" : part <= 4 ? "#FF9F43" : "#FF5C5C";
    tiles += '<div><small>' + kind[0] + '</small><b>' + (bits[key] < 10 ? bits[key].toFixed(1) : Math.round(bits[key])) + ' µg/m³</b><p><i style="width:' + Math.min(100, part * 50) + '%; background:' + colour + '"></i></p>' +
      '<small>' + Math.round(part * 100) + '% of the guideline</small><small>' + kind[1] + '</small></div>';
  }
  return '<p class="dplabel">What is in the air</p><div class="dpcard"><div id="airbits">' + tiles + '</div><p class="airsay">The guideline is the limit the World Health Organization gives for a whole day (8 hours for ozone); half a bar is right at it.' +
    (bits.us_aqi == null ? "" : ' The US index, the one other apps show, is ' + Math.round(bits.us_aqi) + ' (' + airUs(bits.us_aqi).toLowerCase() + ').') + '</p></div>';
}

function drawAir() {
  let v = airData.now, risk = airRisk(v), here = airWhole(v);
  document.getElementById("airtitle").innerHTML = '<h2>Air quality</h2><small>' + place + '</small>';
  let scale = airColours.map(function (c, i) { return '<i class="' + (i + 1 == here ? "here" : "") + '" style="background:' + c + '"></i>'; }).join("");
  let strip = [{ time: 0, v: v }].concat(airData.hours).map(function (h) {
    return '<div><b>' + airShow(h.v) + '</b><i style="height:' + airWhole(h.v) * 8 + 'px; background:' + airColour(h.v) + '"></i><span>' + (h.time ? airTime(h.time).slice(-5) : "Now") + '</span></div>';
  }).join("");
  document.getElementById("airbody").innerHTML =
    '<div class="dpcard"><div class="airtop">' + airNumber(v) + '<div><b>' + risk + ' risk</b><small>' + airData.from + ' · ' + airTime(airData.at) + '</small></div></div>' +
    '<div id="airscale">' + scale + '</div><div id="airends"><span>1 Low</span><span>4 Moderate</span><span>7 High</span><span>10+</span></div>' +
    (airData.note ? '<p class="airsay">⚠️ ' + airData.note + '</p>' : '') +
    '<p class="airsay">' + airAdvice[risk][0] + '</p><p class="airsay"><b>With heart or breathing trouble:</b> ' + airAdvice[risk][1] + '</p></div>' +
    (airData.hours.length ? '<p class="dplabel">The hours ahead</p><div class="dpcard"><p class="gsay">' + airAhead() + '.</p><div id="airhours">' + strip + '</div></div>' : '') + airTiles();
}

async function airFresh() {
  try {
    await airFetch();
    drawAirCard();
    if (document.querySelector("#airpage.open")) drawAir();
  } catch (e) {

    if (airFor != lat + "," + lon) document.getElementById("aircard").hidden = true;
  }
}
function openAir() {
  let page = document.getElementById("airpage");
  page.scrollTop = 0;
  drawAir();
  page.classList.add("open");
  airFresh();
}
function closeAir() {
  document.getElementById("airpage").classList.remove("open");
}

(function () {
  let page = document.createElement("div");
  page.id = "airpage";
  page.innerHTML = '<div class="dphead"><div id="airtitle"></div><div class="dpx" onclick="closeAir()">✕</div></div><div id="airbody"></div>';
  document.body.appendChild(page);
  let box = document.createElement("div");
  box.id = "aircard";
  box.className = "card";
  box.hidden = true;
  box.onclick = openAir;
  document.getElementById("cards").after(box);

  window.addEventListener("touchend", function (e) {
    if (!e.target.closest("#airpage")) return;
    e.stopPropagation();
    if (e.target.closest("#airhours")) return;
    let dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (dx > 60 && dx > 2 * Math.abs(dy)) closeAir();
  }, true);

  if (weatherAt) airFresh();
})();
