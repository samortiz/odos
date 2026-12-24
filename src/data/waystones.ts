// The rock rings, and the waystone that leads to each (rings.ts). Where a ring stands is in its map
// (`[[ring]]`, docs/maps.md); each waystone's quest is in quests.ts.

export interface RockRing {
  /** The town it is near, as the player is asked where to go. */
  name: string;
  /** Where it lies: "west of Millbrook". */
  where: string;
  /** The waystone that leads here (items.ts). */
  stone: string;
  map: string;
  /** The ring's name in its map: its spot, the middle. */
  ring: string;
}

export const ROCK_RINGS: RockRing[] = [
  { name: "Millbrook", where: "west of Millbrook", stone: "millbrook_waystone", map: "vale_03", ring: "millbrook_ring" },
  { name: "Ashford", where: "east of Ashford, under the Eastwold", stone: "ashford_waystone", map: "eastwold_south", ring: "ashford_ring" },
  { name: "Hillcrest", where: "north of Hillcrest, on the downs", stone: "hillcrest_waystone", map: "hillcrest_downs_west", ring: "hillcrest_ring" },
  { name: "Gullhaven", where: "north-east of Gullhaven, on the downs", stone: "gullhaven_waystone", map: "gullhaven_downs_south", ring: "gullhaven_ring" },
  { name: "Aldermouth", where: "south of Aldermouth, in the Wealds", stone: "aldermouth_waystone", map: "aldermouth", ring: "aldermouth_ring" },
];
