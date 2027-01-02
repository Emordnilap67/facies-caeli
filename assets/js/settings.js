function setting(key, fallback) {
  let saved = window.Settings ? Settings.get(key) : localStorage.getItem(key);
  return saved ? saved : fallback;
}
function saveSetting(key, value) {
  if (window.Settings) Settings.set(key, value); else localStorage.setItem(key, value);
}

function clock(time) {
  let h = Number(time.substring(0, 2)), m = time.substring(3, 5);
  return (h % 12 || 12) + ":" + m + (h < 12 ? " AM" : " PM");
}
function quietLine() {
  if (setting("quiet", "off") != "on") return "Off - pop-ups can come any time";
  return "No pop-ups from " + clock(setting("quietFrom", "22:00")) + " to " + clock(setting("quietTo", "07:00"));
}
function drawSettings() {
  let on = setting("quiet", "off") == "on";
  let forecasts = setting("popDay", "off") == "on", pops = setting("pops", "on") == "on";
  document.getElementById("setlist").innerHTML =
    '<div class="setcard"><div class="setrow"><div><b>🌡️ Status bar</b><small>' + barLine() + '</small></div>' +
    '<div class="switch' + (setting("bar", "on") == "on" ? ' yes' : '') + '" onclick="flipBar()"><i></i></div></div></div>' +
    '<div class="setcard"><div class="setrow"><div><b>☀️ Forecasts</b><small>' + popLine() + '</small></div><div class="switch' + (forecasts ? ' yes' : '') + '" onclick="flipPop(\'popDay\', \'off\')"><i></i></div></div>' +
    '<div class="chips"' + dim(forecasts) + '>' + chip(15, "15 min") + chip(30, "30 min") + chip(60, "1 h") + chip(120, "2 h") + chip(180, "3 h") + chip(0, "Daily") + '</div>' +
    (setting("popEvery", "0") == "0" ? '<div class="settimes"' + dim(forecasts) + '><label>Every day at<input type="time" id="popAt" value="' + setting("popAt", "07:00") + '" onchange="pickTime(this); drawSettings()"></label></div>' : '') + '</div>' +
    '<div class="setcard"><div class="setrow"><div><b>🔔 Pop-ups</b><small>' + (pops ? 'On your screen for a moment, then with your notifications' : 'Off - no warnings, no rain or snow pop-ups') + '</small></div>' +
    '<div class="switch' + (pops ? ' yes' : '') + '" onclick="flipPop(\'pops\', \'on\')"><i></i></div></div><div' + dim(pops) + '>' +
    popRow("popWarn", "on", "⚠️ Weather warnings", "Environment Canada's, for where you are") +
    popRow("popWet", "on", "🌧️ Rain or snow starting", "When it starts within the hour") + '</div></div>' +
    '<div class="setcard"><div class="setrow"><div><b>🌙 Quiet hours</b><small id="quietline">' + quietLine() + '</small></div>' +
    '<div class="switch' + (on ? ' yes' : '') + '" onclick="flipQuiet()"><i></i></div></div>' +
    '<div class="settimes' + (on ? '' : ' dim') + '">' +
    '<label>From<input type="time" id="quietFrom" value="' + setting("quietFrom", "22:00") + '" onchange="pickTime(this)"></label>' +
    '<label>To<input type="time" id="quietTo" value="' + setting("quietTo", "07:00") + '" onchange="pickTime(this)"></label></div></div>';
}

function everyLine() {
  let m = Number(setting("popEvery", "0")), say = m < 60 ? m + " min" : m == 60 ? "hour" : m / 60 + " hours";
  return "Every " + say + " - it pops up once, then only its numbers change, no buzz";
}
function chip(minutes, name) {
  return '<div class="' + (setting("popEvery", "0") == String(minutes) ? 'yes' : '') + '" onclick="pickEvery(' + minutes + ')">' + name + '</div>';
}
function pickEvery(minutes) {
  saveSetting("popEvery", String(minutes));
  drawSettings();
}

function dim(on) { return on ? '' : ' style="opacity: 0.35; pointer-events: none"'; }

function popRow(key, fallback, name, line) {
  return '<div class="setrow" style="margin-top: 14px; padding-top: 12px; border-top: 1px solid rgba(255, 255, 255, 0.1)"><div><b>' + name + '</b><small>' + line + '</small></div>' +
    '<div class="switch' + (setting(key, fallback) == "on" ? ' yes' : '') + '" onclick="flipPop(\'' + key + '\', \'' + fallback + '\')"><i></i></div></div>';
}
function popLine() {
  if (setting("popDay", "off") != "on") return "Off";
  if (setting("popEvery", "0") != "0") return everyLine();
  return (setting("popAt", "07:00") >= "15:00" ? "Tomorrow's" : "Today's") + " weather at " + clock(setting("popAt", "07:00"));
}
function flipPop(key, fallback) {
  saveSetting(key, setting(key, fallback) == "on" ? "off" : "on");
  drawSettings();
}

function barLine() {
  return setting("bar", "on") == "on" ? "The temperature up top + the weather card" : "Off - the widget still updates";
}
function flipBar() {
  saveSetting("bar", setting("bar", "on") == "on" ? "off" : "on");
  drawSettings();
}
function flipQuiet() {
  saveSetting("quiet", setting("quiet", "off") == "on" ? "off" : "on");
  drawSettings();
}
function pickTime(box) {
  if (box.value) saveSetting(box.id, box.value);
  document.getElementById("quietline").textContent = quietLine();
}
function openSettings() {
  drawSettings();
  document.getElementById("settings").classList.add("open");
}
function closeSettings() {
  document.getElementById("settings").classList.remove("open");
}

document.addEventListener("touchend", function (e) {
  let dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;

  if (e.target.closest("#hours") && hoursSlide()) return;
  if (Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(dy)) return;
  let open = document.getElementById("settings").classList.contains("open");
  if (open && dx > 0) { go(3); graphsUnder(); closeSettings(); }
  if (!open && dx < 0 && tab == 3) openGraphs(graphKind);

  if (open && dx < 0) { closeSettings(); go(0); }
  if (!open && dx > 0 && tab == 0) openSettings();
}, true);

if (setting("every", "15") != "15") saveSetting("every", "15");

(function () {
  let gear = document.createElement("div");
  gear.className = "tab";
  gear.id = "gear";
  gear.innerHTML = "⚙️<span>Settings</span>";
  gear.onclick = openSettings;
  document.querySelector(".tabs").appendChild(gear);
  let sheet = document.createElement("div");
  sheet.id = "settings";
  sheet.innerHTML = '<div class="sethead"><h2>Settings</h2><div class="setx" onclick="closeSettings()">✕</div></div><div id="setlist"></div>';
  sheet.addEventListener("touchend", function (e) { e.stopPropagation(); });
  document.body.appendChild(sheet);
})();
