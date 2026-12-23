package io.github.crstefanlab.fitness;

import android.content.res.Configuration;
import android.os.Bundle;
import android.os.SystemClock;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /** Ecranul de pornire rămâne cât se încarcă aplicația, dar niciodată mai mult de atât. */
    private static final long SPLASH_MAX_MS = 4000;

    static volatile boolean pageReady = false;
    /** Se vede aplicația pe ecran? (serviciul pauzei: cu ea în față nu mai trebuie notificarea de final) */
    static volatile boolean visible = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        pageReady = false;
        final long since = SystemClock.uptimeMillis();
        splash.setKeepOnScreenCondition(() -> !pageReady && SystemClock.uptimeMillis() - since < SPLASH_MAX_MS);
        registerPlugin(FjPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        if (bridge == null) return; // telefon fără WebView: rămâne mesajul Capacitor

        // Mărimile din aplicație sunt socotite de ea (paza de încăpere), ca în browser.
        bridge.getWebView().getSettings().setTextZoom(100);
        repaint();

        // „Înapoi”: aplicația ține singură istoricul ei (navInit). Când nu mai e nimic de închis, iese ca butonul Acasă:
        // aplicația rămâne în spate, iar pauza și antrenamentul nu se pierd.
        getOnBackPressedDispatcher()
            .addCallback(
                this,
                new OnBackPressedCallback(true) {
                    @Override
                    public void handleOnBackPressed() {
                        if (bridge.getWebView().canGoBack()) bridge.getWebView().goBack();
                        else moveTaskToBack(true);
                    }
                }
            );
    }

    /** Culoarea temei alese în aplicație; după Capacitor, care pune la pornire și la întoarcerea telefonului culorile lui. */
    private void repaint() {
        Store s = Store.get(this);
        getWindow().getDecorView().post(() -> FjPlugin.paint(this, s.peek("nativ_fundal"), s.peek("nativ_inchis")));
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        repaint();
    }

    @Override
    public void onStart() {
        super.onStart();
        visible = true;
        RestService.clearDone(this);
    }

    @Override
    public void onStop() {
        visible = false;
        Store.get(this).flush();
        super.onStop();
    }
}
