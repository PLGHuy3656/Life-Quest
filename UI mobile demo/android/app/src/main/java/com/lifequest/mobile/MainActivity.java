package com.lifequest.mobile;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;

import androidx.activity.EdgeToEdge;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.BridgeActivity;

import java.io.File;

public class MainActivity extends BridgeActivity {

    private static final int REQ_POST_NOTIFICATIONS = 1002;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        verifyOtaBundleBeforeLoad();
        registerPlugin(LiveUpdaterPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        requestNotificationPermissionIfNeeded();
    }

    /**
     * Ensures that:
     * 1) If the user just installed a newer APK over an older one, any stale OTA bundle is cleared.
     * 2) If the saved OTA bundle directory is missing/corrupted, Capacitor falls back to built-in assets.
     */
    private void verifyOtaBundleBeforeLoad() {
        try {
            SharedPreferences otaPrefs = getSharedPreferences(LiveUpdaterPlugin.PREFS_NAME, Context.MODE_PRIVATE);
            String activePath = otaPrefs.getString(LiveUpdaterPlugin.KEY_ACTIVE_PATH, "");
            if (activePath == null || activePath.isEmpty()) {
                return;
            }

            long savedApkTime = otaPrefs.getLong(LiveUpdaterPlugin.KEY_APK_UPDATE_TIME, 0L);
            long currentApkTime = LiveUpdaterPlugin.getApkLastUpdateTime(this);
            File indexFile = new File(activePath, "index.html");

            if ((savedApkTime > 0L && currentApkTime > 0L && savedApkTime != currentApkTime)
                    || !indexFile.exists()) {
                otaPrefs.edit().clear().apply();
                SharedPreferences capPrefs = getSharedPreferences("CapWebViewSettings", Context.MODE_PRIVATE);
                capPrefs.edit().remove("serverBasePath").apply();
            }
        } catch (Exception ignored) {
            // Safe fallback to built-in APK bundle
        }
    }

    private void requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= 33) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(
                        this,
                        new String[]{Manifest.permission.POST_NOTIFICATIONS},
                        REQ_POST_NOTIFICATIONS
                );
            }
        }
    }
}
