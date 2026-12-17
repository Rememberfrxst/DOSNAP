package com.dosnap.redlinecoast;

import android.app.Activity;
import android.os.Bundle;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.SystemClock;
import android.view.Surface;
import android.webkit.JavascriptInterface;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public final class MainActivity extends Activity {
    private WebView game;

    private final Steering steering = new Steering();
    private boolean foreground;

    // Only the offline asset can use this interface. Expose a single display-relative
    // roll angle and subscribe only during an opted-in driving or calibration session.
    private final class Steering implements SensorEventListener {
        SensorManager sensors;
        Sensor gravity;
        boolean requested, listening;
        volatile double angle;
        volatile long last;

        void init() {
            sensors = (SensorManager) getSystemService(SENSOR_SERVICE);
            if (sensors == null) return;
            gravity = sensors.getDefaultSensor(Sensor.TYPE_GRAVITY);
            if (gravity == null) gravity = sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
        }
        @JavascriptInterface public void enable(final boolean enabled) {
            runOnUiThread(new Runnable() { public void run() { requested = enabled; update(); } });
        }
        void update() {
            boolean active = requested && foreground && gravity != null;
            if (active == listening) return;
            last = 0;
            if (active) listening = sensors.registerListener(this, gravity, SensorManager.SENSOR_DELAY_GAME);
            else {
                sensors.unregisterListener(this);
                listening = false;
            }
        }
        @JavascriptInterface public double read() {
            long t = last;
            return t == 0 || SystemClock.elapsedRealtime() - t > 600 ? 999 : angle;
        }
        @Override public void onSensorChanged(SensorEvent e) {
            float x = e.values[0], y = e.values[1], z = e.values[2];
            double norm = Math.sqrt(x*x + y*y + z*z);
            if (norm < 6 || norm > 14) return;
            int orient = getWindowManager().getDefaultDisplay().getRotation();
            double across = orient == Surface.ROTATION_90 ? y :
                orient == Surface.ROTATION_270 ? -y : orient == Surface.ROTATION_180 ? x : -x;
            angle = Math.toDegrees(Math.asin(across / norm));
            last = SystemClock.elapsedRealtime();
        }
        @Override public void onAccuracyChanged(Sensor sensor, int accuracy) {}
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        game = new WebView(this);
        game.setBackgroundColor(0xff15152a);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setSupportZoom(false);
        settings.setTextZoom(100);
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }
        });
        steering.init();
        game.addJavascriptInterface(steering, "CoastSteering");
        setContentView(game);
        game.loadUrl("file:///android_asset/index.html");
    }

    @Override public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
                View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION |
                View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        }
    }

    @Override public void onBackPressed() {
        game.evaluateJavascript(
            "(function(){if(document.body.dataset.panel){document.getElementById('closePanel').click();return true;}var m=document.body.dataset.mode;" +
            "if(m==='run')document.getElementById('pause').click();" +
            "else if(m==='pause'||m==='finish'||m==='count')document.getElementById('home').click();" +
            "else return false;return true})()", new android.webkit.ValueCallback<String>() {
                @Override public void onReceiveValue(String value) {
                    if (!"true".equals(value)) finish();
                }
            });
    }

    @Override protected void onPause() {
        game.evaluateJavascript("window.dispatchEvent(new Event('blur'))",null);
        foreground = false;
        steering.update();
        game.onPause();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        foreground = true;
        steering.update();
        game.onResume();
    }
    @Override protected void onDestroy() {
        game.destroy();
        super.onDestroy();
    }
}
