const day=86400000, iso=n=>new Date(n*day).toISOString().slice(0,10), num=s=>Date.parse(s+'T00:00:00Z')/day
function today(){let d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/day}
function analyze(db,t){
 const d=new Date(t*day), y=d.getUTCFullYear()-1,m=d.getUTCMonth()
 const cutoff=Math.min(Date.UTC(y,m,d.getUTCDate()),Date.UTC(y,m+1,0))/day
 const groups=[]
 for(const k of Object.keys(db.days).sort()){
  let n=num(k),g=groups.at(-1)
  if(n>t||db.days[k].type!==1)continue
  if(!g||n-g.last>2)groups.push({start:n,last:n,count:1})
  else {g.last=n;g.count++}
 }
 groups.forEach((g,i)=>{
  g.end=(groups[i+1]?.start??t+1)-1
  g.len=g.end-g.start+1
  g.open=i===groups.length-1
  g.skip=db.days[iso(g.start)].skip===true
 })
 // Keep every original episode for history and export. Select prediction anchors separately.
 const anchors=[]
 const monthOf=g=>iso(g.start).slice(0,7)
 for(let i=0;i<groups.length;){
  let j=i+1
  while(j<groups.length&&monthOf(groups[j])===monthOf(groups[i]))j++
  const previous=anchors.at(-1)
  let usual=db.length
  if(j-i>1&&previous&&db.auto){
   const past=[]
   for(let k=anchors.length-2;k>=0&&anchors[k].start>=cutoff;k--){
    if(!anchors[k].skip)past.push(anchors[k+1].start-anchors[k].start)
   }
   if(past.length)usual=Math.round(past.reduce((sum,v)=>sum+v,0)/past.length)
  }
  let chosen=groups[i]
  for(const g of groups.slice(i+1,j)){
   if(g.start-chosen.start>=usual*0.8){
    anchors.push(chosen);chosen=g;continue
   }
   const prev=anchors.at(-1)
   const expected=prev&&!prev.skip?prev.start+usual:chosen.start
   if(Math.abs(g.start-expected)<Math.abs(chosen.start-expected)){
    chosen.extra=true;chosen=g
   }else g.extra=true
  }
  anchors.push(chosen);i=j
 }
 const sample=anchors.slice(0,-1).map((g,i)=>({...g,len:anchors[i+1].start-g.start}))
  .filter(g=>!g.skip&&g.start>=cutoff)
 const avg=key=>sample.length?sample.reduce((a,g)=>a+g[key],0)/sample.length:0
 const automatic=Boolean(db.auto&&sample.length)
 const length=automatic?Math.round(avg('len')):db.length
 const duration=automatic?Math.round(avg('count')):db.duration
 const anchor=anchors.at(-1),last=anchor?{...anchor,len:t-anchor.start+1}:null, next=last?last.start+length:null
 return {cutoff,groups,sample,avg,length,duration,automatic,last,next}
}
function forecast(n,a,db,t){
 if(!a.last||n<=a.groups.at(-1).last)return []
 // Keep the latest predicted period visible as today moves through it.
 const recent=a.next+Math.max(0,Math.floor((t-a.next)/a.length))*a.length
 if(n<t&&(n<recent-2||n>=recent+a.duration+2))return []
 const delta=n-a.last.start,L=a.length,r=delta%L
 const duration=a.duration
 let tags=[]
 if((delta>=L||db.openStart===iso(a.last.start))&&r<Math.min(duration,L))tags.push('pred')
 else if(L-r<=2||(delta>=L||db.openStart===iso(a.last.start))&&r<duration+2)tags.push('maybe')
 const ov=(delta+14)%L
 if(n>=t&&L>14&&(ov===0||ov>=L-5))tags.push(ov?'fertile':'ov')
 return tags
}
if(typeof module!=='undefined')module.exports={analyze,forecast,num,iso}





