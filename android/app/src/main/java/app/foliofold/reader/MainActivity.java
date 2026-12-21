package app.foliofold.reader;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** Private, offline document tool. The only top-level web origin is the packaged studio. */
@SuppressWarnings("deprecation")
public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final String HOME = ORIGIN + "/index.html";
    private static final int OPEN = 31, SAVE = 32;
    private WebView web;
    private FrameLayout frame;
    private WebMessagePort port;
    private ValueCallback<Uri[]> picker;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private volatile boolean gone;
    private boolean immersive, saving;
    private long expected;
    // Used only on the single writer thread.
    private OutputStream output;
    private long written;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.rgb(248,247,240));
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(248,247,240));
        frame.addView(web);
        setContentView(frame);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((v,insets) -> {
                android.graphics.Insets i = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left,i.top,i.right,i.bottom);
                return WindowInsets.CONSUMED;
            });
            frame.requestApplyInsets();
        }
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::navigateBack);
        }
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true); // Files granted by the system picker
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return r.isForMainFrame() || !"blob".equals(r.getUrl().getScheme());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                try {
                    if (HOME.equals(r.getUrl().toString()) && r.isForMainFrame())
                        return new WebResourceResponse("text/html","utf-8", getAssets().open("index.html"));
                } catch (Exception ignored) { }
                return new WebResourceResponse("text/plain","utf-8",404,"Unavailable",null,
                    new ByteArrayInputStream(new byte[0]));
            }
            @Override public void onPageFinished(WebView v,String url) {
                if (!HOME.equals(url) || port != null || gone) return;
                WebMessagePort[] pair = v.createWebMessageChannel();
                port = pair[0];
                port.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
                    @Override public void onMessage(WebMessagePort p, WebMessage msg) {
                        if (gone || msg.getData() == null) return;
                        String data = msg.getData();
                        if ("focus-on".equals(data) || "focus-off".equals(data)) {
                            setFocusMode("focus-on".equals(data));
                        } else if (!saving) beginSave(data);
                        else io.execute(() -> write(data));
                    }
                });
                v.postWebMessage(new WebMessage("foliofold-local",
                    new WebMessagePort[]{pair[1]}),Uri.parse(ORIGIN));
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (picker!=null) picker.onReceiveValue(null);
                picker=cb;
                Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true)
                    .putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"application/pdf","image/jpeg","image/png","image/webp"});
                try { startActivityForResult(i, OPEN); }
                catch (RuntimeException e) { picker=null; cb.onReceiveValue(null);
                    Toast.makeText(MainActivity.this,"No document picker available.",Toast.LENGTH_LONG).show(); }
                return true;
            }
        });
        web.loadUrl(HOME);
    }

    private void setFocusMode(boolean focus) {
        immersive=focus;
        if (Build.VERSION.SDK_INT>=30) {
            WindowInsetsController c=getWindow().getInsetsController();
            if (c!=null) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                if (focus) c.hide(WindowInsets.Type.systemBars());
                else c.show(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(focus ?
                View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY :
                View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        }
    }

    private void navigateBack() {
        if (gone || saving) return;
        web.evaluateJavascript("window.folioBack ? window.folioBack() : false", result -> {
            if (!"true".equals(result) && !gone) {
                if (immersive) setFocusMode(false);
                else moveTaskToBack(true);
            }
        });
    }
    @Override public void onBackPressed() { navigateBack(); }

    private void beginSave(String json) {
        try {
            JSONObject msg=new JSONObject(json);
            String ext=msg.getString("type"), mime;
            switch(ext) {
                case "html": mime="text/html"; break;
                case "pdf": mime="application/pdf"; break;
                case "epub": mime="application/epub+zip"; break;
                case "zip": mime="application/zip"; break;
                default: throw new IllegalArgumentException();
            }
            String name=msg.getString("name");
            expected=msg.getLong("bytes");
            if (expected<1 || expected>300L*1024*1024 || name.length()>80 ||
                !name.endsWith("."+ext) || name.contains("/") || name.contains("\\"))
                throw new IllegalArgumentException();
            saving=true;
            Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType(mime).putExtra(Intent.EXTRA_TITLE,name);
            startActivityForResult(i,SAVE);
        } catch (Exception bad) { reply("error"); }
    }

    private void addUri(ArrayList<Uri> list, Uri u) {
        if (u!=null && "content".equals(u.getScheme()) && list.size()<301) list.add(u);
    }
    @Override protected void onActivityResult(int code,int result,Intent data) {
        super.onActivityResult(code,result,data);
        boolean hasData=result==RESULT_OK && data!=null;
        if (code==OPEN && picker!=null) {
            ArrayList<Uri> list=new ArrayList<>();
            if (hasData) {
                ClipData clip=data.getClipData();
                if (clip==null) addUri(list,data.getData());
                else for (int j=0;j<clip.getItemCount() && j<301;j++) addUri(list,clip.getItemAt(j).getUri());
            }
            ValueCallback<Uri[]> target=picker;
            picker=null;
            target.onReceiveValue(list.isEmpty()?null:list.toArray(new Uri[0]));
        } else if (code==SAVE && saving) {
            Uri u=hasData?data.getData():null;
            if (u==null || !"content".equals(u.getScheme())) { reply("cancel"); return; }
            io.execute(() -> {
                try {
                    written=0;
                    output=getContentResolver().openOutputStream(u,"wt");
                    if (output==null) throw new java.io.IOException();
                    reply("next");
                } catch (Exception e) { fail(); }
            });
        }
    }
    private void write(String message) {
        try {
            if (output==null) throw new java.io.IOException();
            if ("end".equals(message)) {
                output.close();output=null;
                reply(written==expected ? "saved":"error");
                return;
            }
            if (message.length()>174764) throw new java.io.IOException();
            byte[] chunk=Base64.decode(message,Base64.NO_WRAP);
            if (written+chunk.length>expected) throw new java.io.IOException();
            output.write(chunk);
            written+=chunk.length;
            reply("next");
        } catch (Exception e) { fail(); }
    }
    private void closeOutput() {
        try { if (output!=null) output.close(); } catch (Exception ignored) { }
        output=null;
    }
    private void fail() { closeOutput(); reply("error"); }
    private void reply(String msg) {
        runOnUiThread(() -> {
            if (gone || port==null) return;
            if (!"next".equals(msg)) saving=false;
            port.postMessage(new WebMessage(msg));
        });
    }
    @Override protected void onDestroy() {
        gone=true;
        if (picker!=null) picker.onReceiveValue(null);
        if (port!=null) port.close();
        io.execute(this::closeOutput);io.shutdown();
        frame.removeView(web);web.destroy();
        super.onDestroy();
    }
}
