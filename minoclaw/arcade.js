// Paint the out-of-focus aisle once, outside the WebGL render loop.
export function arcade(host){
 const canvas=document.createElement('canvas')
 canvas.width=1440;canvas.height=900
 const c=canvas.getContext('2d')
 function panel(x,y,w,h,color){
  c.fillStyle=color;c.fillRect(x,y,w,h)
 }
 panel(0,0,1440,900,'#0a111c')
 for(let i=0;i<6;i++){
  const x=-160+i*320
  const light=['#ffa1a6','#78dbff','#eee0be','#73e4fc'][i%4]
  panel(x,90,310,616,'#555868')
  panel(x+10,105,290,68,'#19202b')
  panel(x+20,182,270,296,'#233340')
  panel(x+10,520,290,172,'#242633')
  panel(x+40,565,146,93,'#080b15')
  panel(x+198,548,62,50,'#73788a')
  panel(x+18,488,244,28,'#c3bbbd')
  panel(x+65,446,9,43,'#191626')
  panel(x+56,438,26,23,'#d02a36')
  for(let j=0;j<20;j++){
   const px=x+48+j%5*52,py=325+Math.floor(j/5)*41+19*Math.sin(3.2*j+i)
   c.fillStyle=['#fdd184','#bbd7de','#e3c3c7','#c4aadb','#f1e9d6'][(j*3+i)%5]
   c.beginPath();c.arc(px,py,33,0,Math.PI*2);c.fill()
  }
  c.shadowColor=light;c.shadowBlur=22
  for(const dx of [7,294])panel(x+dx,162,8,327,light)
  panel(x+19,183,270,10,'#fff')
  panel(x+43,120,192,25,light)
  panel(x+208,567,41,5,light)
  c.shadowBlur=0
  const reflection=c.createLinearGradient(0,710,0,900)
  reflection.addColorStop(0,light+'80');reflection.addColorStop(1,light+'00')
  panel(x,710,24,190,reflection)
  panel(x+38,720,210,180,reflection)
 }
 canvas.style.cssText='width:100%;height:100%;object-fit:cover;filter:blur(8px);opacity:.46;mask-image:linear-gradient(transparent 2%,#000 23%,#000 60%,transparent 97%)'
 host.append(canvas)
}
