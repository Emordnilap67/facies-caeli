package io.github.emordnilap67.faciescaeli;

import android.content.Context;
import android.content.SharedPreferences;
import android.webkit.JavascriptInterface;
import java.util.Calendar;

public class Settings {
    Context app;

    Settings(Context context) {
        app = context.getApplicationContext();
    }

    @JavascriptInterface
    public String get(String key) {
        return app.getSharedPreferences("settings", Context.MODE_PRIVATE).getString(key, "");
    }

    @JavascriptInterface
    public void set(String key, String value) {
        app.getSharedPreferences("settings", Context.MODE_PRIVATE).edit().putString(key, value).apply();
        if (key.equals("bar")) Ongoing.switched(app);
        if (key.equals("every")) Ongoing.rebook(app);
        if (key.startsWith("pop")) Popup.book(app);
    }

    static int every(Context context) {
        try {
            return Math.max(15, Integer.parseInt(context.getSharedPreferences("settings", Context.MODE_PRIVATE).getString("every", "15")));
        } catch (Exception e) {
            return 15;
        }
    }

    static boolean quiet(Context context) {
        SharedPreferences s = context.getSharedPreferences("settings", Context.MODE_PRIVATE);
        if (!s.getString("quiet", "off").equals("on")) return false;
        int from = minutes(s.getString("quietFrom", "22:00"));
        int to = minutes(s.getString("quietTo", "07:00"));
        Calendar now = Calendar.getInstance();
        int m = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE);
        if (from <= to) return m >= from && m < to;
        return m >= from || m < to;
    }

    static int minutes(String time) {
        try {
            return Integer.parseInt(time.substring(0, 2)) * 60 + Integer.parseInt(time.substring(3, 5));
        } catch (Exception e) {
            return 0;
        }
    }

    static boolean barOn(Context context) {
        return context.getSharedPreferences("settings", Context.MODE_PRIVATE).getString("bar", "on").equals("on");
    }
}
