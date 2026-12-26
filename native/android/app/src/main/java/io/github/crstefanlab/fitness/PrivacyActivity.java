package io.github.crstefanlab.fitness;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;

/** Din fereastra cu voia pentru pași: deschide politica de confidențialitate, aceeași ca în Google Play. */
public class PrivacyActivity extends Activity {

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://crstefan-lab.github.io/fitness-jurnal/privacy.html")));
        } catch (ActivityNotFoundException | SecurityException e) {
            Log.w("PrivacyActivity", "niciun browser", e);
        }
        finish();
    }
}
