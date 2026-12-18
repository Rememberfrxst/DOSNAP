package com.dosnap.redlinecoast;

import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public final class MainActivity extends Activity {
    private WebView game;

    private TiltSensor steering;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        game = new WebView(this);
        // Touch feedback is visual, with optional haptics handled in the game.
        game.setSoundEffectsEnabled(false);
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
        steering = new TiltSensor(this);
        game.addJavascriptInterface(steering, "CoastSteering");
        game.addJavascriptInterface(new Object() {
            @android.webkit.JavascriptInterface public void tap() {
                game.post(new Runnable() {
                    @Override public void run() {
                        game.performHapticFeedback(
                            android.view.HapticFeedbackConstants.KEYBOARD_TAP);
                    }
                });
            }
        }, "CoastFeedback");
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
        steering.foreground(false);
        game.onPause();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        steering.foreground(true);
        game.onResume();
    }
    @Override protected void onDestroy() {
        steering.close();
        game.destroy();
        super.onDestroy();
    }
}
