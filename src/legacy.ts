import type { Project, Task, Zone } from "./model";

// Old projects used random IDs, even for the bundled examples. Only match
// records from that release, never a user-created project by its name.
export const legacyArt = ["lookout", "forest", "works", "shore", "peaks"];
const zoneDescriptions = [
  "A quiet starting area with dense forest, logging trails and scattered cabins.",
  "An abandoned factory district with narrow paths and valuable machinery.",
  "A windswept coastline with a fishing village and a lighthouse.",
  "An exposed mountain pass above the snow line. Players need warm gear.",
];
const oldZones = ["Pinewood", "Ironworks", "Breakwater", "Frostline"];
const oldIcons = ["Forest", "Factory", "Coast", "Mountain"];
const oldColors = ["#84c595", "#e5a66a", "#78b8ee", "#b29aff"];
const oldItems = new Set([
  "Locations|Ranger cabin|A sheltered place for the player’s first night.",
  "Loot|First aid kit|Common near the trailhead.",
  "Enemies|Wolf pack|Hunts in the clearing after dark.",
  "Resources|Pine logs|Gather around fallen trees.",
  "Locations|Foundry floor|Two paths around the furnace.",
  "Loot|Spare parts|Search unlocked toolboxes.",
  "Enemies|Scrap guardian|Patrols the bridge between buildings.",
  "Locations|Lighthouse|Climb to find the beacon.",
  "Quests|Lost at sea|Look for the keeper’s logbook.",
  "Characters|The ferryman|Trades fish for fuel.",
  "Locations|Radar station|Access from the south ridge.",
  "Mechanics|Body temperature|Exposure rises during a blizzard.",
]);
const oldTasks = new Set([
  "Hidden cabins in the woods|Content|Medium|Reward players who wander off the main trail.|",
  "Dynamic weather events|Feature|Low|Let storms change visibility and enemy behavior.|Rain,Thunder,Wind",
  "Frozen lake crossing|Design|None||",
  "Fix loot respawn timer|Bug|High|Supply crates refill as soon as a player leaves the factory.|",
  "Restore the lighthouse beacon|Feature|Medium||Place the switch,Wire up the light,Add a repair prompt",
  "Balance starting supplies|Balance|Medium|Make the first night challenging but fair.|",
  "Footsteps on snow|Audio|Low||",
  "Factory layout pass|Design|High||+Block out the foundry,+Place entrances,Test the shortcuts,Add cover",
  "Crafting menu|Feature|Medium|Show recipes, missing items and available materials.|+Design recipe list,Connect inventory,Mobile controls",
  "Wolves get stuck on slopes|Bug|High||",
  "Day and night cycle|Feature|None||+Set light levels,+Test transitions",
  "Fix floating trees|Bug|None||",
  "Coastal spawn points|Content|Low||",
]);
const oldNote =
  "Can a new player find shelter before nightfall?\n\nWatch where they stop, which supplies they pick up, and whether they notice the trail markers.";

const dueOffsets = new Map([
  ["Fix loot respawn timer", 2],
  ["Wolves get stuck on slopes", 1],
  ["Factory layout pass", 4],
]);
function oldTask(t: Task) {
  return (
    !t.cover.startsWith("data:") &&
    oldTasks.has(
      [
        t.title,
        t.kind,
        t.priority,
        t.note,
        t.steps.map((s) => (s.done ? "+" : "") + s.text).join(","),
      ].join("|"),
    )
  );
}
function clearCover<T extends { cover: string }>(v: T): T {
  return legacyArt.includes(v.cover) ? { ...v, cover: "" } : v;
}
function cleanZone(z: Zone): Zone[] {
  const i = oldZones.indexOf(z.title);
  if (i < 0 && !zoneDescriptions.includes(z.description)) return [clearCover(z)];
  const contents = z.contents.filter(
    (c) => !oldItems.has([c.category, c.title, c.notes].join("|")),
  );
  if (
    i >= 0 &&
    z.description === zoneDescriptions[i] &&
    !contents.length &&
    z.icon === oldIcons[i] &&
    z.color === oldColors[i] &&
    !z.cover.startsWith("data:")
  )
    return [];
  return [clearCover({ ...z, contents })];
}

export function needsCleanup(p: Project) {
  return (
    p.sample ||
    legacyArt.includes(p.cover) ||
    p.zones.some((z) => legacyArt.includes(z.cover)) ||
    p.tasks.some((t) => legacyArt.includes(t.cover))
  );
}

export function cleanProject(p: Project): Project {
  if (!needsCleanup(p)) return p;
  // Renaming the old example cleared its sample flag. Require independent
  // matches in that case so ordinary projects only lose their stock art.
  const demo =
    p.sample ||
    [
      p.zones.some((z) => zoneDescriptions.includes(z.description)),
      p.tasks.some(oldTask),
      p.notes.some((n) => n.body === oldNote),
      p.phases.some((m) => m.notes === "Get the first night playable from spawn to sunrise."),
    ].filter(Boolean).length >= 2;
  if (!demo)
    return { ...clearCover(p), zones: p.zones.map(clearCover), tasks: p.tasks.map(clearCover) };

  // The original batch was created together. Keep later copies and custom
  // deadlines. Allow a one-day margin for users opening a different time zone.
  const originals = new Map<string, Task>();
  for (const t of p.tasks) {
    if (!oldTask(t)) continue;
    const earlier = originals.get(t.title);
    if (!earlier || t.updated < earlier.updated) originals.set(t.title, t);
  }
  const created = Math.min(...Array.from(originals.values(), (t) => t.updated));
  const defaultDate = (value: string, offset: number | undefined) => {
    if (offset === undefined) return !value;
    if (!Number.isFinite(created)) return true;
    const start = new Date(created);
    const day = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
    return Math.abs((Date.parse(value) - day) / 86400000 - offset) <= 1;
  };
  const zones = p.zones.flatMap(cleanZone);
  const phases = p.phases.filter(
    (m) =>
      !(
        m.title === "First playable" &&
        defaultDate(m.date, 14) &&
        m.notes === "Get the first night playable from spawn to sunrise."
      ) &&
      !(
        m.title === "World expansion" &&
        defaultDate(m.date, 35) &&
        m.notes === "Open the coast and the mountain pass for testing."
      ),
  );
  // Follow the same rules as deleting a zone or milestone in the UI.
  const zone = (id: string) => (zones.some((z) => z.id === id) ? id : "");
  return {
    ...clearCover(p),
    sample: false,
    title: p.title === "Survival Game" ? "Untitled" : p.title,
    zones,
    phases,
    tasks: p.tasks
      .filter((t) => originals.get(t.title) !== t || !defaultDate(t.date, dueOffsets.get(t.title)))
      .map((t) => ({
        ...clearCover(t),
        zone: zone(t.zone),
        milestone: phases.some((m) => m.id === t.milestone) ? t.milestone : "",
      })),
    notes: p.notes
      .filter((n) => n.title !== "First playtest" || n.body !== oldNote)
      .map((n) => ({ ...n, zone: zone(n.zone) })),
  };
}
