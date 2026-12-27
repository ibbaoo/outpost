import { backup, type Project } from "./model";

export type Binding = { seed: string; rev: string; pending?: string; base?: Project };
export type Snapshot = { rev: string; project: Project };

const api =
  "https://outpost-game-planner-default-rtdb.asia-southeast1.firebasedatabase.app/boards/";
const encoder = new TextEncoder();
const hex = (buf: Uint8Array) => Array.from(buf, (c) => c.toString(16).padStart(2, "0")).join("");
const raw = (str: string) => new Uint8Array(str.match(/../g)!.map((t) => parseInt(t, 16)));
export const random = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)));
const hash = async (input: string) =>
  hex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(input))));
export const viewKey = (seed: string) => hash("outpost/view/" + seed);
const route = async (view: string) => api + (await hash("outpost/id/" + view));
export const localLink = (type: "edit" | "view", token: string) =>
  location.origin + location.pathname + "#" + type + "=" + token;

// The read and edit capabilities are distinct. The read key stays inside the
// browser. Only its derived board address is included in a database URL.
async function aes(key: string) {
  return crypto.subtle.importKey("raw", raw(key), "AES-GCM", false, ["encrypt", "decrypt"]);
}
async function seal(project: Project, key: string, rev: string) {
  const bytes = encoder.encode(JSON.stringify({ format: "outpost-v1", project }));
  const zip = typeof CompressionStream !== "undefined";
  const packed = zip
    ? await new Response(
        new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip")),
      ).arrayBuffer()
    : bytes.buffer;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv, additionalData: encoder.encode(rev) },
      await aes(key),
      packed,
    ),
  );
  if (body.length > 4499900)
    throw new Error("Sync limit reached. Remove some uploaded images or download a backup.");
  let b = "";
  for (let i = 0; i < body.length; i += 8192)
    b += String.fromCharCode(...body.subarray(i, i + 8192));
  return (zip ? "z" : "n") + hex(iv) + btoa(b);
}
async function unseal(body: string, key: string, rev: string) {
  const iv = raw(body.slice(1, 25));
  const bytes = Uint8Array.from(atob(body.slice(25)), (s) => s.charCodeAt(0));
  const opened = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv, additionalData: encoder.encode(rev) },
    await aes(key),
    bytes,
  );
  const stream = new Blob([opened]).stream();
  const text = await new Response(
    body[0] === "z" ? stream.pipeThrough(new DecompressionStream("gzip")) : stream,
  ).text();
  return backup.parse(JSON.parse(text)).project;
}
async function request(url: string, init: RequestInit = {}) {
  const r = await fetch(url, {
    ...init,
    cache: "no-store",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(24000),
  });
  if (!r.ok)
    throw new Error(
      r.status === 401 || r.status === 403
        ? "Version changed"
        : "Sync unavailable. Check your connection and try again.",
    );
  return r;
}
export async function getBoard(view: string): Promise<Snapshot | null> {
  const data = await (await request((await route(view)) + "/snapshot.json")).json();
  if (!data || data.body === "closed") return null;
  return { rev: data.rev, project: await unseal(data.body, view, data.rev) };
}
export async function setBoard(seed: string, prev: string, rev: string, project: Project | null) {
  const view = await viewKey(seed);
  const url = (await route(view)) + ".json?print=silent";
  const secret = await hash("outpost/write/" + seed);
  const body = project ? await seal(project, view, rev) : "closed";
  const snapshot = { body, prev, rev };
  await request(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret, proof: secret + rev, snapshot }),
  });
  if (!project) await request(url, { method: "DELETE" }).catch(() => {});
}

export function listen(
  view: string,
  change: (rev: string | null) => void,
  disconnected: () => void,
) {
  let active = true,
    stream: EventSource | undefined,
    generation = 0;
  const disconnect = () => {
    generation++;
    stream?.close();
    stream = undefined;
    disconnected();
  };
  const connect = async () => {
    const seq = ++generation;
    stream?.close();
    if (!navigator.onLine) {
      disconnect();
      return;
    }
    const url = (await route(view)) + "/snapshot/rev.json";
    if (!active || seq !== generation) return;
    stream = new EventSource(url);
    const valid = () => active && seq === generation && navigator.onLine;
    stream.addEventListener("put", (e) => {
      if (valid()) change(JSON.parse(e.data).data);
    });
    stream.addEventListener("cancel", () => {
      if (valid()) disconnect();
    });
    stream.onerror = () => {
      if (valid()) disconnected();
    };
  };
  const reconnect = () => {
    if (!document.hidden && active) connect().catch(disconnected);
  };
  connect().catch(disconnected);
  window.addEventListener("online", reconnect);
  window.addEventListener("offline", disconnect);
  document.addEventListener("visibilitychange", reconnect);
  const fallback = setInterval(() => {
    if (!document.hidden && navigator.onLine && stream?.readyState !== EventSource.OPEN)
      reconnect();
  }, 15000);
  return () => {
    active = false;
    stream?.close();
    window.removeEventListener("online", reconnect);
    window.removeEventListener("offline", disconnect);
    document.removeEventListener("visibilitychange", reconnect);
    clearInterval(fallback);
  };
}

// Combine concurrent edits to different records. If the same record changed
// twice, retain a separate local project instead of discarding either edit.
export function reconcile(base: Project, local: Project, remote: Project): Project | null {
  function eq(a: unknown, b: unknown): boolean {
    if (a === b) return true;
    if (
      !a ||
      !b ||
      typeof a !== "object" ||
      typeof b !== "object" ||
      Array.isArray(a) !== Array.isArray(b)
    )
      return false;
    const left = a as Record<string, unknown>,
      right = b as Record<string, unknown>;
    return (
      Object.keys(left).length === Object.keys(right).length &&
      Object.keys(left).every((k) => Object.hasOwn(right, k) && eq(left[k], right[k]))
    );
  }
  function best<T>(was: T, mine: T, theirs: T): T {
    if (eq(mine, was)) return theirs;
    if (eq(theirs, was) || eq(mine, theirs)) return mine;
    throw new Error("Concurrent changes");
  }
  function merge<T extends { id: string }>(was: T[], mine: T[], theirs: T[]) {
    const index = (items: T[]) => new Map(items.map((t) => [t.id, t]));
    const a = index(was),
      b = index(mine),
      c = index(theirs);
    const originalOrder = was.map((t) => t.id).filter((id) => b.has(id));
    const reordered = !eq(
      originalOrder,
      mine.filter((t) => a.has(t.id)).map((t) => t.id),
    );
    const ids = new Set((reordered ? [...mine, ...theirs] : [...theirs, ...mine]).map((t) => t.id));
    const out: T[] = [];
    for (const id of ids) {
      const v = best(a.get(id), b.get(id), c.get(id));
      if (v) out.push(v);
    }
    return out;
  }
  try {
    const project = {
      ...remote,
      id: local.id,
      title: best(base.title, local.title, remote.title),
      cover: best(base.cover, local.cover, remote.cover),
      sample: local.sample && remote.sample,
      tasks: merge(base.tasks, local.tasks, remote.tasks),
      zones: merge(base.zones, local.zones, remote.zones),
      phases: merge(base.phases, local.phases, remote.phases),
      notes: merge(base.notes, local.notes, remote.notes),
    };
    return backup.parse({ format: "outpost-v1", project }).project;
  } catch {
    return null;
  }
}
