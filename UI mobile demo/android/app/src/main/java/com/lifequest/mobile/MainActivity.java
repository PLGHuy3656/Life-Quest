package com.lifequest.mobile;

import android.os.Bundle;

import androidx.activity.EdgeToEdge;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Use the packaged preview even when upgrading from a TV2 APK with an OTA bundle.
        getSharedPreferences("CapWebViewSettings", MODE_PRIVATE)
                .edit().remove("serverBasePath").apply();
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
