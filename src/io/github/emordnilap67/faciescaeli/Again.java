package io.github.emordnilap67.faciescaeli;

import android.app.job.JobParameters;
import android.app.job.JobService;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.os.Handler;

public class Again extends JobService {

    @Override
    public boolean onStartJob(final JobParameters job) {
        AppWidgetManager manager = AppWidgetManager.getInstance(this);
        int[] ids = manager.getAppWidgetIds(new ComponentName(this, WeatherWidget.class));
        Intent again = new Intent(this, WeatherWidget.class);
        again.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
        again.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
        sendBroadcast(again);

        new Handler(getMainLooper()).postDelayed(new Runnable() {
            public void run() {
                jobFinished(job, false);
            }
        }, 20000);
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters job) {
        return false;
    }
}
