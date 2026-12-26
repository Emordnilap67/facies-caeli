# Facies Caeli

*"The face of the sky"* - from Matthew 16:3, "you know how to read the face of the sky." An Android weather app and home-screen widget.

So this is my weather app. I wrote it myself, one piece at a time, learning the code as I went. It takes the look I like best from the big weather apps and puts it all in one place, no ads, no account.

## What it does

- **Today** - a wheel for the next hour, minute by minute: sixty ticks round the temperature, blue for rain and white for snow, and one line that says it plainly ("Snow starting in about 30 min"). Feels like, the high and low, the next 24 hours you can swipe through, and cards for sunrise and sunset, wind and gusts, pressure, humidity, visibility and UV
- **7 Days** - each day with its picture, a bar from its low to its high, the chance of rain or snow, and morning, afternoon, evening and night. The week in one sentence, and a graph of the highs and lows
- **14 Days** - two weeks, day and night pictures, snow in cm or rain in mm, and how next week compares to this one
- **Tap a day** - any day on 7 Days or 14 Days opens its own page: a Day card and a Night card (the high or low, feels like, the chance, how much snow or rain, wind, gusts, cloud, UV), Environment Canada's words for the next week or so, that day's hours, and sunrise, sunset and daylight. Swipe or tap the arrows for the next day
- **Environment Canada** - in Canada, the measured temperature at the nearest station, wind chill or humidex, the normal high and low, the forecasters' own words for tonight, and their warnings as a banner when there is one
- **No internet?** - it says so, shows the last weather it had if it's open, and tries again by itself
- **The sky moves** - the background matches the weather: snow falls, rain streaks, stars twinkle at night, clouds drift
- **Sideways too** - phones and tablets
- **The widget** - the sky picture for the weather, the temperature, the next hours and the week. It keeps the last forecast when you're offline and fills in by itself when the internet comes back
- **The temperature in your status bar** - a quiet card that stays in your notifications: the temperature right up top in the status bar, and pulled down, feels-like, high and low, wind, the chance of rain, the next three hours and the next three days. It updates itself every 15 minutes (and when you open the app) - no button to press. It shows on the lock screen too, and it works without the widget
- **Settings** - the ⚙ at the end of the tabs (or swipe to it - the pages go round): the status bar card on or off, forecast pop-ups every 15 minutes to 3 hours or once a day at a time you pick, one switch for all the other pop-ups (Environment Canada warnings, rain or snow starting) with a switch for each, and quiet hours with no pop-ups

## Where the weather comes from

Two free sources, no key needed: **Open-Meteo** for the numbers (hours, days, the minute-by-minute wheel) and **Environment Canada** for the measured reading, warnings and forecast words. The app asks for your location once; with location off it shows Winnipeg.

## Install

Grab the APK from the **Releases** page and open it. Updates install right over the top. For the widget to refresh while your phone sleeps, set the app's battery use to **Unrestricted**.

## Building it yourself

`bash tools/build-ci.sh` with the Android SDK and Java 17 - it makes `out/FaciesCaeli-<version>.apk`. GitHub builds it the same way every time a version tag is pushed.

## Licence

GPL-3.0.
