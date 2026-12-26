package io.github.crstefanlab.fitness;

import android.app.Activity;
import android.os.Bundle;

/**
 * Doar în varianta „proba”: cere prin ferestrele Health Connect voia de a scrie pașii de încercare. O voie dată cu „pm grant”
 * nu ajunge: Android 16 socotește în suma pe zile doar aplicațiile trecute de el în lista de surse, când omul apasă „Allow”.
 */
public class ProbaVoie extends Activity {

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (b == null) requestPermissions(new String[] { "android.permission.health.WRITE_STEPS" }, 1);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] what, int[] answer) {
        finish();
    }
}
