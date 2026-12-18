import type {KqBedCompanion} from "@/lib/kq-bed-companions";

const directory="/placard/bed-companions/v1";
const names={
  basil:{seedling:.512,growing:.488,flowering:.495,senescent:.538},
  alyssum:{seedling:.502,growing:.486,flowering:.49,senescent:.512},
  thyme:{seedling:.484,growing:.496,flowering:.494,senescent:.487},
  marigold:{seedling:.496,growing:.504,flowering:.491,senescent:.52},
} as const;

export type KqCompanionSprite={image:HTMLImageElement; anchorX:number; anchorY:number};
type Listener=()=>void;
type Entry={settled:boolean;sprite?:KqCompanionSprite;pending:Set<Listener>};
const entries=new Map<string,Entry>();

export function createKqCompanionSpriteReader(onReady?:Listener) {
  const subscriptions=new Set<Entry>();
  const notify=()=>{onReady?.();};
  let revision=0;
  const invalidate=()=>{revision++;notify();};
  return {
    revision:()=>revision,
    read(p:Pick<KqBedCompanion,"species"|"stage">):KqCompanionSprite|undefined {
      const {species}=p;
      if(typeof Image==="undefined"||species==="white-clover")return;
      const key=`${p.species}-${p.stage}`;
      let entry=entries.get(key);
      if(!entry) {
        const asset:Entry={settled:false,pending:new Set()};
        entry=asset;
        entries.set(key,asset);
        const image=new Image();
        image.decoding="async";
        image.onload=()=>{
          asset.settled=true;
          asset.sprite={image,anchorX:names[species][p.stage],anchorY:1};
          for(const listener of asset.pending)listener();
          asset.pending.clear();
        };
        image.onerror=()=>{asset.settled=true;asset.pending.clear();};
        image.src=`${directory}/${key}.webp`;
      }
      if(!entry.settled&&!subscriptions.has(entry)){
        entry.pending.add(invalidate);
        subscriptions.add(entry);
      }
      return entry.sprite;
    },
    dispose(){
      for(const entry of subscriptions)entry.pending.delete(invalidate);
      subscriptions.clear();
    },
  };
}
