import {
  useRef,
  useState,
  useLayoutEffect,
  type CSSProperties,
  type ReactNode,
  type DragEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  Archive,
  ArchiveRestore,
  ArrowDownUp,
  ArrowUp,
  CircleCheck,
  CalendarDays,
  Check,
  ChevronDown,
  Columns3,
  Copy,
  Ellipsis,
  List,
  ListChecks,
  PackageOpen,
  Pencil,
  Plus,
  Shapes,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { Art, ZoneIcon, stageIcons, kindIcons, zoneOptions, phaseOptions, Select } from "./forms";
import {
  day,
  emptyTask,
  dateText,
  kinds,
  priorities,
  stages,
  type Task,
  type Project,
  type Zone,
} from "./model";
export type Actions = {
  readonly: boolean;
  open: (t: Task) => void;
  add: (stage?: Task["stage"], zone?: string, milestone?: string, kind?: Task["kind"]) => void;
  change: (t: Task) => void;
  archive: (t: Task) => void;
  duplicate: (t: Task) => void;
  remove: (t: Task) => void;
  move: (id: string, to: Task["stage"], before?: string) => void;
};
export function Pop({
  button,
  children,
  label,
  cls = "icon",
  wide = false,
}: {
  button: ReactNode;
  children: ReactNode;
  label: string;
  cls?: string;
  wide?: boolean;
}) {
  const [open, toggle] = useState(false);
  const [pos, setPos] = useState<CSSProperties>({ visibility: "hidden" });
  const btn = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const position = () => {
      if (!btn.current || !box.current) return;
      const r = btn.current.getBoundingClientRect(),
        w = box.current!.offsetWidth,
        h = box.current!.offsetHeight;
      const top =
        r.bottom + h + 14 <= innerHeight
          ? r.bottom + 7
          : r.top > h + 13
            ? r.top - h - 7
            : Math.max(8, innerHeight - h - 10);
      setPos({
        top,
        left: Math.max(
          8,
          Math.min(innerWidth - w - 10, r.left < innerWidth / 2 ? r.left : r.right - w),
        ),
      });
    };
    position();
    const away = (e: Event) => {
      if (
        !(e.target instanceof Node) ||
        (!box.current?.contains(e.target) && !btn.current?.contains(e.target))
      )
        toggle(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        toggle(false);
        btn.current?.focus();
      }
    };
    window.addEventListener("pointerdown", away, true);
    window.addEventListener("keydown", escape);
    window.addEventListener("scroll", position, true);
    window.addEventListener("resize", position);
    return () => {
      window.removeEventListener("pointerdown", away, true);
      window.removeEventListener("keydown", escape);
      window.removeEventListener("scroll", position, true);
      window.removeEventListener("resize", position);
    };
  }, [open]);
  return (
    <>
      <button
        className={cls}
        type="button"
        ref={btn}
        title={label}
        aria-label={label}
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          toggle(!open);
        }}
      >
        {button}
      </button>
      {open &&
        createPortal(
          <div
            ref={box}
            className={"pop " + (wide ? "popWide" : "")}
            style={pos}
            onClick={(e) => {
              e.stopPropagation();
              if ((e.target as HTMLElement).closest("button")) toggle(false);
            }}
          >
            {children}
          </div>,
          document.body,
        )}
    </>
  );
}
export function Empty({
  title,
  body,
  action,
  call,
}: {
  title: string;
  body?: string;
  action?: string;
  call?: () => void;
}) {
  return (
    <div className="empty">
      <PackageOpen size={30} />
      <h3>{title}</h3>
      {body && <p>{body}</p>}
      {action && (
        <button className="secondary" onClick={call}>
          {action}
        </button>
      )}
    </div>
  );
}
export const progress = (tasks: Task[]) => {
  const done = tasks.filter((t) => t.stage === "Done").length,
    total = tasks.length;
  return { done, total, pct: total ? Math.round((done * 100) / total) : 0 };
};
export function Progress({ tasks }: { tasks: Task[] }) {
  const { total, done, pct } = progress(tasks);
  return (
    <span className="progress">
      <span
        className="progressBar"
        role="progressbar"
        aria-label="Tasks completed"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <span style={{ width: pct + "%" }} />
      </span>
      <span>
        {done} of {total} tasks done
      </span>
    </span>
  );
}
export function Badge({ t }: { t: Task }) {
  const i = kinds.indexOf(t.kind),
    I = kindIcons[i];
  return (
    <span className={"badge k" + i}>
      <I size={12} />
      {t.kind}
    </span>
  );
}
function DateTag({ t }: { t: Task }) {
  return t.date ? (
    <span
      className={"flex due " + (t.stage !== "Done" && t.date < day() ? "dangerText" : "")}
      title={"Due " + t.date}
    >
      <CalendarDays />
      {t.date === day() ? "Today" : dateText(t.date)}
    </span>
  ) : null;
}
function Priority({ t }: { t: Task }) {
  return t.priority === "None" ? null : (
    <span
      className={"level l" + priorities.indexOf(t.priority)}
      title={t.priority + " priority"}
      role="img"
      aria-label={t.priority + " priority"}
    >
      <i />
      <i />
      <i />
    </span>
  );
}
export function ZoneName({ z }: { z?: Zone }) {
  return (
    <span title={z?.title || "Game-wide"} className="zoneName">
      <ZoneIcon zone={z} size={14} />
      <span>{z?.title || "Game-wide"}</span>
    </span>
  );
}
function StepCount({ t }: { t: Task }) {
  const n = t.steps.filter((s) => s.done).length;
  return t.steps.length ? (
    <span className={"flex steps " + (n === t.steps.length ? "complete" : "")} title="Checklist">
      <ListChecks />
      {n}/{t.steps.length}
    </span>
  ) : null;
}
function StageMenu({ t, a }: { t: Task; a: Actions }) {
  return (
    <>
      {stages.map((status, i) => {
        const I = stageIcons[i];
        return (
          <button
            key={status}
            onClick={() => {
              if (status !== t.stage) a.move(t.id, status);
            }}
          >
            <I className={"s" + i} />
            {status}
            {t.stage === status && <Check className="end" />}
          </button>
        );
      })}
    </>
  );
}
function Options({ t, a }: { t: Task; a: Actions }) {
  return (
    <Pop label={"Options for " + t.title} cls="icon dots" button={<Ellipsis />}>
      <button onClick={() => a.open(t)}>
        <Pencil />
        Edit task
      </button>
      <button onClick={() => a.duplicate(t)}>
        <Copy />
        Duplicate
      </button>
      {!t.archived && (
        <>
          <div className="popTitle">Move to</div>
          <StageMenu t={t} a={a} />
        </>
      )}
      <hr />
      <button onClick={() => a.archive(t)}>
        {t.archived ? (
          <>
            <ArchiveRestore />
            Restore task
          </>
        ) : (
          <>
            <Archive />
            Archive
          </>
        )}
      </button>
      <button className="dangerText" onClick={() => a.remove(t)}>
        <Trash2 />
        Delete task
      </button>
    </Pop>
  );
}
function Card({ t, p, a }: { t: Task; p: Project; a: Actions }) {
  const z = p.zones.find((z) => z.id === t.zone);
  return (
    <div className={"card " + (t.stage === "Done" ? "isDone" : "")}>
      <button className="cardOpen" aria-label={"Open " + t.title} onClick={() => a.open(t)} />
      <Art cover={t.cover} />
      <div className="cardBody">
        <div className="tagline">
          <Badge t={t} />
          <span className="grow" />
          <Priority t={t} />
          {!a.readonly && t.stage !== "Done" && (
            <button
              className="finish icon"
              title={"Complete " + t.title}
              onClick={() => a.move(t.id, "Done")}
            >
              <CircleCheck />
            </button>
          )}
          {!a.readonly && <Options t={t} a={a} />}
        </div>
        <h3>{t.title}</h3>
        {t.note && <p>{t.note}</p>}
        <div className="cardFoot">
          <ZoneName z={z} />
          <span className="grow" />
          <StepCount t={t} />
          <DateTag t={t} />
        </div>
      </div>
    </div>
  );
}
export function Rows({ p, tasks, a }: { p: Project; tasks: Task[]; a: Actions }) {
  return (
    <div className="rows">
      {tasks.map((t) => {
        const i = stages.indexOf(t.stage),
          I = stageIcons[i];
        return (
          <div key={t.id} className="taskRow">
            <button className="rowOpen" onClick={() => a.open(t)}>
              <Badge t={t} />
              <b>{t.title}</b>
            </button>
            <ZoneName z={p.zones.find((z) => z.id === t.zone)} />
            <span className="rowPriority">
              <Priority t={t} />
              {t.priority !== "None" && t.priority}
            </span>
            <span>
              <DateTag t={t} />
            </span>
            {a.readonly ? (
              <span className="rowStage">
                <I className={"s" + i} />
                {t.archived ? "Archived" : t.stage}
              </span>
            ) : t.archived ? (
              <button className="secondary" onClick={() => a.archive(t)}>
                <ArchiveRestore />
                Restore
              </button>
            ) : (
              <Pop
                label={"Change status of " + t.title}
                cls="rowStage"
                button={
                  <>
                    <I className={"s" + i} />
                    {t.stage}
                    <ChevronDown size={12} />
                  </>
                }
              >
                <StageMenu t={t} a={a} />
              </Pop>
            )}
            {!a.readonly && <Options t={t} a={a} />}
          </div>
        );
      })}
    </div>
  );
}
const emptyFilter = { kind: "*", priority: "*", milestone: "*", zone: "*", date: "*" };
const sorts = ["Manual order", "Priority", "Due date", "Recently updated", "Title"];
export function Board({
  p,
  zone,
  a,
  zoneContent,
  mode,
  setMode,
}: {
  p: Project;
  zone?: Zone;
  a: Actions;
  zoneContent?: ReactNode;
  mode: string;
  setMode: (mode: string) => void;
}) {
  const [filters, setFilters] = useState(emptyFilter);
  const [quick, setQuick] = useState<Record<string, string>>({});
  const [sort, setSort] = useState(sorts[0]);
  const [moving, setMoving] = useState("");
  const [over, setOver] = useState({ stage: "", id: "" });
  const [currentStage, setCurrentStage] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const previousTasks = useRef(p.tasks);
  useLayoutEffect(() => {
    const first = p.tasks[0],
      prev = previousTasks.current;
    previousTasks.current = p.tasks;
    const el = scroller.current;
    if (
      !el ||
      el.scrollWidth <= el.clientWidth ||
      !first ||
      first.archived ||
      prev.some((t) => t.id === first.id)
    )
      return;
    if (!zone || first.zone === zone.id)
      el.scrollLeft = (el.children[stages.indexOf(first.stage)] as HTMLElement).offsetLeft;
  }, [p.tasks, zone]);
  const count = Object.values(filters).filter((v) => v !== "*").length;
  const filtered = p.tasks.filter(
    (t) =>
      !t.archived &&
      (!zone || t.zone === zone.id) &&
      (filters.zone === "*" || t.zone === filters.zone) &&
      (filters.priority === "*" || t.priority === filters.priority) &&
      (filters.milestone === "*" || t.milestone === filters.milestone) &&
      (filters.kind === "*" || filters.kind === t.kind) &&
      (filters.date === "*" ||
        (filters.date === "No date"
          ? !t.date
          : !!t.date &&
            t.stage !== "Done" &&
            (filters.date === "Overdue" ? t.date < day() : t.date >= day() && t.date <= day(7)))),
  );
  const list = [...filtered];
  if (sort === "Priority")
    list.sort((a, b) => priorities.indexOf(a.priority) - priorities.indexOf(b.priority));
  if (sort === "Due date") list.sort((a, b) => (a.date || "z").localeCompare(b.date || "z"));
  if (sort === "Recently updated") list.sort((a, b) => b.updated - a.updated);
  if (sort === "Title") list.sort((a, b) => a.title.localeCompare(b.title));
  const add = (s: Task["stage"]) =>
    a.add(
      s,
      zone?.id ?? (filters.zone !== "*" ? filters.zone : ""),
      filters.milestone !== "*" ? filters.milestone : "",
      filters.kind !== "*" ? (filters.kind as Task["kind"]) : undefined,
    );
  function reset() {
    setMoving("");
    setOver({ stage: "", id: "" });
  }
  function drag(e: DragEvent, id: string) {
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", id);
    setMoving(id);
  }
  function hover(e: DragEvent, stage: string) {
    if (!moving) return;
    e.preventDefault();
    const container = scroller.current!,
      rect = container.getBoundingClientRect();
    if (e.clientX < rect.left + 50) container.scrollLeft -= 15;
    if (e.clientX > rect.right - 50) container.scrollLeft += 15;
    const rows = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-id]")];
    const before =
      sort === sorts[0]
        ? rows.find(
            (r) =>
              r.dataset.id !== moving &&
              e.clientY < r.getBoundingClientRect().top + r.offsetHeight / 2,
          )
        : undefined;
    setOver({ stage, id: before?.dataset.id || "" });
  }
  function drop(e: DragEvent, s: Task["stage"]) {
    if (!moving) return;
    e.preventDefault();
    if (sort === sorts[0] || p.tasks.find((t) => t.id === moving)?.stage !== s)
      a.move(moving, s, over.id);
    reset();
  }
  const controls = [
    ["kind", "Type", kinds],
    ["priority", "Priority", priorities],
    ["zone", "Zone", zoneOptions(p)],
    ["milestone", "Milestone", phaseOptions(p)],
    ["date", "Due date", ["Next 7 days", "Overdue", "No date"]],
  ] as const;
  return (
    <>
      <div className="toolbar">
        <div className="views">
          {["Board", "List", ...(zone ? ["Content"] : [])].map((v, i) => {
            const I = [Columns3, List, Shapes][i];
            return (
              <button
                key={v}
                title={v}
                aria-label={v}
                className={mode === v ? "active" : ""}
                onClick={() => {
                  setMode(v);
                  setCurrentStage(0);
                }}
              >
                <I />
                <span>{v}</span>
              </button>
            );
          })}
        </div>
        {mode !== "Content" && (
          <div className="flex barActions">
            <Pop
              cls={"control " + (count ? "on" : "")}
              button={
                <>
                  <SlidersHorizontal />
                  <span>Filter</span>
                  {count > 0 && <b>{count}</b>}
                </>
              }
              wide
              label="Filter tasks"
            >
              <div className="popTitle flex">
                Filter tasks
                <span className="grow" />
                <button onClick={() => setFilters(emptyFilter)}>Reset</button>
              </div>
              {controls.map(([key, label, options]) =>
                zone && key === "zone" ? null : (
                  <Select
                    key={key}
                    label={label}
                    options={[{ id: "*", title: "All" }, ...options]}
                    value={filters[key]}
                    onChange={(v) => setFilters({ ...filters, [key]: v })}
                  />
                ),
              )}
              <button className="secondary apply" onClick={() => {}}>
                Show {list.length} {list.length === 1 ? "task" : "tasks"}
              </button>
            </Pop>
            <Pop
              cls={"control " + (sort !== sorts[0] ? "on" : "")}
              button={
                <>
                  <ArrowDownUp />
                  <span>{sort === sorts[0] ? "Sort" : sort}</span>
                </>
              }
              label="Sort tasks"
            >
              {sorts.map((s) => (
                <button key={s} onClick={() => setSort(s)}>
                  {s}
                  {s === sort && <Check className="end" />}
                </button>
              ))}
            </Pop>
          </div>
        )}
      </div>
      {mode === "Content" ? (
        zoneContent
      ) : (
        <>
          {count > 0 && (
            <div className="filterLine">
              {list.length} matching {list.length === 1 ? "task" : "tasks"}
              <button onClick={() => setFilters(emptyFilter)}>
                Clear filters <X />
              </button>
            </div>
          )}
          {mode === "List" ? (
            list.length ? (
              <Rows p={p} tasks={list} a={a} />
            ) : (
              <Empty
                title={count ? "No matching tasks" : "No tasks yet"}
                action={count ? "Clear filters" : a.readonly ? undefined : "New task"}
                call={() => (count ? setFilters(emptyFilter) : add("Ideas"))}
              />
            )
          ) : (
            <>
              <div className="mobileStages">
                {stages.map((s, i) => (
                  <button
                    key={s}
                    className={i === currentStage ? "current s" + i : ""}
                    onClick={() => {
                      const el = scroller.current!;
                      el.scrollTo({
                        left: (el.children[i] as HTMLElement).offsetLeft,
                        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                          ? "instant"
                          : "smooth",
                      });
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <div
                className="board"
                ref={scroller}
                onScroll={(e) => {
                  const el = e.currentTarget;
                  setCurrentStage(
                    Math.round(el.scrollLeft / ((el.children[0] as HTMLElement).offsetWidth + 16)),
                  );
                }}
              >
                {stages.map((s, i) => {
                  const I = stageIcons[i],
                    group = list.filter((t) => t.stage === s);
                  return (
                    <section
                      key={s}
                      className={"lane lane" + i + " " + (over.stage === s ? "over" : "")}
                      onDragOver={(e) => hover(e, s)}
                      onDrop={(e) => drop(e, s)}
                    >
                      <div className="laneTitle">
                        <I className={"s" + i} />
                        <h2>{s}</h2>
                        <b>{group.length}</b>
                        <span className="grow" />
                        <button
                          hidden={a.readonly}
                          className="icon"
                          title={"Add task to " + s}
                          onClick={() => add(s)}
                        >
                          <Plus />
                        </button>
                      </div>
                      {!a.readonly && s !== "Done" && (
                        <form
                          className="quick"
                          onSubmit={(e) => {
                            e.preventDefault();
                            const title = quick[s]?.trim();
                            if (!title) return;
                            const t = emptyTask(
                              s,
                              zone?.id ?? (filters.zone !== "*" ? filters.zone : ""),
                              filters.milestone !== "*" ? filters.milestone : "",
                            );
                            if (filters.kind !== "*") t.kind = filters.kind as Task["kind"];
                            if (filters.priority !== "*")
                              t.priority = filters.priority as Task["priority"];
                            if (filters.date === "Next 7 days") t.date = day();
                            a.change({ ...t, title });
                            setQuick({ ...quick, [s]: "" });
                          }}
                        >
                          <Plus size={15} />
                          <input
                            maxLength={180}
                            aria-label={"Quick add to " + s}
                            placeholder="Add a task…"
                            value={quick[s] || ""}
                            onChange={(e) => setQuick({ ...quick, [s]: e.target.value })}
                            onKeyDown={(e) => {
                              if (e.key === "Escape") {
                                setQuick({ ...quick, [s]: "" });
                                e.currentTarget.blur();
                              }
                            }}
                          />
                          <button
                            className="icon"
                            title={"Create in " + s}
                            disabled={!quick[s]?.trim()}
                          >
                            <ArrowUp size={15} />
                          </button>
                        </form>
                      )}
                      <div className="stack">
                        {group.map((t) => (
                          <div
                            className={
                              "dragWrap " +
                              (moving === t.id ? "dragged " : "") +
                              (over.stage === s && over.id === t.id ? "before" : "")
                            }
                            data-id={t.id}
                            key={t.id}
                            draggable={!a.readonly}
                            onDragStart={(e) => drag(e, t.id)}
                            onDragEnd={reset}
                          >
                            <Card t={t} p={p} a={a} />
                          </div>
                        ))}
                        {!group.length && (
                          <div className="laneEmpty">
                            {count
                              ? "No matches"
                              : s === "Done"
                                ? "Completed tasks appear here"
                                : "No tasks yet"}
                          </div>
                        )}
                        <button
                          hidden={a.readonly || s !== "Done"}
                          className={"laneAdd " + (over.stage === s && !over.id ? "before" : "")}
                          onClick={() => add(s)}
                        >
                          <Plus />
                          Add task
                        </button>
                      </div>
                    </section>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
