package com.dosnap.redlinecoast;

import android.app.Activity;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.SystemClock;
import android.view.Display;
import android.view.Surface;
import android.webkit.JavascriptInterface;

// The offline WebView only gets enable() and read(). All registrations and
// lifecycle changes happen on the UI thread. Sensor delivery has its own looper.
public final class TiltSensor implements SensorEventListener {
    private static final int SAMPLE_US = 5000;
    private static final long STALE_NS = 120000000L;
    private static final int[] TYPES = {
        Sensor.TYPE_GAME_ROTATION_VECTOR, Sensor.TYPE_ROTATION_VECTOR,
        Sensor.TYPE_GRAVITY, Sensor.TYPE_ACCELEROMETER
    };
    private final Activity activity;
    private final Display display;
    private final SensorManager sensors;
    private final float[] rotation = new float[9];
    private HandlerThread worker;
    private Handler handler;
    private boolean requested;
    private boolean foreground;
    private volatile Sensor current;
    private long last;
    private double upX, upY;

    TiltSensor(Activity activity) {
        this.activity = activity;
        display = activity.getWindowManager().getDefaultDisplay();
        sensors = (SensorManager) activity.getSystemService(Activity.SENSOR_SERVICE);
    }

    @JavascriptInterface public void enable(final boolean enabled) {
        activity.runOnUiThread(new Runnable() {
            @Override public void run() {
                requested = enabled;
                update();
            }
        });
    }

    void foreground(boolean visible) {
        foreground = visible;
        update();
    }

    void close() {
        foreground(false);
        if (worker != null) worker.quitSafely();
    }

    private void update() {
        if (sensors == null) return;
        if (!requested || !foreground) {
            current = null;
            sensors.unregisterListener(this);
            synchronized (this) { last = 0; }
            return;
        }
        if (current != null) return;
        if (worker == null) {
            worker = new HandlerThread("CoastTilt");
            worker.start();
            handler = new Handler(worker.getLooper());
        }
        for (int type : TYPES) {
            Sensor next = sensors.getDefaultSensor(type);
            if (next == null) continue;
            current = next;
            // Request up to 200 Hz with no batching. The device sets the actual rate.
            if (sensors.registerListener(this, next, SAMPLE_US, 0, handler)) return;
            current = null;
        }
    }

    @Override public void onSensorChanged(SensorEvent e) {
        if (e.sensor != current) return;
        float x, y, z;
        int type = e.sensor.getType();
        if (type == Sensor.TYPE_GAME_ROTATION_VECTOR || type == Sensor.TYPE_ROTATION_VECTOR) {
            SensorManager.getRotationMatrixFromVector(rotation, e.values);
            x = rotation[6]; y = rotation[7]; z = rotation[8];
        } else {
            x = e.values[0]; y = e.values[1]; z = e.values[2];
        }
        double norm = Math.sqrt(x*x + y*y + z*z);
        if (norm < 0.5 || norm > 14 ||
            (type == Sensor.TYPE_ACCELEROMETER && norm < 6)) return;
        synchronized (this) {
            if (e.sensor != current || e.timestamp <= last) return;
            upX = x / norm;
            upY = y / norm;
            last = e.timestamp;
        }
    }

    // Consume only the latest coherent sample. Project into screen space and
    // evaluate the angle once per input tick, independent of sensor frequency.
    @JavascriptInterface public double read() {
        final double x, y;
        synchronized (this) {
            if (current == null || last == 0 ||
                SystemClock.elapsedRealtimeNanos() - last > STALE_NS) return 999;
            x = upX;
            y = upY;
        }
        int orient = display.getRotation();
        double across = orient == Surface.ROTATION_90 ? y :
            orient == Surface.ROTATION_270 ? -y : orient == Surface.ROTATION_180 ? x : -x;
        return Math.toDegrees(Math.asin(Math.max(-1, Math.min(1, across))));
    }

    @Override public void onAccuracyChanged(Sensor sensor, int accuracy) {}
}
