/** Colour grade for the cutaway only. Values are game indices, not physical
 * moisture percentages. Never pass a mean or a synthetic horizontal pocket
 * as a measured three-layer reading. No effect on the simulation. */
export function kqBedSoilTintStops(profile: readonly number[] | null | undefined) {
 if(!profile || profile.length!==3 || !profile.every(n=>Number.isFinite(n)&&n>=0&&n<=100))return [];
 const color=(n:number)=>{
  const delta=(n-50)/50;
  const opacity=Math.abs(delta)*(delta<0?.46:.40);
  return delta<0?`rgba(201,157,99,${opacity.toFixed(3)})`:`rgba(23,39,34,${opacity.toFixed(3)})`;
 };
 const colors=profile.map(color);
 return [
  {at:0,color:colors[0]},
  {at:1/6,color:colors[0]},
  {at:1/2,color:colors[1]},
  {at:5/6,color:colors[2]},
  {at:1,color:colors[2]},
 ];
}

/** Grade only already-rendered soil pixels so the sky, roots, creatures and
 * actual flow indicators remain untouched. The transition is continuous
 * between measured layer centres and constant across the width. */
export function paintKqBedSoilTone(ctx:CanvasRenderingContext2D,profile:readonly number[]|null|undefined){
 const stops=kqBedSoilTintStops(profile);
 if(!stops.length)return;
 const gradient=ctx.createLinearGradient(0,125,0,520);
 for(const stop of stops)gradient.addColorStop(stop.at,stop.color);
 ctx.save();
 ctx.globalCompositeOperation="source-atop";
 ctx.fillStyle=gradient;
 ctx.fillRect(0,125,1000,395);
 ctx.restore();
}
