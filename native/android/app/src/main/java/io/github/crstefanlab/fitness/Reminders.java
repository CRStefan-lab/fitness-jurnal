package io.github.crstefanlab.fitness;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import java.time.LocalDateTime;
import java.time.ZoneId;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Mementourile (antrenamentul, copia de siguranță), și cu aplicația închisă.
 *
 * Aplicația scrie lista pe patru săptămâni înainte, cu textul fiecărei zile, de câte ori se schimbă ceva
 * (Store, cheia nativ_mementouri: [{at:'2026-12-24T19:00', id, title, body, action}], ora locală). Telefonul primește o
 * singură trezire: pentru următorul. Nu cerem voia pentru alarme exacte: un memento poate întârzia câteva minute.
 */
public class Reminders extends BroadcastReceiver {

    static final String KEY = "nativ_mementouri";
    private static final String TAG = "FjReminders";
    private static final String FIRE = "fj.reminder.FIRE";
    private static final String CHANNEL = "mementouri";
    /** Telefon oprit la ora mementoului: după atât, nu mai vine (seara nu te mai ajută cel de dimineață). */
    private static final long STALE_MS = 3 * 3600 * 1000L;

    @Override
    public void onReceive(Context c, Intent it) {
        // FIRE, dar și repornirea telefonului, alt ceas, alt fus orar, versiune nouă: întâi ce a rămas nespus (trezirea
        // veche se pierde când o pun pe următoarea), apoi trezirea pentru următorul
        fire(c);
        schedule(c);
    }

    private static JSONArray list(Context c) {
        String s = Store.get(c).peek(KEY);
        try {
            return s == null ? new JSONArray() : new JSONArray(s);
        } catch (JSONException e) {
            Log.e(TAG, "listă stricată", e);
            return new JSONArray();
        }
    }

    static long at(JSONObject o) {
        try {
            return LocalDateTime.parse(o.optString("at")).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
        } catch (java.time.DateTimeException e) {
            return 0;
        }
    }

    private static PendingIntent alarm(Context c) {
        Intent i = new Intent(c, Reminders.class).setAction(FIRE);
        return PendingIntent.getBroadcast(c, 21, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static void schedule(Context c) {
        JSONArray l = list(c);
        long now = System.currentTimeMillis(), next = Long.MAX_VALUE;
        for (int i = 0; i < l.length(); i++) {
            long t = at(l.optJSONObject(i));
            if (t > now && t < next) next = t;
        }
        AlarmManager am = c.getSystemService(AlarmManager.class);
        if (next == Long.MAX_VALUE) {
            am.cancel(alarm(c));
            return;
        }
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, alarm(c));
        Log.i(TAG, "următorul memento în " + (next - now) / 60000 + " min");
    }

    private static void fire(Context c) {
        JSONArray l = list(c), keep = new JSONArray();
        long now = System.currentTimeMillis();
        for (int i = 0; i < l.length(); i++) {
            JSONObject o = l.optJSONObject(i);
            long t = at(o);
            if (t > now) keep.put(o);
            else if (t > now - STALE_MS) post(c, o.optString("id", "zi"), o.optString("title"), o.optString("body"), o.optString("action"));
        }
        Store s = Store.get(c);
        s.put(KEY, keep.toString(), true);
    }

    static void post(Context c, String id, String title, String body, String action) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (!nm.areNotificationsEnabled()) return;
        String name = Store.get(c).peek("nativ_canal");
        nm.createNotificationChannel(
            new NotificationChannel(CHANNEL, name == null ? "Mementouri" : name, NotificationManager.IMPORTANCE_DEFAULT)
        );
        Intent open = new Intent(c, MainActivity.class)
            .setAction(Intent.ACTION_MAIN)
            .addCategory(Intent.CATEGORY_LAUNCHER)
            .putExtra("fjAction", action == null ? "" : action);
        nm.notify(
            id,
            22,
            new NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_notif)
                .setColor(ContextCompat.getColor(c, R.color.accent))
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setCategory(NotificationCompat.CATEGORY_REMINDER)
                .setAutoCancel(true)
                .setContentIntent(
                    PendingIntent.getActivity(c, 100 + id.hashCode() % 1000, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT)
                )
                .build()
        );
    }
}
