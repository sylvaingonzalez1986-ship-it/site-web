import {test} from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {contrastRatio,paintedTextContrast} from './kq-rendered-contrast.mjs';
const png=async (foreground,background=foreground)=>sharp(Buffer.from(Array.from({length:100},(_,i)=>i<20?foreground:background).flat()),{raw:{width:10,height:10,channels:3}}).png().toBuffer();
test('standard contrast ratio of black/white is 21:1',()=>assert.equal(contrastRatio([0,0,0],[255,255,255]),21));
test('rendered cream text on cream fails, real teal face passes',async()=>{const cream=[255,244,216],teal=[7,89,79];assert.ok((await paintedTextContrast(await png([255,245,220],cream),await png(cream))).ratio<1.1);assert.ok((await paintedTextContrast(await png(cream,teal),await png(teal))).ratio>=4.5);});
test('missing or invisible glyphs are a failure rather than a pass',async()=>{const paper=await png([255,244,216]);assert.deepEqual(await paintedTextContrast(paper,paper),{ratio:0,changedPixels:0});});
