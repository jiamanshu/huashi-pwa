const {analyze,forecast,num,iso}=require('./app/core'),assert=require('node:assert/strict')
let t=num('2026-12-16'),b={length:28,duration:5,auto:true,days:{}}
function mark(i,type=1){b.days[iso(t+i)]={type}}
const read=()=>analyze(b,t)
assert.equal(read().next,null)
mark(-54);mark(-53);mark(-51);mark(-40,2)
assert.equal(read().length,28)
mark(-27);mark(0)
assert.equal(read().length,27)
assert.equal(read().sample.length,2)
assert.equal(read().avg('count'),2)
assert.equal(read().next,t+27)
for(let [i,tag] of [[27,'pred'],[25,'maybe'],[13,'ov'],[8,'fertile'],[54,'pred']])assert(forecast(t+i,read(),b,t).includes(tag))
mark(-365);mark(-390)
assert.equal(read().sample.length,3)
b.days[iso(t-365)].skip=true
assert.equal(read().length,27)
b.auto=false;assert.equal(read().length,28)
assert.equal(iso(analyze(b,num('2024-02-29')).cutoff),'2023-02-28')
console.log('Cycle checks passed')
const dec=num('2026-12-16'),example={auto:true,length:28,duration:5,days:{}}
for(let i=0;i<5;i++) example.days[iso(num('2026-11-15')+i)]={type:1}
for(const now of [dec-5,dec,dec+4]){
 const state=analyze(example,now)
 const marked=tag=>Array.from({length:31},(_,i)=>i+1).filter(d=>forecast(dec+d-16,state,example,now).includes(tag))
 assert.deepEqual(marked('pred'),[13,14,15,16,17])
 assert.deepEqual(marked('maybe'),[11,12,18,19])
}
example.days['2026-12-16']={type:1}
assert.deepEqual(forecast(dec-1,analyze(example,dec),example,dec),[])
console.log('December regression passed')
function multiple(...dates){
 const db={length:28,duration:5,auto:true,days:{}}
 for(const date of dates)db.days[date]={type:1}
 return analyze(db,num(dates.at(-1)))
}
const extra=multiple('2026-09-20','2026-10-18','2026-11-15','2026-11-27')
assert.equal(extra.groups.length,4)
assert.equal(extra.length,28)
assert.equal(iso(extra.next),'2026-12-13')
assert.equal(iso(multiple('2026-10-18','2026-11-03','2026-11-15').next),'2026-12-13')
assert.equal(multiple('2026-10-18','2026-11-15','2026-11-27','2026-12-13').length,28)
assert.equal(multiple('2026-11-05','2026-11-18').length,28)
assert.equal(multiple('2026-11-01','2026-11-29').sample.length,1)
console.log('Same-month checks passed')
