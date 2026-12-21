import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { Globe2 } from "lucide-react";
import { useWorkspace, api } from "./lib";
import { ErrorBox, Modal, ServiceIcon, useSubmit } from "./ui";
import { priorities, serviceIcons } from "../shared/incidents";

function Actions({ close, busy, label }) {
  return (
    <div className="actions">
      <button type="button" className="btn" onClick={close}>
        Cancel
      </button>
      <button className="btn primary" disabled={busy}>
        {busy ? "Saving…" : label}
      </button>
    </div>
  );
}

export function IncidentForm({ record, close, onSave }) {
  const { services, users, user, refresh, notify, openService } =
    useWorkspace();
  const navigate = useNavigate();
  const { submit, busy, error } = useSubmit(async (data) => {
    const fields = Object.fromEntries(data);
    const result = record
      ? await api.put("/incidents/" + record._id, {
          ...fields,
          version: record.version,
        })
      : await api.post("/incidents", fields);
    await refresh();
    close();
    if (record) onSave(result.data);
    else navigate("/incidents/" + result.data._id);
    notify(record ? "Incident updated" : "Incident created");
  });
  if (!services.length)
    return (
      <Modal title="New incident" close={close}>
        <div className="dialog-pad">
          <p>Add a service before reporting an incident.</p>
          <button className="btn primary" onClick={() => openService()}>
            Add service
          </button>
        </div>
      </Modal>
    );
  return (
    <Modal title={record ? "Edit incident" : "New incident"} close={close}>
      <form className="dialog-pad" onSubmit={submit}>
        <label>
          Incident title
          <input
            name="title"
            autoFocus
            required
            minLength={2}
            maxLength={120}
            defaultValue={record?.title}
            placeholder="What is happening?"
          />
        </label>
        <small className="hint">
          <Globe2 size={13} /> Title, affected service and status appear on the
          public page.
        </small>
        <label>
          Internal description
          <textarea
            name="description"
            rows={3}
            maxLength={2000}
            defaultValue={record?.description}
            placeholder="Add context for the response team…"
          />
        </label>
        <div className="pair">
          <label>
            Affected service
            <select
              name="service"
              required
              defaultValue={record?.service || ""}
            >
              <option value="" disabled>
                Select service
              </option>
              {services.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Priority
            <select name="priority" defaultValue={record?.priority || "P2"}>
              {priorities.map((p, n) => (
                <option value={p} key={p}>
                  {p} · {["Critical", "High", "Medium", "Low"][n]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Assignee
          <select
            name="assignedTo"
            defaultValue={record?.assignedTo || user._id}
          >
            {users.map((u) => (
              <option key={u._id} value={u._id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
        <ErrorBox message={error} />
        <Actions
          close={close}
          busy={busy}
          label={record ? "Save changes" : "Create incident"}
        />
      </form>
    </Modal>
  );
}

export function ServiceForm({ record, close }) {
  const { refresh, notify } = useWorkspace();
  const [icon, setIcon] = useState(record?.icon || "server");
  const { submit, busy, error } = useSubmit(async (data) => {
    const fields = { ...Object.fromEntries(data), icon };
    if (record) await api.put("/services/" + record._id, fields);
    else await api.post("/services", fields);
    await refresh();
    close();
    notify(record ? "Service updated" : "Service added");
  });
  return (
    <Modal title={record ? "Edit service" : "Add service"} close={close}>
      <form className="dialog-pad" onSubmit={submit}>
        <label>
          Service name
          <input
            name="name"
            autoFocus
            minLength={2}
            required
            maxLength={60}
            placeholder="e.g. API Gateway"
            defaultValue={record?.name}
          />
        </label>
        <small className="hint">Service names are public.</small>
        <fieldset>
          <legend>Icon</legend>
          <div className="icons">
            {serviceIcons.map((value) => (
              <button
                aria-label={value}
                title={value}
                type="button"
                key={value}
                aria-pressed={value === icon}
                onClick={() => setIcon(value)}
              >
                <ServiceIcon icon={value} />
              </button>
            ))}
          </div>
        </fieldset>
        <label>
          Internal description
          <textarea
            name="description"
            maxLength={300}
            rows={3}
            defaultValue={record?.description}
          />
        </label>
        <ErrorBox message={error} />
        <Actions
          close={close}
          busy={busy}
          label={record ? "Save changes" : "Add service"}
        />
      </form>
    </Modal>
  );
}
