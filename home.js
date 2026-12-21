'use strict';
(() => {
  const q = (s) => document.querySelector(s);
  const qa = (s) => [...document.querySelectorAll(s)];
  const isEn = () => document.documentElement.lang === 'en';
  const tr = (ko, en) => isEn() ? en : ko;
  const dialog = q('#detail-dialog'), title = q('#dialog-title'), body = q('#dialog-body');
  let opener = null, lastModal = null;
  qa('[data-en]').forEach(el => el.dataset.ko = el.textContent);
  qa('[data-placeholder-en]').forEach(el => el.dataset.placeholderKo = el.placeholder);
  qa('[data-aria-en]').forEach(el => el.dataset.ariaKo = el.getAttribute('aria-label'));
  const video = q('#intro-video');
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  function setVideo(language) {
    if (!video) return;
    const src = language === 'en' ? 'ai-itemlink-intro-en.mp4' : 'ai-itemlink-intro-rev02.mp4';
    const poster = language === 'en' ? 'ai-itemlink-intro-en.jpg' : 'ai-itemlink-intro-rev02.jpg';
    const source = video.querySelector('source');
    const changes = source.getAttribute('src') !== src;
    video.muted = true; video.defaultMuted = true;
    video.poster = poster;
    if (changes) { source.setAttribute('src',src); video.load(); }
    const allow = !media.matches && !navigator.connection?.saveData;
    video.autoplay = allow; video.loop = allow;
    if (allow) video.play().catch(() => {});
    else video.pause();
  }
  function setLanguage(lang, changeUrl=false) {
    lang = lang === 'en' ? 'en' : 'ko';
    document.documentElement.lang = lang;
    qa('[data-en]').forEach(el => el.textContent = lang === 'en' ? el.dataset.en : el.dataset.ko);
    qa('[data-placeholder-en]').forEach(el => el.placeholder = lang === 'en' ? el.dataset.placeholderEn : el.dataset.placeholderKo);
    qa('[data-aria-en]').forEach(el => el.setAttribute('aria-label',lang === 'en' ? el.dataset.ariaEn : el.dataset.ariaKo));
    qa('[data-lang]').forEach(el => el.setAttribute('aria-pressed',String(el.dataset.lang===lang)));
    q('#close-dialog').setAttribute('aria-label',tr('닫기','Close'));
    try {
      sessionStorage.setItem('ail_language',lang); // Non-personal display preference only.
      if(changeUrl){const u=new URL(location.href);lang==='en'?u.searchParams.set('lang','en'):u.searchParams.delete('lang');history.replaceState(null,'',u);}
    } catch (_) {}
    setVideo(lang);
    if(dialog.open && lastModal) {
      if(lastModal.kind==='case') renderCase(lastModal.data);
      else if(lastModal.kind==='result') renderResult(lastModal.data);
    }
    const e=q('#form-error');if(e)e.textContent='';
  }
  let lang='ko';
  try{lang=new URL(location.href).searchParams.get('lang')||sessionStorage.getItem('ail_language')||'ko'}catch(_){}
  setLanguage(lang);
  qa('[data-lang]').forEach(btn=>btn.addEventListener('click',()=>setLanguage(btn.dataset.lang,true)));
  const changed=e=>{if(video&&e.matches){video.autoplay=false;video.loop=false;video.pause();}};
  if(media.addEventListener)media.addEventListener('change',changed);else if(media.addListener)media.addListener(changed);
  function elt(tag,text,cls) { const e=document.createElement(tag); if(text!==undefined)e.textContent=text; if(cls)e.className=cls; return e; }
  function openModal(kind,data,trigger) {
    opener=trigger; lastModal={kind,data}; if(kind==='case')renderCase(data); else renderResult(data);
    if(!dialog.open) dialog.showModal(); q('#close-dialog').focus();
  }
  q('#close-dialog').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
  dialog.addEventListener('close',()=>{body.replaceChildren();lastModal=null;opener?.focus();opener=null;});
  const caseDefinitions = {
    'VC-01':{ko:'정상 데이터 직렬화',en:'Valid data serialization',reject:0,koDesc:'정상 입력을 일관된 구조로 변환했습니다.',enDesc:'Valid input was converted to a consistent structure.'},
    'VC-02':{ko:'선택 정보 생략 처리',en:'Optional-field handling',reject:0,koDesc:'선택 정보 누락을 임의의 값으로 채우지 않았습니다.',enDesc:'Missing optional values were not fabricated.'},
    'VC-03':{ko:'식별정보 변조 방어',en:'Identifier tampering prevention',reject:54,koDesc:'식별정보가 변조된 모의 입력을 예상대로 차단했습니다.',enDesc:'Simulated inputs with altered identifiers were rejected as expected.'},
    'VC-04':{ko:'외부 목적지 불일치',en:'Destination mismatch prevention',reject:54,koDesc:'원본과 일치하지 않는 외부 목적지 입력을 규칙에 따라 차단했습니다.',enDesc:'Destinations conflicting with the source were rejected by the test rule.'},
    'VC-05':{ko:'근거 없는 주장 제거',en:'Unsupported claim filtering',reject:0,koDesc:'원본에 없는 주장을 출력에서 제외했습니다.',enDesc:'Claims not supported by the source fixture were excluded.'},
    'VC-06':{ko:'미확인 메타데이터 제거',en:'Unverified metadata removal',reject:0,koDesc:'공개 허용목록에 없는 메타데이터를 제외했습니다.',enDesc:'Metadata outside the approved field list was excluded.'},
    'VC-07':{ko:'형식 오류 차단',en:'Invalid input rejection',reject:54,koDesc:'형식이 잘못된 모의 입력을 예상대로 차단했습니다.',enDesc:'Malformed simulated inputs were rejected as expected.'}
  };
  function summary(values){const grid=elt('div',undefined,'modal-summary');for(const [label,val] of values){const item=elt('div');item.append(elt('small',label),elt('strong',val));grid.append(item);}return grid;}
  function renderCase(id) {
    const c=caseDefinitions[id]; if(!c)return;
    title.textContent=id+' · '+tr(c.ko,c.en);body.replaceChildren();
    body.append(elt('p',tr(c.koDesc,c.enDesc),'muted'),
      summary([[tr('입력 시나리오','Input scenarios'),'54'],[tr('기술 검사 통과','Checks passed'),'216 / 216'],[tr('예상·실제 차단','Expected / actual rejection'),c.reject+' / '+c.reject]]));
    const list=elt('ul',undefined,'qa-list');
    for(const [ko,en] of [['입력 수리·거부 판정','Accept/reject decision'],['원본 시험자료와 값 일치','Source fixture fidelity'],['공개 필드 최소화','Public-field minimization'],['JSON / HTML 표현 일관성','JSON / HTML reproducibility']]){
      const li=elt('li');li.append(elt('span',tr(ko,en)),elt('span','54 / 54'));list.append(li);
    }
    body.append(elt('h3',tr('수행한 검사','Checks performed')),list);
    const note=elt('div',undefined,'modal-note');
    note.append(elt('p',tr('측정: 2026.12.21 18:45:38 KST · 로컬 기술 검증','Measured: Dec 21, 2026, 18:45:38 KST · Local technical testing')),elt('p',tr('개선 전·후 AI 조회·추천·경유·구매: 미측정','Before/after AI retrieval, recommendation, referrals and purchases: not measured')),elt('p',tr('익명 시험 유형의 집계입니다. 실제 원본·상품명·업체명은 공개하지 않습니다.','Aggregated anonymized test category. No source files, product names or company names are disclosed.')));
    body.append(note);
  }
  qa('[data-case]').forEach(btn=>btn.addEventListener('click',()=>{if(caseDefinitions[btn.dataset.case])openModal('case',btn.dataset.case,btn);}));
  const form=q('#input-form');
  function csvRows(text) {
    let quoted=false,rows=0,nonempty=false;
    for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){i++;nonempty=true;}else{quoted=!quoted;nonempty=true;}}else if(c==='\n'&&!quoted){if(nonempty)rows++;nonempty=false;}else if(c!=='\r'&&c.trim())nonempty=true;}
    if(quoted)throw new Error(tr('CSV의 따옴표 형식을 확인해 주세요.','Check the CSV quotation format.'));
    return rows+(nonempty?1:0);
  }
  const signature=(a,bytes,offset=0)=>bytes.every((b,i)=>a[offset+i]===b);
  async function inspectFile(file) {
    if(!file)return null;
    if(file.size>10*1024*1024||file.size===0)throw new Error(tr('파일은 1바이트 이상 10MB 이하여야 합니다.','File must be non-empty and no larger than 10 MB.'));
    const ext=file.name.split('.').pop().toLowerCase();
    const supported=['pdf','xlsx','xls','csv','json','txt','png','jpg','jpeg','webp'];
    if(!supported.includes(ext))throw new Error(tr('지원되는 파일 형식을 선택해 주세요.','Select a supported file type.'));
    const a=new Uint8Array(await file.slice(0,16).arrayBuffer());
    let ok=true,details=tr('파일 시그니처와 확장자 확인 (내용 분석 아님)','File signature and extension checked (not content analysis)'); let metadata={};
    if(ext==='pdf')ok=signature(a,[37,80,68,70,45]);
    else if(ext==='xlsx')ok=signature(a,[80,75,3,4]);
    else if(ext==='xls')ok=signature(a,[208,207,17,224,161,177,26,225]);
    else if(ext==='png')ok=signature(a,[137,80,78,71,13,10,26,10]);
    else if(ext==='jpg'||ext==='jpeg')ok=signature(a,[255,216,255]);
    else if(ext==='webp')ok=signature(a,[82,73,70,70])&&signature(a,[87,69,66,80],8);
    else{
      const txt=await file.text();
      if(txt.includes('\0'))ok=false;
      if(ext==='json'){try{JSON.parse(txt.replace(/^\uFEFF/,''));details=tr('JSON 문법 확인 (내용 사실 검증 아님)','JSON syntax checked (not factual verification)');metadata.syntax_valid=true;}catch(_){ok=false;}}
      if(ext==='csv'){const rows=csvRows(txt);ok=ok&&rows>0;metadata.nonempty_rows=rows;details=tr('CSV 비어 있지 않은 행: ','Non-empty CSV rows: ')+rows;}
      if(ext==='txt')details=tr('텍스트 파일 형식 확인','Text file format checked');
    }
    if(!ok)throw new Error(tr('확장자와 파일 형식이 일치하지 않거나 파일이 손상되었습니다.','File signature or content format does not match the selected extension.'));
    return {name:file.name,extension:ext,size_bytes:file.size,metadata,details};
  }
  function renderResult(result) {
    title.textContent=tr('로컬 점검 초안','Local check draft');body.replaceChildren();
    body.append(elt('p',tr('입력한 자료만 바탕으로 생성한 로컬 확인 결과입니다.','Local check of the supplied input only.'),'muted'));
    const list=elt('ul',undefined,'status-list');
    if(result.source_url)list.append(elt('li',tr('URL 형식 확인 완료 · 외부 페이지 내용 미조회','URL format checked · external page was not fetched')));
    if(result.file)list.append(elt('li',result.file.name+' · '+result.file.extension.toUpperCase()+' · '+result.file.size_bytes.toLocaleString()+' B'),elt('li',result.file.details));
    if(result.product_jsonld_draft)list.append(elt('li',tr('수동 입력값 기반 JSON-LD 초안 생성 · 미검증','JSON-LD draft from manual input · not verified')));
    body.append(list);
    body.append(elt('h3',tr('다운로드할 초안 JSON','Draft JSON to download')),elt('pre',JSON.stringify(result,null,2)));
    const note=elt('div',undefined,'modal-note');note.append(elt('p',tr('이 자료는 서버에 저장·등록되지 않았으며 AI 검색 성과는 측정하지 않았습니다.','No server storage or enrollment has occurred, and AI search performance has not been measured.')));body.append(note);
    const actions=elt('div',undefined,'modal-actions'),download=elt('button',tr('JSON 다운로드','Download JSON'),'button primary');download.type='button';
    download.addEventListener('click',()=>{const blob=new Blob([JSON.stringify(result,null,2)],{type:'application/json'});const u=URL.createObjectURL(blob);const a=elt('a');a.href=u;a.download='ai-itemlink-local-draft.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);});
    actions.append(download);body.append(actions);
  }
  if(form)form.addEventListener('submit',async e=>{
    e.preventDefault();const error=q('#form-error'),submit=q('#check-submit');error.textContent='';
    if(!q('#rights').checked){error.textContent=tr('자료 이용 권한 확인에 체크해 주세요.','Confirm your right to use the material.');q('#rights').focus();return;}
    submit.disabled=true;
    try{
      const url=q('#source-url').value.trim(),name=q('#name').value.trim(),description=q('#description').value.trim(),price=q('#price').value;
      const file=q('#source-file').files[0];let normalized=null;
      if(!url&&!file&&!name)throw new Error(tr('상품 URL, 파일 또는 상품명을 하나 이상 입력해 주세요.','Enter a URL, select a file, or provide a product name.'));
      if(url){let u;try{u=new URL(url);}catch(_){throw new Error(tr('완전한 http:// 또는 https:// URL을 입력해 주세요.','Enter a valid http:// or https:// URL.'));}if(!['https:','http:'].includes(u.protocol)||u.username||u.password)throw new Error(tr('사용자 정보가 없는 HTTP(S) URL만 지원합니다.','Only HTTP(S) URLs without embedded credentials are supported.'));normalized=u.href;}
      if((description||price!=='')&&!name)throw new Error(tr('설명이나 가격을 포함하려면 상품명을 입력해 주세요.','Enter a product name to include a description or price.'));
      if(q('#price').validity.badInput||(price!==''&&(!Number.isFinite(Number(price))||Number(price)<0)))throw new Error(tr('올바른 0 이상의 가격을 입력해 주세요.','Enter a valid non-negative price.'));
      const checked=await inspectFile(file);
      let product=null;
      if(name){product={'@context':'https://schema.org','@type':'Product',name};if(description)product.description=description;if(normalized)product.url=normalized;if(price!==''){product.offers={'@type':'Offer',price,priceCurrency:q('#currency').value};if(normalized)product.offers.url=normalized;}}
      const result={'status':'local_draft_not_submitted','checked_at':new Date().toISOString(),'source_url':normalized,'source_url_fetched':false,'file':checked,'product_jsonld_draft':product,'ai_search_measured':false};
      openModal('result',result,submit);
    }catch(err){error.textContent=err.message||tr('자료를 확인할 수 없습니다.','Unable to check the input.');}
    finally{submit.disabled=false;}
  });
})();
