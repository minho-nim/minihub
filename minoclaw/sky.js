// Seoul KST, same NOAA solar approximation and transition windows as Minopack.
export function lightAt(now){
 const local=new Date(now+32400000)
 const day=Math.floor((+local-Date.UTC(local.getUTCFullYear(),0,1))/86400000)
 const minute=local.getUTCHours()*60+local.getUTCMinutes()
 const {cos,sin,tan,acos,PI}=Math,rad=PI/180,g=2*PI*day/365
 const lag=229.18*(.000075+.001868*cos(g)-.032077*sin(g)-.014615*cos(2*g)-.040849*sin(2*g))
 const decl=.006918-.399912*cos(g)+.070257*sin(g)-.006758*cos(2*g)+.000907*sin(2*g)-.002697*cos(3*g)+.00148*sin(3*g)
 const lat=37.5665*rad,noon=720+4*(135-126.978)-lag
 const half=4*acos(cos(90.833*rad)/(cos(lat)*cos(decl))-tan(lat)*tan(decl))/rad
 const sun=half-Math.abs(minute-noon)
 const smooth=n=>{const t=Math.max(0,Math.min(1,n));return t*t*(3-2*t)}
 return {day:smooth((sun+55)/115),gold:smooth((sun+55)/55)*(1-smooth(sun/135)),morning:minute<noon}
}
export function weatherAt(rows,now){
 const sec=now/1000
 const [,code,cover,rate]=rows.findLast(([time])=>time<=sec&&time>sec-3600)??[0,0,0,0]
 const snow=[71,73,75,77,85,86].includes(code)
 const rain=code>=51&&code<=67||code>=80&&code<=82||code>=95
 const fog=code===45||code===48
 const cloud=Math.max(cover/100,rain||snow||fog?.75:[0,.1,.42,.8][code]??0)
 const intensity=Math.min(1,Math.max(Math.sqrt(rate/10),[55,57,65,67,75,82,86,95,96,99].includes(code)?.85:.15))
 return {cloud,fog,fall:snow?'snow':rain?'rain':'',intensity}
}
