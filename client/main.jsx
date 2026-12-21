import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";
import { useEffect, useState } from "react";
import { api, errorText } from "./lib";
import { ErrorBox, Loading } from "./ui";
import Auth from "./Auth";
import Shell from "./Shell";
import PublicStatus from "./PublicStatus";
import "@fontsource-variable/inter";
import "./style.css";

function App() {
  const [user, setUser] = useState(undefined);
  const [options, setOptions] = useState({});
  const [error, setError] = useState("");
  const location = useLocation();
  useEffect(() => {
    const interceptor = api.interceptors.response.use(
      (res) => res,
      (e) => {
        if (e.response?.status === 401 && !e.config.url.startsWith("/auth/"))
          setUser(null);
        return Promise.reject(e);
      },
    );
    return () => api.interceptors.response.eject(interceptor);
  }, []);
  useEffect(() => {
    if (location.pathname === "/status" || user !== undefined) return;
    Promise.all([
      api.get("/auth/options"),
      api.get("/auth/me").catch((e) => {
        if (e.response?.status === 401) return { data: null };
        throw e;
      }),
    ])
      .then(([opts, session]) => {
        setOptions(opts.data);
        setUser(session.data);
      })
      .catch((e) => setError(errorText(e)));
  }, [location.pathname, user]);
  if (location.pathname === "/status") return <PublicStatus />;
  if (error)
    return <ErrorBox message={error} retry={() => window.location.reload()} />;
  if (user === undefined) return <Loading />;
  if (!user) return <Auth options={options} onLogin={setUser} />;
  return (
    <Routes>
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route
        path="/*"
        element={<Shell user={user} signOut={() => setUser(null)} />}
      />
    </Routes>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
