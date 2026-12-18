export const metre=.98/6.7, gravity=9.81/metre
// Only the enclosure expands. Keep the prize chute, controls and claw at
// their original scale and compute their travel limits from the new walls.
export const widthFactor=1.19,depthFactor=1.25
export const deckY=2.05
// Heights are measured at the centre of the metal trim. Include its
// rounded edge when checking a finger, ear or tail against the panels.
export const originalLip=2.92,lipY=originalLip+.16,frontY=2.73+.14
export const lipTop=lipY+.014,frontTop=frontY+.012
export const frontRail=2.01*depthFactor
export const wallX=3.16*widthFactor,wallZ=2.06*depthFactor
export const hole={x:-wallX+.86,z:wallZ-.92}
export const lipX=hole.x+.82,lipZ=hole.z-.79
export const railX=2.99*widthFactor
export function travel(scale){
 const radius=Math.max(.63,.83*scale)
 return {x:Math.max(-hole.x,Math.min(railX-.45,wallX-radius)),z:Math.max(hole.z,wallZ-radius)}
}
