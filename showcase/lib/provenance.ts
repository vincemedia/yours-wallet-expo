import { getCollection } from "./data/collections";
import { askingPrice, daysAgo, traders } from "./data/market";
import { rng } from "./rng";
import type { Collectible } from "./types";

/**
 * Where a collectible has been.
 *
 * Lifted out of the component that draws it so the printed card can carry the
 * same history. Provenance that disagrees with itself across two surfaces is
 * worse than none: the whole value of a chain of custody is that it is the
 * same chain wherever you read it.
 *
 * Generated per item and stable, so the story does not change between visits.
 */

export interface ProvenanceEvent {
  kind: "mint" | "sale" | "transfer" | "list" | "redeem";
  at: string;
  who?: string;
  price?: number;
}

export function historyFor(item: Collectible, owned: boolean): ProvenanceEvent[] {
  const collection = getCollection(item.collection);
  const r = rng(`prov:${item.id}`);
  const price = askingPrice(item);

  // A chain of custody has to run forwards. Dating each hop independently
  // produced histories where a card changed hands eighteen months before it
  // was minted, so the whole timeline is laid out between two fixed points:
  // the set's release and the last thing that happened to this item.
  const mintAt = Date.parse(`${collection?.released ?? "2025-01-01"}T12:00:00.000Z`);
  const attained =
    owned && item.attained ? Date.parse(`${item.attained}T10:00:00.000Z`) : Date.parse(daysAgo(0));
  const endAt = Math.max(attained, mintAt + 7 * 86_400_000);

  const events: ProvenanceEvent[] = [{ kind: "mint", at: new Date(mintAt).toISOString() }];

  // Hops are placed as fractions of that span and then sorted, which spaces
  // them unevenly — the way a real history is spaced — while keeping the
  // escalating prices in the order they escalate.
  const hops = r.int(0, 3);
  const at = Array.from({ length: hops }, () => r.range(0.08, 0.92)).sort((a, b) => a - b);
  let last = price * r.range(0.18, 0.5);
  for (const fraction of at) {
    last *= r.range(1.05, 1.9);
    events.push({
      kind: "sale",
      at: new Date(mintAt + (endAt - mintAt) * fraction).toISOString(),
      who: r.pick(traders).name,
      price: last,
    });
  }

  if (owned) {
    events.push({
      kind: "sale",
      at: new Date(endAt).toISOString(),
      who: "You",
      price: last * r.range(1.02, 1.4),
    });
  }

  if (item.status === "redeemed") {
    const redeemed = Date.parse(`${item.validThrough ?? "2024-03-18"}T19:40:00.000Z`);
    events.push({
      kind: "redeem",
      at: new Date(Math.max(redeemed, endAt)).toISOString(),
      who: item.venue,
    });
  }

  return events.sort((a, b) => b.at.localeCompare(a.at));
}
