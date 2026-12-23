package io.github.crstefanlab.fitness;

import android.content.Context;
import android.util.Log;
import androidx.core.util.AtomicFile;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Casa jurnalului în aplicația de Android: un fișier pentru fiecare cheie, în dosarul privat al aplicației
 * (files/jurnal). În browser aceleași chei stau în localStorage, pe care sistemul îl poate goli și care are o limită
 * de vreo 5 milioane de litere; aici nu e niciuna dintre ele. Fiecare scriere e întreagă sau deloc (AtomicFile):
 * dacă telefonul se închide la mijloc, rămâne varianta dinainte.
 * De ce fișiere și nu o bază SQLite: jurnalul e un singur text mare, iar Android nu citește dintr-o bază un rând de
 * peste 2 MB.
 */
final class Store {

    static final String DIR = "jurnal";
    private static final String TAG = "FjStore";
    private static Store inst;

    private final File dir;
    private final Map<String, String> mem = new HashMap<>();
    private final ExecutorService disk = Executors.newSingleThreadExecutor();

    static synchronized Store get(Context c) {
        if (inst == null) inst = new Store(new File(c.getApplicationContext().getFilesDir(), DIR));
        return inst;
    }

    Store(File dir) {
        this.dir = dir;
        if (!dir.isDirectory() && !dir.mkdirs()) Log.e(TAG, "nu pot face dosarul " + dir);
        File[] files = dir.listFiles();
        if (files == null) return;
        for (File f : files) {
            String n = f.getName();
            // AtomicFile lasă „.new” (scriere neterminată) sau „.bak” (varianta veche): le dezleagă singur la citire
            if (n.endsWith(".new")) continue;
            if (n.endsWith(".bak")) n = n.substring(0, n.length() - 4);
            if (!n.startsWith("k_")) continue;
            try {
                String key = URLDecoder.decode(n.substring(2), "UTF-8");
                if (!mem.containsKey(key)) mem.put(key, new String(file(key).readFully(), StandardCharsets.UTF_8));
            } catch (IOException | IllegalArgumentException e) {
                Log.e(TAG, "nu pot citi " + n, e);
            }
        }
    }

    private AtomicFile file(String key) throws IOException {
        // steluța rămâne neschimbată la URLEncoder, dar nu e bună într-un nume de fișier
        return new AtomicFile(new File(dir, "k_" + URLEncoder.encode(key, "UTF-8").replace("*", "%2A")));
    }

    synchronized String peek(String key) {
        return mem.get(key);
    }

    synchronized String allJson() {
        try {
            JSONObject o = new JSONObject();
            for (Map.Entry<String, String> e : mem.entrySet()) o.put(e.getKey(), e.getValue());
            return o.toString();
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    /**
     * @param wait true = se întoarce abia după ce e scris pe disc (jurnalul, copiile aduse înapoi)
     * @return false dacă n-a încăput; atunci rămâne valoarea dinainte
     */
    boolean put(String key, String value, boolean wait) {
        final String old;
        synchronized (this) {
            old = mem.put(key, value);
        }
        if (!wait) {
            disk.execute(() -> write(key));
            return true;
        }
        try {
            if (disk.submit(() -> write(key)).get()) return true;
        } catch (Exception e) {
            Log.e(TAG, "scriere întreruptă: " + key, e);
        }
        synchronized (this) {
            if (old == null) mem.remove(key);
            else mem.put(key, old);
        }
        return false;
    }

    void remove(String key) {
        synchronized (this) {
            mem.remove(key);
        }
        disk.execute(() -> write(key));
    }

    /** Scrie valoarea de ACUM a cheii (mai multe schimbări la rând = ultima câștigă). */
    private boolean write(String key) {
        final String v = peek(key);
        FileOutputStream out = null;
        AtomicFile f = null;
        try {
            f = file(key);
            if (v == null) {
                f.delete();
                return true;
            }
            out = f.startWrite();
            out.write(v.getBytes(StandardCharsets.UTF_8));
            f.finishWrite(out);
            return true;
        } catch (IOException | RuntimeException e) {
            Log.e(TAG, "nu pot scrie " + key, e);
            if (out != null) f.failWrite(out);
            return false;
        }
    }

    /** Așteaptă scrierile pornite (aplicația trece în fundal și poate fi oprită). */
    void flush() {
        try {
            disk.submit(() -> {}).get(3, TimeUnit.SECONDS);
        } catch (Exception e) {
            Log.w(TAG, "flush", e);
        }
    }
}
