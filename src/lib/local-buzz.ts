import { distanceMiles, formatDistance } from "@/lib/geo";
import type { LocalBuzzPost, SearchLocation } from "@/lib/types";

/** Site area default when the visitor has no Where set (UK-wide listing). */
export const LOCAL_BUZZ_ORIGIN: SearchLocation = {
  label: "Wymondham, Norfolk",
  lat: 52.5703,
  lng: 1.1157,
  kind: "town",
};

export const localBuzzPosts: LocalBuzzPost[] = [
  {
    id: "buzz-cumbria-flood-whatsapp",
    title: "Cumbria neighbours organise flood help on WhatsApp",
    placeLabel: "Cumbria",
    lat: 54.8951,
    lng: -2.9382,
    blurb:
      "When floodwater rose again, neighbours spun up WhatsApp groups and car runs to get food, wellies and cleaning kit to the houses that needed it. Ordinary people turned a scary night into a practical local drive.",
    sourceUrl: "https://www.bbc.com/news/articles/c4g3j5m34m1o",
    sourceLabel: "BBC News",
  },
  {
    id: "buzz-nottingham-aggie",
    title: "Aggie the dog’s selfie trail cheers Nottingham",
    placeLabel: "Nottingham",
    lat: 52.9548,
    lng: -1.1581,
    blurb:
      "A much-loved dog called Aggie has become a walking mood-lifter as strangers stop for selfies on her regular routes. Locals say the little encounters are a bright spot in the everyday streetscape.",
    sourceUrl: "https://www.bbc.com/news/articles/c04vlgx60zpo",
    sourceLabel: "BBC News",
  },
  {
    id: "buzz-london-tube-notes",
    title: "Kindness notes ride the London Tube",
    placeLabel: "London",
    lat: 51.5074,
    lng: -0.1278,
    blurb:
      "Commuters have been leaving short kindness notes on the Underground for whoever finds them next. Tiny messages, big lift — a reminder that strangers can look after each other on a packed carriage.",
    sourceUrl: "https://www.bbc.com/news/articles/cr46zv46g6do",
    sourceLabel: "BBC News",
  },
  {
    id: "buzz-march-free-gardens",
    title: "March opens free gardens for neighbours",
    placeLabel: "March, Cambridgeshire",
    lat: 52.5513,
    lng: 0.088,
    blurb:
      "In March, Cambridgeshire, people are opening garden gates so neighbours can share plots, seedlings and a quiet sit-down outdoors. It’s a simple free offer that turns spare green space into community care.",
    sourceUrl: "https://www.bbc.co.uk/news/articles/cn4d45l0dkeo",
    sourceLabel: "BBC News",
  },
  {
    id: "buzz-matlock-band-aid",
    title: "Matlock’s Band Aid parody raises local smiles",
    placeLabel: "Matlock, Derbyshire",
    lat: 53.1384,
    lng: -1.5558,
    blurb:
      "Matlock locals put together a warm-hearted Band Aid parody that sent the town into cheerful song. The spoof raised spirits — and showed how humour can pull a community together.",
    sourceUrl: "https://www.bbc.com/news/articles/cwygkv1xlvwo",
    sourceLabel: "BBC News",
  },
  {
    id: "buzz-thringstone-nita",
    title: "Nita Pearson’s litter-picks lift Thringstone",
    placeLabel: "Thringstone, Leicestershire",
    lat: 52.752,
    lng: -1.367,
    blurb:
      "Nita Pearson and her community group keep picking litter so their Leicestershire village stays a place people are proud of. Quiet persistence, week after week, is making Thringstone feel cared for.",
    sourceUrl:
      "https://www.leicestermercury.co.uk/news/local-news/woman-community-group-village-better-11248243",
    sourceLabel: "Leicester Mercury",
  },
  {
    id: "buzz-bury-robert-green",
    title: "Robert Green’s Drop In hailed in Bury St Edmunds",
    placeLabel: "Bury St Edmunds, Suffolk",
    lat: 52.2426,
    lng: 0.713,
    blurb:
      "Former Baptist minister Robert Green has been hailed a local hero after a decade of Drop In welcome in Bury St Edmunds. His steady open door has given people company, help and a place to belong.",
    sourceUrl:
      "https://www.suffolknews.co.uk/bury-st-edmunds/news/former-baptist-minister-hailed-local-hero-after-decade-of-9488590/",
    sourceLabel: "Suffolk News",
  },
];

export type LocalBuzzPostWithDistance = LocalBuzzPost & {
  distanceMiles: number;
  distanceLabel: string;
};

export function sortLocalBuzzNearest(
  posts: LocalBuzzPost[],
  where: SearchLocation | null | undefined,
): LocalBuzzPostWithDistance[] {
  const origin = where ?? LOCAL_BUZZ_ORIGIN;
  return posts
    .map((post) => {
      const miles = distanceMiles(origin, { lat: post.lat, lng: post.lng });
      return {
        ...post,
        distanceMiles: miles,
        distanceLabel: formatDistance(miles),
      };
    })
    .sort((a, b) => a.distanceMiles - b.distanceMiles);
}
