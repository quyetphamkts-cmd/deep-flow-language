package vn.vietan.deepflow.study;

import java.util.Calendar;
import java.util.TimeZone;

/** Lịch giờ địa phương: tính lại mỗi lần, không cộng cố định 24 giờ qua DST. */
public final class StudyPolicy {
    private StudyPolicy() {}
    public static long next(String time, long now, TimeZone zone) {
        if (time == null || !time.matches("(?:[01][0-9]|2[0-3]):[0-5][0-9]")) throw new IllegalArgumentException("Giờ không hợp lệ");
        Calendar c = Calendar.getInstance(zone); c.setTimeInMillis(now);
        c.set(Calendar.HOUR_OF_DAY, Integer.parseInt(time.substring(0, 2)));
        c.set(Calendar.MINUTE, Integer.parseInt(time.substring(3))); c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0);
        if (c.getTimeInMillis() <= now) c.add(Calendar.DAY_OF_YEAR, 1);
        return c.getTimeInMillis();
    }
    /** Như next() nhưng chỉ rơi vào các ngày trong tuần được chọn (days: Calendar.DAY_OF_WEEK 1=CN … 7=T7; rỗng = mọi ngày) */
    public static long next(String time, long now, TimeZone zone, org.json.JSONArray days) {
        long at = next(time, now, zone);
        if (days == null || days.length() == 0) return at;
        java.util.Set<Integer> ok = new java.util.HashSet<>();
        for (int i = 0; i < days.length(); i++) { int d = days.optInt(i, 0); if (d >= 1 && d <= 7) ok.add(d); }
        if (ok.isEmpty() || ok.size() == 7) return at;
        Calendar c = Calendar.getInstance(zone); c.setTimeInMillis(at);
        for (int k = 0; k < 8 && !ok.contains(c.get(Calendar.DAY_OF_WEEK)); k++) {
            c.add(Calendar.DAY_OF_YEAR, 1);
            c.set(Calendar.HOUR_OF_DAY, Integer.parseInt(time.substring(0, 2))); c.set(Calendar.MINUTE, Integer.parseInt(time.substring(3)));
        }
        return c.getTimeInMillis();
    }
    public static boolean id(String id) { return id != null && id.matches("[a-zA-Z0-9_-]{1,80}"); }
    public static int count(int n) { return Math.max(1, Math.min(99, n)); }
    /** Khung giờ học đang diễn ra: rows[i] {time "HH:mm", minutes, days[], enabled}; userStops[i] = giờ bắt đầu khung mà người dùng đã tự dừng.
     *  Trả về {index, giờ bắt đầu (ms), số giây còn lại} hoặc null. Xét cả khung bắt đầu hôm qua kéo qua nửa đêm. */
    public static long[] window(org.json.JSONArray rows, long now, TimeZone zone, long[] userStops) {
        if (rows == null) return null;
        for (int i = 0; i < rows.length(); i++) {
            org.json.JSONObject row = rows.optJSONObject(i);
            if (row == null || !row.optBoolean("enabled", true)) continue;
            String t = row.optString("time", "");
            if (!t.matches("(?:[01][0-9]|2[0-3]):[0-5][0-9]")) continue;
            int mins = Math.max(1, row.optInt("minutes", 30));
            for (int back = 0; back <= 1; back++) {
                Calendar c = Calendar.getInstance(zone); c.setTimeInMillis(now); c.add(Calendar.DAY_OF_MONTH, -back);
                c.set(Calendar.HOUR_OF_DAY, Integer.parseInt(t.substring(0, 2))); c.set(Calendar.MINUTE, Integer.parseInt(t.substring(3)));
                c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0);
                long start = c.getTimeInMillis(), end = start + mins * 60000L;
                if (now < start || now >= end - 30000) continue;
                org.json.JSONArray days = row.optJSONArray("days");
                if (days != null && days.length() > 0) { boolean ok = false; int dow = c.get(Calendar.DAY_OF_WEEK); for (int k = 0; k < days.length(); k++) if (days.optInt(k) == dow) ok = true; if (!ok) continue; }
                if (userStops != null && i < userStops.length && userStops[i] == start) continue;
                return new long[]{i, start, (end - now) / 1000};
            }
        }
        return null;
    }
}
