package org.json; import java.util.*;
public class JSONObject { public Map<String,Object> m=new HashMap<>(); public JSONObject put(String k,Object v){m.put(k,v);return this;}
 public boolean optBoolean(String k,boolean d){Object v=m.get(k);return v==null?d:(Boolean)v;} public String optString(String k,String d){Object v=m.get(k);return v==null?d:v.toString();}
 public int optInt(String k,int d){Object v=m.get(k);return v==null?d:((Number)v).intValue();} public JSONArray optJSONArray(String k){return (JSONArray)m.get(k);} }
