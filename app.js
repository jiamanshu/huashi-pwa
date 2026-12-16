const $=s=>document.querySelector(s), main=$('main'),modal=$('dialog'),key='huashi.v1'
const fresh=()=>({version:1,length:28,duration:5,auto:true,days:{}})
let db=fresh(),t=today(),month=iso(t).slice(0,7),page=0,a,timer,tap
const types=['无出血','经期','非经期出血'],colors=['粉红','鲜红','暗红','褐色','深褐'],flows=['点滴','少量','适中','较多','很多'],symptoms=['腹痛','腰酸','头痛','乳房胀痛','疲倦','腹胀','痘痘','情绪波动','失眠','恶心']
const valid=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max
function check(b){
 if(b?.openStart!==undefined&&(typeof b.openStart!=='string'||b.days?.[b.openStart]?.type!==1||!valid(b.previousType,0,2)))throw Error()
 if(!b||b.version!==1||!valid(b.length,3,365)||!valid(b.duration,1,60)||typeof b.auto!=='boolean'||!b.days||b.days.constructor!==Object)throw Error()
 for(let [k,r] of Object.entries(b.days)){
 if(!/^\d{4}-\d\d-\d\d$/.test(k)||iso(num(k))!==k||k<'1900-01-01'||!valid(r.type,0,2)||!['',...colors].includes(r.color)||!['',...flows].includes(r.flow)||!Array.isArray(r.sym)||!r.sym.every(x=>symptoms.includes(x))||typeof r.note!=='string'||typeof r.skip!=='boolean')throw Error()
 }
 return b
}
try{let raw=localStorage.getItem(key);if(raw)db=check(JSON.parse(raw))}catch{alert('无法读取本机数据。请检查浏览器存储，恢复备份前请勿写入。')}
function endTracking(b,through=''){
 for(const [k,r] of Object.entries(b.days)){
  if(!r.autoDay)continue
  delete r.autoDay
  if(k<=through||r.type!==1)continue
  r.type=0
  if(!r.note&&!r.sym.length&&!r.color&&!r.flow)delete b.days[k]
 }
 delete b.openStart;delete b.previousType;delete b.through
}
function usualDays(b,now){
 const {groups,cutoff:analyzeCutoff}=analyze(b,now),past=groups.filter(g=>g.start<num(b.openStart)&&!g.skip&&g.start>=analyzeCutoff)
 return past.length?Math.round(past.reduce((sum,g)=>sum+g.count,0)/past.length):b.duration
}
function extendPeriod(b,now){
 if(!b.openStart)return false
 const start=num(b.openStart),limit=start+usualDays(b,now)-1
 const stop=Math.min(now,limit)
 let changed=false
 for(const [k,r] of Object.entries(b.days)){
  if(!r.autoDay||num(k)<=limit)continue
  delete r.autoDay;changed=true
  if(r.type!==1)continue
  r.type=0
  if(!r.note&&!r.sym.length&&!r.color&&!r.flow)delete b.days[k]
 }
 const from=Math.max(start,num(b.through||b.openStart))
 if(from>stop){b.through=iso(stop);changed=true}
 if(from>=stop)return changed
 for(let i=from+1;i<=stop;i++){
  const k=iso(i),r=b.days[k]
  if(r?.type===1&&!r.autoDay){endTracking(b,iso(i-1));return true}
  if(!r?.type)b.days[k]={...(r||blank()),type:1,autoDay:true}
 }
 b.through=iso(stop)
 return true
}
function save(b,msg='已保存'){
 if(b.openStart&&b.days?.[b.openStart]?.type!==1)endTracking(b)
 try{localStorage.setItem(key,JSON.stringify(check(b)))}catch{alert('保存失败，请检查存储空间和数据格式。');return}
 db=b;modal.close();render();toast(msg)
}
function toast(msg){clearTimeout(timer);$('output').textContent=msg;timer=setTimeout(()=>$('output').textContent='',1900)}
const date=n=>+iso(n).slice(5,7)+'月'+ +iso(n).slice(8)+'日'
const names={actual:'实际经期',pred:'预测经期',maybe:'可能经期',fertile:'易孕期',ov:'排卵日',spot:'非经期出血'}
const tags=n=>{let r=db.days[iso(n)];return r?.type===1?['actual']:[...forecast(n,a,db,t),...(r?.type===2?['spot']:[])]}
const icons=['M4 5h16v16H4z M8 3v4m8-4v4M4 10h16M9 15h2','M3 12a9 9 0 1 0 3-6L3 9m0-6v6h6m3-2v6l4 2','M5 20V10m7 10V4m7 16v-7','M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0']
function render(){
 t=today()
 if(extendPeriod(db,t)){
  try{localStorage.setItem(key,JSON.stringify(check(db)))}catch{toast('自动补记未保存，请检查存储空间')}
 }
 a=analyze(db,t)
 $('nav').innerHTML=['日历','历史','统计','设置'].map((x,i)=>`<button data-page="${i}" class="${page===i?'on':''}"><svg viewBox="0 0 24 24"><path d="${icons[i]}"/></svg>${x}</button>`).join('')
 main.innerHTML=`<header><img src="180.png" alt="">花时 <small>${['经期日历','经期历史','年度统计','偏好设置'][page]}</small><button data-do="now">今天</button></header>${[calendar,historyView,stats,settings][page]()}${page===2?'':'<footer>经期、易孕期与排卵日均为估算，不能用于避孕或医疗诊断。</footer>'}`
}
function periodLine(g){
 const spans=[]
 const fmt=n=>(iso(n).slice(0,4)!==iso(g.start).slice(0,4)?iso(n).slice(0,4)+'年':'')+date(n)
 for(let i=g.start;i<=g.last;i++){
  if(db.days[iso(i)]?.type!==1)continue
  let start=i
  while(i<g.last&&db.days[iso(i+1)]?.type===1)i++
  spans.push(fmt(start)+(i===start?'':' 至 '+fmt(i)))
 }
 return `<span class="periodDates">月经期　${spans.join('、')} · ${g.count} 天</span>`
}
function calendar(){
 let start=num(month+'-01'),offset=new Date(start*day).getUTCDay(),cells='<span></span>'.repeat(offset)
 for(let n=start;iso(n).startsWith(month);n++){
 let k=iso(n),r=db.days[k],list=tags(n)
 cells+=`<button data-day="${k}" aria-label="${k} ${list.map(x=>names[x]).join(' ')}" class="${pending?.key===k?'picked':''} ${list.join(' ')} ${n===t?'today':''}"><b>${n-start+1}</b>${r?'<i></i>':''}</button>`
 }
 let delta=a.next-t
 const usual=db.openStart?usualDays(db,t):db.duration
 const ongoing=db.openStart&&t-num(db.openStart)<usual?('经期第 '+(t-num(db.openStart)+1)+' 天 · '+(a.sample.length?'以往平均 ':'预计 ')+usual+' 天'):''
 return `<div class="layout"><section class="hero"><div>${a.last?'当前周期 · 第 '+a.last.len+' 天':'从第一条记录开始'}</div><h1>${ongoing || (!a.last?'记录经期开始日':delta>0?'距预计经期 '+delta+' 天':delta===0?'预计今天来潮':'已过预计日 '+(-delta)+' 天')}</h1>
 <div>${ongoing?'自动记录至 ' +date(num(db.openStart)+usual-1)+'，可手动调整结束日':a.last?'预计开始于 '+date(a.next)+' · 周期 '+a.length+' 天':'轻点日期填写详情，双击选择开始日或结束日'}</div><button data-edit="${iso(t)}">＋ 记录今天</button></section>
 <section class="card"><div class="line"><h2>${month.slice(0,4)}年${+month.slice(5)}月</h2><button data-do="prev" aria-label="上个月">‹</button><button data-do="next" aria-label="下个月">›</button></div>
 ${a.groups.filter(g=>iso(g.start).slice(0,7)<=month&&iso(g.last).slice(0,7)>=month).map(periodLine).join('')}
 <div class="grid">${[...'日一二三四五六'].map(x=>'<small>'+x+'</small>').join('')}${cells}</div>
  <div class="legend">${Object.entries(names).map(([k,v])=>`<span class="${k}"><b></b>${v}</span>`).join('')}</div></section>
 <p>轻点日期编辑详情，双击设置开始日或结束日。长按日期可清除当天记录。${delta<0&&a.last?'未确认新的开始日，远期预测仍按上次记录推算。':''}</p></div>`
}
function historyView(){
 let year='',html=''
 for(let g of [...a.groups].reverse()){
 let y=iso(g.start).slice(0,4)
 if(year!==y){year=y;html+=`<h2>${y} 年</h2>`}
 let bar=''
 for(let i=0;i<Math.min(366,g.len);i++){
 let remaining=(g.open?a.length:g.len)-i
 bar+=`<em class="${db.days[iso(g.start+i)]?.type===1?'red':remaining>=14&&remaining<=19?'blue':''}"></em>`
 }
 html+=`<button class="row" data-group="${g.start}"><strong>${g.extra||a.groups.some(x=>x.extra&&x.start===g.end+1)?'经期记录':g.open?'当前周期':'周期 '+g.len+' 天'}</strong>　${date(g.start)} – ${g.open?'今天':date(g.end)} ${periodLine(g)}<small>${g.extra?'同月间隔较短 · 未用于预测':g.open?'已过 '+g.len+' 天':g.skip?' · 已排除':''}${g.len>366?' · 仅展示前366天':''}</small><div class="bar">${bar}</div></button>`
 }
 return `<div class="line"><h1>经期历史</h1><button data-do="range">＋ 补记经期</button></div><p>玫红点表示经期，蓝色表示估算易孕期。轻点周期可修改日期或排除漏记的周期。</p>${html||'<section>还没有经期记录，补记一次即可开始预测。</section>'}`
}
function cycleChart(sample){
 if(!sample.length)return '记录两个相邻的经期开始日后，这里会显示周期长度。'
 const rows=[...sample].sort((a,b)=>a.start-b.start)
 const lengths=rows.map(r=>r.len), low=Math.min(...lengths), high=Math.max(...lengths)
 const width=Math.max(268,rows.length*54)
 const points=rows.map((r,i)=>({
  x:rows.length===1?width/2:30+i*(width-60)/(rows.length-1),
  y:88+(high+low-2*r.len)*52/Math.max(6,high-low),
  date:iso(r.start),len:r.len
 }))
 return `<svg role="img" aria-label="${points.map(p=>p.date+' 开始，周期 '+p.len+' 天').join('；')}" viewBox="0 0 ${width} 180" style="min-width:${width}px">
 ${[36,88,140].map(y=>`<path d="M12 ${y}H${width-12}" stroke="#eddede" stroke-dasharray="3 5"/>`).join('')}
 <polyline points="${points.map(p=>p.x+','+p.y).join(' ')}" stroke="#c35670" stroke-width="2.6"/>
 ${points.map(p=>`<circle cx="${p.x}" cy="${p.y}" r="4.5" fill="#fff" stroke="#c35670" stroke-width="2.5"/>
 <text x="${p.x}" y="${p.y-13}" fill="#943e55" font-weight="600">${p.len}天</text>
 <text x="${p.x}" y="171" fill="#796569">${p.date.slice(5).replace('-','/')}</text>`).join('')}</svg>`
}
function stats(){
 let s=a.sample,l=s.map(g=>g.len)
 return `<h1>最近 12 个月</h1><p>${iso(a.cutoff)} 至 ${iso(t)} · ${s.length} 个完整周期</p><section class="numbers">${['平均周期','平均经期记录','最短周期','最长周期'].map((x,i)=>`<div>${x}<h2>${s.length?[a.avg('len').toFixed(1),a.avg('count').toFixed(1),Math.min(...l),Math.max(...l)][i]+' 天':'—'}</h2></div>`).join('')}</section><h2>周期变化</h2><section class="cycles">${cycleChart(s)}</section>`
}
function settings(){
 return `<h1>周期设置</h1><form id="prefs"><section><label>手动周期（天）<input type="number" min="3" max="365" required value="${db.length}" name="lengthDays"></label><label>预计经期（天）<input name="duration" type="number" min="1" max="60" required value="${db.duration}"></label><label>自动调整周期<input type="checkbox" name="auto" ${db.auto?'checked':''}></label><p>当前按 ${a.length} 天预测。自动模式取最近 12 个月完整周期的平均值，四舍五入到整天。没有样本时使用手动值。关闭自动调整可指定周期。</p><button class="primary">保存设置</button></section></form>
 <h2>经期历史 PDF</h2><section><button data-do="readpdf">导入健康 PDF</button> <button data-do="writepdf">导出历史 PDF</button><input hidden type="file" id="source" accept=".pdf,application/pdf"></section><h2>本机数据</h2><section><p>记录仅保存在当前浏览器或主屏幕应用中，不会上传。清除网站数据或卸载可能导致丢失。备份为明文，请妥善保管。</p><button data-do="backup">导出备份</button> <button data-do="restore">恢复备份</button><input hidden type="file" id="file" accept=".json,application/json"><button class="danger" data-do="clear">清空记录</button></section>
`
}
const blank=()=>({type:0,flow:'',color:'',sym:[],note:'',skip:false})
function openForm(title,html,submit,remove){
 modal.innerHTML=`<form><div class="line"><h2>${title}</h2><button type="button" data-do="close">关闭</button></div>${html}<button class="primary">保存</button>${remove?'<button class="danger" type="button" id="remove">删除记录</button>':''}</form>`
 modal.querySelector('form').onsubmit=e=>{e.preventDefault();submit(new FormData(e.target))}
 if(remove)$('#remove').onclick=remove
 modal.showModal();modal.scrollTop=0
}
const tones=['#f391a1','#e3353c','#941f34','#98543c','#542e27']
function pad(i){
 const stain=[
 '<circle cx="21" cy="34" r="2.7"/><circle cx="25" cy="40" r="1.6"/>',
 '<path d="M19 27Q25 24 26 32T24 43Q18 46 18 39T19 27Z"/>',
 '<path d="M18 20Q27 17 28 27L29 39Q27 54 20 51Q14 49 16 37T18 20Z"/>',
 '<path d="M15 15Q23 8 30 17Q33 23 30 32Q29 39 32 49Q32 61 22 60Q11 59 13 47Q16 36 13 27Q11 20 15 15Z"/>',
 '<path d="M10 14Q12 6 22 6Q35 6 34 20L32 32Q32 41 35 51Q37 65 23 66Q7 66 9 53L12 36Q12 29 10 22Z"/>'
 ][i]
 return `<svg aria-hidden="true" viewBox="0 0 44 72"><g fill="#fff" stroke="#c5b4b0" stroke-width="1.2"><path fill="#f5efee" d="M12 24L3 29Q1 36 3 43L12 48H32L41 43Q43 36 41 29L32 24Z"/><path d="M22 2C8 2 5 11 8 23Q12 36 8 49C4 63 10 70 22 70S40 63 36 49Q32 36 36 23C39 11 36 2 22 2Z"/><rect x="13" y="9" width="18" height="54" rx="9" stroke="#e7dddd" stroke-dasharray="2 2"/></g><g fill="currentColor" opacity=".9">${stain}</g></svg>`
}
function pictures(name,title,items,value){
 const color=name==='color'
 return `<fieldset class="pictures"><legend>${title}</legend><button type="button" data-reset="${name}">清除</button><div>${items.map((x,i)=>`<label><input type="radio" name="${name}" value="${x}" ${value===x?'checked':''}><span>${color?`<svg aria-hidden="true" viewBox="0 0 36 40"><path fill="${tones[i]}" d="M18 2C16 9 5 18 5 25a13 13 0 0026 0C31 18 20 9 18 2Z"/><path stroke="#fff" opacity=".48" stroke-width="2.5" d="M10 25q0 5 5 7"/></svg>`:pad(i)}${x}</span></label>`).join('')}</div></fieldset>`
}
function edit(k){
 if(pending)cancelPending()
 let r=db.days[k]||blank(),future=num(k)>t
 const select=(name,label,arr,value)=>`<label>${label}<select name="${name}">${arr.map(x=>`<option ${value===x?'selected':''}>${x}</option>`).join('')}</select></label>`
 openForm(k,`<p>${tags(num(k)).map(x=>names[x]).join(' · ')} ${future?'未来日期仅可写备注':''}</p>${future?'':select('kind','出血类型',types,types[r.type])+pictures('color','经血颜色',colors,r.color)+pictures('flow','经量',flows,r.flow)+'<small>卫生巾图仅示意相对经量，选择最接近的一档。</small>'+'<h3>症状</h3>'+symptoms.map(x=>`<label class="chip"><input type="checkbox" name="sym" value="${x}" ${r.sym.includes(x)?'checked':''}><span>${x}</span></label>`).join('')}<textarea name="note" placeholder="今天的感受…"></textarea>`,f=>{
 let b=structuredClone(db),v={...r,note:f.get('note')}
 if(!future)Object.assign(v,{type:types.indexOf(f.get('kind')),color:colors.includes(f.get('color'))?f.get('color'):'',flow:flows.includes(f.get('flow'))?f.get('flow'):'',sym:f.getAll('sym')})
 if(v.type!==1)v.skip=false
 if(v.type!==1)delete v.autoDay
 b.days[k]=v;save(b)
 },db.days[k]?()=>{if(confirm('删除当天的所有记录？')){let b=structuredClone(db);delete b.days[k];save(b,'已删除')}}:null)
 $('textarea').value=r.note
 function tint(){
  const index=colors.indexOf(modal.querySelector('[name=color]:checked')?.value)
  modal.style.setProperty('--stain',tones[index]||'#b53d50')
 }
 modal.querySelectorAll('[name=color]').forEach(el=>el.onchange=tint)
 modal.querySelectorAll('[data-reset]').forEach(btn=>btn.onclick=()=>{
  modal.querySelectorAll('input[name='+btn.dataset.reset+']').forEach(input=>input.checked=false)
  tint()
 })
 tint()
}
function range(g){
 let initial=g?.start??(t-1)
 const dates=g?Object.keys(db.days).filter(k=>num(k)>=g.start&&num(k)<=g.last&&db.days[k].type===1):[]
 function strip(b){
 for(let k of dates){let r=b.days[k];if(!r)continue;delete r.autoDay;r.type=0;r.skip=false;if(!r.note&&!r.sym.length&&!r.flow&&!r.color)delete b.days[k]}
 }
 openForm(g?'编辑经期':'补记经期',`<label>开始<input type="date" name="start" min="1900-01-01" max="${iso(t)}" value="${iso(initial)}" required></label><label>结束（无出血）<input type="date" name="end" min="1900-01-01" max="${iso(t)}" value="${g&&g.last===t?'':iso(g?g.last+1:t)}"></label>${g&&!g.open?`<label>漏记，排除此周期<input type="checkbox" name="skip" ${g.skip?'checked':''}></label>`:''}<p>结束日是第一天无出血的日期，不计入经期。每日详情保留在原日期。删除仅移除经期标记。</p>`,f=>{
 let s=num(f.get('start')),e=f.get('end')?num(f.get('end'))-1:NaN,b=structuredClone(db)
 if(!Number.isFinite(e)&&g&&g.last===t&&s===g.start){b.days[iso(s)].skip=f.has('skip');return save(b)}
 if(!Number.isFinite(e)||e<s||e>=t||e-s>365)return alert('请检查起止日期，一次最多标记 366 天。')
 if(g&&dates.includes(b.openStart))endTracking(b,iso(e))
 if(!g||s!==g.start||e!==g.last){
 strip(b)
 for(let i=s;i<=e;i++){
 let r=b.days[iso(i)]??=blank()
 if(r.type)return alert('与其他出血记录重叠，请先编辑对应日期。')
 r.type=1
 }
 }
 b.days[iso(s)].skip=f.has('skip');save(b)
 },g?()=>{if(confirm('移除此段经期标记？')){let b=structuredClone(db);strip(b);save(b,'已移除')}}:null)
}
let pending=null
function trimAfter(b,first,last){
 for(let i=first;i<=last;i++){
  const k=iso(i),r=b.days[k]
  if(r?.type!==1)continue
  r.type=0;r.skip=false;delete r.autoDay
  if(!r.note&&!r.sym.length&&!r.color&&!r.flow)delete b.days[k]
 }
}
function toggle(k){
 if(num(k)>today())return toast('未来日期不能标记实际经期')
 const n=num(k),group=a.groups.find(g=>g.start<=n&&n<=g.last)
 const active=db.openStart
 const undo=active===k&&db.days[k]?.type===1
 modal.innerHTML=`<div class="line"><h2>${date(n)}</h2><button data-do="close">关闭</button></div>
 <div class="boundary"><button id="begin">设为开始日</button><button id="finish">设为结束日<small style="display:block">当天无出血</small></button></div>
 ${undo?'<button class="danger" id="undoStart">撤销开始日</button>':''}
 ${pending?'<button class="danger" data-do="cancel">取消所选日期</button>':''}`
 if(undo&&$('#undoStart'))$('#undoStart').onclick=()=>{
  const b=structuredClone(db),r=b.days[k]
  r.type=b.previousType
  if(!r.type&&!r.note&&!r.flow&&!r.color&&!r.sym.length)delete b.days[k]
  endTracking(b)
  save(b,'已撤销开始日')
 }
 function select(side){
  modal.close()
  if(side==='end'&&!pending){
   if(active===k)return toast('结束日需晚于开始日')
   const prior=a.groups.filter(g=>g.start<n).at(-1)
   const from=active&&active<k?active:
    prior&&(!group||group===prior)&&n-prior.last<=7?iso(prior.start):null
   if(from)return recordRange(from,iso(n-1))
  }
  if(pending&&pending.side!==side){
   const first=side==='start'?k:pending.key,last=side==='end'?k:pending.key
   if(first>=last)return toast('结束日需晚于开始日')
   return recordRange(first,iso(num(last)-1))
  }
  if(group&&group.start<n&&(n<group.last||active&&db.days[k]?.autoDay&&side==='start')){
   if(db.days[k]?.type===2&&!confirm('将当天的非经期出血改为经期？'))return
   const b=structuredClone(db),start=side==='start'
   if(active&&active<=k&&start){b.openStart=k;b.previousType=b.days[k]?.autoDay?0:b.days[k]?.type||0;delete b.days[k]?.autoDay}
   for(let i=group.start;i<=group.last;i++){
    if(start?i>=n:i<=n)continue
    const key=iso(i),r=b.days[key]
    if(r?.type!==1)continue
    r.type=0;r.skip=false
    delete r.autoDay;if(!r.note&&!r.sym.length&&!r.color&&!r.flow)delete b.days[key]
   }
   const r=b.days[k]??=blank();r.type=1
   if(start)r.skip=group.skip
   pending=null
   return save(b,'经期'+(start?'开始':'结束')+'日已改为 '+date(n))
  }
  if(side==='start'){
   const b=structuredClone(db),r=b.days[k]??=blank()
   if(r.type===2&&!confirm('将当天的非经期出血改为经期？'))return
   if(b.openStart!==k){if(b.openStart)endTracking(b,iso(t));b.previousType=r.autoDay?0:r.type;delete b.through;delete r.autoDay;b.days[k]=r}
   r.type=1;b.openStart=k;pending=null
   return save(b,'已记录开始日 '+date(n))
  }
  pending={key:k,side};render()
 }
 $('#begin').onclick=()=>select('start')
 $('#finish').onclick=()=>select('end')
 modal.showModal()
}
function recordRange(from,k){
 let first=num(from),last=num(k),b=structuredClone(db)
 if(last-first>=366)return alert('一次最多标记 366 天，请重新选择。')
 let spots=0,other=false
 for(let i=first;i<=last;i++){
  let type=b.days[iso(i)]?.type
  if(type===2)spots++
  if(i>first&&type===1&&!db.days[iso(i)].autoDay&&a.groups.some(g=>g.start===i))other=true
 }
 if((spots||other||last-first>=14)&&!confirm('将 '+from+' 至 '+k+' 连续标记为经期，共 '+(last-first+1)+' 天。'+(spots?'其中 '+spots+' 天非经期出血将改为经期。':'')+(other?'这可能合并已有经期。':'')+'继续吗？'))return
 for(let i=first;i<=last;i++){
  let r=b.days[iso(i)]??=blank()
  r.type=1
 }
 pending=null
 const tail=a.groups.find(g=>g.start<=last&&g.last>last&&g.last>=first)
 if(tail)trimAfter(b,last+1,tail.last)
 if(b.openStart&&b.openStart>=from&&b.openStart<=k)endTracking(b,k)
 save(b,'已记录 '+(last-first+1)+' 天经期')
}
function cancelPending(){pending=null;render()}
let hold,blockClick=false
function stopHold(){
 if(hold)clearTimeout(hold.timer)
 hold=null
}
document.addEventListener('pointerdown',e=>{
 stopHold();blockClick=false
 const k=e.target.closest('[data-day]')?.dataset.day
 if(!k||!e.isPrimary||e.button!==0)return
 clearTimeout(timerTap)
 hold={x:e.clientX,y:e.clientY,id:e.pointerId,timer:setTimeout(()=>{
  blockClick=true;tap=null;stopHold()
  if(!db.days[k])return toast('当天没有记录')
  if(!confirm('清除 '+k+' 的全部记录？包括出血、经量、颜色、症状和备注，其他日期不变。'))return
  const b=structuredClone(db)
  delete b.days[k];pending=null;save(b,'已清除当天记录')
 },600)}
})
document.addEventListener('pointermove',e=>{
 if(hold&&hold.id===e.pointerId&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>10){
  stopHold();tap=null;blockClick=true
 }
})
for(const type of ['pointerup','pointercancel','blur'])window.addEventListener(type,stopHold)
document.addEventListener('contextmenu',e=>{if(e.target.closest('[data-day]'))e.preventDefault()})
document.onclick=e=>{
 if(blockClick&&e.detail){blockClick=false;return}
 const el=e.target.closest('button');if(!el)return
 const d=el.dataset
 clearTimeout(timerTap)
 if(d.day){
 if(tap===d.day){tap=null;toggle(d.day);return}
 tap=d.day;timerTap=setTimeout(()=>{tap=null;edit(d.day)},330);return
 }
 tap=null
 if(d.edit)return edit(d.edit)
 if(d.group)return range(a.groups.find(g=>g.start===+d.group))
 if(d.page!==undefined){pending=null;page=+d.page;render();window.scrollTo(0,0);return}
 switch(d.do){
 case 'readpdf':return document.querySelector('#source').click()
 case 'writepdf':return exportReport()
 case 'close':modal.close();break
 case 'range':range();break
 case 'cancel':modal.close();return cancelPending()


 case 'now':pending=null;page=0;month=iso(today()).slice(0,7);render();window.scrollTo(0,0);break
 case 'prev':case 'next':{
 let m=iso(num(month+'-01')+(d.do==='prev'?-1:32)).slice(0,7)
 if(m>='1900-01'&&m<='9998-12')month=m
 render();break}
 case 'backup':{
 let link=document.createElement('a');link.download='Huashi-'+iso(t)+'.json';link.href=URL.createObjectURL(new Blob([JSON.stringify(db)],{type:'application/json'}));document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000);break}
 case 'restore':$('#file').click();break
 case 'clear':if(confirm('清空全部记录？此操作无法撤销。'))save({...db,days:{}},'记录已清空')
 }
}
let timerTap
main.onchange=async e=>{
 if(e.target.id==='source'){let file=e.target.files[0];e.target.value='';return importReport(file)}
 if(e.target.id!=='file'||!e.target.files.length)return
 let file=e.target.files[0];e.target.value=''
 try{let b=check(JSON.parse(await file.text()))
 if(confirm('用备份的 '+Object.keys(b.days).length+' 条记录和设置覆盖当前数据？'))save(b,'恢复成功')
 }catch{alert('备份无效，未更改数据。')}
}
main.onsubmit=e=>{
 e.preventDefault();let f=new FormData(e.target)
 save({...db,length:+f.get('lengthDays'),duration:+f.get('duration'),auto:f.has('auto')})
}
render()
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).catch(()=>toast('离线缓存未完成'))
function refresh(){if(today()!==t&&!modal.open){if(month===iso(t).slice(0,7))month=iso(today()).slice(0,7);render()}}
window.addEventListener('pageshow',refresh);modal.addEventListener('close',refresh);document.addEventListener('visibilitychange',refresh);setInterval(refresh,60000)




















