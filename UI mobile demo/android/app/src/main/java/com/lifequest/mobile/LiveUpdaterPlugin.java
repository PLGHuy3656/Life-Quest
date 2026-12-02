package com.lifequest.mobile;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.BufferedInputStream;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

@CapacitorPlugin(name = "LiveUpdater")
public class LiveUpdaterPlugin extends Plugin {

    public static final String PREFS_NAME = "LifeQuestOTA";
    public static final String KEY_ACTIVE_PATH = "active_bundle_path";
    public static final String KEY_ACTIVE_VERSION = "active_bundle_version";
    public static final String KEY_ACTIVE_BUILD = "active_bundle_build_number";
    public static final String KEY_APK_UPDATE_TIME = "apk_last_update_time";
    private static final String CHANNEL_ID = "lifequest_updates";
    private static final int NOTIFICATION_ID = 9001;

    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void getCurrentVersion(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        JSObject ret = new JSObject();
        ret.put("version", prefs.getString(KEY_ACTIVE_VERSION, ""));
        ret.put("buildNumber", prefs.getInt(KEY_ACTIVE_BUILD, 0));
        call.resolve(ret);
    }

    @PluginMethod
    public void checkUpdate(PluginCall call) {
        final String urlStr = call.getString("url");
        if (urlStr == null || urlStr.isEmpty()) {
            call.reject("Missing version URL");
            return;
        }

        executor.execute(() -> {
            HttpURLConnection conn = null;
            try {
                conn = openConnectionFollowRedirects(urlStr, 10000, 12000);
                int code = conn.getResponseCode();
                if (code < 200 || code >= 300) {
                    call.reject("HTTP " + code);
                    return;
                }

                StringBuilder sb = new StringBuilder();
                try (BufferedReader reader = new BufferedReader(
                        new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = reader.readLine()) != null) {
                        sb.append(line);
                    }
                }

                JSObject ret = new JSObject();
                ret.put("raw", sb.toString());
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("Check update failed: " + e.getMessage());
            } finally {
                if (conn != null) conn.disconnect();
            }
        });
    }

    @PluginMethod
    public void showUpdateNotification(PluginCall call) {
        String title = call.getString("title", "LifeQuest có bản cập nhật mới!");
        String body = call.getString("body", "Nhấn vào để Cập Nhật ngay.");
        Context ctx = getContext();

        if (Build.VERSION.SDK_INT >= 33) {
            if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                call.resolve(new JSObject().put("shown", false));
                return;
            }
        }

        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) {
            call.resolve(new JSObject().put("shown", false));
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Cập nhật LifeQuest",
                    NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription("Thông báo khi LifeQuest có phiên bản giao diện mới");
            nm.createNotificationChannel(channel);
        }

        Intent intent = new Intent(ctx, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pendingIntent = PendingIntent.getActivity(ctx, 0, intent, flags);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, CHANNEL_ID)
                .setSmallIcon(ctx.getApplicationInfo().icon)
                .setContentTitle(title)
                .setContentText(body)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(pendingIntent);

        nm.notify(NOTIFICATION_ID, builder.build());
        call.resolve(new JSObject().put("shown", true));
    }

    @PluginMethod
    public void downloadAndApply(PluginCall call) {
        final String urlStr = call.getString("url");
        final String version = call.getString("version", "latest");
        final Integer buildNumberObj = call.getInt("buildNumber", 0);
        final int buildNumber = buildNumberObj != null ? buildNumberObj : 0;

        if (urlStr == null || urlStr.isEmpty()) {
            call.reject("Missing bundle URL");
            return;
        }

        executor.execute(() -> {
            HttpURLConnection conn = null;
            File zipFile = new File(getContext().getCacheDir(), "ota_bundle_" + buildNumber + ".zip");
            File bundlesRoot = new File(getContext().getFilesDir(), "ota_bundles");
            File targetDir = new File(bundlesRoot, "b_" + buildNumber + "_" + System.currentTimeMillis());

            try {
                emitProgress(5, "Đang kết nối máy chủ...");
                conn = openConnectionFollowRedirects(urlStr, 15000, 60000);
                int code = conn.getResponseCode();
                if (code < 200 || code >= 300) {
                    call.reject("Tải thất bại (HTTP " + code + ")");
                    return;
                }

                long totalBytes = conn.getContentLengthLong();
                long downloaded = 0;
                int lastPercent = 5;

                try (InputStream in = new BufferedInputStream(conn.getInputStream());
                     FileOutputStream out = new FileOutputStream(zipFile)) {
                    byte[] buffer = new byte[8192];
                    int len;
                    while ((len = in.read(buffer)) != -1) {
                        out.write(buffer, 0, len);
                        downloaded += len;
                        if (totalBytes > 0) {
                            int pct = 5 + (int) ((downloaded * 75L) / totalBytes);
                            if (pct > lastPercent + 2 || pct >= 80) {
                                lastPercent = pct;
                                emitProgress(Math.min(80, pct), "Đang tải bản cập nhật...");
                            }
                        }
                    }
                }

                emitProgress(85, "Đang giải nén giao diện mới...");
                if (!targetDir.exists() && !targetDir.mkdirs()) {
                    throw new IOException("Không thể tạo thư mục cập nhật");
                }

                unzipSafely(zipFile, targetDir);

                File indexFile = new File(targetDir, "index.html");
                if (!indexFile.exists()) {
                    deleteRecursively(targetDir);
                    throw new IOException("Gói cập nhật không hợp lệ (thiếu index.html)");
                }

                emitProgress(95, "Đang khởi động lại ứng dụng...");

                long apkUpdateTime = getApkLastUpdateTime(getContext());
                SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                prefs.edit()
                        .putString(KEY_ACTIVE_PATH, targetDir.getAbsolutePath())
                        .putString(KEY_ACTIVE_VERSION, version)
                        .putInt(KEY_ACTIVE_BUILD, buildNumber)
                        .putLong(KEY_APK_UPDATE_TIME, apkUpdateTime)
                        .apply();

                // Clean up old OTA bundles to save phone storage
                File[] existing = bundlesRoot.listFiles();
                if (existing != null) {
                    for (File f : existing) {
                        if (!f.getAbsolutePath().equals(targetDir.getAbsolutePath())) {
                            deleteRecursively(f);
                        }
                    }
                }
                if (zipFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    zipFile.delete();
                }

                // Switch Capacitor bridge to the newly downloaded bundle and reload immediately
                getActivity().runOnUiThread(() -> {
                    getBridge().setServerBasePath(targetDir.getAbsolutePath());
                });

                JSObject ret = new JSObject();
                ret.put("applied", true);
                ret.put("version", version);
                ret.put("buildNumber", buildNumber);
                call.resolve(ret);
            } catch (Exception e) {
                deleteRecursively(targetDir);
                if (zipFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    zipFile.delete();
                }
                call.reject("Cập nhật thất bại: " + e.getMessage());
            } finally {
                if (conn != null) conn.disconnect();
            }
        });
    }

    private void emitProgress(int percent, String stage) {
        JSObject data = new JSObject();
        data.put("percent", percent);
        data.put("stage", stage);
        notifyListeners("downloadProgress", data);
    }

    private HttpURLConnection openConnectionFollowRedirects(String urlStr, int connectTimeout, int readTimeout)
            throws IOException {
        String currentUrl = urlStr;
        for (int i = 0; i < 6; i++) {
            URL url = new URL(currentUrl);
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(connectTimeout);
            conn.setReadTimeout(readTimeout);
            conn.setRequestProperty("User-Agent", "LifeQuest-Android-Updater");
            conn.setRequestProperty("Cache-Control", "no-cache");

            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_TEMP
                    || code == HttpURLConnection.HTTP_MOVED_PERM
                    || code == HttpURLConnection.HTTP_SEE_OTHER
                    || code == 307
                    || code == 308) {
                String location = conn.getHeaderField("Location");
                conn.disconnect();
                if (location == null || location.isEmpty()) {
                    throw new IOException("Redirect without Location header");
                }
                currentUrl = new URL(url, location).toString();
            } else {
                return conn;
            }
        }
        throw new IOException("Too many redirects");
    }

    private void unzipSafely(File zipFile, File destDir) throws IOException {
        String canonicalDest = destDir.getCanonicalPath() + File.separator;
        byte[] buffer = new byte[8192];

        try (ZipInputStream zis = new ZipInputStream(new BufferedInputStream(new FileInputStream(zipFile)))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                File outFile = new File(destDir, entry.getName());
                String canonicalOut = outFile.getCanonicalPath();
                if (!canonicalOut.startsWith(canonicalDest)) {
                    throw new IOException("Blocked unsafe zip entry: " + entry.getName());
                }

                if (entry.isDirectory()) {
                    if (!outFile.exists() && !outFile.mkdirs()) {
                        throw new IOException("Failed to create dir: " + outFile);
                    }
                } else {
                    File parent = outFile.getParentFile();
                    if (parent != null && !parent.exists() && !parent.mkdirs()) {
                        throw new IOException("Failed to create parent dir: " + parent);
                    }
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        int count;
                        while ((count = zis.read(buffer)) != -1) {
                            fos.write(buffer, 0, count);
                        }
                    }
                }
                zis.closeEntry();
            }
        }
    }

    public static long getApkLastUpdateTime(Context ctx) {
        try {
            PackageInfo pi = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
            return pi.lastUpdateTime;
        } catch (Exception e) {
            return 0L;
        }
    }

    public static void deleteRecursively(File file) {
        if (file == null || !file.exists()) return;
        if (file.isDirectory()) {
            File[] children = file.listFiles();
            if (children != null) {
                for (File child : children) {
                    deleteRecursively(child);
                }
            }
        }
        //noinspection ResultOfMethodCallIgnored
        file.delete();
    }
}
