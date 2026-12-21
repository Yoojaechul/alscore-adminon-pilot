'use strict';
(() => {
  const mounts = [...document.querySelectorAll('[data-live-dashboard]')];
  if (!mounts.length) return;
  const lang = () => document.documentElement.lang === 'en';
  const tr = (ko,en) => lang()?en:ko;
  const n = v => v === null ? tr('미측정','Not measured') : Number(v).toLocaleString(lang()?'en-US':'ko-KR');
  const rate = (a,b) => b>0 ? (100*a/b) : 0;
  const pc = v => v.toFixed(1)+'%';
  const timeLabel = iso => iso ? iso.replace('T',' ').replace(/\+09:00$/,' KST') : tr('미측정','Not measured');
  let data = null, failed = false, pending = false, currentProvider = null, previousOpener = null;
  const dialog = document.querySelector('#search-detail');
  function el(tag,cls,text){
    const x=document.createElement(tag);
    if(cls) x.className=cls;
    if(text!==undefined) x.textContent=text;
    return x;
  }
  const integer = v => Number.isSafeInteger(v) && v>=0;
  const total = (a,b) => integer(a)&&integer(b)&&a<=b;
  const missingOrCount = (a,b) => b===0?a===null:total(a,b);
  const nullablePct = v => v===null||(typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100);
  const validTimestamp = v => typeof v==='string'&&!Number.isNaN(Date.parse(v));
  function check(d){
    const s=d?.search,l=d?.learning,p=d?.providers,h=d?.history;
    if(d?.schema_version!==1||!validTimestamp(d.snapshot_at)||!s||!l||!Array.isArray(p)||!Array.isArray(h))return false;
    if(!integer(s.target)||s.target!==2000||!total(s.formal_completed,s.target)||!integer(s.pilot_completed)||!total(s.pilot_found,s.pilot_completed)||!missingOrCount(s.formal_found,s.formal_completed)||!missingOrCount(s.formal_recommended,s.formal_completed)||!nullablePct(s.formal_accuracy_percent)||!integer(s.formal_blocked_attempts)||!(s.latest_measurement_at===null||validTimestamp(s.latest_measurement_at)))return false;
    if(s.formal_completed===0&&s.formal_accuracy_percent!==null)return false;
    if(typeof l.engine_version!=='string'||l.engine_version.length>32||!total(l.unit_checks_passed,l.unit_checks_total)||!total(l.approved_rules,l.evaluated_rules)||!integer(l.planned_experiments)||!(l.last_rule_test_at===null||validTimestamp(l.last_rule_test_at))||!(l.before_after_lift_percent===null||(typeof l.before_after_lift_percent==='number'&&Number.isFinite(l.before_after_lift_percent))))return false;
    const names=new Set();
    if(!p.every(x=>typeof x.provider==='string'&&/^[A-Za-z0-9 .+_-]{1,32}$/.test(x.provider)&&!names.has(x.provider)&&names.add(x.provider)&&total(x.pilot_found,x.pilot_completed)&&integer(x.formal_completed)&&missingOrCount(x.formal_found,x.formal_completed)&&missingOrCount(x.formal_recommended,x.formal_completed)&&validTimestamp(x.last_test_at)))return false;
    if(p.reduce((a,x)=>a+x.pilot_completed,0)!==s.pilot_completed||p.reduce((a,x)=>a+x.pilot_found,0)!==s.pilot_found||p.reduce((a,x)=>a+x.formal_completed,0)!==s.formal_completed||p.reduce((a,x)=>a+(x.formal_found??0),0)!==(s.formal_found??0)||p.reduce((a,x)=>a+(x.formal_recommended??0),0)!==(s.formal_recommended??0))return false;
    let date='', lastPilot=0,lastFormal=0;
    if(!h.every(x=>{if(typeof x.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x.date)||x.date<=date||!integer(x.pilot_completed)||!integer(x.formal_completed)||x.pilot_completed<lastPilot||x.formal_completed<lastFormal||!missingOrCount(x.formal_found,x.formal_completed))return false;date=x.date;lastPilot=x.pilot_completed;lastFormal=x.formal_completed;return true;}))return false;
    return h.length>0&&lastPilot===s.pilot_completed&&lastFormal===s.formal_completed;
  }
  function kpi(label,value,sub){const x=el('div','live-kpi');x.append(el('small','',label),el('strong','',value),el('p','',sub));return x}
  function bar(value,max,aria,cls=''){const x=el('div','live-track '+cls);x.setAttribute('role','progressbar');x.setAttribute('aria-label',aria);x.setAttribute('aria-valuemin','0');x.setAttribute('aria-valuemax',String(max||1));x.setAttribute('aria-valuenow',String(value));const fill=el('span');fill.style.width=Math.min(100,rate(value,max))+'%';x.append(fill);return x;}
  function panel(title,desc){const x=el('article','panel live-chart');const h=el('header');h.append(el('h3','',title),el('p','',desc));x.append(h);return x;}
  function legend(entries){const x=el('div','live-legend');for(const [label,c] of entries){const s=el('span');s.append(el('i',c),document.createTextNode(label));x.append(s)}return x;}
  function stack(parts,max){const x=el('div','live-bars');x.setAttribute('aria-hidden','true');for(const [value,cls] of parts){const i=el('i',cls);i.style.width=Math.min(100,rate(value,max))+'%';x.append(i)}return x;}
  function stat(label,value){const x=el('div','live-stat');x.append(el('small','',label),el('strong','',value));return x;}
  function titleLine(a,b){const x=el('div','live-ruleline');x.append(el('span','',a),el('strong','',b));return x;}
  function summary(){
    const s=data.search,l=data.learning;
    const x=el('div','panel live-primary'),k=el('div','live-kpis');
    k.append(kpi(tr('정식 AI 검색 검증','Formal AI search tests'),n(s.formal_completed)+' / '+n(s.target),tr('유효 응답 / 목표','Valid responses / target')),kpi(tr('실제 예비 검색','Live pilot searches'),n(s.pilot_completed)+tr('건',''),tr('발견 ','Found ')+n(s.pilot_found)+' / '+n(s.pilot_completed)+' · '+tr('별도 집계','Separate count')),kpi(tr('검증된 개선 규칙','Validated rules'),n(l.approved_rules)+tr('개',''),tr('독립 재검증 통과','Passed independent validation')));x.append(k);
    const progress=el('div'),head=el('div','live-topline');head.append(el('h3','',tr('정식 실증 진행률','Formal testing progress')),el('span','live-pct',pc(rate(s.formal_completed,s.target))));progress.append(head,bar(s.formal_completed,s.target,tr('정식 실증 진행률','Formal testing progress')));
    const sub=el('div','live-subline');sub.append(el('span','',tr('남은 목표 ','Remaining target ')+n(s.target-s.formal_completed)+tr('건','')),el('span','',tr('측정불가 시도 기록 ','Blocked/unmeasurable attempts ')+n(s.formal_blocked_attempts)+tr('건','')));progress.append(sub);x.append(progress);
    const date=el('div','live-date');date.append(el('span','',tr('최근 실제 측정: ','Last measured: ')+timeLabel(s.latest_measurement_at)),el('span','',tr('집계 반영: ','Summary updated: ')+timeLabel(data.snapshot_at)));const update=el('button','live-update-button',tr('새로고침','Refresh'));update.type='button';update.addEventListener('click',load);date.append(update);x.append(date);
    x.append(el('p','live-note',tr('정식 실증은 중립적인 구매 질문의 독립 웹 검색 응답만 집계합니다. 예비시험과 기존 모의 기술검사는 합산하지 않습니다.','Formal tests count independent, neutral live web-search answers only. Pilot searches and simulated technical checks are excluded.')));
    return x;
  }
  function aiChart(){
    const x=panel(tr('AI별 검색 결과','Search outcomes by AI'),tr('실제 예비 검색 · 추천 목록의 대상 상품 확인','Live pilot searches · target product in returned results'));
    const entries=data.providers, max=Math.max(1,...entries.map(p=>p.pilot_completed+p.formal_completed));
    x.append(legend([[tr('발견','Found'),''],[tr('미발견','Not found'),'miss'],[tr('정식 응답','Formal responses'),'formal']]));
    for(const p of entries){
      const r=el('button','live-row');r.type='button';
      const label=p.provider+' · '+tr('예비','Pilot')+' '+n(p.pilot_completed)+', '+tr('발견','found')+' '+n(p.pilot_found)+', '+tr('정식','formal')+' '+n(p.formal_completed);
      r.setAttribute('aria-label',label+' · '+tr('상세 보기','View details'));
      const count=el('span','live-row-number',tr('발견 ','Found ')+n(p.pilot_found)+'/'+n(p.pilot_completed)+' · '+tr('정식 ','formal ')+n(p.formal_completed)+' ›');
      r.append(el('span','live-row-name',p.provider),stack([[p.pilot_found,''],[p.pilot_completed-p.pilot_found,'miss'],[p.formal_completed,'formal']],max),count);
      r.addEventListener('click',()=>showProvider(p,r));x.append(r);
    }
    if(!entries.length)x.append(el('div','live-unmeasured',tr('검색 기록이 없습니다.','No search records yet.')));
    x.append(el('p','live-note',tr('AI별 막대를 누르면 실제 건수와 측정 시간을 확인할 수 있습니다. 상품명·판매처·응답 링크는 공개하지 않습니다.','Select an AI row for counts and measurement time. Product names, sellers and private response links are not published.')));return x;
  }
  function learning(){
    const l=data.learning,x=panel(tr('최적화 엔진 학습 상태','Optimization engine learning'),tr('기술 기능검사와 실제 개선 효과를 분리','Technical checks and proven optimization effects are separate')),lines=el('div','live-rulelist');
    for(const [label,a,b,cls] of [[tr('엔진 기능검사 통과','Engine unit checks passed'),l.unit_checks_passed,l.unit_checks_total,''],[tr('개선 후보 평가 / 초기 계획','Candidates evaluated / initial plan'),l.evaluated_rules,Math.max(l.planned_experiments,l.evaluated_rules),'pending'],[tr('검증 완료 규칙 / 평가 규칙','Approved / evaluated rules'),l.approved_rules,l.evaluated_rules,'pending']]){
      const item=el('div');item.append(titleLine(label,b===0?tr('평가 전','Not evaluated'):n(a)+' / '+n(b)),bar(a,b,label,cls));lines.append(item);
    }x.append(lines);
    const note=el('div','live-unmeasured');note.append(el('strong','',l.before_after_lift_percent===null?tr('검색 개선 효과 · 미측정','Search improvement · Not measured'):pc(l.before_after_lift_percent)+tr(' · 전후 개선 효과',' · Before/after effect')),el('span','',tr('규칙은 실제 비교 시험과 독립 재검증을 통과한 뒤에만 적용합니다.','Rules are adopted only after live comparisons and independent revalidation.')));x.append(note,el('p','live-note',tr('엔진 버전: ','Engine version: ')+l.engine_version+' · '+tr('단위검사 통과는 추천 성과가 아닙니다.','Passing unit checks is not a recommendation result.')));return x;
  }
  function trend(){
    const x=panel(tr('누적 실증 추이','Cumulative test history'),tr('기록된 날짜만 표시 · 누적 실행 수','Recorded dates only · cumulative completed responses'));
    x.append(legend([[tr('예비 검색','Pilot'),'miss'],[tr('정식 검색','Formal'),'formal']]));
    const h=data.history, max=Math.max(1,...h.map(r=>Math.max(r.pilot_completed,r.formal_completed)));
    const list=el('div','live-cumulative');
    for(const r of h.slice(-14)){
      const row=el('div','live-trend-row'),date=el('time','',r.date),bars=el('div','live-trend-bars');
      date.dateTime=r.date;
      for(const [label,num,c] of [[tr('예비','Pilot'),r.pilot_completed,'miss'],[tr('정식','Formal'),r.formal_completed,'formal']]){
        const b=el('div','live-trend-bar');b.setAttribute('aria-label',label+' '+n(num));b.append(stack([[num,c]],max),el('b','',n(num)));bars.append(b);
      }row.append(date,bars);list.append(row);
    }x.append(list,el('p','live-note',h.length===1?tr('현재 확인된 측정일은 1일입니다. 추가 측정 결과가 확인되면 누적 추이가 갱신됩니다.','One measurement day has been recorded. The trend grows as verified results are added.'):tr('최근 최대 14개 측정일을 표시합니다.','Up to the last 14 measurement days are shown.')));return x;
  }
  function formal(){
    const s=data.search,x=panel(tr('정식 실증 성과','Formal search outcomes'),tr('개선 전·후 효과는 비교 가능한 결과가 확보된 뒤 평가','Before/after impact is assessed only after comparable observations'));
    const m=el('div','live-metrics');m.append(stat(tr('상품 발견률','Discovery rate'),s.formal_found===null?tr('미측정','Not measured'):pc(rate(s.formal_found,s.formal_completed))),stat(tr('추천 등장률','Recommendation rate'),s.formal_recommended===null?tr('미측정','Not measured'):pc(rate(s.formal_recommended,s.formal_completed))),stat(tr('정보 정확도','Information accuracy'),s.formal_accuracy_percent===null?tr('미측정','Not measured'):pc(s.formal_accuracy_percent)));x.append(m,el('p','live-note',tr('검색 결과는 구매율·매출과 다릅니다. 실측 판매 성과는 아직 제공하지 않습니다.','Search results are not purchases or revenue. No measured sales performance is provided.')));return x;
  }
  function showProvider(p,trigger){
    if(!dialog)return;
    previousOpener=trigger;currentProvider=p.provider;
    renderProvider(p);if(!dialog.open)dialog.showModal();
    document.querySelector('#search-detail-close').focus();
  }
  function renderProvider(p){
    document.querySelector('#search-detail-title').textContent=p.provider+' · '+tr('검색 실증 결과','Search results');
    document.querySelector('#search-detail-close').setAttribute('aria-label',tr('닫기','Close'));
    const b=document.querySelector('#search-detail-body');b.replaceChildren();
    const m=el('div','live-metrics');m.append(stat(tr('예비 정상 응답','Pilot responses'),n(p.pilot_completed)),stat(tr('예비 발견','Pilot found'),n(p.pilot_found)),stat(tr('예비 미발견','Pilot not found'),n(p.pilot_completed-p.pilot_found)));b.append(m);
    b.append(el('p','live-note',tr('정식 응답 ','Formal responses ')+n(p.formal_completed)+' · '+tr('정식 발견 ','Formal found ')+n(p.formal_found)),el('p','live-note',tr('최근 시험: ','Last test: ')+timeLabel(p.last_test_at)),el('p','live-note',tr('원본과 개선본이 이미 공개된 예비 관측은 개선 전·후 성과 비교가 아닙니다.','Pilot observations with both original and optimized versions already published do not establish before/after effects.')));
  }
  if(dialog){
    document.querySelector('#search-detail-close').addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
    dialog.addEventListener('close',()=>{currentProvider=null;previousOpener?.focus();previousOpener=null});
  }
  function render(){
    for(const m of mounts){
      m.replaceChildren();
      if(!data||failed){const p=el('div','panel live-loading');p.append(el('p','',pending?tr('검증된 집계를 불러오는 중…','Loading verified totals…'):tr('집계 데이터를 확인할 수 없습니다. 측정값은 표시하지 않습니다.','Unable to verify the summary. No results are displayed.')));if(!pending){const b=el('button','live-update-button',tr('다시 확인','Retry'));b.addEventListener('click',load);p.append(b);}m.append(p);continue;}
      m.append(summary());
      if(m.dataset.liveDashboard==='full'){const charts=el('div','live-charts');charts.append(aiChart(),learning(),trend(),formal());m.append(charts);}
    }
    if(dialog?.open&&currentProvider&&data&&!failed){const p=data.providers.find(v=>v.provider===currentProvider);if(p)renderProvider(p)}
  }
  async function load(){
    if(pending)return;pending=true;failed=false;render();
    try{
      const res=await fetch('optimization-progress.json',{cache:'no-store'});
      if(!res.ok)throw Error('fetch');
      const received=await res.json();
      if(!check(received))throw Error('invalid summary');
      data=received;
    }catch(_){data=null;failed=true}
    finally{pending=false;render()}
  }
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  load();
})();
