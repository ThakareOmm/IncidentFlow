import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Globe2,
  Lock,
  Pencil,
} from "lucide-react";
import { nextStage, stages } from "../shared/incidents";
import { api, useWorkspace, byId, stamp, errorText, duration } from "./lib";
import {
  Avatar,
  ErrorBox,
  Loading,
  Priority,
  ServiceIcon,
  Status,
  useSubmit,
} from "./ui";
import { IncidentForm } from "./Forms";

function Composer({ record, save, reload }) {
  const { refresh, notify } = useWorkspace();
  const [message, setMessage] = useState("");
  const [published, setPublished] = useState(false);
  const next = nextStage(record.status);
  const { error, submit, busy } = useSubmit(async (form, action) => {
    const status = action === "advance" ? next : undefined;
    const result = await api.post("/incidents/" + record._id + "/updates", {
      message,
      published,
      status,
      version: record.version,
    });
    setMessage("");
    setPublished(false);
    save(result.data);
    await refresh();
    notify(status ? "Status updated" : "Update posted");
  });
  return (
    <form className="composer" onSubmit={submit}>
      <label>
        Investigation update
        <textarea
          maxLength={1200}
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Share findings or next steps with your team…"
        />
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={published}
          onChange={(e) => setPublished(e.target.checked)}
        />
        Publish this note on the status page
      </label>
      <div className="flex flex-wrap gap-3">
        <button className="btn" disabled={busy || !message.trim()} value="post">
          Post update
        </button>
        <button className="btn primary" disabled={busy} value="advance">
          Mark {next.toLowerCase()} <ArrowRight />
        </button>
      </div>
      <small>
        Status changes are public. Notes are internal unless checked.
      </small>
      <ErrorBox message={error} retry={reload} />
    </form>
  );
}

export default function Detail() {
  const { id } = useParams();
  const { services, users, incidents } = useWorkspace();
  const [record, setRecord] = useState();
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const reload = useCallback(
    () =>
      api
        .get("/incidents/" + id)
        .then((res) => {
          setRecord(res.data);
          setError("");
        })
        .catch((e) => setError(errorText(e))),
    [id],
  );
  useEffect(() => {
    reload();
  }, [reload]);
  if (error) return <ErrorBox message={error} retry={reload} />;
  if (!record) return <Loading />;
  const service = byId(services, record.service);
  const owner = byId(users, record.assignedTo);
  const complete = record.status === "Resolved";
  const stale = byId(incidents, id)?.version > record.version;
  return (
    <>
      <Link className="back" to={complete ? "/history" : "/incidents"}>
        <ArrowLeft size={15} />
        {complete ? "History" : "Incidents"} / INC-{record.number}
      </Link>
      <div className="heading">
        <h1>{record.title}</h1>
        {!complete && (
          <button className="btn" onClick={() => setEditing(true)}>
            <Pencil />
            Edit incident
          </button>
        )}
      </div>
      {stale && (
        <ErrorBox
          message="This incident was updated. Reload to see the changes."
          retry={reload}
        />
      )}
      <div className="details">
        <div className="flex flex-col gap-5 min-w-0">
          <section className="panel">
            <ol className="progress">
              {stages.map((stage, n) => (
                <li
                  key={stage}
                  className={n <= stages.indexOf(record.status) ? "done" : ""}
                >
                  <i>
                    {n < stages.indexOf(record.status) || complete ? (
                      <Check size={14} />
                    ) : (
                      n + 1
                    )}
                  </i>
                  {stage}
                </li>
              ))}
            </ol>
            {!complete && (
              <Composer record={record} save={setRecord} reload={reload} />
            )}
          </section>
          <section className="panel">
            <div className="panel-top">
              <h2>Incident timeline</h2>
              <small>{record.timeline.length} entries</small>
            </div>
            <ol className="timeline">
              {record.timeline
                .slice()
                .reverse()
                .map((entry, n) => {
                  const author = byId(users, entry.author)?.name;
                  return (
                    <li key={n}>
                      <Avatar name={author} />
                      <div>
                        <div className="flex gap-2 items-center flex-wrap">
                          <strong>{author}</strong>
                          <small>{stamp(entry.at)}</small>
                          <small className="visibility">
                            {entry.published ? (
                              <>
                                <Globe2 size={12} />
                                Public
                              </>
                            ) : (
                              <>
                                <Lock size={12} />
                                Internal
                              </>
                            )}
                          </small>
                        </div>
                        <p>{entry.message}</p>
                      </div>
                    </li>
                  );
                })}
            </ol>
          </section>
        </div>
        <aside className="panel summary">
          <h2>Incident details</h2>
          <dl>
            <dt>Status</dt>
            <dd>
              <Status value={record.status} />
            </dd>
            <dt>Priority</dt>
            <dd>
              <Priority value={record.priority} />
            </dd>
            <dt>Service</dt>
            <dd>
              <ServiceIcon icon={service?.icon} />
              {service?.name}
            </dd>
            <dt>Assignee</dt>
            <dd>
              <Avatar name={owner?.name} />
              {owner?.name}
            </dd>
            <dt>Opened</dt>
            <dd>{stamp(record.createdAt)}</dd>
            {complete && (
              <>
                <dt>Resolved</dt>
                <dd>{stamp(record.resolvedAt)}</dd>
                <dt>Duration</dt>
                <dd>
                  {duration(
                    new Date(record.resolvedAt) - new Date(record.createdAt),
                  )}
                </dd>
              </>
            )}
          </dl>
          <small>Internal description</small>
          <p>{record.description || "No description."}</p>
        </aside>
      </div>
      {editing && (
        <IncidentForm
          record={record}
          close={() => setEditing(false)}
          onSave={setRecord}
        />
      )}
    </>
  );
}
