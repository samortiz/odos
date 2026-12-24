// The maps of the island for sale: each shows some of the outdoor maps on the player's own (the book's Map)
// once it is read. Every outdoor map is on one of them (tools/census.ts checks). rpg.ts makes the items,
// `map_<id>`; who sells them is in the people's shops. Prices are in copper.

export interface ChartDef {
  name: string;
  /** The outdoor maps it shows, by id. */
  maps: string[];
  price: number;
  text: string;
}

export const CHARTS: Record<string, ChartDef> = {
  vale: {
    name: "Map of Ashford Vale", price: 30, maps: ["vale_01", "vale_02", "vale_03", "grey_lake", "pine_marsh"],
    text: "Millbrook and its mill, the Old Road, the pines and the marsh, drawn by somebody who had plainly walked it, and got his feet wet.",
  },
  wend: {
    name: "Map of the Wend", price: 45, maps: ["ashford", "wend_valley", "wend_lake", "sallows"],
    text: "Ashford and its bridge, and the river from the lake to the willow beds. The toll-house is drawn larger than the church.",
  },
  eastwold: {
    name: "Map of the Eastwold", price: 45, maps: ["eastwold_south", "eastwold_east", "eastwold_north"],
    text: "Rolling country with not much written on it. A shepherd has added the names of the hills, and of two dogs.",
  },
  fen: {
    name: "Map of Rushmere Fen", price: 45, maps: ["rushmere_fen_east", "rushmere_fen_west"],
    text: "Mostly water. The dry ways are pricked in red ink, with a note that they may have moved.",
  },
  hillcrest: {
    name: "Map of the Hillcrest Downs", price: 60, maps: ["hillcrest", "hillcrest_coast", "hillcrest_downs_north", "hillcrest_downs_west", "hollin_wood", "north_coast"],
    text: "The town on its hill, the downs behind it, and the North Road through Hollin Wood to the sea.",
  },
  gullhaven: {
    name: "Map of the Gullhaven Coast", price: 60, maps: ["gullhaven", "gullhaven_downs_east", "gullhaven_downs_north", "gullhaven_downs_south", "gullhaven_downs_west", "gull_point", "east_coast"],
    text: "A seaman's map: every rock on the shore has its name, and the land behind is where the water stops.",
  },
  saltwood: {
    name: "Map of the Saltwood", price: 60, maps: ["saltwood", "saltwood_coast", "saltwood_east", "saltwood_south", "saltwood_west"],
    text: "The great pinewood and the shore about it. The charcoal burners' rides are marked, and the deep part is only hatched.",
  },
  aldermouth: {
    name: "Map of Aldermouth", price: 75, maps: ["aldermouth", "aldermouth_fields_east", "aldermouth_fields_north", "aldermouth_fields_west", "wealds"],
    text: "The city, its quays and its fields, in a clerk's fine hand, with a wind blowing out of each corner.",
  },
  fells: {
    name: "Map of the High Fells", price: 120, maps: ["greyfells", "greyfells_coast", "greyfells_east", "greyspine", "greyspine_north", "crowns", "crowns_east"],
    text: "The Greyfells, the Greyspine and the Crowns, from the last survey the miners made. Somebody has inked a small dragon in the margin, and somebody else has written: not a joke.",
  },
};
