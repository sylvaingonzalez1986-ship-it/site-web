"use client";
import { useEffect, useRef, useState } from "react";
import type { ClubCulture } from "@/lib/account-club";
import atlas from "../../../scripts/fixtures/kq-four-study/atlas.png";
import { createPlantArt } from "../placard/kq-plant-art";
import { natural } from "../placard/kq-plant-habit";
import { branches } from "../placard/kq-four-study";
import { loadFlowerArt } from "../placard/kq-plant-spikes";
import styles from "./ProfilePanel.module.css";

export function ClubPlantPreview({ culture }: { culture: ClubCulture }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const drawing = culture.drawing;
    if (!drawing) return;
    let cancelled = false;
    const load = natural(drawing.study) ? Promise.resolve(undefined) : new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = atlas.src;
    });
    void Promise.all([load, loadFlowerArt()]).then(([source, flowers]) => {
      if (cancelled || !ref.current) return;
      const ctx = ref.current.getContext("2d");
      if (!ctx) throw Error("Canvas unavailable");
      const list = branches(drawing.study);
      const points = list.flatMap(b => [b.j, b.tip, b.extent, ...b.leaves.flatMap(l => l.pose?.mask ?? [l.p])]);
      const k = Math.min(1.3, ...points.flatMap(([x,y]) => [530/(Math.abs(x-360)+74),710/Math.max(1,579-y+74)]));
      ctx.clearRect(0,0,1080,720);
      ctx.save(); ctx.translate(540,720); ctx.scale(k,k); ctx.translate(-360,-579);
      createPlantArt(source, flowers).draw(ctx, drawing.study, list, "", "", drawing.pattern);
      ctx.restore();
      // Crop only the transparent margin. The persisted silhouette is unchanged.
      const pixels=ctx.getImageData(0,0,1080,720);
      let minX=1080,minY=720,maxX=-1,maxY=-1;
      for(let y=0;y<720;y++) for(let x=0;x<1080;x++) if(pixels.data[(y*1080+x)*4+3]>16){
        minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
      }
      if(maxX<minX || maxY<minY) throw Error("No saved silhouette");
      const crop=document.createElement("canvas");
      crop.width=maxX-minX+1;crop.height=maxY-minY+1;
      const brush=crop.getContext("2d");if(!brush)throw Error("Canvas unavailable");
      brush.drawImage(ref.current,minX,minY,crop.width,crop.height,0,0,crop.width,crop.height);
      ctx.clearRect(0,0,1080,720);
      const scale=Math.min(960/crop.width,630/crop.height);
      ctx.drawImage(crop,(1080-crop.width*scale)/2,680-crop.height*scale,crop.width*scale,crop.height*scale);
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [culture]);
  if (!culture.drawing || failed) return <span className={styles.clubPlantFallback}>Aperçu visuel indisponible</span>;
  return <canvas ref={ref} width={1080} height={720} className={styles.clubPlant} role="img" aria-label="Illustration du dernier état enregistré de ta plante" />;
}
