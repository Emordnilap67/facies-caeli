let dayData = null, dayEc = null, dayFor = "", dayWhen = 0, dayAt = 0, dayLast = 6;

async function dayFetch() {
  if (dayData && dayFor == lat + "," + lon && Date.now() - dayWhen < 15 * 60 * 1000) return;
  let link = "https://api.open-meteo.com/v1/forecast?latitude=" + lat + "&longitude=" + lon +
    "&hourly=temperature_2m,apparent_temperature,weather_code,precipitation_probability,rain,snowfall,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,is_day" +
    "&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset,daylight_duration,uv_index_max,weather_code,precipitation_probability_max&timezone=auto&forecast_days=16";
  dayData = await (await fetch(link)).json();
  wholeMinutes(dayData);
  dayFor = lat + "," + lon;
  dayWhen = Date.now();
  dayEc = null;
  try {
    let box = (lon - 0.9) + "," + (lat - 0.6) + "," + (+lon + 0.9) + "," + (+lat + 0.6);
    let ec = await (await fetch("https://api.weather.gc.ca/collections/citypageweather-realtime/items?f=json&lang=en&properties=forecastGroup.forecasts.period.textForecastName.en,forecastGroup.forecasts.textSummary.en&bbox=" + box)).json();
    let far = 99;
    for (let f of ec.features) {
      let gap = Math.hypot(f.geometry.coordinates[0] - lon, f.geometry.coordinates[1] - lat);
      if (f.properties.forecastGroup && gap < far) { far = gap; dayEc = f.properties.forecastGroup.forecasts; }
    }
  } catch (e) { dayEc = null; }
}

function dayWords(d, night) {
  if (!dayEc || d > 6) return "";
  let name = new Date(dayData.daily.time[d] + "T12:00").toLocaleDateString("en-CA", { weekday: "long" }) + (night ? " night" : "");
  for (let f of dayEc) if (f.period.textForecastName.en == name) return f.textSummary.en;
  for (let f of dayEc) if (d == 0 && f.period.textForecastName.en == (night ? "Tonight" : "Today")) return f.textSummary.en;
  return "";
}

function dayPart(a, b) {
  let h = dayData.hourly, p = { hi: -99, lo: 99, fhi: -99, flo: 99, pop: 0, snow: 0, rain: 0, cloud: 0, wind: 0, dir: 0, gust: 0, uv: 0, code: 0, n: 0 };
  for (let i = a; i <= b && i < h.time.length; i++) {
    if (h.temperature_2m[i] == null) continue;
    p.n++;
    p.hi = Math.max(p.hi, h.temperature_2m[i]);
    p.lo = Math.min(p.lo, h.temperature_2m[i]);
    p.fhi = Math.max(p.fhi, h.apparent_temperature[i]);
    p.flo = Math.min(p.flo, h.apparent_temperature[i]);
    p.pop = Math.max(p.pop, h.precipitation_probability[i] || 0);
    p.snow += h.snowfall[i] || 0;
    p.rain += h.rain[i] || 0;
    p.cloud += h.cloud_cover[i] || 0;
    if (h.wind_speed_10m[i] >= p.wind) { p.wind = h.wind_speed_10m[i]; p.dir = h.wind_direction_10m[i]; }
    p.gust = Math.max(p.gust, h.wind_gusts_10m[i] || 0);
    p.uv = Math.max(p.uv, h.uv_index[i] || 0);
    p.code = Math.max(p.code, h.weather_code[i]);
  }
  p.cloud = p.n ? Math.round(p.cloud / p.n) : 0;
  return p;
}

function dayCard(night, p, said) {
  let amount = [];
  if (p.snow >= 0.1) amount.push(p.snow.toFixed(1) + " cm snow");
  if (p.rain >= 0.1) amount.push(p.rain.toFixed(1) + " mm rain");
  let facts = '<div><small>💧 Rain or snow</small><b>' + p.pop + '% chance</b></div>' +
    '<div><small>🌨️ How much</small><b>' + (amount.join(" + ") || (p.snow + p.rain > 0 ? "A trace" : "None")) + '</b></div>' +
    '<div><small>💨 Wind</small><b>' + compass(p.dir) + ' ' + Math.round(p.wind) + ' km/h</b></div>' +
    '<div><small>🌬️ Gusts</small><b>' + Math.round(p.gust) + ' km/h</b></div>' +
    '<div><small>☁️ Cloud cover</small><b>' + p.cloud + '%</b></div>' +
    (night ? '' : '<div><small>😎 UV index</small><b>' + Math.round(p.uv) + ' ' + uvWord(p.uv) + '</b></div>');
  return '<div class="dpcard"><div class="dptop"><span class="dpicon">' + icon(p.code, !night) + '</span><div><b>' + (night ? "NIGHT" : "DAY") + '</b>' +
    '<div class="dpbig">' + Math.round(night ? p.lo : p.hi) + '°</div><small>' + (night ? "Low" : "High") + ' · Feels like ' + Math.round(night ? p.flo : p.fhi) + '°</small></div></div>' +
    '<p class="dpsaid">' + (said ? '🍁 ' + said : words(p.code)) + '</p><div class="dpfacts">' + facts + '</div></div>';
}

function drawDay() {
  let x = dayData, d = dayAt, h = x.hourly;
  let date = new Date(x.daily.time[d] + "T12:00");
  document.getElementById("dptitle").innerHTML = '<h2>' + (d == 0 ? "Today" : date.toLocaleDateString("en-CA", { weekday: "long" })) + '</h2>' +
    '<small>' + date.toLocaleDateString("en-CA", { month: "long", day: "numeric" }) + ' · ' + place + '</small>';
  document.getElementById("dpprev").classList.toggle("off", d == 0);
  document.getElementById("dpnext").classList.toggle("off", d == dayLast);
  let day = dayPart(d * 24 + 7, d * 24 + 18), night = dayPart(d * 24 + 19, d * 24 + 30);
  let strip = "", now = new Date(Date.now() + x.utc_offset_seconds * 1000).toISOString().substring(0, 13);
  for (let i = d * 24; i < d * 24 + 24; i++) {
    if (h.time[i].substring(0, 13) < now) continue;
    strip += '<div class="hour">' + h.time[i].substring(11, 16) + '<div class="hicon">' + icon(h.weather_code[i], h.is_day[i] == 1) + '</div>' +
      '<div class="htemp">' + Math.round(h.temperature_2m[i]) + '°</div>💧 ' + (h.precipitation_probability[i] || 0) + '%</div>';
  }
  let light = x.daily.daylight_duration[d];
  document.getElementById("daybody").innerHTML =
    '<div id="daycards">' + dayCard(false, day, dayWords(d, false)) + dayCard(true, night, dayWords(d, true)) + '</div>' +
    '<p class="dplabel">Hour by hour</p><div id="dayhours">' + strip + '</div>' +
    '<div class="dpcard dpsun"><div><small>🌅 Sunrise</small><b>' + x.daily.sunrise[d].substring(11, 16) + '</b></div>' +
    '<div><small>🌇 Sunset</small><b>' + x.daily.sunset[d].substring(11, 16) + '</b></div>' +
    '<div><small>⏱️ Daylight</small><b>' + Math.floor(light / 3600) + ' h ' + Math.round(light % 3600 / 60) + ' m</b></div></div>';
  document.getElementById("daypage").scrollTop = 0;
}

async function openDay(d, last) {
  dayAt = d;
  dayLast = last;
  document.getElementById("dptitle").innerHTML = "";
  document.getElementById("daybody").innerHTML = '<p class="dpwait">Loading…</p>';
  document.getElementById("daypage").classList.add("open");
  try {
    await dayFetch();
    drawDay();
  } catch (e) {
    document.getElementById("daybody").innerHTML = '<p class="dpwait">No internet - close this and try again in a moment.</p>';
  }
}
function closeDay() {
  document.getElementById("daypage").classList.remove("open");
}

function stepDay(n) {
  if (!dayData || dayAt + n < 0 || dayAt + n > dayLast) return;
  dayAt += n;
  drawDay();
}

(function () {
  let page = document.createElement("div");
  page.id = "daypage";
  page.innerHTML = '<div class="dphead"><div id="dptitle"></div><div class="dpx" id="dpprev" onclick="stepDay(-1)">‹</div>' +
    '<div class="dpx" id="dpnext" onclick="stepDay(1)">›</div><div class="dpx" onclick="closeDay()">✕</div></div><div id="daybody"></div>';
  page.addEventListener("touchend", function (e) {
    e.stopPropagation();
    if (e.target.closest("#dayhours")) return;
    let dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) stepDay(dx < 0 ? 1 : -1);
  });
  document.body.appendChild(page);
  document.getElementById("week").addEventListener("click", function (e) {
    let row = e.target.closest(".day");
    if (row) openDay([].indexOf.call(this.children, row), 6);
  });
  document.getElementById("two").addEventListener("click", function (e) {
    let row = e.target.closest(".day");
    if (row) openDay([].indexOf.call(this.children, row), 13);
  });
})();
