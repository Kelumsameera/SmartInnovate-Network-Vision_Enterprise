import type { Plan, Cable } from "./model";
export class CableGraph {
  private adjacent = new Map<string, { id: string; c: Cable }[]>();
  constructor(p: Plan) {
    for (const d of p.Devices) this.adjacent.set(d.ID, []);
    for (const c of p.Cables) {
      this.adjacent.get(c.From)?.push({ id: c.To, c });
      this.adjacent.get(c.To)?.push({ id: c.From, c });
    }
  }
  trace(from: string, to: string) {
    const seen = new Map<string, { via: string; c: Cable }>(),
      q = [from];
    for (const u of q) {
      if (u === to) break;
      for (const { id, c } of this.adjacent.get(u) ?? [])
        if (id !== from && !seen.has(id)) {
          seen.set(id, { via: u, c });
          q.push(id);
        }
    }
    const hops: { from: string; to: string; c: Cable }[] = [];
    for (let v = to; seen.has(v);) {
      const { via, c } = seen.get(v)!;
      hops.push({ from: via, to: v, c });
      v = via;
    }
    return hops.reverse();
  }
}
/** Hop distance from the root. Unreachable nodes share one level at the end. */
export function levels(
  nodes: { id: string }[],
  links: { from: string; to: string }[],
  root: string,
) {
  const adjacent = new Map<string, string[]>(nodes.map((n) => [n.id, []]));
  for (const l of links) {
    adjacent.get(l.from)?.push(l.to);
    adjacent.get(l.to)?.push(l.from);
  }
  const depth = new Map<string, number>(),
    start = adjacent.has(root) ? root : nodes[0]?.id;
  if (start === undefined) return depth;
  depth.set(start, 0);
  let last = 0;
  for (const [id, d] of depth)
    for (const n of adjacent.get(id) ?? [])
      if (!depth.has(n)) depth.set(n, (last = d + 1));
  for (const n of nodes) if (!depth.has(n.id)) depth.set(n.id, last + 1);
  return depth;
}
