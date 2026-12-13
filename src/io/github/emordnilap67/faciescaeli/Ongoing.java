package io.github.emordnilap67.faciescaeli;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.graphics.drawable.Icon;
import java.text.SimpleDateFormat;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

public class Ongoing {

    static void show(Context context, JSONObject data) throws Exception {
        SharedPreferences place = context.getSharedPreferences("place", Context.MODE_PRIVATE);
        JSONObject now = data.getJSONObject("current");
        JSONObject hourly = data.getJSONObject("hourly");
        JSONObject daily = data.getJSONObject("daily");
        int code = now.getInt("weather_code");
        boolean day = now.getInt("is_day") == 1;
        String temp = WeatherWidget.deg(now.getDouble("temperature_2m"));

        JSONArray times = hourly.getJSONArray("time");
        String hourNow = now.getString("time").substring(0, 13);
        int start = 0;
        while (!times.getString(start).startsWith(hourNow)) start++;
        String hours = "";
        for (int h = start + 1; h <= start + 3; h++) {
            boolean hday = hourly.getJSONArray("is_day").getInt(h) == 1;
            hours += times.getString(h).substring(11, 16) + " "
                    + WeatherWidget.icon(hourly.getJSONArray("weather_code").getInt(h), hday) + " "
                    + WeatherWidget.deg(hourly.getJSONArray("temperature_2m").getDouble(h)) + "   ";
        }

        SimpleDateFormat date = new SimpleDateFormat("yyyy-MM-dd", Locale.ENGLISH);
        SimpleDateFormat dayName = new SimpleDateFormat("EEE", Locale.ENGLISH);
        String days = "";
        for (int d = 1; d <= 3; d++) {
            days += dayName.format(date.parse(daily.getJSONArray("time").getString(d))) + " "
                    + WeatherWidget.icon(daily.getJSONArray("weather_code").getInt(d), true) + " "
                    + WeatherWidget.deg(daily.getJSONArray("temperature_2m_max").getDouble(d)) + "/"
                    + WeatherWidget.deg(daily.getJSONArray("temperature_2m_min").getDouble(d)) + "   ";
        }

        String feels = "Feels " + WeatherWidget.deg(now.getDouble("apparent_temperature"))
                + " · H " + WeatherWidget.deg(daily.getJSONArray("temperature_2m_max").getDouble(0))
                + " L " + WeatherWidget.deg(daily.getJSONArray("temperature_2m_min").getDouble(0));
        String more = feels + "\n"
                + "💨 " + Math.round(now.getDouble("wind_speed_10m")) + " km/h · 💧 "
                + daily.getJSONArray("precipitation_probability_max").getInt(0) + "% today\n"
                + hours.trim() + "\n"
                + days.trim();

        NotificationManager bar = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        bar.createNotificationChannel(new NotificationChannel("now", "Weather now", NotificationManager.IMPORTANCE_LOW));

        PendingIntent open = PendingIntent.getActivity(context, 0, new Intent(context, MainActivity.class),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification note = new Notification.Builder(context, "now")
                .setSmallIcon(number(temp))
                .setContentTitle(WeatherWidget.icon(code, day) + " " + temp + "  " + WeatherWidget.words(code))
                .setContentText(feels)
                .setStyle(new Notification.BigTextStyle().bigText(more))
                .setSubText(place.getString("name", "Winnipeg"))
                .setWhen(place.getLong("when", System.currentTimeMillis()))
                .setShowWhen(true)
                .setContentIntent(open)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .build();
        if (Settings.barOn(context)) bar.notify(1, note); else bar.cancel(1);

        JobScheduler jobs = (JobScheduler) context.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (jobs.getPendingJob(2) == null) jobs.schedule(new JobInfo.Builder(2, new ComponentName(context, Again.class))
                .setPeriodic(Settings.every(context) * 60 * 1000).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
    }

    static Icon number(String text) {
        Bitmap picture = Bitmap.createBitmap(96, 96, Bitmap.Config.ARGB_8888);
        Paint ink = new Paint(Paint.ANTI_ALIAS_FLAG);
        ink.setColor(0xFFFFFFFF);
        ink.setTypeface(Typeface.DEFAULT_BOLD);
        ink.setTextAlign(Paint.Align.CENTER);
        ink.setTextSize(72);
        float wide = ink.measureText(text);
        if (wide > 94) ink.setTextSize(72 * 94 / wide);
        float y = 48 - (ink.descent() + ink.ascent()) / 2;
        new Canvas(picture).drawText(text, 48, y, ink);
        return Icon.createWithBitmap(picture);
    }

    static PendingIntent again(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        Intent again = new Intent(context, WeatherWidget.class);
        again.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
        again.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, manager.getAppWidgetIds(new ComponentName(context, WeatherWidget.class)));
        return PendingIntent.getBroadcast(context, 2, again, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void refresh(Context context) {
        try { again(context).send(); } catch (Exception no) { }
    }

    static void rebook(Context context) {
        ((JobScheduler) context.getSystemService(Context.JOB_SCHEDULER_SERVICE)).cancel(2);
        refresh(context);
    }

    static void switched(Context context) {
        if (Settings.barOn(context)) refresh(context);
        else ((NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE)).cancel(1);
    }
}
