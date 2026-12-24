/** The expected owner is a consistency guard, never a source of authority. */
export const KQ_OBJECTIVE_OWNER_HEADER = "X-Kq-Objective-Owner";
export function kqObjectiveOwnerMatches(request: Request | undefined, verifiedOwner: string) {
  const expected = request?.headers.get(KQ_OBJECTIVE_OWNER_HEADER);
  return expected == null || expected === verifiedOwner;
}
export function kqObjectiveOwnerHeaders(request: Request | undefined, verifiedOwner: string): Record<string,string> {
  return request?.headers.has(KQ_OBJECTIVE_OWNER_HEADER) ? {[KQ_OBJECTIVE_OWNER_HEADER]:verifiedOwner} : {};
}
