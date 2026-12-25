package vn.vietan.deepflow.study;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;
import java.util.TimeZone;

public final class StudyAlarms {
    public static SharedPreferences prefs(Context c) { return c.getSharedPreferences("study_schedule60", Context.MODE_PRIVATE); }
    public static JSONObject data(Context c) {
        try { return new JSONObject(prefs(c).getString("data", "{}")); } catch (Exception e) { return new JSONObject(); }
    }
    public static File file(Context c, String id) { if (!StudyPolicy.id(id)) throw new IllegalArgumentException("ID không hợp lệ"); return new File(c.getFilesDir(), "study60/" + id + ".audio"); }
    public static boolean exact(Context c) { AlarmManager m = (AlarmManager)c.getSystemService(Context.ALARM_SERVICE); return m != null && (Build.VERSION.SDK_INT < 31 || m.canScheduleExactAlarms()); }
    private static PendingIntent intent(Context c, int i, long at) {
        return PendingIntent.getBroadcast(c, 6000+i, new Intent(c, StudyAlarmReceiver.class).setAction("vn.vietan.deepflow.STUDY60").putExtra("index", i).putExtra("at", at), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    public static synchronized void schedule(Context c) {
        AlarmManager m=(AlarmManager)c.getSystemService(Context.ALARM_SERVICE); if(m==null)return;
        JSONArray rows=data(c).optJSONArray("rows");
        for(int i=0;i<24;i++) {
            m.cancel(intent(c,i,0)); JSONObject row=rows==null?null:rows.optJSONObject(i);
            if(row==null || !row.optBoolean("enabled",true))continue;
            try {
                long at=StudyPolicy.next(row.getString("time"), System.currentTimeMillis(), TimeZone.getDefault(), row.optJSONArray("days"));
                PendingIntent pi=intent(c,i,at);
                // setAlarmClock: loại báo thức Android ưu tiên nhất (không bị Doze/tiết kiệm pin dời giờ, được phép bật phát nền)
                if(exact(c)){Intent open=c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
                    PendingIntent show=open==null?null:PendingIntent.getActivity(c,5999,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
                    m.setAlarmClock(new AlarmManager.AlarmClockInfo(at,show),pi);}
                else m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,pi);
            } catch(Exception e) { log(c,"Không đặt được lịch; kiểm tra quyền Báo thức và lời nhắc."); }
        }
    }
    public static void log(Context c,String text) {
        long now=System.currentTimeMillis(); JSONArray h;
        try { h=new JSONArray(prefs(c).getString("logs","[]")); } catch (Exception e) { h=new JSONArray(); }
        JSONArray out=new JSONArray(); try { out.put(new JSONObject().put("at",now).put("text",text)); for(int i=0;i<h.length()&&out.length()<12;i++)out.put(h.get(i)); } catch (Exception ignored) {}
        prefs(c).edit().putString("message",text).putLong("messageAt",now).putString("logs",out.toString()).apply(); }
    /** Đang trong khung giờ học nào (đã bật, đúng thứ trong tuần)? trả về {index, start, remainSec} hoặc null */
    public static long[] window(Context c,long now) {
        JSONArray rows=data(c).optJSONArray("rows"); if(rows==null)return null;
        long[] stops=new long[rows.length()]; for(int i=0;i<stops.length;i++)stops[i]=prefs(c).getLong("userStop:"+i,-1);
        return StudyPolicy.window(rows,now,TimeZone.getDefault(),stops); }
    private static long lastHeadsetStart=0;
    /** Kết nối tai nghe trong giờ học đã lên lịch → phát ngay bài của lịch đó (phần thời gian còn lại). true = đã xử lý */
    public static synchronized boolean startIfInWindow(Context c) {
        long now=System.currentTimeMillis();
        if(StudyPlaybackService.instance!=null)return true;
        if(now-lastHeadsetStart<15000)return true;
        long[] w=window(c,now); if(w==null)return false;
        lastHeadsetStart=now;
        JSONObject row=data(c).optJSONArray("rows").optJSONObject((int)w[0]);
        log(c,"Kết nối tai nghe trong giờ học "+row.optString("time")+": phát theo lịch (còn "+Math.max(1,w[2]/60)+" phút).");
        if(vn.vietan.deepflow.MainActivity.playing)vn.vietan.deepflow.MainActivity.pauseWeb();
        try{androidx.core.content.ContextCompat.startForegroundService(c,new Intent(c,StudyPlaybackService.class).putExtra("index",(int)w[0]).putExtra("limitSec",(int)w[2]).putExtra("winStart",w[1]).putExtra("fromHeadset",true));}
        catch(Exception e){log(c,"Android chặn tự phát khi kết nối tai nghe. Kiểm tra Tự khởi động/Pin cho app.");return false;}
        return true; }
    /** Giờ phát kế tiếp của từng dòng lịch đang bật (để app hiển thị) */
    public static JSONArray upcoming(Context c) {
        JSONArray out=new JSONArray(),rows=data(c).optJSONArray("rows"); if(rows==null)return out;
        for(int i=0;i<rows.length();i++){JSONObject row=rows.optJSONObject(i); if(row==null||!row.optBoolean("enabled",true))continue;
            try{out.put(new JSONObject().put("index",i).put("time",row.optString("time")).put("sec",row.optString("sec")).put("at",StudyPolicy.next(row.getString("time"),System.currentTimeMillis(),TimeZone.getDefault(),row.optJSONArray("days"))));}catch(Exception ignored){}}
        return out; }
}
