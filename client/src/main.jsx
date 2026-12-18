import React, {
  useState,
  useEffect,
  useRef,
  useContext,
  createContext,
} from "react";
import { createRoot } from "react-dom/client";
import { configureStore, createSlice } from "@reduxjs/toolkit";
import { Provider, useDispatch, useSelector } from "react-redux";
import { io } from "socket.io-client";
import {
  Home,
  Compass,
  Users,
  FolderGit2,
  MessageCircle,
  Bell,
  Bookmark,
  Settings,
  Code2,
  Heart,
  Search,
  Moon,
  Sun,
  LogOut,
  Plus,
  Send,
  Trash2,
  BarChart3,
  Menu,
  ShieldCheck,
  Edit3,
  Share2,
  Flag,
  UserPlus,
  Image,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  X,
  ExternalLink,
  Hash,
  Check,
  Globe,
  Lock,
  Terminal,
  Layers,
  Eye,
  MoreHorizontal,
} from "lucide-react";
import "./style.css";
const base = (import.meta.env.VITE_API_URL || "http://localhost:4000").replace(
  /\/$/,
  "",
);
const slice = createSlice({
  name: "session",
  initialState: {
    token: sessionStorage.getItem("dc-token"),
    dark: localStorage.getItem("dc-theme") !== "light",
  },
  reducers: {
    setToken: (s, a) => {
      s.token = a.payload;
    },
    toggleTheme: (s) => {
      s.dark = !s.dark;
    },
  },
});
const store = configureStore({ reducer: slice.reducer });
const { setToken, toggleTheme } = slice.actions;
const api = async (path, method = "GET", body) => {
  const t = store.getState().token;
  const r = await fetch(base + "/api" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(t ? { Authorization: "Bearer " + t } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = await r
    .json()
    .catch(() => ({ error: "Unexpected server response" }));
  if (!r.ok) {
    if (r.status === 401 && t && !["/login", "/register"].includes(path)) {
      sessionStorage.removeItem("dc-token");
      store.dispatch(setToken(null));
    }
    throw Error(data.error || "Request failed");
  }
  return data;
};
function session(token) {
  if (token) sessionStorage.setItem("dc-token", token);
  else sessionStorage.removeItem("dc-token");
  store.dispatch(setToken(token));
}
const Ctx = createContext();
const useApp = () => useContext(Ctx);
const ids = (x) => String(x?._id ?? x);
const has = (a, x) => (a || []).some((y) => ids(y) === ids(x));
const date = (x) =>
  new Date(x).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
const safeLink = (s) => {
  try {
    return ["http:", "https:"].includes(new URL(s).protocol) ? s : "";
  } catch {
    return "";
  }
};
const csv = (s) =>
  (s || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
const nav = [
  ["Feed", Home],
  ["Explore", Compass],
  ["Network", Users],
  ["Projects", FolderGit2],
  ["Discussions", Code2],
  ["Communities", Layers],
  ["Messages", MessageCircle],
  ["Notifications", Bell],
  ["Bookmarks", Bookmark],
  ["Dashboard", BarChart3],
  ["Settings", Settings],
];
const Avatar = ({ user = {}, size = 42, online = false }) => (
  <span
    className="avatar"
    style={{ width: size, height: size, fontSize: size / 3.2 }}
  >
    {user?.avatar ? (
      <img
        src={user.avatar}
        alt=""
        onError={(e) => {
          e.target.style.display = "none";
        }}
      />
    ) : (
      <span>
        {(user?.name || "DC")
          .split(" ")
          .map((w) => w[0])
          .join("")
          .slice(0, 2)
          .toUpperCase()}
      </span>
    )}
    {online && <i />}
  </span>
);
const Empty = ({
  title = "Nothing here yet",
  body = "New activity will appear here.",
}) => (
  <div className="empty">
    <Code2 size={28} />
    <h3>{title}</h3>
    <p>{body}</p>
  </div>
);
const Skeleton = () => (
  <div className="panel skeleton">
    <div />
    <div />
    <div />
  </div>
);
const IconButton = ({
  icon: Icon,
  label,
  onClick,
  active = false,
  children,
}) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    onClick={onClick}
    className={"iconbtn " + (active ? "selected" : "")}
  >
    <Icon size={18} />
    {children}
  </button>
);
const Field = ({ label, children, ...props }) => (
  <label className="field">
    {label}
    {children || <input {...props} />}
  </label>
);
function useData(path, revision = 0) {
  const [data, setData] = useState(null),
    [loading, setLoading] = useState(true),
    { toast } = useApp();
  useEffect(() => {
    let alive = true;
    setLoading(true);
    if (!path) {
      setLoading(false);
      setData(null);
      return;
    }
    api(path)
      .then((x) => {
        if (alive) setData(x);
      })
      .catch((e) => {
        if (alive) {
          toast(e.message, "error");
          setData(null);
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [path, revision]);
  return { data, loading, setData };
}
function Upload({ onChange, label = "Upload image" }) {
  const { config, run } = useApp();
  const [busy, setBusy] = useState(false);
  return config.upload ? (
    <label className="upload">
      <Image size={17} />
      {busy ? "Uploading…" : label}
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        disabled={busy}
        onChange={async (e) => {
          const f = e.target.files[0];
          if (!f) return;
          setBusy(true);
          await run(async () => {
            if (f.size > 5e6) throw Error("Select an image under 5 MB");
            const file = await new Promise((r, j) => {
              const reader = new FileReader();
              reader.onload = () => r(reader.result);
              reader.onerror = j;
              reader.readAsDataURL(f);
            });
            const result = await api("/upload", "POST", { file });
            onChange(result.url);
          }, "Image uploaded");
          setBusy(false);
        }}
      />
    </label>
  ) : (
    <span className="muted tiny">
      Image upload available when Cloudinary is configured.
    </span>
  );
}
class PageBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error, info) {
    console.error(
      "DevConnect page rendering error:",
      error,
      info.componentStack,
    );
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="panel stack" role="alert">
        <h2>Something went wrong on this page</h2>
        <p>
          Retry this page or return to your feed. Your account and saved data
          are unchanged.
        </p>
        <div className="row">
          <button
            className="primary"
            onClick={() => {
              this.props.onRetry();
              this.setState({ failed: false });
            }}
          >
            Retry page
          </button>
          <button className="secondary" onClick={this.props.onHome}>
            Back to feed
          </button>
        </div>
      </div>
    );
  }
}
const defaultRoute = {
  page: "Feed",
  query: "",
  profile: null,
  community: null,
};
function normalizeRoute(route) {
  const pages = [...nav.map(([name]) => name), "Admin", "Profile", "Community"];
  if (!route || !pages.includes(route.page)) return { ...defaultRoute };
  if (route.page === "Profile" && !route.profile) return { ...defaultRoute };
  if (route.page === "Community" && !route.community?._id)
    return { ...defaultRoute };
  return {
    page: route.page,
    query: typeof route.query === "string" ? route.query : "",
    profile: route.profile || null,
    community: route.community || null,
  };
}
function App() {
  const token = useSelector((s) => s.token),
    dark = useSelector((s) => s.dark),
    dispatch = useDispatch();
  const initialRoute = useRef(normalizeRoute(history.state?.dcRoute)).current;
  const [me, setMe] = useState(null),
    [ready, setReady] = useState(!token),
    [config, setConfig] = useState({}),
    [page, setPage] = useState(initialRoute.page),
    [query, setQuery] = useState(initialRoute.query),
    [rev, setRev] = useState(0),
    [notice, setNotice] = useState(null),
    [modal, setModal] = useState(null),
    [mobile, setMobile] = useState(false),
    [profile, setProfile] = useState(initialRoute.profile),
    [community, setCommunity] = useState(initialRoute.community),
    [socket, setSocket] = useState(null),
    [presence, setPresence] = useState({}),
    [unread, setUnread] = useState(0);
  const timeout = useRef();
  const toast = (message, type = "success") => {
    setNotice({ message, type });
    clearTimeout(timeout.current);
    timeout.current = setTimeout(() => setNotice(null), 4000);
  };
  const refresh = () => setRev((n) => n + 1);
  const run = async (fn, msg) => {
    try {
      await fn();
      if (msg) toast(msg);
      return true;
    } catch (e) {
      toast(e.message, "error");
      return false;
    }
  };
  const mutate = (path, method = "POST", body, msg) =>
    run(async () => {
      await api(path, method, body);
      refresh();
      await api("/me").then(setMe);
    }, msg);
  const applyRoute = (route) => {
    const next = normalizeRoute(route);
    setPage(next.page);
    setQuery(next.query);
    setProfile(next.profile);
    setCommunity(next.community);
    setMobile(false);
    setModal(null);
  };
  const navigate = (route, { replace = false } = {}) => {
    const next = normalizeRoute(route);
    const current = normalizeRoute(history.state?.dcRoute);
    const sameRoute =
      current.page === next.page &&
      current.query === next.query &&
      current.profile === next.profile &&
      current.community?._id === next.community?._id;
    const state = { ...history.state, dcRoute: next };
    if (replace || sameRoute) history.replaceState(state, "");
    else history.pushState(state, "");
    applyRoute(next);
  };
  const go = (p, nextCommunity = null) =>
    navigate({ ...defaultRoute, page: p, community: nextCommunity });
  const viewProfile = (id) =>
    navigate({ ...defaultRoute, page: "Profile", profile: ids(id) });
  const search = (value) =>
    navigate(
      { ...defaultRoute, page: "Explore", query: value },
      { replace: page === "Explore" },
    );
  useEffect(() => {
    history.replaceState({ ...history.state, dcRoute: initialRoute }, "");
    const onPopState = (event) => applyRoute(event.state?.dcRoute);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
  const report = (targetType, target, contentId) =>
    setModal({
      title: "Report " + targetType,
      content: (
        <ReportForm
          targetType={targetType}
          target={target}
          contentId={contentId}
        />
      ),
    });
  useEffect(() => {
    localStorage.setItem("dc-theme", dark ? "dark" : "light");
  }, [dark]);
  useEffect(() => {
    api("/config")
      .then(setConfig)
      .catch(() => {});
    const p = new URLSearchParams(location.search);
    if (p.get("oauth")) {
      history.replaceState(history.state, "", location.pathname);
      api("/oauth/exchange", "POST", { code: p.get("oauth") })
        .then((x) => session(x.token))
        .catch((e) => toast(e.message, "error"));
    }
    if (p.get("oauthError")) {
      history.replaceState(history.state, "", location.pathname);
      toast(p.get("oauthError"), "error");
    }
  }, []);
  useEffect(() => {
    let alive = true;
    if (!token) {
      setMe(null);
      setReady(true);
      return;
    }
    setReady(false);
    api("/me")
      .then((x) => {
        if (alive) setMe(x);
      })
      .catch(() => {
        if (alive) session(null);
      })
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, [token]);
  useEffect(() => {
    if (!token) return;
    const s = io(base, { auth: { token } });
    setSocket(s);
    s.on("notice", () => {
      setUnread((n) => n + 1);
      refresh();
    });
    s.on("presence", (p) =>
      setPresence((old) => ({ ...old, [p.id]: p.online })),
    );
    return () => {
      s.disconnect();
      setSocket(null);
    };
  }, [token]);
  useEffect(() => {
    if (!me) return;
    api("/notices")
      .then((x) => setUnread(x.filter((n) => !n.read).length))
      .catch(() => {});
  }, [!!me, rev]);
  const ctx = {
    me,
    setMe,
    config,
    run,
    mutate,
    toast,
    refresh,
    rev,
    go,
    viewProfile,
    report,
    setModal,
    socket,
    presence,
    community,
    setCommunity,
  };
  return (
    <Ctx.Provider value={ctx}>
      <div className={dark ? "app" : "app light"}>
        {!ready ? (
          <div className="center">Loading DevConnect…</div>
        ) : !me ||
          ["verify", "reset"].includes(
            new URLSearchParams(location.search).get("action"),
          ) ? (
          <Auth />
        ) : (
          <>
            <header>
              <button
                className="mobile iconbtn"
                onClick={() => setMobile(!mobile)}
                aria-label="Open navigation"
              >
                <Menu />
              </button>
              <button className="brand" onClick={() => go("Feed")}>
                <Code2 />
                dev<span>connect</span>
                <i>.</i>
              </button>
              <form
                className="search"
                onSubmit={(e) => {
                  e.preventDefault();
                  search(query);
                }}
              >
                <Search size={19} />
                <input
                  aria-label="Global search"
                  placeholder="Search developers, posts, technologies…"
                  value={query}
                  onChange={(e) => {
                    search(e.target.value);
                  }}
                />
              </form>
              <IconButton
                icon={dark ? Sun : Moon}
                label="Toggle theme"
                onClick={() => dispatch(toggleTheme())}
              />
              <button
                className="iconbtn bell"
                onClick={() => go("Notifications")}
                aria-label="Notifications"
              >
                <Bell size={21} />
                {unread > 0 && <b>{Math.min(unread, 99)}</b>}
              </button>
              <button
                className="avatarbutton"
                onClick={() => viewProfile(me._id)}
              >
                <Avatar user={me} />
              </button>
            </header>
            <div className="layout">
              <aside className={"sidebar " + (mobile ? "open" : "")}>
                <button className="profile" onClick={() => viewProfile(me._id)}>
                  <Avatar user={me} size={46} />
                  <div>
                    <b>{me.name}</b>
                    <small>@{me.username}</small>
                  </div>
                </button>
                <small className="sectionlabel">WORKSPACE</small>
                {[
                  ...nav,
                  ...(me.role === "admin" ? [["Admin", ShieldCheck]] : []),
                ].map(([n, I]) => (
                  <button
                    key={n}
                    className={"nav " + (page === n ? "active" : "")}
                    onClick={() => go(n)}
                  >
                    <I size={19} />
                    {n}
                    {n === "Notifications" && unread > 0 && (
                      <span className="count">{unread}</span>
                    )}
                  </button>
                ))}
                <div className="sidebarfoot">
                  <button
                    className="nav"
                    onClick={() =>
                      run(async () => {
                        await api("/logout", "POST");
                        navigate(defaultRoute, { replace: true });
                        session(null);
                      }, "Signed out")
                    }
                  >
                    <LogOut size={19} />
                    Sign out
                  </button>
                </div>
              </aside>
              <main
                key={
                  page === "Profile"
                    ? profile
                    : page === "Community"
                      ? community?._id
                      : page
                }
              >
                <PageBoundary onRetry={refresh} onHome={() => go("Feed")}>
                  {page === "Feed" && <Feed />}
                  {page === "Explore" && <Explore query={query} />}
                  {page === "Network" && <Network />}
                  {page === "Projects" && <Feed kind="project" />}
                  {page === "Discussions" && <Feed kind="discussion" />}
                  {page === "Communities" && <Communities />}
                  {page === "Community" && (
                    <Feed kind="discussion" community={community} />
                  )}{" "}
                  {page === "Messages" && <Messages />}
                  {page === "Notifications" && <Notifications />}
                  {page === "Bookmarks" && <Feed saved />}
                  {page === "Dashboard" && <Dashboard />}
                  {page === "Settings" && <SettingsPage />}
                  {page === "Profile" && <Profile id={profile} />}{" "}
                  {page === "Admin" && me.role === "admin" && <Admin />}
                  {page === "Admin" && me.role !== "admin" && (
                    <Empty title="Admin access required" />
                  )}
                </PageBoundary>
              </main>
              <PageBoundary onRetry={refresh} onHome={() => go("Feed")}>
                <RightRail />
              </PageBoundary>
            </div>
          </>
        )}
        {notice && (
          <div role="status" className={"toast " + notice.type}>
            <span>{notice.type === "error" ? "!" : "✓"}</span>
            {notice.message}
            <IconButton
              icon={X}
              label="Dismiss"
              onClick={() => setNotice(null)}
            />
          </div>
        )}
        {modal && (
          <div className="modalback" onClick={() => setModal(null)}>
            <div
              className="panel modal"
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="row">
                <h2>{modal.title}</h2>
                <span className="push" />
                <IconButton
                  icon={X}
                  label="Close"
                  onClick={() => setModal(null)}
                />
              </div>
              {modal.content}
            </div>
          </div>
        )}
      </div>
    </Ctx.Provider>
  );
}
function Auth() {
  const { config, run, toast } = useApp();
  const p = new URLSearchParams(location.search);
  const [mode, setMode] = useState(
      p.get("action") === "reset"
        ? "reset"
        : p.get("action") === "verify"
          ? "verify"
          : "login",
    ),
    [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const data = Object.fromEntries(new FormData(e.target));
    await run(async () => {
      if (mode === "forgot") {
        await api("/forgot", "POST", data);
        toast("If the account exists, a reset email has been sent");
        setMode("login");
      } else if (["verify", "reset"].includes(mode)) {
        await api("/action", "POST", {
          kind: mode,
          token: p.get("token"),
          password: data.password,
        });
        history.replaceState(history.state, "", location.pathname);
        toast(mode === "verify" ? "Email verified" : "Password updated");
        if (mode === "reset") session(null);
        setMode("login");
      } else {
        const result = await api(
          mode === "register" ? "/register" : "/login",
          "POST",
          data,
        );
        session(result.token);
      }
    });
    setBusy(false);
  };
  return (
    <div className="landing">
      <section className="landingcopy">
        <div className="brand">
          <Code2 />
          dev<span>connect</span>
          <i>.</i>
        </div>
        <div className="livepill">
          <span /> The developer community
        </div>
        <h1>
          Good code.
          <br />
          Great people.
          <br />
          <em>Build together.</em>
        </h1>
        <p>
          Share what you're building, find developers who share your interests,
          and turn ideas into real projects.
        </p>
        <div className="mockcard">
          <div className="row">
            <span className="fakeav">
              <Terminal />
            </span>
            <div>
              <b>Find collaborators</b>
              <small>Build something together</small>
            </div>
            <span className="push status">Open to work</span>
          </div>
          <h3>From an idea to a team.</h3>
          <div className="tags">
            <span>React</span>
            <span>Node.js</span>
            <span>Open source</span>
          </div>
          <div className="linebar" />
        </div>
      </section>
      <form className="panel auth" onSubmit={submit}>
        <h2>
          {
            {
              login: "Welcome back",
              register: "Join DevConnect",
              forgot: "Reset your password",
              reset: "Choose a new password",
              verify: "Verify your email",
            }[mode]
          }
        </h2>
        <p>
          {mode === "register"
            ? "Create your developer profile."
            : mode === "login"
              ? "Sign in to your workspace."
              : "Complete your account action."}
        </p>
        {mode === "register" && (
          <>
            <Field label="Full name" name="name" required />
            <Field
              label="Username"
              name="username"
              required
              pattern="\w{3,30}"
            />
          </>
        )}
        {["login", "register", "forgot"].includes(mode) && (
          <Field label="Email address" name="email" type="email" required />
        )}
        {["login", "register", "reset"].includes(mode) && (
          <Field
            label="Password"
            name="password"
            type="password"
            required
            minLength={mode === "login" ? 1 : 8}
          />
        )}
        <button disabled={busy} className="primary">
          {busy
            ? "Please wait…"
            : {
                login: "Sign in",
                register: "Create account",
                forgot: "Send reset link",
                reset: "Update password",
                verify: "Verify email",
              }[mode]}
        </button>
        {mode === "login" && config.email && (
          <button
            type="button"
            className="plain"
            onClick={() => setMode("forgot")}
          >
            Forgot password?
          </button>
        )}
        {mode === "login" && config.oauth?.length > 0 && (
          <div className="oauth">
            {config.oauth.map((p) => (
              <a
                key={p}
                className="secondary"
                href={base + "/api/oauth/" + p + "/start"}
              >
                Continue with {p === "google" ? "Google" : "GitHub"}
              </a>
            ))}
          </div>
        )}
        <button
          type="button"
          className="plain"
          onClick={() => setMode(mode === "login" ? "register" : "login")}
        >
          {mode === "login" ? "New here? Create an account" : "Back to sign in"}
        </button>
      </form>
    </div>
  );
}
function Heading({ title, body, action }) {
  return (
    <div className="heading">
      <div>
        <h1>{title}</h1>
        {body && <p>{body}</p>}
      </div>
      {action}
    </div>
  );
}
function RightRail() {
  const { me, rev, go, viewProfile } = useApp();
  const { data: people } = useData("/users", rev),
    { data: trending } = useData("/trending", rev);
  return (
    <aside className="right">
      <div className="panel accent">
        <div className="row">
          <FolderGit2 size={23} />
          <span className="pill">COLLABORATE</span>
        </div>
        <h2>
          Build something
          <br />
          worth shipping.
        </h2>
        <p>Find projects that match your skills and interests.</p>
        <button className="primary" onClick={() => go("Projects")}>
          Explore projects <ExternalLink size={14} />
        </button>
      </div>
      <div className="panel">
        <div className="sectionhead">
          <h3>Discover developers</h3>
          <Users size={17} />
        </div>
        {(people || [])
          .filter((p) => !has(me.following, p))
          .slice(0, 4)
          .map((p) => (
            <button
              className="person personlink"
              key={p._id}
              onClick={() => viewProfile(p._id)}
            >
              <Avatar user={p} size={36} />
              <div>
                <b>{p.name}</b>
                <small>@{p.username}</small>
              </div>
              <UserPlus size={17} />
            </button>
          ))}
        {people?.length === 0 && (
          <p className="muted">Invite a developer to join.</p>
        )}
        <button className="plain" onClick={() => go("Network")}>
          View network →
        </button>
      </div>
      <div className="panel">
        <div className="sectionhead">
          <h3>Trending technologies</h3>
          <Hash size={17} />
        </div>
        {trending?.length ? (
          trending.map((t) => (
            <div className="trend" key={t._id}>
              <b>#{t._id}</b>
              <small>{t.count} posts</small>
            </div>
          ))
        ) : (
          <p className="muted">Tags will appear as developers publish.</p>
        )}
      </div>
      <small>DevConnect · Built for developers</small>
    </aside>
  );
}
function Feed({ kind = "post", saved = false, community = null }) {
  const { me, rev, setModal } = useApp();
  const [tab, setTab] = useState("latest"),
    [offset, setOffset] = useState(0),
    [tag, setTag] = useState("");
  const [open, setOpen] = useState(false);
  const path =
    "/content?kind=" +
    (saved ? "" : kind) +
    "&saved=" +
    saved +
    "&page=" +
    offset +
    "&sort=" +
    tab +
    "&feed=" +
    (tab === "following" ? "following" : "") +
    "&tag=" +
    encodeURIComponent(tag) +
    "&open=" +
    open +
    (community ? "&community=" + community._id : "");
  const { data, loading } = useData(path, rev);
  const label =
    kind === "project"
      ? "Projects"
      : kind === "discussion"
        ? "Discussions"
        : "Feed";
  return (
    <>
      <Heading
        title={
          saved
            ? "Bookmarks"
            : community
              ? community.name
              : kind === "post"
                ? "Good to see you, " + me.name.split(" ")[0] + "!"
                : label
        }
        body={
          saved
            ? "Your saved posts, discussions and projects."
            : kind === "project"
              ? "Discover projects and find your next collaboration."
              : kind === "discussion"
                ? "Ask questions, share resources and learn together."
                : "See what your developer community is building."
        }
        action={
          !saved && (
            <button
              className="primary"
              onClick={() =>
                setModal({
                  title:
                    kind === "project"
                      ? "Publish a project"
                      : kind === "discussion"
                        ? "Start a discussion"
                        : "Create a post",
                  content: <Composer kind={kind} community={community} />,
                })
              }
            >
              <Plus size={18} /> Create
            </button>
          )
        }
      />
      {!saved && (
        <div
          className="panel quickcompose"
          onClick={() =>
            setModal({
              title: "Create " + kind,
              content: <Composer kind={kind} community={community} />,
            })
          }
        >
          <Avatar user={me} />
          <button className="composeprompt">
            {kind === "project"
              ? "What are you building?"
              : kind === "discussion"
                ? "What would you like to ask?"
                : "Share something with the community…"}
          </button>
          <Code2 size={20} />
          <Image size={20} />
        </div>
      )}
      <div className="toolbar">
        <div className="tabs">
          {[
            "latest",
            "trending",
            ...(kind === "post" && !saved ? ["following"] : []),
          ].map((x) => (
            <button
              key={x}
              className={tab === x ? "active" : ""}
              onClick={() => {
                setTab(x);
                setOffset(0);
              }}
            >
              {x}
            </button>
          ))}
        </div>
        {kind === "project" && (
          <label className="inlinecheck">
            <input
              type="checkbox"
              checked={open}
              onChange={(e) => {
                setOpen(e.target.checked);
                setOffset(0);
              }}
            />
            Open only
          </label>
        )}
        <input
          className="filter"
          aria-label="Filter by tag"
          placeholder="Filter tag"
          value={tag}
          onChange={(e) => {
            setTag(e.target.value);
            setOffset(0);
          }}
        />
      </div>
      {loading ? (
        <>
          <Skeleton />
          <Skeleton />
        </>
      ) : data?.length ? (
        data.map((c) => <Post key={c._id} c={c} />)
      ) : (
        <div className="panel">
          <Empty
            title={
              saved
                ? "No saved items"
                : "No " +
                  (kind === "post" ? "posts" : label.toLowerCase()) +
                  " yet"
            }
            body="Start the conversation or explore the community."
          />
        </div>
      )}
      <div className="pagination">
        <button disabled={!offset} onClick={() => setOffset((x) => x - 1)}>
          ← Previous
        </button>
        <span>Page {offset + 1}</span>
        <button
          disabled={!data || data.length < 20}
          onClick={() => setOffset((x) => x + 1)}
        >
          Next →
        </button>
      </div>
    </>
  );
}
function Composer({ kind = "post", item, community }) {
  const { run, refresh, setModal } = useApp();
  const [image, setImage] = useState(item?.image || ""),
    [busy, setBusy] = useState(false);
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const d = Object.fromEntries(new FormData(e.target));
        const ok = await run(
          async () => {
            await api(
              item ? "/content/" + item._id : "/content",
              item ? "PATCH" : "POST",
              {
                ...d,
                kind,
                tags: csv(d.tags),
                image,
                open: d.open === "on",
                community: community?._id || item?.community,
              },
            );
            refresh();
            setModal(null);
          },
          item ? "Changes saved" : "Published",
        );
        setBusy(false);
      }}
    >
      {kind !== "post" && (
        <Field label="Title" name="title" defaultValue={item?.title} required />
      )}
      <Field label={kind === "project" ? "Project description" : "Content"}>
        <textarea
          name="body"
          required
          rows={5}
          defaultValue={item?.body}
          placeholder="Tell the community about it…"
        />
      </Field>
      <Field label="Code snippet (optional)">
        <textarea
          name="code"
          className="codeinput"
          defaultValue={item?.code}
          placeholder="Paste code here"
        />
      </Field>
      <Field
        label="Technologies or tags"
        name="tags"
        defaultValue={item?.tags?.join(", ")}
        placeholder="React, TypeScript, MongoDB"
      />
      <Field
        label="Resource or GitHub URL"
        name="link"
        type="url"
        defaultValue={item?.link}
      />
      <Field label="Image URL">
        <input
          type="url"
          value={image}
          onChange={(e) => setImage(e.target.value)}
        />
      </Field>
      <Upload onChange={setImage} />
      {image && (
        <img className="imagepreview" src={image} alt="Upload preview" />
      )}
      {kind === "project" && (
        <label className="inlinecheck">
          <input
            name="open"
            type="checkbox"
            defaultChecked={item?.open !== false}
          />
          Open for collaboration
        </label>
      )}
      <button className="primary" disabled={busy}>
        {busy ? "Saving…" : item ? "Save changes" : "Publish"}
      </button>
    </form>
  );
}
function ReportForm({ targetType, target, contentId }) {
  const { run, refresh, setModal } = useApp();
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          await api("/report", "POST", {
            targetType,
            target,
            contentId,
            reason: e.target.reason.value,
          });
          refresh();
          setModal(null);
        }, "Report submitted for review");
      }}
    >
      <Field label="Reason">
        <textarea
          name="reason"
          required
          placeholder="Explain why this should be reviewed"
        />
      </Field>
      <button className="primary">Submit report</button>
    </form>
  );
}
function Post({ c, detail = false }) {
  const { me, mutate, viewProfile, setModal, report, run, refresh } = useApp();
  const [show, setShow] = useState(false),
    [reply, setReply] = useState(null),
    [menu, setMenu] = useState(false);
  const mine = ids(c.author) === me._id;
  const a = (action, body, msg) =>
    mutate("/content/" + c._id + "/" + action, "POST", body, msg);
  return (
    <article className="panel post">
      <div className="row">
        <button className="avatarbutton" onClick={() => viewProfile(c.author)}>
          <Avatar user={c.author} />
        </button>
        <button className="personname" onClick={() => viewProfile(c.author)}>
          <b>{c.author?.name || "Former developer"}</b>
          <small>
            @{c.author?.username} · {date(c.createdAt)}
          </small>
        </button>
        <span className="push" />
        <div className="relative">
          <IconButton
            icon={MoreHorizontal}
            label="Post options"
            onClick={() => setMenu(!menu)}
          />
          {menu && (
            <div className="dropdown">
              {mine && (
                <>
                  <button
                    onClick={() => {
                      setMenu(false);
                      setModal({
                        title: "Edit " + c.kind,
                        content: <Composer kind={c.kind} item={c} />,
                      });
                    }}
                  >
                    <Edit3 size={15} /> Edit
                  </button>
                  <button
                    onClick={() => {
                      setMenu(false);
                      if (confirm("Delete this item?"))
                        mutate(
                          "/content/" + c._id,
                          "DELETE",
                          undefined,
                          "Deleted",
                        );
                    }}
                  >
                    <Trash2 size={15} /> Delete
                  </button>
                </>
              )}
              <button
                onClick={() => {
                  setMenu(false);
                  report("content", c._id);
                }}
              >
                <Flag size={15} /> Report
              </button>
            </div>
          )}
        </div>
      </div>
      {c.kind === "project" && (
        <div className="row projectlabel">
          <span className={"pill " + (c.open ? "green" : "")}>
            {c.open ? "Open to collaboration" : "Closed"}
          </span>
          <small>
            <Eye size={13} /> {c.views || 0} views
          </small>
          {!detail && (
            <button
              className="plain"
              onClick={() =>
                setModal({
                  title: "Project details",
                  content: <ProjectDetail id={c._id} />,
                })
              }
            >
              View project
            </button>
          )}
        </div>
      )}
      {c.title && <h2>{c.title}</h2>}
      <p className="body">{c.body}</p>
      {c.code && (
        <pre>
          <code>{c.code}</code>
        </pre>
      )}
      {c.image && (
        <img
          className="postimage"
          src={c.image}
          alt="Shared content"
          loading="lazy"
        />
      )}
      {c.link && (
        <a
          className="resource"
          href={safeLink(c.link) || undefined}
          target="_blank"
          rel="noreferrer"
        >
          <ExternalLink size={17} />
          <span>{c.link}</span>
        </a>
      )}
      {c.repost && (
        <div className="quoted">
          <small>Shared from @{c.repost.author?.username}</small>
          <b>{c.repost.title}</b>
          <p>{c.repost.body}</p>
        </div>
      )}
      <div className="tags">
        {c.tags?.map((t, i) => (
          <span key={i}>#{t}</span>
        ))}
      </div>
      <div className="actions">
        <IconButton
          icon={Heart}
          label="Like"
          active={has(c.likes, me._id)}
          onClick={() => a("like")}
        >
          {c.likes.length}
        </IconButton>
        <IconButton
          icon={MessageCircle}
          label="Comments"
          onClick={() => setShow(!show)}
        >
          {c.comments.length}
        </IconButton>
        {c.kind === "post" && !c.repost && (
          <IconButton
            icon={Share2}
            label="Repost"
            onClick={() => {
              if (confirm("Share this post with your followers?"))
                a("repost", {}, "Reposted");
            }}
          />
        )}
        <span className="push" />
        <IconButton
          icon={Bookmark}
          label="Bookmark"
          active={has(me.saved, c._id)}
          onClick={() =>
            a(
              "save",
              undefined,
              has(me.saved, c._id) ? "Removed bookmark" : "Bookmarked",
            )
          }
        />
      </div>
      {c.kind === "project" && (
        <div className="projectteam">
          {c.collaborators?.length > 0 && (
            <div className="row">
              <small>Team</small>
              {c.collaborators.map((u) => (
                <button
                  className="avatarbutton"
                  key={u._id}
                  onClick={() => viewProfile(u)}
                >
                  <Avatar user={u} size={28} />
                </button>
              ))}
            </div>
          )}
          {!mine && has(c.invites, me._id) ? (
            <div className="row">
              <button
                className="primary"
                onClick={() => a("accept-invite", {}, "Invitation accepted")}
              >
                Accept invitation
              </button>
              <button onClick={() => a("decline-invite")}>Decline</button>
            </div>
          ) : (
            !mine &&
            c.open &&
            !has(c.collaborators, me._id) && (
              <button
                className="secondary"
                onClick={() =>
                  a(
                    has(c.applications, me._id) ? "withdraw" : "apply",
                    {},
                    has(c.applications, me._id)
                      ? "Request withdrawn"
                      : "Collaboration request sent",
                  )
                }
              >
                {has(c.applications, me._id)
                  ? "Withdraw request"
                  : "Request collaboration"}
              </button>
            )
          )}
          {mine && (
            <>
              <button
                className="secondary"
                onClick={() =>
                  setModal({
                    title: "Invite a developer",
                    content: <Invite c={c} />,
                  })
                }
              >
                <UserPlus size={16} /> Invite developer
              </button>
              {c.applications?.map((u) => (
                <div key={u._id} className="person">
                  <Avatar user={u} size={30} />
                  <b>{u.name}</b>
                  <span className="push" />
                  <button
                    onClick={() => a("approve", { user: u._id }, "Approved")}
                  >
                    Approve
                  </button>
                  <button onClick={() => a("decline", { user: u._id })}>
                    Decline
                  </button>
                </div>
              ))}
              {c.collaborators?.map((u) => (
                <div className="row" key={u._id}>
                  <small>{u.name}</small>
                  <button onClick={() => a("remove-member", { user: u._id })}>
                    Remove
                  </button>
                </div>
              ))}
            </>
          )}
        </div>
      )}
      {show && (
        <div className="comments">
          {c.comments.map((x) => (
            <Comment key={x._id} x={x} c={c} reply={() => setReply(x)} />
          ))}
          <form
            className="row"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = e.target;
              if (
                await a(
                  "comment",
                  { body: f.body.value, parent: reply?._id },
                  "Comment added",
                )
              ) {
                f.reset();
                setReply(null);
              }
            }}
          >
            {reply && (
              <span className="replylabel">
                Replying to {reply.author?.name}
                <button type="button" onClick={() => setReply(null)}>
                  ×
                </button>
              </span>
            )}
            <input
              name="body"
              placeholder={
                c.kind === "discussion"
                  ? "Share an answer…"
                  : "Write a comment…"
              }
              required
            />
            <button className="iconbtn" aria-label="Send comment">
              <Send size={19} />
            </button>
          </form>
        </div>
      )}
    </article>
  );
}
function ProjectDetail({ id }) {
  const { rev } = useApp();
  const initial = useRef(rev);
  const { data, loading } = useData(
    "/content/" + id + "?view=" + (rev === initial.current ? "true" : "false"),
    rev,
  );
  return loading ? (
    <Skeleton />
  ) : data ? (
    <Post c={data} detail />
  ) : (
    <Empty title="Project unavailable" />
  );
}
function Comment({ x, c, reply }) {
  const { me, mutate, viewProfile, report } = useApp();
  const [edit, setEdit] = useState(false);
  const path = "/content/" + c._id + "/comments/" + x._id;
  return (
    <div className={"comment " + (x.parent ? "nested" : "")}>
      <Avatar user={x.author} size={30} />
      <div className="commentbody">
        <button className="personname" onClick={() => viewProfile(x.author)}>
          <b>{x.author?.name}</b>
        </button>
        {edit ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await mutate(
                  path,
                  "PATCH",
                  { body: e.target.body.value },
                  "Comment updated",
                )
              )
                setEdit(false);
            }}
          >
            <input name="body" defaultValue={x.body} required />
            <button>Save</button>
          </form>
        ) : (
          <p>{x.body}</p>
        )}
        <div className="row tiny">
          {c.kind === "discussion" && (
            <>
              <IconButton
                icon={ArrowUp}
                label="Upvote"
                active={has(x.upvotes, me._id)}
                onClick={() => mutate(path + "/vote", "POST", { vote: "up" })}
              />
              {(x.upvotes?.length || 0) - (x.downvotes?.length || 0)}
              <IconButton
                icon={ArrowDown}
                label="Downvote"
                active={has(x.downvotes, me._id)}
                onClick={() => mutate(path + "/vote", "POST", { vote: "down" })}
              />
            </>
          )}
          <button onClick={reply}>Reply</button>
          {ids(x.author) === me._id && (
            <button onClick={() => setEdit(!edit)}>Edit</button>
          )}
          {(ids(x.author) === me._id || ids(c.author) === me._id) && (
            <button
              onClick={() => {
                if (confirm("Delete this comment?")) mutate(path, "DELETE");
              }}
            >
              Delete
            </button>
          )}
          <button onClick={() => report("comment", x._id, c._id)}>
            Report
          </button>
        </div>
      </div>
    </div>
  );
}
function Invite({ c }) {
  const { rev, mutate, setModal } = useApp();
  const { data } = useData("/network", rev);
  return (
    <>
      {data?.connections?.length ? (
        data.connections.map((u) => (
          <div className="person" key={u._id}>
            <Avatar user={u} />
            <b>{u.name}</b>
            <span className="push" />
            <button
              onClick={async () => {
                if (
                  await mutate(
                    "/content/" + c._id + "/invite",
                    "POST",
                    { user: u._id },
                    "Invitation sent",
                  )
                )
                  setModal(null);
              }}
            >
              Invite
            </button>
          </div>
        ))
      ) : (
        <Empty
          title="No connections yet"
          body="Connect with a developer to invite them."
        />
      )}
    </>
  );
}
function Person({ u, network = null, networkLoading = false }) {
  const { me, mutate, viewProfile } = useApp();
  const action = (a) =>
    mutate(
      "/users/" + u._id + "/" + a,
      "POST",
      undefined,
      a === "request"
        ? "Connection request sent"
        : a === "accept"
          ? "Connection accepted"
          : undefined,
    );
  return (
    <div className="person networkperson">
      <button className="avatarbutton" onClick={() => viewProfile(u)}>
        <Avatar user={u} online={u.online} />
      </button>
      <button className="personname" onClick={() => viewProfile(u)}>
        <b>{u.name}</b>
        <small>
          @{u.username}
          {u.mutual ? " · " + u.mutual + " mutual" : ""}
        </small>
        <div className="tags">
          {u.skills?.slice(0, 4).map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
      </button>
      <span className="push" />
      <button className="secondary" onClick={() => action("follow")}>
        {has(me.following, u) ? "Unfollow" : "Follow"}
      </button>
      {has(me.requests, u) ? (
        <>
          <button className="primary" onClick={() => action("accept")}>
            Accept
          </button>
          <button onClick={() => action("reject")}>Reject</button>
        </>
      ) : (
        <button
          className="primary"
          disabled={!network && !has(me.connections, u)}
          onClick={() =>
            action(
              has(me.connections, u)
                ? "remove"
                : has(network?.outgoing, u)
                  ? "cancel"
                  : "request",
            )
          }
        >
          {has(me.connections, u)
            ? "Remove"
            : !network
              ? networkLoading
                ? "Checking connection…"
                : "Connection status unavailable"
              : has(network?.outgoing, u)
                ? "Cancel request"
                : "Connect"}
        </button>
      )}
    </div>
  );
}
function Network() {
  const { rev } = useApp();
  const [q, setQ] = useState(""),
    [skill, setSkill] = useState(""),
    [years, setYears] = useState(""),
    [tab, setTab] = useState("Discover");
  const { data: network, loading: networkLoading } = useData("/network", rev);
  const { data, loading } = useData(
    "/users?q=" +
      encodeURIComponent(q) +
      "&skill=" +
      encodeURIComponent(skill) +
      "&years=" +
      years,
    rev,
  );
  const list = tab === "Discover" ? data : network?.[tab.toLowerCase()];
  return (
    <>
      <Heading
        title="Your network"
        body="Meet developers, manage connections and discover new talent."
      />
      <div className="tabs panel">
        {[
          "Discover",
          "Incoming",
          "Outgoing",
          "Connections",
          "Followers",
          "Following",
        ].map((t) => (
          <button
            key={t}
            className={tab === t ? "active" : ""}
            onClick={() => setTab(t)}
          >
            {t}
            {t === "Incoming" && network?.incoming?.length > 0
              ? " (" + network.incoming.length + ")"
              : ""}
          </button>
        ))}
      </div>
      {tab === "Discover" && (
        <div className="toolbar">
          <input
            placeholder="Search by name or username"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <input
            placeholder="Technology"
            value={skill}
            onChange={(e) => setSkill(e.target.value)}
          />
          <select
            aria-label="Experience"
            value={years}
            onChange={(e) => setYears(e.target.value)}
          >
            <option value="">All experience</option>
            <option value="1">1+ years</option>
            <option value="3">3+ years</option>
            <option value="5">5+ years</option>
          </select>
        </div>
      )}
      <div className="panel">
        {(tab === "Discover" ? loading : networkLoading) ? (
          <Skeleton />
        ) : list?.length ? (
          list.map((u) => (
            <Person
              key={u._id}
              u={u}
              network={network}
              networkLoading={networkLoading}
            />
          ))
        ) : (
          <Empty
            title="No developers found"
            body="Try changing the filters or invite someone to join."
          />
        )}
      </div>
    </>
  );
}
function Explore({ query }) {
  const { rev } = useApp();
  const [kind, setKind] = useState(""),
    [offset, setOffset] = useState(0);
  useEffect(() => setOffset(0), [query, kind]);
  const { data: people } = useData(
      "/users?q=" + encodeURIComponent(query),
      rev,
    ),
    { data: network, loading: networkLoading } = useData("/network", rev),
    { data, loading } = useData(
      "/content?q=" +
        encodeURIComponent(query) +
        "&kind=" +
        kind +
        "&page=" +
        offset,
      rev,
    );
  return (
    <>
      <Heading
        title={query ? "Results for “" + query + "”" : "Explore"}
        body="Discover developers, projects and technical conversations."
      />
      <div className="tabs panel">
        {[
          ["", "All content"],
          ["post", "Posts"],
          ["project", "Projects"],
          ["discussion", "Discussions"],
        ].map(([k, t]) => (
          <button
            key={t}
            className={kind === k ? "active" : ""}
            onClick={() => setKind(k)}
          >
            {t}
          </button>
        ))}
      </div>
      {people?.length > 0 && (
        <div className="panel">
          <h2>Developers</h2>
          {people.slice(0, 6).map((p) => (
            <Person
              key={p._id}
              u={p}
              network={network}
              networkLoading={networkLoading}
            />
          ))}
        </div>
      )}
      {loading ? (
        <Skeleton />
      ) : data?.length ? (
        data.map((c) => <Post key={c._id} c={c} />)
      ) : (
        <div className="panel">
          <Empty title="No matching content" />
        </div>
      )}
      <div className="pagination">
        <button disabled={!offset} onClick={() => setOffset((x) => x - 1)}>
          Previous
        </button>
        <button
          disabled={!data || data.length < 20}
          onClick={() => setOffset((x) => x + 1)}
        >
          Next
        </button>
      </div>
    </>
  );
}
function Profile({ id }) {
  const { me, rev, go, viewProfile, mutate, report, setModal } = useApp();
  const { data: u, loading } = useData("/users/" + id, rev);
  const { data: network } = useData("/network", rev);
  const { data: posts } = useData("/content?author=" + id, rev);
  if (loading) return <Skeleton />;
  if (!u) return <Empty title="Profile unavailable" />;
  const mine = id === me._id;
  return (
    <>
      <div className="panel profilehero">
        <div
          className="cover"
          style={
            u.cover
              ? { backgroundImage: "url(" + JSON.stringify(u.cover) + ")" }
              : {}
          }
        ></div>
        <div className="profiledetails">
          <Avatar user={u} size={88} />
          <div className="profiletitle">
            <h1>{u.name}</h1>
            <small>
              @{u.username} {u.location ? " · " + u.location : ""}
            </small>
          </div>
          {mine ? (
            <button className="secondary" onClick={() => go("Settings")}>
              <Edit3 size={16} />
              Edit profile
            </button>
          ) : (
            <div className="row">
              <button
                className="primary"
                onClick={() =>
                  mutate(
                    "/users/" +
                      id +
                      "/" +
                      (has(me.connections, id)
                        ? "remove"
                        : has(network?.outgoing, id)
                          ? "cancel"
                          : has(me.requests, id)
                            ? "accept"
                            : "request"),
                    "POST",
                  )
                }
              >
                {has(me.connections, id)
                  ? "Remove connection"
                  : has(network?.outgoing, id)
                    ? "Cancel request"
                    : has(me.requests, id)
                      ? "Accept request"
                      : "Connect"}
              </button>
              <button
                className="secondary"
                onClick={() => mutate("/users/" + id + "/follow")}
              >
                {has(me.following, id) ? "Unfollow" : "Follow"}
              </button>
            </div>
          )}
          <p>{u.bio || ""}</p>
          {u.private && !u.bio && !mine ? (
            <p>
              <Lock size={16} /> This profile is private. Connect to view
              details.
            </p>
          ) : (
            <>
              <div className="profilecounts">
                {["followers", "following", "connections"].map((k) => (
                  <button
                    key={k}
                    onClick={() =>
                      setModal({
                        title: k[0].toUpperCase() + k.slice(1),
                        content: <Relationships id={id} type={k} />,
                      })
                    }
                  >
                    <b>{u[k]?.length || 0}</b> {k}
                  </button>
                ))}
              </div>
              <div className="tags">
                {u.skills?.map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </div>
              <div className="row links">
                {["github", "linkedin", "portfolio"]
                  .filter((k) => u[k])
                  .map((k) => (
                    <a
                      key={k}
                      href={safeLink(u[k]) || undefined}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <ExternalLink size={14} />
                      {k}
                    </a>
                  ))}
              </div>
            </>
          )}
          {!mine && (
            <div className="row">
              <button className="plain" onClick={() => report("user", id)}>
                Report
              </button>
              <button
                className="plain"
                onClick={() => {
                  if (confirm("Block this developer?"))
                    mutate("/users/" + id + "/block").then(
                      (ok) => ok && go("Network"),
                    );
                }}
              >
                Block
              </button>
            </div>
          )}
        </div>
      </div>
      {u.experience?.length > 0 && (
        <div className="panel">
          <h2>Experience</h2>
          {u.experience.map((x, i) => (
            <div className="timeline" key={i}>
              <b>
                {x.title} · {x.company}
              </b>
              <small>{x.period}</small>
              <p>{x.description}</p>
            </div>
          ))}
        </div>
      )}
      {u.education?.length > 0 && (
        <div className="panel">
          <h2>Education</h2>
          {u.education.map((x, i) => (
            <div className="timeline" key={i}>
              <b>{x.degree}</b>
              <p>{x.school}</p>
              <small>{x.period}</small>
            </div>
          ))}
        </div>
      )}
      <h2 className="sectiontitle">Activity & projects</h2>
      {posts?.length ? (
        posts.map((c) => <Post key={c._id} c={c} />)
      ) : (
        <div className="panel">
          <Empty title="No public activity" />
        </div>
      )}
    </>
  );
}
function Relationships({ id, type }) {
  const { viewProfile, setModal } = useApp();
  const { data, loading } = useData(
    "/users/" + id + "/relationships?type=" + type,
  );
  return loading ? (
    <Skeleton />
  ) : data?.length ? (
    data.map((u) => (
      <button
        className="person personlink"
        key={u._id}
        onClick={() => {
          setModal(null);
          viewProfile(u);
        }}
      >
        <Avatar user={u} />
        <div>
          <b>{u.name}</b>
          <small>@{u.username}</small>
        </div>
      </button>
    ))
  ) : (
    <Empty title="No developers yet" />
  );
}
function Communities() {
  const { me, rev, mutate, setModal, run, refresh, go } = useApp();
  const { data, loading } = useData("/communities", rev);
  return (
    <>
      <Heading
        title="Communities"
        body="Find technology-focused discussion groups."
        action={
          <button
            className="primary"
            onClick={() =>
              setModal({
                title: "Create community",
                content: (
                  <form
                    className="stack"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const d = Object.fromEntries(new FormData(e.target));
                      run(async () => {
                        await api("/communities", "POST", {
                          ...d,
                          tags: csv(d.tags),
                        });
                        refresh();
                        setModal(null);
                      }, "Community created");
                    }}
                  >
                    <Field label="Name" name="name" required />
                    <Field label="Description">
                      <textarea name="description" required />
                    </Field>
                    <Field label="Tags" name="tags" />
                    <button className="primary">Create community</button>
                  </form>
                ),
              })
            }
          >
            <Plus size={18} /> Create
          </button>
        }
      />
      {loading ? (
        <Skeleton />
      ) : data?.length ? (
        <div className="communitygrid">
          {data.map((c) => (
            <div className="panel" key={c._id}>
              <span className="communityIcon">
                <Hash />
              </span>
              <h2>{c.name}</h2>
              <p>{c.description}</p>
              <div className="tags">
                {c.tags.map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </div>
              <small>{c.members.length} members</small>
              <div className="row">
                <button
                  className="secondary"
                  onClick={() => {
                    go("Community", { _id: c._id, name: c.name });
                  }}
                >
                  View discussions
                </button>
                <button
                  className="primary"
                  onClick={() =>
                    mutate(
                      "/communities/" + c._id + "/join",
                      "POST",
                      undefined,
                      has(c.members, me._id)
                        ? "Left community"
                        : "Joined community",
                    )
                  }
                >
                  {has(c.members, me._id) ? "Leave" : "Join"}
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="panel">
          <Empty title="Start the first community" />
        </div>
      )}
    </>
  );
}
function Messages() {
  const { me, rev, socket, presence, run, refresh } = useApp();
  const { data: network } = useData("/network", rev);
  const { data: people } = useData("/users?connections=true", rev);
  const [chat, setChat] = useState(null),
    [messages, setMessages] = useState([]),
    [draft, setDraft] = useState(""),
    [typing, setTyping] = useState(false),
    [attachment, setAttachment] = useState("");
  const end = useRef(),
    timer = useRef(),
    typingTimer = useRef();
  const openChat = async (u) => {
    setChat(u);
    setTyping(false);
    setMessages([]);
    await run(async () => setMessages(await api("/messages/" + u._id)));
  };
  useEffect(() => {
    if (!socket || !chat) return;
    const receive = (m) => {
      if ([ids(m.sender), ids(m.recipient)].includes(chat._id)) {
        setMessages((old) =>
          old.some((x) => x._id === m._id) ? old : [...old, m],
        );
        if (ids(m.sender) === chat._id)
          api("/messages/" + chat._id).catch(() => {});
      }
    };
    const read = (p) => {
      if (p.by === chat._id)
        setMessages((old) =>
          old.map((m) => (ids(m.sender) === me._id ? { ...m, read: true } : m)),
        );
    };
    const t = (p) => {
      if (p.from === chat._id) {
        setTyping(p.typing);
        clearTimeout(typingTimer.current);
        typingTimer.current = setTimeout(() => setTyping(false), 2500);
      }
    };
    socket.on("message", receive);
    socket.on("read", read);
    socket.on("typing", t);
    return () => {
      socket.off("message", receive);
      socket.off("typing", t);
      socket.off("read", read);
      clearTimeout(timer.current);
      clearTimeout(typingTimer.current);
    };
  }, [socket, chat?._id]);
  useEffect(
    () => end.current?.scrollIntoView({ block: "nearest" }),
    [messages],
  );
  const connections = people || network?.connections || [];
  return (
    <>
      <Heading
        title="Messages"
        body="Talk in real time with your connections."
      />
      <div className="panel messenger">
        <div className="conversations">
          <h3>Chats</h3>
          {connections.map((u) => (
            <button
              key={u._id}
              className={"chatperson " + (chat?._id === u._id ? "active" : "")}
              onClick={() => openChat(u)}
            >
              <Avatar user={u} size={35} online={presence[u._id] ?? u.online} />
              <span>{u.name}</span>
            </button>
          ))}
          {!connections.length && (
            <small>Connect with developers to start chatting.</small>
          )}
        </div>
        <div className="messagepane">
          {chat ? (
            <>
              <div className="row chathead">
                <Avatar
                  user={chat}
                  online={presence[chat._id] ?? chat.online}
                />
                <div>
                  <b>{chat.name}</b>
                  <small>
                    {(presence[chat._id] ?? chat.online) ? "Online" : "Offline"}
                  </small>
                </div>
                <span className="push" />
                <IconButton
                  icon={Trash2}
                  label="Delete conversation from your inbox"
                  onClick={() => {
                    if (confirm("Hide this conversation from your inbox?"))
                      run(async () => {
                        await api("/messages/" + chat._id, "DELETE");
                        setMessages([]);
                      }, "Conversation cleared");
                  }}
                />
              </div>
              <div className="chat">
                {messages.map((m) => (
                  <div
                    key={m._id}
                    className={
                      "bubble " + (ids(m.sender) === me._id ? "mine" : "")
                    }
                  >
                    <p>{m.body}</p>
                    {m.attachment && (
                      <a
                        href={safeLink(m.attachment) || undefined}
                        target="_blank"
                        rel="noreferrer"
                      >
                        View attachment
                      </a>
                    )}
                    <small>
                      {date(m.createdAt)}{" "}
                      {ids(m.sender) === me._id
                        ? m.read
                          ? " · Read"
                          : " · Sent"
                        : ""}
                    </small>
                  </div>
                ))}
                <div ref={end} />
              </div>
              {typing && <small>{chat.name} is typing…</small>}
              <form
                className="messageform"
                onSubmit={(e) => {
                  e.preventDefault();
                  run(async () => {
                    const m = await api("/messages/" + chat._id, "POST", {
                      body: draft,
                      attachment,
                    });
                    setMessages((old) =>
                      old.some((x) => x._id === m._id) ? old : [...old, m],
                    );
                    setDraft("");
                    setAttachment("");
                    socket?.emit("typing", { to: chat._id, typing: false });
                  });
                }}
              >
                <div className="row">
                  <input
                    placeholder="Message…"
                    value={draft}
                    onChange={(e) => {
                      setDraft(e.target.value);
                      socket?.emit("typing", { to: chat._id, typing: true });
                      clearTimeout(timer.current);
                      timer.current = setTimeout(
                        () =>
                          socket?.emit("typing", {
                            to: chat._id,
                            typing: false,
                          }),
                        1400,
                      );
                    }}
                  />
                  <button className="primary" aria-label="Send">
                    <Send size={18} />
                  </button>
                </div>
                <div className="row">
                  <input
                    type="url"
                    placeholder="Attachment link (optional)"
                    value={attachment}
                    onChange={(e) => setAttachment(e.target.value)}
                  />
                  <Upload onChange={setAttachment} label="Image" />
                </div>
              </form>
            </>
          ) : (
            <Empty
              title="Select a conversation"
              body="Choose a connected developer to send a message."
            />
          )}
        </div>
      </div>
    </>
  );
}
function Notifications() {
  const { rev, mutate, viewProfile } = useApp();
  const { data, loading } = useData("/notices", rev);
  return (
    <>
      <Heading
        title="Notifications"
        body="Keep up with activity across your network."
        action={
          <button
            className="secondary"
            onClick={() =>
              mutate("/notices/read", "POST", undefined, "All marked as read")
            }
          >
            Mark all read
          </button>
        }
      />
      <div className="panel">
        <div className="sectionhead">
          <h3>Recent activity</h3>
          <button
            onClick={() => {
              if (confirm("Clear all notifications?"))
                mutate("/notices", "DELETE", undefined, "Cleared");
            }}
          >
            Clear all
          </button>
        </div>
        {loading ? (
          <Skeleton />
        ) : data?.length ? (
          data.map((n) => (
            <div
              className={"person noticeitem " + (!n.read ? "unread" : "")}
              key={n._id}
            >
              <button
                className="avatarbutton"
                onClick={() => n.actor && viewProfile(n.actor)}
              >
                <Avatar user={n.actor} />
              </button>
              <div>
                <b>
                  {n.actor?.name || "A developer"} {n.body}
                </b>
                <small>{date(n.createdAt)}</small>
              </div>
              <button
                className="secondary"
                onClick={() =>
                  mutate("/notices/" + n._id, "PATCH", { read: !n.read })
                }
              >
                {n.read ? "Unread" : "Read"}
              </button>
            </div>
          ))
        ) : (
          <Empty title="You're all caught up" />
        )}
      </div>
    </>
  );
}
function Dashboard() {
  const { rev } = useApp();
  const { data, loading } = useData("/stats", rev),
    { data: activity } = useData("/notices", rev);
  const labels = {
    posts: "Posts",
    projects: "Projects",
    likes: "Total likes",
    comments: "Comments",
    projectViews: "Project views",
    profileVisits: "Unique daily profile visits",
    followers: "Followers",
    connections: "Connections",
  };
  return (
    <>
      <Heading
        title="Your dashboard"
        body="Track your activity and community engagement."
      />
      <div className="stats">
        {loading ? (
          <Skeleton />
        ) : (
          Object.entries(data || {}).map(([k, v]) => (
            <div className="panel metric" key={k}>
              <small>{labels[k] || k}</small>
              <h1>{v}</h1>
              <div className="metricline" />
            </div>
          ))
        )}
      </div>
      <div className="panel">
        <h2>Recent activity</h2>
        {activity?.slice(0, 8).map((n) => (
          <div className="person" key={n._id}>
            <Avatar user={n.actor} size={35} />
            <div>
              <b>
                {n.actor?.name} {n.body}
              </b>
              <small>{date(n.createdAt)}</small>
            </div>
          </div>
        ))}
        {!activity?.length && <Empty title="No recent activity" />}
      </div>
    </>
  );
}
function SettingsPage() {
  const { me, rev, config, mutate, run, setMe, refresh, toast } = useApp();
  const [tab, setTab] = useState("Profile"),
    [avatar, setAvatar] = useState(me.avatar || ""),
    [cover, setCover] = useState(me.cover || ""),
    [experiences, setExperiences] = useState(me.experience || []),
    [education, setEducation] = useState(me.education || []);
  const { data: sessions } = useData(
      tab === "Sessions" ? "/sessions" : null,
      rev,
    ),
    { data: network } = useData("/network", rev);
  const arrayEditor = (items, setItems, fields, name) => (
    <>
      <div className="sectionhead">
        <h3>{name}</h3>
        <button
          type="button"
          className="secondary"
          onClick={() => setItems([...items, {}])}
        >
          <Plus size={16} /> Add
        </button>
      </div>
      {items.map((item, i) => (
        <div className="nestedform" key={i}>
          {fields.map((k) => (
            <Field key={k} label={k}>
              <input
                value={item[k] || ""}
                onChange={(e) =>
                  setItems(
                    items.map((x, j) =>
                      j === i ? { ...x, [k]: e.target.value } : x,
                    ),
                  )
                }
              />
            </Field>
          ))}
          <button
            type="button"
            onClick={() => setItems(items.filter((_, j) => j !== i))}
          >
            Remove
          </button>
        </div>
      ))}
    </>
  );
  return (
    <>
      <Heading
        title="Settings"
        body="Manage your identity, security and privacy."
      />
      <div className="tabs panel">
        {["Profile", "Account", "Privacy", "Sessions"].map((t) => (
          <button
            key={t}
            className={tab === t ? "active" : ""}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Profile" && (
        <form
          className="panel stack"
          onSubmit={(e) => {
            e.preventDefault();
            const d = Object.fromEntries(new FormData(e.target));
            run(async () => {
              setMe(
                await api("/me", "PATCH", {
                  ...d,
                  skills: csv(d.skills),
                  avatar,
                  cover,
                  experience: experiences,
                  education,
                }),
              );
              refresh();
            }, "Profile saved");
          }}
        >
          <h2>Developer profile</h2>
          <div className="row">
            <Avatar user={{ ...me, avatar }} size={74} />
            <Upload onChange={setAvatar} label="Change picture" />
            <button type="button" onClick={() => setAvatar("")}>
              Remove
            </button>
          </div>
          <Field label="Avatar URL">
            <input
              type="url"
              value={avatar}
              onChange={(e) => setAvatar(e.target.value)}
            />
          </Field>
          <Field label="Cover URL">
            <input
              type="url"
              value={cover}
              onChange={(e) => setCover(e.target.value)}
            />
          </Field>
          <div className="row">
            <Upload onChange={setCover} label="Upload cover" />
            <button type="button" onClick={() => setCover("")}>
              Remove cover
            </button>
          </div>
          {["name", "location", "github", "linkedin", "portfolio"].map((k) => (
            <Field key={k} label={k} name={k} defaultValue={me[k] || ""} />
          ))}
          <Field label="Bio">
            <textarea name="bio" defaultValue={me.bio} />
          </Field>
          <Field
            label="Skills (comma-separated)"
            name="skills"
            defaultValue={me.skills.join(", ")}
          />
          <Field
            label="Years of experience"
            name="years"
            type="number"
            min="0"
            max="60"
            defaultValue={me.years || 0}
          />
          {arrayEditor(
            experiences,
            setExperiences,
            ["company", "title", "period", "description"],
            "Experience",
          )}
          {arrayEditor(
            education,
            setEducation,
            ["school", "degree", "period"],
            "Education",
          )}
          <button className="primary">Save profile</button>
        </form>
      )}
      {tab === "Account" && (
        <>
          <div className="panel stack">
            <h2>Account</h2>
            <p>
              {me.email} · {me.emailVerified ? "Verified" : "Not verified"}
            </p>
            {!me.emailVerified && config.email && (
              <button
                className="secondary"
                onClick={() =>
                  mutate(
                    "/verify",
                    "POST",
                    undefined,
                    "Verification email sent",
                  )
                }
              >
                Send verification link
              </button>
            )}
            <label className="inlinecheck">
              <input
                checked={me.emailNotifications !== false}
                type="checkbox"
                onChange={(e) =>
                  mutate(
                    "/me",
                    "PATCH",
                    { emailNotifications: e.target.checked },
                    "Preference saved",
                  )
                }
              />
              Email notification preference
            </label>
            <small>
              Email activity digests are not implemented in this release.
            </small>
          </div>
          <form
            className="panel stack"
            onSubmit={(e) => {
              e.preventDefault();
              mutate(
                "/email",
                "PATCH",
                Object.fromEntries(new FormData(e.target)),
                "Email updated",
              );
            }}
          >
            <h2>Change email address</h2>
            <Field label="New email" name="email" type="email" required />
            <Field
              label="Current password"
              name="password"
              type="password"
              required
            />
            <button className="primary">Update email</button>
          </form>
          <form
            className="panel stack"
            onSubmit={(e) => {
              e.preventDefault();
              const d = Object.fromEntries(new FormData(e.target));
              run(async () => {
                const r = await api("/password", "POST", d);
                session(r.token);
                e.target.reset();
              }, "Password updated");
            }}
          >
            <h2>Change password</h2>
            <Field
              label="Current password"
              type="password"
              name="old"
              required
            />
            <Field
              label="New password"
              type="password"
              name="password"
              minLength={8}
              required
            />
            <button className="primary">Update password</button>
          </form>
          <form
            className="panel stack dangerzone"
            onSubmit={(e) => {
              e.preventDefault();
              const deactivate =
                e.nativeEvent.submitter?.value === "deactivate";
              if (
                confirm(
                  deactivate
                    ? "Deactivate account? Contact the administrator to reactivate."
                    : "Permanently delete your account and content?",
                )
              )
                run(
                  async () => {
                    await api("/me", "DELETE", {
                      password: e.target.password.value,
                      deactivate,
                    });
                    session(null);
                  },
                  deactivate ? "Account deactivated" : "Account deleted",
                );
            }}
          >
            <h2>Account removal</h2>
            <Field
              label="Confirm password"
              type="password"
              name="password"
              required
            />
            <div className="row">
              <button className="secondary" value="deactivate">
                Deactivate
              </button>
              <button className="danger" value="delete">
                Delete account
              </button>
            </div>
          </form>
        </>
      )}
      {tab === "Privacy" && (
        <>
          <div className="panel stack">
            <h2>Profile visibility</h2>
            <label className="inlinecheck">
              <input
                type="checkbox"
                checked={me.private}
                onChange={(e) =>
                  mutate(
                    "/me",
                    "PATCH",
                    { private: e.target.checked },
                    "Privacy updated",
                  )
                }
              />
              Private profile (details visible to connections)
            </label>
          </div>
          <div className="panel">
            <h2>Blocked developers</h2>
            {network?.blocked?.map((u) => (
              <div className="person" key={u._id}>
                <Avatar user={u} />
                <b>{u.name}</b>
                <span className="push" />
                <button
                  onClick={() =>
                    mutate(
                      "/users/" + u._id + "/unblock",
                      "POST",
                      undefined,
                      "Unblocked",
                    )
                  }
                >
                  Unblock
                </button>
              </div>
            ))}
            {!network?.blocked?.length && <p>No blocked developers.</p>}
          </div>
        </>
      )}
      {tab === "Sessions" && (
        <div className="panel stack">
          <h2>Active sessions</h2>
          {sessions?.map((s) => (
            <div className="person" key={s._id}>
              <div>
                <b>{s.current ? "Current device" : "Device session"}</b>
                <small>{s.agent}</small>
                <small>Created {date(s.createdAt)}</small>
              </div>
              <button
                disabled={s.current}
                onClick={() =>
                  mutate(
                    "/sessions/" + s._id,
                    "DELETE",
                    undefined,
                    "Session revoked",
                  )
                }
              >
                Revoke
              </button>
            </div>
          ))}
          <button
            className="danger"
            onClick={() =>
              run(async () => {
                await api("/logout-all", "POST");
                session(null);
              }, "Signed out of all devices")
            }
          >
            Sign out all devices
          </button>
        </div>
      )}
    </>
  );
}
function Admin() {
  const { rev, mutate } = useApp();
  const [tab, setTab] = useState("users"),
    [q, setQ] = useState("");
  const { data: stats } = useData("/admin", rev);
  const { data, loading } = useData(
    "/admin/" + tab + (tab === "users" ? "?q=" + encodeURIComponent(q) : ""),
    rev,
  );
  return (
    <>
      <Heading
        title="Admin console"
        body="Moderate users, content and community reports."
      />
      <div className="stats">
        {Object.entries(stats || {}).map(([k, v]) => (
          <div className="panel" key={k}>
            <small>{k}</small>
            <h1>{v}</h1>
          </div>
        ))}
      </div>
      <div className="tabs panel">
        {["users", "content", "reports"].map((t) => (
          <button
            className={t === tab ? "active" : ""}
            key={t}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="panel">
        {tab === "users" && (
          <input
            placeholder="Find user"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        )}
        {loading ? (
          <Skeleton />
        ) : data?.length ? (
          data.map((x) => (
            <div className="person adminrow" key={x._id}>
              {tab === "users" ? (
                <>
                  <Avatar user={x} />
                  <div>
                    <b>{x.name}</b>
                    <small>
                      @{x.username} · {x.status} · {x.role}
                    </small>
                  </div>
                  <select
                    aria-label="Role"
                    value={x.role}
                    onChange={(e) =>
                      mutate(
                        "/admin/users/" + x._id,
                        "PATCH",
                        { role: e.target.value },
                        "Role changed",
                      )
                    }
                  >
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                  </select>
                  <button
                    onClick={() =>
                      mutate(
                        "/admin/users/" + x._id,
                        "PATCH",
                        {
                          status:
                            x.status === "active" ? "suspended" : "active",
                        },
                        "Status updated",
                      )
                    }
                  >
                    {x.status === "active" ? "Suspend" : "Activate"}
                  </button>
                  <button
                    className="danger"
                    onClick={() => {
                      if (
                        confirm(
                          "Permanently delete this account and its content?",
                        )
                      )
                        mutate(
                          "/admin/users/" + x._id,
                          "DELETE",
                          undefined,
                          "Account deleted",
                        );
                    }}
                  >
                    Delete
                  </button>
                </>
              ) : tab === "content" ? (
                <>
                  <div>
                    <b>{x.title || x.body?.slice(0, 80)}</b>
                    <small>
                      {x.kind} · {x.author?.name}
                    </small>
                  </div>
                  <button
                    onClick={() => {
                      if (confirm("Remove content?"))
                        mutate(
                          "/admin/content/" + x._id,
                          "DELETE",
                          undefined,
                          "Removed",
                        );
                    }}
                  >
                    Remove
                  </button>
                </>
              ) : (
                <>
                  <div>
                    <b>
                      {x.targetType} report · {x.status}
                    </b>
                    <p>{x.reason}</p>
                    <small>
                      Reported by {x.reporter?.name} · target {x.target}
                    </small>
                  </div>
                  {x.status === "open" && (
                    <>
                      <button
                        onClick={() =>
                          mutate(
                            "/admin/reports/" + x._id,
                            "PATCH",
                            {},
                            "Dismissed",
                          )
                        }
                      >
                        Dismiss
                      </button>
                      <button
                        className="danger"
                        onClick={() => {
                          if (
                            confirm(
                              "Remove reported content or suspend reported user?",
                            )
                          )
                            mutate(
                              "/admin/reports/" + x._id,
                              "PATCH",
                              { remove: true },
                              "Resolved",
                            );
                        }}
                      >
                        Take action
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          ))
        ) : (
          <Empty title="No records" />
        )}
      </div>
    </>
  );
}
createRoot(document.getElementById("root")).render(
  <Provider store={store}>
    <App />
  </Provider>,
);
