// Netlify serverless function — proxies Queue-Times.com for Epic Universe, 5-min cache

const PARK_ID = 334; // Universal Epic Universe
const CACHE_TTL = 5 * 60 * 1000;

let cache = { data: null, fetchedAt: 0 };

// Maps Queue-Times.com's EXACT ride names -> our internal ride IDs
// Verified directly against https://queue-times.com/parks/334 (July 2026)
const NAME_MAP = {
  "Stardust Racers":                                 "stardust",
  "Constellation Carousel":                          "carousel",
  "Harry Potter and the Battle at the Ministry™":    "ministry",
  "Mario Kart™: Bowser's Challenge":                 "mariokart",
  "Mine-Cart Madness™":                              "minecart",
  "Yoshi's Adventure™":                               "yoshis",
  "Hiccup Wing Glider":                               "winggliders",
  "Fyre Drill":                                       "fyre",
  "Dragon Racer's Rally":                             "dragonracer",
  "Monsters Unchained: The Frankenstein Experiment":  "monsters",
  "Curse of the Werewolf":                            "werewolf",
  "Bowser Jr. Challenge":                             "bowserjr",
  "Meet Toothless and Friends":                       "meettoothless",
};

exports.handler = async () => {
  const now = Date.now();

  if (cache.data && now - cache.fetchedAt < CACHE_TTL) {
    return respond(200, { waits: cache.data, cached: true, age: Math.round((now - cache.fetchedAt) / 1000) });
  }

  try {
    const res = await fetch(`https://queue-times.com/parks/${PARK_ID}/queue_times.json`, {
      headers: { "User-Agent": "EpicUniversePlanner/2.0" },
    });
    if (!res.ok) throw new Error(`Queue-Times returned ${res.status}`);
    const json = await res.json();

    const waits = {};
    const lands = json.lands ?? [];
    for (const land of lands) {
      for (const ride of land.rides ?? []) {
        const id = NAME_MAP[ride.name];
        if (id) {
          waits[id] = { wait: ride.wait_time ?? 0, isOpen: ride.is_open !== false };
        }
      }
    }

    cache = { data: waits, fetchedAt: now };
    return respond(200, { waits, cached: false, fetchedAt: new Date(now).toISOString() });
  } catch (err) {
    if (cache.data) {
      return respond(200, { waits: cache.data, cached: true, stale: true, error: err.message });
    }
    return respond(500, { error: err.message, waits: {} });
  }
};

function respond(status, body) {
  return {
    statusCode: status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=300",
    },
    body: JSON.stringify(body),
  };
}
