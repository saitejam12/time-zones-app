import React from "react";

import * as UI from "@/lib/ui";
import { Icons } from "@/lib/icons";
import { brand } from "@/lib/brand";
import { useNavigate } from "@/lib/navigate";

const { Tabs } = UI;
const { Search, Check, X, ChevronRight, FileText, Upload, ArrowLeft, AlertCircle, CheckCircle } = Icons;

const TONES = {
  ok: "#3ED67F",
  warn: "#FFB020",
  fail: "#E4645B",
  muted: "#8B948F",
};

const INITIAL_ENDPOINTS = [
  {
    id: "time",
    name: "GET /api/time",
    detail: "Authoritative UTC instant + offset/city table",
    region: "iad · fra · sin",
    state: "ok",
    p50: 38,
    p95: 96,
    checked: "12s ago",
  },
  {
    id: "health",
    name: "GET /api/health",
    detail: "Liveness probe · reports tzdata release",
    region: "iad · fra · sin",
    state: "ok",
    p50: 11,
    p95: 24,
    checked: "12s ago",
  },
  {
    id: "cdn",
    name: "Static SPA assets",
    detail: "index.html, JS/CSS bundles via CDN edge",
    region: "global",
    state: "ok",
    p50: 24,
    p95: 61,
    checked: "40s ago",
  },
  {
    id: "edge-euw",
    name: "Edge node eu-west-1",
    detail: "Elevated latency since 06:12Z, traffic shifted to fra",
    region: "eu-west-1",
    state: "warn",
    p50: 214,
    p95: 640,
    checked: "12s ago",
  },
];

const INITIAL_RELEASES = [
  {
    id: "2026b",
    version: "2026b",
    published: "2026-08-21",
    deployed: null,
    status: "available",
    notes: "Fiji sets DST start to 3 Nov; Egypt end date corrected.",
  },
  {
    id: "2026a",
    version: "2026a",
    published: "2026-02-11",
    deployed: "2026-02-12 09:14Z",
    status: "current",
    notes: "Chile DST end moved a week later; Iran retains +03:30.",
  },
  {
    id: "2025b",
    version: "2025b",
    published: "2025-03-22",
    deployed: "2025-03-22 17:48Z",
    status: "superseded",
    notes: "Paraguay stays on -03 year-round; historical fixes for Cuba.",
  },
  {
    id: "2025a",
    version: "2025a",
    published: "2025-01-15",
    deployed: "2025-01-16 08:02Z",
    status: "superseded",
    notes: "Mexico backzone tidy-up; no live offset changes.",
  },
  {
    id: "2024b",
    version: "2024b",
    published: "2024-09-04",
    deployed: "2024-09-05 10:30Z",
    status: "superseded",
    notes: "Improved handling of Asia/Almaty moving to +05.",
  },
  {
    id: "2024a",
    version: "2024a",
    published: "2024-02-01",
    deployed: "2024-02-02 11:20Z",
    status: "superseded",
    notes: "Kazakhstan unified to +05 from 1 March 2024.",
  },
];

const INITIAL_LOG = [
  { id: 21, ts: "2026-08-26 08:41:02Z", event: "Scheduled probe", target: "/api/time", region: "iad", result: "ok", ms: 36, note: "200 · tzdata 2026a" },
  { id: 20, ts: "2026-08-26 08:36:02Z", event: "Scheduled probe", target: "/api/time", region: "fra", result: "ok", ms: 44, note: "200 · tzdata 2026a" },
  { id: 19, ts: "2026-08-26 06:12:47Z", event: "Latency alert", target: "edge eu-west-1", region: "eu-west-1", result: "slow", ms: 640, note: "p95 above 500ms budget for 3 consecutive probes" },
  { id: 18, ts: "2026-08-26 05:58:13Z", event: "Scheduled probe", target: "/api/health", region: "sin", result: "ok", ms: 9, note: "200 · uptime 41d" },
  { id: 17, ts: "2026-08-25 23:04:00Z", event: "Day rollover check", target: "/api/time", region: "iad", result: "ok", ms: 33, note: "UTC+14 row advanced cleanly" },
  { id: 16, ts: "2026-08-25 19:22:31Z", event: "Scheduled probe", target: "/api/time", region: "fra", result: "ok", ms: 51, note: "200 · tzdata 2026a" },
  { id: 15, ts: "2026-08-25 14:07:09Z", event: "Cold start", target: "time-service", region: "sin", result: "slow", ms: 812, note: "First request after 20 min idle" },
  { id: 14, ts: "2026-08-25 09:15:44Z", event: "Scheduled probe", target: "/api/health", region: "iad", result: "ok", ms: 12, note: "200 · uptime 40d" },
  { id: 13, ts: "2026-08-24 21:40:18Z", event: "Probe failed", target: "/api/time", region: "fra", result: "failed", ms: 0, note: "504 upstream timeout · retried and recovered in 11s" },
  { id: 12, ts: "2026-08-24 21:40:29Z", event: "Recovered", target: "/api/time", region: "fra", result: "ok", ms: 47, note: "200 · no visitor-facing staleness recorded" },
  { id: 11, ts: "2026-08-24 12:00:03Z", event: "Scheduled probe", target: "/api/time", region: "iad", result: "ok", ms: 35, note: "200 · tzdata 2026a" },
  { id: 10, ts: "2026-08-23 16:31:55Z", event: "CDN purge", target: "static assets", region: "global", result: "ok", ms: 0, note: "Bundle 8f21c4 promoted to edge" },
  { id: 9, ts: "2026-08-23 04:18:22Z", event: "Scheduled probe", target: "/api/health", region: "fra", result: "ok", ms: 10, note: "200 · uptime 38d" },
  { id: 8, ts: "2026-08-22 11:09:41Z", event: "Scheduled probe", target: "/api/time", region: "sin", result: "ok", ms: 42, note: "200 · tzdata 2026a" },
  { id: 7, ts: "2026-08-21 18:55:07Z", event: "tzdata check", target: "release feed", region: "—", result: "slow", ms: 0, note: "Release 2026b published — deployment not yet applied" },
  { id: 6, ts: "2026-08-20 07:26:12Z", event: "Scheduled probe", target: "/api/time", region: "iad", result: "ok", ms: 39, note: "200 · tzdata 2026a" },
];

const RESULT_LABEL = { ok: "OK", slow: "Slow", failed: "Failed" };
const RESULT_TONE = { ok: "ok", slow: "warn", failed: "fail" };
const ENDPOINT_LABEL = { ok: "Operational", warn: "Degraded", fail: "Down" };

const ARCHITECTURE = [
  { name: "Static React SPA", note: "Served from CDN edge, no origin hit", present: true },
  { name: "Stateless time service", note: "Reads system IANA tzdata per request", present: true },
  { name: "Database", note: "Not present — nothing is stored", present: false },
  { name: "Cache / queue", note: "Not present — responses computed per request", present: false },
  { name: "Authentication", note: "Not present — open public site", present: false },
];

export default function Screen() {
  const navigate = useNavigate();
  const [tab, setTab] = React.useState("overview");
  const [endpoints, setEndpoints] = React.useState(INITIAL_ENDPOINTS);
  const [releases, setReleases] = React.useState(INITIAL_RELEASES);
  const [log, setLog] = React.useState(INITIAL_LOG);
  const [resultFilter, setResultFilter] = React.useState("all");
  const [query, setQuery] = React.useState("");
  const [lastChecked, setLastChecked] = React.useState("2026-08-26 08:41:02Z");
  const [checking, setChecking] = React.useState(false);
  const nextId = React.useRef(100);

  const current = releases.find((r) => r.status === "current");
  const pending = releases.find((r) => r.status === "available");
  const degraded = endpoints.filter((e) => e.state !== "ok");
  const overall = degraded.length === 0 ? "ok" : degraded.some((e) => e.state === "fail") ? "fail" : "warn";

  function stamp() {
    const d = new Date();
    return d.toISOString().slice(0, 19).replace("T", " ") + "Z";
  }

  function pushLog(entries) {
    const stamped = entries.map((e, i) => ({ id: nextId.current++, ts: stamp(), ms: 0, region: "—", ...e }));
    setLog((prev) => [...stamped, ...prev]);
  }

  function runHealthCheck() {
    setChecking(true);
    const ts = stamp();
    const recovering = endpoints.some((e) => e.state !== "ok");
    setEndpoints((prev) =>
      prev.map((e) =>
        e.state === "ok"
          ? { ...e, checked: "just now" }
          : { ...e, state: "ok", p50: 41, p95: 88, checked: "just now", detail: "Latency back within budget, traffic restored" }
      )
    );
    const entries = [
      {
        event: "Manual health check",
        target: "/api/health",
        region: "iad",
        result: "ok",
        ms: 10,
        note: "200 · tzdata " + (current ? current.version : "—") + " · stateless, no session",
      },
    ];
    if (recovering) {
      entries.unshift({
        event: "Recovered",
        target: "edge eu-west-1",
        region: "eu-west-1",
        result: "ok",
        ms: 58,
        note: "Latency back under 100ms after manual re-check",
      });
    }
    setLog((prev) => [
      ...entries.map((e) => ({ id: nextId.current++, ts, ...e })),
      ...prev,
    ]);
    setLastChecked(ts);
    setChecking(false);
  }

  function deployPending() {
    if (!pending) return;
    const ts = stamp();
    setReleases((prev) =>
      prev.map((r) => {
        if (r.id === pending.id) return { ...r, status: "current", deployed: ts };
        if (r.status === "current") return { ...r, status: "superseded" };
        return r;
      })
    );
    pushLog([
      {
        event: "tzdata deployed",
        target: "time-service",
        region: "global",
        result: "ok",
        ms: 0,
        note: "Release " + pending.version + " built and rolled out · offset table recomputed",
      },
    ]);
    setLastChecked(ts);
  }

  const filteredLog = log.filter((entry) => {
    if (resultFilter !== "all" && entry.result !== resultFilter) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      entry.event.toLowerCase().includes(q) ||
      entry.target.toLowerCase().includes(q) ||
      entry.region.toLowerCase().includes(q) ||
      entry.note.toLowerCase().includes(q)
    );
  });

  const counts = {
    all: log.length,
    ok: log.filter((e) => e.result === "ok").length,
    slow: log.filter((e) => e.result === "slow").length,
    failed: log.filter((e) => e.result === "failed").length,
  };

  function Pill({ tone, children }) {
    const c = TONES[tone] || TONES.muted;
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full px-2 py-[3px] text-[10px] font-semibold uppercase tracking-[0.12em]"
        style={{ color: c, backgroundColor: c + "14", border: "1px solid " + c + "33" }}
      >
        {children}
      </span>
    );
  }

  function Dot({ tone }) {
    const c = TONES[tone] || TONES.muted;
    return (
      <span
        className="inline-block h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: c, boxShadow: "0 0 8px " + c + "99" }}
      />
    );
  }

  function Panel({ children, className }) {
    return (
      <section
        className={"rounded-lg border " + (className || "")}
        style={{ backgroundColor: "rgba(255,255,255,0.025)", borderColor: "rgba(255,255,255,0.08)", borderRadius: brand.radius }}
      >
        {children}
      </section>
    );
  }

  function PanelHead({ title, note, right }) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5" style={{ borderColor: "rgba(255,255,255,0.07)" }}>
        <div>
          <h2 className="text-[13px] font-semibold uppercase tracking-[0.16em] text-white">{title}</h2>
          {note ? <p className="mt-1 text-xs" style={{ color: brand.neutralColor }}>{note}</p> : null}
        </div>
        {right}
      </div>
    );
  }

  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "releases", label: "tzdata releases", count: releases.length },
    { id: "log", label: "Probe log", count: log.length },
  ];

  return (
    <div
      className="min-h-full px-5 py-7 sm:px-8"
      style={{ backgroundColor: brand.backgroundColor, fontFamily: brand.fontBody, color: "#E9EEEB" }}
    >
      <div className="mx-auto max-w-6xl">
        {/* Heading */}
        <header className="flex flex-wrap items-start justify-between gap-6">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.28em]" style={{ color: brand.neutralColor }}>
              Operations
            </div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white" style={{ fontFamily: brand.fontHeading }}>
              Service Status
            </h1>
            <p className="mt-2 max-w-lg text-sm leading-relaxed" style={{ color: brand.neutralColor }}>
              Health of the stateless time service and the IANA tzdata release it is running. Best-effort availability, no SLA.
            </p>
          </div>
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <button
              onClick={runHealthCheck}
              disabled={checking}
              className="inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-sm font-semibold transition-opacity hover:opacity-85 disabled:opacity-50"
              style={{ backgroundColor: brand.primaryColor, color: "#151004", borderRadius: brand.radius }}
            >
              <Icons.CheckCircle className="h-4 w-4" />
              Run health check
            </button>
            <span className="font-mono text-[11px]" style={{ color: brand.neutralColor }}>
              Last checked {lastChecked}
            </span>
          </div>
        </header>

        {/* Overall banner */}
        <div
          className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border px-5 py-4"
          style={{
            borderColor: TONES[overall] + "40",
            backgroundColor: TONES[overall] + "0F",
            borderRadius: brand.radius,
          }}
        >
          <div className="flex items-center gap-3">
            <Dot tone={overall} />
            <div>
              <div className="text-base font-semibold" style={{ color: TONES[overall] }}>
                {overall === "ok" ? "All systems operational" : "Operational — " + degraded.length + " component degraded"}
              </div>
              <div className="mt-0.5 text-xs" style={{ color: brand.neutralColor }}>
                {overall === "ok"
                  ? "Time endpoint answering from all three regions. Wall of clocks is live."
                  : degraded.map((d) => d.name).join(", ") + " is slow. Visitor-facing times unaffected."}
              </div>
            </div>
          </div>
          <div className="font-mono text-xs" style={{ color: brand.neutralColor }}>
            tzdata <span style={{ color: brand.accentColor }}>{current ? current.version : "—"}</span> · service v1.4.2 · region iad/fra/sin
          </div>
        </div>

        {/* Pending release notice */}
        {pending ? (
          <div
            className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-lg border px-5 py-3.5"
            style={{ borderColor: brand.primaryColor + "3D", backgroundColor: brand.primaryColor + "0D", borderRadius: brand.radius }}
          >
            <div className="flex items-start gap-3">
              <Icons.AlertCircle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: brand.primaryColor }} />
              <div>
                <div className="text-sm font-semibold text-white">
                  IANA tzdata {pending.version} released 5 days ago and is not yet deployed
                </div>
                <div className="mt-0.5 text-xs" style={{ color: brand.neutralColor }}>
                  {pending.notes}
                </div>
              </div>
            </div>
            <button
              onClick={deployPending}
              className="inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-semibold"
              style={{ borderColor: brand.primaryColor + "66", color: brand.primaryColor, borderRadius: brand.radius }}
            >
              <Icons.Upload className="h-3.5 w-3.5" />
              Rebuild &amp; deploy {pending.version}
            </button>
          </div>
        ) : null}

        {/* Tabs */}
        <nav className="mt-8 flex gap-6 border-b" style={{ borderColor: "rgba(255,255,255,0.08)" }}>
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className="-mb-px border-b-2 pb-3 text-sm font-medium transition-colors"
                style={{
                  borderColor: active ? brand.accentColor : "transparent",
                  color: active ? "#FFFFFF" : brand.neutralColor,
                }}
              >
                {t.label}
                {typeof t.count === "number" ? (
                  <span className="ml-2 font-mono text-[11px]" style={{ color: brand.neutralColor }}>
                    {t.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* OVERVIEW */}
        {tab === "overview" ? (
          <div className="mt-6 space-y-5">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                { label: "tzdata in use", value: current ? current.version : "—", sub: current ? "deployed " + current.deployed : "", accent: true },
                { label: "Uptime · 30 days", value: "99.97%", sub: "1 failed probe, recovered in 11s" },
                { label: "Median response", value: "38 ms", sub: "p95 96 ms · /api/time" },
                { label: "Requests today", value: "3,412", sub: "≈1 per visitor per 5 min re-sync" },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-lg border px-4 py-3.5"
                  style={{ borderColor: "rgba(255,255,255,0.08)", backgroundColor: "rgba(255,255,255,0.025)", borderRadius: brand.radius }}
                >
                  <div className="text-[10px] font-semibold uppercase tracking-[0.16em]" style={{ color: brand.neutralColor }}>
                    {s.label}
                  </div>
                  <div
                    className="mt-2 font-mono text-2xl font-semibold tabular-nums"
                    style={{ color: s.accent ? brand.accentColor : "#FFFFFF" }}
                  >
                    {s.value}
                  </div>
                  <div className="mt-1 text-[11px] leading-snug" style={{ color: brand.neutralColor }}>
                    {s.sub}
                  </div>
                </div>
              ))}
            </div>

            <Panel>
              <PanelHead
                title="Components"
                note="Synthetic probes every 5 minutes from three regions"
                right={
                  <span className="font-mono text-[11px]" style={{ color: brand.neutralColor }}>
                    {endpoints.filter((e) => e.state === "ok").length}/{endpoints.length} healthy
                  </span>
                }
              />
              <div>
                {endpoints.map((e, i) => (
                  <div
                    key={e.id}
                    className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3.5"
                    style={{ borderTop: i === 0 ? "none" : "1px solid rgba(255,255,255,0.05)" }}
                  >
                    <Dot tone={e.state === "ok" ? "ok" : e.state === "warn" ? "warn" : "fail"} />
                    <div className="min-w-[15rem] flex-1">
                      <div className="font-mono text-sm text-white">{e.name}</div>
                      <div className="mt-0.5 text-xs" style={{ color: brand.neutralColor }}>
                        {e.detail}
                      </div>
                    </div>
                    <div className="font-mono text-xs tabular-nums" style={{ color: brand.neutralColor }}>
                      p50 <span className="text-white">{e.p50} ms</span> · p95 <span className="text-white">{e.p95} ms</span>
                    </div>
                    <div className="hidden w-24 font-mono text-[11px] sm:block" style={{ color: brand.neutralColor }}>
                      {e.checked}
                    </div>
                    <Pill tone={e.state === "ok" ? "ok" : e.state === "warn" ? "warn" : "fail"}>{ENDPOINT_LABEL[e.state]}</Pill>
                  </div>
                ))}
              </div>
            </Panel>

            <div className="grid gap-5 lg:grid-cols-2">
              <Panel>
                <PanelHead title="Deployment shape" note="Reviewed 2026-08-12 · no infrastructure to babysit" />
                <ul className="px-5 py-2">
                  {ARCHITECTURE.map((a, i) => (
                    <li
                      key={a.name}
                      className="flex items-start gap-3 py-2.5"
                      style={{ borderTop: i === 0 ? "none" : "1px solid rgba(255,255,255,0.05)" }}
                    >
                      {a.present ? (
                        <Icons.Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: brand.accentColor }} />
                      ) : (
                        <Icons.X className="mt-0.5 h-4 w-4 shrink-0" style={{ color: brand.neutralColor }} />
                      )}
                      <div>
                        <div className="text-sm" style={{ color: a.present ? "#FFFFFF" : brand.neutralColor }}>
                          {a.name}
                        </div>
                        <div className="text-xs" style={{ color: brand.neutralColor }}>
                          {a.note}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </Panel>

              <Panel>
                <PanelHead
                  title="Recent activity"
                  right={
                    <button
                      onClick={() => setTab("log")}
                      className="inline-flex items-center gap-1 text-xs font-medium"
                      style={{ color: brand.accentColor }}
                    >
                      Full log <Icons.ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  }
                />
                <ul className="px-5 py-2">
                  {log.slice(0, 5).map((entry, i) => (
                    <li
                      key={entry.id}
                      className="flex items-start gap-3 py-2.5"
                      style={{ borderTop: i === 0 ? "none" : "1px solid rgba(255,255,255,0.05)" }}
                    >
                      <span className="mt-1.5">
                        <Dot tone={RESULT_TONE[entry.result]} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-2">
                          <span className="text-sm text-white">{entry.event}</span>
                          <span className="font-mono text-[11px]" style={{ color: brand.neutralColor }}>
                            {entry.target}
                          </span>
                        </div>
                        <div className="truncate text-xs" style={{ color: brand.neutralColor }}>
                          {entry.note}
                        </div>
                      </div>
                      <span className="font-mono text-[11px] tabular-nums" style={{ color: brand.neutralColor }}>
                        {entry.ts.slice(11)}
                      </span>
                    </li>
                  ))}
                </ul>
              </Panel>
            </div>
          </div>
        ) : null}

        {/* RELEASES */}
        {tab === "releases" ? (
          <div className="mt-6 space-y-5">
            <Panel>
              <PanelHead
                title="IANA tzdata releases"
                note="Patching tzdata is the only ongoing operational duty. Checked weekly, Mondays 09:00Z."
              />
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr style={{ color: brand.neutralColor }}>
                      <th className="px-5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.16em]">Release</th>
                      <th className="px-5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.16em]">Published</th>
                      <th className="px-5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.16em]">Deployed</th>
                      <th className="hidden px-5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] md:table-cell">
                        Notable changes
                      </th>
                      <th className="px-5 py-2.5 text-right text-[10px] font-semibold uppercase tracking-[0.16em]">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {releases.map((r) => (
                      <tr key={r.id} style={{ borderTop: "1px solid rgba(255,255,255,0.05)" }}>
                        <td className="px-5 py-3 font-mono" style={{ color: r.status === "current" ? brand.accentColor : "#FFFFFF" }}>
                          {r.version}
                        </td>
                        <td className="px-5 py-3 font-mono text-xs tabular-nums" style={{ color: brand.neutralColor }}>
                          {r.published}
                        </td>
                        <td className="px-5 py-3 font-mono text-xs tabular-nums" style={{ color: r.deployed ? "#E9EEEB" : brand.neutralColor }}>
                          {r.deployed || "not deployed"}
                        </td>
                        <td className="hidden max-w-sm px-5 py-3 text-xs md:table-cell" style={{ color: brand.neutralColor }}>
                          {r.notes}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <Pill tone={r.status === "current" ? "ok" : r.status === "available" ? "warn" : "muted"}>
                            {r.status === "current" ? "In use" : r.status === "available" ? "Available" : "Superseded"}
                          </Pill>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>

            <Panel>
              <PanelHead title="Update routine" note="Written handover procedure · owner: platform on-call" />
              <ol className="space-y-3 px-5 py-4 text-sm" style={{ color: brand.neutralColor }}>
                {[
                  "Every Monday 09:00Z, check the IANA announce list for a new tzdata release.",
                  "If a release exists, rebuild the service image so the system tzdata is refreshed — no code change is required, offsets are always evaluated against system tzdata.",
                  "Deploy to staging, load the wall, and confirm any region named in the release notes appears under its new offset row.",
                  "Promote to production and confirm the version reported by /api/health matches the new release.",
                ].map((step, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="font-mono text-xs" style={{ color: brand.primaryColor }}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </Panel>
          </div>
        ) : null}

        {/* LOG */}
        {tab === "log" ? (
          <div className="mt-6">
            <Panel>
              <PanelHead
                title="Probe log"
                note="Last 7 days of synthetic probes and operator actions"
                right={
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Icons.Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2" style={{ color: brand.neutralColor }} />
                      <input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search events…"
                        className="w-48 rounded-md border bg-transparent py-1.5 pl-8 pr-2.5 text-xs text-white outline-none placeholder:opacity-60"
                        style={{ borderColor: "rgba(255,255,255,0.12)", borderRadius: brand.radius }}
                      />
                    </div>
                  </div>
                }
              />
              <div className="flex flex-wrap gap-2 px-5 py-3" style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                {["all", "ok", "slow", "failed"].map((f) => {
                  const active = resultFilter === f;
                  const tone = f === "all" ? "muted" : RESULT_TONE[f];
                  return (
                    <button
                      key={f}
                      onClick={() => setResultFilter(f)}
                      className="rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.1em]"
                      style={{
                        borderColor: active ? TONES[tone] + "66" : "rgba(255,255,255,0.10)",
                        backgroundColor: active ? TONES[tone] + "1A" : "transparent",
                        color: active ? TONES[tone] : brand.neutralColor,
                        borderRadius: 999,
                      }}
                    >
                      {f === "all" ? "All" : RESULT_LABEL[f]}
                      <span className="ml-1.5 font-mono opacity-70">{counts[f]}</span>
                    </button>
                  );
                })}
              </div>

              {filteredLog.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
                  <Icons.FileText className="h-6 w-6" style={{ color: brand.neutralColor }} />
                  <p className="mt-3 text-sm text-white">No matching entries</p>
                  <p className="mt-1 max-w-xs text-xs" style={{ color: brand.neutralColor }}>
                    Nothing in the last 7 days matches “{query || RESULT_LABEL[resultFilter]}”. Probes are kept for 7 days only — nothing is stored beyond that.
                  </p>
                  <button
                    onClick={() => {
                      setQuery("");
                      setResultFilter("all");
                    }}
                    className="mt-4 rounded-md border px-3 py-1.5 text-xs font-medium"
                    style={{ borderColor: "rgba(255,255,255,0.15)", color: "#FFFFFF", borderRadius: brand.radius }}
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr style={{ color: brand.neutralColor }}>
                        <th className="px-5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.16em]">Timestamp (UTC)</th>
                        <th className="px-5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.16em]">Event</th>
                        <th className="hidden px-5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] sm:table-cell">Target</th>
                        <th className="hidden px-5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] lg:table-cell">Detail</th>
                        <th className="px-5 py-2.5 text-right text-[10px] font-semibold uppercase tracking-[0.16em]">Result</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredLog.map((entry) => (
                        <tr key={entry.id} style={{ borderTop: "1px solid rgba(255,255,255,0.05)" }}>
                          <td className="whitespace-nowrap px-5 py-3 font-mono text-xs tabular-nums" style={{ color: brand.neutralColor }}>
                            {entry.ts}
                          </td>
                          <td className="px-5 py-3 text-white">{entry.event}</td>
                          <td className="hidden px-5 py-3 font-mono text-xs sm:table-cell" style={{ color: brand.neutralColor }}>
                            {entry.target}
                            <span className="ml-2 opacity-60">{entry.region}</span>
                          </td>
                          <td className="hidden max-w-md px-5 py-3 text-xs lg:table-cell" style={{ color: brand.neutralColor }}>
                            {entry.note}
                          </td>
                          <td className="whitespace-nowrap px-5 py-3 text-right">
                            {entry.ms ? (
                              <span className="mr-2 font-mono text-[11px] tabular-nums" style={{ color: brand.neutralColor }}>
                                {entry.ms} ms
                              </span>
                            ) : null}
                            <Pill tone={RESULT_TONE[entry.result]}>{RESULT_LABEL[entry.result]}</Pill>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </div>
        ) : null}

        {/* Footer */}
        <footer
          className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t pt-5 text-xs"
          style={{ borderColor: "rgba(255,255,255,0.07)", color: brand.neutralColor }}
        >
          <span>No accounts, no storage, no ads. This page is informational only.</span>
          <button
            onClick={() => navigate("home")}
            className="inline-flex items-center gap-1.5 font-medium"
            style={{ color: brand.accentColor }}
          >
            <Icons.ArrowLeft className="h-3.5 w-3.5" />
            Back to the world clock wall
          </button>
        </footer>
      </div>
    </div>
  );
}
