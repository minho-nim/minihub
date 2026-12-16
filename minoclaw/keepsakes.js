// Centres, padded radii and relative weight of the sewn-on pieces.
// Shared by the rendered pattern and the claw's contact model.
/** @type {Array<[string,number,number,number,number,number]>} */
export const keepsakes=[
 ['berry',0,-.51,.525,.23,.042],
 ['carrot',.025,-.466,.43,.195,.037],
 ['scarf',0,-.166,.355,.135,.024],
 ['star',-.761,.177,.259,.207,.032],
 ['satchel',.18,-.475,.525,.206,.049],
 ['apple',0,-.492,.491,.219,.046],
 ['berry',0,-.53,.495,.218,.041],
 ['ball',0,-.47,.518,.243,.051],
 ['heart',0,-.555,.535,.22,.036]
]
export function keepsake(k,dot,sweep){
 const [style,x,y,z,r]=keepsakes[k]
 const d=(color,u,v,w,a,b=a,c=a,shape='plain')=>dot(color,x+r*u,y+r*v,z+r*w,r*a,r*b,r*c,shape)
 const cream=0xfff4da,green=0x699546
 if(style==='berry'){
  d(0xe72c44,0,0,0,1,1,.78,'berry')
  for(const s of [-1,1]){
   d(green,s*.36,.792,.25,.24,.477,.13,'cat').rotation.z=s*1.05
   d(0x8fbd4b,s*.13,.733,.523,.16,.37,.098,'cat').rotation.z=s*.4
  }
  for(const v of [-.51,-.08,.33])for(const u of (v===-.08?[-.54,0,.54]:[-.27,.27])){
   const f=1+.29*v
   d(0xffdf92,u,v,.78*f*Math.sqrt(1-v*v-(u/f)**2),.041,.084,.03).rotation.z=-u*.26
  }
 }else if(style==='carrot'){
  d(0xff8731,0,0,0,.89,1.46,.76,'berry').rotation.z=-.41
  for(const [i,a] of [-.32,-.89,.16].entries())
   d(i===0?green:0x9cbb4b,.43-.38*Math.sin(a),1.31,.12,.218,.531,.19,'paw').rotation.z=a
  for(const [v,u,w] of [[.32,-.18,.755],[-.08,.29,.68],[-.49,-.37,.57]])
   d(0xc46123,u,v,w,.214,.029,.027).rotation.z=-.39
 }else if(style==='scarf'){
  const red=0xd9353c
  sweep(red,[[-.398,-.065,-.06,0],[-.36,-.085,.174,.083],[0,-.167,.342,.107],[.353,-.113,.213,.086],[.41,-.08,-.027,0]])
  for(const s of [-1,1])sweep(red,[[-.298,-.126,.232,0],[-.484,.088*s-.12,.147,.115],[-.645,.157*s-.117,.024,.092],[-.767,.2*s-.086,-.074,0]],.65)
  dot(0xf04c3e,-.347,-.13,.238,.123,.108,.126)
  dot(0xffd467,0,-.183,.444,.056,.056,.021)
 }else if(style==='star'){
  d(0xffc33b,0,0,0,1.08,1.08,.623,'star').rotation.z=.19
  d(0xffeca1,0,0,.61,.12,.12,.035)
 }else if(style==='satchel'){
  const blue=0x2788ac
  sweep(blue,[[-.43,-.026,.1,0],[-.35,-.105,.327,.049],[-.21,-.191,.457,.051],[.096,-.375,.539,.053],[.192,-.463,.53,0]],.46)
  d(blue,0,0,0,1.13,.82,.51,'pouch')
  d(0x6bcadd,0,.27,.38,1.09,.53,.244,'pouch')
  d(cream,0,.035,.625,.22,.22,.063)
  d(0xe7952d,0,.035,.689,.106,.106,.046)
 }else if(style==='ball'){
  d(0xfffefa,0,0,0,1)
  const navy=0x24314c
  d(navy,0,0,.96,.326,.326,.072,'patch')
  for(let i=0;i<5;i++){
   const a=i*Math.PI*.4,u=Math.sin(a),v=Math.cos(a)
   const patch=d(navy,u*.816,v*.816,.548,.307,.307,.069,'patch')
   patch.rotation.order='ZXY';patch.rotation.set(-.98,0,-a)
   d(navy,.49*u,.49*v,.84,.022,.254,.024).rotation.set(-.52,0,-a,'ZXY')
  }
 }else if(style==='heart'){
  d(0xb13778,0,0,0,1.18,1,.76,'heart')
  for(const s of [-1,1])d(0xffb3cd,s*.175,.04,.762,.205,.134,.069,'bow').rotation.z=s*.18
  d(0xffdc89,0,.04,.842,.093)
 }
}
