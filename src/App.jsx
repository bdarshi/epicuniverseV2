import { useState, useEffect, useMemo } from "react";

/* ────────────────────────────────────────────────────────────────────────
   LAND META — hub-and-spoke layout, Celestial Park is the center
──────────────────────────────────────────────────────────────────────── */
const LAND_META = {
  "Celestial Park":       { color: "#818CF8", emoji: "✨", short: "Celestial", isHub: true },
  "Ministry of Magic":    { color: "#B45309", emoji: "⚡", short: "Ministry" },
  "Super Nintendo World": { color: "#DC2626", emoji: "🍄", short: "Nintendo" },
  "Isle of Berk":         { color: "#059669", emoji: "🐉", short: "Berk" },
  "Dark Universe":        { color: "#7C3AED", emoji: "💀", short: "Dark" },
};
const LANDS = Object.keys(LAND_META);

// Family-buffered walk model (hub-and-spoke, not a loop)
const HUB_WALK = 7;        // one-way between Celestial Park and any portal
const WITHIN_LAND_WALK = 9; // moving between two rides in the same land

function walkTime(fromLand, toLand) {
  if (!fromLand) return HUB_WALK; // entrance -> first land
  if (fromLand === toLand) return WITHIN_LAND_WALK;
  if (fromLand === "Celestial Park" || toLand === "Celestial Park") return HUB_WALK;
  return HUB_WALK * 2; // world -> hub -> world
}

/* ────────────────────────────────────────────────────────────────────────
   RIDES — every curve pulled hour-by-hour from Queue-Times (verified)
   expressFactor: null = not Express-eligible at all (full wait always)
                  1    = Express-eligible but ~0% discount modeled (n/a here)
                  0.5  = standard ~50% Express discount (validated real-world avg)
                  0.7  = weaker discount (slow-loading / low-capacity exception)
──────────────────────────────────────────────────────────────────────── */
const RIDES = [
  {
    id: "ministry", name: "Harry Potter and the Battle at the Ministry", land: "Ministry of Magic",
    minH: 40, dur: 9, expressFactor: 0.5, single: true,
    curve: {8:92,9:114,10:135,11:126,12:119,13:123,14:129,15:130,16:127,17:118,18:104,19:87,20:65,21:49,22:55,23:35},
  },
  {
    id: "minecart", name: "Mine-Cart Madness", land: "Super Nintendo World",
    minH: 36, dur: 4, expressFactor: 0.5, single: true,
    curve: {8:96,9:74,10:114,11:131,12:132,13:120,14:115,15:115,16:115,17:111,18:106,19:96,20:84,21:75,22:90,23:54},
  },
  {
    id: "mariokart", name: "Mario Kart: Bowser's Challenge", land: "Super Nintendo World",
    minH: 40, dur: 8, expressFactor: 0.5, single: true,
    curve: {8:52,9:66,10:97,11:123,12:110,13:94,14:92,15:92,16:88,17:79,18:66,19:54,20:39,21:27,22:30,23:24},
  },
  {
    id: "winggliders", name: "Hiccup's Wing Gliders", land: "Isle of Berk",
    minH: 40, dur: 5, expressFactor: 0.5, single: false,
    curve: {8:14,9:20,10:47,11:68,12:67,13:62,14:58,15:58,16:54,17:51,18:44,19:38,20:30,21:23,22:21,23:13},
  },
  {
    id: "werewolf", name: "Curse of the Werewolf", land: "Dark Universe",
    minH: 40, dur: 3, expressFactor: 0.5, single: true,
    curve: {8:7,9:11,10:26,11:51,12:60,13:63,14:63,15:64,16:64,17:59,18:52,19:48,20:43,21:32,22:19,23:10},
  },
  {
    id: "dragonracer", name: "Dragon Racer's Rally", land: "Isle of Berk",
    minH: 48, dur: 4, expressFactor: null, single: false,
    curve: {8:11,9:17,10:43,11:52,12:49,13:45,14:43,15:42,16:40,17:38,18:34,19:28,20:21,21:15,22:15,23:5},
  },
  {
    id: "stardust", name: "Stardust Racers", land: "Celestial Park",
    minH: 48, dur: 3, expressFactor: 0.5, single: true,
    curve: {8:16,9:20,10:32,11:40,12:43,13:39,14:34,15:32,16:31,17:31,18:30,19:30,20:36,21:33,22:18,23:26},
  },
  {
    id: "carousel", name: "Constellation Carousel", land: "Celestial Park",
    minH: 0, dur: 4, expressFactor: 0.7, single: false,
    curve: {8:6,9:6,10:7,11:14,12:19,13:20,14:20,15:21,16:22,17:22,18:23,19:25,20:31,21:32,22:28,23:36},
  },
  {
    id: "yoshis", name: "Yoshi's Adventure", land: "Super Nintendo World",
    minH: 34, dur: 4, expressFactor: 0.5, single: false,
    curve: {8:8,9:15,10:43,11:64,12:61,13:51,14:43,15:41,16:38,17:33,18:28,19:23,20:17,21:12,22:18,23:7},
  },
  {
    id: "fyre", name: "Fyre Drill", land: "Isle of Berk",
    minH: 40, dur: 4, expressFactor: 0.5, single: false,
    curve: {8:5,9:6,10:13,11:33,12:41,13:39,14:37,15:37,16:32,17:27,18:19,19:13,20:8,21:6,22:5,23:5},
  },
  {
    id: "monsters", name: "Monsters Unchained: The Frankenstein Experiment", land: "Dark Universe",
    minH: 48, dur: 6, expressFactor: 0.5, single: true,
    curve: {8:11,9:13,10:17,11:26,12:28,13:26,14:24,15:24,16:23,17:20,18:18,19:15,20:14,21:12,22:10,23:10},
  },
  {
    id: "bowserjr", name: "Bowser Jr. Challenge", land: "Super Nintendo World",
    minH: 0, dur: 6, expressFactor: null, single: false, notARide: true,
    tip: "Requires a $45 Power-Up Band and completing Key Challenges around Super Nintendo World first — this isn't a walk-up ride.",
    curve: {8:5,9:5,10:6,11:6,12:7,13:8,14:9,15:9,16:9,17:9,18:9,19:9,20:8,21:7,22:20,23:11},
  },
  {
    id: "meettoothless", name: "Meet Toothless and Friends", land: "Isle of Berk",
    minH: 0, dur: 15, expressFactor: null, single: false, isMeet: true,
    tip: "Continuous queue, not Express-eligible — this is often the longest wait in the whole park.",
    curve: {8:50,9:70,10:92,11:92,12:85,13:79,14:75,15:73,16:72,17:69,18:65,19:60,20:51,21:43,22:35,23:35},
  },
];

// Fixed-slot meet & greets — no live wait, they appear on a schedule, not a queue
const FIXED_MEETS = [
  { id: "meetmarioluigi", name: "Meet Mario & Luigi", land: "Super Nintendo World", dur: 60, pattern: "hour",
    tip: "Appearances at the top of every hour (:00) — line up about 15 min early." },
  { id: "meetpeach", name: "Meet Princess Peach", land: "Super Nintendo World", dur: 60, pattern: "20past",
    tip: "Appearances at :20 past every hour — line up about 15 min early." },
];

// Shows — fixed showtimes pulled from TouringPlans (refresh per actual visit date)
const SHOWS = [
  { id: "cirque", name: "Le Cirque Arcanus", land: "Ministry of Magic", dur: 25,
    times: ["10:30am","11:20am","12:10pm","1:40pm","2:30pm","3:15pm","4:00pm","4:45pm","5:30pm","6:20pm","7:05pm","7:55pm"] },
  { id: "dragonshow", name: "The Untrainable Dragon", land: "Isle of Berk", dur: 25,
    times: ["10:30am","11:20am","12:05pm","12:50pm","1:40pm","2:50pm","3:40pm","4:25pm","5:10pm","6:00pm","7:10pm","8:00pm"] },
  { id: "goodnight", name: "Universal Celestial Goodnight", land: "Celestial Park", dur: 15,
    times: ["9:00pm"], oneTime: true },
];

const FOOD = {
  "Celestial Park": {
    sitdown: { name: "The Atlantic", emoji: "🌊", desc: "Fine dining — sea bass, Atlantic filet mignon, craft cocktails at the Aquaria Bar" },
    drink:   { name: "Bar Zenith", emoji: "🍸", desc: "Star-garita or Meteor Strike cocktail, with fountain-show views" },
    snack:   { name: "Comet Dogs", emoji: "🌭", desc: "Creative hot dogs, great view of Constellation Carousel" },
  },
  "Ministry of Magic": {
    sitdown: { name: "Café L'air De La Sirène", emoji: "☕", desc: "Bièraubeurre Crêpe sit-down, wizarding Paris atmosphere" },
    drink:   { name: "Café L'air De La Sirène", emoji: "🍺", desc: "Butterbeer in all its forms" },
    snack:   { name: "Bièraubeurre Crêpe to go", emoji: "🥞", desc: "Same crêpe, grab it and keep exploring" },
  },
  "Super Nintendo World": {
    sitdown: { name: "Toadstool Cafe", emoji: "🍄", desc: "Mario Burger + truffle fries, Chef Toad in an open kitchen" },
    drink:   { name: "The Bubbly Barrel", emoji: "🍹", desc: "DK Crush Float — banana-pineapple soft serve, souvenir mug option" },
    snack:   { name: "Yoshi's Snack Island", emoji: "🥟", desc: "Green or Red Shell Calzone" },
  },
  "Isle of Berk": {
    sitdown: { name: "Mead Hall", emoji: "🍗", desc: "Thawfest Platter — chicken, salmon, sausage in the longhouse" },
    drink:   { name: "Mead Hall", emoji: "🥛", desc: "Yaknog — malted chocolate, cinnamon, whipped cream" },
    snack:   { name: "Hooligan's Grog & Gruel", emoji: "🧀", desc: "Mac & Cheese Cone — the viral Berk classic" },
  },
  "Dark Universe": {
    sitdown: { name: "Das Stakehaus", emoji: "🍽️", desc: "Full sit-down dining built over the catacombs of Darkmoor" },
    drink:   { name: "Burning Blade Tavern", emoji: "🔥", desc: "Pure of Heart cocktail — smoked tableside" },
    snack:   { name: "Burning Blade Tavern", emoji: "🌶️", desc: "Burning Cheddar Bites" },
  },
};

const TIPS = [
  { emoji: "⏰", text: "Battle at the Ministry runs backwards from every other ride — it peaks at 10am (135 min avg) and craters after 6pm (49 min by 9pm). Save it for last." },
  { emoji: "🌙", text: "Constellation Carousel is the one ride that gets busier at night — 6 min in the morning, 31-32 min by 8-9pm. Ride it early or accept the wait." },
  { emoji: "🐉", text: "Meet Toothless routinely posts 90-min waits at rope drop and stays rough all day. It's not Express-eligible — decide up front if it's worth the time." },
  { emoji: "🎫", text: "Express Pass saves about 47% on average, but it varies a lot by ride: only ~13% off Curse of the Werewolf some days, up to 70% off Constellation Carousel. Dragon Racer's Rally has zero Express option — always full standby." },
  { emoji: "🚶", text: "Epic is hub-and-spoke, not a loop — every world-to-world walk routes back through Celestial Park. Budget 12-15 min between different lands." },
  { emoji: "🎮", text: "Bowser Jr. Challenge isn't a walk-up ride — it needs a $45 Power-Up Band and completed Key Challenges first." },
  { emoji: "📅", text: "Showtimes shift by date — double check Le Cirque Arcanus and The Untrainable Dragon times in the Universal app the morning of your visit." },
];

/* ────────────────────────────────────────────────────────────────────────
   HELPERS
──────────────────────────────────────────────────────────────────────── */
const fmt12 = (mins) => {
  let h = Math.floor(mins / 60) % 24, m = Math.round(mins % 60);
  const ap = h >= 12 ? "pm" : "am";
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, "0")}${ap}`;
};

function curveWait(ride, hourFloat) {
  const h = Math.min(23, Math.max(8, Math.round(hourFloat)));
  return ride.curve[h] ?? 20;
}
function effectiveWait(ride, hourFloat, hasExpress) {
  const base = curveWait(ride, hourFloat);
  if (hasExpress && ride.expressFactor != null) return Math.max(3, Math.round(base * ride.expressFactor));
  return base;
}
function waitColor(w) {
  if (w <= 15) return "#059669";
  if (w <= 40) return "#D97706";
  return "#DC2626";
}

/* ────────────────────────────────────────────────────────────────────────
   SCHEDULE BUILDER — pure function, order[] -> timed items[]
──────────────────────────────────────────────────────────────────────── */
function buildSchedule(order, cfg, liveWaits) {
  let cur = cfg.startMins;
  let lastLand = null;
  let brokeYet = false;
  const items = [];
  const nowHour = new Date().getHours() + new Date().getMinutes() / 60;

  for (const entry of order) {
    // hotel break trigger
    if (cfg.hotelBreak && !brokeYet && cur >= cfg.breakStartMins) {
      const ew = lastLand ? walkTime(lastLand, "Celestial Park") : 0;
      if (ew) {
        items.push({ type: "walk", startMins: cur, endMins: cur + ew, land: lastLand, toExit: true });
        cur += ew;
      }
      items.push({ type: "break", startMins: cur, endMins: cfg.breakEndMins, id: "hotel-break" });
      cur = cfg.breakEndMins;
      lastLand = null;
      brokeYet = true;
    }

    const w = walkTime(lastLand, entry.land);
    if (w > 0) {
      items.push({ type: "walk", startMins: cur, endMins: cur + w, land: entry.land });
      cur += w;
    }

    if (entry.kind === "ride") {
      const closed = liveWaits[entry.id]?.isOpen === false;
      const hourFloat = cur / 60;
      const live = liveWaits[entry.id];
      // Only trust live data if this ride's SCHEDULED time is close to right now —
      // otherwise a ride slotted for 2pm would wrongly show this morning's live wait.
      const liveIsRelevant = live && Math.abs(hourFloat - nowHour) <= 1;
      const rawWait = liveIsRelevant ? live.wait : curveWait(entry, hourFloat);
      const wait = closed ? 0
        : (cfg.hasExpress && entry.expressFactor != null
            ? Math.max(3, Math.round(rawWait * entry.expressFactor))
            : rawWait);
      const total = closed ? 0 : wait + entry.dur;
      const endMins = cur + total;
      items.push({
        type: "ride", ride: entry, wait, isLive: liveIsRelevant, startMins: cur,
        endMins, closed, overflowsClose: !closed && endMins > cfg.closeMins,
      });
      if (!closed) cur += total;
      lastLand = entry.land;
    } else if (entry.kind === "fixedmeet") {
      const endMins = cur + entry.dur;
      items.push({ type: "fixedmeet", meet: entry, startMins: cur, endMins, overflowsClose: endMins > cfg.closeMins });
      cur = endMins;
      lastLand = entry.land;
    } else if (entry.kind === "show") {
      const showMins = entry.chosenMins ?? cur;
      const waitGap = showMins - cur;
      if (waitGap > 0) {
        items.push({ type: "showgap", startMins: cur, endMins: showMins });
      }
      const startAt = Math.max(cur, showMins);
      const endMins = startAt + entry.dur;
      items.push({ type: "show", show: entry, startMins: startAt, endMins, overflowsClose: endMins > cfg.closeMins });
      cur = endMins;
      lastLand = entry.land;
    }
  }
  return { items, endMins: cur };
}

/* ────────────────────────────────────────────────────────────────────────
   SMALL UI PIECES
──────────────────────────────────────────────────────────────────────── */
function Chip({ label, color }) {
  return (
    <span style={{
      fontSize: 11, fontWeight: 800, padding: "3px 8px", borderRadius: 8,
      background: `${color}18`, color, whiteSpace: "nowrap",
    }}>{label}</span>
  );
}

function LandTag({ land }) {
  const m = LAND_META[land];
  return <Chip label={`${m.emoji} ${m.short}`} color={m.color} />;
}

/* ────────────────────────────────────────────────────────────────────────
   SETUP SCREEN
──────────────────────────────────────────────────────────────────────── */
function SetupScreen({ onStart }) {
  const [hasExpress, setHasExpress] = useState(false);
  const [hotelBreak, setHotelBreak] = useState(false);
  const [breakStart, setBreakStart] = useState("12:00");
  const [breakEnd, setBreakEnd] = useState("16:00");
  const [startHour, setStartHour] = useState(9);
  const [closeHour, setCloseHour] = useState(21);

  const toMins = (hhmm) => {
    const [h, m] = hhmm.split(":").map(Number);
    return h * 60 + m;
  };

  // portal positions around the hub, matching real relative layout
  const portals = [
    { land: "Ministry of Magic", angle: -55 },
    { land: "Super Nintendo World", angle: -15 },
    { land: "Isle of Berk", angle: 35 },
    { land: "Dark Universe", angle: 100 },
  ];
  const R = 92;

  return (
    <div style={{ minHeight: "100vh", background: "#FFFDF7" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,wght@1,500;1,600&family=Manrope:wght@500;700;800&display=swap');
        @keyframes twinkle { 0%,100%{opacity:.3} 50%{opacity:1} }
        @keyframes pulseGlow { 0%,100%{ box-shadow: 0 0 0 0 rgba(129,140,248,0.5);} 50%{ box-shadow: 0 0 0 10px rgba(129,140,248,0);} }
        .epic-hero-title { font-family:'Fraunces', serif; font-style:italic; }
        .epic-body { font-family:'Manrope', sans-serif; }
      `}</style>

      {/* ── COSMIC HERO ── */}
      <div className="epic-body" style={{
        position: "relative", overflow: "hidden",
        background: "radial-gradient(ellipse at 50% 0%, #2b2560 0%, #14122b 55%, #0b0a1a 100%)",
        padding: "36px 20px 70px", textAlign: "center",
      }}>
        {/* starfield */}
        {Array.from({ length: 28 }).map((_, i) => {
          const seed = (i * 37) % 100;
          return (
            <div key={i} style={{
              position: "absolute", top: `${(seed * 2.6) % 90}%`, left: `${(i * 53) % 96}%`,
              width: i % 5 === 0 ? 3 : 2, height: i % 5 === 0 ? 3 : 2, borderRadius: "50%",
              background: "#fff", animation: `twinkle ${2 + (i % 4)}s ease-in-out infinite`,
              animationDelay: `${(i % 7) * 0.3}s`,
            }} />
          );
        })}

        <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 2, color: "#B4B0E8", textTransform: "uppercase", marginBottom: 8 }}>
          Universal Epic Universe
        </div>
        <h1 className="epic-hero-title" style={{ fontSize: 34, color: "#fff", lineHeight: 1.1, marginBottom: 4 }}>
          Day Planner
        </h1>
        <div style={{ fontSize: 12, color: "#8f8ad0", marginBottom: 30 }}>Five worlds. One hub. Zero guesswork.</div>

        {/* Hub & spoke diagram — the real park layout */}
        <div style={{ position: "relative", width: 220, height: 190, margin: "0 auto" }}>
          {portals.map(p => {
            const rad = (p.angle * Math.PI) / 180;
            const x = 110 + R * Math.cos(rad);
            const y = 95 + R * Math.sin(rad) * 0.72;
            const m = LAND_META[p.land];
            return (
              <div key={p.land}>
                <svg style={{ position: "absolute", top: 0, left: 0, overflow: "visible", pointerEvents: "none" }} width="220" height="190">
                  <line x1="110" y1="95" x2={x} y2={y} stroke={m.color} strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="3,4" />
                </svg>
                <div style={{
                  position: "absolute", left: x - 22, top: y - 22, width: 44, height: 44, borderRadius: "50%",
                  background: `${m.color}20`, border: `1.5px solid ${m.color}80`,
                  display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18,
                }}>{m.emoji}</div>
                <div style={{
                  position: "absolute", left: x - 32, top: y + 24, width: 64, textAlign: "center",
                  fontSize: 9, fontWeight: 700, color: "#c8c4f0",
                }}>{m.short}</div>
              </div>
            );
          })}
          {/* hub center */}
          <div style={{
            position: "absolute", left: 110 - 26, top: 95 - 26, width: 52, height: 52, borderRadius: "50%",
            background: "radial-gradient(circle, #FDE68A, #F59E0B)", display: "flex", alignItems: "center",
            justifyContent: "center", fontSize: 22, animation: "pulseGlow 2.6s ease-in-out infinite",
          }}>✨</div>
        </div>
        <div style={{ fontSize: 10, color: "#8f8ad0", marginTop: 6 }}>Celestial Park — the hub every world connects through</div>
      </div>

      {/* ── FORM ── */}
      <div className="epic-body" style={{ padding: "20px 16px 40px", marginTop: -36 }}>
        <div style={{ background: "#fff", border: "1.5px solid #e8e5de", borderRadius: 18, padding: 16, marginBottom: 12, boxShadow: "0 8px 24px rgba(20,18,40,0.06)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 800, color: "#1a1a2e" }}>🎫 Express Pass</div>
              <div style={{ fontSize: 11, color: "#8a8798", marginTop: 2 }}>~50% off most rides, varies by ride</div>
            </div>
            <button onClick={() => setHasExpress(!hasExpress)} style={{
              padding: "7px 16px", borderRadius: 20, border: "none",
              background: hasExpress ? "#05966918" : "#f0eee6", color: hasExpress ? "#059669" : "#8a8798",
              fontSize: 12, fontWeight: 900, cursor: "pointer",
            }}>{hasExpress ? "ON" : "OFF"}</button>
          </div>
        </div>

        <div style={{ background: "#fff", border: "1.5px solid #e8e5de", borderRadius: 18, padding: 16, marginBottom: 12, boxShadow: "0 8px 24px rgba(20,18,40,0.06)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: hotelBreak ? 14 : 0 }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 800, color: "#1a1a2e" }}>🏨 Hotel Break</div>
              <div style={{ fontSize: 11, color: "#8a8798", marginTop: 2 }}>Midday rest, splits your day</div>
            </div>
            <button onClick={() => setHotelBreak(!hotelBreak)} style={{
              padding: "7px 16px", borderRadius: 20, border: "none",
              background: hotelBreak ? "#05966918" : "#f0eee6", color: hotelBreak ? "#059669" : "#8a8798",
              fontSize: 12, fontWeight: 900, cursor: "pointer",
            }}>{hotelBreak ? "ON" : "OFF"}</button>
          </div>
          {hotelBreak && (
            <div style={{ display: "flex", gap: 10 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 10, color: "#8a8798", marginBottom: 4, fontWeight: 700 }}>LEAVE PARK</div>
                <input type="time" value={breakStart} onChange={e => setBreakStart(e.target.value)}
                  style={{ width: "100%", padding: 10, borderRadius: 10, border: "1.5px solid #e8e5de", fontSize: 14 }} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 10, color: "#8a8798", marginBottom: 4, fontWeight: 700 }}>BACK AT PARK</div>
                <input type="time" value={breakEnd} onChange={e => setBreakEnd(e.target.value)}
                  style={{ width: "100%", padding: 10, borderRadius: 10, border: "1.5px solid #e8e5de", fontSize: 14 }} />
              </div>
            </div>
          )}
        </div>

        <div style={{ background: "#fff", border: "1.5px solid #e8e5de", borderRadius: 18, padding: 16, marginBottom: 24, boxShadow: "0 8px 24px rgba(20,18,40,0.06)" }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: "#1a1a2e", marginBottom: 10 }}>🕐 Park Hours</div>
          <div style={{ display: "flex", gap: 10 }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 10, color: "#8a8798", marginBottom: 4, fontWeight: 700 }}>START</div>
              <select value={startHour} onChange={e => setStartHour(Number(e.target.value))}
                style={{ width: "100%", padding: 10, borderRadius: 10, border: "1.5px solid #e8e5de", fontSize: 14 }}>
                {[8, 9, 10].map(h => <option key={h} value={h}>{fmt12(h * 60)}</option>)}
              </select>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 10, color: "#8a8798", marginBottom: 4, fontWeight: 700 }}>CLOSE</div>
              <select value={closeHour} onChange={e => setCloseHour(Number(e.target.value))}
                style={{ width: "100%", padding: 10, borderRadius: 10, border: "1.5px solid #e8e5de", fontSize: 14 }}>
                {[19, 20, 21, 22].map(h => <option key={h} value={h}>{fmt12(h * 60)}</option>)}
              </select>
            </div>
          </div>
        </div>

        <button onClick={() => onStart({
          hasExpress, hotelBreak,
          breakStartMins: toMins(breakStart), breakEndMins: toMins(breakEnd),
          startMins: startHour * 60, closeMins: closeHour * 60,
        })} style={{
          width: "100%", padding: 16, borderRadius: 16, border: "none",
          background: "linear-gradient(135deg,#818CF8,#6366F1)", color: "#fff",
          fontSize: 15, fontWeight: 900, cursor: "pointer", boxShadow: "0 4px 20px rgba(99,102,241,0.3)",
        }}>Build My Day →</button>
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────
   PLAN TAB
──────────────────────────────────────────────────────────────────────── */
function PlanTab({ order, setOrder, cfg, liveWaits, schedule }) {
  const [trayOpen, setTrayOpen] = useState(true);
  const [expandedShow, setExpandedShow] = useState(null);

  const allPossible = useMemo(() => [
    ...RIDES.map(r => ({ ...r, kind: "ride", uid: "ride-" + r.id })),
    ...FIXED_MEETS.map(m => ({ ...m, kind: "fixedmeet", uid: "meet-" + m.id })),
    ...SHOWS.map(s => ({ ...s, kind: "show", uid: "show-" + s.id })),
  ], []);

  const usedUids = new Set(order.map(o => o.uid));
  const available = allPossible.filter(a => !usedUids.has(a.uid));

  const moveUp = (idx) => {
    if (idx === 0) return;
    const copy = [...order];
    [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
    setOrder(copy);
  };
  const moveDown = (idx) => {
    if (idx === order.length - 1) return;
    const copy = [...order];
    [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
    setOrder(copy);
  };
  const removeItem = (idx) => setOrder(order.filter((_, i) => i !== idx));

  const addItem = (item) => {
    setOrder([...order, item]);
    setExpandedShow(null);
  };

  const pickShowTime = (show, timeStr) => {
    const m = timeStr.match(/(\d+):(\d+)(am|pm)/);
    let h = parseInt(m[1]), min = parseInt(m[2]);
    if (m[3] === "pm" && h !== 12) h += 12;
    if (m[3] === "am" && h === 12) h = 0;
    setOrder([...order, { ...show, chosenMins: h * 60 + min }]);
    setExpandedShow(null);
  };

  return (
    <div style={{ padding: "12px 14px 40px" }}>
      {schedule.items.length === 0 && (
        <div style={{ textAlign: "center", padding: "30px 20px 10px", color: "#8a8798" }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>🎢</div>
          <div style={{ fontSize: 14 }}>Tap anything below to add it to your day</div>
        </div>
      )}

      {schedule.items.map((item, itemIdx) => {
        if (item.type === "walk") {
          return (
            <div key={"w" + itemIdx} style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 4px", fontSize: 11, color: "#a8a494" }}>
              <span>🚶</span><span>{item.endMins - item.startMins} min walk{item.toExit ? " to exit" : ""}</span>
            </div>
          );
        }
        if (item.type === "showgap") {
          return (
            <div key={"g" + itemIdx} style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 4px", fontSize: 11, color: "#a8a494" }}>
              <span>⏳</span><span>{item.endMins - item.startMins} min until showtime</span>
            </div>
          );
        }
        if (item.type === "break") {
          return (
            <div key={"b" + itemIdx} style={{ background: "#FEF3C7", border: "1.5px solid #FDE68A", borderRadius: 14, padding: 14, marginBottom: 10, textAlign: "center" }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: "#92400E" }}>🏨 Hotel Break</div>
              <div style={{ fontSize: 11, color: "#92400E", marginTop: 2 }}>{fmt12(item.startMins)} → back at the park {fmt12(item.endMins)}</div>
            </div>
          );
        }
        // ride / fixedmeet / show
        const land = item.type === "ride" ? item.ride.land : item.type === "fixedmeet" ? item.meet.land : item.show.land;
        const uid = item.type === "ride" ? "ride-" + item.ride.id : item.type === "fixedmeet" ? "meet-" + item.meet.id : "show-" + item.show.id;
        const idx = order.findIndex(o => o.uid === uid);
        return (
          <div key={uid} style={{
            background: "#fff", border: item.overflowsClose ? "1.5px solid #FCA5A5" : "1.5px solid #e8e5de", borderRadius: 14,
            padding: 14, marginBottom: 10, display: "flex", gap: 10, alignItems: "center",
            opacity: item.closed ? 0.5 : 1,
          }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <button onClick={() => moveUp(idx)} disabled={idx === 0} style={arrowStyle(idx === 0)}>▲</button>
              <button onClick={() => moveDown(idx)} disabled={idx === order.length - 1} style={arrowStyle(idx === order.length - 1)}>▼</button>
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: "#1a1a2e", marginBottom: 5 }}>
                {item.type === "ride" ? item.ride.name : item.type === "fixedmeet" ? item.meet.name : item.show.name}
              </div>
              <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                <LandTag land={land} />
                {item.type === "ride" && item.ride.minH > 0 && <Chip label={`${item.ride.minH}"+`} color="#8a8798" />}
                {item.type === "ride" && item.closed && <Chip label="Closed today" color="#DC2626" />}
                {item.type === "ride" && !item.closed && (
                  <Chip label={`${item.wait} min wait${item.isLive ? " · live" : ""}`} color={waitColor(item.wait)} />
                )}
                {item.type === "ride" && cfg.hasExpress && item.ride.expressFactor == null && (
                  <Chip label="No Express" color="#DC2626" />
                )}
                {item.overflowsClose && <Chip label="⚠️ After closing" color="#DC2626" />}
              </div>
              {(item.type === "ride" && item.ride.tip) && (
                <div style={{ fontSize: 11, color: "#8a8798", marginTop: 6, lineHeight: 1.4 }}>💡 {item.ride.tip}</div>
              )}
              {(item.type === "fixedmeet") && (
                <div style={{ fontSize: 11, color: "#8a8798", marginTop: 6, lineHeight: 1.4 }}>💡 {item.meet.tip}</div>
              )}
            </div>

            <div style={{ textAlign: "right", flexShrink: 0 }}>
              {!item.closed && <div style={{ fontSize: 13, fontWeight: 900, color: LAND_META[land].color }}>{fmt12(item.startMins)}</div>}
              {!item.closed && <div style={{ fontSize: 10, color: "#a8a494", marginTop: 1 }}>{fmt12(item.endMins)}</div>}
              <button onClick={() => removeItem(idx)} style={{ background: "none", border: "none", color: "#DC2626", fontSize: 11, fontWeight: 700, cursor: "pointer", marginTop: 6 }}>Remove</button>
            </div>
          </div>
        );
      })}

      {order.length > 0 && (
        <div style={{ textAlign: "center", padding: "10px 0 18px", fontSize: 12, color: "#8a8798" }}>
          Done around {fmt12(schedule.endMins)}
        </div>
      )}

      {/* ── INLINE ADD-ON TRAY ── */}
      <div style={{ marginTop: 8 }}>
        <div onClick={() => setTrayOpen(!trayOpen)} style={{
          padding: "12px 14px", borderRadius: trayOpen ? "12px 12px 0 0" : 12,
          background: "#fff", border: "1.5px solid #e8e5de", borderBottom: trayOpen ? "none" : "1.5px solid #e8e5de",
          display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer",
        }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 900, color: "#1a1a2e" }}>+ Add to your day</div>
            <div style={{ fontSize: 10, color: "#a8a494", marginTop: 2 }}>{available.length} available · tap to add</div>
          </div>
          <div style={{ fontSize: 14, color: "#c9c5b8" }}>{trayOpen ? "▲" : "▼"}</div>
        </div>
        {trayOpen && (
          <div style={{ borderRadius: "0 0 12px 12px", border: "1.5px solid #e8e5de", borderTop: "none", overflow: "hidden" }}>
            {available.length === 0 && (
              <div style={{ padding: 16, textAlign: "center", fontSize: 12, color: "#a8a494" }}>Everything's added!</div>
            )}
            {available.map((item, i) => (
              <div key={item.uid}>
                <div onClick={() => item.kind === "show" ? setExpandedShow(expandedShow === item.uid ? null : item.uid) : addItem(item)}
                  style={{
                    display: "flex", justifyContent: "space-between", alignItems: "center",
                    padding: "11px 14px", background: i % 2 === 0 ? "#fff" : "#FAFAF7",
                    borderTop: i > 0 ? "1px solid #f0edd6" : "none", cursor: "pointer",
                  }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 800, color: "#1a1a2e" }}>{item.name}</div>
                    <div style={{ display: "flex", gap: 5, marginTop: 4, flexWrap: "wrap" }}>
                      <LandTag land={item.land} />
                      {item.minH > 0 && <Chip label={`${item.minH}"+`} color="#8a8798" />}
                      {item.kind === "ride" && item.expressFactor === null && <Chip label="No Express" color="#DC2626" />}
                      {item.kind === "show" && <Chip label="Show · pick a time" color="#818CF8" />}
                      {item.kind === "fixedmeet" && <Chip label="Meet & Greet" color="#DC2626" />}
                    </div>
                  </div>
                  <div style={{ fontSize: 18, color: "#c9c5b8", marginLeft: 10 }}>{item.kind === "show" ? (expandedShow === item.uid ? "▲" : "▼") : "+"}</div>
                </div>
                {item.kind === "show" && expandedShow === item.uid && (
                  <div style={{ padding: "10px 14px 14px", background: "#FAFAF7", display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {item.times.map(t => (
                      <button key={t} onClick={() => pickShowTime(item, t)} style={{
                        padding: "8px 12px", borderRadius: 9, border: "1.5px solid #e8e5de",
                        background: "#fff", fontSize: 12, fontWeight: 800, cursor: "pointer",
                      }}>{t}</button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
function arrowStyle(disabled) {
  return {
    width: 26, height: 22, fontSize: 10, borderRadius: 6, border: "1px solid #e8e5de",
    background: disabled ? "#f5f3ec" : "#fff", color: disabled ? "#d8d4c8" : "#6366F1",
    cursor: disabled ? "default" : "pointer",
  };
}

/* ────────────────────────────────────────────────────────────────────────
   FOOD TAB
──────────────────────────────────────────────────────────────────────── */
function FoodTab() {
  return (
    <div style={{ padding: "12px 14px 40px" }}>
      {LANDS.map(land => (
        <div key={land} style={{ marginBottom: 18 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <span style={{ fontSize: 18 }}>{LAND_META[land].emoji}</span>
            <span style={{ fontSize: 14, fontWeight: 900, color: "#1a1a2e" }}>{land}</span>
          </div>
          {["sitdown", "drink", "snack"].map(cat => {
            const item = FOOD[land][cat];
            const label = cat === "sitdown" ? "Sit-down" : cat === "drink" ? "Drink" : "Snack to go";
            return (
              <div key={cat} style={{
                background: "#fff", border: "1.5px solid #e8e5de", borderRadius: 12,
                padding: 12, marginBottom: 8, display: "flex", gap: 10, alignItems: "center",
              }}>
                <div style={{ fontSize: 22 }}>{item.emoji}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 10, fontWeight: 800, color: LAND_META[land].color, textTransform: "uppercase", letterSpacing: 0.5 }}>{label}</div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: "#1a1a2e", marginTop: 1 }}>{item.name}</div>
                  <div style={{ fontSize: 11, color: "#8a8798", marginTop: 2, lineHeight: 1.4 }}>{item.desc}</div>
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────
   WAITS TAB
──────────────────────────────────────────────────────────────────────── */
function WaitsTab({ cfg, liveWaits, liveStatus }) {
  const nowHour = new Date().getHours() + new Date().getMinutes() / 60;
  const rows = RIDES.map(r => {
    const live = liveWaits[r.id];
    const closed = live?.isOpen === false;
    const wait = closed ? 0 : (live ? live.wait : curveWait(r, nowHour));
    const expressWait = cfg.hasExpress && r.expressFactor != null ? Math.max(3, Math.round(wait * r.expressFactor)) : null;
    return { ...r, wait, expressWait, closed, isLive: !!live };
  }).sort((a, b) => b.wait - a.wait);

  return (
    <div style={{ padding: "12px 14px 40px" }}>
      <div style={{ fontSize: 11, color: "#8a8798", textAlign: "center", marginBottom: 12 }}>
        {liveStatus === "ok" ? "🟢 Live wait times" : liveStatus === "loading" ? "Loading live data…" : "Showing typical waits (live data unavailable)"}
      </div>
      {rows.map(r => (
        <div key={r.id} style={{
          background: "#fff", border: "1.5px solid #e8e5de", borderRadius: 12,
          padding: 12, marginBottom: 8, display: "flex", alignItems: "center", gap: 12,
          opacity: r.closed ? 0.5 : 1,
        }}>
          <div style={{ width: 54, textAlign: "center", flexShrink: 0 }}>
            {r.closed ? (
              <div style={{ fontSize: 9, fontWeight: 900, color: "#DC2626" }}>CLOSED</div>
            ) : (
              <>
                <div style={{ fontSize: 18, fontWeight: 900, color: waitColor(r.expressWait ?? r.wait) }}>{r.expressWait ?? r.wait}</div>
                <div style={{ fontSize: 8, color: "#a8a494", fontWeight: 700 }}>min{r.expressWait != null ? " (Ex)" : ""}</div>
              </>
            )}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: "#1a1a2e" }}>{r.name}</div>
            <div style={{ display: "flex", gap: 5, marginTop: 4, flexWrap: "wrap" }}>
              <LandTag land={r.land} />
              {r.isLive && <Chip label="LIVE" color="#059669" />}
              {r.expressFactor == null && <Chip label="No Express" color="#DC2626" />}
              {r.single && <Chip label="👤 Single rider" color="#818CF8" />}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────
   TIPS TAB
──────────────────────────────────────────────────────────────────────── */
function TipsTab() {
  return (
    <div style={{ padding: "12px 14px 40px" }}>
      {TIPS.map((t, i) => (
        <div key={i} style={{
          background: "#fff", border: "1.5px solid #e8e5de", borderRadius: 12,
          padding: 14, marginBottom: 10, display: "flex", gap: 12,
        }}>
          <div style={{ fontSize: 22, flexShrink: 0 }}>{t.emoji}</div>
          <div style={{ fontSize: 13, color: "#3a3750", lineHeight: 1.5 }}>{t.text}</div>
        </div>
      ))}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────
   MAIN APP
──────────────────────────────────────────────────────────────────────── */
export default function App() {
  const [cfg, setCfg] = useState(null);
  const [order, setOrder] = useState([]);
  const [tab, setTab] = useState("plan");
  const [liveWaits, setLiveWaits] = useState({});
  const [liveStatus, setLiveStatus] = useState("loading");

  useEffect(() => {
    if (!cfg) return;
    let cancelled = false;
    async function poll() {
      try {
        const res = await fetch("/api/waittimes");
        const data = await res.json();
        if (!cancelled && data.waits) {
          setLiveWaits(data.waits);
          setLiveStatus("ok");
        }
      } catch {
        if (!cancelled) setLiveStatus("error");
      }
    }
    poll();
    const iv = setInterval(poll, 5 * 60 * 1000);
    return () => { cancelled = true; clearInterval(iv); };
  }, [cfg]);

  const handleStart = (config) => {
    setCfg(config);
    // sensible default order: worst morning waits first (rope-drop priority)
    const startHourFloat = config.startMins / 60;
    const defaultRides = RIDES
      .filter(r => !r.isMeet && !r.notARide)
      .sort((a, b) => curveWait(b, startHourFloat) - curveWait(a, startHourFloat))
      .map(r => ({ ...r, kind: "ride", uid: "ride-" + r.id }));
    setOrder(defaultRides);
  };

  if (!cfg) return <SetupScreen onStart={handleStart} />;

  const schedule = buildSchedule(order, cfg, liveWaits);

  return (
    <div style={{ minHeight: "100vh", background: "#FFFDF7" }}>
      <div style={{
        position: "sticky", top: 0, zIndex: 10, background: "#FFFDF7",
        borderBottom: "1.5px solid #e8e5de", padding: "14px 16px 10px",
      }}>
        <div style={{ fontSize: 18, fontWeight: 900, color: "#1a1a2e" }}>✨ Epic Universe</div>
        <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
          {[["plan", "📋 Plan"], ["food", "🍽️ Food"], ["waits", "⏱️ Waits"], ["tips", "💡 Tips"]].map(([key, label]) => (
            <button key={key} onClick={() => setTab(key)} style={{
              flex: 1, padding: "9px 4px", borderRadius: 10, border: "none",
              background: tab === key ? "#6366F1" : "#f0eee6",
              color: tab === key ? "#fff" : "#6a6780",
              fontSize: 12, fontWeight: 800, cursor: "pointer",
            }}>{label}</button>
          ))}
        </div>
      </div>

      {tab === "plan" && <PlanTab order={order} setOrder={setOrder} cfg={cfg} liveWaits={liveWaits} schedule={schedule} />}
      {tab === "food" && <FoodTab />}
      {tab === "waits" && <WaitsTab cfg={cfg} liveWaits={liveWaits} liveStatus={liveStatus} />}
      {tab === "tips" && <TipsTab />}
    </div>
  );
}
