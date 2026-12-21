import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search, ChevronLeft, ChevronRight } from "lucide-react";
import { useWorkspace, byId, matches, stamp, ago, duration } from "./lib";
import { Heading, Avatar, Priority, Status } from "./ui";
import { stages, priorities } from "../shared/incidents";

export function IncidentTable({ rows, archive }) {
  const { services, users } = useWorkspace();
  if (!rows.length)
    return <div className="empty">No incidents to display.</div>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Incident</th>
            <th>Priority</th>
            <th>Status</th>
            <th>Service</th>
            <th>Assignee</th>
            <th>{archive ? "Resolution time" : "Opened"}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((i) => {
            const name = byId(users, i.assignedTo)?.name;
            return (
              <tr key={i._id}>
                <td>
                  <Link to={"/incidents/" + i._id}>
                    <span className="code">INC-{i.number}</span>
                    <span title={i.title}>{i.title}</span>
                  </Link>
                </td>
                <td>
                  <Priority value={i.priority} />
                </td>
                <td>
                  <Status value={i.status} />
                </td>
                <td>{byId(services, i.service)?.name}</td>
                <td>
                  <span className="person">
                    <Avatar name={name} />
                    {name}
                  </span>
                </td>
                <td title={stamp(archive ? i.resolvedAt : i.createdAt)}>
                  {archive
                    ? duration(new Date(i.resolvedAt) - new Date(i.createdAt))
                    : ago(i.createdAt)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function Incidents({ archive = false }) {
  const { incidents, services } = useWorkspace();
  const [params, setParams] = useSearchParams();
  const [page, setPage] = useState(0);
  const change = (key) => (e) => {
    const next = new URLSearchParams(params);
    if (e.target.value) next.set(key, e.target.value);
    else next.delete(key);
    setParams(next, { replace: true });
    setPage(0);
  };
  const rows = incidents.filter(
    (i) =>
      (archive
        ? i.status === "Resolved"
        : params.get("status")
          ? i.status === params.get("status")
          : i.status !== "Resolved") &&
      ["priority", "service"].every(
        (k) => !params.get(k) || i[k] === params.get(k),
      ) &&
      matches(i, params.get("q") || "", services),
  );
  if (archive)
    rows.sort((a, b) => new Date(b.resolvedAt) - new Date(a.resolvedAt));
  const current = Math.max(0, Math.min(page, Math.ceil(rows.length / 10) - 1));
  return (
    <>
      <Heading
        title={archive ? "Incident history" : "Incidents"}
        subtitle={
          archive
            ? "Review resolved incidents and their timelines."
            : "Track and manage active incidents."
        }
      />
      <section className="panel">
        <div className="filters">
          <label className="query">
            <Search size={16} />
            <input
              type="search"
              aria-label="Filter incidents"
              placeholder="Search incidents..."
              value={params.get("q") || ""}
              onChange={change("q")}
            />
          </label>
          <select
            aria-label="Priority"
            value={params.get("priority") || ""}
            onChange={change("priority")}
          >
            <option value="">All priorities</option>
            {priorities.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          {!archive && (
            <select
              aria-label="Status"
              value={params.get("status") || ""}
              onChange={change("status")}
            >
              <option value="">All active</option>
              {stages.slice(0, 3).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          )}
          <select
            aria-label="Service"
            value={params.get("service") || ""}
            onChange={change("service")}
          >
            <option value="">All services</option>
            {services.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </select>
          {params.size > 0 && (
            <button
              className="link"
              onClick={() => {
                setParams({});
                setPage(0);
              }}
            >
              Reset
            </button>
          )}
        </div>
        <IncidentTable
          archive={archive}
          rows={rows.slice(current * 10, current * 10 + 10)}
        />
        <footer className="pagination">
          {rows.length} {rows.length === 1 ? "incident" : "incidents"}
          <div className="grow" />
          <button
            className="icon-button"
            aria-label="Previous page"
            disabled={!current}
            onClick={() => setPage(current - 1)}
          >
            <ChevronLeft />
          </button>
          {current + 1} / {Math.max(1, Math.ceil(rows.length / 10))}
          <button
            className="icon-button"
            aria-label="Next page"
            disabled={(current + 1) * 10 >= rows.length}
            onClick={() => setPage(current + 1)}
          >
            <ChevronRight />
          </button>
        </footer>
      </section>
    </>
  );
}
