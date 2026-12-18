// 모델과 같은 단위. 앞쪽이 +Z, 정면에서 고리는 왼쪽에서 오른쪽으로 간다.
export const slots=9, pitch=2*Math.PI/slots, omega=pitch/1.34
export const period=pitch/omega
export const railHeight=1.02, chuteFloor=-2.35, chuteHalf=1.4
export const gravity=17.5

export function turntable(ids,capacity=slots,speed=omega){
 return {
  angle:-pitch*.43, speed, slots:capacity, pitch:2*Math.PI/capacity,
  ids:ids.slice(0,capacity), queue:ids.slice(capacity),
  empty:new Set(), shot:null
 }
}
// Positive is late. Compensate for the moving ring during piston travel.
// Use the same selected pin and signed offset for the sight and the shot.
export function targetMark(table,lead){
 const {pitch,slots}=table
 const angle=table.angle+table.speed*lead
 const n=Math.round(angle/pitch)
 const index=(slots-n%slots)%slots
 const error=(angle-n*pitch)/table.speed
 return {index,error,empty:table.ids[index]==null||table.empty.has(index)}
}
// Only stretch the close-up, after the button is pressed. The wheel and
// piston use one physical clock. Integrate across boundaries even at 10 Hz.
export function slowStep(table,dt,touch,release,closeup=.52,advance=rotate){
 const shot=table.shot
 if(!shot)return rotate(table,dt)
 shot.elapsed+=dt
 const approach=.26
 const t=shot.elapsed
 const time=t<approach?touch*t/approach:
  t<approach+closeup?touch+(release-touch)*(t-approach)/closeup:
  release+t-approach-closeup
 return advance(table,Math.max(0,time-shot.time))
}

// A release owns its slot through retraction and delivery. Return one event only.
export function rotate(table,dt,turn=dt){
 table.angle=(table.angle+table.speed*turn)%(2*Math.PI)
 for(const i of table.empty){
  if(Math.cos(table.angle+i*table.pitch)<-.94){
   table.queue.push(table.ids[i])
   table.ids[i]=table.queue.shift()
   table.empty.delete(i)
  }
 }
 const shot=table.shot
 if(!shot)return
 shot.time+=dt
 if(shot.time<shot.end)return
 table.shot=null
 if(shot.clears)table.empty.add(shot.index)
 return {outcome:shot.outcome,id:table.ids[shot.index]}
}
