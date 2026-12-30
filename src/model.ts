import { z } from "zod";
import { cleanProject, legacyArt, needsCleanup } from "./legacy";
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
// Accept cover IDs from old backups, but only display user uploads.
const cover = z
  .string()
  .refine(
    (s) =>
      !s ||
      legacyArt.includes(s) ||
      /^data:image\/(png|jpe?g|webp|gif);base64,[a-zA-Z0-9+/=]+$/.test(s),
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
export const backup = z.object({
  format: z.literal("outpost-v1"),
  project: project.transform(cleanProject),
});
export function emptyProject(name = ""): Project {
  return {
    id: uid(),
    title: name,
    cover: "",
    zones: [],
    notes: [],
    tasks: [],
    phases: [],
    sample: false,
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
export function blankZone(): Zone {
  return {
    id: uid(),
    title: "",
    description: "",
    icon: "Other",
    cover: "",
    color: colors[colors.length - 1],
    contents: [],
  };
}
let db: ReturnType<typeof createStore>;
function database() {
  return (db ||= createStore("outpost-game-planner-v1", "workspaces"));
}
export function startSpace(): Space {
  const p = emptyProject("Untitled");
  return { projects: [p], current: p.id, revision: 0 };
}
function needsMigration(s: Space) {
  return (
    s.projects.some(needsCleanup) ||
    Object.values(s.links ?? {}).some((link) => link.base && needsCleanup(link.base))
  );
}
export async function loadSpace(): Promise<Space> {
  const s = await get<Space>("main", database());
  if (s && !needsMigration(s)) return s;
  // Recheck inside the write transaction, in case a second tab saved first.
  await update<Space>(
    "main",
    (prev) => {
      if (!prev) return startSpace();
      if (!needsMigration(prev)) return prev;
      const projects = prev.projects.map(cleanProject);
      // Apply the same cleanup to pending merge bases and incoming snapshots.
      // This upgrade alone must never trigger an upload or rotate a link.
      for (const link of Object.values(prev.links ?? {})) {
        if (link.base) link.base = cleanProject(link.base);
      }
      return { ...prev, projects, revision: prev.revision + 1 };
    },
    database(),
  );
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
