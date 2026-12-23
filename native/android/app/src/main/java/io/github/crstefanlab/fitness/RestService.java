package io.github.crstefanlab.fitness;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Bundle;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;

/**
 * Pauza dintre seturi, cu ecranul stins sau în altă aplicație.
 *
 * Pornește odată cu „Salvează” (aplicația e pe ecran, deci Android o lasă), ține telefonul treaz cât durează pauza și
 * arată ceasul pe ecranul blocat. La final cântă melodia aleasă pe volumul media, peste muzica ta, care doar se dă mai
 * încet câteva secunde. Fără voia pentru alarme exacte (refuzată din start pe Android 14+) și fără pista de liniște
 * care oprea muzica în browser. Android 17 lasă sunetul din fundal doar dintr-un serviciu ca ăsta, pornit de om.
 *
 * Ora de final o hotărăște tot aplicația (restTimerState); serviciul doar o urmează.
 */
public class RestService extends Service {

    static final String START = "fj.rest.START";
    static final String STOP = "fj.rest.STOP";
    static final String PLUS = "fj.rest.PLUS";
    static final String SKIP = "fj.rest.SKIP";

    private static final String TAG = "FjRest";
    private static final String CH_RUN = "pauza";
    private static final String CH_DONE = "pauza_gata";
    private static final int ID_RUN = 11;
    private static final int ID_DONE = 12;
    private static final int PLUS_MS = 15000;
    private static final long[] BUZZ = { 0, 300, 100, 300, 100, 500 };

    /** Starea pauzei, citită și de pagină când se redeschide. 0 = nu e pauză. */
    static volatile long deadline = 0;
    static volatile long total = 0;
    private static volatile boolean asked = false;

    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable end = this::finishRest;
    private PowerManager.WakeLock wake;
    private MediaPlayer player;
    private AudioFocusRequest focus;
    private Intent cfg = new Intent();
    private int lastId;

    static void start(Context c, Intent extras) {
        asked = true;
        ContextCompat.startForegroundService(c, new Intent(extras).setClass(c, RestService.class).setAction(START));
    }

    static void stop(Context c) {
        deadline = 0;
        if (!asked) return;
        // tot prin onStartCommand, nu stopService: oprit înainte să apuce să-și arate notificarea, Android închide aplicația
        try {
            c.startService(new Intent(c, RestService.class).setAction(STOP));
        } catch (RuntimeException e) {
            Log.w(TAG, "oprirea din fundal", e);
        }
    }

    static void clearDone(Context c) {
        c.getSystemService(NotificationManager.class).cancel(ID_DONE);
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent it, int flags, int startId) {
        String a = it == null ? null : it.getAction();
        lastId = startId;
        if (START.equals(a)) {
            cfg = it;
            deadline = it.getLongExtra("deadline", 0);
            total = it.getLongExtra("total", 0);
            stopSound();
            clearDone(this);
            show();
            schedule();
        } else if (PLUS.equals(a) && deadline > 0) {
            deadline += PLUS_MS;
            total += PLUS_MS;
            show();
            schedule();
            FjPlugin.restChanged();
        } else if (SKIP.equals(a)) {
            deadline = 0;
            // aplicația poate fi închisă: la redeschidere să nu continue o pauză oprită de aici
            Store.get(this).remove("rest_run");
            FjPlugin.restChanged();
            quit();
        } else if (STOP.equals(a) || deadline <= 0) {
            deadline = 0;
            quit();
        }
        return START_NOT_STICKY;
    }

    private void show() {
        channels();
        Notification n = running();
        int type = Build.VERSION.SDK_INT >= 34 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH : 0;
        ServiceCompat.startForeground(this, ID_RUN, n, type);
    }

    private void schedule() {
        long left = Math.max(0, deadline - System.currentTimeMillis());
        if (wake == null) {
            wake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "fitness:pauza");
            wake.setReferenceCounted(false);
        }
        wake.acquire(left + 15000);
        main.removeCallbacksAndMessages(null);
        main.postDelayed(end, left);
    }

    private void finishRest() {
        Log.i(TAG, "final de pauză, vizibilă=" + MainActivity.visible + ", întârziere=" + (System.currentTimeMillis() - deadline) + " ms");
        deadline = 0;
        FjPlugin.restEnded();
        NotificationManager nm = getSystemService(NotificationManager.class);
        nm.notify(ID_RUN, base(CH_RUN).setContentTitle(txt("doneTitle", "Pauza s-a terminat")).setOnlyAlertOnce(true).setOngoing(true).build());
        if (!MainActivity.visible) nm.notify(ID_DONE, done());
        buzz();
        if (!cfg.getBooleanExtra("sound", true) || !playSound()) {
            main.postDelayed(this::quit, 1500);
        }
    }

    private void quit() {
        main.removeCallbacksAndMessages(null);
        stopSound();
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        // nu stopSelf(): dacă între timp a pornit altă pauză, serviciul rămâne pentru ea
        stopSelfResult(lastId);
    }

    @Override
    public void onDestroy() {
        asked = false;
        main.removeCallbacksAndMessages(null);
        stopSound();
        if (wake != null && wake.isHeld()) wake.release();
        super.onDestroy();
    }

    // ── Sunetul și vibrația ──

    private boolean playSound() {
        int res = melody(cfg.getStringExtra("melody"));
        AudioAttributes at = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_MEDIA)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();
        AudioManager am = getSystemService(AudioManager.class);
        focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK).setAudioAttributes(at).build();
        if (am.requestAudioFocus(focus) != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) {
            Log.w(TAG, "sunetul e ocupat (un apel?), rămâne vibrația");
            focus = null;
            return false;
        }
        try {
            player = MediaPlayer.create(this, res, at, am.generateAudioSessionId());
            if (player == null) throw new IllegalStateException("fără player");
            player.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
            player.setOnCompletionListener(p -> {
                Log.i(TAG, "melodia a cântat");
                stopSound();
                if (deadline <= 0) quit();
            });
            player.setOnErrorListener((p, what, extra) -> {
                Log.e(TAG, "melodia: eroare " + what + "/" + extra);
                stopSound();
                if (deadline <= 0) quit();
                return true;
            });
            player.start();
            return true;
        } catch (RuntimeException e) {
            Log.e(TAG, "melodia nu a pornit", e);
            stopSound();
            return false;
        }
    }

    private void stopSound() {
        if (player != null) {
            player.release();
            player = null;
        }
        if (focus != null) {
            getSystemService(AudioManager.class).abandonAudioFocusRequest(focus);
            focus = null;
        }
    }

    static int melody(String id) {
        if (id == null) return R.raw.pauza_marimba;
        switch (id) {
            case "dingdong":
                return R.raw.pauza_dingdong;
            case "clopotel":
                return R.raw.pauza_clopotel;
            case "digital":
                return R.raw.pauza_digital;
            case "melodie":
                return R.raw.pauza_melodie;
            default:
                return R.raw.pauza_marimba;
        }
    }

    private void buzz() {
        Vibrator v = getSystemService(Vibrator.class);
        if (v == null || !v.hasVibrator()) return;
        VibrationEffect fx = VibrationEffect.createWaveform(BUZZ, -1);
        // din fundal, telefonul lasă doar vibrațiile de alarmă și de notificare
        if (Build.VERSION.SDK_INT >= 33) v.vibrate(fx, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM));
        else v.vibrate(fx, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build());
    }

    // ── Notificările ── (textele vin din aplicație, în limba ei)

    private String txt(String k, String def) {
        String s = cfg.getStringExtra(k);
        return s == null || s.isEmpty() ? def : s;
    }

    private void channels() {
        NotificationManager nm = getSystemService(NotificationManager.class);
        // DEFAULT fără sunet, nu LOW: notificările „silențioase” nu apar pe ecranul blocat
        NotificationChannel run = new NotificationChannel(CH_RUN, txt("chRun", "Ceasul pauzei"), NotificationManager.IMPORTANCE_DEFAULT);
        run.setSound(null, null);
        run.enableVibration(false);
        run.setShowBadge(false);
        run.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(run);
        // fără sunetul și vibrația canalului: melodia aleasă o cântă serviciul
        NotificationChannel end = new NotificationChannel(CH_DONE, txt("chDone", "Pauza s-a terminat"), NotificationManager.IMPORTANCE_HIGH);
        end.setSound(null, null);
        end.enableVibration(false);
        end.setShowBadge(false);
        end.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(end);
    }

    private PendingIntent open() {
        Intent i = new Intent(this, MainActivity.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        return PendingIntent.getActivity(this, 1, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private PendingIntent act(String action) {
        return PendingIntent.getService(this, action.hashCode(), new Intent(this, RestService.class).setAction(action), PendingIntent.FLAG_IMMUTABLE);
    }

    private NotificationCompat.Builder base(String ch) {
        return new NotificationCompat.Builder(this, ch)
            .setSmallIcon(R.drawable.ic_notif)
            .setColor(ContextCompat.getColor(this, R.color.accent))
            .setContentIntent(open())
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC);
    }

    private Notification running() {
        // Android 16+: ceasul stă și sus, lângă oră, și pe ecranul blocat
        // (Notification.EXTRA_REQUEST_PROMOTED_ONGOING)
        Bundle live = new Bundle();
        live.putBoolean("android.requestPromotedOngoing", true);
        return base(CH_RUN)
            .addExtras(live)
            .setContentTitle(txt("title", "Pauză"))
            .setContentText(txt("next", ""))
            .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setWhen(deadline)
            .setShowWhen(true)
            .setUsesChronometer(true)
            .setChronometerCountDown(true)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .addAction(0, "+15 s", act(PLUS))
            .addAction(0, txt("skip", "Sunt gata"), act(SKIP))
            .build();
    }

    private Notification done() {
        return base(CH_DONE)
            .setContentTitle(txt("doneTitle", "Pauza s-a terminat"))
            .setContentText(txt("next", ""))
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setTimeoutAfter(10 * 60 * 1000)
            .build();
    }
}
