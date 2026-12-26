package io.github.emordnilap67.faciescaeli;

import android.app.Activity;
import android.os.Build;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

public class Back {

    static void listen(final Activity app, final WebView page) {
        if (Build.VERSION.SDK_INT < 33) return;
        app.getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                new OnBackInvokedCallback() {
                    public void onBackInvoked() {
                        press(app, page);
                    }
                });
    }

    static void press(final Activity app, WebView page) {
        page.evaluateJavascript("goBack();", new ValueCallback<String>() {
            public void onReceiveValue(String used) {
                if (!"true".equals(used)) app.moveTaskToBack(true);
            }
        });
    }
}
