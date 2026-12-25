import org.json.*; import java.util.*; import vn.vietan.deepflow.study.StudyPolicy;
public class T { static TimeZone Z=TimeZone.getTimeZone("Asia/Ho_Chi_Minh");
 static long at(int y,int mo,int d,int h,int mi){Calendar c=Calendar.getInstance(Z);c.clear();c.set(y,mo-1,d,h,mi,0);return c.getTimeInMillis();}
 static JSONObject row(String t,int m,int... days){JSONArray a=new JSONArray();for(int d:days)a.put(d);return new JSONObject().put("time",t).put("minutes",m).put("days",a).put("enabled",true);}
 static int fail=0; static void ok(String n,boolean b){System.out.println((b?"✓ ":"✗ ")+n);if(!b)fail++;}
 public static void main(String[] x){
  // 25/12/2026 là thứ Sáu (DAY_OF_WEEK=6)
  JSONArray rows=new JSONArray().put(row("07:00",30,2,3,4,5,6,7,1)).put(row("16:30",60,2,3,4,5,6,7,1)).put(row("23:30",60,6));
  long[] w=StudyPolicy.window(rows,at(2026,12,25,7,10),Z,null); ok("7:10 trong 07:00–07:30 → lần 0, còn 20 phút",w!=null&&w[0]==0&&w[2]==20*60);
  ok("7:00 đúng giờ bắt đầu",StudyPolicy.window(rows,at(2026,12,25,7,0),Z,null)[0]==0);
  ok("7:30 hết giờ → không",StudyPolicy.window(rows,at(2026,12,25,7,30),Z,null)==null);
  ok("6:59 chưa tới → không",StudyPolicy.window(rows,at(2026,12,25,6,59),Z,null)==null);
  w=StudyPolicy.window(rows,at(2026,12,25,17,0),Z,null); ok("17:00 trong 16:30–17:30 → lần 1, còn 30 phút",w!=null&&w[0]==1&&w[2]==30*60);
  w=StudyPolicy.window(rows,at(2026,12,26,0,15),Z,null); ok("0:15 thứ Bảy: khung 23:30 thứ Sáu kéo qua nửa đêm",w!=null&&w[0]==2&&w[2]==15*60);
  ok("23:40 thứ Bảy: khung 23:30 chỉ có thứ Sáu → không",StudyPolicy.window(rows,at(2026,12,26,23,40),Z,null)==null);
  JSONArray r2=new JSONArray().put(row("07:00",30,2)); ok("thứ Sáu nhưng lịch chỉ T2 → không",StudyPolicy.window(r2,at(2026,12,25,7,10),Z,null)==null);
  long[] st={at(2026,12,25,7,0),-1,-1}; ok("đã tự dừng khung 7:00 hôm nay → không phát lại",StudyPolicy.window(rows,at(2026,12,25,7,10),Z,st)==null);
  ok("hôm sau khung 7:00 vẫn phát",StudyPolicy.window(rows,at(2026,12,26,7,10),Z,st)!=null);
  JSONObject off=row("07:00",30,6);off.put("enabled",false); ok("lịch tắt → không",StudyPolicy.window(new JSONArray().put(off),at(2026,12,25,7,10),Z,null)==null);
  ok("còn dưới 30 giây → không",StudyPolicy.window(rows,at(2026,12,25,7,29)+40000,Z,null)==null);
  System.out.println(fail==0?"TẤT CẢ ĐẠT":"LỖI "+fail); System.exit(fail);}}
