import axios from "axios";
import { createContext, useContext } from "react";

export const api = axios.create({ baseURL: "/api", timeout: 15000 });
export const Workspace = createContext(null);
export const useWorkspace = () => useContext(Workspace);
export const errorText = (e) =>
  e.response?.data?.error ||
  "Could not reach IncidentFlow. Check your connection and retry.";
export const byId = (items, id) => items.find((item) => item._id === id);
export const initials = (name) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
export const stamp = (time) =>
  new Date(time).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
export function duration(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 1) return "<1m";
  if (m < 60) return m + "m";
  if (m < 1440)
    return Math.floor(m / 60) + "h" + (m % 60 ? " " + (m % 60) + "m" : "");
  return Math.floor(m / 1440) + "d";
}
export function ago(time) {
  const diff = Date.now() - new Date(time);
  return diff < 60000 ? "Just now" : duration(diff) + " ago";
}
export const activeOnly = (incidents) =>
  incidents.filter((i) => i.status !== "Resolved");
export function matches(i, query, services) {
  return [i.title, "INC-" + i.number, byId(services, i.service)?.name]
    .join(" ")
    .toLowerCase()
    .includes(query.toLowerCase().trim());
}
