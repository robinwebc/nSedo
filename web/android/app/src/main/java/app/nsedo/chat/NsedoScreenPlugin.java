package app.nsedo.chat;

import android.content.Intent;
import android.os.Build;
import android.webkit.PermissionRequest;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebChromeClient;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Starts the media-projection foreground service so Android 10+ allows
 * the WebView's getDisplayMedia capture. The chrome client is installed
 * after the bridge creates its own, otherwise Capacitor replaces it.
 */
@CapacitorPlugin(name = "NsedoScreen")
public class NsedoScreenPlugin extends Plugin {
    static void install(Bridge bridge) {
        if (bridge == null || bridge.getWebView() == null) return;
        bridge.getWebView().setWebChromeClient(new CaptureClient(bridge));
    }

    @PluginMethod
    public void prepare(PluginCall call) {
        startShareService();
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getContext().stopService(new Intent(getContext(), ScreenShareService.class));
        call.resolve();
    }

    private void startShareService() {
        try {
            launch(getContext());
        } catch (RuntimeException ignored) {
            // Android 14 can reject the service until the capture consent is in progress.
        }
    }

    private static void launch(android.content.Context context) {
        Intent intent = new Intent(context, ScreenShareService.class);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.startForegroundService(intent);
        } else {
            context.startService(intent);
        }
    }

    static final class CaptureClient extends BridgeWebChromeClient {
        private final Bridge bridge;

        CaptureClient(Bridge bridge) {
            super(bridge);
            this.bridge = bridge;
        }

        @Override
        public void onPermissionRequest(final PermissionRequest request) {
            boolean display = false;
            for (String resource : request.getResources()) {
                if (PermissionRequest.RESOURCE_PROTECTED_MEDIA_ID.equals(resource)) display = true;
            }
            if (display) {
                try {
                    launch(bridge.getContext());
                } catch (RuntimeException ignored) {
                    /* The WebView still owns the system capture dialog. */
                }
                request.grant(request.getResources());
                return;
            }
            super.onPermissionRequest(request);
        }
    }
}
