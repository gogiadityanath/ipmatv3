
// v3 Robust analytics app (static)
const EXAM_CONFIG = {
  "IPMAT Indore": {
    sections: [
      { key: "qa_sa", label: "QA SA", max: 60, negative: false, type: "sa" },
      { key: "qa_mcq", label: "QA MCQ", max: 120, negative: true, per_question: 4, neg: 1, type: "mcq" },
      { key: "va", label: "VA", max: 180, negative: true, per_question: 4, neg: 1, type: "mcq" }
    ],
    total: 360
  },
  "IPMAT Rohtak": {
    sections: [
      { key: "qa", label: "QA", max: 160, negative: true, per_question: 4, neg: 1, questions: 40, type: "mcq" },
      { key: "va", label: "VA", max: 160, negative: true, per_question: 4, neg: 1, questions: 40, type: "mcq" },
      { key: "lr", label: "LR", max: 160, negative: true, per_question: 4, neg: 1, questions: 40, type: "mcq" }
    ],
    total: 480
  },
  "JIPMAT": {
    sections: [
      { key: "va", label: "VA", max: 136, negative: true, per_question: 4, neg: 1, questions: 34, type: "mcq" },
      { key: "lr", label: "LR", max: 132, negative: true, per_question: 4, neg: 1, questions: 33, type: "mcq" },
      { key: "qa", label: "QA", max: 136, negative: true, per_question: 4, neg: 1, questions: 33, type: "mcq" }
    ],
    total: 400
  }
};

// DOM refs
const examSelect = document.getElementById('examSelect');
const sectionsArea = document.getElementById('sectionsArea');
const saveMockBtn = document.getElementById('saveMock');
const mocksList = document.getElementById('mocksList');
const mockDate = document.getElementById('mockDate');
const notesInput = document.getElementById('notes');
const userName = document.getElementById('userName');
const userNameDisplay = document.getElementById('userNameDisplay');
const saveNameBtn = document.getElementById('saveNameBtn');
const exportBtn = document.getElementById('exportBtn');
const resetAllBtn = document.getElementById('resetAllBtn');
const tabEntry = document.getElementById('tabEntry');
const tabAnalytics = document.getElementById('tabAnalytics');
const entrySection = document.getElementById('entrySection');
const analyticsSection = document.getElementById('analyticsSection');
const examFilter = document.getElementById('examFilter');
const selectMockForPie = document.getElementById('selectMockForPie');
const compA = document.getElementById('compA');
const compB = document.getElementById('compB');
const maWindowInput = document.getElementById('maWindow');
const resetZoomBtn = document.getElementById('resetZoom');
const limitSelect = document.getElementById('limitSelect');
const heatmapContainer = document.getElementById('heatmap');

let currentExam = Object.keys(EXAM_CONFIG)[0];
let editingId = null;
let mocks = JSON.parse(localStorage.getItem('laksh_mocks_v3') || '[]');
let charts = { trend: null, sectionBar: null, pie: null, compare: null };
const MAX_DEFAULT = 20; // default number of latest mocks to show

function uid(){ return Math.random().toString(36).slice(2,9) }

function init(){
  Object.keys(EXAM_CONFIG).forEach(k=>{
    const o = document.createElement('option'); o.value=k; o.textContent=k; examSelect.appendChild(o);
    const o2 = document.createElement('option'); o2.value=k; o2.textContent=k; examFilter.appendChild(o2);
  });
  examSelect.value = currentExam;
  examFilter.value = currentExam;
  mockDate.value = new Date().toISOString().slice(0,10);
  userNameDisplay.textContent = userName.value;
  renderSections();
  renderMocks();
  bindUI();
  initCharts();
  refreshAnalytics();
}

function renderSections(){
  sectionsArea.innerHTML='';
  const cfg = EXAM_CONFIG[currentExam];
  cfg.sections.forEach(s=>{
    const block = document.createElement('div'); block.className='section-block';
    const title = document.createElement('div'); title.className='sec-title'; title.textContent = `${s.label} (out of ${s.max})`;
    block.appendChild(title);
    if(s.type==='mcq'){
      const c = document.createElement('input'); c.placeholder='Correct'; c.className='small'; c.id=`${s.key}_correct`;
      const w = document.createElement('input'); w.placeholder='Wrong'; w.className='small'; w.id=`${s.key}_wrong`;
      const u = document.createElement('input'); u.placeholder='Unattempted'; u.className='small'; u.id=`${s.key}_unatt`;
      const p = document.createElement('div'); p.className='small'; p.id=`${s.key}_preview`; p.textContent='Score: 0';
      [c,w,u].forEach(inp=> inp.addEventListener('input', ()=> updatePreview(s)));
      block.appendChild(c); block.appendChild(w); block.appendChild(u); block.appendChild(p);
    } else {
      const marks = document.createElement('input'); marks.placeholder='Marks (out of max)'; marks.className='small'; marks.id=`${s.key}_marks`;
      marks.addEventListener('input', ()=> updatePreview(s));
      const p = document.createElement('div'); p.className='small'; p.id=`${s.key}_preview`; p.textContent='Score: 0';
      block.appendChild(marks); block.appendChild(p);
    }
    sectionsArea.appendChild(block);
  });
}

function updatePreview(s){
  let score=0;
  if(s.type==='mcq'){
    const correct = Number(document.getElementById(`${s.key}_correct`).value || 0);
    const wrong = Number(document.getElementById(`${s.key}_wrong`).value || 0);
    score = correct * s.per_question - wrong * (s.neg||0);
  } else {
    score = Number(document.getElementById(`${s.key}_marks`).value || 0);
  }
  score = Math.max(0, Math.min(s.max, score));
  document.getElementById(`${s.key}_preview`).textContent = 'Score: '+score;
  return score;
}

function collectSections(){
  const cfg = EXAM_CONFIG[currentExam];
  return cfg.sections.map(s=>{
    let raw = null, score=0;
    if(s.type==='mcq'){
      const correct = Number(document.getElementById(`${s.key}_correct`).value || 0);
      const wrong = Number(document.getElementById(`${s.key}_wrong`).value || 0);
      const unattempted = Number(document.getElementById(`${s.key}_unatt`).value || 0);
      score = Math.max(0, Math.min(s.max, correct * s.per_question - wrong * (s.neg||0)));
      raw = { correct, wrong, unattempted };
    } else {
      score = Math.max(0, Math.min(s.max, Number(document.getElementById(`${s.key}_marks`).value || 0)));
      raw = { marks: Number(document.getElementById(`${s.key}_marks`).value || 0) };
    }
    return { key:s.key, label:s.label, score, max:s.max, raw, negative:!!s.negative };
  });
}

function saveMock(){
  const sections = collectSections();
  const total = sections.reduce((a,b)=>a+b.score,0);
  const payload = { id: editingId || uid(), exam: currentExam, date: mockDate.value, notes: notesInput.value, sections, total };
  if(editingId){
    mocks = mocks.map(m=> m.id===editingId? payload : m);
    editingId = null;
  } else {
    mocks.unshift(payload);
  }
  // cap stored mocks to 1000 to avoid runaway localStorage size; but keep all practical
  if(mocks.length>1000) mocks = mocks.slice(0,1000);
  localStorage.setItem('laksh_mocks_v3', JSON.stringify(mocks));
  clearForm(); renderMocks(); refreshAnalytics(); updateAllCharts();
}

function clearForm(){
  editingId=null;
  notesInput.value='';
  mockDate.value = new Date().toISOString().slice(0,10);
  renderSections();
}

function renderMocks(){
  mocksList.innerHTML='';
  const limit = limitSelect.value==='all'? mocks.length : Number(limitSelect.value || MAX_DEFAULT);
  const display = mocks.slice(0, limit);
  display.forEach(m=>{
    const div = document.createElement('div'); div.className='mock-item';
    const left = document.createElement('div'); left.className='mock-meta';
    left.innerHTML = `<div><strong>${m.date}</strong> — ${m.exam} — <strong>${m.total}</strong></div><div style="margin-top:6px;color:var(--muted)">${m.notes || ''}</div>`;
    const sec = document.createElement('div'); sec.style.marginTop='8px';
    m.sections.forEach(s=> sec.innerHTML += `<div>${s.label}: ${s.score}/${s.max} ${s.negative? '(neg applied)':''}</div>`);
    left.appendChild(sec);
    const act = document.createElement('div'); act.className='mock-actions';
    const editBtn = document.createElement('button'); editBtn.textContent='Edit'; editBtn.onclick = ()=> loadMockIntoForm(m.id);
    const delBtn = document.createElement('button'); delBtn.textContent='Delete'; delBtn.onclick = ()=> { if(confirm('Delete mock?')){ mocks = mocks.filter(x=>x.id!==m.id); localStorage.setItem('laksh_mocks_v3', JSON.stringify(mocks)); renderMocks(); refreshAnalytics(); updateAllCharts(); } };
    act.appendChild(editBtn); act.appendChild(delBtn);
    div.appendChild(left); div.appendChild(act);
    mocksList.appendChild(div);
  });
  populateSelectors();
}

function loadMockIntoForm(id){
  const m = mocks.find(x=>x.id===id); if(!m) return;
  editingId = m.id;
  currentExam = m.exam; examSelect.value = currentExam; renderSections();
  mockDate.value = m.date; notesInput.value = m.notes || '';
  m.sections.forEach(s=>{
    if(s.raw && 'correct' in s.raw){
      document.getElementById(`${s.key}_correct`).value = s.raw.correct || 0;
      document.getElementById(`${s.key}_wrong`).value = s.raw.wrong || 0;
      document.getElementById(`${s.key}_unatt`).value = s.raw.unattempted || 0;
    } else if(s.raw && 'marks' in s.raw){
      document.getElementById(`${s.key}_marks`).value = s.raw.marks || 0;
    }
    updatePreview(EXAM_CONFIG[currentExam].sections.find(x=>x.key===s.key));
  });
  window.scrollTo({top:0,behavior:'smooth'});
}

function bindUI(){
  examSelect.addEventListener('change', ()=>{ currentExam = examSelect.value; renderSections(); });
  saveMockBtn.addEventListener('click', saveMock);
  document.getElementById('clearForm').addEventListener('click', clearForm);
  saveNameBtn.addEventListener('click', ()=>{ userNameDisplay.textContent = userName.value; localStorage.setItem('laksh_user', userName.value); });
  exportBtn.addEventListener('click', exportCSV);
  resetAllBtn.addEventListener('click', ()=>{ if(confirm('Reset all saved mocks?')){ mocks = []; localStorage.removeItem('laksh_mocks_v3'); renderMocks(); refreshAnalytics(); updateAllCharts(); } });
  tabEntry.addEventListener('click', ()=>{ tabEntry.classList.add('active'); tabAnalytics.classList.remove('active'); entrySection.classList.remove('hidden'); analyticsSection.classList.add('hidden'); });
  tabAnalytics.addEventListener('click', ()=>{ tabAnalytics.classList.add('active'); tabEntry.classList.remove('active'); analyticsSection.classList.remove('hidden'); entrySection.classList.add('hidden'); updateAllCharts(); });
  examFilter.addEventListener('change', ()=> updateSectionBar());
  selectMockForPie.addEventListener('change', ()=> updatePie());
  compA.addEventListener('change', ()=> updateCompareChart());
  compB.addEventListener('change', ()=> updateCompareChart());
  maWindowInput.addEventListener('input', ()=> updateTrend());
  resetZoomBtn.addEventListener('click', ()=> { if(charts.trend) charts.trend.resetZoom(); });
  limitSelect.addEventListener('change', ()=> { renderMocks(); updateAllCharts(); });
  // load username
  const stored = localStorage.getItem('laksh_user'); if(stored){ userName.value = stored; userNameDisplay.textContent = stored; }
}

function exportCSV(){
  if(!mocks.length){ alert('No mocks to export'); return; }
  const headers = ['id','exam','date','section','score','max','raw','total','notes'];
  const rows = mocks.flatMap(m => m.sections.map(s=> [m.id,m.exam,m.date,s.label,s.score,s.max,JSON.stringify(s.raw),m.total,m.notes||'']));
  const csv = [headers.join(','), ...rows.map(r=> r.map(cell=> String(cell).replace(/,/g,'')).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = `mocks_export_${new Date().toISOString().slice(0,10)}.csv`; a.click();
  URL.revokeObjectURL(url);
}

function populateSelectors(){
  [selectMockForPie, compA, compB].forEach(sel=>{ const prev = sel.value; sel.innerHTML = '<option value="">Select mock</option>'; mocks.forEach(m=>{ const o = document.createElement('option'); o.value = m.id; o.textContent = `${m.date} ${m.exam} total ${m.total}`; sel.appendChild(o); }); sel.value = prev; });
  examFilter.innerHTML=''; Object.keys(EXAM_CONFIG).forEach(k=>{ const o = document.createElement('option'); o.value=k; o.textContent=k; examFilter.appendChild(o); });
  examFilter.value = currentExam;
}

// analytics helpers
function refreshAnalytics(){
  document.getElementById('statMocks').textContent = mocks.length;
  const byExam = mocks.filter(m=> m.exam===currentExam).map(m=>m.total).reverse();
  if(!byExam.length){ document.getElementById('statAvg').textContent='N/A'; document.getElementById('statBest').textContent='N/A'; document.getElementById('statCons').textContent='N/A'; return; }
  const avg = Math.round(byExam.reduce((a,b)=>a+b,0)/byExam.length);
  document.getElementById('statAvg').textContent = avg;
  document.getElementById('statBest').textContent = Math.max(...byExam);
  const lastN = byExam.slice(0,5);
  const cons = consistencyIndex(lastN);
  document.getElementById('statCons').textContent = isFinite(cons)? cons.toFixed(2) : 'N/A';
}

function consistencyIndex(arr){
  if(!arr.length) return NaN;
  const mean = arr.reduce((a,b)=>a+b,0)/arr.length;
  const variance = arr.reduce((a,b)=> a + Math.pow(b-mean,2), 0) / arr.length;
  const sd = Math.sqrt(variance);
  return mean? (sd/mean)*100 : NaN;
}

//
// Charts - robust: destroy before reinit
//
function destroyChart(ref){
  try{ if(ref){ ref.destroy(); } } catch(e){ /* ignore */ }
}

function initCharts(){
  destroyChart(charts.trend); destroyChart(charts.sectionBar); destroyChart(charts.pie); destroyChart(charts.compare);
  const tctx = document.getElementById('trendChart').getContext('2d');
  charts.trend = new Chart(tctx, {
    type:'line',
    data:{ labels:[], datasets:[{ label:'Total', data:[], tension:0.25, borderWidth:2, fill:false, pointRadius:3 }, { label:'MA', data:[], tension:0.25, borderDash:[5,5], borderWidth:1, fill:false, pointRadius:0 }] },
    options:{
      responsive:true, maintainAspectRatio:false,
      scales:{ y:{ beginAtZero:true } },
      plugins:{ zoom:{ pan:{ enabled:true, mode:'x' }, zoom:{ wheel:{ enabled:true }, pinch:{ enabled:true }, mode:'x' } } }
    }
  });

  const sbctx = document.getElementById('sectionBar').getContext('2d');
  destroyChart(charts.sectionBar);
  charts.sectionBar = new Chart(sbctx, { type:'bar', data:{ labels:[], datasets:[{ label:'Average', data:[] }] }, options:{ responsive:true, maintainAspectRatio:false, scales:{ y:{ beginAtZero:true } } } });

  const pctx = document.getElementById('accuracyPie').getContext('2d');
  destroyChart(charts.pie);
  charts.pie = new Chart(pctx, { type:'pie', data:{ labels:['Correct','Wrong','Unattempted'], datasets:[{ data:[0,0,0] }] }, options:{ responsive:true, maintainAspectRatio:false } });

  const cctx = document.getElementById('compareBar').getContext('2d');
  destroyChart(charts.compare);
  charts.compare = new Chart(cctx, { type:'bar', data:{ labels:[], datasets:[{ label:'A', data:[] },{ label:'B', data:[] }] }, options:{ responsive:true, maintainAspectRatio:false } });

  updateAllCharts();
  populateSelectors();
}

function updateAllCharts(){
  updateTrend();
  updateSectionBar();
  updatePie();
  updateCompareChart();
  renderHeatmap();
  refreshAnalytics();
}

function updateTrend(){
  const limit = limitSelect.value==='all'? mocks.length : Number(limitSelect.value || MAX_DEFAULT);
  const series = mocks.filter(m=> m.exam===currentExam).slice(0, limit).slice().reverse();
  const labels = series.map(s=>s.date);
  const data = series.map(s=>s.total);

  // sanitize numbers
  const cleanData = data.map(n=> Number(n) || 0);

  destroyChart(charts.trend);
  const tctx = document.getElementById('trendChart').getContext('2d');
  charts.trend = new Chart(tctx, {
    type:'line',
    data:{ labels, datasets:[{ label:'Total', data:cleanData, tension:0.25, borderWidth:2, fill:false, pointRadius:3 }, { label:'MA', data:movingAverage(cleanData, Number(maWindowInput.value||3)), tension:0.25, borderDash:[5,5], borderWidth:1, fill:false, pointRadius:0 }] },
    options:{
      responsive:true, maintainAspectRatio:false,
      scales:{ y:{ beginAtZero:true, suggestedMin: Math.max(0, Math.min(...cleanData)-10), suggestedMax: Math.max(...cleanData)+10 } },
      plugins:{ zoom:{ pan:{ enabled:true, mode:'x' }, zoom:{ wheel:{ enabled:true }, pinch:{ enabled:true }, mode:'x' } } }
    }
  });
}

function movingAverage(arr, w){
  if(!arr.length) return [];
  const res = [];
  for(let i=0;i<arr.length;i++){
    const start = Math.max(0, i - w + 1);
    const subset = arr.slice(start, i+1);
    const avg = subset.reduce((a,b)=>a+b,0)/subset.length;
    res.push(Math.round(avg*100)/100);
  }
  return res;
}

function updateSectionBar(){
  const exam = examFilter.value || currentExam;
  const cfg = EXAM_CONFIG[exam];
  const labels = cfg.sections.map(s=>s.label);
  const sums = cfg.sections.map(()=>0);
  const counts = cfg.sections.map(()=>0);
  mocks.filter(m=>m.exam===exam).forEach(m=>{ m.sections.forEach((s,i)=>{ sums[i]+=s.score; counts[i]++; }) });
  const avgs = sums.map((s,i)=> counts[i]? Math.round((s/counts[i])*100)/100 : 0);

  destroyChart(charts.sectionBar);
  const sbctx = document.getElementById('sectionBar').getContext('2d');
  charts.sectionBar = new Chart(sbctx, { type:'bar', data:{ labels, datasets:[{ label:'Average', data:avgs }] }, options:{ responsive:true, maintainAspectRatio:false, scales:{ y:{ beginAtZero:true } } } });
}

function updatePie(){
  const id = selectMockForPie.value;
  if(!id){ destroyChart(charts.pie); const pctx = document.getElementById('accuracyPie').getContext('2d'); charts.pie = new Chart(pctx, { type:'pie', data:{ labels:['Correct','Wrong','Unattempted'], datasets:[{ data:[0,0,0] }] } }); return; }
  const m = mocks.find(x=>x.id===id); if(!m) return;
  let cor=0, wrong=0, unatt=0;
  m.sections.forEach(s=>{
    if(s.raw && 'correct' in s.raw){ cor += s.raw.correct || 0; wrong += s.raw.wrong || 0; unatt += s.raw.unattempted || 0; }
  });
  destroyChart(charts.pie);
  const pctx = document.getElementById('accuracyPie').getContext('2d');
  charts.pie = new Chart(pctx, { type:'pie', data:{ labels:['Correct','Wrong','Unattempted'], datasets:[{ data:[cor, wrong, unatt] }] } });
}

function updateCompareChart(){
  const a = mocks.find(x=>x.id===compA.value);
  const b = mocks.find(x=>x.id===compB.value);
  if(!a || !b){ destroyChart(charts.compare); const cctx = document.getElementById('compareBar').getContext('2d'); charts.compare = new Chart(cctx, { type:'bar', data:{ labels:[], datasets:[{ label:'A', data:[] },{ label:'B', data:[] }] } }); return; }
  const labels = a.sections.map(s=>s.label);
  const dataA = a.sections.map(s=>s.score);
  const dataB = a.sections.map(s=>{ const o = b.sections.find(x=>x.key===s.key); return o? o.score : 0; });
  destroyChart(charts.compare);
  const cctx = document.getElementById('compareBar').getContext('2d');
  charts.compare = new Chart(cctx, { type:'bar', data:{ labels, datasets:[{ label:'A', data:dataA },{ label:'B', data:dataB }] }, options:{ responsive:true, maintainAspectRatio:false } });
}

function renderHeatmap(){
  // show last 20 mocks for heatmap
  heatmapContainer.innerHTML='';
  const limit = 20;
  const recent = mocks.slice(0,limit);
  if(!recent.length) return;
  // columns: sections flattened; we'll show each mock as a row of colored cells for sections
  const cfg = EXAM_CONFIG[currentExam];
  const sections = cfg.sections;
  recent.forEach(m=>{
    sections.forEach(s=>{
      const cell = document.createElement('div');
      cell.className='heat-cell';
      const sec = m.sections.find(x=>x.key===s.key);
      const pct = sec? Math.round((sec.score / s.max) * 100) : 0;
      // color scale: red (low) -> yellow -> green (high)
      const color = pct<40? '#ff7b7b' : (pct<70? '#ffd67a' : '#9be89b');
      cell.style.background = color;
      cell.textContent = pct + '%';
      heatmapContainer.appendChild(cell);
    });
  });
}

init();
window.initCharts = initCharts;
window.updateAllCharts = updateAllCharts;
window.updateTrend = updateTrend;
window.updateSectionBar = updateSectionBar;
window.updateCompareChart = updateCompareChart;
window.populateSelectors = populateSelectors;
