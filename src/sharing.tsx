import { useState, useEffect, useRef, type ComponentType, type RefObject } from "react";
import { Cloud, Share2, Check, Copy, Eye, Smartphone, Link2Off } from "lucide-react";
import { loadSpace, saveSpace, startSpace, uid, type Project, type Space } from "./model";
import {
  getBoard,
  listen,
  localLink,
  random,
  reconcile,
  setBoard,
  viewKey,
  type Binding,
} from "./sync";
import { Modal } from "./forms";

type AppProps = { initial: Space; failure: boolean; guest?: Project; connected?: boolean };
function Splash({ message, error = false }: { message: string; error?: boolean }) {
  return (
    <main className="loading">
      <div>
        <Cloud size={30} />
        <h2>Outpost</h2>
        <p>{message}</p>
        {error && (
          <>
            <button className="primary" onClick={() => location.reload()}>
              Try again
            </button>
            <button className="secondary" onClick={() => (location.hash = "")}>
              My workspace
            </button>
          </>
        )}
      </div>
    </main>
  );
}
export function Root({ app: App }: { app: ComponentType<AppProps> }) {
  const [state, show] = useState<AppProps>();
  const [error, fail] = useState("");
  useEffect(() => {
    let active = true,
      unsub: (() => void) | undefined;
    const reload = () => location.reload();
    window.addEventListener("hashchange", reload);
    async function boot() {
      const hash = location.hash;
      const m = /^#(edit|view)=([0-9a-f]{64})$/.exec(hash);
      if (hash && !m) {
        fail("The project link is incomplete. Copy the full link from Share.");
        return;
      }
      if (m?.[1] === "view") {
        const token = m[2];
        let version = "",
          request = 0;
        const refresh = async (rev: string | null) => {
          const n = ++request;
          try {
            if (rev === version && version) {
              fail("");
              show((old) => old && { ...old, connected: true });
              return;
            }
            const item = await getBoard(token);
            if (!active || request !== n) return;
            if (!item) {
              version = "";
              show(undefined);
              fail("This link has been turned off or is no longer available.");
              return;
            }
            version = item.rev;
            const p = item.project;
            fail("");
            show({
              initial: { projects: [p], revision: 0, current: p.id },
              guest: p,
              failure: false,
              connected: true,
            });
          } catch {
            if (active && n === request)
              fail("Could not open this link. Check your connection and try again.");
          }
        };
        await refresh(null);
        if (active)
          unsub = listen(token, refresh, () => show((old) => old && { ...old, connected: false }));
        return;
      }
      let space = await loadSpace();
      if (m) {
        const seed = m[2];
        const current = space.projects.find((p) => space.links?.[p.id]?.seed === seed);
        if (current) {
          space = { ...space, current: current.id, revision: space.revision + 1 };
        } else {
          const item = await getBoard(await viewKey(seed));
          if (!item) {
            fail("This edit link is no longer active.");
            return;
          }
          let p = item.project;
          if (space.projects.some((g) => g.id === p.id)) p = { ...p, id: uid() };
          space = {
            ...space,
            projects: [p, ...space.projects],
            current: p.id,
            revision: space.revision + 1,
            links: { ...space.links, [p.id]: { seed, rev: item.rev } },
          };
        }
        await saveSpace(space);
        try {
          sessionStorage.removeItem("outpost-nav");
        } catch {}
        history.replaceState(null, "", location.pathname);
        if ("BroadcastChannel" in window) {
          const ch = new BroadcastChannel("outpost-game-planner-v1");
          ch.postMessage(space.revision);
          ch.close();
        }
      }
      if (active) show({ initial: space, failure: false });
    }
    boot().catch(() => {
      if (location.hash)
        fail("Couldn't connect to this project. Check the link and your connection.");
      else show({ initial: startSpace(), failure: true });
    });
    return () => {
      active = false;
      window.removeEventListener("hashchange", reload);
      unsub?.();
    };
  }, []);
  if (error) return <Splash message={error} error />;
  if (!state) return <Splash message="Opening project…" />;
  return <App {...state} />;
}
type Persist = (space: Space, remote?: boolean) => void;
type Remote = { seed: string; view: string; rev?: string | null; online: boolean };
const empty: Remote = { seed: "", view: "", online: false };
function message(error: unknown) {
  return error instanceof Error && error.message.startsWith("Sync limit")
    ? error.message
    : "Couldn’t sync. Your changes are saved here. Try again when you're online.";
}
export function useSync(
  p: Project,
  guest: boolean,
  ref: RefObject<Space>,
  persist: Persist,
  editing: boolean,
  failed: boolean,
  notify: (s?: string) => void,
) {
  const id = p.id;
  const binding = guest ? undefined : ref.current.links?.[id];
  const seed = binding?.seed;
  const [remote, update] = useState<Remote>(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  const lock = useRef(false);
  const sent = useRef<{ rev: string; game: Project } | null>(null);
  const current = () => ref.current.links?.[id];
  const record = (link?: Binding, game?: Project, copy?: Project) => {
    const space = ref.current,
      links = { ...space.links };
    if (link) links[id] = link;
    else delete links[id];
    const projects = game ? space.projects.map((g) => (g.id === id ? game : g)) : space.projects;
    persist({ ...space, links, projects: copy ? [...projects, copy] : projects }, true);
  };
  useEffect(() => {
    setError("");
    if (!seed || failed) {
      update(empty);
      return;
    }
    let active = true,
      off: (() => void) | undefined;
    update(empty);
    viewKey(seed).then((view) => {
      if (!active) return;
      update({ seed, view, online: false });
      off = listen(
        view,
        (rev) => {
          if (active) {
            update({ seed, view, online: true, rev });
            setError("");
          }
        },
        () => {
          if (active) update((old) => ({ ...old, online: false }));
        },
      );
    });
    return () => {
      active = false;
      off?.();
    };
  }, [id, seed, failed, attempt]);
  const refreshing = remote.seed === seed && remote.online;
  const pending = binding?.pending;
  const needsPull = !!binding && remote.rev !== undefined && remote.rev !== binding.rev;
  const begin = async () => {
    if (lock.current || current() || guest || failed) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const fresh = random(),
        rev = random(16);
      await setBoard(fresh, "new", rev, p);
      const latest = ref.current.projects.find((g) => g.id === id);
      if (latest)
        record({ seed: fresh, rev, ...(latest === p ? {} : { pending: random(16), base: p }) });
    } catch (e) {
      setError(message(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const stop = async () => {
    if (!binding || lock.current || failed || guest) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const last = await getBoard(await viewKey(binding.seed));
      if (last) {
        if (last.rev !== binding.rev) throw new Error("Version changed");
        await setBoard(binding.seed, last.rev, random(16), null);
      }
      if (current()?.seed === binding.seed) record();
      notify("Sharing stopped. This copy stays on your device.");
    } catch (e) {
      setError(message(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  useEffect(() => {
    if (
      !binding ||
      !refreshing ||
      failed ||
      busy ||
      (editing && needsPull) ||
      lock.current ||
      (!needsPull && !pending)
    )
      return;
    let active = true;
    const run = async () => {
      try {
        if (needsPull) {
          if (pending && pending === remote.rev) {
            record({ seed: binding.seed, rev: pending });
            setError("");
            return;
          }
          const data = await getBoard(remote.view);
          if (!active || current() !== binding) return;
          if (!data) {
            record();
            notify("Sharing ended. Your local copy is still here.");
            return;
          }
          const { rev } = data;
          const other = { ...data.project, id };
          if (rev === binding.rev) {
            update((old) => ({ ...old, rev }));
            return;
          }
          if (rev === pending) {
            record({ seed: binding.seed, rev });
          } else if (pending && sent.current?.rev === rev) {
            record({ ...binding, rev, base: sent.current.game });
          } else if (!pending) {
            record({ seed: binding.seed, rev }, other);
            notify();
          } else {
            const merged = binding.base && reconcile(binding.base, p, other);
            if (merged) {
              record({ seed: binding.seed, rev, base: other, pending: random(16) }, merged);
              notify("Merged updates from another device");
            } else {
              record({ seed: binding.seed, rev }, other, {
                ...p,
                id: uid(),
                title: p.title.slice(0, 155) + " (local conflict copy)",
                sample: false,
              });
              notify("Both devices edited the same item. Your version is in a separate project.");
            }
          }
          update((old) => ({ ...old, rev }));
          setError("");
          return;
        }
        if (!pending) return;
        sent.current = { rev: pending, game: p };
        await setBoard(binding.seed, binding.rev, pending, p);
        if (!active || current() !== binding) return;
        record({ seed: binding.seed, rev: pending });
        update((old) => ({ ...old, rev: pending }));
        setError("");
      } catch (e) {
        if (!active) return;
        if (e instanceof Error && e.message === "Version changed") {
          retry((n) => n + 1);
          return;
        }
        setError(message(e));
      }
    };
    const timer = setTimeout(run, needsPull ? 35 : 320);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [binding, refreshing, failed, busy, editing, needsPull, pending, remote, p]);
  useEffect(() => {
    if (!error || !seed || error.startsWith("Sync limit")) return;
    const timer = setTimeout(() => retry((n) => n + 1), 15000);
    return () => clearTimeout(timer);
  }, [error, seed]);
  const state = error
    ? "error"
    : busy
      ? "working"
      : !binding
        ? "local"
        : !refreshing
          ? remote.seed === seed
            ? "off"
            : "working"
          : pending || needsPull
            ? "working"
            : "ok";
  const label = {
    local: "",
    ok: "Synced",
    working: "Syncing…",
    off: pending ? "Saved offline" : "Connecting…",
    error: "Sync paused",
  }[state];
  return {
    state,
    label,
    begin,
    stop,
    busy,
    failed,
    warning: error,
    again: () => retry((n) => n + 1),
    view: binding && remote.seed === seed && remote.view ? localLink("view", remote.view) : "",
    edit: binding ? localLink("edit", binding.seed) : "",
  };
}
export function FinishSync({
  project,
  space,
  save,
}: {
  project: Project;
  space: RefObject<Space>;
  save: Persist;
}) {
  useSync(project, false, space, save, false, false, () => {});
  return null;
}
function CopyLink({ url, label }: { url: string; label: string }) {
  const [copied, set] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="copyLine">
      <input
        readOnly
        value={url}
        ref={input}
        aria-label={label}
        onFocus={(e) => e.target.select()}
      />
      <button
        type="button"
        aria-label={"Copy " + label}
        className="secondary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
          } catch {
            input.current?.focus();
            input.current?.select();
            if (!document.execCommand("copy")) return;
          }
          set(true);
          setTimeout(() => set(false), 2000);
        }}
      >
        {copied ? <Check /> : <Copy />}
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}
export function SharePanel({
  sync: s,
  project,
  close,
}: {
  sync: ReturnType<typeof useSync>;
  project: Project;
  close: () => void;
}) {
  const [confirm, ask] = useState(false);
  return (
    <Modal title="Share & sync" icon={Share2} close={s.busy ? () => {} : close}>
      <div className="fields shareLinks">
        {s.failed ? (
          <p className="error">Local storage is unavailable. Download a backup before reloading.</p>
        ) : !s.edit ? (
          <>
            <section>
              <h3>
                <Cloud />
                Sync {project.title}
              </h3>
              <p>
                Save an encrypted copy in Firebase and get two links. One lets people follow the
                whole project, including notes, images and archived tasks. Keep the edit link for
                your own devices.
              </p>
            </section>
            <button className="primary" disabled={s.busy} onClick={s.begin}>
              {s.busy ? "Connecting…" : "Enable sync & create links"}
            </button>
          </>
        ) : (
          <>
            <section>
              <h3>
                <Eye />
                View link
              </h3>
              <p>
                Anyone with this link can see the whole project and follow updates. They can’t make
                edits.
              </p>
              {s.view && <CopyLink url={s.view} label="view link" />}
            </section>
            <hr />
            <details>
              <summary>My devices · private edit link</summary>
              <div>
                <h3>
                  <Smartphone />
                  Open on another device
                </h3>
                <p>
                  <strong>Keep this private.</strong> Anyone with this link can edit the project or
                  stop sharing. Save it somewhere safe for recovery.
                </p>
                <CopyLink url={s.edit} label="edit link" />
              </div>
            </details>
            <hr />
            {confirm ? (
              <>
                <p>Both links will stop working. This device will keep its local copy.</p>
                <div className="cloudAction">
                  <button className="subtle" disabled={s.busy} onClick={() => ask(false)}>
                    Cancel
                  </button>
                  <button className="primary danger" disabled={s.busy} onClick={s.stop}>
                    {s.busy ? "Stopping…" : "Turn off both links"}
                  </button>
                </div>
              </>
            ) : (
              <div className="cloudAction">
                <span className="dim">{s.label}</span>
                <button className="subtle stop" disabled={s.busy} onClick={() => ask(true)}>
                  <Link2Off size={15} />
                  Stop sharing
                </button>
              </div>
            )}
          </>
        )}
        {s.warning && (
          <p role="alert" className="error">
            {s.warning}
          </p>
        )}
        {s.edit && (s.warning || s.state === "off") && (
          <button className="secondary" onClick={s.again}>
            Reconnect
          </button>
        )}
      </div>
    </Modal>
  );
}
