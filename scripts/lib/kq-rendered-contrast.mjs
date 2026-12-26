import sharp from 'sharp';

const luminance = rgb => rgb.slice(0,3).map(v => v/255).map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
export function contrastRatio(a,b) { const [lo,hi]=[luminance(a),luminance(b)].sort((a,b)=>a-b); return (hi+.05)/(lo+.05); }

/** Compare identical rendered crops with only the label made invisible.
 * Uses the 90th percentile of changed glyph pixels, excluding anti-aliasing tails.
 * This catches actual painted SVG/background/opacity/filter interaction; not an
 * exhaustive WCAG validator for gradients, mixed color text or all accessibility. */
export async function paintedTextContrast(visible, hidden) {
  const decode=async png=>sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const [a,b]=await Promise.all([decode(visible),decode(hidden)]);
  if(a.info.width!==b.info.width||a.info.height!==b.info.height||a.info.channels!==3||b.info.channels!==3) throw Error('Crops de contraste incompatibles');
  const ratios=[];
  for(let i=0;i<a.data.length;i+=3){
    const fg=[...a.data.subarray(i,i+3)],bg=[...b.data.subarray(i,i+3)];
    if(fg.some((v,j)=>Math.abs(v-bg[j])>=2))ratios.push(contrastRatio(fg,bg));
  }
  ratios.sort((a,b)=>a-b);
  return {ratio:ratios.length>=12?Number(ratios[Math.floor((ratios.length-1)*.9)].toFixed(2)):0,changedPixels:ratios.length};
}
