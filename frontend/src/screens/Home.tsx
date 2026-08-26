import React from "react";

import { Icons } from "@/lib/icons";
import { brand } from "@/lib/brand";
import { useNavigate } from "@/lib/navigate";

const OFFSETS = [
  { min: -720, cities: [], note: "No permanently inhabited locations" },
  { min: -660, cities: ["Pago Pago", "Alofi", "Midway Atoll"] },
  { min: -600, cities: ["Honolulu", "Papeete", "Rarotonga"] },
  { min: -570, cities: ["Taiohae", "Marquesas Islands"] },
  { min: -540, cities: ["Rikitea", "Gambier Islands"] },
  { min: -480, cities: ["Anchorage", "Juneau", "Adamstown", "Fairbanks"] },
  { min: -420, cities: ["Los Angeles", "Vancouver", "Phoenix", "Tijuana", "Seattle"] },
  { min: -360, cities: ["Denver", "Calgary", "Mexico City", "Guatemala City", "San Salvador"] },
  { min: -300, cities: ["Chicago", "Houston", "Bogotá", "Lima", "Winnipeg"] },
  { min: -240, cities: ["New York", "Toronto", "Miami", "Santiago", "La Paz"] },
  { min: -210, cities: [], note: "Newfoundland is on UTC−02:30 until 1 November (daylight time)" },
  { min: -180, cities: ["São Paulo", "Buenos Aires", "Montevideo", "Halifax"] },
  { min: -150, cities: ["St. John's", "Corner Brook"] },
  { min: -120, cities: ["Fernando de Noronha", "Grytviken"] },
  { min: -60, cities: ["Praia", "Nuuk", "Ittoqqortoormiit"] },
  { min: 0, cities: ["Reykjavík", "Accra", "Abidjan", "Dakar", "Ponta Delgada"] },
  { min: 60, cities: ["London", "Dublin", "Lisbon", "Lagos", "Algiers"] },
  { min: 120, cities: ["Paris", "Berlin", "Madrid", "Rome", "Johannesburg"] },
  { min: 180, cities: ["Moscow", "Istanbul", "Cairo", "Nairobi", "Riyadh"] },
  { min: 210, cities: ["Tehran", "Mashhad"] },
  { min: 240, cities: ["Dubai", "Baku", "Tbilisi", "Yerevan", "Samara"] },
  { min: 270, cities: ["Kabul", "Kandahar"] },
  { min: 300, cities: ["Karachi", "Lahore", "Tashkent", "Yekaterinburg"] },
  { min: 330, cities: ["Delhi", "Mumbai", "Kolkata", "Bengaluru", "Colombo"] },
  { min: 345, cities: ["Kathmandu", "Pokhara"] },
  { min: 360, cities: ["Dhaka", "Almaty", "Omsk", "Bishkek"] },
  { min: 390, cities: ["Yangon", "Mandalay", "Cocos Islands"] },
  { min: 420, cities: ["Bangkok", "Jakarta", "Ho Chi Minh City", "Hanoi", "Krasnoyarsk"] },
  { min: 480, cities: ["Shanghai", "Hong Kong", "Singapore", "Manila", "Perth"] },
  { min: 525, cities: ["Eucla", "Border Village"] },
  { min: 540, cities: ["Tokyo", "Seoul", "Osaka", "Pyongyang", "Yakutsk"] },
  { min: 570, cities: ["Adelaide", "Darwin", "Broken Hill"] },
  { min: 600, cities: ["Sydney", "Melbourne", "Brisbane", "Port Moresby", "Vladivostok"] },
  { min: 630, cities: ["Lord Howe Island"] },
  { min: 660, cities: ["Nouméa", "Honiara", "Port Vila", "Magadan"] },
  { min: 720, cities: ["Auckland", "Wellington", "Suva", "Petropavlovsk-Kamchatsky"] },
  { min: 765, cities: ["Waitangi", "Chatham Islands"] },
  { min: 780, cities: ["Nukuʻalofa", "Apia", "Fakaofo"] },
  { min: 840, cities: ["Kiritimati", "Line Islands"] },
];

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Successive drift measurements returned by the /v1/time endpoint (ms: server − device)
const DRIFT_SAMPLES = [-1240, -1188, -1305, -1252, -1197, -1268];
const RESYNC_MS = 300000;
const TZDATA_VERSION = "2026a";

// Flip-clock tile face: top half slightly brighter than the bottom, split by the hinge line.
const FLIP_FACE =
  "linear-gradient(180deg, rgba(255,255,255,0.095) 0%, rgba(255,255,255,0.095) 50%, rgba(255,255,255,0.025) 50%, rgba(255,255,255,0.025) 100%)";

function pad2(n) {
  return String(n).padStart(2, "0");
}

function offsetLabel(min) {
  const sign = min < 0 ? "−" : "+";
  const a = Math.abs(min);
  return "UTC" + sign + pad2(Math.floor(a / 60)) + ":" + pad2(a % 60);
}

function partsFor(ms, offsetMin) {
  const d = new Date(ms + offsetMin * 60000);
  return {
    h: d.getUTCHours(),
    m: d.getUTCMinutes(),
    s: d.getUTCSeconds(),
    weekday: WEEKDAYS[d.getUTCDay()],
    day: d.getUTCDate(),
    month: MONTHS[d.getUTCMonth()],
    dayIndex: Math.floor((ms + offsetMin * 60000) / 86400000),
  };
}

function clockText(p, hour12) {
  if (!hour12) return { hh: pad2(p.h), mm: pad2(p.m), ss: pad2(p.s), mer: "" };
  const mer = p.h < 12 ? "AM" : "PM";
  let h = p.h % 12;
  if (h === 0) h = 12;
  return { hh: String(h), mm: pad2(p.m), ss: pad2(p.s), mer };
}

function FlipDigit({ ch, color, className, opacity = 1 }) {
  return (
    <span
      className={"relative inline-block rounded-[4px] text-center italic " + className}
      style={{
        color: color,
        opacity: opacity,
        backgroundImage: FLIP_FACE,
        border: "1px solid rgba(255,255,255,0.09)",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.07), 0 1px 2px rgba(0,0,0,0.5)",
      }}
    >
      {ch}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2"
        style={{ height: "1px", backgroundColor: "rgba(0,0,0,0.6)" }}
      />
    </span>
  );
}

function FlipNumber({ text, color, className, opacity = 1 }) {
  return (
    <span className="inline-flex items-center gap-[2px]">
      {String(text)
        .split("")
        .map((ch, i) => (
          <FlipDigit key={i} ch={ch} color={color} className={className} opacity={opacity} />
        ))}
    </span>
  );
}

function detectVisitor() {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || null;
    const min = -new Date().getTimezoneOffset();
    if (typeof min !== "number" || Number.isNaN(min)) return { zone: null, min: null };
    return { zone: zone, min: min };
  } catch {
    return { zone: null, min: null };
  }
}

export default function Screen() {
  const navigate = useNavigate();
  const visitor = React.useMemo(detectVisitor, []);
  const [now, setNow] = React.useState(() => Date.now());
  const [drift, setDrift] = React.useState(DRIFT_SAMPLES[0]);
  const [lastSync, setLastSync] = React.useState(() => Date.now());
  const [syncing, setSyncing] = React.useState(false);
  const [stale, setStale] = React.useState(false);
  const [hour12, setHour12] = React.useState(false);
  const [prefSaved, setPrefSaved] = React.useState(false);

  const attempts = React.useRef(0);
  const timeout = React.useRef(null);

  React.useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  React.useEffect(() => {
    return () => {
      if (timeout.current) clearTimeout(timeout.current);
    };
  }, []);

  const doSync = React.useCallback((force) => {
    if (timeout.current) clearTimeout(timeout.current);
    setSyncing(true);
    timeout.current = setTimeout(() => {
      const n = attempts.current;
      attempts.current = n + 1;
      const fails = !force && n % 3 === 2;
      setSyncing(false);
      if (fails) {
        setStale(true);
      } else {
        setStale(false);
        setDrift(DRIFT_SAMPLES[(n + 1) % DRIFT_SAMPLES.length]);
        setLastSync(Date.now());
      }
    }, 700);
  }, []);

  React.useEffect(() => {
    if (syncing) return;
    if (now - lastSync >= RESYNC_MS) doSync(true);
  }, [now, lastSync, syncing, doSync]);

  const serverMs = now + drift;
  const visitorParts = visitor.min === null ? null : partsFor(serverMs, visitor.min);
  const visitorClock = visitorParts ? clockText(visitorParts, hour12) : null;
  const utcParts = partsFor(serverMs, 0);

  const nextIn = Math.max(0, RESYNC_MS - (now - lastSync));
  const nextInText =
    pad2(Math.floor(nextIn / 60000)) + ":" + pad2(Math.floor((nextIn % 60000) / 1000));
  const lastSyncParts = partsFor(lastSync + drift, 0);

  const driftAbs = (Math.abs(drift) / 1000).toFixed(1);
  const driftWord = drift < 0 ? "fast" : "slow";

  const setFormat = (v) => {
    setHour12(v);
    setPrefSaved(true);
  };

  const accent = brand.accentColor;
  const amber = brand.primaryColor;
  const neutral = brand.neutralColor;

  return (
    <div
      className="min-h-full pb-16"
      style={{ backgroundColor: brand.backgroundColor, fontFamily: brand.fontBody }}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Heading */}
        <header className="pt-8 pb-5">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
            <div>
              <h1
                className="text-[26px] sm:text-[30px] font-semibold tracking-tight text-white"
                style={{ fontFamily: brand.fontHeading }}
              >
                World Clock Wall
              </h1>
              <p className="mt-1.5 text-sm" style={{ color: neutral }}>
                Live time in every UTC offset, {OFFSETS.length} rows from UTC&minus;12:00 to
                UTC+14:00. Served from one authoritative clock.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div
                className="flex rounded-lg p-0.5"
                style={{ backgroundColor: "rgba(255,255,255,0.06)" }}
                role="group"
                aria-label="Time format"
              >
                {[
                  { v: false, l: "24h" },
                  { v: true, l: "12h" },
                ].map((o) => (
                  <button
                    key={o.l}
                    onClick={() => setFormat(o.v)}
                    aria-pressed={hour12 === o.v}
                    className="px-3.5 py-1.5 text-xs font-semibold rounded-[6px] transition-colors"
                    style={
                      hour12 === o.v
                        ? { backgroundColor: accent, color: "#08120C" }
                        : { color: neutral }
                    }
                  >
                    {o.l}
                  </button>
                ))}
              </div>

              <button
                onClick={() => doSync(false)}
                disabled={syncing}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors disabled:opacity-70"
                style={{
                  border: "1px solid rgba(255,255,255,0.10)",
                  color: stale ? amber : accent,
                }}
              >
                <span
                  className={
                    "inline-block h-1.5 w-1.5 rounded-full " + (syncing ? "animate-pulse" : "")
                  }
                  style={{ backgroundColor: stale ? amber : accent }}
                />
                {syncing ? "Syncing…" : stale ? "Stale" : "Live"}
              </button>
            </div>
          </div>
        </header>

        {/* Stale / failure notice */}
        {stale && (
          <div
            className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-4 py-3"
            style={{
              backgroundColor: "rgba(255,176,32,0.10)",
              border: "1px solid rgba(255,176,32,0.30)",
            }}
          >
            <Icons.AlertCircle className="h-4 w-4 shrink-0" style={{ color: amber }} />
            <p className="text-sm flex-1 min-w-[16rem]" style={{ color: "#F2E2C4" }}>
              Couldn&rsquo;t reach the time server. The wall is still ticking from the last good
              sync at {pad2(lastSyncParts.h)}:{pad2(lastSyncParts.m)}:{pad2(lastSyncParts.s)} UTC,
              so times may be slightly stale.
            </p>
            <button
              onClick={() => doSync(true)}
              className="rounded-md px-3 py-1.5 text-xs font-semibold"
              style={{ backgroundColor: amber, color: "#1A1200" }}
            >
              Retry now
            </button>
          </div>
        )}

        {/* Anchor strip */}
        <div
          className="mb-4 grid gap-y-4 gap-x-8 rounded-xl px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto]"
          style={{
            backgroundColor: "rgba(255,255,255,0.035)",
            border: "1px solid rgba(255,255,255,0.07)",
          }}
        >
          <div className="flex items-baseline gap-4">
            {visitorParts ? (
              <>
                <div>
                  <div
                    className="text-[11px] uppercase tracking-[0.14em]"
                    style={{ color: neutral }}
                  >
                    Your time zone
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
                    <span className="font-mono tabular-nums leading-none inline-flex items-center gap-[3px]">
                      <FlipNumber
                        text={visitorClock.hh}
                        color={accent}
                        className="px-[6px] py-[6px] text-[26px]"
                      />
                      <span
                        className="px-[1px] text-[22px] italic leading-none"
                        style={{ color: accent, opacity: 0.55 }}
                      >
                        :
                      </span>
                      <FlipNumber
                        text={visitorClock.mm}
                        color={accent}
                        className="px-[6px] py-[6px] text-[26px]"
                      />
                      <span
                        className="px-[1px] text-[14px] italic leading-none"
                        style={{ color: accent, opacity: 0.4 }}
                      >
                        :
                      </span>
                      <FlipNumber
                        text={visitorClock.ss}
                        color={accent}
                        className="px-[4px] py-[5px] text-[14px]"
                        opacity={0.65}
                      />
                      {hour12 && (
                        <span
                          className="ml-1.5 text-[13px] font-sans font-semibold"
                          style={{ color: accent, opacity: 0.7 }}
                        >
                          {visitorClock.mer}
                        </span>
                      )}
                    </span>
                    <span className="text-sm" style={{ color: "#D6DCD8" }}>
                      {visitor.zone || "Local"} &middot; {offsetLabel(visitor.min)}
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs" style={{ color: neutral }}>
                    {visitorParts.weekday} {visitorParts.day} {visitorParts.month}{" "}
                    {new Date(serverMs + visitor.min * 60000).getUTCFullYear()} &middot; detected
                    from your browser, never stored
                  </div>
                </div>
              </>
            ) : (
              <div>
                <div className="text-[11px] uppercase tracking-[0.14em]" style={{ color: neutral }}>
                  Your time zone
                </div>
                <div className="mt-1.5 text-sm" style={{ color: "#D6DCD8" }}>
                  Your browser didn&rsquo;t report a usable time zone, so no row is highlighted.
                  Everything else on the wall is unaffected.
                </div>
              </div>
            )}
          </div>

          <div className="sm:text-right">
            <div className="text-[11px] uppercase tracking-[0.14em]" style={{ color: neutral }}>
              Server clock
            </div>
            <div
              className="mt-1 font-mono tabular-nums text-[20px] leading-none"
              style={{ color: "#D6DCD8" }}
            >
              {pad2(utcParts.h)}:{pad2(utcParts.m)}:{pad2(utcParts.s)} UTC
            </div>
            <div className="mt-1.5 text-xs leading-relaxed" style={{ color: neutral }}>
              Your device clock is {driftAbs}s {driftWord} &mdash; corrected on every tick.
              <br />
              Re-sync in {nextInText} &middot; tzdata {TZDATA_VERSION}
            </div>
          </div>
        </div>

        {/* Board */}
        <div
          className="overflow-hidden rounded-xl"
          style={{ border: "1px solid rgba(255,255,255,0.07)" }}
        >
          <div
            className="hidden md:grid grid-cols-[6.5rem_11rem_11rem_minmax(0,1fr)] gap-x-5 px-5 py-2.5 text-[10px] uppercase tracking-[0.16em]"
            style={{ color: neutral, borderBottom: "1px solid rgba(255,255,255,0.07)" }}
          >
            <div>Offset</div>
            <div>Time</div>
            <div>Local date</div>
            <div>Prominent cities</div>
          </div>

          <div>
            {OFFSETS.map((row, i) => {
              const p = partsFor(serverMs, row.min);
              const c = clockText(p, hour12);
              const isMine = visitor.min !== null && visitor.min === row.min;
              const dayDiff = visitorParts ? p.dayIndex - visitorParts.dayIndex : 0;
              const showDate = visitorParts ? dayDiff !== 0 : false;
              const digitColor = isMine ? accent : amber;

              return (
                <div
                  key={row.min}
                  className="grid grid-cols-[5rem_minmax(0,1fr)] md:grid-cols-[6.5rem_11rem_11rem_minmax(0,1fr)] items-baseline gap-x-5 gap-y-1 px-4 md:px-5 py-2.5 transition-colors hover:bg-white/[0.025]"
                  style={{
                    borderTop: i === 0 ? "none" : "1px solid rgba(255,255,255,0.055)",
                    backgroundColor: isMine ? "rgba(62,214,127,0.08)" : "transparent",
                    boxShadow: isMine ? "inset 3px 0 0 0 " + accent : "none",
                  }}
                >
                  <div
                    className="font-mono text-[12px] tracking-tight"
                    style={{ color: isMine ? accent : neutral }}
                  >
                    {offsetLabel(row.min)}
                  </div>

                  <div className="font-mono tabular-nums leading-none flex flex-wrap items-center gap-x-2 gap-y-1.5">
                    <span className="inline-flex items-center gap-[3px]">
                      <FlipNumber
                        text={c.hh}
                        color={digitColor}
                        className="px-[5px] py-[6px] text-[20px] md:text-[22px]"
                      />
                      <span
                        className="px-[1px] text-[18px] md:text-[19px] italic leading-none"
                        style={{ color: digitColor, opacity: 0.55 }}
                      >
                        :
                      </span>
                      <FlipNumber
                        text={c.mm}
                        color={digitColor}
                        className="px-[5px] py-[6px] text-[20px] md:text-[22px]"
                      />
                      <span
                        className="px-[1px] text-[12px] italic leading-none"
                        style={{ color: digitColor, opacity: 0.4 }}
                      >
                        :
                      </span>
                      <FlipNumber
                        text={c.ss}
                        color={digitColor}
                        className="px-[3px] py-[5px] text-[12px] md:text-[13px]"
                        opacity={0.6}
                      />
                    </span>
                    {hour12 && (
                      <span
                        className="text-[11px] font-sans font-semibold"
                        style={{ color: digitColor, opacity: 0.75 }}
                      >
                        {c.mer}
                      </span>
                    )}
                    {isMine && (
                      <span
                        className="font-sans text-[9px] font-bold uppercase tracking-[0.12em] rounded px-1.5 py-0.5"
                        style={{ backgroundColor: accent, color: "#08120C" }}
                      >
                        You
                      </span>
                    )}
                  </div>

                  <div className="col-start-2 md:col-start-3 text-[12px] leading-snug">
                    {showDate ? (
                      <span style={{ color: "#C8D0CB" }}>
                        {p.weekday} {p.day} {p.month}
                        <span style={{ color: neutral }}>
                          {" "}
                          &middot; {dayDiff > 0 ? "next day" : "previous day"}
                        </span>
                      </span>
                    ) : (
                      <span
                        className="hidden md:inline"
                        style={{ color: "rgba(139,148,143,0.35)" }}
                      >
                        same day
                      </span>
                    )}
                  </div>

                  <div className="col-span-2 md:col-span-1 md:col-start-4 text-[13px] leading-relaxed">
                    {row.cities.length > 0 ? (
                      <span style={{ color: "#C8D0CB" }}>
                        {row.cities.map((city, ci) => (
                          <span key={city}>
                            {ci > 0 && (
                              <span style={{ color: "rgba(139,148,143,0.45)" }}> &middot; </span>
                            )}
                            {city}
                          </span>
                        ))}
                      </span>
                    ) : (
                      <span className="italic" style={{ color: "rgba(139,148,143,0.6)" }}>
                        {row.note}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <footer className="mt-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <p className="text-xs leading-relaxed" style={{ color: neutral }}>
            No accounts, no ads, no tracking. Offsets and cities are evaluated against IANA tzdata{" "}
            {TZDATA_VERSION} for the instant shown.
            {prefSaved && (
              <span style={{ color: "rgba(139,148,143,0.75)" }}>
                {" "}
                Your {hour12 ? "12-hour" : "24-hour"} preference is kept in this browser only.
              </span>
            )}
          </p>
          <button
            onClick={() => navigate("status")}
            className="flex items-center gap-1.5 text-xs font-medium transition-opacity hover:opacity-80"
            style={{ color: accent }}
          >
            Service status
            <Icons.ChevronRight className="h-3.5 w-3.5" />
          </button>
        </footer>
      </div>
    </div>
  );
}
