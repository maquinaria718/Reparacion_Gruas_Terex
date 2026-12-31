package gt.pantaleon.gruas;

import android.Manifest;
import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.*;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

public class Main extends Activity {
  static final String URL = "https://maquinaria718.github.io/Reparacion_Gruas_Terex/";
  WebView w; ValueCallback<Uri[]> cb; Uri foto;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    w = new WebView(this); setContentView(w);
    WebSettings s = w.getSettings();
    s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setDatabaseEnabled(true);
    s.setAllowFileAccess(false); s.setMediaPlaybackRequiresUserGesture(false);
    s.setCacheMode(WebSettings.LOAD_DEFAULT);
    s.setUserAgentString(s.getUserAgentString() + " GruasTerexApp/1.0");
    CookieManager.getInstance().setAcceptCookie(true);
    w.addJavascriptInterface(new Puente(), "AndroidApp");
    w.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl(); String h = u.getHost() == null ? "" : u.getHost();
        if (h.equals("maquinaria718.github.io") || h.endsWith("google.com") || h.endsWith("googleusercontent.com")) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) {}
        return true;
      }
    });
    w.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> c, FileChooserParams p) {
        if (cb != null) cb.onReceiveValue(null);
        cb = c; abrirSelector(p.isCaptureEnabled()); return true;
      }
    });
    w.setDownloadListener((url, ua, cd, mime, len) -> {
      if (url.startsWith("blob:")) {
        String nombre = URLUtil.guessFileName(url, cd, mime);
        w.evaluateJavascript("(async()=>{const r=await fetch('" + url + "');const b=await r.blob();const f=new FileReader();f.onload=()=>AndroidApp.guardar(f.result,(window.__ultimoNombre||'" + nombre + "'),b.type);f.readAsDataURL(b)})()", null);
      } else if (url.startsWith("data:")) {
        new Puente().guardar(url, "archivo", mime);
      } else {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception e) {}
      }
    });
    if (b != null) w.restoreState(b); else w.loadUrl(URL);
  }

  void abrirSelector(boolean soloCamara) {
    Intent cam = null;
    if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
      try {
        File dir = new File(getCacheDir(), "fotos"); dir.mkdirs();
        File f = File.createTempFile("foto", ".jpg", dir);
        foto = FileProvider.getUriForFile(this, "gt.pantaleon.gruas.files", f);
        cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE); cam.putExtra(MediaStore.EXTRA_OUTPUT, foto);
        cam.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
      } catch (Exception e) { cam = null; }
    } else { requestPermissions(new String[]{Manifest.permission.CAMERA}, 7); }
    Intent gal = new Intent(Intent.ACTION_GET_CONTENT); gal.addCategory(Intent.CATEGORY_OPENABLE); gal.setType("image/*");
    Intent ch;
    if (soloCamara && cam != null) ch = cam;
    else { ch = Intent.createChooser(gal, "Foto"); if (cam != null) ch.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{cam}); }
    try { startActivityForResult(ch, 1); } catch (Exception e) { if (cb != null) { cb.onReceiveValue(null); cb = null; } }
  }

  @Override protected void onActivityResult(int req, int res, Intent data) {
    super.onActivityResult(req, res, data);
    if (req != 1 || cb == null) return;
    Uri[] r = null;
    if (res == RESULT_OK) {
      if (data != null && data.getData() != null) r = new Uri[]{data.getData()};
      else if (foto != null) r = new Uri[]{foto};
    }
    cb.onReceiveValue(r); cb = null;
  }

  class Puente {
    @JavascriptInterface public void guardar(String dataUrl, String nombre, String mime) {
      try {
        byte[] bytes = Base64.decode(dataUrl.substring(dataUrl.indexOf(',') + 1), Base64.DEFAULT);
        if (mime == null || mime.isEmpty()) mime = "application/octet-stream";
        OutputStream os;
        if (Build.VERSION.SDK_INT >= 29) {
          ContentValues cv = new ContentValues();
          cv.put(MediaStore.Downloads.DISPLAY_NAME, nombre); cv.put(MediaStore.Downloads.MIME_TYPE, mime);
          cv.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
          Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
          os = getContentResolver().openOutputStream(u);
        } else {
          File f = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), nombre);
          os = new FileOutputStream(f);
        }
        os.write(bytes); os.close();
        final String n = nombre;
        runOnUiThread(() -> Toast.makeText(Main.this, "Guardado en Descargas: " + n, Toast.LENGTH_LONG).show());
      } catch (Exception e) {
        runOnUiThread(() -> Toast.makeText(Main.this, "No se pudo guardar el archivo", Toast.LENGTH_LONG).show());
      }
    }
    @JavascriptInterface public boolean esApp() { return true; }
  }

  @Override public void onBackPressed() { if (w.canGoBack()) w.goBack(); else super.onBackPressed(); }
  @Override protected void onSaveInstanceState(Bundle o) { super.onSaveInstanceState(o); w.saveState(o); }
}
