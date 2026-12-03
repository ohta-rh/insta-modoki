/** The key that makes a conversation unique per pair: the two user ids, the smaller first, joined by ':'. */
export function pairKey(a: string, b: string): string {
  return a < b ? `${a}:${b}` : `${b}:${a}`;
}
