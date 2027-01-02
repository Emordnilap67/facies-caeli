package io.github.emordnilap67.faciescaeli;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.URL;
import java.net.URLConnection;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

public class Popup extends BroadcastReceiver {
    static final String RING = "io.github.emordnilap67.faciescaeli.FORECAST";

    @Override
    public void onReceive(final Context context, Intent why) {
        book(context);
        if (!RING.equals(why.getAction())) return;
        final PendingResult done = goAsync();
        new Thread(new Runnable() {
            public void run() {
                try { forecast(context); } catch (Exception no) { }
                done.finish();
            }
        }).start();
    }

    static void book(Context context) {
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        PendingIntent ring = PendingIntent.getBroadcast(context, 3, new Intent(context, Popup.class).setAction(RING),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        alarms.cancel(ring);
        if (!on(context, "popDay", "off")) return;
        int at = Settings.minutes(setting(context, "popAt", "07:00"));
        Calendar when = Calendar.getInstance();
        when.set(Calendar.HOUR_OF_DAY, at / 60);
        when.set(Calendar.MINUTE, at % 60);
        when.set(Calendar.SECOND, 0);
        when.set(Calendar.MILLISECOND, 0);
        if (when.getTimeInMillis() < System.currentTimeMillis() + 60000) when.add(Calendar.DAY_OF_YEAR, 1);

        int every = Integer.parseInt(setting(context, "popEvery", "0"));
        long step = every * 60000L, off = java.util.TimeZone.getDefault().getOffset(System.currentTimeMillis());
        if (every > 0) when.setTimeInMillis(((System.currentTimeMillis() + off) / step + 1) * step - off);
        if (Build.VERSION.SDK_INT >= 31 && !alarms.canScheduleExactAlarms()) alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when.getTimeInMillis(), ring);
        else alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when.getTimeInMillis(), ring);
    }

    static void forecast(Context context) throws Exception {
        if (!on(context, "popDay", "off") || Settings.quiet(context)) return;
        SharedPreferences place = context.getSharedPreferences("place", Context.MODE_PRIVATE);
        String answer;
        try {
            answer = WeatherWidget.get("https://api.open-meteo.com/v1/forecast?latitude=" + place.getString("lat", "49.8951")
                    + "&longitude=" + place.getString("lon", "-97.1384") + WeatherWidget.LINK);
            new JSONObject(answer).getJSONObject("daily");
        } catch (Exception e) {
            answer = place.getString("last", null);
            if (answer == null) return;
        }
        JSONObject daily = new JSONObject(answer).getJSONObject("daily");
        Calendar day = Calendar.getInstance();
        boolean later = day.get(Calendar.HOUR_OF_DAY) >= 15;
        if (later) day.add(Calendar.DAY_OF_YEAR, 1);
        int d = dayIndex(daily, new SimpleDateFormat("yyyy-MM-dd", Locale.ENGLISH).format(day.getTime()));
        if (d < 0) return;
        int code = daily.getJSONArray("weather_code").getInt(d);
        show(context, 3, WeatherWidget.icon(code, true), WeatherWidget.icon(code, true) + " " + (later ? "Tomorrow" : "Today") + ": " + WeatherWidget.words(code),
                "High " + WeatherWidget.deg(daily.getJSONArray("temperature_2m_max").getDouble(d))
                + " · Low " + WeatherWidget.deg(daily.getJSONArray("temperature_2m_min").getDouble(d))
                + " · 💧 " + daily.getJSONArray("precipitation_probability_max").getInt(d) + "% · " + place.getString("name", "Winnipeg"), null);
    }

    static int dayIndex(JSONObject daily, String date) throws Exception {
        JSONArray days = daily.getJSONArray("time");
        for (int d = 0; d < days.length(); d++) if (days.getString(d).equals(date)) return d;
        return -1;
    }

    static void check(final Context context) {
        new Thread(new Runnable() {
            public void run() {
                try { warnings(context); } catch (Exception no) { }
                try { wet(context); } catch (Exception no) { }
            }
        }).start();
    }

    static void checkNow(Context context) {
        try { warnings(context); } catch (Exception no) { }
        try { wet(context); } catch (Exception no) { }
    }

    static void warnings(Context context) throws Exception {
        if (!on(context, "popWarn", "on") || !on(context, "pops", "on")) return;
        SharedPreferences place = context.getSharedPreferences("place", Context.MODE_PRIVATE);
        SharedPreferences told = context.getSharedPreferences("told", Context.MODE_PRIVATE);
        double lat = Double.parseDouble(place.getString("lat", "49.8951")), lon = Double.parseDouble(place.getString("lon", "-97.1384"));
        JSONObject town = nearest(new JSONObject(read("https://api.weather.gc.ca/collections/citypageweather-realtime/items?f=json&lang=en&properties=warnings&bbox="
                + (lon - 0.9) + "," + (lat - 0.6) + "," + (lon + 0.9) + "," + (lat + 0.6))).getJSONArray("features"), lat, lon);
        if (town == null) return;
        JSONArray list = town.getJSONObject("properties").optJSONArray("warnings");
        String before = "|" + told.getString("warnings", ""), keep = "", fresh = "", link = null;
        int count = 0;
        for (int i = 0; list != null && i < list.length(); i++) {
            JSONObject w = list.getJSONObject(i);
            JSONObject type = w.optJSONObject("type"), url = w.optJSONObject("url");
            if (type != null && type.optString("en").equals("ended")) continue;
            String name = w.getJSONObject("description").getString("en");
            if (before.contains("|" + name + "|")) keep += name + "|";
            else {
                fresh += name + "|";
                count++;
                if (link == null && url != null) link = url.optString("en", null);
            }
        }
        if (count > 0 && !Settings.quiet(context)) {
            String first = fresh.substring(0, fresh.indexOf("|"));
            show(context, 5, "⚠", "⚠️ " + first.charAt(0) + first.substring(1).toLowerCase(),
                    (count > 1 ? "+ " + (count - 1) + " more · " : "") + "Environment Canada · " + place.getString("name", "Winnipeg") + " · Tap for the details", link);
            keep += fresh;
        }
        told.edit().putString("warnings", keep).apply();
    }

    static JSONObject nearest(JSONArray towns, double lat, double lon) throws Exception {
        JSONObject best = null;
        double far = 99;
        for (int i = 0; i < towns.length(); i++) {
            JSONArray xy = towns.getJSONObject(i).getJSONObject("geometry").getJSONArray("coordinates");
            double gap = Math.hypot(xy.getDouble(0) - lon, xy.getDouble(1) - lat);
            if (gap < far) { far = gap; best = towns.getJSONObject(i); }
        }
        return best;
    }

    static void wet(Context context) throws Exception {
        if (!on(context, "popWet", "on") || !on(context, "pops", "on")) return;
        SharedPreferences place = context.getSharedPreferences("place", Context.MODE_PRIVATE);
        SharedPreferences told = context.getSharedPreferences("told", Context.MODE_PRIVATE);
        JSONObject quarters = new JSONObject(WeatherWidget.get("https://api.open-meteo.com/v1/forecast?latitude=" + place.getString("lat", "49.8951")
                + "&longitude=" + place.getString("lon", "-97.1384") + "&minutely_15=precipitation,snowfall&forecast_minutely_15=5&timezone=auto")).getJSONObject("minutely_15");
        int first = firstWet(quarters);
        if (first < 0) { told.edit().putBoolean("wet", false).apply(); return; }
        if (told.getBoolean("wet", false)) return;
        told.edit().putBoolean("wet", true).apply();
        if (first == 0 || Settings.quiet(context)) return;
        boolean snow = quarters.getJSONArray("snowfall").optDouble(first, 0) > 0;
        Date start = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm", Locale.ENGLISH).parse(quarters.getJSONArray("time").getString(first));
        long min = Math.max(1, (start.getTime() - System.currentTimeMillis()) / 60000);
        show(context, 4, snow ? "❄" : "☔", (snow ? "🌨️ Snow" : "🌧️ Rain") + " starting around " + new SimpleDateFormat("h:mm a", Locale.ENGLISH).format(start),
                "In about " + min + " min · " + place.getString("name", "Winnipeg"), null);
    }

    static int firstWet(JSONObject quarters) throws Exception {
        JSONArray rain = quarters.getJSONArray("precipitation"), snow = quarters.getJSONArray("snowfall");
        for (int k = 0; k < rain.length(); k++) if (rain.optDouble(k, 0) > 0 || snow.optDouble(k, 0) > 0) return k;
        return -1;
    }

    static void show(Context context, int id, String mark, String title, String text, String link) {
        NotificationManager bar = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        bar.createNotificationChannel(new NotificationChannel("pop", "Weather pop-ups", NotificationManager.IMPORTANCE_HIGH));
        Intent open = link == null ? new Intent(context, MainActivity.class) : new Intent(Intent.ACTION_VIEW, Uri.parse(link));
        bar.notify(id, new Notification.Builder(context, "pop")
                .setSmallIcon(Ongoing.number(mark))
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setContentIntent(PendingIntent.getActivity(context, id, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE))
                .setAutoCancel(true)

                .setOnlyAlertOnce(id == 3 && !setting(context, "popEvery", "0").equals("0"))
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .build());
    }

    static String setting(Context context, String key, String fallback) {
        String saved = context.getSharedPreferences("settings", Context.MODE_PRIVATE).getString(key, "");
        return saved.isEmpty() ? fallback : saved;
    }

    static boolean on(Context context, String key, String fallback) {
        return setting(context, key, fallback).equals("on");
    }

    static String read(String link) throws Exception {
        URLConnection conn = new URL(link).openConnection();
        conn.setConnectTimeout(8000);
        conn.setReadTimeout(8000);
        BufferedReader in = new BufferedReader(new InputStreamReader(conn.getInputStream(), "UTF-8"));
        StringBuilder all = new StringBuilder();
        String line;
        while ((line = in.readLine()) != null) all.append(line).append('\n');
        in.close();
        return all.toString();
    }
}
