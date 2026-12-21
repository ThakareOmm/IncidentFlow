import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Plus,
  Box,
  CheckCircle2,
  CircleDashed,
  CircleDot,
  CircleEllipsis,
  Cloud,
  CreditCard,
  Database,
  Globe2,
  LoaderCircle,
  Mail,
  Network,
  Server,
  ShieldCheck,
  X,
} from "lucide-react";
import { impacts, stages, serviceIcons } from "../shared/incidents";
import { useWorkspace, initials, errorText } from "./lib";

export function Brand() {
  return (
    <Link className="brand" to="/">
      <img src="/mark.svg" width="32" alt="" />
      IncidentFlow
    </Link>
  );
}

export function Avatar({ name = "Unknown" }) {
  const color = ["purple", "blue", "mint", "pink", "orange"][
    (name.charCodeAt(0) + name.length) % 5
  ];
  return (
    <span className={"avatar " + color} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

export function ServiceIcon({ icon }) {
  const Icon =
    [
      Server,
      Database,
      Globe2,
      CreditCard,
      ShieldCheck,
      Cloud,
      Mail,
      Box,
      Network,
    ][serviceIcons.indexOf(icon)] || Server;
  return (
    <span className={"service-icon " + icon}>
      <Icon size={16} />
    </span>
  );
}

export function Health({ value }) {
  return (
    <span className={"health h" + impacts.indexOf(value)}>
      <i />
      {value}
    </span>
  );
}

export function Priority({ value }) {
  return (
    <span className={"priority " + value}>
      <span aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      {value}
    </span>
  );
}

export function Status({ value }) {
  const index = stages.indexOf(value);
  const Icon = [CircleDashed, CircleDot, CircleEllipsis, CheckCircle2][index];
  return (
    <span className={"status s" + index}>
      <Icon size={14} strokeWidth={2.4} />
      {value}
    </span>
  );
}

export function Loading() {
  return (
    <div role="status" className="empty">
      <LoaderCircle className="animate-spin" size={20} /> Loading…
    </div>
  );
}
export function ErrorBox({ message, retry }) {
  return (
    message && (
      <div role="alert" className="error">
        {message}
        {retry && (
          <button type="button" onClick={retry}>
            Refresh
          </button>
        )}
      </div>
    )
  );
}

export function Modal({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <div className="panel-top">
          <h2>{title}</h2>
          <button className="icon-button" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function useSubmit(action) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action(
        new FormData(event.currentTarget),
        event.nativeEvent.submitter?.value,
      );
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return { submit, busy, error };
}

export function Heading({ title, subtitle, children }) {
  const { openNew } = useWorkspace();
  return (
    <div className="heading">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children ?? (
        <button className="btn primary" onClick={openNew}>
          <Plus /> New incident
        </button>
      )}
    </div>
  );
}
