import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ChevronDown,
  CircleCheck,
  RefreshCw,
  TriangleAlert,
} from "lucide-react";
import { Brand, ErrorBox, Health, Loading, ServiceIcon, Status } from "./ui";
import { api, byId, stamp, errorText } from "./lib";
import { impacts } from "../shared/incidents";

function PublicIncident({ record, services }) {
  return (
    <details
      className="panel public-incident"
      open={record.status !== "Resolved"}
    >
      <summary>
        <div className="flex-1">
          <h3>{record.title}</h3>
          <small>
            {byId(services, record.service)?.name} · {stamp(record.createdAt)}
          </small>
        </div>
        <Status value={record.status} />
        <ChevronDown size={16} />
      </summary>
      <ol>
        {record.timeline
          .slice()
          .reverse()
          .map((event, i) => (
            <li key={i}>
              <small>{stamp(event.at)}</small>
              <p>{event.message}</p>
            </li>
          ))}
      </ol>
    </details>
  );
}

export default function PublicStatus() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api.get("/status");
      setData({ ...result.data, at: new Date() });
      setError("");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 60000);
    return () => clearInterval(timer);
  }, [refresh]);
  const operational = data?.health === impacts[3];
  return (
    <main className="public-page">
      <header>
        <Brand />
        <Link to="/" className="link">
          Workspace <ArrowRight />
        </Link>
      </header>
      <ErrorBox message={error} retry={refresh} />
      {!data && !error && <Loading />}
      {data && (
        <>
          <div className="heading">
            <div>
              <h1>System status</h1>
              <p>Updated {stamp(data.at)} · Refreshes every minute</p>
            </div>
            <button
              className="icon-button"
              aria-label="Refresh status"
              onClick={refresh}
            >
              <RefreshCw className={loading ? "animate-spin" : ""} />
            </button>
          </div>
          <div className={"banner h" + impacts.indexOf(data.health)}>
            {operational ? <CircleCheck /> : <TriangleAlert />}
            {!data.services.length
              ? "No services listed"
              : operational
                ? "All systems operational"
                : data.health + " reported"}
          </div>
          <section className="panel health-list">
            <div className="panel-top">
              <h2>Services</h2>
            </div>
            {data.services.map((s) => (
              <div className="service-row" key={s._id}>
                <ServiceIcon icon={s.icon} />
                <span className="flex-1">{s.name}</span>
                <Health value={s.health} />
              </div>
            ))}
          </section>
          {["Active incidents", "Recently resolved"].map((title, n) => {
            const records = data.incidents.filter(
              (i) => Boolean(i.resolvedAt) === Boolean(n),
            );
            return (
              <section key={title} className="public-feed">
                <h2>{title}</h2>
                {records.length ? (
                  records.map((i) => (
                    <PublicIncident
                      key={i.number}
                      record={i}
                      services={data.services}
                    />
                  ))
                ) : (
                  <p>
                    {n
                      ? "No recently resolved incidents."
                      : "No active incidents."}
                  </p>
                )}
              </section>
            );
          })}
        </>
      )}
    </main>
  );
}
