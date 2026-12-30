import { collectionBySlug, itemsIn } from "./collections";

/**
 * Editorial cards for Explore.
 *
 * The references lean on a Stories rail to make a collecting app feel like a
 * magazine rather than a database, and it works: a set with a sentence of
 * context behind it is a thing worth opening, where a thumbnail with a floor
 * price is a row in a table. Each one borrows artwork from the set it is about.
 */

export interface Story {
  id: string;
  kicker: string;
  title: string;
  standfirst: string;
  collection: string;
  /** Where in the set, for a story about one release of a folded series. */
  expansion?: string;
  /** Picked by index so the image is the set's most striking, not its first. */
  imageIndex: number;
  href: string;
}

export const stories: Story[] = [
  {
    id: "rare-pepe",
    kicker: "In the album",
    title: "Meet the Counterfeit Rares",
    standfirst: "Start with Vapor Pepe and look for the empty pockets in the set. A collector may have the card you need.",
    collection: "counterfeit-rares",
    imageIndex: 0,
    href: "/collection/counterfeit-rares",
  },
  {
    id: "fox-traits",
    kicker: "Field notes",
    title: "What makes a Pixel Fox rare?",
    standfirst: "Compare coats, hats and accessories. Open a trait to see how often it appears across the mint.",
    collection: "pixel-foxes",
    imageIndex: 2,
    href: "/collection/pixel-foxes",
  },
];

export function storyImage(story: Story): string {
  const collection = collectionBySlug.get(story.collection);
  if (!collection) return "";
  // A story about one release wants a picture from that release, not the first
  // thing on the shelf the release was folded into.
  const pool = story.expansion ? itemsIn(story.expansion) : collection.items;
  const item = pool[story.imageIndex] ?? pool[0] ?? collection.items[0];
  return item?.image ?? collection.cover.image;
}
