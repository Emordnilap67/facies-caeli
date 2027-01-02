package io.github.emordnilap67.faciescaeli;

import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.WebView;

import android.widget.FrameLayout;
import android.content.pm.PackageManager;
import android.location.Address;
import android.location.Geocoder;
import android.location.Location;
import android.location.LocationManager;
import android.webkit.JavascriptInterface;
import java.util.List;
import java.util.function.Consumer;

public class MainActivity extends Activity {
    WebView page;
    Location fresh;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);

        page = new WebView(this);
        page.getSettings().setJavaScriptEnabled(true);
        page.setBackgroundColor(0xFF0B1A2E);
        page.addJavascriptInterface(new Where(), "Phone");
        page.addJavascriptInterface(new Settings(this), "Settings");
        page.loadUrl("file:///android_asset/index.html");

        Back.listen(this, page);

        Popup.book(this);

        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(0xFF0B1A2E);
        frame.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets in) {
                v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(),
                        in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom());
                return in;
            }
        });
        frame.addView(page);
        setContentView(frame);

        if (checkSelfPermission("android.permission.ACCESS_COARSE_LOCATION") != PackageManager.PERMISSION_GRANTED
                || checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[] {"android.permission.ACCESS_COARSE_LOCATION", "android.permission.POST_NOTIFICATIONS"}, 1);
        } else {
            findMe();
            Ongoing.refresh(this);
        }
    }

    @Override
    protected void onRestart() {
        super.onRestart();
        page.evaluateJavascript("weather();", null);
        findMe();
        Ongoing.refresh(this);
    }

    @Override
    public void onBackPressed() {
        Back.press(this, page);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] asked, int[] answers) {
        if (answers.length > 0 && answers[0] == PackageManager.PERMISSION_GRANTED) findMe();
        Ongoing.refresh(this);
    }

    void findMe() {
        LocationManager gps = (LocationManager) getSystemService(LOCATION_SERVICE);
        try {
            gps.getCurrentLocation(LocationManager.FUSED_PROVIDER, null, getMainExecutor(), new Consumer<Location>() {
                public void accept(Location spot) {
                    if (spot == null) return;
                    fresh = spot;
                    page.evaluateJavascript("weather();", null);
                }
            });
        } catch (Exception e) { }
    }

    class Where {
        @JavascriptInterface
        public String where() {
            Location spot = fresh;
            if (spot == null) {
                try {
                    LocationManager gps = (LocationManager) getSystemService(LOCATION_SERVICE);
                    spot = gps.getLastKnownLocation(LocationManager.FUSED_PROVIDER);
                } catch (Exception e) { }
            }
            if (spot == null) return "";
            String lat = String.valueOf(spot.getLatitude());
            String lon = String.valueOf(spot.getLongitude());
            String name = "Here";
            try {
                List<Address> found = new Geocoder(MainActivity.this).getFromLocation(spot.getLatitude(), spot.getLongitude(), 1);
                if (found != null && !found.isEmpty() && found.get(0).getLocality() != null) name = found.get(0).getLocality();
            } catch (Exception e) { }

            getSharedPreferences("place", MODE_PRIVATE).edit()
                    .putString("lat", lat).putString("lon", lon).putString("name", name).apply();
            return lat + "," + lon + "," + name;
        }
    }
}
