/** Surface response shared by the existing WebGL renderers. No textures or lights are allocated here. */
export const ESTRAN = {
  granite: { roughness: .88, metalness: 0 },
  slate: { roughness: .76, metalness: 0 },
  limewash: { roughness: .97, metalness: 0 },
  timber: { roughness: .76, metalness: 0 },
  paintedTimber: { roughness: .68, metalness: 0 },
  forgedIron: { roughness: .64, metalness: .26 },
  brass: { roughness: .43, metalness: .32 },
  brushedSteel: { roughness: .38, metalness: .44 },
  glazing: { roughness: .28, metalness: 0 },
  frostedGlass: { roughness: .4, metalness: 0 },
  canvas: { roughness: .96, metalness: 0 },
  enamel: { roughness: .52, metalness: .03 },
} as const;
