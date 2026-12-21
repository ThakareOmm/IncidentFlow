import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  CalendarDays,
  ChevronDown,
  CircleCheck,
  Timer,
  TriangleAlert,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useWorkspace, activeOnly, duration } from "./lib";
import { average, dailyTrends } from "./metrics";
import { Heading, Health, ServiceIcon } from "./ui";
import { IncidentTable } from "./Incidents";

function Spark({ values, id }) {
  const peak = Math.max(1, ...values);
  const y = values.map((n) => 32 - (n * 28) / peak);
  let path = "M 0 " + y[0];
  for (let i = 1; i < values.length; i++) {
    const x = i * 8;
    path += ` C ${x - 4} ${y[i - 1]} ${x - 4} ${y[i]} ${x} ${y[i]}`;
  }
  return (
    <svg aria-hidden="true" className="spark" viewBox="0 0 104 40">
      <defs>
        <linearGradient id={id} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop stopColor="currentColor" stopOpacity=".26" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={path + " L104 40 H0 Z"} fill={"url(#" + id + ")"} />
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Metrics({ incidents, data }) {
  const active = activeOnly(incidents);
  const resolved = incidents.filter((i) => i.resolvedAt);
  const metrics = [
    ["Active incidents", active.length, Activity, "Opened", "Currently open"],
    [
      "Critical incidents",
      active.filter((i) => i.priority === "P1").length,
      TriangleAlert,
      "Critical",
      "Priority 1",
    ],
    ["Resolved", resolved.length, CircleCheck, "Resolved", "All time"],
    [
      "Avg. resolution",
      resolved.length ? duration(average(resolved)) : "—",
      Timer,
      "Average",
      "All time",
    ],
  ];
  return (
    <div className="metrics">
      {metrics.map(([label, value, Icon, series, caption]) => (
        <article className={"panel metric " + series} key={series}>
          <div>
            <span>
              <Icon size={17} />
            </span>
            {label}
          </div>
          <strong>{value}</strong>
          <small>{caption}</small>
          <span title={series + " per day · Last 14 days"}>
            <Spark id={"spark-" + series} values={data.map((d) => d[series])} />
          </span>
        </article>
      ))}
    </div>
  );
}

function Trends({ data, days, setDays }) {
  return (
    <section className="panel trends">
      <div className="panel-top">
        <h2>Incident trends</h2>
        <label className="range">
          <CalendarDays size={14} />
          Last {days} days
          <ChevronDown size={13} />
          <select
            aria-label="Trend period"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
          >
            {[7, 14, 30].map((n) => (
              <option value={n} key={n}>
                Last {n} days
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="legend">
        <span>Opened</span>
        <span>Resolved</span>
      </div>
      <div className="chart">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <AreaChart
            data={data}
            margin={{ top: 10, right: 18, bottom: 0, left: 0 }}
          >
            <defs>
              <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#9378ff" stopOpacity={0.32} />
                <stop offset="100%" stopColor="#9378ff" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid
              vertical={false}
              stroke="#2a2c38"
              strokeDasharray="4 5"
            />
            <XAxis
              dataKey="date"
              axisLine={false}
              tickLine={false}
              tickMargin={13}
              minTickGap={18}
              tick={{ fontSize: 11, fill: "#9295a8" }}
            />
            <YAxis
              width={32}
              axisLine={false}
              tickLine={false}
              tickMargin={10}
              allowDecimals={false}
              tick={{ fontSize: 11, fill: "#9295a8" }}
            />
            <Tooltip
              cursor={{ stroke: "#62617c" }}
              contentStyle={{
                background: "#191b26",
                border: "1px solid #36384b",
                borderRadius: 10,
                fontSize: 12,
              }}
            />
            <Area
              type="monotone"
              dataKey="Opened"
              stroke="#9981ff"
              strokeWidth={2.6}
              fill="url(#fill)"
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="Resolved"
              stroke="#35d6aa"
              strokeDasharray="6 4"
              strokeWidth={2}
              fill="none"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

export default function Dashboard() {
  const { services, incidents } = useWorkspace();
  const [days, setDays] = useState(14);
  const data = dailyTrends(incidents, 30);
  return (
    <>
      <Heading
        title="Dashboard"
        subtitle="An overview of your incidents and service health."
      />
      <Metrics incidents={incidents} data={data.slice(-14)} />
      <div className="middle">
        <Trends data={data.slice(-days)} days={days} setDays={setDays} />
        <section className="panel health-list">
          <div className="panel-top">
            <h2>Service health</h2>
            <Link className="link" to="/services">
              View all <ArrowRight />
            </Link>
          </div>
          {services.slice(0, 6).map((s) => (
            <Link
              key={s._id}
              to={"/incidents?service=" + s._id}
              className="service-row"
            >
              <ServiceIcon icon={s.icon} />
              <span className="flex-1 truncate">{s.name}</span>
              <Health value={s.health} />
            </Link>
          ))}
          {!services.length && (
            <Link className="empty" to="/services">
              Add your first service →
            </Link>
          )}
        </section>
      </div>
      <section className="panel">
        <div className="panel-top">
          <h2>Recent incidents</h2>
          <Link className="link" to="/incidents">
            View all <ArrowRight />
          </Link>
        </div>
        <IncidentTable rows={incidents.slice(0, 5)} />
      </section>
    </>
  );
}
