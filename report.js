function parseHealth(text){
 const table=text.normalize('NFKC').replace(/\s/g,'').split('经期历史').pop().split('周期持续时间')[1]
 if(!table)throw Error()
 let year,rows=[]
 const pattern=/(?:(\d{4})年)?(?:开始时间[^0-9]{0,12})?(\d{1,2})月(\d{1,2})日(?:[至–—-](?:(\d{4})年)?(?:(\d{1,2})月)?(\d{1,2})日)?(\d+)天(\d+)天/g
 for(const match of table.matchAll(pattern)){
  let [,y,m,d,ey,em,ed,l,c]=match.map(Number)
  if(y)year=y
  const start=Date.UTC(year,m-1,d)/day,end=start+l-1
  if(!year||year<1900||year>9999||!l||!c||c>l||l>3660||start+c-1>today()||
    +iso(start).slice(5,7)!==m||+iso(start).slice(8)!==d||
    (ed&&end!==Date.UTC(ey||year+(em<m?1:0),(em||m)-1,ed)/day)||
    (rows.length&&rows.at(-1).start!==end+1))throw Error()
  rows.push({start,count:c})
 }
 if(!rows.length||rows.length!==(table.match(/天\d+天/g)||[]).length)throw Error()
 return rows
}
const pdfDate=n=>iso(n).replaceAll('-','.')
function ranges(g){
 let list=[]
 for(let n=g.start;n<=g.last;n++){
  if(db.days[iso(n)]?.type!==1)continue
  let first=n
  while(n<g.last&&db.days[iso(n+1)]?.type===1)n++
  list.push({start:first,count:n-first+1})
 }
 return list
}
function spanText({start,count}){
 return pdfDate(start)+(count>1?'  –  '+pdfDate(start+count-1):'')
}
async function importReport(file){
 if(!file)return
 if(location.protocol==='file:')return alert('请通过本地启动程序或 HTTPS 网站使用 PDF 导入。')
 modal.innerHTML='<p>正在本机读取经期历史…</p>';modal.showModal()
 let job
 try{
  const reader=await import('./reader.mjs')
  reader.GlobalWorkerOptions.workerSrc=new URL('worker.mjs',location.href).href
  job=reader.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,disableFontFace:true})
  const doc=await job.promise
  const content=await (await doc.getPage(1)).getTextContent()
  const rows=parseHealth(content.items.map(i=>i.str).join(''))
  if(!modal.open)return
  modal.innerHTML=`<div class="line"><h2>核对经期 · ${rows.length} 次</h2><button data-do="close">取消</button></div>
  <p>根据健康摘要的开始日和月经天数连续推算。若有间断，请取消勾选后手动补记。已有经期不重复添加，非经期出血保留，其他详情不变。</p>
  ${rows.map((r,i)=>{
   const conflict=Array.from({length:r.count},(_,j)=>db.days[iso(r.start+j)]?.type===2).filter(Boolean).length
   return `<label class="pdfrow"><span>${spanText(r)} · ${r.count} 天${conflict?'<br>跳过 '+conflict+' 天非经期出血':''}</span><input type="checkbox" value="${i}" checked></label>`
  }).join('')}<button class="primary" id="mergePdf"></button>`
  function additions(){
   let dates=[]
   for(const el of modal.querySelectorAll('input:checked')){
    const r=rows[+el.value]
    for(let i=0;i<r.count;i++){const k=iso(r.start+i);if(!db.days[k]?.type)dates.push(k)}
   }
   return dates
  }
  const button=$('#mergePdf')
  function update(){let n=additions().length;button.disabled=!n;button.textContent=n?'确认新增 '+n+' 天':'没有可新增的日期'}
  modal.querySelectorAll('input').forEach(el=>el.onchange=update);update()
  button.onclick=()=>{
   const b=structuredClone(db),keys=additions()
   for(const k of keys){const r=b.days[k]??=blank();r.type=1}
   save(b,'已新增 '+keys.length+' 天经期')
  }
 }catch(e){modal.close();alert('未能读取经期历史。请选择未加密、带文字的中文版 Apple 健康经期历史 PDF。原有数据未更改。')}
 finally{if(job)await job.destroy()}
}
async function exportReport(){
 const rows=analyze(db,today()).groups.reverse().flatMap(g=>ranges(g).reverse())
 if(!rows.length)return toast('暂无实际经期记录')
 try{
 const pdf=await PDFLib.PDFDocument.create()
 const per=14,pages=Math.ceil(rows.length/per)
 const canvas=document.createElement('canvas')
 canvas.width=1600;canvas.height=2264
 const ctx=canvas.getContext('2d')
 ctx.scale(2,2)
 const rose='#a3455b',ink='#432f36',muted='#815f66'
 function label(s,x,y,size,color=ink,weight=400,align='left'){
  ctx.fillStyle=color;ctx.font=weight+' '+size+'px -apple-system, "PingFang SC", "Microsoft Yahei", sans-serif';ctx.textAlign=align;ctx.fillText(s,x,y)
 }
 function fill(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
 for(let page=0;page<pages;page++){
  fill(0,0,800,1132,'#fffaf6');fill(0,0,800,196,'#f8e3e1')
  for(let j=0;j<6;j++){
   ctx.save();ctx.translate(681,96);ctx.rotate(j*Math.PI/3);ctx.beginPath();ctx.ellipse(0,-41,18,32,0,0,Math.PI*2);ctx.fillStyle=j%2?'#f1c5c4':'#eab4b9';ctx.fill();ctx.restore()
  }
  label('花 时    /    H U A S H I',54,54,16,rose,600)
  label('经期历史',52,117,44,ink,650)
  label(pdfDate(rows.at(-1).start)+'   —   '+pdfDate(rows[0].start+rows[0].count-1),55,160,18,muted)
  label('月经开始日',56,244,16,rose,600);label('最后出血日',267,244,16,rose,600);label('经期天数',515,244,16,rose,600)
  rows.slice(page*per,(page+1)*per).forEach((r,i)=>{
   let y=263+i*54
   fill(52,y,696,1,'#efded9')
   label(pdfDate(r.start),56,y+35,20);label(pdfDate(r.start+r.count-1),267,y+35,20)
   label(r.count+' 天',515,y+35,19,rose,600)
   if(r.count<=10)for(let j=0;j<r.count;j++){ctx.beginPath();ctx.arc(613+j*14,y+28,4.7,0,2*Math.PI);ctx.fillStyle='#cf7789';ctx.fill()}
  })
  fill(52,1047,696,1,'#e8d3cf');label('仅含实际记录的经期',54,1086,15,muted);label((page+1)+'  /  '+pages,746,1086,16,muted,500,'right')
  const jpg=await pdf.embedJpg(canvas.toDataURL('image/jpeg',.95))
  pdf.addPage([595,842]).drawImage(jpg,{x:0,y:0,width:595,height:842})
 }
 canvas.width=canvas.height=1
 const file=new File([await pdf.save()],'花时-经期历史-'+iso(today())+'.pdf',{type:'application/pdf'})
 const url=URL.createObjectURL(file)
 modal.innerHTML=`<div class="line"><h2>经期历史已生成</h2><button data-do="close">关闭</button></div><p>共 ${rows.length} 段经期 · ${pages} 页</p><a class="pdfsave">下载 PDF</a>`
 const link=modal.querySelector('a');link.download=file.name;link.href=url
 if(navigator.canShare?.({files:[file]})){
  const share=document.createElement('button');share.textContent='分享或存储到文件';share.className='primary';share.onclick=()=>navigator.share({files:[file]}).catch(()=>{});modal.append(share)
 }
 modal.addEventListener('close',()=>setTimeout(()=>URL.revokeObjectURL(url),60000),{once:true})
 modal.showModal()
 }catch{alert('生成失败，请重新打开应用再试。')}
}

