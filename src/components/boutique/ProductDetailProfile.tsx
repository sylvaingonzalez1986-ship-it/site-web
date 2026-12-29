/** Keep the editor's exact words; only shorten the opening for phone layouts. */
export function productProfilePreview(description: string): { preview: string; expanded: boolean } {
  const text=description.trim();
  if(text.length<=150)return {preview:text,expanded:false};
  const sentence=text.match(/^.*?[.!?](?=\s|$)/u)?.[0];
  if(sentence && sentence.length>=45 && sentence.length<=180)return {preview:sentence,expanded:sentence.length<text.length};
  const prefix=text.slice(0,160).replace(/\s+\S*$/u, "");
  return {preview:`${prefix || text.slice(0,160)}…`,expanded:true};
}
