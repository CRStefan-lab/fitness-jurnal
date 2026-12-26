package io.github.crstefanlab.fitness;

import android.content.Context;
import android.content.pm.PackageManager;
import android.health.connect.AggregateRecordsGroupedByPeriodResponse;
import android.health.connect.AggregateRecordsRequest;
import android.health.connect.HealthConnectException;
import android.health.connect.HealthConnectManager;
import android.health.connect.LocalTimeRangeFilter;
import android.health.connect.datatypes.StepsRecord;
import android.os.OutcomeReceiver;
import androidx.annotation.RequiresApi;
import java.time.LocalDate;
import java.time.Period;
import java.util.List;
import java.util.concurrent.Executor;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Pașii pe zile, din Health Connect, partea de sistem din Android 14+ (fără nicio bibliotecă în plus). Suma o face Health
 * Connect, care nu numără de două ori pașii veniți și de la telefon, și de la ceas. Se citesc doar cu aplicația deschisă
 * și nu se scriu nicăieri: nici în jurnal, nici în copii.
 */
@RequiresApi(34)
final class Steps {

    static final String READ = "android.permission.health.READ_STEPS";

    interface Answer {
        void days(JSONObject byDay);

        void failed(String why);
    }

    private Steps() {}

    static boolean present(Context c) {
        return c.getSystemService(HealthConnectManager.class) != null;
    }

    static boolean allowed(Context c) {
        return c.checkSelfPermission(READ) == PackageManager.PERMISSION_GRANTED;
    }

    /** {„aaaa-ll-zz”: pași} pentru ultimele `days` zile, cu azi; zilele fără nimic notat lipsesc. */
    static void read(Context c, int days, Executor ex, Answer a) {
        HealthConnectManager m = c.getSystemService(HealthConnectManager.class);
        LocalDate today = LocalDate.now();
        AggregateRecordsRequest<Long> req = new AggregateRecordsRequest.Builder<Long>(
            new LocalTimeRangeFilter.Builder()
                .setStartTime(today.minusDays(days - 1).atStartOfDay())
                .setEndTime(today.plusDays(1).atStartOfDay())
                .build()
        )
            .addAggregationType(StepsRecord.STEPS_COUNT_TOTAL)
            .build();
        m.aggregateGroupByPeriod(
            req,
            Period.ofDays(1),
            ex,
            new OutcomeReceiver<List<AggregateRecordsGroupedByPeriodResponse<Long>>, HealthConnectException>() {
                @Override
                public void onResult(List<AggregateRecordsGroupedByPeriodResponse<Long>> l) {
                    JSONObject o = new JSONObject();
                    try {
                        for (AggregateRecordsGroupedByPeriodResponse<Long> r : l) {
                            Long n = r.get(StepsRecord.STEPS_COUNT_TOTAL);
                            if (n != null) o.put(r.getStartTime().toLocalDate().toString(), n.longValue());
                        }
                    } catch (JSONException | RuntimeException e) {
                        a.failed(String.valueOf(e.getMessage()));
                        return;
                    }
                    a.days(o);
                }

                @Override
                public void onError(HealthConnectException e) {
                    a.failed("Health Connect " + e.getErrorCode());
                }
            }
        );
    }
}
