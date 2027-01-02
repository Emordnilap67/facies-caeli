package io.github.emordnilap67.faciescaeli;

import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.URL;
import java.net.URLConnection;
import java.text.SimpleDateFormat;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

public class WeatherWidget extends AppWidgetProvider {

    static final String LINK = ""
            + "&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day"
            + "&hourly=temperature_2m,apparent_temperature,weather_code,precipitation_probability,is_day"
            + "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise"
            + "&timezone=auto&forecast_days=7";

    @Override
    public void onReceive(Context context, Intent intent) {
        int[] ids = intent.getIntArrayExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS);
        if (AppWidgetManager.ACTION_APPWIDGET_UPDATE.equals(intent.getAction()) && (ids == null || ids.length == 0))
            onUpdate(context, AppWidgetManager.getInstance(context), new int[0]);
        else super.onReceive(context, intent);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        PendingResult done = goAsync();
        new Thread(new Runnable() {
            public void run() {
                String app = context.getPackageName();
                RemoteViews view = new RemoteViews(app, R.layout.widget);
                RemoteViews.RemoteCollectionItems.Builder items = new RemoteViews.RemoteCollectionItems.Builder();
                items.setViewTypeCount(3);

                SharedPreferences place = context.getSharedPreferences("place", Context.MODE_PRIVATE);
                String lat = place.getString("lat", "49.8951");
                String lon = place.getString("lon", "-97.1384");
                view.setTextViewText(R.id.place, place.getString("name", "Winnipeg"));
                String link = "https://api.open-meteo.com/v1/forecast?latitude=" + lat + "&longitude=" + lon + LINK;

                try {
                    String answer;
                    try {
                        answer = get(link);
                        new JSONObject(answer).getJSONObject("current");
                        place.edit().putString("last", answer).putLong("when", System.currentTimeMillis()).apply();
                    } catch (Exception e) {

                        try {
                            JobScheduler jobs = (JobScheduler) context.getSystemService(Context.JOB_SCHEDULER_SERVICE);
                            jobs.schedule(new JobInfo.Builder(1, new ComponentName(context, Again.class))
                                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setMinimumLatency(60000).build());
                        } catch (Exception no) { }

                        answer = place.getString("last", null);
                        if (answer == null) throw e;
                        String when = new SimpleDateFormat(android.text.format.DateUtils.isToday(place.getLong("when", 0)) ? "h:mm a" : "EEE h:mm a", Locale.ENGLISH).format(place.getLong("when", 0));
                        view.setTextViewText(R.id.place, place.getString("name", "Winnipeg") + " · from " + when);
                    }
                    JSONObject data = new JSONObject(answer);
                    JSONObject now = data.getJSONObject("current");
                    JSONObject hourly = data.getJSONObject("hourly");
                    JSONObject daily = data.getJSONObject("daily");
                    try { Ongoing.show(context, data); } catch (Exception no) { }
                    int code = now.getInt("weather_code");
                    boolean day = now.getInt("is_day") == 1;

                    view.setImageViewResource(R.id.sky, sky(code, day));

                    RemoteViews top = new RemoteViews(app, R.layout.top);
                    top.setTextViewText(R.id.icon, icon(code, day));
                    top.setTextViewText(R.id.now, deg(now.getDouble("temperature_2m")));
                    top.setTextViewText(R.id.words, words(code));
                    top.setTextViewText(R.id.feels, "Feels " + deg(now.getDouble("apparent_temperature")));
                    top.setTextViewText(R.id.highlow, "H " + deg(daily.getJSONArray("temperature_2m_max").getDouble(0))
                            + "   L " + deg(daily.getJSONArray("temperature_2m_min").getDouble(0)));
                    top.setTextViewText(R.id.wind, "💨 " + Math.round(now.getDouble("wind_speed_10m")) + " km/h");
                    top.setTextViewText(R.id.chance, "💧 " + daily.getJSONArray("precipitation_probability_max").getInt(0) + "% today");
                    top.setTextViewText(R.id.sunrise, "🌅 " + daily.getJSONArray("sunrise").getString(0).substring(11, 16));
                    top.setOnClickFillInIntent(R.id.top, new Intent());
                    items.addItem(0, top);

                    RemoteViews week = new RemoteViews(app, R.layout.days);
                    week.removeAllViews(R.id.days);
                    SimpleDateFormat date = new SimpleDateFormat("yyyy-MM-dd", Locale.ENGLISH);
                    SimpleDateFormat dayName = new SimpleDateFormat("EEE", Locale.ENGLISH);
                    for (int d = 0; d < 7; d++) {
                        RemoteViews column = new RemoteViews(app, R.layout.day);
                        String name = dayName.format(date.parse(daily.getJSONArray("time").getString(d)));
                        column.setTextViewText(R.id.dname, d == 0 ? (date.format(new java.util.Date()).equals(daily.getJSONArray("time").getString(0)) ? "Today" : name) : name);
                        column.setTextViewText(R.id.dicon, icon(daily.getJSONArray("weather_code").getInt(d), true));
                        column.setTextViewText(R.id.dhigh, deg(daily.getJSONArray("temperature_2m_max").getDouble(d)));
                        column.setTextViewText(R.id.dlow, deg(daily.getJSONArray("temperature_2m_min").getDouble(d)));
                        column.setTextViewText(R.id.drain, "💧" + daily.getJSONArray("precipitation_probability_max").getInt(d) + "%");
                        week.addView(R.id.days, column);
                    }
                    week.setOnClickFillInIntent(R.id.days, new Intent());
                    items.addItem(1, week);

                    JSONArray times = hourly.getJSONArray("time");
                    String hourNow = now.getString("time").substring(0, 13);
                    int start = 0;
                    while (!times.getString(start).startsWith(hourNow)) start++;
                    for (int h = start + 1; h <= start + 12; h++) {
                        RemoteViews row = new RemoteViews(app, R.layout.hour);
                        int hcode = hourly.getJSONArray("weather_code").getInt(h);
                        boolean hday = hourly.getJSONArray("is_day").getInt(h) == 1;
                        row.setTextViewText(R.id.htime, times.getString(h).substring(11, 16));
                        row.setTextViewText(R.id.hicon, icon(hcode, hday));
                        row.setTextViewText(R.id.htemp, deg(hourly.getJSONArray("temperature_2m").getDouble(h)));
                        row.setTextViewText(R.id.hfeels, "Feels " + deg(hourly.getJSONArray("apparent_temperature").getDouble(h)));
                        row.setTextViewText(R.id.hrain, "💧 " + hourly.getJSONArray("precipitation_probability").getInt(h) + "%");
                        row.setOnClickFillInIntent(R.id.hour, new Intent());
                        items.addItem(100 + h, row);
                    }
                } catch (Exception e) {
                    RemoteViews top = new RemoteViews(app, R.layout.top);
                    top.setTextViewText(R.id.words, "No internet - tap ⟳");
                    items.addItem(0, top);
                }

                view.setRemoteAdapter(R.id.list, items.build());

                Intent open = new Intent(context, MainActivity.class);
                view.setPendingIntentTemplate(R.id.list, PendingIntent.getActivity(context, 0, open,
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE));

                Intent again = new Intent(context, WeatherWidget.class);
                again.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
                again.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
                view.setOnClickPendingIntent(R.id.refresh, PendingIntent.getBroadcast(context, 1, again,
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));

                manager.updateAppWidget(ids, view);

                Popup.checkNow(context);
                done.finish();
            }
        }).start();
    }

    static String get(String link) throws Exception {
        URLConnection conn = new URL(link).openConnection();
        conn.setConnectTimeout(8000);
        conn.setReadTimeout(8000);
        BufferedReader in = new BufferedReader(new InputStreamReader(conn.getInputStream(), "UTF-8"));
        String answer = in.readLine();
        in.close();
        return answer;
    }

    static String deg(double t) {
        return Math.round(t) + "°";
    }

    static String icon(int code, boolean day) {
        if (code == 0) return day ? "☀️" : "🌙";
        if (code == 1) return day ? "🌤️" : "🌙";
        if (code == 2) return day ? "⛅" : "☁️";
        if (code == 3) return "☁️";
        if (code <= 48) return "🌫️";
        if (code <= 67) return "🌧️";
        if (code <= 77) return "🌨️";
        if (code <= 82) return "🌦️";
        if (code <= 86) return "🌨️";
        return "⛈️";
    }

    static String words(int code) {
        if (code == 0) return "Clear";
        if (code == 1) return "Mainly clear";
        if (code == 2) return "Partly cloudy";
        if (code == 3) return "Cloudy";
        if (code <= 48) return "Fog";
        if (code <= 57) return "Drizzle";
        if (code <= 67) return "Rain";
        if (code <= 77) return "Snow";
        if (code <= 82) return "Showers";
        if (code <= 86) return "Snow showers";
        return "Thunderstorm";
    }

    static int sky(int code, boolean day) {
        if (code <= 1) return day ? R.drawable.sky_clear_day : R.drawable.sky_clear_night;
        if (code == 2) return day ? R.drawable.sky_partly_day : R.drawable.sky_partly_night;
        if (code <= 48) return day ? R.drawable.sky_cloudy_day : R.drawable.sky_cloudy_night;
        if (code <= 67 || (code >= 80 && code <= 82)) return R.drawable.sky_rain;
        if (code <= 86) return R.drawable.sky_snow;
        return R.drawable.sky_storm;
    }
}
