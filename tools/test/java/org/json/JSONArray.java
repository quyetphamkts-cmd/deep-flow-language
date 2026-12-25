package org.json; import java.util.*;
public class JSONArray { public List<Object> l=new ArrayList<>(); public JSONArray put(Object v){l.add(v);return this;} public int length(){return l.size();}
 public JSONObject optJSONObject(int i){return i<l.size()?(JSONObject)l.get(i):null;} public int optInt(int i){return ((Number)l.get(i)).intValue();} public int optInt(int i,int d){return i<l.size()?((Number)l.get(i)).intValue():d;} }
