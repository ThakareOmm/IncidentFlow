import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import {
  ArrowUpRight,
  Bell,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Globe2,
  History,
  Layers3,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeft,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import {
  Workspace,
  useWorkspace,
  activeOnly,
  api,
  errorText,
  matches,
  ago,
} from "./lib";
import { Brand, Avatar, ErrorBox, Loading, Modal, Priority } from "./ui";
import { IncidentForm, ServiceForm } from "./Forms";
import Incidents from "./Incidents";
import Detail from "./Detail";
import Services from "./Services";

const Dashboard = lazy(() => import("./Dashboard"));
const navigation = [
  ["/", "Dashboard", LayoutDashboard],
  ["/incidents", "Incidents", CircleAlert],
  ["/services", "Services", Layers3],
  ["/history", "History", History],
];

function Finder({ alerts, close }) {
  const [query, setQuery] = useState("");
  const { incidents, services } = useWorkspace();
  const found = alerts
    ? activeOnly(incidents)
    : incidents.filter((i) => matches(i, query, services)).slice(0, 10);
  return (
    <Modal close={close} title={alerts ? "Active alerts" : "Search incidents"}>
      <div className="dialog-pad finder">
        {!alerts && (
          <input
            type="search"
            placeholder="Search by title, ID or service"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
        )}
        {found.map((i) => (
          <Link key={i._id} onClick={close} to={"/incidents/" + i._id}>
            <Priority value={i.priority} />
            <span className="flex-1">{i.title}</span>
            <small>{ago(i.createdAt)}</small>
          </Link>
        ))}
        {!found.length && (
          <p className="empty">
            {alerts ? "No active alerts" : "No matching incidents"}
          </p>
        )}
      </div>
    </Modal>
  );
}

export default function Shell({ user, signOut }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [toast, setToast] = useState("");
  const [navOpen, setNavOpen] = useState(false);
  const [compact, setCompact] = useState(false);
  const path = useLocation().pathname;
  const current = navigation.find(([url]) =>
    url === "/" ? path === url : path.startsWith(url),
  )?.[1];
  const count = activeOnly(data?.incidents || []).length;
  const serial = useRef(0);
  const refresh = useCallback(async () => {
    const token = ++serial.current;
    setLoading(true);
    try {
      const [incidents, services, users] = await Promise.all(
        ["incidents", "services", "users"].map((resource) =>
          api.get("/" + resource),
        ),
      );
      if (token === serial.current) {
        setData({
          incidents: incidents.data,
          services: services.data,
          users: users.data,
        });
        setError("");
      }
    } catch (e) {
      if (token === serial.current) setError(errorText(e));
    } finally {
      if (token === serial.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    refresh();
    const interval = setInterval(() => {
      if (!document.hidden) refresh();
    }, 60000);
    return () => clearInterval(interval);
  }, [refresh]);
  useEffect(() => {
    setNavOpen(false);
    window.scrollTo(0, 0);
  }, [path]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3200);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    function key(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!dialog) setDialog({ kind: "find" });
      }
      if (e.key === "Escape") setNavOpen(false);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [dialog]);
  async function logout() {
    try {
      await api.post("/auth/logout");
      signOut();
    } catch (e) {
      setError(errorText(e));
    }
  }
  const close = () => setDialog(null);
  const context = {
    ...data,
    user,
    refresh,
    notify: setToast,
    openNew: () => setDialog({ kind: "incident" }),
    openService: (service) => setDialog({ kind: "service", service }),
  };

  return (
    <Workspace.Provider value={context}>
      <div
        className={
          "workspace" +
          (navOpen ? " nav-open" : "") +
          (compact ? " compact" : "")
        }
      >
        {navOpen && (
          <button
            aria-label="Dismiss navigation"
            className="scrim"
            onClick={() => setNavOpen(false)}
          />
        )}
        <aside className="sidebar">
          <div className="brand-row">
            <Brand />
            <button
              className="icon-button mobile"
              aria-label="Close navigation"
              onClick={() => setNavOpen(false)}
            >
              <X />
            </button>
          </div>
          <nav>
            <small>Workspace</small>
            {navigation.map(([url, label, Icon]) => (
              <NavLink
                key={url}
                to={url}
                title={label}
                onClick={() => setNavOpen(false)}
              >
                <Icon />
                <span>{label}</span>
                {url === "/incidents" && count > 0 && <b>{count}</b>}
              </NavLink>
            ))}
            <hr />
            <Link to="/status" title="Public status page">
              <Globe2 />
              <span>Status page</span>
              <ArrowUpRight className="external" />
            </Link>
          </nav>
          <div className="profile">
            <Avatar name={user.name} />
            <div className="min-w-0 flex-1">
              <strong className="block truncate">{user.name}</strong>
              <small className="block truncate">{user.email}</small>
            </div>
            <button
              className="icon-button"
              onClick={logout}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut />
            </button>
          </div>
        </aside>
        <div className="stage">
          <header className="toolbar">
            <button
              className="icon-button mobile"
              aria-label="Open navigation"
              onClick={() => setNavOpen(true)}
            >
              <Menu />
            </button>
            <button
              className="icon-button desktop"
              aria-label="Toggle sidebar"
              onClick={() => setCompact(!compact)}
            >
              <PanelLeft />
            </button>
            <div className="crumb">
              <span>Workspace</span>
              <ChevronRight />
              {current}
            </div>
            <div className="grow" />
            <button
              className="search-btn"
              aria-label="Search incidents"
              onClick={() => setDialog({ kind: "find" })}
            >
              <Search />
              <span>Search incidents...</span>
              <kbd>Ctrl K</kbd>
            </button>
            <button
              className="icon-button"
              title="Refresh data"
              aria-label="Refresh data"
              onClick={refresh}
            >
              <RefreshCw className={loading ? "animate-spin" : ""} />
            </button>
            <button
              className="icon-button bell"
              aria-label="Active alerts"
              onClick={() => setDialog({ kind: "alerts" })}
            >
              <Bell />
              {count > 0 && <i />}
            </button>
          </header>
          <main className="content">
            <ErrorBox message={error} retry={refresh} />
            {data ? (
              <Routes>
                <Route
                  path="/"
                  element={
                    <Suspense fallback={<Loading />}>
                      <Dashboard />
                    </Suspense>
                  }
                />
                <Route path="/incidents" element={<Incidents />} />
                <Route path="/incidents/:id" element={<Detail key={path} />} />
                <Route path="/services" element={<Services />} />
                <Route path="/history" element={<Incidents archive />} />
                <Route path="*" element={<Navigate replace to="/" />} />
              </Routes>
            ) : (
              !error && <Loading />
            )}
          </main>
        </div>
        {data &&
          dialog &&
          (dialog.kind === "incident" ? (
            <IncidentForm close={close} />
          ) : dialog.kind === "service" ? (
            <ServiceForm record={dialog.service} close={close} />
          ) : (
            <Finder alerts={dialog.kind === "alerts"} close={close} />
          ))}
        {toast && (
          <div role="status" className="toast">
            <CheckCircle2 size={17} />
            {toast}
          </div>
        )}
      </div>
    </Workspace.Provider>
  );
}
