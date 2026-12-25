/** Cancel a scene gesture without ever committing a placement. A pinch has
 * already discarded any drag preview when its second pointer arrived. */
export function cancelPostHarvestGesture<T extends { previewed: boolean }>(
  pointers: Map<number, T>, pinching: boolean,
): boolean {
  const clearPreview = !pinching && [...pointers.values()].some(touch => touch.previewed);
  pointers.clear();
  return clearPreview;
}
