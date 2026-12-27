import { z } from "zod";
import { createStore, get, update } from "idb-keyval";

export const uid = () => crypto.randomUUID();
export function day(delta = 0) {
  const date = new Date();
  date.setDate(date.getDate() + delta);
  return (
    date.getFullYear() +
    "-" +
    String(date.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(date.getDate()).padStart(2, "0")
  );
}
export const dateText = (d: string) =>
  d
    ? new Date(d + "T12:00:00").toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        ...(d.slice(0, 4) !== day().slice(0, 4) ? { year: "numeric" } : {}),
      })
    : "";
export const stages = ["Ideas", "Planned", "In progress", "Done"] as const;
export const kinds = [
  "Feature",
  "Bug",
  "Design",
  "Content",
  "Polish",
  "Balance",
  "Audio",
  "Other",
] as const;
export const priorities = ["High", "Medium", "Low", "None"] as const;
export const icons = [
  "Forest",
  "Factory",
  "Coast",
  "Mountain",
  "Camp",
  "City",
  "Cave",
  "Desert",
  "Island",
  "Ruins",
  "Lab",
  "Other",
] as const;
export const categories = [
  "Locations",
  "Enemies",
  "Loot",
  "Characters",
  "Quests",
  "Resources",
  "Mechanics",
  "Other",
] as const;
export const colors = [
  "#84c595",
  "#e5a66a",
  "#78b8ee",
  "#b29aff",
  "#e57e8a",
  "#75cfc5",
  "#d9c37b",
  "#a5a9b1",
];
export const art = ["lookout", "forest", "works", "shore", "peaks"];
const cover = z
  .string()
  .refine(
    (s) =>
      !s || art.includes(s) || /^data:image\/(png|jpe?g|webp|gif);base64,[a-zA-Z0-9+/=]+$/.test(s),
  );
const id = z.string().min(1).max(100);
const title = z.string().trim().min(1).max(180);
const str = z.string().max(60000);
const date = z.union([z.literal(""), z.iso.date()]);
const base = z.object({ id, title });
const task = base.extend({
  stage: z.enum(stages),
  kind: z.enum(kinds),
  priority: z.enum(priorities),
  note: str,
  zone: str,
  milestone: str,
  date,
  cover,
  steps: z.array(z.object({ text: str, done: z.boolean() })),
  archived: z.boolean(),
  updated: z.number(),
});
const zone = base.extend({
  icon: z.enum(icons),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  description: str,
  cover,
  contents: z.array(base.extend({ category: z.enum(categories), notes: str })),
});
const phase = base.extend({ date, notes: str });
const note = base.extend({ body: str, zone: str, updated: z.number(), pinned: z.boolean() });
const project = base
  .extend({
    cover,
    zones: z.array(zone),
    tasks: z.array(task),
    phases: z.array(phase),
    notes: z.array(note),
    sample: z.boolean(),
  })
  .superRefine((p, ctx) => {
    const ids = [
      ...p.zones,
      ...p.tasks,
      ...p.phases,
      ...p.notes,
      ...p.zones.flatMap((z) => z.contents),
    ].map((i) => i.id);
    if (
      ids.length !== new Set(ids).size ||
      [...p.tasks, ...p.notes].some((t) => t.zone && !p.zones.some((z) => z.id === t.zone)) ||
      p.tasks.some((t) => t.milestone && !p.phases.some((m) => m.id === t.milestone))
    )
      ctx.addIssue({ code: "custom", message: "Inconsistent project links" });
  });
export type Task = z.infer<typeof task>;
export type Zone = z.infer<typeof zone>;
export type Item = Zone["contents"][number];
export type Phase = z.infer<typeof phase>;
export type Note = z.infer<typeof note>;
export type Project = z.infer<typeof project>;
export type Space = {
  links?: Record<string, import("./sync").Binding>;
  projects: Project[];
  current: string;
  revision: number;
};
export const backup = z.object({ format: z.literal("outpost-v1"), project });
export function emptyProject(name = "", sample = false): Project {
  return {
    id: uid(),
    title: name,
    cover: "lookout",
    zones: [],
    notes: [],
    tasks: [],
    phases: [],
    sample,
  };
}
export function emptyTask(stage: Task["stage"] = "Ideas", zone = "", milestone = ""): Task {
  return {
    id: uid(),
    stage,
    kind: "Feature",
    title: "",
    priority: "None",
    zone,
    milestone,
    note: "",
    date: "",
    cover: "",
    steps: [],
    updated: Date.now(),
    archived: false,
  };
}
export function blankZone(n: number): Zone {
  return {
    id: uid(),
    title: "",
    description: "",
    icon: icons[n % icons.length],
    cover: art[(n % 4) + 1],
    color: colors[n % colors.length],
    contents: [],
  };
}
function seed() {
  const p = emptyProject("Survival Game", true);
  function zone(title: string, description: string, entries: [Item["category"], string, string][]) {
    const z = {
      ...blankZone(p.zones.length),
      title,
      description,
      contents: entries.map(([category, title, notes]) => ({ id: uid(), category, title, notes })),
    };
    p.zones.push(z);
    return z.id;
  }
  const woods = zone(
    "Pinewood",
    "A quiet starting area with dense forest, logging trails and scattered cabins.",
    [
      ["Locations", "Ranger cabin", "A sheltered place for the player’s first night."],
      ["Loot", "First aid kit", "Common near the trailhead."],
      ["Enemies", "Wolf pack", "Hunts in the clearing after dark."],
      ["Resources", "Pine logs", "Gather around fallen trees."],
    ],
  );
  const works = zone(
    "Ironworks",
    "An abandoned factory district with narrow paths and valuable machinery.",
    [
      ["Locations", "Foundry floor", "Two paths around the furnace."],
      ["Loot", "Spare parts", "Search unlocked toolboxes."],
      ["Enemies", "Scrap guardian", "Patrols the bridge between buildings."],
    ],
  );
  const shore = zone(
    "Breakwater",
    "A windswept coastline with a fishing village and a lighthouse.",
    [
      ["Locations", "Lighthouse", "Climb to find the beacon."],
      ["Quests", "Lost at sea", "Look for the keeper’s logbook."],
      ["Characters", "The ferryman", "Trades fish for fuel."],
    ],
  );
  const peaks = zone(
    "Frostline",
    "An exposed mountain pass above the snow line. Players need warm gear.",
    [
      ["Locations", "Radar station", "Access from the south ridge."],
      ["Mechanics", "Body temperature", "Exposure rises during a blizzard."],
    ],
  );
  p.phases = [
    {
      id: uid(),
      title: "First playable",
      date: day(14),
      notes: "Get the first night playable from spawn to sunrise.",
    },
    {
      id: uid(),
      title: "World expansion",
      date: day(35),
      notes: "Open the coast and the mountain pass for testing.",
    },
  ];
  const [first, later] = p.phases.map((m) => m.id);
  const add = (
    stage: number,
    title: string,
    kind: Task["kind"],
    zone: string,
    priority: Task["priority"],
    extra: Partial<Task> = {},
  ) => p.tasks.push({ ...emptyTask(stages[stage]), title, kind, zone, priority, ...extra });
  const steps = (count: number, ...names: string[]) =>
    names.map((text, i) => ({ text, done: i < count }));
  add(0, "Hidden cabins in the woods", "Content", woods, "Medium", {
    cover: "forest",
    note: "Reward players who wander off the main trail.",
    milestone: later,
  });
  add(0, "Dynamic weather events", "Feature", "", "Low", {
    note: "Let storms change visibility and enemy behavior.",
    steps: steps(0, "Rain", "Thunder", "Wind"),
  });
  add(0, "Frozen lake crossing", "Design", peaks, "None", { milestone: later, cover: "peaks" });
  add(1, "Fix loot respawn timer", "Bug", works, "High", {
    note: "Supply crates refill as soon as a player leaves the factory.",
    date: day(2),
    milestone: first,
  });
  add(1, "Restore the lighthouse beacon", "Feature", shore, "Medium", {
    cover: "shore",
    milestone: later,
    steps: steps(0, "Place the switch", "Wire up the light", "Add a repair prompt"),
  });
  add(1, "Balance starting supplies", "Balance", "", "Medium", {
    milestone: first,
    note: "Make the first night challenging but fair.",
  });
  add(1, "Footsteps on snow", "Audio", peaks, "Low", { milestone: later });
  add(2, "Factory layout pass", "Design", works, "High", {
    cover: "works",
    date: day(4),
    steps: steps(2, "Block out the foundry", "Place entrances", "Test the shortcuts", "Add cover"),
    milestone: first,
  });
  add(2, "Crafting menu", "Feature", "", "Medium", {
    note: "Show recipes, missing items and available materials.",
    steps: steps(1, "Design recipe list", "Connect inventory", "Mobile controls"),
    milestone: first,
  });
  add(2, "Wolves get stuck on slopes", "Bug", woods, "High", { date: day(1), milestone: first });
  add(3, "Day and night cycle", "Feature", "", "None", {
    milestone: first,
    steps: steps(2, "Set light levels", "Test transitions"),
  });
  add(3, "Fix floating trees", "Bug", woods, "None", { milestone: first });
  add(3, "Coastal spawn points", "Content", shore, "Low", { milestone: later });
  p.notes.push({
    id: uid(),
    title: "First playtest",
    body: "Can a new player find shelter before nightfall?\n\nWatch where they stop, which supplies they pick up, and whether they notice the trail markers.",
    zone: woods,
    updated: Date.now(),
    pinned: true,
  });
  return p;
}
let db: ReturnType<typeof createStore>;
function database() {
  return (db ||= createStore("outpost-game-planner-v1", "workspaces"));
}
export function startSpace(): Space {
  const p = seed();
  return { projects: [p], current: p.id, revision: 0 };
}
export async function loadSpace(): Promise<Space> {
  const s = await get<Space>("main", database());
  if (s) return s;
  const init = startSpace();
  await update<Space>("main", (prev) => prev || init, database());
  return (await get<Space>("main", database()))!;
}
export async function saveSpace(s: Space) {
  let conflict = false;
  await update<Space>(
    "main",
    (prev) => {
      if (prev && prev.revision !== s.revision - 1) {
        conflict = true;
        return prev;
      }
      return s;
    },
    database(),
  );
  if (conflict) throw new Error("conflict");
}
export const download = (p: Project) => {
  const data = new Blob([JSON.stringify({ format: "outpost-v1", project: p }, null, 2)], {
    type: "application/json",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(data);
  a.download = (p.title.replace(/[^\p{L}\d_-]+/gu, "-") || "outpost") + "-" + day() + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
};
