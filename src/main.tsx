import { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  CalendarDays,
  Search,
  Plus,
  Map,
  Archive,
  Route,
  ArrowRight,
  ChevronDown,
  PanelLeft,
  LayoutDashboard,
  NotebookText,
  Settings2,
  Download,
  Upload,
  Check,
  CircleHelp,
  CloudCheck,
  Database,
  Flag,
  Pencil,
  X,
  Pin,
  Menu,
  Bell,
  Layers3,
  TriangleAlert,
  FolderPlus,
  CircleCheck,
  Sparkles,
  ChevronRight,
  HardDrive,
} from "lucide-react";
import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "./style.css";
import {
  loadSpace,
  saveSpace,
  startSpace,
  backup,
  download,
  emptyProject,
  blankZone,
  emptyTask,
  categories,
  uid,
  day,
  dateText,
  type Project,
  type Task,
  type Phase,
  type Zone,
  type Space,
  type Item,
  type Note,
} from "./model";
import {
  Modal,
  TaskForm,
  ProjectForm,
  NoteForm,
  ItemForm,
  PhaseForm,
  ZoneForm,
  Art,
  ZoneIcon,
} from "./forms";
import { Progress, Board, Rows, Empty, Pop, ZoneName, type Actions } from "./board";

const nav = [
  ["Task board", LayoutDashboard],
  ["Roadmap", Route],
  ["World zones", Map],
  ["Notebook", NotebookText],
  ["Archive", Archive],
] as const;
type Page = (typeof nav)[number][0];
type Edit =
  | { type: "task"; v: Task }
  | { type: "zone"; v: Zone }
  | { type: "phase"; v: Phase }
  | { type: "item"; v: Item }
  | { type: "note"; v: Note }
  | { type: "project"; v: Project }
  | { type: "search" | "backups" | "help" | "due" };
type Message = { message: string; undo?: () => void };
const byDate = (a: { date: string }, b: { date: string }) =>
  (a.date || "z").localeCompare(b.date || "z");
const matches = (q: string, ...s: (string | undefined)[]) =>
  s.join(" ").toLowerCase().includes(q.trim().toLowerCase());
const uniqueTitle = (title: string, others: { title: string }[]) => {
  let n = 1,
    out = title;
  while (others.some((o) => o.title.toLowerCase() === out.toLowerCase())) {
    const suffix = " (" + ++n + ")";
    out = title.slice(0, 180 - suffix.length) + suffix;
  }
  return out;
};
function adjust<T extends { id: string }>(items: T[], v: T) {
  return items.some((o) => o.id === v.id)
    ? items.map((o) => (o.id === v.id ? v : o))
    : [v, ...items];
}
const without = <T extends { id: string }>(arr: T[], v: T) => arr.filter((a) => a.id !== v.id);
const getView = () => {
  try {
    return sessionStorage.getItem("outpost-nav") || "Task board";
  } catch {
    return "Task board";
  }
};

function App({ initial, failure }: { initial: Space; failure: boolean }) {
  const [data, setData] = useState(initial),
    ref = useRef(initial);
  const [status, setStatus] = useState(failure ? "Storage unavailable" : "Saved locally");
  const [edit, open] = useState<Edit | null>(null);
  const [confirmation, confirm] = useState<{
    headline: string;
    body: string;
    button: string;
    run: () => void;
  } | null>(null);
  const [toast, notify] = useState<Message | null>(null);
  const [drawer, toggle] = useState(false);
  const [thin, collapse] = useState(false);
  const [query, search] = useState("");
  const [importError, setImportError] = useState("");
  useEffect(() => {
    if (edit?.type !== "backups") setImportError("");
  }, [edit?.type]);
  const [view, viewPage] = useState(getView);
  const [boardMode, chooseMode] = useState("Board");
  const [contentView, setContentView] = useState("All");
  const [, tick] = useState(Date.now());
  const p = data.projects.find((pr) => pr.id === data.current)!;
  const zone = p.zones.find((z) => z.id === view);
  const page: Page = zone ? "Task board" : nav.find(([n]) => n === view)?.[0] || "Task board";
  const active = p.tasks.filter((t) => !t.archived);
  const tasks = active.filter((t) => !zone || t.zone === zone.id);
  const due = active.filter((t) => t.stage !== "Done" && t.date && t.date <= day(7)).sort(byDate);
  const archived = p.tasks.filter((t) => t.archived);
  const close = () => open(null);
  const newNote = (z = "") =>
    open({
      type: "note",
      v: { id: uid(), title: "", body: "", zone: z, updated: Date.now(), pinned: false },
    });
  const newZone = () => {
    toggle(false);
    open({ type: "zone", v: blankZone(p.zones.length) });
  };
  const newProject = () => {
    toggle(false);
    open({ type: "project", v: emptyProject() });
  };
  const newPhase = () => open({ type: "phase", v: { id: uid(), title: "", notes: "", date: "" } });
  const newItem = (c: Item["category"] = "Other") =>
    open({ type: "item", v: { id: uid(), title: "", notes: "", category: c } });
  const editZone = (z: Zone) => open({ type: "zone", v: z });
  const projectEdit = () => {
    toggle(false);
    open({ type: "project", v: p });
  };
  const go = (v: string, mode = "Board") => {
    viewPage(v);
    chooseMode(mode);
    try {
      sessionStorage.setItem("outpost-nav", v);
    } catch {}
    setContentView("All");
    toggle(false);
    close();
    window.scrollTo(0, 0);
  };
  const showSearch = () => {
    search("");
    open({ type: "search" });
  };
  const channel = useRef<BroadcastChannel | null>(null);
  const saving = useRef(Promise.resolve());
  const failed = useRef(failure);
  const saveCount = useRef(0);
  const persist = (next: Space) => {
    const copy = { ...next, revision: ref.current.revision + 1 };
    ref.current = copy;
    setData(copy);
    if (failed.current) return;
    setStatus("Saving…");
    saveCount.current++;
    saving.current = saving.current
      .then(async () => {
        if (failed.current) return;
        try {
          await saveSpace(copy);
          channel.current?.postMessage(copy.revision);
          if (ref.current.revision === copy.revision) setStatus("Saved locally");
        } catch (e) {
          failed.current = true;
          setStatus((e as Error).message === "conflict" ? "Newer tab detected" : "Could not save");
        }
      })
      .finally(() => {
        saveCount.current--;
      });
  };
  useEffect(() => {
    if ("BroadcastChannel" in window) {
      const c = new BroadcastChannel("outpost-game-planner-v1");
      channel.current = c;
      c.onmessage = async () => {
        if (failed.current || saveCount.current) return;
        const latest = await loadSpace();
        if (latest.revision <= ref.current.revision) return;
        if (document.querySelector("dialog[open]")) {
          failed.current = true;
          setStatus("Newer tab detected");
          return;
        }
        ref.current = latest;
        setData(latest);
        notify({ message: "Updated from another tab" });
      };
    }
    const guard = (e: BeforeUnloadEvent) => {
      if (saveCount.current || failed.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", guard);
    const timer = setInterval(() => tick(Date.now()), 60000);
    return () => {
      clearInterval(timer);
      channel.current?.close();
      window.removeEventListener("beforeunload", guard);
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => notify(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);
  const commit = (changes: Partial<Project>, message?: string, undo = false) => {
    const before = ref.current;
    const next = { ...p, ...changes };
    persist({ ...data, projects: data.projects.map((game) => (game.id === p.id ? next : game)) });
    close();
    notify(
      message
        ? {
            message,
            undo: undo
              ? () => {
                  persist(before);
                  notify({ message: "Change undone" });
                }
              : undefined,
          }
        : null,
    );
  };
  function ask(headline: string, body: string, button: string, run: () => void) {
    confirm({ headline, body, button, run });
  }
  function switchTo(game: Project) {
    persist({ ...data, projects: adjust(data.projects, game), current: game.id });
    notify(null);
    go("Task board");
  }
  function saveGame(game: Project) {
    if (game.id === p.id) {
      commit(
        {
          title: uniqueTitle(game.title, without(data.projects, p)),
          cover: game.cover,
          sample: p.sample && p.title === game.title,
        },
        "Project updated",
      );
      return;
    }
    switchTo({ ...game, title: uniqueTitle(game.title, data.projects) });
  }
  const removeGame = () =>
    ask(
      "Delete this project?",
      "This removes “" +
        p.title +
        "” and all of its data from this browser. Download a backup first if you want to keep it.",
      "Delete project",
      () => {
        const remaining = without(data.projects, p);
        if (!remaining.length) remaining.push(emptyProject("My Game"));
        persist({ projects: remaining, current: remaining[0].id, revision: data.revision });
        go("Task board");
        notify({
          message: "Project deleted",
          undo: () => {
            persist(data);
            notify(null);
          },
        });
      },
    );
  const saveTask = (v: Task) =>
    commit(
      { tasks: adjust(p.tasks, v) },
      p.tasks.some((t) => t.id === v.id) ? "Changes saved" : "Task created",
      true,
    );
  const a: Actions = {
    open: (v) => open({ type: "task", v }),
    add: (s = "Ideas", z = zone?.id || "", m = "", kind = "Feature") =>
      open({ type: "task", v: { ...emptyTask(s, z, m), kind } }),
    change: saveTask,
    archive: (v) =>
      commit(
        { tasks: adjust(p.tasks, { ...v, archived: !v.archived, updated: Date.now() }) },
        v.archived ? "Task restored" : "Task archived",
        true,
      ),
    duplicate: (v) =>
      open({
        type: "task",
        v: {
          ...v,
          id: uid(),
          title: (v.title + " (copy)").slice(0, 180),
          archived: false,
          steps: v.steps.map((s) => ({ ...s, done: false })),
        },
      }),
    remove: (v) =>
      ask(
        "Delete task?",
        "“" + v.title + "” and its checklist will be removed.",
        "Delete task",
        () => commit({ tasks: without(p.tasks, v) }, "Task deleted", true),
      ),
    move: (id, to, before) => {
      const v = p.tasks.find((t) => t.id === id);
      if (!v) return;
      const list = without(p.tasks, v);
      const idx = before ? list.findIndex((t) => t.id === before) : -1;
      list.splice(idx < 0 ? list.length : idx, 0, { ...v, stage: to, updated: Date.now() });
      commit({ tasks: list }, v.stage === to ? "Order saved" : "Moved to " + to, true);
    },
  };
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        toggle(false);
        return;
      }
      if (
        edit ||
        confirmation ||
        document.querySelector(".pop") ||
        (e.target instanceof Element && e.target.matches("input,textarea,select,[contenteditable]"))
      )
        return;
      if ((e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) || e.key === "/") {
        e.preventDefault();
        showSearch();
      }
      if (!e.metaKey && !e.ctrlKey && !e.altKey) {
        if (e.key.toLowerCase() === "n") {
          e.preventDefault();
          a.add();
        }
        if (e.key === "?") open({ type: "help" });
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  });
  const saveZone = (z: Zone) => commit({ zones: adjust(p.zones, z) }, "Zone saved");
  const removeZone = (z: Zone) =>
    ask(
      "Delete zone?",
      "The content list for “" +
        z.title +
        "” will be removed. Its tasks and notes will move to Game-wide.",
      "Delete zone",
      () => {
        commit(
          {
            zones: without(p.zones, z),
            tasks: p.tasks.map((t) => (t.zone === z.id ? { ...t, zone: "" } : t)),
            notes: p.notes.map((n) => (n.zone === z.id ? { ...n, zone: "" } : n)),
          },
          "Zone deleted",
          true,
        );
        if (view === z.id) go("World zones");
      },
    );
  const updateContent = (contents: Item[], msg: string) => {
    commit({ zones: adjust(p.zones, { ...zone!, contents }) }, msg, true);
    setContentView("All");
  };
  const saveItem = (item: Item, target: string) => {
    if (!zone) return;
    if (target === zone.id) {
      updateContent(adjust(zone.contents, item), "Content saved");
      return;
    }
    const dest = p.zones.find((z) => z.id === target);
    if (!dest) return;
    const zones = p.zones.map((z) =>
      z.id === zone.id
        ? { ...z, contents: without(z.contents, item) }
        : z.id === target
          ? { ...z, contents: adjust(z.contents, item) }
          : z,
    );
    commit({ zones }, "Saved in " + dest.title, true);
    go(target, "Content");
  };
  const importBackup = async (file: File) => {
    try {
      const { project } = backup.parse(JSON.parse(await file.text()));
      saveGame({ ...project, id: uid(), sample: false });
      notify({ message: "Restored as a separate project" });
    } catch {
      setImportError("Invalid backup. Choose an Outpost JSON file.");
    }
  };
  const isNew = (v: { id: string }, list: { id: string }[]) => !list.some((i) => i.id === v.id);
  function dialog() {
    if (!edit) return;
    switch (edit.type) {
      case "task":
        return (
          <TaskForm
            key={edit.v.id}
            initial={edit.v}
            project={p}
            isNew={isNew(edit.v, p.tasks)}
            close={close}
            save={saveTask}
            archive={() => a.archive(edit.v)}
            duplicate={a.duplicate}
            remove={() => a.remove(edit.v)}
          />
        );
      case "project":
        return (
          <ProjectForm
            initial={edit.v}
            isNew={edit.v.id !== p.id}
            save={saveGame}
            close={close}
            remove={edit.v.id === p.id ? removeGame : undefined}
          />
        );
      case "zone":
        return (
          <ZoneForm
            initial={edit.v}
            isNew={isNew(edit.v, p.zones)}
            close={close}
            save={(z) => {
              saveZone(z);
              if (isNew(z, p.zones)) go(z.id);
            }}
            remove={isNew(edit.v, p.zones) ? undefined : () => removeZone(edit.v)}
          />
        );
      case "phase":
        return (
          <PhaseForm
            initial={edit.v}
            isNew={isNew(edit.v, p.phases)}
            close={close}
            save={(v) => commit({ phases: adjust(p.phases, v) }, "Milestone saved")}
            remove={
              isNew(edit.v, p.phases)
                ? undefined
                : () =>
                    ask(
                      "Delete milestone?",
                      "Its tasks will stay on the board with no milestone.",
                      "Delete milestone",
                      () =>
                        commit(
                          {
                            phases: without(p.phases, edit.v),
                            tasks: p.tasks.map((t) =>
                              t.milestone === edit.v.id ? { ...t, milestone: "" } : t,
                            ),
                          },
                          "Milestone deleted",
                          true,
                        ),
                    )
            }
          />
        );
      case "item":
        return (
          zone && (
            <ItemForm
              initial={edit.v}
              isNew={isNew(edit.v, zone.contents)}
              close={close}
              save={saveItem}
              zone={zone}
              zones={p.zones}
              remove={
                isNew(edit.v, zone.contents)
                  ? undefined
                  : () =>
                      ask(
                        "Remove content?",
                        "Remove “" + edit.v.title + "” from this zone?",
                        "Remove",
                        () => updateContent(without(zone.contents, edit.v), "Content removed"),
                      )
              }
            />
          )
        );
      case "note":
        return (
          <NoteForm
            initial={edit.v}
            isNew={isNew(edit.v, p.notes)}
            project={p}
            close={close}
            save={(v) => commit({ notes: adjust(p.notes, v) }, "Note saved")}
            remove={
              isNew(edit.v, p.notes)
                ? undefined
                : () =>
                    ask(
                      "Delete note?",
                      "Remove “" + edit.v.title + "” from this notebook?",
                      "Delete note",
                      () => commit({ notes: without(p.notes, edit.v) }, "Note removed", true),
                    )
            }
          />
        );
      case "search": {
        const results = [
          ...p.tasks
            .filter((t) =>
              matches(
                query,
                t.title,
                t.note,
                t.kind,
                t.stage,
                t.priority,
                p.zones.find((z) => z.id === t.zone)?.title,
                p.phases.find((m) => m.id === t.milestone)?.title,
                ...t.steps.map((s) => s.text),
              ),
            )
            .map((t) => ({
              type: t.archived ? "Archive" : t.stage,
              id: t.id,
              label: t.title,
              action: () => a.open(t),
            })),
          ...p.zones
            .filter((z) => matches(query, z.title, z.description))
            .map((z) => ({ type: "Zone", id: z.id, label: z.title, action: () => go(z.id) })),
          ...p.zones.flatMap((z) =>
            z.contents
              .filter((i) => matches(query, i.title, i.category, i.notes))
              .map((i) => ({
                type: z.title,
                id: i.id,
                label: i.title,
                action: () => {
                  go(z.id, "Content");
                  open({ type: "item", v: i });
                },
              })),
          ),
          ...p.notes
            .filter((n) => matches(query, n.title, n.body))
            .map((n) => ({
              type: "Note",
              id: n.id,
              label: n.title,
              action: () => open({ type: "note", v: n }),
            })),
          ...p.phases
            .filter((n) => matches(query, n.title, n.notes))
            .map((n) => ({
              type: "Milestone",
              id: n.id,
              label: n.title,
              action: () => open({ type: "phase", v: n }),
            })),
        ];
        return (
          <Modal title="Search project" icon={Search} close={close}>
            <div className="fields">
              <input
                data-focus
                placeholder="Search tasks, notes, zones and content…"
                value={query}
                onChange={(e) => search(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") results[0]?.action();
                }}
              />
              <div className="results">
                {results.length ? (
                  results.map((r) => (
                    <button key={r.id} onClick={r.action}>
                      <b>{r.label}</b>
                      <span>{r.type}</span>
                      <ChevronRight />
                    </button>
                  ))
                ) : (
                  <p>No results in this project.</p>
                )}
              </div>
            </div>
          </Modal>
        );
      }
      case "backups":
        return (
          <Modal title="Backups" icon={Database} close={close}>
            <div className="fields">
              <section className="info">
                <h3>
                  <HardDrive />
                  Stored on this device
                </h3>
                <p>
                  Projects stay in this browser. Clearing site data will erase them. Save a backup
                  before switching devices or clearing storage.
                </p>
              </section>
              <button className="secondary" onClick={() => download(p)}>
                <Download />
                Download project backup
              </button>
              <p className="dim">
                Includes tasks, images, milestones, notes and zones for <strong>{p.title}</strong>.
              </p>
              <label className="secondary import">
                <Upload />
                Import backup
                <input
                  type="file"
                  accept=".json,application/json"
                  aria-label="Import backup"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) importBackup(f);
                    e.target.value = "";
                  }}
                />
              </label>
              {importError && (
                <p role="alert" className="dangerText">
                  {importError}
                </p>
              )}
              <p className="dim">Import creates a separate project and keeps your existing work.</p>
            </div>
          </Modal>
        );
      case "due":
        return (
          <Modal title="Upcoming tasks" icon={Bell} close={close}>
            <div className="fields">
              <p className="dim">Overdue and upcoming work for the next seven days.</p>
              <div className="results">
                {due.length ? (
                  due.map((t) => (
                    <button key={t.id} onClick={() => a.open(t)}>
                      <b>{t.title}</b>
                      <span className={t.date < day() ? "dangerText" : ""}>{dateText(t.date)}</span>
                      <ChevronRight />
                    </button>
                  ))
                ) : (
                  <p>Nothing due this week.</p>
                )}
              </div>
            </div>
          </Modal>
        );
      case "help":
        return (
          <Modal title="Using Outpost" icon={CircleHelp} close={close}>
            <div className="fields help">
              <h3>Plan your game</h3>
              <p>
                Use the project menu to start a blank game or rename the current project. Add tasks
                to the board, drag them between columns or use the three-dot menu. Open a task to
                edit it and check off steps.
              </p>
              <h3>Build your world</h3>
              <p>
                Add zones from the sidebar. Open a zone and choose Content to track its locations,
                loot, enemies and more. Link tasks to milestones to plan each release on the
                Roadmap.
              </p>
              <h3>Keyboard shortcuts</h3>
              {[
                ["N", "New task"],
                ["/", "Search project"],
                ["⌘ / Ctrl + Enter", "Save in a form"],
                ["Esc", "Close dialog"],
              ].map(([k, v]) => (
                <div key={k} className="flex">
                  {v}
                  <kbd className="end">{k}</kbd>
                </div>
              ))}
              <p>
                Changes save locally in this browser. Use Backups to move your project to another
                device.
              </p>
              <button className="secondary" onClick={() => open({ type: "backups" })}>
                Open backups
              </button>
            </div>
          </Modal>
        );
    }
  }

  const zoneContent = zone && (
    <div className="contents">
      <div className="barLine">
        <h2>
          Zone content <b>{zone.contents.length}</b>
        </h2>
        <button
          className="secondary"
          onClick={() =>
            newItem(contentView === "All" ? "Other" : (contentView as Item["category"]))
          }
        >
          <Plus />
          Add content
        </button>
      </div>
      <div className="chipRow">
        {["All", ...categories.filter((k) => zone.contents.some((c) => c.category === k))].map(
          (c) => (
            <button
              key={c}
              className={c === contentView ? "selected" : ""}
              onClick={() => setContentView(c)}
            >
              {c}
            </button>
          ),
        )}
      </div>
      {zone.contents.length ? (
        <div className="tileGrid">
          {zone.contents
            .filter((c) => contentView === "All" || contentView === c.category)
            .map((c) => (
              <button className="tile" key={c.id} onClick={() => open({ type: "item", v: c })}>
                <small>{c.category}</small>
                <h3>{c.title}</h3>
                <p>{c.notes}</p>
              </button>
            ))}
        </div>
      ) : (
        <Empty
          title="This zone is ready to fill"
          body="Add locations, loot, NPCs and other content."
          action="Add content"
          call={() => newItem()}
        />
      )}
      <div className="barLine">
        <h2>Zone notes</h2>
        <button className="secondary" onClick={() => newNote(zone.id)}>
          <Plus />
          Note
        </button>
      </div>
      <div className="tileGrid">{p.notes.filter((n) => n.zone === zone.id).map(noteTile)}</div>
    </div>
  );
  function noteTile(n: Note) {
    return (
      <button className="tile note" key={n.id} onClick={() => open({ type: "note", v: n })}>
        <div className="flex">
          <ZoneName z={p.zones.find((z) => z.id === n.zone)} />
          {n.pinned && <Pin className="end" size={15} />}
        </div>
        <h3>{n.title}</h3>
        <p>{n.body}</p>
        <small>
          Edited{" "}
          {new Date(n.updated).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
        </small>
      </button>
    );
  }
  const head = (title: string, sub: string, btn?: string, fn?: () => void) => (
    <header className="pageHead">
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
      {btn && (
        <button className="secondary" onClick={fn}>
          <Plus />
          {btn}
        </button>
      )}
    </header>
  );
  const projectMenu = (
    <Pop
      label="Switch project"
      cls="projectBtn"
      button={
        <>
          {zone ? <ZoneName z={zone} /> : <>Current project</>}
          <ChevronDown size={14} />
        </>
      }
    >
      <div className="popTitle">Projects</div>
      {data.projects.map((pr) => (
        <button key={pr.id} onClick={() => switchTo(pr)}>
          <Layers3 />
          <span className="truncate">{pr.title}</span>
          {pr.id === p.id && <Check className="end" />}
        </button>
      ))}
      <hr />
      <button onClick={projectEdit}>
        <Settings2 />
        Project settings
      </button>
      <button onClick={newProject}>
        <FolderPlus />
        New project
      </button>
    </Pop>
  );
  const section = () => {
    if (page === "Task board")
      return (
        <>
          <div className="hero">
            <Art cover={zone ? zone.cover : p.cover} />
            <div className="veil" />
            <div className="heroText">
              {zone ? (
                <button className="projectBtn" onClick={() => go("World zones")}>
                  <ZoneIcon zone={zone} />
                  &nbsp;World zone
                </button>
              ) : (
                projectMenu
              )}
              <h1 title={zone?.title || p.title}>{zone?.title || p.title}</h1>
              {zone?.description && <p title={zone.description}>{zone.description}</p>}
              <Progress tasks={tasks} />
            </div>
            <button
              className="editCover icon"
              title={zone ? "Edit zone" : "Edit project"}
              onClick={() => (zone ? editZone(zone) : projectEdit())}
            >
              <Pencil />
            </button>
          </div>
          <Board
            mode={boardMode === "Content" && !zone ? "Board" : boardMode}
            setMode={chooseMode}
            key={p.id + view}
            p={p}
            a={a}
            zone={zone}
            zoneContent={zoneContent}
          />
        </>
      );
    if (page === "World zones")
      return (
        <>
          {head(
            "World zones",
            "Organize each area’s tasks, locations, characters and loot.",
            "New zone",
            newZone,
          )}
          {p.zones.length ? (
            <div className="zonesGrid">
              {p.zones.map((z) => {
                const arr = active.filter((t) => t.zone === z.id);
                return (
                  <article key={z.id} className="zoneCard">
                    <button
                      onClick={() => go(z.id)}
                      className="zoneOpen"
                      aria-label={"Open " + z.title}
                    />
                    <Art cover={z.cover} />
                    <button
                      className="icon editCover"
                      title={"Edit " + z.title}
                      onClick={() => editZone(z)}
                    >
                      <Pencil />
                    </button>
                    <div className="zoneText">
                      <h2>
                        <ZoneIcon zone={z} size={20} />
                        {z.title}
                      </h2>
                      <p>{z.description}</p>
                      <div className="flex">
                        <span>{z.contents.length} content items</span>
                        <span className="end">{arr.length} tasks</span>
                      </div>
                      <Progress tasks={arr} />
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <Empty
              title="Add your first zone"
              body="Create an area to organize what players will find there."
              action="New zone"
              call={newZone}
            />
          )}
        </>
      );
    if (page === "Roadmap")
      return (
        <>
          {head(
            "Roadmap",
            "Group tasks by release and give each milestone a target date.",
            "New milestone",
            newPhase,
          )}
          {!p.phases.length && (
            <Empty
              title="Plan your first milestone"
              body="Choose a goal, then link tasks to it from the board."
              action="New milestone"
              call={newPhase}
            />
          )}
          <div className="timeline">
            {[...p.phases]
              .sort(byDate)
              .concat([{ id: "", title: "Unscheduled", date: "", notes: "" }])
              .map((m) => {
                const list = active.filter((t) => t.milestone === m.id);
                if (!list.length && !m.id) return null;
                return (
                  <section key={m.id} className="phase">
                    <span className="phaseMark">
                      <Flag />
                    </span>
                    <div className="barLine">
                      <h2>
                        {m.title}
                        {m.id && (
                          <button
                            className="icon"
                            title="Edit milestone"
                            onClick={() => open({ type: "phase", v: m })}
                          >
                            <Pencil />
                          </button>
                        )}
                      </h2>
                      {m.date && (
                        <span className="flex">
                          <CalendarDays />
                          {dateText(m.date)}
                        </span>
                      )}
                      <button
                        className="icon"
                        title={"New task for " + m.title}
                        onClick={() => a.add("Planned", "", m.id)}
                      >
                        <Plus />
                      </button>
                    </div>
                    {m.notes && <p>{m.notes}</p>}
                    <Progress tasks={list} />
                    {list.length ? (
                      <Rows p={p} tasks={list} a={a} />
                    ) : (
                      <button className="laneAdd" onClick={() => a.add("Planned", "", m.id)}>
                        <Plus />
                        Add task
                      </button>
                    )}
                  </section>
                );
              })}
          </div>
        </>
      );
    if (page === "Notebook")
      return (
        <>
          {head(
            "Notebook",
            "Keep design notes, story ideas and playtest feedback here.",
            "New note",
            () => newNote(),
          )}
          {p.notes.length ? (
            <div className="tileGrid">
              {[...p.notes]
                .sort((a, b) => +b.pinned - +a.pinned || b.updated - a.updated)
                .map(noteTile)}
            </div>
          ) : (
            <Empty title="A blank notebook" action="New note" call={() => newNote()} />
          )}
        </>
      );
    return (
      <>
        {head("Archive", "Restore a task to its previous column or delete it permanently.")}
        {archived.length ? (
          <Rows p={p} tasks={archived} a={a} />
        ) : (
          <Empty title="Your archive is empty" body="Archived tasks will be kept here." />
        )}
      </>
    );
  };
  return (
    <div className={"app " + (drawer ? "drawerOpen " : "") + (thin ? "thin" : "")}>
      {drawer && (
        <button className="shade" aria-label="Close navigation" onClick={() => toggle(false)} />
      )}
      <aside className="sidebar">
        <div className="brand">
          <button onClick={() => go("Task board")}>
            <svg viewBox="0 0 54 42" width="34" fill="currentColor">
              <path d="M0 40 23 1h7l23 39H40L26.5 17 13 40Z" />
              <path d="M20 40 26.5 29 33 40Z" />
            </svg>
            Outpost
          </button>
          <button className="icon mobile" onClick={() => toggle(false)} aria-label="Close menu">
            <X />
          </button>
        </div>
        <div className="navScroll">
          <div className="navLabel">Workspace</div>
          <nav>
            {nav.map(([title, I]) => (
              <button
                className={page === title && !zone ? "navBtn active" : "navBtn"}
                key={title}
                onClick={() => go(title)}
              >
                <I />
                {title}
                {title === "Archive" && !!archived.length && (
                  <span className="end count">{archived.length}</span>
                )}
              </button>
            ))}
          </nav>
          <hr />
          <div className="navLabel">
            Zones
            <button className="icon end" title="Add zone" onClick={newZone}>
              <Plus />
            </button>
          </div>
          <nav>
            {p.zones.map((z) => (
              <button
                key={z.id}
                aria-label={z.title}
                className={"navBtn " + (z === zone ? "active" : "")}
                onClick={() => go(z.id)}
                title={z.title}
              >
                <ZoneIcon zone={z} size={17} />
                <span className="truncate">{z.title}</span>
                <span className="end count">{active.filter((t) => t.zone === z.id).length}</span>
              </button>
            ))}
            {!p.zones.length && (
              <button className="navBtn" onClick={newZone}>
                <Plus />
                New zone
              </button>
            )}
          </nav>
        </div>
        <div className="bottomNav">
          {p.sample && (
            <div className="example">
              <span>
                <Sparkles size={14} />
                Example project
              </span>
              <button onClick={newProject}>
                Start a blank project
                <ArrowRight size={14} />
              </button>
            </div>
          )}
          <button className="navBtn" onClick={projectEdit}>
            <Settings2 />
            Project settings
          </button>
          <button
            className="navBtn"
            onClick={() => {
              toggle(false);
              open({ type: "backups" });
            }}
          >
            <Database />
            Backups
          </button>
          <button
            className="saveState"
            onClick={() => {
              toggle(false);
              open({ type: "backups" });
            }}
          >
            {failed.current ? <TriangleAlert /> : <CloudCheck />}
            {status}
          </button>
        </div>
      </aside>
      <main>
        <header className="topbar">
          <button
            className="icon desktop"
            aria-label="Toggle sidebar"
            onClick={() => collapse(!thin)}
          >
            <PanelLeft />
          </button>
          <button className="icon mobile" aria-label="Open navigation" onClick={() => toggle(true)}>
            <Menu />
          </button>
          <span className="vline" />
          <strong>{page}</strong>
          {zone && (
            <>
              <ChevronRight className="crumb" />
              <span className="truncate crumb">{zone.title}</span>
            </>
          )}
          <span className="grow" />
          <button
            className="search"
            title="Search project"
            aria-label="Search project"
            onClick={showSearch}
          >
            <Search />
            <span>Search</span>
            <kbd>⌘ K</kbd>
          </button>
          <button
            className="icon desktop"
            title="Help & shortcuts"
            onClick={() => open({ type: "help" })}
          >
            <CircleHelp />
          </button>
          <button
            className="icon bell"
            title="Upcoming tasks"
            onClick={() => open({ type: "due" })}
          >
            <Bell />
            {due.length > 0 && <i />}
          </button>
          <button className="primary add" onClick={() => a.add()}>
            <Plus />
            New task
          </button>
        </header>
        <div className="mainContent">
          {failed.current && (
            <div className="warning">
              <TriangleAlert />
              {status}. Download this project before reloading.
              <button onClick={() => download(p)}>Download backup</button>
            </div>
          )}
          {section()}
        </div>
      </main>
      {dialog()}
      {confirmation && (
        <Modal title={confirmation.headline} icon={TriangleAlert} close={() => confirm(null)}>
          <div className="fields">
            <p>{confirmation.body}</p>
          </div>
          <footer>
            <button className="subtle" onClick={() => confirm(null)}>
              Cancel
            </button>
            <button
              className="primary danger"
              onClick={() => {
                confirmation.run();
                confirm(null);
              }}
            >
              {confirmation.button}
            </button>
          </footer>
        </Modal>
      )}
      {toast && (
        <div role="status" className="toast">
          <CircleCheck size={16} />
          {toast.message}
          {toast.undo && <button onClick={toast.undo}>Undo</button>}
          <button className="icon" aria-label="Dismiss" onClick={() => notify(null)}>
            <X />
          </button>
        </div>
      )}
    </div>
  );
}
const root = createRoot(document.getElementById("root")!);
loadSpace()
  .then((initial) => root.render(<App initial={initial} failure={false} />))
  .catch(() => root.render(<App initial={startSpace()} failure={true} />));
if (import.meta.env.PROD && "serviceWorker" in navigator)
  window.addEventListener("load", () =>
    navigator.serviceWorker.register("./sw.js").catch(() => {}),
  );
