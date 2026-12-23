// Everyone the player can talk to. A map names a person on its spawn (`person = "aldous"`,
// count 1); townsfolk spawned without one get a nameless kind's conversation (townsfolk.ts),
// remembered by map, spawn and place in the group.

import { SPELLS } from "../data/spells";
import { train, workerDef } from "../hiring";
import { ARMED } from "../data/company";
import { cannotCast } from "../magic";
import { type SheetKey } from "../defs";
import { DEFS } from "../data/creatures";
import { DEFAULT_TASTE, giftMatchKnown, reaction } from "../gifts";
import { QUESTS } from "../data/quests";
import { Hero, ITEMS } from "../rpg";
import { noteWares } from "../market";
import { type PersonDef, checkConversation } from "../talk";
import { type Stop, stopsOf } from "../schedule";
import { type Stranger, checkStrangers, sampleStrangers, strangerDef, strangerOf, strangersNow } from "../strangers";
import { dayGiven } from "../company/days";
import { townsfolk } from "./townsfolk";
import { offerWork } from "./work";
// Millbrook (src/people/millbrook/): the village, its lake and the Pines beyond.
import { ailith } from "./millbrook/ailith";
import { aldous } from "./millbrook/aldous";
import { annot } from "./millbrook/annot";
import { bram } from "./millbrook/bram";
import { edwin } from "./millbrook/edwin";
import { gilbert } from "./millbrook/gilbert";
import { godric } from "./millbrook/godric";
import { hedda } from "./millbrook/hedda";
import { hob } from "./millbrook/hob";
import { kit } from "./millbrook/kit";
import { maud } from "./millbrook/maud";
import { osric } from "./millbrook/osric";
import { rafe } from "./millbrook/rafe";
import { tom } from "./millbrook/tom";
import { wystan } from "./millbrook/wystan";
// Hillcrest (src/people/hillcrest/): every household in the town.
import { swithun } from "./hillcrest/swithun";
import { elfleda } from "./hillcrest/elfleda";
import { alric } from "./hillcrest/alric";
import { rowena } from "./hillcrest/rowena";
import { odo } from "./hillcrest/odo";
import { baldric } from "./hillcrest/baldric";
import { hawise } from "./hillcrest/hawise";
import { tancred } from "./hillcrest/tancred";
import { jory } from "./hillcrest/jory";
import { wulfrun } from "./hillcrest/wulfrun";
import { eadric } from "./hillcrest/eadric";
import { gisela } from "./hillcrest/gisela";
import { oswin } from "./hillcrest/oswin";
import { roger } from "./hillcrest/roger";
import { avice } from "./hillcrest/avice";
import { hal } from "./hillcrest/hal";
import { bennet } from "./hillcrest/bennet";
import { joan } from "./hillcrest/joan";
import { ranulf } from "./hillcrest/ranulf";
import { emma } from "./hillcrest/emma";
import { edric } from "./hillcrest/edric";
import { lambert } from "./hillcrest/lambert";
import { cuthred } from "./hillcrest/cuthred";
import { alys } from "./hillcrest/alys";
import { nell } from "./hillcrest/nell";
import { ailward } from "./hillcrest/ailward";
import { elgiva } from "./hillcrest/elgiva";
import { leofwine } from "./hillcrest/leofwine";
import { gunhild } from "./hillcrest/gunhild";
import { ivo } from "./hillcrest/ivo";
import { merewyn } from "./hillcrest/merewyn";
import { lucy } from "./hillcrest/lucy";
import { wybert } from "./hillcrest/wybert";
import { tilda } from "./hillcrest/tilda";
import { gamel } from "./hillcrest/gamel";
// Aldermouth (src/people/aldermouth/): every household in the city and its fields.
import { aelfgifu } from "./aldermouth/aelfgifu";
import { aelred } from "./aldermouth/aelred";
import { aethelstan } from "./aldermouth/aethelstan";
import { agnes } from "./aldermouth/agnes";
import { aldwin } from "./aldermouth/aldwin";
import { alice } from "./aldermouth/alice";
import { amice } from "./aldermouth/amice";
import { ansel } from "./aldermouth/ansel";
import { avelina } from "./aldermouth/avelina";
import { aylmer } from "./aldermouth/aylmer";
import { bartholomew } from "./aldermouth/bartholomew";
import { beatrix } from "./aldermouth/beatrix";
import { benedict } from "./aldermouth/benedict";
import { bertrade } from "./aldermouth/bertrade";
import { cecilia } from "./aldermouth/cecilia";
import { cerdic } from "./aldermouth/cerdic";
import { clarice } from "./aldermouth/clarice";
import { dodda } from "./aldermouth/dodda";
import { drogo } from "./aldermouth/drogo";
import { edda } from "./aldermouth/edda";
import { emmeline } from "./aldermouth/emmeline";
import { ermengarde } from "./aldermouth/ermengarde";
import { eustace } from "./aldermouth/eustace";
import { fulk } from "./aldermouth/fulk";
import { gerard } from "./aldermouth/gerard";
import { gervase } from "./aldermouth/gervase";
import { godgifu } from "./aldermouth/godgifu";
import { hamon } from "./aldermouth/hamon";
import { herbert } from "./aldermouth/herbert";
import { herlewin } from "./aldermouth/herlewin";
import { hildegard } from "./aldermouth/hildegard";
import { hubert } from "./aldermouth/hubert";
import { hugo } from "./aldermouth/hugo";
import { ida } from "./aldermouth/ida";
import { isabel } from "./aldermouth/isabel";
import { jocelyn } from "./aldermouth/jocelyn";
import { jordan } from "./aldermouth/jordan";
import { juetta } from "./aldermouth/juetta";
import { leofgar } from "./aldermouth/leofgar";
import { margery } from "./aldermouth/margery";
import { mariot } from "./aldermouth/mariot";
import { muriel } from "./aldermouth/muriel";
import { orabel } from "./aldermouth/orabel";
import { osgod } from "./aldermouth/osgod";
import { peter } from "./aldermouth/peter";
import { petronel } from "./aldermouth/petronel";
import { rainald } from "./aldermouth/rainald";
import { robin } from "./aldermouth/robin";
import { rohese } from "./aldermouth/rohese";
import { roland } from "./aldermouth/roland";
import { sibyl } from "./aldermouth/sibyl";
import { simon } from "./aldermouth/simon";
import { sweyn } from "./aldermouth/sweyn";
import { tostig } from "./aldermouth/tostig";
import { wace } from "./aldermouth/wace";
import { walter } from "./aldermouth/walter";
import { warin } from "./aldermouth/warin";
import { wido } from "./aldermouth/wido";
import { wulfwynn } from "./aldermouth/wulfwynn";
import { wymar } from "./aldermouth/wymar";
// Gullhaven (src/people/gullhaven/): every household in the village.
import { ragna } from "./gullhaven/ragna";
import { haldor } from "./gullhaven/haldor";
import { osmund } from "./gullhaven/osmund";
import { ysolde } from "./gullhaven/ysolde";
import { ulf } from "./gullhaven/ulf";
import { thora } from "./gullhaven/thora";
import { ketil } from "./gullhaven/ketil";
import { agatha } from "./gullhaven/agatha";
import { godfrey } from "./gullhaven/godfrey";
import { lettice } from "./gullhaven/lettice";
import { aelfwine } from "./gullhaven/aelfwine";
import { bryce } from "./gullhaven/bryce";
import { matilda } from "./gullhaven/matilda";
import { wilfred } from "./gullhaven/wilfred";
import { rose } from "./gullhaven/rose";
import { hugh } from "./gullhaven/hugh";
// Ashford (src/people/ashford/): every household in the town.
import { leofric } from "./ashford/leofric";
import { edith } from "./ashford/edith";
import { wenna } from "./ashford/wenna";
import { ealdred } from "./ashford/ealdred";
import { aldith } from "./ashford/aldith";
import { thurstan } from "./ashford/thurstan";
import { cuthbert } from "./ashford/cuthbert";
import { mildred } from "./ashford/mildred";
import { ivetta } from "./ashford/ivetta";
import { elfric } from "./ashford/elfric";
import { godwin } from "./ashford/godwin";
import { juliana } from "./ashford/juliana";
import { sigeric } from "./ashford/sigeric";
import { ralf } from "./ashford/ralf";
import { hamo } from "./ashford/hamo";
import { cecily } from "./ashford/cecily";
import { piers } from "./ashford/piers";
import { gytha } from "./ashford/gytha";
import { alnoth } from "./ashford/alnoth";
import { oswy } from "./ashford/oswy";
import { wulfstan } from "./ashford/wulfstan";
import { hilda } from "./ashford/hilda";
import { brand } from "./ashford/brand";
import { sabine } from "./ashford/sabine";
import { elinor } from "./ashford/elinor";
import { cola } from "./ashford/cola";
import { ebba } from "./ashford/ebba";
import { tobin } from "./ashford/tobin";
import { leof } from "./ashford/leof";
import { ordric } from "./ashford/ordric";
import { wynn } from "./ashford/wynn";
import { dunstan } from "./ashford/dunstan";
import { hereward } from "./ashford/hereward";
import { edwy } from "./ashford/edwy";
// The country between (src/people/country/): lone dwellings, the Holly Bush, and travellers.
import { aediva } from "./country/aediva";
import { cuthwin } from "./country/cuthwin";
import { cynric } from "./country/cynric";
import { dudda } from "./country/dudda";
import { hick } from "./country/hick";
import { huna } from "./country/huna";
import { leofrun } from "./country/leofrun";
import { mildrith } from "./country/mildrith";
import { tibbe } from "./country/tibbe";
import { wenlock } from "./country/wenlock";
import { wigmund } from "./country/wigmund";
import { wynflaed } from "./country/wynflaed";

/** Everyone in each town, for their shops' prices (noteWares): no one pays more for a thing than
 *  another shop in the same town would ask a friend for it, but towns price things differently,
 *  so goods carried from one to another can turn a profit. */
export const TOWNSFOLK: Record<string, Record<string, PersonDef>> = {
  millbrook: { aldous, osric, kit, maud, hedda, bram, hob, annot, wystan, gilbert, tom, rafe, edwin, godric, ailith },
  ashford: { leofric, edith, wenna, ealdred, aldith, thurstan, cuthbert, mildred, ivetta, elfric, godwin, juliana, sigeric, ralf, hamo, cecily, piers, gytha, alnoth, oswy, wulfstan, hilda, brand, sabine, elinor, cola, ebba, tobin, leof, ordric, wynn, dunstan, hereward, edwy },
  gullhaven: { ragna, haldor, osmund, ysolde, ulf, thora, ketil, agatha, godfrey, lettice, aelfwine, bryce, matilda, wilfred, rose, hugh },
  hillcrest: { swithun, elfleda, alric, rowena, odo, baldric, hawise, tancred, jory, wulfrun, eadric, gisela, oswin, roger, avice, hal, bennet, joan, ranulf, emma, edric, lambert, cuthred, alys, nell, ailward, elgiva, leofwine, gunhild, ivo, merewyn, lucy, wybert, tilda, gamel },
  aldermouth: { aelfgifu, aelred, aethelstan, agnes, aldwin, alice, amice, ansel, avelina, aylmer, bartholomew, beatrix, benedict, bertrade, cecilia, cerdic, clarice, dodda, drogo, edda, emmeline, ermengarde, eustace, fulk, gerard, gervase, godgifu, hamon, herbert, herlewin, hildegard, hubert, hugo, ida, isabel, jocelyn, jordan, juetta, leofgar, margery, mariot, muriel, orabel, osgod, peter, petronel, rainald, robin, rohese, roland, sibyl, simon, sweyn, tostig, wace, walter, warin, wido, wulfwynn, wymar },
};

/** Those in the country between, each on their own (a farm, a clearing, a barrow on the road). */
export const COUNTRYFOLK: Record<string, PersonDef> = { aediva, cuthwin, cynric, dudda, hick, huna, leofrun, mildrith, tibbe, wenlock, wigmund, wynflaed };

export const PEOPLE: Record<string, PersonDef> = offerWork({ ...Object.assign({}, ...Object.values(TOWNSFOLK)), ...COUNTRYFOLK });

for (const [town, folk] of Object.entries(TOWNSFOLK)) noteWares(town, Object.values(folk).flatMap((p) => (p.shop ? [p.shop] : [])));
for (const [id, p] of Object.entries(COUNTRYFOLK)) if (p.shop) noteWares(id, [p.shop]);

const working = new Map<string, { def: PersonDef; day: Stop[] | null; as: PersonDef }>();

/** Someone with the day the player's company gives them (company/days.ts) in place of their own, if they
 *  work for it; and a townsperson who does (`work`), with a kit of their own and the sheet that shows what
 *  they hold (ARMED). This is the one place that settles whose day it is. */
function withDay(id: string, def: PersonDef): PersonDef {
  const day = def && dayGiven(id);
  if (day === undefined) return def;
  let w = working.get(id);
  if (!w || w.def !== def || w.day !== day) {
    const is = <T>(value: T) => ({ value, enumerable: true });
    const looks = def.looks && { ...def.looks, kind: ARMED[def.looks.kind as SheetKey] ?? def.looks.kind };
    w = { def, day, as: Object.create(def, { day: is(day ?? undefined), round: is(undefined), ...(def.work ? { companion: is(workerDef(def, true)), looks: is(looks) } : {}) }) as PersonDef };
    working.set(id, w);
  }
  return w.as;
}

/** A person by id: one of PEOPLE, or someone made up (strangers.ts), with the day they keep now
 *  (PEOPLE has only the one in their file). As with PEOPLE[id], there is nobody for an id that is
 *  no one's. */
export function personOf(id: string): PersonDef {
  return withDay(id, PEOPLE[id] ?? (strangerOf(id) as PersonDef));
}

/** Those who know someone well enough to say what they like: everyone named in their ties, and
 *  everyone who names them in theirs (people of the island only, by id). */
export function kith(id: string): string[] {
  if (!KITH) {
    KITH = new Map();
    const tie = (a: string, b: string) => {
      if (a === b || !PEOPLE[a] || !PEOPLE[b]) return;
      const list = KITH!.get(a) ?? [];
      if (!list.includes(b)) list.push(b);
      KITH!.set(a, list);
    };
    for (const [a, def] of Object.entries(PEOPLE)) {
      for (const t of def.ties ?? []) {
        tie(a, t.who);
        tie(t.who, a);
      }
    }
  }
  return KITH.get(id) ?? [];
}
let KITH: Map<string, string[]> | null = null;

/** Everyone there is: PEOPLE, and those made up who are about. For what goes by people's days. */
export function folk(): [string, PersonDef][] {
  return [...Object.entries(PEOPLE), ...strangersNow()].map(([id, def]) => [id, withDay(id, def)]);
}

/** Who an NPC is to talk to: a named person, or a nameless townsperson of its kind (by a
 *  stable key), or null for those who do not talk (animals, monsters). */
export function personFor(kind: SheetKey, key: string, person?: string): { id: string; def: PersonDef } | null {
  if (person && personOf(person)) return { id: person, def: personOf(person) };
  const def = townsfolk(kind, key);
  return def ? { id: key, def } : null;
}

/** Every graph's broken links and unknown items, for the map compiler and development. */
export function checkPeople(): string[] {
  const kinds = Object.keys(DEFS);
  const errs: string[] = [];
  // No two people in a town look the same (same sheet and colour variant).
  for (const [town, folk] of Object.entries(TOWNSFOLK)) {
    const seen = new Map<string, string>();
    for (const [id, p] of Object.entries(folk)) {
      if (!p.looks?.variant) continue; // party folk are drawn in their own outfits
      const look = `${p.looks.kind}/${p.looks.variant}`;
      const other = seen.get(look);
      if (other) errs.push(`${id}: looks like ${other} in ${town} (${look})`);
      seen.set(look, id);
    }
  }
  // People for hire are made up as they are needed: some of every sort are checked with the rest.
  let seed = 1;
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const made = sampleStrangers(rng).map((s: Stranger, i): [string, PersonDef] => [`hired_${s.calling}_${s.rank}_${i}`, strangerDef(s)]);
  errs.push(...checkStrangers(PEOPLE));
  for (const [id, p] of [...Object.entries(PEOPLE), ...made]) {
    // What their day has them doing, for `at` conditions (doingAt in schedule.ts).
    const doings = stopsOf(p).map((s) => s.doing ?? (s.sleep ? "asleep" : s.at.slice(s.at.indexOf("/") + 1)));
    errs.push(...checkConversation(id, p.talk, kinds, doings, Object.keys(PEOPLE)));
    if (p.day && !p.looks) errs.push(`${id}: has a day but no looks`);
    if (p.looks && !kinds.includes(p.looks.kind)) errs.push(`${id}: looks of unknown kind ${p.looks.kind}`);
    // Letting a bed needs a bed to let.
    const lets = Object.values(p.talk.nodes).some((n) => n.do?.lodge || n.options?.some((o) => o.do?.lodge || o.if?.lodged !== undefined));
    if (lets && !p.lets) errs.push(`${id}: lets a bed (lodge, lodged) but has no lets`);
    // An answer that opens a shop needs a shop, and the shop's goods must be real.
    const shops = Object.values(p.talk.nodes).some((n) => n.options?.some((o) => o.shop));
    if (shops && !p.shop) errs.push(`${id}: opens a shop but has no shop definition`);
    for (const item of [...(p.shop?.sells ?? []).map((w) => w.item), ...(p.shop?.buys ?? []).map((b) => b.item)]) {
      if (!ITEMS[item]) errs.push(`${id} shop: unknown item ${item}`);
    }
    // A taste names real items and groups.
    for (const m of [...(p.gifts?.love ?? []), ...(p.gifts?.like ?? []), ...(p.gifts?.dislike ?? []), ...(p.gifts?.refuse ?? [])]) {
      if (!giftMatchKnown(m)) errs.push(`${id} gifts: unknown item or group ${m}`);
    }
    // What a line tells of someone's tastes names a real person, items and groups, and it is
    // true: what it says they love, like or dislike is what they do.
    const effects = Object.values(p.talk.nodes).flatMap((n) => [n.do, ...(n.options ?? []).map((o) => o.do)]);
    for (const e of effects) {
      const t = e?.tastes;
      if (!t) continue;
      const who = t.who ?? id;
      const def = PEOPLE[who];
      if (!def) {
        errs.push(`${id} tastes: unknown person ${who}`);
        continue;
      }
      for (const r of ["love", "like", "neutral", "dislike", "refuse"] as const) {
        for (const m of t[r] ?? []) {
          if (!giftMatchKnown(m)) errs.push(`${id} tastes: unknown item or group ${m}`);
          else if (!m.startsWith("@") && reaction(def.gifts ?? DEFAULT_TASTE, m) !== r) errs.push(`${id} tastes: says ${who} would ${r} ${m}, but they would not`);
        }
      }
    }
    // A tie names one of the people by id, or someone else by more than a bare word.
    for (const t of p.ties ?? []) if (/^[a-z_]+$/.test(t.who) && !PEOPLE[t.who]) errs.push(`${id} ties: unknown person ${t.who}`);
    // Only someone with a companion definition can join the party; their kit must be real.
    const joins = Object.values(p.talk.nodes).some((n) => n.do?.join || n.options?.some((o) => o.do?.join));
    const works = Object.values(p.talk.nodes).some((n) => n.options?.some((o) => o.do?.employ));
    if (works && !workerDef(p, true)?.paid) errs.push(`${id}: comes to work for the player, but is not for hire (a paid companion definition)`);
    if (joins && !p.companion) errs.push(`${id}: joins the party but has no companion definition`);
    const c = p.companion;
    for (const [slot, item] of Object.entries(c?.worn ?? {})) {
      if (!ITEMS[item]) errs.push(`${id} companion: unknown item ${item}`);
      else if (ITEMS[item].slot !== slot) errs.push(`${id} companion: ${item} is not worn in ${slot}`);
    }
    // What they cast, they can cast, as they are when first met.
    if (c) {
      const kit = new Hero();
      kit.worn = { ...c.worn };
      train(kit, c);
      for (const spell of c.spells ?? []) {
        const why = cannotCast(kit, spell, true);
        if (why) errs.push(`${id} companion: cannot cast what they know: ${why}`);
        if (SPELLS[spell].cost > kit.maxMe) errs.push(`${id} companion: not enough ME ever to cast ${spell}`);
      }
    }
    // Someone paid has a death-fee: it has somebody to go to, whose conversation can take it.
    if (c?.paid && !c.kin && !c.inn) errs.push(`${id} companion: paid, but no kin or inn for their wergild to go to`);
    for (const to of c?.paid ? [c.kin, c.inn] : []) {
      if (!to) continue;
      if (!PEOPLE[to]) errs.push(`${id} companion: unknown person ${to}`);
      else if (!Object.values(PEOPLE[to].talk.nodes).some((n) => n.options?.some((o) => o.do?.wergild))) errs.push(`${to}: ${id}'s wergild is paid to them, but no answer pays it (the wergild effect)`);
    }
    for (const who of [p.work?.kin, ...Object.keys(p.work?.mourned ?? {}), ...Object.keys(c?.mourned ?? {})]) if (who && !PEOPLE[who]) errs.push(`${id} work: missed by unknown person ${who}`);
    if (p.work && !p.work.child && !Object.values(PEOPLE[p.work.kin].talk.nodes).some((n) => n.options?.some((o) => o.do?.wergild))) errs.push(`${id} work: no answer of ${p.work.kin} pays the wergild`);
    if (p.work && !p.work.child && !p.companion && !ARMED[p.looks?.kind as SheetKey]) errs.push(`${id} work: no sheet to work in (ARMED) for ${p.looks?.kind}`);
    for (const who of Object.keys(c?.mourned ?? {})) if (!PEOPLE[who]) errs.push(`${id} companion: mourned by unknown person ${who}`);
    // Someone paid has a `dues` node: where they start the talk to ask for their pay.
    if (c?.paid && !p.talk.nodes.dues) errs.push(`${id} companion: paid, but no "dues" node to ask for their money`);
  }
  for (const kind of kinds) {
    const p = townsfolk(kind as SheetKey, "check");
    if (p) errs.push(...checkConversation(kind, p.talk, kinds));
  }
  for (const [id, q] of Object.entries(QUESTS)) {
    for (const [step, s] of Object.entries(q.steps)) {
      if (s.kill && !kinds.includes(s.kill[0])) errs.push(`quest ${id} ${step}: unknown kind ${s.kill[0]}`);
      if (s.bring && !ITEMS[s.bring[0]]) errs.push(`quest ${id} ${step}: unknown item ${s.bring[0]}`);
    }
  }
  return errs;
}
