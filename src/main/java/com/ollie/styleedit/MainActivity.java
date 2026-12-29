package com.ollie.styleedit;

import android.animation.ValueAnimator;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private static final int PAPER = Color.WHITE;
    private static final int INK = Color.rgb(36,36,31);
    private static final String APP_URL = "https://appassets.androidplatform.net/assets/index.html";
    private static final String APP_HOST = "appassets.androidplatform.net";
    private static final String ASSET_URL = "file:///android_asset/index.html";
    private static final String TAG = "OllieStyleEdit";
    private static final int EXPORT_REQUEST = 1048;
    private static final int MAX_NOTES = 400000;
    private static final int MAX_STATE = 600000;
    private static final String EXPORT_STATE = "pending_notes_export";
    private static final String PREFS = "workbook_native_state";
    private static final long LOAD_TIMEOUT_MS = 14000L;
    private final Handler main = new Handler(Looper.getMainLooper());
    private FrameLayout root;
    private WebView web;
    private View status;
    private SharedPreferences prefs;
    private String pendingExport;
    private boolean exportOpen;
    private boolean attemptedRecovery;
    private boolean fallback;
    private boolean ready;
    private int loadTicket;
    private String lastError = "";
    private int pageColour = PAPER;
    private ValueAnimator colourChange;

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        if (saved != null) {
            pendingExport = saved.getString(EXPORT_STATE);
            exportOpen = pendingExport != null;
        }
        root = new FrameLayout(this);
        root.setBackgroundColor(PAPER);
        // Mount the native UI first, so errors in optional system-bar styling cannot
        // prevent the Activity from showing a useful recovery screen.
        setContentView(root);
        try {
            configureWindow();
        } catch (RuntimeException | LinkageError e) {
            Log.w(TAG, "Optional system bar styling unavailable", e);
            // Keep the standard window layout if an OEM-specific API fails.
            try {
                if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(true);
                root.setOnApplyWindowInsetsListener(null);
                root.setPadding(0,0,0,0);
            } catch (RuntimeException | LinkageError ignored) {}
        }
        startViewer();
    }

    private void configureWindow() {
        Window w = getWindow();
        w.setStatusBarColor(PAPER);
        w.setNavigationBarColor(PAPER);
        w.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        if (Build.VERSION.SDK_INT >= 30) {
            w.setDecorFitsSystemWindows(false);
            WindowInsetsController controller = w.getInsetsController();
            if (controller != null) {
                final int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS |
                    WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                controller.setSystemBarsAppearance(light,light);
            }
            root.setOnApplyWindowInsetsListener((v,insets) -> {
                android.graphics.Insets p = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(p.left,p.top,p.right,p.bottom);
                return WindowInsets.CONSUMED;
            });
            root.requestApplyInsets();
        } else {
            w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR |
                View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        }
    }

    private void showPageColour(int colour, boolean light) {
        try {
            if (colourChange != null) colourChange.cancel();
            colourChange = ValueAnimator.ofArgb(pageColour,colour);
            colourChange.setDuration(250);
            colourChange.addUpdateListener(a -> {
                pageColour = (Integer)a.getAnimatedValue();
                root.setBackgroundColor(pageColour);
                getWindow().setStatusBarColor(pageColour);
                getWindow().setNavigationBarColor(pageColour);
            });
            colourChange.start();
            if (Build.VERSION.SDK_INT >= 30) {
                WindowInsetsController controller = getWindow().getInsetsController();
                int bars = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS |
                    WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                if (controller != null) controller.setSystemBarsAppearance(light ? bars : 0,bars);
            } else {
                getWindow().getDecorView().setSystemUiVisibility(light ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR |
                    View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0);
            }
        } catch (RuntimeException | LinkageError e) {
            Log.w(TAG,"Page colour unavailable",e);
        }
    }

    private int dp(int px) {
        return Math.round(px * getResources().getDisplayMetrics().density);
    }

    private void removeStatus() {
        if (status != null) { root.removeView(status); status = null; }
    }

    private LinearLayout statusPanel(String heading, String message) {
        removeStatus();
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setGravity(Gravity.CENTER);
        panel.setPadding(dp(28),dp(28),dp(28),dp(28));
        panel.setBackgroundColor(PAPER);
        TextView title = new TextView(this);
        title.setText(heading);
        title.setTextColor(INK);
        title.setTextSize(27);
        title.setTypeface(android.graphics.Typeface.SERIF);
        title.setGravity(Gravity.CENTER);
        panel.addView(title,new LinearLayout.LayoutParams(-1,-2));
        TextView body = new TextView(this);
        body.setText(message);
        body.setTextColor(Color.rgb(88,82,72));
        body.setTextSize(16);
        body.setGravity(Gravity.CENTER);
        body.setPadding(0,dp(14),0,dp(18));
        panel.addView(body,new LinearLayout.LayoutParams(-1,-2));
        root.addView(panel,new FrameLayout.LayoutParams(-1,-1));
        status = panel;
        return panel;
    }

    private void loading(String message) {
        LinearLayout panel = statusPanel("OLLIE",message);
        ProgressBar progress = new ProgressBar(this);
        panel.addView(progress,new LinearLayout.LayoutParams(dp(36),dp(36)));
    }

    private void showFailure(String error) {
        if (isFinishing() || isDestroyed()) return;
        ready = false;
        ++loadTicket;
        lastError = error == null ? "Unknown startup failure" : error;
        Log.e(TAG,lastError);
        LinearLayout panel = statusPanel("The magazine couldn't open.",
            "Your saved looks and notes have not been cleared. Try reopening the viewer. If it happens again, copy the error details and send them to me.");
        Button retry = new Button(this);
        retry.setText("Retry");
        retry.setOnClickListener(v -> { attemptedRecovery = false; startViewer(); });
        panel.addView(retry,new LinearLayout.LayoutParams(-1,-2));
        Button copy = new Button(this);
        copy.setText("Copy error details");
        copy.setOnClickListener(v -> {
            ClipboardManager clipboard = (ClipboardManager)getSystemService(Context.CLIPBOARD_SERVICE);
            if (clipboard != null) {
                String provider = "unknown";
                try {
                    android.content.pm.PackageInfo info = WebView.getCurrentWebViewPackage();
                    if (info != null) provider = info.packageName + " " + info.versionName;
                } catch (RuntimeException | LinkageError ignored) {}
                String report = "OLLIE Fashion Check 2.1.0\nAndroid " + Build.VERSION.RELEASE
                    + " (API " + Build.VERSION.SDK_INT + ")\nWebView: " + provider
                    + "\nMode: " + (fallback ? "bundled file" : "direct HTML")
                    + "\nError: " + lastError;
                clipboard.setPrimaryClip(ClipData.newPlainText("Style Edit diagnostic",report));
                Toast.makeText(this,"Error details copied.",Toast.LENGTH_SHORT).show();
            }
        });
        panel.addView(copy,new LinearLayout.LayoutParams(-1,-2));
    }

    private String describe(Throwable error) {
        String msg = error.getClass().getSimpleName();
        if (error.getMessage() != null) msg += ": " + error.getMessage();
        if (error.getStackTrace().length > 0) msg += " (" + error.getStackTrace()[0] + ")";
        return msg.length() > 1100 ? msg.substring(0,1100) : msg;
    }

    private void disposeViewer() {
        if (web == null) return;
        WebView old = web;
        web = null;
        try { root.removeView(old); } catch (RuntimeException ignored) {}
        try { old.stopLoading(); } catch (RuntimeException ignored) {}
        try { old.removeJavascriptInterface("AndroidWorkbook"); } catch (RuntimeException ignored) {}
        try { old.destroy(); } catch (RuntimeException ignored) {}
    }

    private void startViewer() {
        ++loadTicket;
        ready = false; fallback = false; lastError = "";
        disposeViewer();
        showPageColour(PAPER,true);
        loading("Opening your magazine…");
        try {
            WebView view = new WebView(this);
            web = view;
            view.setBackgroundColor(PAPER);
            view.setOverScrollMode(View.OVER_SCROLL_NEVER);
            WebSettings s = view.getSettings();
            s.setJavaScriptEnabled(true);
            s.setDomStorageEnabled(true);
            s.setAllowFileAccess(false); // Android's packaged android_asset directory remains accessible.
            s.setAllowContentAccess(false);
            s.setAllowFileAccessFromFileURLs(false);
            s.setAllowUniversalAccessFromFileURLs(false);
            s.setJavaScriptCanOpenWindowsAutomatically(false);
            s.setSupportMultipleWindows(false);
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
            s.setUseWideViewPort(true);
            s.setLoadWithOverviewMode(false);
            s.setSupportZoom(false);
            s.setBuiltInZoomControls(false);
            s.setDisplayZoomControls(false);
            s.setMediaPlaybackRequiresUserGesture(true);
            WebView.setWebContentsDebuggingEnabled(false);
            view.addJavascriptInterface(new NotesBridge(view), "AndroidWorkbook");
            view.setWebChromeClient(new WebChromeClient() {
                @Override public boolean onConsoleMessage(ConsoleMessage m) {
                    if (!ready && m.messageLevel() == ConsoleMessage.MessageLevel.ERROR) {
                        // Don't expose arbitrary user notes or full URLs in diagnostics.
                        lastError = "JavaScript error at line " + m.lineNumber();
                        Log.e(TAG,lastError);
                    }
                    return true;
                }
            });
            view.setWebViewClient(new WorkbookClient());
            root.addView(view,0,new FrameLayout.LayoutParams(-1,-1));
            root.requestApplyInsets();
            loadDirect(view);
        } catch (RuntimeException | LinkageError e) {
            Log.e(TAG,"Native startup failed",e);
            disposeViewer();
            showFailure("Native startup: " + describe(e));
        }
    }

    private void loadDirect(final WebView view) {
        final int ticket = ++loadTicket;
        // Load the existing offline asset into memory, rather than asking the
        // permissionless WebView to make a synthetic HTTPS navigation.
        // This keeps the original HTTPS origin and its saved localStorage.
        new Thread(() -> {
            try (InputStream in = getAssets().open("index.html");
                 ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] buf = new byte[16384];
                for (int n; (n = in.read(buf)) != -1;) out.write(buf,0,n);
                final String html = new String(out.toByteArray(),StandardCharsets.UTF_8);
                main.post(() -> {
                    if (web != view || loadTicket != ticket || isDestroyed() || isFinishing()) return;
                    try {
                        view.loadDataWithBaseURL(APP_URL,html,"text/html","UTF-8",APP_URL);
                        armWatchdog(view,ticket);
                    } catch (RuntimeException | LinkageError e) {
                        loadBundledFile(view,"Direct loading: " + describe(e));
                    }
                });
            } catch (Exception e) {
                main.post(() -> {
                    if (web == view && loadTicket == ticket && !isDestroyed())
                        loadBundledFile(view,"Reading bundled workbook: " + describe(e));
                });
            }
        },"style-workbook-loader").start();
    }

    private void armWatchdog(WebView view, int ticket) {
        main.postDelayed(() -> {
            if (web != view || loadTicket != ticket || ready || isFinishing() || isDestroyed()) return;
            String detail = lastError.isEmpty() ? "Viewer did not report ready" : lastError;
            if (fallback) showFailure("Bundled-file startup: " + detail);
            else loadBundledFile(view,detail);
        },LOAD_TIMEOUT_MS);
    }

    private void loadBundledFile(WebView view,String cause) {
        if (web != view || ready || isFinishing() || isDestroyed()) return;
        if (fallback) { showFailure("Bundled-file loading: " + cause); return; }
        fallback = true;
        lastError = cause;
        loading("Trying the alternate offline viewer…");
        int ticket = ++loadTicket;
        try {
            view.stopLoading();
            view.loadUrl(ASSET_URL);
            armWatchdog(view,ticket);
        } catch (RuntimeException | LinkageError e) {
            showFailure("Bundled-file loading: " + describe(e));
        }
    }

    private static boolean isWorkbook(Uri uri) {
        return uri != null && "https".equalsIgnoreCase(uri.getScheme()) &&
            APP_HOST.equalsIgnoreCase(uri.getHost()) && "/assets/index.html".equals(uri.getPath())
            && uri.getQuery() == null;
    }
    private static boolean isAsset(Uri uri) {
        return uri != null && ASSET_URL.equals(uri.toString());
    }

    private final class WorkbookClient extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri != null && "data".equalsIgnoreCase(uri.getScheme())) return null;
            if (isAsset(uri)) return null;
            if (isWorkbook(uri) && "GET".equals(request.getMethod())) {
                try {
                    InputStream input = getAssets().open("index.html");
                    Map<String,String> headers = new HashMap<>();
                    headers.put("Content-Security-Policy","default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
                    headers.put("Cache-Control","no-store");
                    headers.put("Referrer-Policy","no-referrer");
                    return new WebResourceResponse("text/html","UTF-8",200,"OK",headers,input);
                } catch (Exception e) { return blocked(500,"Workbook asset unavailable"); }
            }
            return blocked(403,"External content blocked");
        }

        @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (!request.isForMainFrame()) return true;
            if (isWorkbook(uri) || isAsset(uri)) return false;
            if (uri != null && "https".equalsIgnoreCase(uri.getScheme()) && uri.getHost()!=null && request.hasGesture())
                openExternal(uri);
            return true;
        }

        @Override public void onReceivedError(WebView view,WebResourceRequest request,WebResourceError error) {
            if (!request.isForMainFrame() || view != web || ready) return;
            final Uri uri = request.getUrl();
            final String message = "WebView error " + error.getErrorCode() + ": " + error.getDescription();
            main.post(() -> {
                if (view != web || ready) return;
                if (fallback) {
                    if (isAsset(uri)) showFailure("Bundled-file startup: " + message);
                } else {
                    loadBundledFile(view,message);
                }
            });
        }

        @Override public boolean onRenderProcessGone(WebView view,RenderProcessGoneDetail detail) {
            if (view == web) {
                ++loadTicket;
                ready = false;
                web = null;
                try { root.removeView(view); } catch (RuntimeException ignored) {}
                try { view.destroy(); } catch (RuntimeException ignored) {}
                if (!attemptedRecovery && !isFinishing() && !isDestroyed()) {
                    attemptedRecovery = true;
                    main.post(() -> startViewer());
                } else {
                    showFailure("Android WebView renderer stopped" + (detail.didCrash() ? " (crash)" : " (reclaimed)"));
                }
            }
            return true;
        }
    }

    private static WebResourceResponse blocked(int status,String message) {
        return new WebResourceResponse("text/plain","UTF-8",status,message,new HashMap<String,String>(),
            new ByteArrayInputStream(message.getBytes(StandardCharsets.UTF_8)));
    }

    private void openExternal(Uri uri) {
        try { startActivity(new Intent(Intent.ACTION_VIEW,uri).addCategory(Intent.CATEGORY_BROWSABLE)); }
        catch (ActivityNotFoundException e) {
            Toast.makeText(this,"No browser is available to open this reference.",Toast.LENGTH_LONG).show();
        } catch (RuntimeException e) {
            Toast.makeText(this,"Could not open this runway reference.",Toast.LENGTH_LONG).show();
        }
    }

    public final class NotesBridge {
        private final WebView owner;
        NotesBridge(WebView owner) { this.owner = owner; }

        @JavascriptInterface public void ready() {
            main.post(() -> {
                if (web != owner || isFinishing() || isDestroyed()) return;
                ready = true;
                ++loadTicket;
                removeStatus();
                try { owner.clearHistory(); } catch (RuntimeException ignored) {}
            });
        }
        /** A light tick under the finger as pages pass, or a firmer one when a corner folds. */
        @JavascriptInterface public void tick(boolean firm) {
            main.post(() -> {
                if (web != owner) return;
                owner.performHapticFeedback(firm ? HapticFeedbackConstants.VIRTUAL_KEY : HapticFeedbackConstants.CLOCK_TICK);
            });
        }
        /** Carries the page's colour up behind the status bar and down behind the navigation bar. */
        @JavascriptInterface public void setPageColour(String hex, boolean light) {
            final int colour;
            try { colour = Color.parseColor(hex); } catch (RuntimeException e) { return; }
            main.post(() -> { if (web == owner && !isFinishing() && !isDestroyed()) showPageColour(colour,light); });
        }
        @JavascriptInterface public String getState() {
            try { return prefs.getString("state",null); }
            catch (RuntimeException e) { return null; }
        }
        @JavascriptInterface public boolean saveState(String json) {
            if (json == null || json.length() > MAX_STATE) return false;
            try {
                new JSONObject(json);
                prefs.edit().putString("state",json).apply();
                return true;
            } catch (Exception e) { return false; }
        }
        @JavascriptInterface public void saveNotes(String text) {
            if (text == null || text.length() > MAX_NOTES) {
                main.post(() -> Toast.makeText(MainActivity.this,"Your notes are too large to export at once.",Toast.LENGTH_LONG).show());
                return;
            }
            main.post(() -> { if (web == owner) launchExport(text); });
        }
    }

    private void launchExport(String text) {
        if (exportOpen || isFinishing() || isDestroyed()) return;
        pendingExport = text;
        exportOpen = true;
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("text/plain");
        intent.putExtra(Intent.EXTRA_TITLE,"Ollie-2027-Style-Workbook-notes.txt");
        try { startActivityForResult(intent,EXPORT_REQUEST); }
        catch (RuntimeException e) {
            pendingExport = null; exportOpen = false;
            Toast.makeText(this,"Could not open the document picker.",Toast.LENGTH_LONG).show();
        }
    }

    @Override protected void onActivityResult(int requestCode,int resultCode,Intent data) {
        super.onActivityResult(requestCode,resultCode,data);
        if (requestCode != EXPORT_REQUEST) return;
        String text = pendingExport;
        pendingExport = null; exportOpen = false;
        if (resultCode != RESULT_OK) return;
        Uri destination = data == null ? null : data.getData();
        if (destination == null || text == null) {
            Toast.makeText(this,"Notes were not exported. Please try again.",Toast.LENGTH_LONG).show();
            return;
        }
        new Thread(() -> {
            boolean ok = false;
            try (OutputStream out = getContentResolver().openOutputStream(destination,"wt")) {
                if (out != null) {
                    out.write(text.getBytes(StandardCharsets.UTF_8)); out.flush(); ok = true;
                }
            } catch (Exception ignored) {}
            final boolean success = ok;
            main.post(() -> Toast.makeText(MainActivity.this,success ? "Workbook notes saved." :
                "Could not save notes. Please try again.",Toast.LENGTH_LONG).show());
        },"notes-export").start();
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        if (pendingExport != null && pendingExport.length() <= 100000) out.putString(EXPORT_STATE,pendingExport);
        super.onSaveInstanceState(out);
    }
    @Override public void onBackPressed() {
        if (web == null || !ready) { finish(); return; }
        try {
            web.evaluateJavascript("(function(){return !!(window.magazineBack&&window.magazineBack());})()",
                result -> { if (!"true".equals(result)) finish(); });
        } catch (RuntimeException e) { finish(); }
    }
    @Override protected void onPause() {
        try { if (web != null) web.onPause(); } catch (RuntimeException ignored) {}
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        try { if (web != null) web.onResume(); } catch (RuntimeException ignored) {}
    }
    @Override protected void onDestroy() {
        ++loadTicket;
        if (colourChange != null) colourChange.cancel();
        main.removeCallbacksAndMessages(null);
        disposeViewer();
        super.onDestroy();
    }
}
