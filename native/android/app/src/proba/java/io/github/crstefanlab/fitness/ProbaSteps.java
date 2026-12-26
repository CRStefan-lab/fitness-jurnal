package io.github.crstefanlab.fitness;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.health.connect.HealthConnectException;
import android.health.connect.HealthConnectManager;
import android.health.connect.InsertRecordsResponse;
import android.health.connect.datatypes.Metadata;
import android.health.connect.datatypes.StepsRecord;
import android.os.OutcomeReceiver;
import android.util.Log;
import androidx.annotation.RequiresApi;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Collections;

/** Doar în varianta „proba”: am broadcast -n …/.ProbaSteps --ei ago 1 --ei n 4210 = 4.210 pași ieri, între 00:01 și 00:02. */
@RequiresApi(34)
public class ProbaSteps extends BroadcastReceiver {

    @Override
    public void onReceive(Context c, Intent i) {
        PendingResult wait = goAsync();
        Instant at = LocalDate.now().minusDays(i.getIntExtra("ago", 0)).atStartOfDay(ZoneId.systemDefault()).toInstant().plusSeconds(60);
        StepsRecord r = new StepsRecord.Builder(new Metadata.Builder().build(), at, at.plusSeconds(60), i.getIntExtra("n", 1)).build();
        c.getSystemService(HealthConnectManager.class).insertRecords(
            Collections.singletonList(r),
            c.getMainExecutor(),
            new OutcomeReceiver<InsertRecordsResponse, HealthConnectException>() {
                @Override
                public void onResult(InsertRecordsResponse x) {
                    Log.i("ProbaSteps", "scris " + x.getRecords().size());
                    wait.finish();
                }

                @Override
                public void onError(HealthConnectException e) {
                    Log.e("ProbaSteps", "refuzat " + e.getErrorCode(), e);
                    wait.finish();
                }
            }
        );
    }
}
