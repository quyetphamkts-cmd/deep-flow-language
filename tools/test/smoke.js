// Kiểm tra nhanh trước mỗi bản cập nhật — chạy như người dùng thật trên màn hình điện thoại (Pixel 7, cảm ứng).
// Cách chạy: node tools/test/smoke.js <đường-dẫn-http-tới-index.html>  (mạng ngoài bị chặn, máy chủ Google/Diệu Pháp Âm được giả lập)
// Mỗi bước: bấm/chạm thật vào nút, rồi kiểm tra cái người dùng nhìn thấy (phần tử nằm trên cùng, không bị che) + không có lỗi JS.
const {chromium,devices}=require('playwright');
const URL0=process.argv[2];if(!URL0){console.error('thiếu URL');process.exit(2);}
const fails=[],ok=[];const check=(name,cond,info)=>{(cond?ok:fails).push(name+(cond?'':' → '+(info||'')));};
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({...devices['Pixel 7']});const p=await ctx.newPage();const errs=[];
  p.on('pageerror',e=>errs.push(e.message));
  const wav=Buffer.alloc(44+32000*4);/* 4 giây im lặng */wav.write('RIFF',0);wav.writeUInt32LE(36+32000*4,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(16000,24);wav.writeUInt32LE(32000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(32000*4,40);
  const mkWav=sec=>{const n=Math.round(16000*sec)*2,w=Buffer.alloc(44+n);w.write('RIFF',0);w.writeUInt32LE(36+n,4);w.write('WAVEfmt ',8);w.writeUInt32LE(16,16);w.writeUInt16LE(1,20);w.writeUInt16LE(1,22);w.writeUInt32LE(16000,24);w.writeUInt32LE(32000,28);w.writeUInt16LE(2,32);w.writeUInt16LE(16,34);w.write('data',36);w.writeUInt32LE(n,40);for(let i=0;i<n/2;i++)w.writeInt16LE(Math.round(3000*Math.sin(i/8)),44+i*2);return w;};const wavS=mkWav(0.6);
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>{const u=r.request().url();
    if(u.includes('texttospeech.googleapis.com/v1/voices'))return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({voices:[{name:'vi-VN-Chirp3-HD-Aoede',ssmlGender:'FEMALE'},{name:'vi-VN-Chirp3-HD-Charon',ssmlGender:'MALE'}]})});
    if(u.includes('text:synthesize'))return new Promise(res=>setTimeout(()=>res(r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({audioContent:wavS.toString('base64')})})),400));
    if(u.includes('media.test/mp3/')){const b=Buffer.alloc(60000,0);b.write('ID3',0);b[3]=3;for(let i=10;i<b.length;i+=418){b[i]=0xFF;b[i+1]=0xFB;b[i+2]=0x90;b[i+3]=0x64;}return r.fulfill({status:200,contentType:'audio/mpeg',body:b});}
    if(u.includes('media.test/long60'))return r.fulfill({status:200,contentType:'audio/wav',body:mkWav(60)});
    if(u.includes('media.test'))return r.fulfill({status:200,contentType:'audio/wav',body:wav});
    if(u.includes('generativelanguage.googleapis.com')&&r.request().method()==='POST'){let body={};try{body=JSON.parse(r.request().postData()||'{}');}catch(e){}const pr=((body.contents||[])[0]||{}).parts?.[0]?.text||'';
      let out='{}';const m=pr.split('Văn bản:\n')[1];
      if(/^Bạn sửa phụ đề/.test(pr)){const fx=[];for(const ln of pr.split('\n')){const mm=ln.match(/^(\d+)\t(.*)$/);if(mm&&/\buh\b/.test(mm[2]))fx.push({line:+mm[1],from:'uh ',to:''});if(mm&&/  teh /.test(' '+mm[2]+' '))fx.push({line:+mm[1],from:'teh',to:'the'});}out=JSON.stringify({fixes:fx});}
      else if(m){const segs=m.trim().match(/[^.?!]+[.?!]?/g).map(x=>x.trim()).filter(Boolean);out=JSON.stringify({s:segs});}
      else if(/Dịch|dịch|translate/i.test(pr)){const L=(pr.match(/\[[\s\S]*\]/)||['[]'])[0];let arr=[];try{arr=JSON.parse(L);}catch(e){}out=JSON.stringify(arr.map(x=>'VI: '+x));}
      return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({candidates:[{content:{parts:[{text:out}]}}]})});}
    if(u.includes('api.github.com')&&u.includes('korva'))return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({assets:['gia_bao','khanh_vy','bao_kim'].map(v=>({name:'sample_'+v+'.mp3',browser_download_url:'https://media.test/s_'+v+'.wav',size:1000}))})});
    return r.abort();});
  // phần tử ở giữa có thật sự hiện trên cùng (không bị bảng khác che)?
  const onTop=sel=>p.evaluate(s=>{const e=document.querySelector(s);if(!e||!e.offsetParent)return 'không hiện';const r=e.getBoundingClientRect();const t=document.elementFromPoint(r.left+r.width/2,r.top+Math.min(r.height/2,20));return t&&(t===e||e.contains(t))?true:'bị che bởi '+(t?(t.id||t.className||t.tagName):'?');},sel);
  const tapSel=async sel=>{try{await p.locator(sel).first().scrollIntoViewIfNeeded({timeout:3000}).catch(()=>{});await p.tap(sel,{timeout:5000});return true;}catch(e){check('chạm '+sel,false,'không chạm được (không hiện / bị che)');return false;}};
  const cdp=await ctx.newCDPSession(p);const hold=async sel=>{const bb=await p.locator(sel).first().boundingBox();const x=bb.x+60,y=bb.y+bb.height/2;await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await p.waitForTimeout(800);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(500);};
  await p.goto(URL0);await p.waitForTimeout(3500);check('mở app',errs.length===0,errs.join(' | '));
  // dữ liệu mẫu: 2 bài tiếng Anh + 2 bài Pháp thoại
  await p.evaluate(async()=>{const buf=await (await fetch('https://media.test/a.wav')).arrayBuffer();S.lists=[...(S.lists||[]),{id:'tK',name:'Khoá thử',lg:'dh'}];
    for(const [id,lg,al] of [['e1','en','Eng A'],['e2','en','Eng A'],['d1','dh','Kinh thử'],['d2','dh','Kinh thử']]){const t={id,name:'Bai '+id,album:al,size:0,loc:true,subs:{},added:Date.now(),lg};await putMeta0(t);await putAudio(id,new Blob([buf],{type:'audio/wav'}));(lg===effLg()?tracks:HIDT).push(t);}
    setUnitList('Kinh thử','tK');save();renderLib();});
  // các tab
  for(const [sel,name] of [['nav button[data-dh]','tab Pháp thoại'],['nav button[data-v="vLib"]','tab Khoá học'],['nav button[data-v="vPlay"]','tab Nghe'],['nav button[data-v="vSet"]','tab Cài đặt']]){
    if(await p.locator(sel).count()){await tapSel(sel);await p.waitForTimeout(500);check(name,errs.length===0,errs.slice(-1).join(''));}}
  // Cài đặt → bảng giọng → nhập khoá (ô nhập phải hiện trên cùng) → chọn giọng
  await p.evaluate(()=>{delete S.gcKey;showView('vSet');});await p.waitForTimeout(300);
  {const tb=p.locator('button',{hasText:'Tài khoản'}).first();if(await tb.count())await tb.tap().catch(()=>{});await p.waitForTimeout(400);}
  if(await p.locator('#viRow').count()){await tapSel('#viRow');await p.waitForTimeout(600);check('mở bảng giọng',await p.evaluate(()=>document.querySelector('#mSheet').classList.contains('on')));
    await tapSel('[data-vpa="gckey"]');await p.waitForTimeout(400);const t=await onTop('#askIn');check('ô nhập khoá hiện trên cùng',t===true,t);
    if(t===true){await p.fill('#askIn','AIzaTEST');await tapSel('#askOk');await p.waitForTimeout(1000);
      check('lưu khoá + hiện giọng Google',await p.evaluate(()=>S.gcKey==='AIzaTEST'&&document.querySelector('#sheetBox').innerText.includes('Aoede')));
      // cuộn xuống rồi chạm 1 giọng ở dưới → danh sách phải giữ nguyên chỗ, không nhảy lên đầu
      await p.evaluate(()=>{const sc=document.querySelector('#sheetBox .vpScroll');if(sc)sc.scrollTop=sc.scrollHeight;});await p.waitForTimeout(200);
      const top0=await p.evaluate(()=>{const sc=document.querySelector('#sheetBox .vpScroll');return sc?sc.scrollTop:-1;});
      const lastV=await p.evaluate(()=>{const r=[...document.querySelectorAll('#sheetBox [data-vp^="kv:"]')].pop();return r?r.dataset.vp:null;});
      if(lastV){await p.tap('[data-vp="'+lastV+'"]',{timeout:5000}).catch(()=>{});await p.waitForTimeout(700);const top1=await p.evaluate(()=>{const sc=document.querySelector('#sheetBox .vpScroll');return sc?sc.scrollTop:-1;});
        check('chạm nghe thử: danh sách giữ nguyên chỗ',top0>0&&Math.abs(top1-top0)<5,'trước '+top0+' sau '+top1);
        await p.evaluate(()=>{document.querySelector('#mAsk').classList.remove('on');});}
      await tapSel('[data-vp="gc:vi-VN-Chirp3-HD-Aoede"]');await p.waitForTimeout(800);check('chạm giọng: chọn + bảng vẫn mở',await p.evaluate(()=>S.gcVoice==='vi-VN-Chirp3-HD-Aoede'&&document.querySelector('#mSheet').classList.contains('on')));}
    await p.evaluate(()=>closeModals());}
  // mọi hộp hỏi phải nằm trên bảng đang mở
  await p.evaluate(()=>{openModal('mSheet');setTimeout(()=>askConfirm('thử','OK'),0);});await p.waitForTimeout(300);{const t=await onTop('#askOk');check('hộp hỏi trên bảng',t===true,t);}await p.evaluate(()=>{document.querySelector('#mAsk').classList.remove('on');closeModals();});
  // Pháp thoại: nhấn giữ bài → menu có Chọn → ☰ hiện
  await p.evaluate(()=>{if(!DHM)dhMode(true);});await p.waitForTimeout(600);await p.evaluate(()=>{S.secCol={};S.albCol={};renderLib();});await p.waitForTimeout(300);
  if(await p.locator('#libList .trk').count()){await hold('#libList .trk');const has=await p.locator('#sheetBox [data-a="__pick"]').count();check('nhấn giữ bài → có ☑️ Chọn',has>0);
    if(has){await tapSel('#sheetBox [data-a="__pick"]');await p.waitForTimeout(500);check('Chọn → hiện ☰',await p.evaluate(()=>selMode&&[...document.querySelectorAll('#libList .hdl')].some(x=>x.offsetParent)));await p.evaluate(()=>{finishLibraryEdit53();if(selMode)exitSel();});}}
  // phát + tua bằng thanh nhỏ
  await p.evaluate(async()=>{await loadTrack(tracks[0],false);audio.muted=true;showView('vLib');updMini();});await p.waitForTimeout(800);
  if(await p.locator('#miniWave').count()){const bb=await p.locator('#miniWave').boundingBox();if(bb){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:bb.x+10,y:bb.y+bb.height/2}]});for(let k=1;k<=6;k++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:bb.x+10+k*bb.width/12,y:bb.y+bb.height/2}]});await p.waitForTimeout(20);}
    check('kéo tua hiện thời gian',await p.evaluate(()=>{const t=document.querySelector('#mwTip');return t&&t.style.display==='block';}));await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(400);
    check('thả tay → tua tới giữa bài',await p.evaluate(()=>audio.currentTime>0.3));}}
  // chỉ nghe bản dịch (giọng Google AI): các câu đọc liền nhau, không ngắt quãng
  {const r=await p.evaluate(async()=>{const srt=[0,1,2,3,4].map(k=>`${k+1}\n00:00:0${k},000 --> 00:00:0${k},900\nSentence ${k}.\n`).join('\n');
      const t={id:'vo1',name:'VO test',album:'VO',size:0,loc:true,subs:{main:srt},trans:Object.fromEntries([0,1,2,3,4].map(k=>['Sentence '+k+'.','Câu số '+k+'.'])),added:Date.now(),lg:effLg()};
      await putMeta0(t);await putAudio('vo1',await getAudio(tracks[0].id));tracks.push(t);await loadTrack(t,false);audio.muted=true;
      S.viEng='gcloud';S.gcKey='AIzaTEST';S.gcVoice='vi-VN-Chirp3-HD-Aoede';GC.off=0;window._voT=[];const A0=window.Audio;window.Audio=function(u){const a=new A0(u);a.muted=true;a.addEventListener('playing',()=>_voT.push(performance.now()));a.addEventListener('ended',()=>_voT.push(-performance.now()));return a;};
      S.viOnly=true;voStart();await new Promise(r=>setTimeout(r,9000));voStop();window.Audio=A0;S.viOnly=false;
      const st=_voT.filter(x=>x>0),en=_voT.filter(x=>x<0).map(x=>-x);const gaps=[];for(let k=0;k+1<st.length;k++)gaps.push(st[k+1]-en[k]);return {n:st.length,gaps};});
    check('chỉ nghe bản dịch: đọc đủ các câu',r.n>=4,'mới đọc '+r.n+' câu');console.log('   khoảng nghỉ giữa câu: '+r.gaps.map(x=>Math.round(x)+'ms').join(', '));check('chỉ nghe bản dịch: không ngắt quãng (khoảng nghỉ < 0,45 s)',r.gaps.length&&Math.max(...r.gaps)<450,'khoảng nghỉ '+r.gaps.map(x=>Math.round(x)+'ms').join(', '));}
  // KorvaTTS (giả lập đúng cách app Android chạy: 1 luồng tạo giọng — mỗi câu 400 ms, phát trên luồng riêng 600 ms)
  await p.evaluate(()=>{const W=[];let busy=Promise.resolve();const cache=new Set();const q=f=>{const r=busy.then(f);busy=r.catch(()=>{});return r;};const sleep=ms=>new Promise(r=>setTimeout(r,ms));
    window._kvLog=[];window.dfKorva={status:async()=>({installed:true,size:4e8}),load:async()=>({ms:10}),stop:async()=>{},addListener:async()=>({remove(){}}),
      prefetch:o=>q(async()=>{if(!cache.has(o.text)){await sleep(400);cache.add(o.text);}_kvLog.push(['pre',o.text,performance.now()]);}),
      speak:o=>q(async()=>{if(!cache.has(o.text)){await sleep(400);cache.add(o.text);}}).then(async()=>{_kvLog.push(['play',o.text,performance.now(),o.voice]);await sleep(600);_kvLog.push(['end',o.text,performance.now()]);})};
    KV.st={installed:true,size:4e8};KV.loading=null;});
  await p.evaluate(()=>{showView('vSet');setTimeout(()=>viPickAll(),0);});await p.waitForTimeout(700);
  if(await p.locator('[data-vp="kv:bao_kim"]').count()){await p.locator('[data-vp="kv:bao_kim"]').scrollIntoViewIfNeeded();await p.tap('[data-vp="kv:bao_kim"]');await p.waitForTimeout(1500);
    const r=await p.evaluate(()=>({sel:S.viEng+':'+S.viVoice,open:document.querySelector('#mSheet').classList.contains('on'),ask:document.querySelector('#mAsk').classList.contains('on'),said:_kvLog.some(x=>x[0]==='play'&&x[3]==='bao_kim')}));
    check('Korva (đã tải): chạm → nghe ngay + chọn, bảng vẫn mở, không hỏi',r.sel==='korva:bao_kim'&&r.open&&!r.ask&&r.said,JSON.stringify(r));}
  await p.evaluate(()=>closeModals());
  {const r=await p.evaluate(async()=>{const t=tracks.find(x=>x.id==='vo1');if(!t)return {n:0,gaps:[]};await loadTrack(t,false);audio.muted=true;_kvLog.length=0;S.viEng='korva';S.viVoice='bao_kim';S.viOnly=true;voStart();await new Promise(r=>setTimeout(r,6500));voStop();S.viOnly=false;
      const pl=_kvLog.filter(x=>x[0]==='play'),en=_kvLog.filter(x=>x[0]==='end');const gaps=[];for(let k=0;k+1<pl.length;k++)gaps.push(pl[k+1][2]-en[k][2]);return {n:pl.length,gaps};});
    console.log('   Korva — khoảng nghỉ giữa câu: '+r.gaps.map(x=>Math.round(x)+'ms').join(', '));
    check('Korva chỉ nghe bản dịch: không ngắt quãng (< 0,45 s)',r.n>=4&&Math.max(...r.gaps)<450,'đọc '+r.n+' câu, khoảng nghỉ '+r.gaps.map(x=>Math.round(x)).join(','));}
  // Korva chưa tải: chạm chỉ nghe mẫu, không bật hộp hỏi
  await p.evaluate(()=>{window.dfKorva.status=async()=>({installed:false});KV.st={installed:false};S.viEng='sys';setTimeout(()=>viPickAll(),0);});await p.waitForTimeout(700);
  if(await p.locator('[data-vp="kv:gia_bao"]').count()){await p.locator('[data-vp="kv:gia_bao"]').scrollIntoViewIfNeeded();await p.tap('[data-vp="kv:gia_bao"]');await p.waitForTimeout(900);
    const r=await p.evaluate(()=>({ask:document.querySelector('#mAsk').classList.contains('on'),open:document.querySelector('#mSheet').classList.contains('on'),dl:!!document.querySelector('[data-vpa="kvdl"]'),pv:!!document.querySelector('[data-vp="kv:gia_bao"].pv')}));
    check('Korva (chưa tải): chạm → nghe mẫu tại chỗ, không hỏi, có nút tải',!r.ask&&r.open&&r.dl&&r.pv,JSON.stringify(r));}
  await p.evaluate(()=>{closeModals();delete window.dfKorva;S.viEng='gcloud';});
  // giọng đã chọn được giữ: nghe thử giọng điện thoại rồi chọn ngay giọng khác → không bị trả về giọng cũ; mở lại app vẫn đúng giọng
  {await p.evaluate(()=>{S.viEng='sys';save();window.dfTTS={speak:()=>new Promise(r=>setTimeout(r,1500)),stop:async()=>{}};setTimeout(()=>viPickAll(),0);});await p.waitForTimeout(800);
   await p.tap('[data-vp="sys"]').catch(()=>{});await p.waitForTimeout(200);await p.locator('[data-vp="gc:vi-VN-Chirp3-HD-Charon"]').scrollIntoViewIfNeeded().catch(()=>{});await p.tap('[data-vp="gc:vi-VN-Chirp3-HD-Charon"]').catch(()=>{});await p.waitForTimeout(2500);
   const a=await p.evaluate(()=>S.viEng+':'+S.gcVoice);await p.evaluate(()=>{closeModals();delete window.dfTTS;});
   check('chọn giọng sau khi nghe thử giọng máy: giữ đúng giọng mới',a==='gcloud:vi-VN-Chirp3-HD-Charon',a);}
  // khoá API còn nguyên sau khi mở lại app / cập nhật, kể cả khi cài đặt bị ghi đè
  await p.reload();await p.waitForTimeout(4000);check('khoá Google còn sau khi mở lại app',await p.evaluate(()=>S.gcKey==='AIzaTEST'));check('giọng đã chọn còn sau khi mở lại app',await p.evaluate(()=>S.viEng==='gcloud'&&S.gcVoice==='vi-VN-Chirp3-HD-Charon'));
  await p.evaluate(()=>{const o=JSON.parse(localStorage.getItem('engamp'));delete o.gcKey;localStorage.setItem('engamp',JSON.stringify(o));});await p.reload();await p.waitForTimeout(4000);
  check('khoá Google còn khi cài đặt bị ghi đè',await p.evaluate(()=>S.gcKey==='AIzaTEST'));
  check('khoá Google hiện trong Cài đặt → AI',await p.evaluate(()=>{const r=document.querySelector('.keyrow[data-k="gcKey"] .kval');return !!r&&/AIza/.test(r.textContent);}));
  // tốc độ giọng Việt theo tốc độ trình phát; menu Phụ đề không còn mục tốc độ riêng
  {const r=await p.evaluate(async()=>{setRate(1.25);let sent=null;const f0=window.fetch;window.fetch=function(u,o){if(String(u).includes('text:synthesize'))sent=JSON.parse(o.body).audioConfig.speakingRate;return f0.apply(this,arguments);};
     S.viEng='gcloud';GC.off=0;try{await gcBytes('Câu kiểm tra tốc độ '+Date.now(),undefined);}catch(e){}window.fetch=f0;setRate(1);return {sent,korva:kvOpt('x').speed};});
   check('giọng Việt đọc theo tốc độ trình phát (1.25×)',r.sent===1.25,JSON.stringify(r));}
  // ✂️ phân đoạn tự nhiên: các mảnh bị cắt giữa câu được nối lại thành câu trọn vẹn, thời gian vẫn khớp
  {const r=await p.evaluate(async()=>{S.gemKey='AIzaTESTGEMINI00000000000000000000000';S.autoTr=false;
      const frag=['Hello everyone and','welcome to the lesson. Today we','will learn about','bad choices. Why do people','make the same mistakes','again and again? Let us','find out together.'];
      const srt=frag.map((x,k)=>`${k+1}\n00:00:${String(k*2).padStart(2,'0')},000 --> 00:00:${String(k*2+1).padStart(2,'0')},900\n${x}\n`).join('\n');
      const t={id:'ns1',name:'NS test',album:'NS',size:0,loc:true,subs:{main:srt},added:Date.now(),lg:effLg()};await putMeta0(t);tracks.push(t);
      const ok=await natSeg(t);const C=buildCuesFrom(t);return {ok,n:C.length,first:C[0]&&C[0].en,firstS:C[0]&&C[0].s,lastE:C[C.length-1]&&C[C.length-1].e,how:t.natSeg,orig:!!t.subs.mainOrig};});
    check('phân đoạn tự nhiên: nối mảnh thành câu trọn vẹn',r.ok&&r.n===4&&r.first==='Hello everyone and welcome to the lesson.'&&Math.abs(r.firstS-0)<0.01&&Math.abs(r.lastE-13.9)<0.01&&r.how===2&&r.orig,JSON.stringify(r));
    const u=await p.evaluate(async()=>{const t=tracks.find(x=>x.id==='ns1');await natSegUndo(t);return buildCuesFrom(t).length;});check('phân đoạn: quay về gốc',u===1,'còn '+u+' đoạn');}
  // ✨ Chính tả: AI phân đoạn lại cả bài cho tự nhiên rồi soát chính tả; có nút về phân đoạn gốc
  {const r=await p.evaluate(async()=>{const t=tracks.find(x=>x.id==='ns1');delete t.natSeg;openLessonText(t);$('#lessonSpell92').click();
      for(let i=0;i<60;i++){await new Promise(z=>setTimeout(z,250));if(!spellBusy92&&$('#nsUndo92'))break;}
      const res={seg:!!(t.subs&&t.subs.mainOrig),n:buildCuesFrom(t).length,undo:!!$('#nsUndo92'),tx:$('#pasteTx').value.includes('Hello everyone and welcome to the lesson.')};closeModals();return res;});
    check('✨ Chính tả gồm phân đoạn tự nhiên + nút về gốc',r.seg&&r.n===4&&r.undo&&r.tx,JSON.stringify(r));}
  // ⚙ không còn nút Đóng / Dịch lại; Văn bản hiển thị theo cài đặt phụ đề (lời dịch chữ nhỏ, màu khác); ✨ Chính tả · Dịch lại gọi dịch lại theo ngữ cảnh
  {const r=await p.evaluate(async()=>{const srt=(L)=>L.map((x,k)=>`${k+1}\n00:00:0${k*2},000 --> 00:00:0${k*2+1},500\n${x}\n`).join('\n');
      const t={id:'pv1',name:'PV test',album:'PV',size:0,loc:true,subs:{main:srt(['Hello there.','How are you?']),vi:srt(['Xin chào.','Bạn khoẻ không?'])},added:Date.now(),lg:'en'};tracks.push(t);await putMeta0(t);
      pSetOpen('sub');const gearBtns=[...document.querySelectorAll('#sheetBox button')].map(b=>b.textContent);closeModals();
      setSub('bi');openLessonText(t);const biV=document.querySelectorAll('#pasteView .pvV').length,taHid=$('#pasteTx').hidden;
      const g1=getComputedStyle(document.querySelector('#pasteView .pvV')),g2=getComputedStyle(document.querySelector('#pasteView .pvL')),cV={fontSize:g1.fontSize,color:g1.color},cL={fontSize:g2.fontSize,color:g2.color};
      setSub('en');const enV=document.querySelectorAll('#pasteView .pvV').length,enL=document.querySelectorAll('#pasteView .pvL').length;
      $('#lessonEdit').click();const edit=!$('#pasteTx').hidden&&$('#pasteView').hidden;lessonEditing(false);
      const dh0=DHM;DHM=false;let called=0;const tr0=trRedo;trRedo=async()=>{called++;};const ns0=natSeg;natSeg=async()=>false;
      $('#lessonSpell92').click();for(let i=0;i<40&&(spellBusy92||!called);i++)await new Promise(z=>setTimeout(z,200));trRedo=tr0;natSeg=ns0;DHM=dh0;closeModals();setSub('bi');
      return {noEdit:!$('#lessonEdit').getClientRects().length,noClose:!$('#mPaste .pstFoot [data-close]').getClientRects().length,gearBtns,biV,taHid,sz:[parseFloat(cL.fontSize),parseFloat(cV.fontSize)],col:cV.color!==cL.color,enV,enL,edit,called,lab:$('#lessonSpell92').textContent};});
    check('Văn bản theo cài đặt phụ đề + ✨ Chính tả · Dịch lại',!r.gearBtns.some(x=>/Đóng|Dịch lại/.test(x))&&r.biV===2&&r.taHid&&r.sz[1]<r.sz[0]&&r.col&&r.enV===0&&r.enL===2&&r.edit&&r.called===1&&/Sửa lỗi/.test(r.lab)&&r.noEdit&&r.noClose,JSON.stringify(r));}
  // Văn bản: thanh dưới ⚙ · A− · A+ · 🌐 · ⧉ · ✨ Sửa lỗi (bỏ Sao chép cũ), 📊 Từ vựng lên đầu cạnh nút i
  {const r=await p.evaluate(async()=>{const t=tracks.find(x=>x.id==='pv1');setSub('en');openLessonText(t);await new Promise(z=>setTimeout(z,100));
      const vis=e=>e&&e.getClientRects().length>0,foot=[...document.querySelectorAll('#mPaste .pstFoot>button')].filter(vis).map(b=>b.textContent.trim());
      const H=[...document.querySelector('#mPaste .pstH').children].filter(vis).map(e=>e.id||e.tagName);
      const fs0=parseFloat(getComputedStyle(document.querySelector('#pasteView .pvL')).fontSize);$('#pvFp95').click();$('#pvFp95').click();const fs1=parseFloat(getComputedStyle(document.querySelector('#pasteView .pvL')).fontSize);$('#pvFm95').click();$('#pvFm95').click();
      $('#pvBi95').click();const biOn=subState()==='bi'&&$('#pvBi95').classList.contains('on')&&document.querySelectorAll('#pasteView .pvV').length===2;$('#pvBi95').click();const biOff=subState()==='en'&&!document.querySelectorAll('#pasteView .pvV').length;
      let copied=0;const c0=$('#lessonCopy').onclick;$('#lessonCopy').onclick=()=>copied++;$('#pvCp95').click();$('#lessonCopy').onclick=c0;
      const src=[...document.querySelectorAll('#lessonSources .btn')].filter(vis),W=src.concat([...document.querySelectorAll('#mPaste .pstFoot>button')].filter(vis)).map(b=>Math.round(b.getBoundingClientRect().width));const fb=[...document.querySelectorAll('#mPaste .pstFoot>button')].filter(vis).map(b=>b.getBoundingClientRect()),sb=src.map(b=>b.getBoundingClientRect());const gap=(a)=>a.slice(1).map((r,i)=>Math.round(r.left-a[i].right));const sheet={plus:src.every(b=>/^＋/.test(b.textContent)),sq:fb.slice(0,4).map(r=>[Math.round(r.width),Math.round(r.height)]),sp:[fb[4].width,fb[4].height],fit:(()=>{const e=$('#lessonSpell92');return e.scrollWidth<=e.clientWidth+1;})(),sw:[...new Set(sb.map(r=>Math.round(r.width)))],gaps:[...new Set(gap(fb).concat(gap(sb)))]};
      pvRender();pvRender();const again=[...document.querySelectorAll('#mPaste .pstFoot>button')].filter(vis).length;closeModals();setSub('bi');return {foot,H,fs:[fs0,fs1],biOn,biOff,copied,sheet,again};});
    const want=JSON.stringify(['A−','A+','🌐','⧉','✨ Sửa lỗi']);
    check('Văn bản: thanh A− A+ 🌐 ⧉ ✨ Sửa lỗi đều nhau, nguồn ＋ Ảnh/File/Cloud, 📊 Từ vựng cạnh nút i',JSON.stringify(r.foot)===want&&r.H.join()==='lessonTextTitle,lessonStats51,pasteInfo'&&r.fs[1]>r.fs[0]&&r.biOn&&r.biOff&&r.copied===1&&r.sheet.plus&&new Set(r.sheet.sq.map(x=>x[0]).concat([Math.round(r.sheet.sp[0])])).size===1&&r.sheet.sq.every(x=>x[1]<=42)&&r.sheet.fit&&r.sheet.sw.length===1&&r.sheet.gaps.length===1&&r.again===5,JSON.stringify(r));}
  // tự sửa phụ đề trước khi dịch: bỏ tiếng đệm “uh”, không đụng mốc thời gian
  {const r=await p.evaluate(async()=>{const srt='1\n00:00:00,000 --> 00:00:02,000\nOkay, and then uh we see the word approximately.\n\n2\n00:00:02,000 --> 00:00:04,000\nApproximately means uh about.\n';
      const t={id:'sf1',name:'SF test',album:'SF',size:0,loc:true,subs:{main:srt},added:Date.now(),lg:'en',natSeg:1};tracks.push(t);await putMeta0(t);
      const ok=await subFix(t);return {ok,main:t.subs.main,flag:t.subFix,again:await subFix(t)};});
    check('tự sửa phụ đề: bỏ “uh”, giữ mốc thời gian',r.ok&&!/\buh\b/.test(r.main)&&r.main.includes('00:00:02,000 --> 00:00:04,000')&&r.main.includes('Okay, and then we see the word approximately.')&&r.flag===1&&r.again===false,JSON.stringify(r));}
  // 📥 Tải bài học về máy: tải cả bài từ trang web (Diệu Pháp Âm), không báo “đã có đủ” khi còn bài chưa tải
  {const r=await p.evaluate(async()=>{const mk=async(id)=>{const t={id,name:id+'.mp3',album:'DLW / Tap 3',size:0,loc:false,subs:{},added:Date.now(),lg:effLg(),web:{url:'https://media.test/mp3/'+id+'.mp3'}};tracks.push(t);await putMeta0(t);return t;};
      const L=[await mk('dw1'),await mk('dw2')];let msgs=[];const t0=toast;toast=(m)=>{msgs.push(String(m));};try{await folderDownload('DLW');}finally{toast=t0;}
      return {loc:L.map(isLocal),msgs};});
    check('Tải thư mục về máy: gồm cả bài từ web',r.loc.every(Boolean)&&r.msgs.some(m=>/Đã tải đủ 2 bài/.test(m))&&!r.msgs.some(m=>/đã có đủ/.test(m)),JSON.stringify(r));}
  // luồng web tự quay về đầu bài (máy chủ không cho nối tiếp) → tự tải về máy và phát tiếp đúng chỗ
  {const r=await p.evaluate(async()=>{const t={id:'wj1',name:'Web jump',album:'WJ',size:0,loc:false,subs:{},added:Date.now(),lg:effLg(),web:{url:'https://media.test/long60.wav'}};tracks.push(t);await putMeta0(t);
      cur=t;audio._surl='https://media.test/long60.wav';audio.src=audio._surl;await new Promise(z=>audio.addEventListener('loadedmetadata',z,{once:true}));
      let got=null;const f0=webSeekFix;webSeekFix=async()=>{got=WSK.want;};const D=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'currentTime');
      audio.currentTime=30;await new Promise(z=>setTimeout(z,2800));audio.dispatchEvent(new Event('timeupdate'));
      D.set.call(audio,0.5);audio.dispatchEvent(new Event('timeupdate'));await new Promise(z=>setTimeout(z,100));
      // app tự tua về đầu (lặp bài) thì KHÔNG coi là lỗi
      await new Promise(z=>setTimeout(z,6500));webSeekFix=async()=>{};WSK.want=null;
      let got2=0;const dl0=dlog;dlog=(k,m)=>{if(/⏮/.test(String(m)))got2++;return dl0(k,m);};audio.currentTime=30;await new Promise(z=>setTimeout(z,2800));audio.dispatchEvent(new Event('timeupdate'));audio.currentTime=0;audio.dispatchEvent(new Event('timeupdate'));
      dlog=dl0;webSeekFix=f0;audio._surl=null;cur=null;return {got,got2};});
    check('luồng web tự về đầu → tải về rồi phát tiếp đúng chỗ',r.got!=null&&Math.abs(r.got-30)<2&&r.got2===0,JSON.stringify(r));}
  // phát bài web → tự tải về máy (lỗi thì thử lại), tải xong chuyển sang bản trên máy
  {const r=await p.evaluate(async()=>{const t={id:'wb1',name:'Web bg',album:'WB',size:0,loc:false,subs:{},added:Date.now(),lg:effLg(),web:{url:'https://media.test/mp3/wb1.mp3'}};tracks.push(t);await putMeta0(t);
      let n=0,swap=0;const d0=webDlBlob,s0=webSwapLocal;webDlBlob=async x=>{n++;if(n===1)throw new Error('Failed to fetch');return d0(x);};webSwapLocal=async()=>{swap++;};const st=setTimeout;
      window.setTimeout=(f,ms,...a)=>st(f,Math.min(ms,50),...a);cur=t;try{await webBg(t);}finally{window.setTimeout=st;webDlBlob=d0;webSwapLocal=s0;cur=null;}
      return {n,loc:isLocal(t),swap};});
    check('phát bài web: tự tải về máy, lỗi thì thử lại, xong chuyển sang bản trên máy',r.n===2&&r.loc&&r.swap===1,JSON.stringify(r));}
  // kết nối tai nghe → phát tiếp đúng bài đang nghe dở (không nhảy sang bài khoá học khác)
  {const r=await p.evaluate(async()=>{const A={id:'hp1',name:'Dang nghe',album:'HP',size:1,loc:true,subs:{},added:Date.now(),lg:effLg()},B={id:'hp2',name:'Bai khoa hoc',album:'HP2',size:1,loc:true,subs:{},added:Date.now(),lg:effLg()};tracks.push(A,B);
      const c0=cur,m0=S.mainLessonId,h0=S.hpAuto,p0=play,l0=loadTrack;let played=0,loaded=null;play=()=>{played++;};loadTrack=async t=>{loaded=t.id;};cur=A;S.mainLessonId='hp2';S.hpAuto=true;audio.pause();
      try{await dfHeadsetResume(true);}finally{play=p0;loadTrack=l0;cur=c0;S.mainLessonId=m0;S.hpAuto=h0;}return {played,loaded};});
    check('tai nghe kết nối: phát tiếp đúng bài đang nghe',r.played===1&&r.loaded===null,JSON.stringify(r));}
  // khoá học có bài đang phát: tiêu đề khoá hiện 🔊 (kể cả khi thu gọn)
  {const r=await p.evaluate(async()=>{const c0=cur;const t=tracks.find(x=>!x.textOnly&&listOf(unitKey(x)));if(!t)return {skip:1};cur=t;const sid=listOf(unitKey(t));S.secCol=S.secCol||{};
      renderLib();await new Promise(z=>setTimeout(z,100));const el=document.querySelector('.sect[data-sec="'+sid+'"]');const has=!!el&&!el.querySelector('.nowp')&&el.classList.contains('curs');
      const others=[...document.querySelectorAll('.sect[data-sec]')].filter(x=>x.dataset.sec!==sid&&(x.querySelector('.nowp')||x.classList.contains('curs'))).length;cur=c0;renderLib();return {has,others,found:!!el};});
    check('khoá học đang phát: tô nổi bật, không có 🔊 (loa chỉ ở thư mục chứa + bài)',r.skip||(r.found&&r.has&&r.others===0),JSON.stringify(r));}
  // Hẹn giờ: 2 mục (Hẹn giờ tắt / Lên lịch học); lịch học riêng cho từng mục Pháp thoại / Khoá học / Podcast
  {const r=await p.evaluate(async()=>{delete S.studyPlan;delete S.studyPlans;S.studyRows60=[];$('#cMode').click();await new Promise(z=>setTimeout(z,200));
      const tabs=[...document.querySelectorAll('#slpTabs button')].map(b=>b.textContent);const sleepVis=!$('#slpSec').hidden&&$('#studyPanel60').hidden;
      document.querySelector('#slpTabs [data-st="study"]').click();const studyVis=$('#slpSec').hidden&&!$('#studyPanel60').hidden;
      const secTabs=[...document.querySelectorAll('#stSecTabs button')].map(b=>b.dataset.sec);
      const tq={id:'stq1',name:'Bai lich',album:'STQ / Tap 1',size:1,loc:true,subs:{},added:Date.now(),lg:effLg()};tracks.push(tq);const k=stSec60(tq);
      document.querySelector('#stSecTabs [data-sec="'+k+'"]').click();
      const al=$('#stAlb');al.value='STQ / Tap 1';al.dispatchEvent(new Event('change',{bubbles:true}));const trOpts=$('#stTrack').options.length,onAfterPick=stPlans60()[k].on;
      const n=$('#stN');n.value='2';n.dispatchEvent(new Event('change',{bubbles:true}));const slots=document.querySelectorAll('#stSlots .stSlot').length;
      document.querySelector('#stDays [data-wd="1"]').click();
      const en=document.querySelector('#stSlots .stSlot[data-i="1"] input[data-k="end"]');en.value=document.querySelector('#stSlots .stSlot[data-i="1"] input[data-k="time"]').value.slice(0,2)+':45';en.dispatchEvent(new Event('change',{bubbles:true}));
      const noMode=!document.querySelector('#stSlots select');
      // đổi giờ bắt đầu → giờ kết thúc tự dời theo (lần 1: 30 phút; lần 2: giữ 45 phút)
      const st0=document.querySelector('#stSlots .stSlot[data-i="0"] input[data-k="time"]');st0.value='11:00';st0.dispatchEvent(new Event('change',{bubbles:true}));
      const st1=document.querySelector('#stSlots .stSlot[data-i="1"] input[data-k="time"]');st1.value='13:10';st1.dispatchEvent(new Event('change',{bubbles:true}));
      const ends=[0,1].map(i=>document.querySelector('#stSlots .stSlot[data-i="'+i+'"] input[data-k="end"]').value);
      // mục khác: bật nhưng trùng giờ → báo trùng, không lưu
      const other=['dh','les','pod'].find(x=>x!==k);const O=stPlans60()[other];O.on=true;O.album='STQ / Tap 1';
      let msgs=[];const t0=toast;toast=m=>msgs.push(String(m));O.slots=[{time:stPlans60()[k].slots[0].time,end:stPlans60()[k].slots[0].end}];$('#studySave60').click();await new Promise(z=>setTimeout(z,200));const clash=msgs.some(m=>/trùng/.test(m));
      O.on=false;msgs=[];$('#studySave60').click();await new Promise(z=>setTimeout(z,300));toast=t0;
      const R=S.studyRows60;const ctx=studyTracks60();closeModals();
      return {ends,tabs,sleepVis,studyVis,secTabs,trOpts,onAfterPick,slots,noMode,clash,rows:R.length,days:R[0]&&R[0].days,m:R.map(x=>x.minutes),mode:R[0]&&R[0].mode,q:R[0]&&R[0].q,sec:R.every(x=>x.sec===k),qn:(ctx.secQ&&ctx.secQ['q_'+k]||[]).map(t=>t.id)};});
    check('Lịch học riêng từng mục (Pháp thoại / Khoá học / Podcast)',JSON.stringify(r.ends)==='["06:45","13:40"]'&&r.tabs.length===2&&r.sleepVis&&r.studyVis&&JSON.stringify(r.secTabs)==='["dh","les","pod"]'&&r.trOpts===2&&r.onAfterPick&&r.slots===2&&r.noMode&&r.clash&&r.rows===2&&JSON.stringify(r.days)==='[2,3,4,5,6,7]'&&JSON.stringify(r.m)==='[45,30]'&&r.mode==='ralb'&&/^q_/.test(r.q)&&r.sec&&JSON.stringify(r.qn)==='["stq1"]',JSON.stringify(r));}
  // lần học: tự xếp theo giờ, nút ＋ thêm lần, nút ✕ xoá lần (có xác nhận)
  {const r=await p.evaluate(async()=>{$('#cMode').click();await new Promise(z=>setTimeout(z,150));document.querySelector('#slpTabs [data-st="study"]').click();
      const P=stPlans60()[S.stSec||'les'];P.slots=[{time:'06:00',end:'06:30'},{time:'07:00',end:'07:30'}];stRender60();
      $('#stAdd').click();await new Promise(z=>setTimeout(z,50));const dlg=$('#mStAdd').classList.contains('on'),n2=document.querySelectorAll('#stSlots .stSlot').length;
      $('#stAddNo').click();const noAdd=document.querySelectorAll('#stSlots .stSlot').length===2&&!$('#mStAdd').classList.contains('on');
      $('#stAdd').click();const T=$('#stAddT'),E=$('#stAddE');T.value='06:15';T.dispatchEvent(new Event('change'));const clash=$('#stAddOk').disabled&&/Trùng/.test($('#stAddMsg').textContent);
      T.value='09:00';T.dispatchEvent(new Event('change'));E.value='09:45';E.dispatchEvent(new Event('change'));T.value='10:00';T.dispatchEvent(new Event('change'));const keepDur=E.value==='10:45';
      T.value='08:00';T.dispatchEvent(new Event('change'));$('#stAddOk').click();const n3=document.querySelectorAll('#stSlots .stSlot').length,dlgShut=!$('#mStAdd').classList.contains('on');
      const last=document.querySelector('#stSlots .stSlot[data-i="2"] input[data-k="time"]');last.value='05:00';last.dispatchEvent(new Event('change',{bubbles:true}));
      const order=[...document.querySelectorAll('#stSlots input[data-k="time"]')].map(x=>x.value);
      const a0=askConfirm;let asked=0;askConfirm=async()=>{asked++;return false;};document.querySelector('#stSlots [data-del="1"]').click();await new Promise(z=>setTimeout(z,100));const keptOnNo=document.querySelectorAll('#stSlots .stSlot').length;
      askConfirm=async()=>{asked++;return true;};document.querySelector('#stSlots [data-del="1"]').click();await new Promise(z=>setTimeout(z,100));askConfirm=a0;
      const after=[...document.querySelectorAll('#stSlots input[data-k="time"]')].map(x=>x.value);closeModals();return {dlg,n2,noAdd,clash,keepDur,dlgShut,n3,order,asked,keptOnNo,after};});
    check('lần học: tự xếp theo giờ, ＋ mở bảng chọn giờ + xác nhận, ✕ xoá có xác nhận',r.dlg&&r.n2===2&&r.noAdd&&r.clash&&r.keepDur&&r.dlgShut&&r.n3===3&&JSON.stringify(r.order)==='["05:00","06:00","07:00"]'&&r.asked===2&&r.keptOnNo===3&&JSON.stringify(r.after)==='["05:00","07:00"]',JSON.stringify(r));}
  // 💾 Lưu lịch: thành công → tự đóng hộp thoại + báo; lỗi → giữ hộp thoại
  {const r=await p.evaluate(async()=>{const open=()=>getComputedStyle($('#mSleep')).display!=='none'&&$('#mSleep').getClientRects().length>0;
      $('#cMode').click();await new Promise(z=>setTimeout(z,150));document.querySelector('#slpTabs [data-st="study"]').click();
      const keep=JSON.stringify(S.studyPlans);for(const k of ['dh','les','pod'])stPlans60()[k].on=false;
      const msgs=[],t0=toast;toast=m=>msgs.push(String(m));const n0=window.dfStudy60;
      delete window.dfStudy60;$('#studySave60').click();await new Promise(z=>setTimeout(z,300));const stayOnErr=!open()&&msgs.some(m=>/Chưa lưu được lịch: /.test(m)&&!/Đang áp dụng|Mục này/.test(m));$('#cMode').click();await new Promise(z=>setTimeout(z,150));document.querySelector('#slpTabs [data-st="study"]').click();
      window.dfStudy60={status:async()=>({memoryVersion:1}),hasFile:async()=>({exists:true}),chunk:async()=>{},save:async()=>{}};
      $('#studySave60').click();await new Promise(z=>setTimeout(z,300));const closed=!open();
      toast=t0;if(n0)window.dfStudy60=n0;else delete window.dfStudy60;S.studyPlans=JSON.parse(keep);closeModals();const noBtns=$('#studySave60').textContent.trim()==='✓ Xong'&&$('#studyStop60').hidden&&$('#studyPermission60').hidden&&!$('#studyStop60').getClientRects().length;return {stayOnErr,closed,noBtns,msgs};});
    check('nút ✓ Xong: luôn đóng bảng ngay, lỗi lưu thì báo, không còn nút Dừng phiên / Cấp quyền',r.noBtns&&r.stayOnErr&&r.closed&&r.msgs.some(m=>/tắt lịch|Đã lưu/.test(m)),JSON.stringify(r));}
  // trang Khoá học / Podcast: trên cùng chỉ còn nút Tìm + Lọc (không còn nút tròn vàng)
  {const r=await p.evaluate(async()=>{closeModals();const out={};
      for(const [k,pod] of [['les',false],['pod',true]]){const nb=document.querySelector('nav button[data-v="vLib"][data-pod="'+(pod?1:0)+'"]');
        ;
        nb.click();await new Promise(z=>setTimeout(z,300));
        ['hStreak','hNews','hTest','hRead','habitInfo53'].forEach(id=>{const e=document.getElementById(id);if(e){e.hidden=false;}});
        out[k]=[...document.querySelectorAll('header button')].filter(e=>e.getClientRects().length).map(e=>e.id);}
      document.querySelector('nav button[data-v="vLib"][data-pod="0"]').click();await new Promise(z=>setTimeout(z,300));
      document.querySelector('nav button[data-v="vPlay"]').click();await new Promise(z=>setTimeout(z,300));out.play=!!$('#hPSet').getClientRects().length;return out;});
    const ok=a=>a.length===2&&a.includes('libSBtn')&&a.includes('libFBtn');
    check('Khoá học/Podcast: trên cùng chỉ còn Tìm + Lọc',ok(r.les)&&ok(r.pod)&&r.play,JSON.stringify(r));}
  // mở lịch học khi đang nghe bài Podcast → tab Podcast tự được chọn
  {const r=await p.evaluate(async()=>{closeModals();const c0=cur;S.stSec='les';S.slpTab='study';
      cur={id:'podcur',name:'P',album:'Pod / X',pod:true};$('#cMode').click();await new Promise(z=>setTimeout(z,200));
      if($('#stSecTabs').closest('[hidden]'))document.querySelector('#slpTabs [data-st="study"]').click();await new Promise(z=>setTimeout(z,100));
      const a=(document.querySelector('#stSecTabs .on')||{}).dataset?.sec;closeModals();
      cur={id:'dhcur',name:'D',album:'Kinh / A',lg:'dh'};$('#cMode').click();await new Promise(z=>setTimeout(z,200));document.querySelector('#slpTabs [data-st="study"]').click();await new Promise(z=>setTimeout(z,100));
      const b=(document.querySelector('#stSecTabs .on')||{}).dataset?.sec;closeModals();cur=c0;S.stSec='les';return {a,b};});
    check('lịch học tự chọn tab của bài đang nghe',r.a==='pod'&&r.b==='dh',JSON.stringify(r));}
  // Phát theo lịch: đến giờ tạm dừng bài đang nghe → hết giờ học phát tiếp đúng bài đó; tự chọn bài khác / rút tai nghe thì không phát lại
  {const r=await p.evaluate(async()=>{closeModals();const out={};
      $('#cMode').click();await new Promise(z=>setTimeout(z,150));document.querySelector('#slpTabs [data-st="study"]').click();await new Promise(z=>setTimeout(z,100));out.lbl=$('#stOnLbl').textContent;{const o=$('#stOnRow').getBoundingClientRect(),x=$('#studySave60').getBoundingClientRect();out.row=Math.abs((o.top+o.bottom)/2-(x.top+x.bottom)/2)<4&&o.right<=x.left;}out.pick=[...document.querySelectorAll('#studyPanel60 .stL')].some(e=>e.textContent==='Chọn bài nghe');out.noNote=!/Mỗi mục có lịch riêng/.test($('#studyPanel60').textContent);closeModals();
      const t={id:'rs1',name:'Resume me',album:'RS',size:1,loc:true,subs:{},added:Date.now(),lg:effLg()};tracks.push(t);await putMeta0(t);await putAudio(t.id,await (await fetch('https://media.test/long60.wav')).blob());
      await loadTrack(t,false);for(let i=0;i<30&&!(audio.duration>0);i++)await new Promise(z=>setTimeout(z,100));audio.muted=true;await audio.play().catch(()=>{});await new Promise(z=>setTimeout(z,300));
      out.playing0=!audio.paused;dfStudyPreempt60();out.paused=audio.paused;out.saved=(S.studyResume60||{}).id;studyHold60();out.keep=(S.studyResume60||{}).id;
      const o=cur;cur=null;await studyBack60({why:'time',headset:true});await new Promise(z=>setTimeout(z,600));out.back=cur&&cur.id;out.playing1=!audio.paused;out.cleared=!S.studyResume60;
      audio.pause();studyHold60();S.studyResume60={id:'rs1',at:Date.now()};await studyBack60({why:'user',headset:true});await new Promise(z=>setTimeout(z,200));out.userNo=audio.paused&&!S.studyResume60;
      S.studyResume60={id:'rs1',at:Date.now()};await studyBack60({why:'time',headset:false});await new Promise(z=>setTimeout(z,200));out.hsNo=audio.paused&&!S.studyResume60;
      audio.pause();return out;});
    check('Phát theo lịch: dừng bài đang nghe, hết giờ phát tiếp; chọn bài khác/rút tai nghe thì không',r.row&&r.pick&&r.noNote&&r.lbl==='Phát theo lịch'&&r.playing0&&r.paused&&r.saved==='rs1'&&r.keep==='rs1'&&r.back==='rs1'&&r.playing1&&r.cleared&&r.userNo&&r.hsNo,JSON.stringify(r));}
  // bảng lịch học hiện tình trạng trên máy: lần phát tới, cảnh báo quyền/pin (bấm để sửa), nhật ký
  {const r=await p.evaluate(async()=>{closeModals();const n0=window.dfStudy60,calls=[];const at=Date.now()+3600e3;
      window.dfStudy60={status:async()=>({supported:true,memoryVersion:1,exact:false,battery:false,notifications:true,next:[{index:0,time:'20:30',sec:'les',at}],logs:[{at:Date.now()-60e3,text:'Đến giờ 16:30 nhưng chưa kết nối tai nghe nên không phát.'}]}),permission:async()=>calls.push('perm'),battery:async()=>calls.push('bat')};
      $('#cMode').click();await new Promise(z=>setTimeout(z,150));document.querySelector('#slpTabs [data-st="study"]').click();await new Promise(z=>setTimeout(z,250));
      const tx=$('#stDiag').textContent;document.querySelector('#stDiag [data-fix="permission"]').click();document.querySelector('#stDiag [data-fix="battery"]').click();await new Promise(z=>setTimeout(z,50));
      closeModals();if(n0)window.dfStudy60=n0;else delete window.dfStudy60;return {tx,calls};});
    check('lịch học: hiện lần phát tới, cảnh báo quyền/pin bấm để sửa, nhật ký',/Lần phát tới/.test(r.tx)&&/Báo thức/.test(r.tx)&&/Pin/.test(r.tx)&&/chưa kết nối tai nghe/.test(r.tx)&&r.calls.join()==='perm,bat',JSON.stringify(r));}
  // lưu lịch khi bài đang nghe tự chuyển sang bài khác giữa chừng vẫn phải thành công (lỗi "Bài chính đã đổi" cũ)
  {const r=await p.evaluate(async()=>{closeModals();const t=tracks.find(x=>x.id==='rs1');if(!t)return {skip:true};const keep=JSON.stringify(S.studyPlans),n0=window.dfStudy60,msgs=[],t0=toast;toast=m=>msgs.push(String(m));
      const sec=stSec60(t),P=stPlans60();for(const k of ['dh','les','pod'])P[k].on=false;P[sec]={on:true,album:albumOf(t),trackId:'',days:[2,3,4,5,6,7,1],slots:[{time:'05:00',end:'05:30'}]};S.studyPlans=P;S.stSec=sec;
      let saved=null;const other=tracks.find(x=>x.id!=='rs1')||{id:'zz',name:'z'};
      window.dfStudy60={status:async()=>({memoryVersion:1,exact:true}),hasFile:async()=>{cur=other;return {exists:true};},chunk:async()=>{},save:async d=>{saved=d.data;}};
      $('#cMode').click();await new Promise(z=>setTimeout(z,150));document.querySelector('#slpTabs [data-st="study"]').click();await new Promise(z=>setTimeout(z,100));
      $('#studySave60').click();for(let i=0;i<30&&!saved;i++)await new Promise(z=>setTimeout(z,100));await new Promise(z=>setTimeout(z,100));
      toast=t0;if(n0)window.dfStudy60=n0;else delete window.dfStudy60;S.studyPlans=JSON.parse(keep);closeModals();
      return {ok:!!saved&&msgs.some(m=>/Đã lưu lịch học/.test(m)),rows:saved&&saved.rows.length,q:saved&&saved.context['q_'+sec]&&saved.context['q_'+sec].length,msgs};});
    check('lưu lịch vẫn thành công khi bài đang nghe tự chuyển giữa chừng',r.ok&&r.rows===1&&r.q>=1,JSON.stringify(r));}
  // ô số lần học: − [số] + tròn, nhập số được, nháy sáng khi bấm; ✕ nhỏ nằm gọn góc ô
  {const r=await p.evaluate(async()=>{$('#cMode').click();await new Promise(z=>setTimeout(z,150));document.querySelector('#slpTabs [data-st="study"]').click();
      const P=stPlans60()[S.stSec||'les'];P.slots=[{time:'11:00',end:'11:30'},{time:'07:00',end:'07:30'},{time:'20:30',end:'21:00'}];stRender60();
      const n=$('#stN'),sub=$('#stSub'),add=$('#stAdd'),out={type:n.type,val:n.value,ord:[...document.querySelectorAll('#stSlots input[data-k="time"]')].map(x=>x.value).join()};
      const rr=e=>e.getBoundingClientRect(),cs=e=>getComputedStyle(e);
      out.round=[sub,add].every(b=>cs(b).borderRadius==='50%'||parseFloat(cs(b).borderRadius)>=rr(b).width/2-1);
      out.order=rr(sub).left<rr(n).left&&rr(n).left<rr(add).left;
      const a0=askConfirm;let asked=0;askConfirm=async()=>{asked++;return false;};sub.click();out.flash=sub.classList.contains('flash');await new Promise(z=>setTimeout(z,80));out.keptNo=P.slots.length;
      askConfirm=async()=>{asked++;return true;};sub.click();await new Promise(z=>setTimeout(z,80));out.afterSub=P.slots.length;out.asked=asked;askConfirm=a0;
      n.value='5';n.dispatchEvent(new Event('change'));await new Promise(z=>setTimeout(z,50));out.typed=document.querySelectorAll('#stSlots .stSlot').length;
      n.value='9';n.dispatchEvent(new Event('change'));await new Promise(z=>setTimeout(z,50));out.cap=$('#stN').value;
      const c=document.querySelector('#stSlots .stSlot'),d=c.querySelector('.stDel'),R=rr(c),D=rr(d);
      out.del={w:Math.round(D.width),top:Math.round(D.top-R.top),right:Math.round(R.right-D.right)};closeModals();return out;});
    check('số lần học: lịch cũ lộn xộn tự xếp, − [ô nhập] + tròn, nháy sáng, ✕ nhỏ gọn góc',r.ord==='07:00,11:00,20:30'&&r.type==='number'&&r.val==='3'&&r.round&&r.order&&r.flash&&r.keptNo===3&&r.afterSub===2&&r.asked===2&&r.typed===5&&r.cap==='6'&&r.del.w<=26&&r.del.top<=8&&r.del.right<=8,JSON.stringify(r));}
  // hàng nút trình phát: Chế độ phát · Tốc độ · Hẹn giờ · Phụ đề · Văn bản, cùng 1 hàng
  {const r=await p.evaluate(()=>{const B=[...document.querySelectorAll('.ctl .tools > button')].filter(b=>!b.hidden&&getComputedStyle(b).display!=='none');
      return {ids:B.map(b=>b.id),rows:new Set(B.map(b=>Math.round(b.getBoundingClientRect().top))).size};});
    check('trình phát: 5 nút 1 hàng đúng thứ tự',JSON.stringify(r.ids)==='["cLoop","cRate","cMode","cList","bRep"]'&&r.rows===1,JSON.stringify(r));}
  // ⚙ trên trang Nghe: Phụ đề / Ngôn ngữ; ☰ danh sách bài thư mục + dải ngày nghe trọn; tua 10 giây
  {const r=await p.evaluate(async()=>{document.querySelector('nav button[data-v="vPlay"]').click();await new Promise(z=>setTimeout(z,300));
      const out={gear:!$('#hPSet').hidden&&$('#hPSet').getBoundingClientRect().width>0};
      $('#hPSet').click();await new Promise(z=>setTimeout(z,200));out.rows=[...document.querySelectorAll('#sheetBox .psRow')].map(x=>x.dataset.sub);
      document.querySelector('#sheetBox [data-sub="off"]').click();out.off=subState()==='off';document.querySelector('#sheetBox [data-sub="bi"]').click();out.bi=subState()==='bi';
      document.querySelector('#sheetBox [data-pst="lang"]').click();out.lang=!!$('#psLearn')&&!!$('#psTr')&&$('#psTr').options.length>1;closeModals();
      // danh sách bài: 3 bài trong 1 thư mục, nghe hết cả 3 mới tick ngày hôm nay
      const mk=async(id,nm)=>{const t={id,name:nm,album:'PLX / Day',size:100,loc:true,subs:{},added:Date.now(),lg:effLg()};tracks.push(t);await putMeta0(t);return t;};
      const A=[await mk('pl1','Bai 1'),await mk('pl2','Bai 2'),await mk('pl3','Bai 3')];cur=A[0];
      $('#cList').click();await new Promise(z=>setTimeout(z,100));out.n=document.querySelectorAll('#sheetBox .plRow').length;out.days=document.querySelectorAll('#sheetBox .plD').length;{S.albDays=S.albDays||{};const o=S.albDays['PLX / Day']=S.albDays['PLX / Day']||{};for(let i=1;i<=9;i++){const x=new Date();x.setDate(x.getDate()-i*2);o[gdk(x)]={ids:['pl1']};}closeModals();$('#cList').click();await new Promise(z=>setTimeout(z,100));out.days7=document.querySelectorAll('#sheetBox .plD').length;out.noClose=![...document.querySelectorAll('#sheetBox button')].some(b=>/Đóng/.test(b.textContent));}
      plMark(A[0]);plMark(A[1]);const td=gdk(new Date());out.partial=!(plDay('PLX / Day',td)||{}).ok;plMark(A[2]);out.ok=!!(plDay('PLX / Day',td)||{}).ok;
      out.tick=!!document.querySelector('#sheetBox .plD.td.ok');closeModals();cur=null;
      return out;});
    check('trang Nghe: ⚙ phụ đề/ngôn ngữ, ☰ danh sách + tick ngày nghe trọn',r.gear&&JSON.stringify(r.rows)==='["en","bi","off"]'&&r.off&&r.bi&&r.lang&&r.n===3&&r.days===1&&r.days7===7&&r.noClose&&r.partial&&r.ok&&r.tick,JSON.stringify(r));
    const k=await p.evaluate(async()=>{const t={id:'sk1',name:'Seek test',album:'SK',size:1,loc:true,subs:{},added:Date.now(),lg:effLg()};tracks.push(t);await putMeta0(t);await putAudio(t.id,await (await fetch('https://media.test/long60.wav')).blob());await loadTrack(t,false);for(let i=0;i<30&&!(audio.duration>20);i++)await new Promise(z=>setTimeout(z,200));audio.currentTime=20;await new Promise(z=>setTimeout(z,200));
      $('#bNextS').click();await new Promise(z=>setTimeout(z,200));const a=audio.currentTime;$('#bPrevS').click();$('#bPrevS').click();await new Promise(z=>setTimeout(z,200));return {a,b:audio.currentTime,d:audio.duration};});
    check('nút tua tới/lui 10 giây',Math.abs(k.a-30)<1&&Math.abs(k.b-10)<1,JSON.stringify(k));}
  // bấm giữ nút ▶/⏸ → chọn kiểu nghe (không phát/dừng); chạm thường vẫn phát/dừng
  {await p.evaluate(()=>{closeModals();document.querySelector('nav button[data-v="vPlay"]').click();});await p.waitForTimeout(400);
    const bb=await p.evaluate(()=>{const r=$('#bPlay').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,vis:r.width>0};});
    let r={vis:bb.vis};if(bb.vis){const cdp=await p.context().newCDPSession(p);const tp=[{x:bb.x,y:bb.y}];
      const paused0=await p.evaluate(()=>audio.paused);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:tp});await p.waitForTimeout(800);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(400);
      r=await p.evaluate(()=>{const bs=[...document.querySelectorAll('#sheetBox button')].filter(b=>b.getClientRects().length).map(b=>b.textContent);return {h:$('#sheetBox h3')&&$('#sheetBox h3').textContent,bs,paused:audio.paused,html:$('#sheetBox').innerHTML.slice(0,300)};});
      r.same=r.paused===paused0;
      if(r.bs.length){await p.evaluate(()=>{[...document.querySelectorAll('#sheetBox button')].find(b=>/Phát song ngữ/.test(b.textContent)).click();});await p.waitForTimeout(400);r.bi=await p.evaluate(()=>S.viEcho&&!S.viOnly);await p.evaluate(()=>{lmSet('orig');closeModals();});}
      r.rep=await p.evaluate(()=>{openRep();const x=!!document.querySelector('#repBody [data-lm]');closeModals();return x;});}
    check('giữ nút ▶/⏸: chọn Phát tiếng Anh / song ngữ / tiếng Việt',r.h==='Nghe'&&r.bs.some(x=>/Phát (tiếng Anh|âm thanh gốc)/.test(x))&&r.bs.some(x=>/Phát song ngữ/.test(x))&&r.bs.some(x=>/Phát tiếng Việt/.test(x))&&r.same&&r.bi&&!r.rep,JSON.stringify(r));}
  // xuất cả khoá có bài nghe từ web chưa tải: phải tự tải về rồi xuất đủ bài; tên file không bị “.mp3.mp3”
  {const r=await p.evaluate(async()=>{const id0='wx';const L=[];for(let k=1;k<=3;k++){const t={id:id0+k,name:'0'+k+' Bai web.mp3',album:'Web Course / Tap '+(k<3?1:2),size:0,loc:false,subs:{},added:Date.now()+k,lg:effLg(),web:{url:'https://media.test/mp3/w'+k+'.mp3'}};await putMeta0(t);tracks.push(t);L.push(t);}
      let zipped=null;const mz=mxZip;mxZip=async(files,onP)=>{zipped=files.map(f=>f.name);return new Blob(['x']);};const dl=window.mxDownload;
      try{await mxExport(L,'Web Course',null,null,{quiet:true,dest:'zip',mode:'en',au:'orig'});}catch(e){return {err:String(e.message||e)};}finally{mxZip=mz;}
      return {zipped,loc:L.map(t=>isLocal(t))};});
    const audio=(r.zipped||[]).filter(n=>/\.(mp3|flac|wav)$/.test(n));
    check('xuất khoá có bài web chưa tải: đủ 3 bài âm thanh',audio.length===3&&r.loc&&r.loc.every(Boolean),JSON.stringify(r));
    check('xuất: tên file không bị đuôi .mp3.mp3',!(r.zipped||[]).some(n=>/\.mp3\.(mp3|lrc)$/.test(n)),JSON.stringify(r.zipped));}
  {const r=await p.evaluate(async()=>{try{renderLib();}catch(e){}const ids=['wx1','wx2','wx3'];const html=$('#libList').innerHTML;
      return {n:ids.filter(id=>{const e=document.querySelector('.trk[data-id="'+id+'"]');return e&&e.querySelector('.dlok');}).length,shown:ids.filter(id=>document.querySelector('.trk[data-id="'+id+'"]')).length,
        tpl:ids.every(id=>{const t=tracks.find(x=>x.id===id);return t&&(t.web&&isLocal(t));})};});
    check('bài tải về khi xuất: hiện biểu tượng đã tải',r.tpl&&r.shown===3&&r.n===3,JSON.stringify(r));}
  // 2 khoá tên đầu giống nhau (Tịnh độ / Tinh hoa Nikaya) → mỗi khoá 1 thư mục riêng, giữ cấu trúc thư mục như trên app, E-Book cũng vậy
  {const r=await p.evaluate(async()=>{const L=[];const mk=(id,nm,al)=>{const t={id,name:nm,album:al,size:0,loc:false,subs:{},added:Date.now(),lg:effLg(),web:{url:'https://media.test/mp3/'+id+'.mp3'}};tracks.push(t);L.push(t);return putMeta0(t);};
      await mk('cs1','Bai A','Tịnh độ / Tập 1');await mk('cs2','Bai B','Tinh hoa Nikaya / Tập 1');await mk('cs3','Bai C','Tinh hoa Nikaya / Tập 1 / Phần 2');
      let zipped=null;const mz=mxZip;mxZip=async(files)=>{zipped=files.map(f=>f.name);return new Blob(['x']);};
      try{await Promise.race([mxExport(L,'X',null,null,{dest:'zip'}),new Promise((_,rj)=>setTimeout(()=>rj(new Error('treo — có hộp hỏi?')),20000))]);}catch(e){return {err:String(e.message||e)};}finally{mxZip=mz;}return {zipped};});
    const z=r.zipped||[];const want=['Music/X/Tinh do/Tap 1/001 Bai A.mp3','Music/X/Tinh hoa Nikaya/Tap 1/002 Bai B.mp3','Music/X/Tinh hoa Nikaya/Tap 1/Phan 2/003 Bai C.mp3'];
    check('xuất: giữ cấu trúc khoá / thư mục như trên app, không lẫn khoá',want.every(w=>z.includes(w)),JSON.stringify(r));
    check('xuất gọn: không hỏi gì, chỉ có file âm thanh (không .lrc / E-Book)',z.length===3&&z.every(n=>n.endsWith('.mp3')),JSON.stringify(r));}
  // thẻ ID3: tên bài không có “.mp3”, album = đường dẫn thư mục (không gộp lẫn), bỏ thẻ ID3v1 cũ ở cuối file
  {const r=await p.evaluate(async()=>{const fr=new Uint8Array(4000);fr.set([0x49,0x44,0x33,3,0,0,0,0,0,20]);for(let i=30;i<3800;i+=418){fr[i]=0xFF;fr[i+1]=0xFB;fr[i+2]=0x90;fr[i+3]=0x64;}
      const v1=new TextEncoder().encode('TAG'+'Old title'.padEnd(30,' ')+'x'.repeat(30)+'Tinh Hoa Nikaya tap 1'.padEnd(30,' '));const raw=new Uint8Array(4128);raw.set(fr);raw.set(v1,4000);
      const t={id:'tg1',name:'Bai Z.mp3',album:'Khoa T / Tap 1',size:raw.length,loc:true,subs:{},added:Date.now(),lg:effLg()};tracks.push(t);await putMeta0(t);await putAudio(t.id,new Blob([raw],{type:'audio/mpeg'}));
      let fs=null;const m2=mxZip;mxZip=async(files)=>{fs=files;return new Blob(['x']);};try{await mxExport([t],'Khoa T','Khoa T',{k:'path',r:'Khoa T'},{dest:'zip'});}finally{mxZip=m2;}
      const f=fs&&fs.find(x=>x.name.endsWith('.mp3'));if(!f)return {err:'không có file',fs:fs&&fs.map(x=>x.name)};const b=new Uint8Array(await new Blob([f.data]).arrayBuffer());const head=new TextDecoder('latin1').decode(b.slice(0,300));
      return {name:f.name,tit:head.includes('001 Bai Z')&&!head.includes('Bai Z.mp3'),alb:head.includes('Khoa T - Tap 1'),v1:new TextDecoder('latin1').decode(b.slice(b.length-128,b.length-125))};});
    check('thẻ ID3: tên bài sạch, album theo đường dẫn, bỏ ID3v1 cũ',r.name==='Music/Khoa T/Tap 1/001 Bai Z.mp3'&&r.tit&&r.alb&&r.v1!=='TAG',JSON.stringify(r));}
  // bài không tải được khi xuất → cuối cùng báo rõ bài nào thiếu + nút xuất lại phần còn thiếu
  {const r=await p.evaluate(async()=>{const mk=(id,nm,url)=>{const t={id,name:nm,album:'Khoa R / 3.05',size:0,loc:false,subs:{},added:Date.now(),lg:effLg(),web:{url}};tracks.push(t);return t;};
      const L=[mk('rp1','Bai tot','https://media.test/mp3/rp1.mp3'),mk('rp2','Bai hong','https://nope.invalid/rp2.mp3')];for(const t of L)await putMeta0(t);
      const m2=mxZip;mxZip=async()=>new Blob(['x']);try{await mxExport(L,'Khoa R','Khoa R',{k:'path',r:'Khoa R'},{dest:'zip'});}finally{mxZip=m2;}
      for(let i=0;i<30;i++){const b=[...document.querySelectorAll('button')].find(x=>/Xuất lại phần còn thiếu/.test(x.textContent)&&x.offsetParent);if(b){const box=b.parentElement.textContent;const c=[...b.parentElement.querySelectorAll('button')].find(x=>x.dataset.a==='__x');c&&c.click();return {ok:true,has:/Bai hong/.test(box)&&!/Bai tot/.test(box)};}await new Promise(z=>setTimeout(z,200));}
      return {ok:false};});
    check('xuất: báo bài chưa chép được + nút xuất lại',r.ok&&r.has,JSON.stringify(r));}
  // bài trên Drive: app Android tải bằng trình tải của máy; lỗi tải lần đầu → tự thử lại và xuất đủ
  {const r=await p.evaluate(async()=>{const o={lf:window.dfLF,cap:window.Capacitor,k:S.gKey};let calls=[];S.gKey='AIzaTEST';
      window.dfLF={download:async a=>{calls.push(a.url);if(calls.length===1)throw new Error('Failed to fetch');return {path:'/cache/lf/x.mp3'};},clean:async()=>{},addListener:async()=>({remove(){}})};
      window.Capacitor=Object.assign({},o.cap||{},{convertFileSrc:p=>'https://media.test/mp3/native.mp3'});
      const t={id:'gd1',name:'Bai Drive.mp3',album:'Khoa D / 3.08',gid:'FILEID',size:0,loc:false,subs:{},added:Date.now(),lg:effLg()};tracks.push(t);await putMeta0(t);
      let z=null;const m2=mxZip;mxZip=async(files)=>{z=files.map(f=>f.name);return new Blob(['x']);};
      try{await mxExport([t],'Khoa D','Khoa D',{k:'path',r:'Khoa D'},{dest:'zip'});}finally{mxZip=m2;window.dfLF=o.lf;window.Capacitor=o.cap;S.gKey=o.k;}
      return {z,calls:calls.length,drive:/googleapis\.com\/drive\/v3\/files\/FILEID\?alt=media/.test(calls[0]||''),loc:isLocal(t)};});
    check('Drive: tải bằng trình tải của máy, lỗi thì tự thử lại',r.drive&&r.calls===2&&r.loc&&JSON.stringify(r.z)==='["Music/Khoa D/3.08/001 Bai Drive.mp3"]',JSON.stringify(r));}
  // thư mục lạc thiếu thư mục gốc (vd. “Level 1 / 1.2.A kiss”) → tự gộp về đúng khoá; văn bản trùng bỏ bản lạc; khoá khác cùng tên “Level” không bị đụng
  {const r=await p.evaluate(async()=>{const mk=async(id,nm,al,x)=>{const t=Object.assign({id,name:nm,album:al,size:0,loc:true,subs:{},added:Date.now(),lg:effLg()},x||{});tracks.push(t);await putMeta0(t);return t;};
      for(let i=1;i<=3;i++)await mk('sx'+i,'Kiss '+i,'EEX / LvlZ / 1.2.A kiss');await mk('sx4','Race 1','EEX / LvlZ / 1.8.Race');await mk('sx5','The Race Text','EEX / LvlZ / 1.8.Race',{textOnly:true,noAudio:true,docGids:['g1']});
      await mk('sx6','Flow 1','FLX / LvlZ / 2.1.Other');
      const a=await mk('sy1','A kiss Text','LvlZ / 1.2.A kiss',{textOnly:true,noAudio:true,docGids:['g2']});await mk('sy2','The Race Text','LvlZ / 1.8.Race',{textOnly:true,noAudio:true,docGids:['g1']});
      albStrayFix.sig=null;await albStrayFix();
      return {a:a.album,dupGone:!tracks.some(t=>t.id==='sy2'),flow:tracks.find(t=>t.id==='sx6').album,stray:tracks.filter(t=>/^LvlZ( |$)/.test(t.album||'')).length};});
    check('gộp thư mục lạc về đúng khoá học',r.a==='EEX / LvlZ / 1.2.A kiss'&&r.dupGone&&r.flow==='FLX / LvlZ / 2.1.Other'&&r.stray===0,JSON.stringify(r));}
  // bài trùng tên trong cùng thư mục → gộp; mục “Text” → gắn vào bài “Audio” (mở ở phụ đề), không còn trong danh sách
  {const r=await p.evaluate(async()=>{const mk=async(id,nm,x)=>{const t=Object.assign({id,name:nm,album:'EEQ / Level 2 / 2.1.Bad choices',size:1000,loc:true,subs:{},added:Date.now(),lg:effLg()},x||{});tracks.push(t);await putMeta0(t);return t;};
      const v1=await mk('dq1','Bad Choices Vocab',{size:5000,subs:{main:'1\n00:00:00,000 --> 00:00:01,000\nhi\n'},st:{sec:600,plays:3}});await mk('dq2','Bad Choices Vocab',{size:5000});
      const au=await mk('dq3','Bad Choices Audio',{size:7000});await mk('dq4','Bad Choices Audio',{size:7000});
      for(let i=0;i<3;i++)await mk('dqt'+i,'Bad Choices Text',{textOnly:true,noAudio:true,loc:false,size:0,doc:'Hello this is the article text.',docPdf:true,docGids:['gq'+i]});
      const other=await mk('dq9','Story Q',{album:'EEQ / Other',size:10,textOnly:true,noAudio:true,doc:'x'}); // bài đọc không từ Drive → giữ nguyên
      albStrayFix.sig=null;await albStrayFix();
      const L=tracks.filter(t=>t.album==='EEQ / Level 2 / 2.1.Bad choices');const a=L.find(t=>t.name==='Bad Choices Audio');
      return {names:L.map(t=>t.name).sort(),vocabKeep:L.filter(t=>t.name==='Bad Choices Vocab').map(t=>t.id),doc:a&&a.doc,gids:a&&(a.docGids||[]).length,other:tracks.includes(other)};});
    check('dọn danh sách: gộp bài trùng, văn bản Text gắn vào bài Audio',JSON.stringify(r.names)==='["Bad Choices Audio","Bad Choices Vocab"]'&&JSON.stringify(r.vocabKeep)==='["dq1"]'&&r.doc==='Hello this is the article text.'&&r.gids===3&&r.other,JSON.stringify(r));}
  // xuất cả khoá: thư mục ngoài cùng = tên khoá học trên app; thứ tự thư mục Tập 2 trước Tập 10 (thêm số 0); bài đánh số theo thứ tự trên app trong từng thư mục
  {const r=await p.evaluate(async()=>{const L=[];S.lists=(S.lists||[]).concat([{id:'lcx',name:'📚 Kinh Tạng Pali',lg:effLg()}]);S.unitList=Object.assign(S.unitList||{},{'Nikaya Goc / Tap 2':'lcx','Nikaya Goc / Tap 10':'lcx'});
      const mk=(id,nm,al)=>{const t={id,name:nm,album:al,size:0,loc:false,subs:{},added:Date.now(),lg:effLg(),web:{url:'https://media.test/mp3/'+id+'.mp3'}};tracks.push(t);return putMeta0(t);};
      await mk('ko1','Bai 2','Nikaya Goc / Tap 2');await mk('ko2','Bai 1','Nikaya Goc / Tap 2');await mk('ko3','Bai X','Nikaya Goc / Tap 10');
      const ts=libOrder().filter(t=>/^ko/.test(t.id));let zipped=null;const mz=mxZip;mxZip=async(files)=>{zipped=files.map(f=>f.name);return new Blob(['x']);};
      try{await mxExport(ts,'Kinh Tạng Pali',undefined,{k:'list',r:'lcx'},{quiet:true,dest:'zip',mode:'en',au:'orig'});}catch(e){return {err:String(e.message||e)};}finally{mxZip=mz;}
      // xuất riêng 1 thư mục con → thư mục ngoài cùng = chính thư mục đó; xuất thư mục cha → thư mục cha ở ngoài
      const one=async(t2,nm,rt,src)=>{let z=null;const m2=mxZip;mxZip=async(files)=>{z=files.map(f=>f.name).filter(n=>n.endsWith('.mp3'));return new Blob(['x']);};try{await mxExport(t2,nm,rt,src,{quiet:true,dest:'zip',mode:'en',au:'orig'});}finally{mxZip=m2;}return z;};
      const sub=await one(ts.filter(t=>t.album==='Nikaya Goc / Tap 10'),'Tap 10','Nikaya Goc / Tap 10',{k:'path',r:'Nikaya Goc / Tap 10'});
      const alb=await one(ts.filter(t=>t.album==='Nikaya Goc / Tap 2'),'Nikaya Goc / Tap 2',undefined,{k:'album',r:'Nikaya Goc / Tap 2'});
      const par=await one(ts,'Nikaya Goc','Nikaya Goc',{k:'path',r:'Nikaya Goc'});
      return {zipped,sub,alb,par};});
    check('xuất 1 thư mục: thư mục ngoài cùng = thư mục được chọn',JSON.stringify(r.sub)==='["Music/Tap 10/001 Bai X.mp3"]'&&JSON.stringify(r.alb)==='["Music/Tap 2/001 Bai 1.mp3","Music/Tap 2/002 Bai 2.mp3"]'&&JSON.stringify(r.par)==='["Music/Nikaya Goc/Tap 2/001 Bai 1.mp3","Music/Nikaya Goc/Tap 2/002 Bai 2.mp3","Music/Nikaya Goc/Tap 10/003 Bai X.mp3"]',JSON.stringify(r));
    const z=(r.zipped||[]).filter(n=>n.startsWith('Music/'));
    check('xuất khoá: thư mục ngoài = tên khoá, bên trong giữ nguyên tên/cấp thư mục, bài theo thứ tự app',JSON.stringify(z.filter(n=>n.endsWith('.mp3')))===JSON.stringify(['Music/Kinh Tang Pali/Nikaya Goc/Tap 2/001 Bai 1.mp3','Music/Kinh Tang Pali/Nikaya Goc/Tap 2/002 Bai 2.mp3','Music/Kinh Tang Pali/Nikaya Goc/Tap 10/003 Bai X.mp3']),JSON.stringify(r));}
  {const r=await p.evaluate(async()=>{S.lists=(S.lists||[]).concat([{id:'lcy',name:'Tinh hoa Nikaya',lg:effLg()}]);S.unitList=Object.assign(S.unitList||{},{'Tinh hoa Nikaya / Tập 1':'lcy'});
      const t={id:'ky1',name:'Bai Y',album:'Tinh hoa Nikaya / Tập 1',size:0,loc:false,subs:{},added:Date.now(),lg:effLg(),web:{url:'https://media.test/mp3/ky1.mp3'}};tracks.push(t);await putMeta0(t);
      let z=null;const m2=mxZip;mxZip=async(files)=>{z=files.map(f=>f.name).filter(n=>n.endsWith('.mp3'));return new Blob(['x']);};try{await mxExport([t],'Tinh hoa Nikaya',undefined,{k:'list',r:'lcy'},{quiet:true,dest:'zip',mode:'en',au:'orig'});}finally{mxZip=m2;}return z;});
    check('xuất khoá: thư mục bên trong trùng tên khoá vẫn giữ đủ cấp như app',JSON.stringify(r)==='["Music/Tinh hoa Nikaya/Tinh hoa Nikaya/Tap 1/001 Bai Y.mp3"]',JSON.stringify(r));}
  // mở app khi đang chọn giọng KorvaTTS: không lỗi khởi động
  {const n0=errs.length;await p.evaluate(()=>{S.viEng='korva';S.viVoice='bao_kim';save();});await p.reload();await p.waitForTimeout(4000);check('mở app khi đang chọn giọng Korva',errs.length===n0,errs.slice(n0).join(' | '));}
  check('không có lỗi JS',errs.length===0,errs.join(' | '));
  console.log('✓ '+ok.length+' bước đạt');if(fails.length){console.log('✗ '+fails.length+' bước LỖI:\n  '+fails.join('\n  '));}
  await b.close();process.exit(fails.length?1:0);})();
