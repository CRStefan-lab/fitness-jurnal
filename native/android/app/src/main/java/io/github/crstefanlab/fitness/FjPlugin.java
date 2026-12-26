package io.github.crstefanlab.fitness;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.UriPermission;
import android.database.Cursor;
import android.graphics.Color;
import android.health.connect.HealthConnectManager;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.DocumentsContract;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.util.Base64;
import android.util.Log;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import androidx.activity.result.ActivityResult;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.FileProvider;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.lang.ref.WeakReference;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** Tot ce știe telefonul și browserul nu: puntea dintre paginile aplicației (native/web/*.js) și Android. */
@CapacitorPlugin(
    name = "Fj",
    permissions = {
        @Permission(alias = "notif", strings = { Manifest.permission.POST_NOTIFICATIONS }),
        @Permission(alias = "pasi", strings = { "android.permission.health.READ_STEPS" })
    }
)
public class FjPlugin extends Plugin {

    private static final String TAG = "FjPlugin";
    private static WeakReference<FjPlugin> live = new WeakReference<>(null);
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private volatile String opened = "";

    @Override
    public void load() {
        live = new WeakReference<>(this);
        // jurnalul se citește înainte de primul rând al aplicației, deci dintr-o dată, nu prin mesaje
        getBridge().getWebView().addJavascriptInterface(new Direct(getContext()), "FjDirect");
        Reminders.schedule(getContext());
        handleOnNewIntent(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent it) {
        String a = it == null ? null : it.getStringExtra("fjAction");
        if (a == null || a.isEmpty()) return;
        it.removeExtra("fjAction");
        opened = a;
        notifyListeners("open", new JSObject().put("action", a), false);
    }

    @Override
    protected void handleOnDestroy() {
        if (live.get() == this) live.clear();
        io.shutdown();
    }

    /** Ce cere pagina pe loc, fără așteptare. */
    private final class Direct {

        private final Context c;

        Direct(Context c) {
            this.c = c.getApplicationContext();
        }

        @JavascriptInterface
        public String all() {
            return Store.get(c).allJson();
        }

        @JavascriptInterface
        public boolean put(String k, String v, boolean wait) {
            return Store.get(c).put(k, v, wait);
        }

        @JavascriptInterface
        public void remove(String k) {
            Store.get(c).remove(k);
        }

        @JavascriptInterface
        public String rest() {
            return "{\"d\":" + RestService.deadline + ",\"t\":" + RestService.total + "}";
        }

        /** 'granted' | 'denied' | 'default' (încă n-am întrebat) */
        @JavascriptInterface
        public String notif() {
            if (NotificationManagerCompat.from(c).areNotificationsEnabled()) return "granted";
            return Build.VERSION.SDK_INT >= 33 && Store.get(c).peek("nativ_notif_cerut") == null ? "default" : "denied";
        }

        /** Notificarea care a deschis aplicația (o singură dată). */
        @JavascriptInterface
        public String opened() {
            String a = opened;
            opened = "";
            return a;
        }

        @JavascriptInterface
        public void ready() {
            MainActivity.pageReady = true;
        }
    }

    // ── Pauza ──

    @PluginMethod
    public void restStart(PluginCall call) {
        // optLong, nu call.getDouble: Capacitor întoarce null la un număr întreg atât de mare
        long d = call.getData().optLong("deadline");
        if (d <= 0) {
            call.reject("deadline");
            return;
        }
        Intent i = new Intent()
            .putExtra("deadline", d)
            .putExtra("total", call.getData().optLong("total"))
            .putExtra("sound", call.getBoolean("sound", true))
            .putExtra("melody", call.getString("melody", ""));
        JSObject t = call.getObject("text", new JSObject());
        for (String k : new String[] { "title", "next", "skip", "doneTitle", "chRun", "chDone" }) i.putExtra(k, t.getString(k, ""));
        try {
            RestService.start(getContext(), i);
            call.resolve();
        } catch (RuntimeException e) {
            // Android nu lasă pornirea din fundal: pagina își păstrează sunetul ei
            Log.w(TAG, "pauza: serviciul n-a pornit", e);
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    @PluginMethod
    public void restStop(PluginCall call) {
        RestService.stop(getContext());
        call.resolve();
    }

    /** „+15 s” sau „Sunt gata” din notificare. */
    static void restChanged() {
        FjPlugin p = live.get();
        if (p != null) p.notifyListeners("rest", new JSObject().put("d", RestService.deadline).put("t", RestService.total), false);
    }

    static void restEnded() {
        FjPlugin p = live.get();
        if (p != null) p.notifyListeners("restEnd", new JSObject(), false);
    }

    // ── Mementourile și notificările ──

    @PluginMethod
    public void setReminders(PluginCall call) {
        JSArray l = call.getArray("items", new JSArray());
        Store s = Store.get(getContext());
        if (l.length() == 0) s.remove(Reminders.KEY);
        else s.put(Reminders.KEY, l.toString(), true);
        String ch = call.getString("channel");
        if (ch != null) s.put("nativ_canal", ch, false);
        Reminders.schedule(getContext());
        call.resolve();
    }

    @PluginMethod
    public void notifyNow(PluginCall call) {
        Reminders.post(
            getContext(),
            call.getString("id", "acum"),
            call.getString("title", ""),
            call.getString("body", ""),
            call.getString("action", "")
        );
        call.resolve();
    }

    @PluginMethod
    public void askNotif(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("notif") == PermissionState.GRANTED) {
            answerNotif(call);
            return;
        }
        requestPermissionForAlias("notif", call, "answerNotif");
    }

    @PermissionCallback
    private void answerNotif(PluginCall call) {
        Store.get(getContext()).put("nativ_notif_cerut", "1", false);
        call.resolve(new JSObject().put("ok", NotificationManagerCompat.from(getContext()).areNotificationsEnabled()));
    }

    @PluginMethod
    public void notifSettings(PluginCall call) {
        getActivity()
            .startActivity(
                new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName())
            );
        call.resolve();
    }

    // ── Pașii (Health Connect, Android 14+) ──

    /** can = telefonul îi poate da; ok = omul a dat voie; days = {„aaaa-ll-zz”: pași}, doar cu voia dată. Cu days: 0 nu se citește nimic. */
    @PluginMethod
    public void steps(PluginCall call) {
        if (Build.VERSION.SDK_INT < 34 || !Steps.present(getContext())) {
            call.resolve(new JSObject().put("can", false).put("ok", false));
            return;
        }
        int days = call.getInt("days", 0);
        if (!Steps.allowed(getContext()) || days < 1) {
            call.resolve(new JSObject().put("can", true).put("ok", Steps.allowed(getContext())));
            return;
        }
        try {
            Steps.read(
                getContext(),
                Math.min(28, days),
                io,
                new Steps.Answer() {
                    @Override
                    public void days(JSONObject byDay) {
                        call.resolve(new JSObject().put("can", true).put("ok", true).put("days", byDay));
                    }

                    @Override
                    public void failed(String why) {
                        Log.w(TAG, "pașii: " + why);
                        call.reject(why);
                    }
                }
            );
        } catch (RuntimeException e) {
            Log.w(TAG, "pașii", e);
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    @PluginMethod
    public void askSteps(PluginCall call) {
        if (Build.VERSION.SDK_INT < 34 || Steps.allowed(getContext())) answerSteps(call);
        else requestPermissionForAlias("pasi", call, "answerSteps");
    }

    @PermissionCallback
    private void answerSteps(PluginCall call) {
        call.resolve(new JSObject().put("ok", Build.VERSION.SDK_INT >= 34 && Steps.allowed(getContext())));
    }

    /**
     * Voia refuzată de două ori nu se mai cere: rămân setările telefonului, unde se și retrage. Pagina aplicației din Health
     * Connect se deschide doar pe Android 14 și 15; pe 16 e a sistemului, deci deschid Health Connect sau pagina aplicației.
     */
    @PluginMethod
    public void stepsSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT < 34) {
            call.reject("fără Health Connect");
            return;
        }
        String pkg = getContext().getPackageName();
        Intent[] tries = {
            new Intent(HealthConnectManager.ACTION_MANAGE_HEALTH_PERMISSIONS).putExtra(Intent.EXTRA_PACKAGE_NAME, pkg),
            new Intent("android.health.connect.action.HEALTH_HOME_SETTINGS"), // la fel ca în biblioteca Health Connect; numele nu e public
            new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", pkg, null))
        };
        for (Intent t : tries) {
            try {
                getActivity().startActivity(t);
                call.resolve();
                return;
            } catch (ActivityNotFoundException | SecurityException e) {
                Log.i("FjPlugin", "nu se deschide " + t.getAction());
            }
        }
        call.reject("fără Health Connect");
    }

    // ── Ecranul ──

    @PluginMethod
    public void keepAwake(PluginCall call) {
        boolean on = call.getBoolean("on", false);
        getActivity()
            .runOnUiThread(() -> {
                if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                call.resolve();
            });
    }

    /** Culoarea temei în spatele paginii și semnele de sus (ora, bateria) închise sau deschise la culoare. */
    @PluginMethod
    public void paintBars(PluginCall call) {
        String bg = call.getString("bg", ""), dark = call.getBoolean("dark", false) ? "1" : "0";
        Store s = Store.get(getContext());
        s.put("nativ_fundal", bg, false);
        s.put("nativ_inchis", dark, false);
        getActivity().runOnUiThread(() -> paint(getActivity(), bg, dark));
        call.resolve();
    }

    static void paint(Activity a, String bg, String dark) {
        if (bg == null || dark == null) return;
        try {
            int c = Color.parseColor(bg);
            a.getWindow().getDecorView().setBackgroundColor(c);
            if (a instanceof MainActivity && ((MainActivity) a).getBridge() != null) {
                ((MainActivity) a).getBridge().getWebView().setBackgroundColor(c);
            }
        } catch (IllegalArgumentException e) {
            Log.w(TAG, "culoare: " + bg);
        }
        WindowInsetsControllerCompat w = WindowCompat.getInsetsController(a.getWindow(), a.getWindow().getDecorView());
        w.setAppearanceLightStatusBars(!"1".equals(dark));
        w.setAppearanceLightNavigationBars(!"1".equals(dark));
        if (Build.VERSION.SDK_INT >= 31) {
            a.getSplashScreen().setSplashScreenTheme("1".equals(dark) ? R.style.AppTheme_Launch_Dark : R.style.AppTheme_Launch);
        }
    }

    @PluginMethod
    public void openStore(PluginCall call) {
        String id = "io.github.crstefanlab.fitness";
        try {
            getActivity().startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + id)));
        } catch (ActivityNotFoundException e) {
            getActivity().startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=" + id)));
        }
        call.resolve();
    }

    // ── Fișierul ales de om (copia automată): fereastra telefonului, apoi acces de durată la același fișier ──

    @PluginMethod
    public void pickFile(PluginCall call) {
        boolean create = call.getBoolean("create", false);
        Intent i = new Intent(create ? Intent.ACTION_CREATE_DOCUMENT : Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
        if (create) {
            i.setType(call.getString("mime", "application/json")).putExtra(Intent.EXTRA_TITLE, call.getString("name", "fitness-jurnal.json"));
        } else {
            // Drive și unii manageri de fișiere țin un .json drept „fișier oarecare”
            i
                .setType("*/*")
                .putExtra(Intent.EXTRA_MIME_TYPES, new String[] { "application/json", "text/plain", "application/octet-stream" });
        }
        i.addFlags(
            Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
        );
        try {
            startActivityForResult(call, i, "picked");
        } catch (ActivityNotFoundException e) {
            call.reject("fereastra de fișiere lipsește", "NotSupportedError");
        }
    }

    @ActivityCallback
    private void picked(PluginCall call, ActivityResult r) {
        if (call == null) return;
        Uri u = r.getResultCode() == Activity.RESULT_OK && r.getData() != null ? r.getData().getData() : null;
        if (u == null) {
            call.reject("anulat", "AbortError");
            return;
        }
        boolean keep = false;
        if (call.getBoolean("keep", true)) {
            try {
                resolver().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                keep = true;
            } catch (SecurityException e) {
                Log.w(TAG, "fișierul nu dă acces de durată", e);
            }
        }
        final boolean kept = keep;
        io.execute(() -> call.resolve(new JSObject().put("uri", u.toString()).put("name", nameOf(u)).put("keep", kept)));
    }

    @PluginMethod
    public void canWrite(PluginCall call) {
        String s = call.getString("uri", "");
        boolean ok = false;
        for (UriPermission p : resolver().getPersistedUriPermissions()) {
            if (p.isWritePermission() && p.getUri().toString().equals(s)) ok = true;
        }
        call.resolve(new JSObject().put("ok", ok));
    }

    @PluginMethod
    public void forgetFile(PluginCall call) {
        try {
            resolver()
                .releasePersistableUriPermission(
                    Uri.parse(call.getString("uri", "")),
                    Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                );
        } catch (SecurityException e) {
            Log.i(TAG, "voia nu mai era");
        }
        call.resolve();
    }

    @PluginMethod
    public void readFile(PluginCall call) {
        Uri u = Uri.parse(call.getString("uri", ""));
        io.execute(() -> {
            try (InputStream in = resolver().openInputStream(u)) {
                if (in == null) throw new FileNotFoundException();
                ByteArrayOutputStream b = new ByteArrayOutputStream();
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
                call.resolve(new JSObject().put("text", new String(b.toByteArray(), StandardCharsets.UTF_8)).put("time", timeOf(u)));
            } catch (Exception e) {
                fail(call, u, e);
            }
        });
    }

    @PluginMethod
    public void writeFile(PluginCall call) {
        Uri u = Uri.parse(call.getString("uri", ""));
        byte[] data = call.getString("text", "").getBytes(StandardCharsets.UTF_8);
        io.execute(() -> {
            // „wt” = golește întâi: altfel o copie mai scurtă ar lăsa în coadă resturi din cea veche
            try (OutputStream out = resolver().openOutputStream(u, "wt")) {
                if (out == null) throw new FileNotFoundException();
                out.write(data);
                out.flush();
            } catch (Exception e) {
                fail(call, u, e);
                return;
            }
            call.resolve();
        });
    }

    private void fail(PluginCall call, Uri u, Exception e) {
        Log.w(TAG, "fișierul", e);
        String code = "NetworkError";
        if (e instanceof SecurityException) code = "NotAllowedError";
        // fără internet, Drive spune tot „nu găsesc fișierul”: e pierdut doar dacă nici măcar nu mai are nume
        else if (e instanceof FileNotFoundException && (u == null || !exists(u))) code = "NotFoundError";
        call.reject(String.valueOf(e.getMessage()), code);
    }

    private boolean exists(Uri u) {
        try (Cursor c = resolver().query(u, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            return c != null && c.moveToFirst();
        } catch (RuntimeException e) {
            return false;
        }
    }

    private ContentResolver resolver() {
        return getContext().getContentResolver();
    }

    private String nameOf(Uri u) {
        try (Cursor c = resolver().query(u, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0);
        } catch (RuntimeException e) {
            Log.w(TAG, "numele fișierului", e);
        }
        return "fitness-jurnal.json";
    }

    private long timeOf(Uri u) {
        try (Cursor c = resolver().query(u, new String[] { DocumentsContract.Document.COLUMN_LAST_MODIFIED }, null, null, null)) {
            if (c != null && c.moveToFirst()) return c.getLong(0);
        } catch (RuntimeException e) {
            Log.w(TAG, "ora fișierului", e);
        }
        return 0;
    }

    // ── Salvat la descărcări și trimis mai departe ──

    @PluginMethod
    public void saveDownload(PluginCall call) {
        String name = call.getString("name", "fitness"), mime = call.getString("mime", "application/octet-stream");
        byte[] data = Base64.decode(call.getString("data", ""), Base64.DEFAULT);
        if (Build.VERSION.SDK_INT < 29) {
            // Android 8 și 9: dosarul Descărcări ar cere voie pentru toate fișierele; îl trimiți unde vrei
            share(call, name, mime, data, name, "");
            return;
        }
        io.execute(() -> {
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            v.put(MediaStore.MediaColumns.IS_PENDING, 1);
            Uri u = null;
            try {
                u = resolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (u == null) throw new IOException("insert");
                try (OutputStream out = resolver().openOutputStream(u)) {
                    out.write(data);
                }
                v.clear();
                v.put(MediaStore.MediaColumns.IS_PENDING, 0);
                resolver().update(u, v, null, null);
                call.resolve();
            } catch (Exception e) {
                if (u != null) resolver().delete(u, null, null);
                fail(call, null, e);
            }
        });
    }

    @PluginMethod
    public void shareFile(PluginCall call) {
        share(
            call,
            call.getString("name", "fitness"),
            call.getString("mime", "application/octet-stream"),
            Base64.decode(call.getString("data", ""), Base64.DEFAULT),
            call.getString("title", ""),
            call.getString("text", "")
        );
    }

    private void share(PluginCall call, String name, String mime, byte[] data, String title, String text) {
        io.execute(() -> {
            try {
                File dir = new File(getContext().getCacheDir(), "trimise");
                if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("dosar");
                File f = new File(dir, name.replaceAll("[/\\\\]", "-"));
                try (FileOutputStream out = new FileOutputStream(f)) {
                    out.write(data);
                }
                Uri u = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
                Intent s = new Intent(Intent.ACTION_SEND)
                    .setType(mime)
                    .putExtra(Intent.EXTRA_STREAM, u)
                    .putExtra(Intent.EXTRA_SUBJECT, title)
                    .putExtra(Intent.EXTRA_TEXT, text)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                s.setClipData(ClipData.newRawUri(name, u));
                getActivity()
                    .runOnUiThread(() -> {
                        getActivity().startActivity(Intent.createChooser(s, title));
                        call.resolve();
                    });
            } catch (Exception e) {
                fail(call, null, e);
            }
        });
    }
}
