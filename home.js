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
  qa('[data-content-en]').forEach(el => el.dataset.contentKo = el.getAttribute('content'));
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
    qa('[data-content-en]').forEach(el => el.setAttribute('content',lang === 'en' ? el.dataset.contentEn : el.dataset.contentKo));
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
    'VC-01':{ko:"상품정보 변환 확인",en:"Product information conversion",reject:0,koDesc:"모의 자료의 상품정보를 정해진 형식에 맞게 변환했습니다.",enDesc:"Simulated product information was converted into the required format."},
    'VC-02':{ko:"없는 정보 임의 생성 방지",en:"Avoid invented information",reject:0,koDesc:"누락된 선택 정보는 임의의 값으로 채우지 않았습니다.",enDesc:"Missing optional information was not invented."},
    'VC-03':{ko:"필수 상품정보 오류 차단",en:"Required product information error handling",reject:54,koDesc:"필수 상품 식별정보(상품명·주소 등)에 문제가 있는 모의 자료를 규칙에 따라 차단했습니다.",enDesc:"Simulated inputs with incorrect required product identifiers were rejected under the test rules."},
    'VC-04':{ko:"판매처 연결 주소 확인",en:"Seller link consistency",reject:54,koDesc:"원본과 다른 판매처 연결 주소가 입력된 모의 자료를 차단했습니다.",enDesc:"Simulated inputs with seller links that differed from the source were rejected."},
    'VC-05':{ko:"원본에 없는 정보 제외",en:"Exclude unsupported information",reject:0,koDesc:"시험자료의 원본에 없는 주장을 결과에서 제외했습니다.",enDesc:"Claims not supported by the test source were excluded."},
    'VC-06':{ko:"공개 항목 범위 준수",en:"Keep to permitted public fields",reject:0,koDesc:"공개 허용 목록에 없는 시험 항목을 결과에서 제외했습니다.",enDesc:"Test fields outside the permitted public list were excluded."},
    'VC-07':{ko:"잘못된 입력 형식 차단",en:"Invalid input format handling",reject:54,koDesc:"잘못된 형식의 모의 자료를 규칙에 따라 차단했습니다.",enDesc:"Malformed simulated inputs were rejected under the test rules."}
  };
  function summary(values){const grid=elt('div',undefined,'modal-summary');for(const [label,val] of values){const item=elt('div');item.append(elt('small',label),elt('strong',val));grid.append(item);}return grid;}
  function renderCase(id) {
    const c=caseDefinitions[id]; if(!c)return;
    title.textContent=id+' · '+tr(c.ko,c.en);body.replaceChildren();
    body.append(elt('p',tr(c.koDesc,c.enDesc),'muted'),
      summary([[tr('시험 조합','Test combinations'),'54'],[tr('세부 검증 통과','Checks passed'),'216 / 216'],[tr('예상 / 실제 차단','Expected / actual rejections'),c.reject === 0 ? tr('차단 대상 없음','No inputs to reject') : c.reject+' / '+c.reject]]));
    const list=elt('ul',undefined,'qa-list');
    for(const [ko,en] of [['정상 자료 처리·오류 자료 차단','Accept valid / reject invalid inputs'],['원본 정보와 결과 일치','Consistency with source information'],['공개 허용 항목만 포함','Only permitted public fields included'],['정보 형식 변환 후 원본 정보 유지','Source information retained across formats']]){
      const li=elt('li');li.append(elt('span',tr(ko,en)),elt('span','54 / 54'));list.append(li);
    }
    body.append(elt('h3',tr('확인 기준','Check criteria')),list);
    const note=elt('div',undefined,'modal-note');
    note.append(elt('p',tr('시험 일시: 2026.12.21 18:45:38 KST · 상품정보 처리 검증','Tested: Dec 21, 2026, 18:45:38 KST · Product information processing checks')),elt('p',tr('이 기술검사에서는 AI 검색·추천, 판매처 유입, 구매 효과를 측정하지 않았습니다.','This technical check did not measure AI search, recommendations, seller referrals or purchase effects.')),elt('p',tr('모의 시험 결과를 항목별로 집계했으며, 실제 고객 사례가 아닙니다.','Aggregated simulated test results, not customer case studies.')));
    body.append(note);
  }
  qa('[data-case]').forEach(btn=>btn.addEventListener('click',()=>{if(caseDefinitions[btn.dataset.case])openModal('case',btn.dataset.case,btn);}));
  const form=q('#input-form');
  function csvRows(text) {
    let quoted=false,rows=0,nonempty=false;
    for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){i++;nonempty=true;}else{quoted=!quoted;nonempty=true;}}else if(c==='\n'&&!quoted){if(nonempty)rows++;nonempty=false;}else if(c!=='\r'&&c.trim())nonempty=true;}
    if(quoted)throw new Error(tr('CSV 파일의 따옴표 사용 형식을 확인해 주세요.','Check the CSV quotation format.'));
    return rows+(nonempty?1:0);
  }
  const signature=(a,bytes,offset=0)=>bytes.every((b,i)=>a[offset+i]===b);
  async function inspectFile(file) {
    if(!file)return null;
    if(file.size>10*1024*1024||file.size===0)throw new Error(tr('빈 파일 또는 10 MB를 초과한 파일은 확인할 수 없습니다.','File must be non-empty and no larger than 10 MB.'));
    const ext=file.name.split('.').pop().toLowerCase();
    const supported=['pdf','xlsx','xls','csv','json','txt','png','jpg','jpeg','webp'];
    if(!supported.includes(ext))throw new Error(tr('지원 파일 형식을 선택해 주세요.','Select a supported file type.'));
    const a=new Uint8Array(await file.slice(0,16).arrayBuffer());
    let ok=true,details=tr('파일 형식 확인 완료 (내용 분석 아님)','Basic file format checked (not content analysis)'); let metadata={};
    if(ext==='pdf')ok=signature(a,[37,80,68,70,45]);
    else if(ext==='xlsx')ok=signature(a,[80,75,3,4]);
    else if(ext==='xls')ok=signature(a,[208,207,17,224,161,177,26,225]);
    else if(ext==='png')ok=signature(a,[137,80,78,71,13,10,26,10]);
    else if(ext==='jpg'||ext==='jpeg')ok=signature(a,[255,216,255]);
    else if(ext==='webp')ok=signature(a,[82,73,70,70])&&signature(a,[87,69,66,80],8);
    else{
      const txt=await file.text();
      if(txt.includes('\0'))ok=false;
      if(ext==='json'){try{JSON.parse(txt.replace(/^\uFEFF/,''));details=tr('JSON 파일 형식 확인 (내용 사실 검증 아님)','JSON file syntax checked (not factual verification)');metadata.syntax_valid=true;}catch(_){ok=false;}}
      if(ext==='csv'){const rows=csvRows(txt);ok=ok&&rows>0;metadata.nonempty_rows=rows;details=tr('CSV 데이터가 있는 행: ','Non-empty CSV rows: ')+rows;}
      if(ext==='txt')details=tr('텍스트 파일 형식 확인','Text file format checked');
    }
    if(!ok)throw new Error(tr('파일이 지원 형식과 일치하지 않습니다.','The file does not match the supported format.'));
    return {name:file.name,extension:ext,size_bytes:file.size,metadata,details};
  }
  function fileDetails(file) {
    if(file.extension==='json')return tr('JSON 파일 형식 확인 (내용 사실 검증 아님)','JSON file syntax checked (not factual verification)');
    if(file.extension==='csv')return tr('CSV 데이터가 있는 행: ','Non-empty CSV rows: ')+file.metadata.nonempty_rows;
    if(file.extension==='txt')return tr('텍스트 파일 형식 확인','Text file format checked');
    return tr('파일 형식 확인 완료 (내용 분석 아님)','Basic file format checked (not content analysis)');
  }
  function renderResult(result) {
    title.textContent=tr('입력 확인 결과','Input review results');body.replaceChildren();
    body.append(elt('p',tr('입력 자료의 형식과 직접 입력한 상품정보를 확인한 결과입니다.','Results of input-format checks and manually entered product information.'),'muted'));
    const list=elt('ul',undefined,'status-list');
    if(result.source_url)list.append(elt('li',tr('상품 페이지 주소 형식 확인 완료 (페이지 내용은 확인하지 않음)','Product page address format checked (page content not fetched)')));
    if(result.file)result.file.details=fileDetails(result.file);
    if(result.file)list.append(elt('li',result.file.name+' · '+result.file.extension.toUpperCase()+' · '+result.file.size_bytes.toLocaleString()+' B'),elt('li',fileDetails(result.file)));
    if(result.product_jsonld_draft)list.append(elt('li',tr('직접 입력한 상품정보로 AI용 데이터 초안 생성 (사실 확인 전)','AI data draft from manually entered product information (facts not verified)')));
    body.append(list);
    const advanced=elt('details',undefined,'result-details');advanced.append(elt('summary',tr('확인 결과 상세 (JSON)','Result details (JSON)')),elt('pre',JSON.stringify(result,null,2)));body.append(advanced);
    const note=elt('div',undefined,'modal-note');note.append(elt('p',tr('입력 자료는 서버에 저장·등록되지 않았으며 AI 검색 성과는 측정하지 않았습니다.','No input has been stored or registered on a server. AI search performance has not been measured.')));body.append(note);
    const actions=elt('div',undefined,'modal-actions'),download=elt('button',tr('확인 결과 저장','Save review results'),'button primary');download.type='button';
    download.addEventListener('click',()=>{const blob=new Blob([JSON.stringify(result,null,2)],{type:'application/json'});const u=URL.createObjectURL(blob);const a=elt('a');a.href=u;a.download='ai-itemlink-review-results.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);});
    actions.append(download);body.append(actions);
  }
  if(form)form.addEventListener('submit',async e=>{
    e.preventDefault();const error=q('#form-error'),submit=q('#check-submit');error.textContent='';
    if(!q('#rights').checked){error.textContent=tr('자료 이용 권한 및 입력 확인 동의에 체크해 주세요.','Confirm your permission to use the material and consent to input checks.');q('#rights').focus();return;}
    submit.disabled=true;
    try{
      const url=q('#source-url').value.trim(),name=q('#name').value.trim(),description=q('#description').value.trim(),price=q('#price').value;
      const file=q('#source-file').files[0];let normalized=null;
      if(!url&&!file&&!name)throw new Error(tr('상품 페이지 주소, 자료 파일 또는 상품명 중 하나 이상 입력해 주세요.','Enter a URL, select a file, or provide a product name.'));
      if(url){let u;try{u=new URL(url);}catch(_){throw new Error(tr('http:// 또는 https://로 시작하는 올바른 상품 페이지 주소를 입력해 주세요.','Enter a valid http:// or https:// URL.'));}if(!['https:','http:'].includes(u.protocol)||u.username||u.password)throw new Error(tr('로그인 정보가 포함되지 않은 http:// 또는 https:// 주소를 입력해 주세요.','Only HTTP(S) URLs without embedded credentials are supported.'));normalized=u.href;}
      if((description||price!=='')&&!name)throw new Error(tr('상품 설명이나 가격을 입력하려면 상품명도 입력해 주세요.','Enter a product name to include a description or price.'));
      if(q('#price').validity.badInput||(price!==''&&(!Number.isFinite(Number(price))||Number(price)<0)))throw new Error(tr('가격은 0 이상의 숫자로 입력해 주세요.','Enter a valid non-negative price.'));
      const checked=await inspectFile(file);
      let product=null;
      if(name){product={'@context':'https://schema.org','@type':'Product',name};if(description)product.description=description;if(normalized)product.url=normalized;if(price!==''){product.offers={'@type':'Offer',price,priceCurrency:q('#currency').value};if(normalized)product.offers.url=normalized;}}
      const result={'status':'local_draft_not_submitted','checked_at':new Date().toISOString(),'source_url':normalized,'source_url_fetched':false,'file':checked,'product_jsonld_draft':product,'ai_search_measured':false};
      openModal('result',result,submit);
    }catch(err){error.textContent=err.message||tr('입력 내용을 확인할 수 없습니다.','Unable to check the input.');}
    finally{submit.disabled=false;}
  });
})();
