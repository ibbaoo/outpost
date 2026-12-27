import { useState, useRef, useEffect, type ReactNode, type FormEvent } from "react";
import {
  Archive,
  ArchiveRestore,
  Bug,
  Building2,
  Check,
  ChevronDown,
  CircleCheck,
  CircleDashed,
  CircleDotDashed,
  Copy,
  Factory,
  FlaskConical,
  Gem,
  Globe2,
  Headphones,
  ImagePlus,
  Layers3,
  Lightbulb,
  MapPin,
  Mountain,
  Paintbrush,
  Palmtree,
  Pencil,
  Plus,
  Route,
  Scale,
  Shapes,
  Snowflake,
  Sparkles,
  Sun,
  Tent,
  Trash2,
  Trees,
  Waves,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  art,
  colors,
  kinds,
  priorities,
  stages,
  icons,
  categories,
  type Project,
  type Note,
  type Phase,
  type Item,
  type Zone,
  type Task,
} from "./model";

export const zoneIcons: LucideIcon[] = [
  Trees,
  Factory,
  Waves,
  Snowflake,
  Tent,
  Building2,
  Mountain,
  Sun,
  Palmtree,
  Layers3,
  FlaskConical,
  MapPin,
];
export const stageIcons: LucideIcon[] = [Lightbulb, CircleDashed, CircleDotDashed, CircleCheck];
export const kindIcons: LucideIcon[] = [
  Sparkles,
  Bug,
  Paintbrush,
  Shapes,
  Gem,
  Scale,
  Headphones,
  Layers3,
];
export function ZoneIcon({ zone, size = 15 }: { zone?: Zone; size?: number }) {
  const I = zone ? zoneIcons[icons.indexOf(zone.icon)] : Globe2;
  return <I size={size} color={zone?.color || "#a0a6b5"} />;
}
export function Art({ cover, cls = "" }: { cover: string; cls?: string }) {
  if (!cover) return null;
  return (
    <span
      aria-hidden="true"
      className={"art " + cls + " art-" + (art.includes(cover) ? cover : "custom")}
    >
      {cover.startsWith("data:") ? <img src={cover} alt="" /> : <i />}
    </span>
  );
}
export function Modal({
  title,
  icon: Icon,
  children,
  close,
  wide = false,
}: {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
  close: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const edited = useRef(false);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    const input = el.querySelector<HTMLElement>("[data-focus]");
    if (input) input.focus();
    return () => {
      el.close();
    };
  }, []);
  return (
    <dialog
      className={wide ? "modal wide" : "modal"}
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onChange={() => {
        edited.current = true;
      }}
      onClick={(e) => {
        if (e.target === ref.current && !edited.current) close();
      }}
    >
      <div className="modalBody">
        <header>
          <h2>
            <Icon size={19} />
            {title}
          </h2>
          <button type="button" title="Close" className="icon" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
function Form({
  submit,
  children,
  close,
  label,
  tools,
}: {
  submit: () => void;
  children: ReactNode;
  close: () => void;
  label: string;
  tools?: ReactNode;
}) {
  function save(e: FormEvent) {
    e.preventDefault();
    if (!(e.currentTarget as HTMLElement).querySelector("[aria-busy=true]")) submit();
  }
  return (
    <form
      onSubmit={save}
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          e.currentTarget.requestSubmit();
        }
      }}
    >
      <div className="fields">{children}</div>
      <footer>
        {tools}
        <span className="grow" />
        <button type="button" className="subtle" onClick={close}>
          Cancel
        </button>
        <button className="primary" type="submit">
          {label}
        </button>
      </footer>
    </form>
  );
}
function Title({
  value,
  change,
  placeholder = "Name",
  focus = true,
}: {
  value: string;
  change: (s: string) => void;
  placeholder?: string;
  focus?: boolean;
}) {
  return (
    <input
      className="titleinput"
      aria-label={placeholder}
      placeholder={placeholder}
      required
      pattern=".*\S.*"
      maxLength={180}
      data-focus={focus ? "yes" : undefined}
      value={value}
      onChange={(e) => change(e.target.value)}
    />
  );
}
export function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (s: string) => void;
  options: readonly (string | { id: string; title: string })[];
}) {
  return (
    <label className="field">
      {label}
      <span className="select">
        <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
          {options.map((o) =>
            typeof o === "string" ? (
              <option key={o}>{o}</option>
            ) : (
              <option key={o.id} value={o.id}>
                {o.title}
              </option>
            ),
          )}
        </select>
        <ChevronDown size={14} />
      </span>
    </label>
  );
}
const notesField = (
  label: string,
  body: string,
  onChange: (s: string) => void,
  rows = 3,
  placeholder = "Add details…",
) => (
  <label className="field">
    {label}
    <textarea
      rows={rows}
      maxLength={60000}
      placeholder={placeholder}
      value={body}
      onChange={(e) => onChange(e.target.value)}
    />
  </label>
);
const dateField = (label: string, d: string, onChange: (s: string) => void) => (
  <label className="field">
    {label}
    <input type="date" max="9999-12-31" value={d} onChange={(e) => onChange(e.target.value)} />
  </label>
);
export const zoneOptions = (p: Project) => [{ id: "", title: "Game-wide" }, ...p.zones];
export const phaseOptions = (p: Project) => [{ id: "", title: "No milestone" }, ...p.phases];
function Cover({ value, change }: { value: string; change: (s: string) => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const read = async (f: File) => {
    if (!/^image\/(png|jpeg|webp|gif)$/.test(f.type)) {
      setError("Choose a PNG, JPEG, GIF or WebP image.");
      return;
    }
    if (f.size > 12 * 1024 * 1024) {
      setError("Choose an image under 12 MB.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const image = await createImageBitmap(f);
      const w = document.createElement("canvas"),
        scale = Math.min(1, 1600 / Math.max(image.width, image.height));
      w.width = Math.max(1, Math.round(image.width * scale));
      w.height = Math.max(1, Math.round(image.height * scale));
      w.getContext("2d")!.drawImage(image, 0, 0, w.width, w.height);
      image.close();
      change(w.toDataURL("image/webp", 0.86));
    } catch {
      setError("Could not read this image. Try a different file.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="field">
      Cover image
      <div className="covers">
        {["", ...art, ...(value.startsWith("data:") ? [value] : [])].map((c) => (
          <button
            key={c.slice(0, 60)}
            type="button"
            className={c === value ? "picked" : ""}
            aria-label={c ? "Use " + (c.startsWith("data:") ? "custom" : c) + " cover" : "No image"}
            title={c.startsWith("data:") ? "Custom image" : c || "No image"}
            onClick={() => {
              change(c);
              setError("");
            }}
          >
            {c ? <Art cover={c} /> : <X size={16} />}
          </button>
        ))}
        <label title="Upload image" className="upload" aria-busy={busy}>
          {busy ? "…" : <ImagePlus size={17} />}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            aria-label="Upload image"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) read(f);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      {error && <small className="dangerText">{error}</small>}
    </div>
  );
}
type Props<T> = {
  initial: T;
  isNew: boolean;
  save: (v: T) => void;
  close: () => void;
  remove?: () => void;
};
export function TaskForm({
  initial,
  isNew,
  save,
  close,
  remove,
  archive,
  duplicate,
  project: p,
}: Props<Task> & { archive: () => void; duplicate: (v: Task) => void; project: Project }) {
  const [t, set] = useState(initial);
  const edit = (change: Partial<Task>) => set((old) => ({ ...old, ...change }));
  const [next, setNext] = useState("");
  const steps = t.steps;
  function add() {
    if (next.trim()) {
      edit({ steps: [...steps, { done: false, text: next.trim() }] });
      setNext("");
    }
  }
  function clean() {
    return {
      ...t,
      title: t.title.trim(),
      updated: Date.now(),
      steps: [...steps, ...(next.trim() ? [{ text: next.trim(), done: false }] : [])].filter((s) =>
        s.text.trim(),
      ),
    };
  }
  return (
    <Modal title={isNew ? "New task" : "Edit task"} icon={isNew ? Plus : Pencil} close={close} wide>
      <Form
        submit={() => save(clean())}
        close={close}
        label={isNew ? "Create task" : "Save changes"}
        tools={
          !isNew && (
            <>
              <button
                type="button"
                className="icon"
                title="Duplicate task"
                onClick={() => duplicate(clean())}
              >
                <Copy />
              </button>
              <button
                type="button"
                className="icon"
                title={t.archived ? "Restore task" : "Archive task"}
                onClick={archive}
              >
                {t.archived ? <ArchiveRestore /> : <Archive />}
              </button>
              <button type="button" className="icon warn" onClick={remove} title="Delete task">
                <Trash2 />
              </button>
            </>
          )
        }
      >
        <Title placeholder="Task title" value={t.title} change={(title) => edit({ title })} />
        <div className="grid3">
          <Select
            label="Status"
            options={stages}
            value={t.stage}
            onChange={(stage) => edit({ stage: stage as Task["stage"] })}
          />
          <Select
            label="Type"
            options={kinds}
            value={t.kind}
            onChange={(kind) => edit({ kind: kind as Task["kind"] })}
          />
          <Select
            label="Priority"
            options={priorities}
            value={t.priority}
            onChange={(priority) => edit({ priority: priority as Task["priority"] })}
          />
          <Select
            label="Zone"
            options={zoneOptions(p)}
            value={t.zone}
            onChange={(zone) => edit({ zone })}
          />
          <Select
            label="Milestone"
            options={phaseOptions(p)}
            value={t.milestone}
            onChange={(milestone) => edit({ milestone })}
          />
          {dateField("Due date", t.date, (date) => edit({ date }))}
        </div>
        {notesField("Description", t.note, (note) => edit({ note }), 3, "What needs to happen?")}
        <div className="field">
          Checklist
          {steps.length > 0 ? " · " + steps.filter((i) => i.done).length + "/" + steps.length : ""}
          <div className="checklist">
            {steps.map((s, i) => (
              <div key={i} className="flex">
                <input
                  type="checkbox"
                  checked={s.done}
                  aria-label={"Complete " + s.text}
                  onChange={() =>
                    edit({ steps: steps.map((v, k) => (i === k ? { ...s, done: !s.done } : v)) })
                  }
                />
                <input
                  aria-label={"Step " + (i + 1)}
                  value={s.text}
                  className={s.done ? "checked" : ""}
                  maxLength={500}
                  onChange={(e) =>
                    edit({
                      steps: steps.map((v, k) => (i === k ? { ...s, text: e.target.value } : v)),
                    })
                  }
                />
                <button
                  className="icon"
                  type="button"
                  title="Remove step"
                  onClick={() => edit({ steps: steps.filter((_, k) => k !== i) })}
                >
                  <X />
                </button>
              </div>
            ))}
            <div className="flex">
              <input
                aria-label="Add a step"
                placeholder="Add a step…"
                maxLength={500}
                value={next}
                onChange={(e) => setNext(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    e.stopPropagation();
                    add();
                  }
                }}
              />
              <button className="icon" title="Add step" type="button" onClick={add}>
                <Plus />
              </button>
            </div>
          </div>
        </div>
        <Cover value={t.cover} change={(cover) => edit({ cover })} />
      </Form>
    </Modal>
  );
}
const trash = (remove?: () => void) =>
  remove && (
    <button type="button" className="icon warn" title="Delete" onClick={remove}>
      <Trash2 />
    </button>
  );
export function ZoneForm({ initial, isNew, save, remove, close }: Props<Zone>) {
  const [z, set] = useState(initial);
  return (
    <Modal title={isNew ? "New zone" : "Edit zone"} icon={MapPin} close={close}>
      <Form
        submit={() => save({ ...z, title: z.title.trim() })}
        close={close}
        label={isNew ? "Create zone" : "Save changes"}
        tools={trash(remove)}
      >
        <Title value={z.title} change={(title) => set({ ...z, title })} placeholder="Zone name" />
        {notesField(
          "Description",
          z.description,
          (description) => set({ ...z, description }),
          3,
          "Setting, difficulty, story…",
        )}
        <div className="field">
          Zone icon
          <div className="choices">
            {icons.map((icon, k) => {
              const I = zoneIcons[k];
              return (
                <button
                  className={z.icon === icon ? "chosen" : ""}
                  style={{ color: z.color }}
                  type="button"
                  key={icon}
                  title={icon}
                  onClick={() => set({ ...z, icon })}
                >
                  <I size={18} />
                </button>
              );
            })}
          </div>
        </div>
        <div className="field">
          Color
          <div className="choices">
            {colors.map((c) => (
              <button
                className="dotchoice"
                type="button"
                aria-label={"Choose " + c}
                style={{ background: c }}
                key={c}
                onClick={() => set({ ...z, color: c })}
              >
                {c === z.color && <Check size={15} />}
              </button>
            ))}
          </div>
        </div>
        <Cover value={z.cover} change={(cover) => set((old) => ({ ...old, cover }))} />
      </Form>
    </Modal>
  );
}
export function ProjectForm({ initial, isNew, save, remove, close }: Props<Project>) {
  const [v, set] = useState(initial);
  return (
    <Modal icon={Layers3} title={isNew ? "New project" : "Project settings"} close={close}>
      <Form
        submit={() => save({ ...v, title: v.title.trim() })}
        close={close}
        label={isNew ? "Create project" : "Save changes"}
        tools={trash(remove)}
      >
        <Title
          placeholder="Project name"
          value={v.title}
          change={(title) => set({ ...v, title })}
        />
        <Cover value={v.cover} change={(cover) => set((old) => ({ ...old, cover }))} />
        <p className="dim">
          {isNew
            ? "Start with an empty board. Your other projects stay in this browser."
            : "Use the project menu to switch games or start a new board."}
        </p>
      </Form>
    </Modal>
  );
}
export function NoteForm({
  initial,
  isNew,
  save,
  remove,
  close,
  project,
}: Props<Note> & { project: Project }) {
  const [v, set] = useState(initial);
  return (
    <Modal title={isNew ? "New note" : "Edit note"} icon={Pencil} close={close} wide>
      <Form
        submit={() => save({ ...v, title: v.title.trim(), updated: Date.now() })}
        close={close}
        label={isNew ? "Create note" : "Save changes"}
        tools={trash(remove)}
      >
        <Title value={v.title} placeholder="Note title" change={(title) => set({ ...v, title })} />
        {notesField(
          "Notes",
          v.body,
          (body) => set({ ...v, body }),
          10,
          "Capture a thought, playtest feedback or links…",
        )}
        <div className="grid2">
          <Select
            label="Zone"
            value={v.zone}
            options={zoneOptions(project)}
            onChange={(zone) => set({ ...v, zone })}
          />
          <label className="flex alignEnd">
            <input
              type="checkbox"
              checked={v.pinned}
              onChange={() => set({ ...v, pinned: !v.pinned })}
            />
            Pin to top
          </label>
        </div>
      </Form>
    </Modal>
  );
}
export function ItemForm({
  initial,
  isNew,
  save,
  remove,
  close,
  zone,
  zones,
}: Omit<Props<Item>, "save"> & {
  zone: Zone;
  zones: Zone[];
  save: (item: Item, target: string) => void;
}) {
  const [target, assign] = useState(zone.id);
  const [v, set] = useState(initial);
  return (
    <Modal title={isNew ? "Add zone content" : "Edit zone content"} icon={Shapes} close={close}>
      <Form
        submit={() => save({ ...v, title: v.title.trim() }, target)}
        close={close}
        label={isNew ? "Add content" : "Save changes"}
        tools={trash(remove)}
      >
        <Title
          value={v.title}
          placeholder="Content name"
          change={(title) => set({ ...v, title })}
        />
        <div className="grid2">
          <Select label="Zone" options={zones} value={target} onChange={assign} />
          <Select
            label="Category"
            value={v.category}
            options={categories}
            onChange={(s) => set({ ...v, category: s as Item["category"] })}
          />
        </div>
        {notesField(
          "Details",
          v.notes,
          (notes) => set({ ...v, notes }),
          5,
          "Where is it found? How does it work?",
        )}
      </Form>
    </Modal>
  );
}
export function PhaseForm({ initial, isNew, save, remove, close }: Props<Phase>) {
  const [v, set] = useState(initial);
  return (
    <Modal title={isNew ? "New milestone" : "Edit milestone"} icon={Route} close={close}>
      <Form
        submit={() => save({ ...v, title: v.title.trim() })}
        close={close}
        label={isNew ? "Create milestone" : "Save changes"}
        tools={trash(remove)}
      >
        <Title
          value={v.title}
          placeholder="Milestone name"
          change={(title) => set({ ...v, title })}
        />
        {dateField("Target date", v.date, (date) => set({ ...v, date }))}
        {notesField(
          "Goal",
          v.notes,
          (notes) => set({ ...v, notes }),
          4,
          "What should be ready by this point?",
        )}
      </Form>
    </Modal>
  );
}
