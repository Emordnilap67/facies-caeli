let weatherAt = 0, weatherTries = 0, weatherTimer = 0;
function weather() {
  weatherTries = 0;
  return getWeather();
}
function getWeather() {
  return showWeather().then(weatherOk, weatherFailed);
}
function weatherOk() {
  weatherAt = Date.now();
  clearTimeout(weatherTimer);
  let note = document.getElementById("offline");
  if (note) note.remove();
  if (window.airFresh) airFresh();
  if (document.querySelector("#graphpage.open")) graphFresh();

  let day = document.getElementById("daypage");
  if (day && day.classList.contains("open")) {
    dayWhen = 0;
    openDay(dayAt, dayLast);
  }
}
function weatherFailed() {
  let temp = document.getElementById("temp");
  if (temp.textContent == "Loading..." || temp.textContent == "📡") {

    temp.textContent = "📡";
    document.getElementById("words").textContent = "No internet";
    document.getElementById("feels").textContent = "Trying again by itself";
  } else {

    let note = document.getElementById("offline");
    if (!note) {
      note = document.createElement("p");
      note.id = "offline";
      note.style.cssText = "text-align: center; font-size: 13px; opacity: 0.85; margin: 4px 0 0;";
      document.getElementById("now").prepend(note);
    }
    note.textContent = "📡 No internet" + (weatherAt ? " - this is the weather from " +
      new Date(weatherAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : "");
  }

  clearTimeout(weatherTimer);
  if (weatherTries < 10) {
    weatherTries++;
    weatherTimer = setTimeout(getWeather, 30000);
  }
}
window.addEventListener("online", function () {
  weather();
});

function goBack() {
  let day = document.getElementById("daypage"), set = document.getElementById("settings");
  if (document.querySelector("#airpage.open")) { closeAir(); return true; }
  if (document.querySelector("#graphpage.open")) { closeGraphs(); return true; }
  if (day && day.classList.contains("open")) { closeDay(); return true; }
  if (set && set.classList.contains("open")) { closeSettings(); return true; }
  if (tab != 0) { go(0); return true; }
  return false;
}

function wholeMinutes(data) {
  data.daily.daylight_duration = data.daily.daylight_duration.map(function (s) {
    return 60 * Math.round(s / 60);
  });
}
