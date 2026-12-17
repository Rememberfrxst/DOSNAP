package com.dosnap.redlinecoast;

import android.app.Activity;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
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
        final float[] rotation = new float[9];
        HandlerThread worker;
        Handler handler;
        boolean requested;
        volatile Sensor current;
        volatile long last;
        volatile double angle;
        volatile int orientation;
        final int[] choices = {Sensor.TYPE_GAME_ROTATION_VECTOR, Sensor.TYPE_ROTATION_VECTOR,
                               Sensor.TYPE_GRAVITY, Sensor.TYPE_ACCELEROMETER};

        void init() {
            sensors = (SensorManager) getSystemService(SENSOR_SERVICE);
        }
        @JavascriptInterface public void enable(final boolean enabled) {
            runOnUiThread(new Runnable() { public void run() { requested = enabled; update(); } });
        }
        void update() {
            if (sensors == null) return;
            if (!requested || !foreground) {
                current = null;
                sensors.unregisterListener(this);
                last = 0;
                return;
            }
            if (current != null) return;
            if (worker == null) {
                worker = new HandlerThread("CoastTilt");
                worker.start();
                handler = new Handler(worker.getLooper());
            }
            // Choose a gyro-fused angle where available. Request 100 Hz and
            // zero batching. Actual rates depend on the device and OS.
            for (int type : choices) {
                Sensor next = sensors.getDefaultSensor(type);
                if (next == null) continue;
                current = next;
                if (sensors.registerListener(this, next, 10000, 0, handler)) return;
                current = null;
            }
        }
        @JavascriptInterface public double read() {
            final long t = last;
            if (current == null || t == 0 ||
                SystemClock.elapsedRealtimeNanos() - t > 180000000L ||
                orientation != getWindowManager().getDefaultDisplay().getRotation()) return 999;
            return angle;
        }
        @Override public void onSensorChanged(SensorEvent e) {
            if (e.sensor != current || e.timestamp <= last) return;
            float x, y, z;
            int type = e.sensor.getType();
            if (type == Sensor.TYPE_GAME_ROTATION_VECTOR || type == Sensor.TYPE_ROTATION_VECTOR) {
                SensorManager.getRotationMatrixFromVector(rotation, e.values);
                // The last row is world up expressed in device axes.
                x = rotation[6]; y = rotation[7]; z = rotation[8];
            } else {
                x = e.values[0]; y = e.values[1]; z = e.values[2];
            }
            double norm = Math.sqrt(x*x + y*y + z*z);
            if (norm < 0.5 || norm > 14 ||
                (type == Sensor.TYPE_ACCELEROMETER && norm < 6)) return;
            int orient = getWindowManager().getDefaultDisplay().getRotation();
            double across = orient == Surface.ROTATION_90 ? y :
                orient == Surface.ROTATION_270 ? -y : orient == Surface.ROTATION_180 ? x : -x;
            angle = Math.toDegrees(Math.asin(Math.max(-1, Math.min(1, across / norm))));
            orientation = orient;
            last = e.timestamp;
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
            "if(m==='celebrate')document.getElementById('skip').click();else if(m==='run')document.getElementById('pause').click();" +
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
        foreground = false;
        steering.update();
        if (steering.worker != null) steering.worker.quitSafely();
        game.destroy();
        super.onDestroy();
    }
}
