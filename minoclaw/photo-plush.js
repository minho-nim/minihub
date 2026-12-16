import {keepsake} from './keepsakes.js'
import {sanrioFace,sanrioSuit} from './sanrio-plush.js'
// Six patterns based on the supplied arcade and plush photographs.
export const photoStyles=[
 ['치비몬',0x54b5e1,0xffffff,.84],['테리어몬',0xfff9ea,0xbddd7b,.97],
 ['브이몬',0x135292,0xffeacd,1.07],['파이리',0xff853d,0xffedc8,1],
 ['꼬부기',0x86c9dc,0xffe7ac,1.12],['헬로키티',0xfff9f4,0xee2944,.95],
 ['마이멜로디',0xff94b7,0xffd6de,.97],['포차코',0xfffcf6,0xffc542,1.02],
 ['쿠로미',0x352d44,0xa68add,.99]
]
export function embroidery(k,c,ellipse,line){
 if(k>=6)return sanrioFace(k,c,ellipse,line)
 const ink='#272032',white='#fffdf4'
 const path=(d,color=ink,w=5)=>{
  const p=new Path2D(d);c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.strokeStyle=color;c.stroke(p)
 }
 const fill=(d,color)=>{c.fillStyle=color;c.fill(new Path2D(d))}
 if(k===0)fill('M0 315Q83 312 114 201Q162 82 227 191Q241 156 256 151Q271 156 285 191Q350 82 398 201Q429 312 512 315L512 512H0Z',white)
 if(k===2){
  fill('M0 338 Q94 350 151 308 Q184 295 221 292 Q256 260 291 292 Q328 295 361 308 Q418 350 512 338 V512 H0Z','#fff0ce')
  fill('M176 121L256 170L336 121L256 221Z','#ffcf34')
 }
 for(const s of [-1,1]){
  const x=256+s*[82,73,83,94,92,86][k],y=[264,244,254,247,244,287][k]
  if(k===5){
   ellipse(x,y,11,16,ink)
   for(let j=-1;j<=1;j++)line(ink,4.6,()=>{c.moveTo(256+s*(128+Math.abs(j)*4),y+16+21*j);c.lineTo(256+s*(184-Math.abs(j)*5),y+16+34*j)})
  }else if(k===1){
   ellipse(x,y,25,31,ink);ellipse(x-7,y-13,9,11,white);ellipse(x+9,y+16,6,7,'#b8bdde')
   line(ink,3.4,()=>{c.moveTo(x-s*22,y-41);c.lineTo(x-s*30,y-30)})
  }else{
   c.save();c.translate(x,y);c.scale(s*(k===0?1.12:k===2?1.08:1),k<3?1.1:1)
   const d=k===0?'M-44 30Q-22 -39 8 -59Q38 -73 42 6Q43 72 -44 30Z':
    k===2?'M-46 33Q-32 -42 6 -56Q50 -65 44 0Q38 62 -46 33Z':
    k===3?'M-30 44Q-40 -43 -3 -60Q31 -72 33 30Q15 46 -30 44Z':
    'M-40 41Q-37 -60 6 -60Q49 -59 39 41Z'
   fill(d,white)
   c.save();c.clip(new Path2D(d))
   const iris=c.createLinearGradient(0,-25,0,47)
   iris.addColorStop(0,'#281528');iris.addColorStop(1,['#d56019','','#ef332a','#268da2','#d97181'][k])
   c.fillStyle=iris
   c.beginPath();c.ellipse(-5,8,k<3?40:35,k<3?49:58,.12,0,Math.PI*2);c.fill()
   ellipse(-7,-11,k<3?26:23,43,'#171321')
   ellipse(k===4?4:1,-26,k===3?12:16,k===3?22:16,white,-.23)
   if(k!==4)ellipse(-16,23,7,8,white,.55)
   c.restore()
   // Two edges and short stitches around the embroidered eye.
   path(d,'#66352645',8);path(d,ink,5)
   c.setLineDash([1.6,2.5]);path(d,'#ffe5bf45',3.6)
   c.restore()
   if(k>=3)path('M'+(x-s*48)+' 201 l'+(s*6)+' -17',ink,2.8)
   if(k===2)ellipse(256+s*14,301,2.6,4.5,ink,s*.4)
  }
 }
 if(k===0){
  fill('M217 328Q256 395 295 328L256 319Z','#f598a3')
  path('M212 318Q226 345 256 318Q286 345 300 318')
 }else if(k===1){
  ellipse(256,285,11,6,ink)
  fill('M225 308Q256 383 287 308Z','#fa8292')
  path('M225 308Q256 383 287 308M216 303Q232 316 256 301Q280 316 296 303',ink,5)
 }else if(k===2){
  path('M142 308Q155 326 181 338L195 329L221 348L255 336L288 352L310 332L331 339L367 309')
 }else if(k===3||k===4){
  if(k===3){
   const smile='M126 291Q156 305 256 307Q356 305 386 291Q335 379 256 376Q177 379 126 291Z'
   fill(smile,'#703545')
   c.save();c.clip(new Path2D(smile))
   ellipse(263,372,82,36,'#f69594')
   for(const x of [175,337]){
    const tooth='M'+(x-15)+' 302 l15 20 15 -20Z'
    fill(tooth,white);path(tooth,ink,2.6)
   }
   c.restore();path(smile,ink,4.7)
  }else path('M107 300 Q122 315 185 310 Q221 308 256 331 Q291 308 327 310 Q390 315 405 300',ink,4)
  for(const s of [-1,1])ellipse(256+s*19,k===3?282:295,1.9,3,ink,.45*s)
 }else{ellipse(256,312,15,10,ink);ellipse(256,312,12,7,'#ffcd49')}
}
export function dressPhoto(k,dot,sweep){
 keepsake(k,dot,sweep)
 if(k>=6)return sanrioSuit(k,dot,sweep)
 const [,fur,accent]=photoStyles[k],ivory=0xfff8eb
 for(const s of [-1,1]){
  const curve=(color,pts,d=1)=>sweep(color,pts.map(([x,y,z,r])=>{
   // One soft ear folds forward and rests on the floor.
   if(k===1){
    const flex=Math.max(0,.32-y)
    x+=s*.113*flex
    z+=flex*flex*(s<0?.39:.009)
    y+=s*.052*flex+.057*flex*flex
   }
   return [s*x,y,z,r]
  }),d)
  const paw=(x,y,z,w,h,a,color=fur)=>{dot(color,s*x,y,z,w,h,w,'paw').rotation.z=s*a}
  if(k===0){
   curve(fur,[[.18,.448,-.17,0],[.39,.578,-.142,.181],[.657,.658,-.227,.155],[.849,.71+s*.06,-.294,.074],[.911,.739+s*.074,-.33,0]],.94)
   curve(fur,[[.278,-.217,.088,0],[.411,-.303,.184,.141],[.384,-.386,.367,.142],[.24,-.452,.558,.126],[.176,-.465,.587,0]])
   paw(.239,-.452,.529,.135,.148,-s*.51)
   dot(fur,s*.217,-.751,.105,.187,.195,.229,'foot').rotation.x=.49
  }
  if(k===1){
   curve(fur,[[.271,.392,-.11,0],[.452,.429,-.083,.096],[.64,.254,-.078,.147],[.755,-.073,-.025,.192],[.787,-.396,.071,.216],[.773,-.638,.145,0]],.77)
   curve(accent,[[.787,-.328,.083,0],[.79,-.484,.142,.21],[.781,-.644,.211,.19],[.761,-.761,.273,0]],.75)
   for(const j of [-1,0,1])curve(accent,[[.774+j*.097,-.536,.19,0],[.768+j*.124,-.702,.244,.078],[.736+j*.151,-.845+j*j*.04,.305,.059],[.703+j*.165,-.902+j*j*.031,.326,0]],.91)
   for(let j=0;j<3;j++){
    const x=.748+j*.016,y=-.099-j*.093,z=.125+j*.034+(s<0?.024+j*.008:0)
    curve(accent,[[x-.131,y+.025,z-.026,0],[x-.083,y+.01,z+.003,.027],[x-.01,y,z+.017,.026],[x+.082,y,z+.006,0]],.52)
   }
   curve(fur,[[.22,-.224,0,0],[.392,-.287,.135,.138],[.349,-.358,.277,.133],[.211,-.41+s*.032,s<0?.31:.426,.104],[.18,-.45,s<0?.33:.48,0]])
   paw(.224,-.404+s*.032,s<0?.31:.502,.143,.141,-.79,accent)
   paw(.266,-.688,.205,.186,.2,.93)
   dot(accent,s*.318,-.714,.329,.144,.145,.117)
   for(let j=-1;j<=1;j++){
    paw(.167+j*.013,-.398+s*.032+j*.046,s<0?.419:.608,.02,.035,-1.17,0x433342)
    paw(.32+j*.065,-.649,.431,.029,.044,.12,0x483941)
   }
  }
  if(k===2){
   curve(fur,[[.136,.598,-.165,0],[.252,.699,-.21,.136],[.471,.77,-.276,.102],[.701,.823,-.407,0]],.93)
   const raised=s>0
   const y=raised?.045:-.307,x=raised?.655:.533
   curve(fur,[[.212,-.23,0,0],[.346,-.233,.034,.138],[.521,raised?-.207:-.334,.108,.156],[x,y,.241,.16],[x,y+.102,.241,0]])
   dot(fur,s*x,y,.28,.188,.188,.191)
   for(let j=-1;j<=1;j++){
    dot(fur,s*(x+j*.089),y+.023-j*.012,.416,.065,.099,.064,'paw').rotation.z=.18
   }
   dot(fur,s*(.29+.025*s),-.69,.165,.229,.209,.296,'foot').rotation.x=.39
  }
  if(k===3||k===4){
   const turtle=k===4
   const reach=turtle?.512:.623
   if(!turtle&&s===-1){
    dot(fur,-.662,-.022,.318,.116,.119,.08,'paw')
    for(let j=-1;j<=1;j++)dot(ivory,-.657+j*.057,.044+j*.017,.373,.028,.051,.034,'cat').rotation.z=-.37
    curve(fur,[[.276,-.151,.021,0],[.422,-.18,.114,.143],[.634,-.103,.14,.156],[.759,-.006,.152,.089],[.8,.019,.139,0]])
    for(let j=-1;j<=1;j++)dot(fur,s*(.771+j*.048),.051-j*.064,.195,.048,.088,.052,'cat').rotation.z=-.69-j*.44
   }else{
   curve(fur,[[.297,-.14,.059,0],[.388,-.224,.144,.137],[reach-.049,-.343,.221,.152],[reach,-.419,.27,.104],[reach+.03,-.474,.312,0]],.96)
   for(let j=-1;j<=1;j++)curve(fur,[[reach+j*.047,-.353,.231,0],[reach+j*.059,-.421,.269,.053],[reach+j*.073,-.464+j*.017,.324,.041],[reach+.021+j*.101,-.533+j*.035,.369,0]],.86)
   }
   dot(fur,s*.341,-.596,.122,.218,.222,.254).rotation.z=s*.39
   dot(fur,s*.374,-.715,turtle?.167:.328,.198,.196,.241,'foot').rotation.x=.73
  }
  if(k===2||k===3)for(let j=-1;j<=1;j++){
   const v=k===2
   const x=(v?.29+s*.025:.38)+j*(v?.112:.093)
   const y=v?-.574:-.609,z=(v?.44:.49)-j*j*.028,r=v?.067:.049
   const drift=.015+j*.021
   curve(ivory,[[x,y+.015,z-.084,0],[x,y,z-.017,r],[x+drift,y-.045,z+.056,r*.8],[x+2*drift,y-(v?.117:.095),z+.1,0]],.92)
  }
  if(k===5){
   dot(fur,s*.494,.693,-.012,.239,.289,.195,'cat').rotation.z=-s*.54
   paw(.394,-.403,.123,.155,.237,.42,0xf04856)
   for(const y of [-.322,-.396])dot(ivory,s*(.394-(y+.403)*.42),y,.124,.144,.032,.145).rotation.z=s*.42
   paw(.337,-.467,.368,.156,.179,-.69,ivory)
   dot(fur,s*.227,-.725,.276,.215,.182,.273)
   dot(accent,.384+s*.157,.65-s*.055,.495,.193,.178,.136,'bow').rotation.z=-.32
   dot(0xb11936,.382+s*.132,.65-s*.042,.612,.081,.063,.029)
   dot(0xffcc43,s*.199,-.382,.353,.034)
  }
 }
 if(k===0)sweep(fur,[[.074,-.557,-.14,0],[.407,-.515,-.287,.085],[.716,-.305,-.27,.114],[.977,-.191,-.265,0]])
 if(k===1)dot(fur,0,.743,0,.103,.211,.118,'taper')
 if(k===2)sweep(fur,[[.053,-.321,-.15,0],[.387,-.268,-.298,.124],[.636,-.386,-.344,.081],[.991,-.212,-.35,0]])
 if(k===3){
  sweep(fur,[[.09,-.53,-.18,0],[.44,-.669,-.29,.139],[.821,-.552,-.304,.085],[.956,-.178,-.27,0]])
  for(const [x,y,w,h,a] of [[.934,-.134,.159,.318,-.15],[.814,-.199,.083,.198,.39],[1.046,-.185,.093,.231,-.52]]){
   dot(0xff5021,x,y,-.257,w,h,.122,'taper').rotation.z=a
   dot(0xffdb49,x,y-.052,-.145,w*.74,h*.75,.082,'taper').rotation.z=a
  }
 }
 if(k===4){
  dot(0x955648,0,-.245,-.269,.54,.534,.357)
  dot(ivory,0,-.253,-.187,.567,.561,.182)
  sweep(fur,[[.09,-.566,-.24,0],[.378,-.644,-.266,.118],[.605,-.681,-.249,.143],[.819,-.625,-.253,.19],[.858,-.48,-.244,.127],[.811,-.41,-.233,0]])
  dot(fur,.835,-.485,-.229,.249,.266,.201)
  // A recessed spiral follows the padded tail instead of cutting across it.
  const spiral=Array.from({length:14},(_,j)=>{
   const u=j/13,a=-2.21-u*5.62,r=.917-u*.76
   return [.835+.249*r*Math.cos(a),-.485+.266*r*Math.sin(a),-.229+.201*Math.sqrt(1-r*r),j===0||j===13?0:.009]
  })
  sweep(0x468497,spiral,.84)
 }
 if(k===5){
  dot(accent,.382,.65,.644,.115,.117,.081)
  // Small stuffed apple in the lap, as on the reference artwork.
  dot(0xd82735,0,-.492,.491,.245,.211,.199,'apple')
  dot(0xff8582,-.111,-.426,.666,.022,.049,.013).rotation.z=-.43
  dot(0x6b4432,.014,-.28,.483,.021,.077,.02).rotation.z=-.28
  dot(0x448147,-.057,-.265,.483,.049,.111,.033).rotation.z=1.23
  return
 }
}
