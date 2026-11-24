import "dotenv/config";
import crypto from "node:crypto";
import express from "express";
import session from "express-session";

const app = express();
const port = Number(process.env.PORT || 3001);
const redirectUri =
  process.env.STRAVA_REDIRECT_URI || "http://localhost:3001/api/auth/callback";
const appUrl = process.env.APP_URL || "http://localhost:5173";
const scopes = "read,activity:read_all";
const tokenRefreshes = new Map();

app.set("trust proxy", 1);
app.use(express.json());
app.use(
  session({
    name: "run-atlas.sid",
    secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex"),
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 30 * 24 * 60 * 60 * 1000,
    },
  }),
);

function requireStravaConfig(res) {
  if (!process.env.STRAVA_CLIENT_ID || !process.env.STRAVA_CLIENT_SECRET) {
    res.status(503).json({
      error: "Add STRAVA_CLIENT_ID and STRAVA_CLIENT_SECRET to your .env file to connect.",
    });
    return false;
  }
  return true;
}

function parseStravaError(body, status) {
  let details = "";
  try {
    const parsed = JSON.parse(body);
    details = parsed.message || parsed.errors?.map((item) => item.resource).join(", ") || "";
  } catch {
    details = body.slice(0, 200);
  }
  return new Error(`Strava returned ${status}${details ? `: ${details}` : ""}`);
}

function isStravaRateLimitError(error) {
  return error instanceof Error && /Strava returned 429|rate limit/i.test(error.message);
}

async function readResponse(response) {
  const body = await response.text();
  if (!response.ok) throw parseStravaError(body, response.status);
  return body ? JSON.parse(body) : null;
}

async function refreshAccessToken(req) {
  const token = req.session.strava;
  if (!token) throw new Error("Connect your Strava account to load activities.");
  if (token.expires_at * 1000 > Date.now() + 60_000) return token.access_token;

  const pendingRefresh = tokenRefreshes.get(req.sessionID);
  if (pendingRefresh) {
    const refreshed = await pendingRefresh;
    req.session.strava = refreshed;
    return refreshed.access_token;
  }

  const refresh = (async () => {
    const response = await fetch("https://www.strava.com/api/v3/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.STRAVA_CLIENT_ID || "",
        client_secret: process.env.STRAVA_CLIENT_SECRET || "",
        grant_type: "refresh_token",
        refresh_token: token.refresh_token,
      }),
    });
    return readResponse(response);
  })();
  tokenRefreshes.set(req.sessionID, refresh);
  try {
    const refreshed = await refresh;
    req.session.strava = refreshed;
    return refreshed.access_token;
  } finally {
    tokenRefreshes.delete(req.sessionID);
  }
}

async function stravaFetch(req, path) {
  const accessToken = await refreshAccessToken(req);
  const response = await fetch(`https://www.strava.com/api/v3${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return readResponse(response);
}

app.get("/api/auth/status", (req, res) => {
  const athlete = req.session.strava?.athlete;
  res.json({
    connected: Boolean(athlete),
    configured: Boolean(process.env.STRAVA_CLIENT_ID && process.env.STRAVA_CLIENT_SECRET),
    athlete: athlete
      ? {
          id: athlete.id,
          firstname: athlete.firstname,
          lastname: athlete.lastname,
          profile: athlete.profile,
        }
      : null,
  });
});

app.get("/api/auth/strava", (req, res) => {
  if (!requireStravaConfig(res)) return;
  const state = crypto.randomBytes(24).toString("hex");
  req.session.oauthState = state;
  const authorization = new URL("https://www.strava.com/oauth/authorize");
  authorization.search = new URLSearchParams({
    client_id: process.env.STRAVA_CLIENT_ID,
    response_type: "code",
    redirect_uri: redirectUri,
    approval_prompt: "auto",
    scope: scopes,
    state,
  }).toString();
  res.redirect(authorization.toString());
});

app.get("/api/auth/callback", async (req, res, next) => {
  const { code, state, error } = req.query;
  if (error) return res.redirect(`${appUrl}/?connect=cancelled`);
  if (
    typeof code !== "string" ||
    typeof state !== "string" ||
    !req.session.oauthState ||
    state !== req.session.oauthState
  ) {
    return res.status(400).send("The Strava authorization could not be verified. Please try again.");
  }

  delete req.session.oauthState;
  try {
    if (!requireStravaConfig(res)) return;
    const response = await fetch("https://www.strava.com/api/v3/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.STRAVA_CLIENT_ID,
        client_secret: process.env.STRAVA_CLIENT_SECRET,
        code,
        grant_type: "authorization_code",
      }),
    });
    req.session.strava = await readResponse(response);
    req.session.save((saveError) => {
      if (saveError) return next(saveError);
      res.redirect(`${appUrl}/?connect=success`);
    });
  } catch (requestError) {
    next(requestError);
  }
});

app.post("/api/auth/logout", (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie("run-atlas.sid", { httpOnly: true, sameSite: "lax" });
    res.json({ connected: false });
  });
});

app.get("/api/activities", async (req, res, next) => {
  if (!req.session.strava) {
    return res.status(401).json({ error: "Connect your Strava account to load activities." });
  }
  try {
    const activities = [];
    const maxPages = 20;
    for (let page = 1; page <= maxPages; page += 1) {
      const batch = await stravaFetch(
        req,
        `/athlete/activities?per_page=200&page=${page}`,
      );
      activities.push(...batch.filter((activity) => ["Run", "VirtualRun"].includes(activity.type)));
      if (batch.length < 200) break;
    }
    req.session.runSummaries = activities.map((activity) => ({
      id: activity.id,
      gear_id: activity.gear_id || null,
      distance: activity.distance || 0,
    }));
    req.session.insightsCache = null;
    res.json({ activities });
  } catch (error) {
    next(error);
  }
});

app.get("/api/insights", async (req, res, next) => {
  if (!req.session.strava) {
    return res.status(401).json({ error: "Connect your Strava account to load running insights." });
  }
  if (!req.session.runSummaries) {
    return res.status(409).json({ error: "Load your activities before requesting running insights." });
  }
  if (req.session.insightsCache) {
    return res.json(req.session.insightsCache);
  }

  try {
    const summaries = req.session.runSummaries;
    const recentRuns = summaries.slice(0, 50);
    const detailCache = req.session.activityDetailCache || {};
    const detailedRuns = [];
    const detailFailures = [];
    let nextIndex = 0;

    async function loadDetails() {
      while (nextIndex < recentRuns.length) {
        const run = recentRuns[nextIndex];
        nextIndex += 1;
        if (detailCache[run.id]) {
          detailedRuns.push(detailCache[run.id]);
          continue;
        }
        try {
          const activity = await stravaFetch(req, `/activities/${run.id}?include_all_efforts=true`);
          const normalized = {
            id: run.id,
            name: activity.name || "",
            start_date: activity.start_date_local || activity.start_date,
            average_speed: activity.average_speed || 0,
            best_efforts: (activity.best_efforts || []).map((effort) => ({
              name: effort.name || "",
              distance: effort.distance || 0,
              elapsed_time: effort.elapsed_time || effort.moving_time || 0,
              moving_time: effort.moving_time || effort.elapsed_time || 0,
              start_date: effort.start_date_local || effort.start_date || activity.start_date_local || activity.start_date,
              pr_rank: effort.pr_rank || null,
            })),
            splits: (activity.splits_metric || []).map((split) => ({
              split: split.split,
              distance: split.distance || 0,
              moving_time: split.moving_time || split.elapsed_time || 0,
              average_speed: split.average_speed || 0,
              elevation_difference: split.elevation_difference || 0,
            })),
            segments: (activity.segment_efforts || []).map((effort) => ({
              id: effort.segment?.id || effort.id,
              name: effort.name || effort.segment?.name || "Unnamed segment",
              distance: effort.segment?.distance || effort.distance || 0,
              moving_time: effort.moving_time || effort.elapsed_time || 0,
              pr_rank: effort.pr_rank || null,
              average_grade: effort.segment?.average_grade || 0,
            })),
            average_heartrate: Number.isFinite(activity.average_heartrate) ? activity.average_heartrate : null,
            max_heartrate: Number.isFinite(activity.max_heartrate) ? activity.max_heartrate : null,
            has_heartrate:
              activity.has_heartrate === true ||
              Number.isFinite(activity.average_heartrate) ||
              Number.isFinite(activity.max_heartrate),
            gear: activity.gear
              ? {
                  id: activity.gear.id,
                  name: activity.gear.name || "Unnamed gear",
                  distance: activity.gear.distance || 0,
                }
              : null,
          };
          detailCache[run.id] = normalized;
          detailedRuns.push(normalized);
        } catch (error) {
          detailFailures.push({ id: run.id, error: error.message });
          if (isStravaRateLimitError(error)) nextIndex = recentRuns.length;
        }
      }
    }

    await Promise.all(Array.from({ length: 3 }, () => loadDetails()));
    req.session.activityDetailCache = detailCache;

    const heartRateRuns = detailedRuns
      .filter((run) => run.has_heartrate && run.average_heartrate === null)
      .slice(0, 15);
    const heartRateFailures = [];
    let nextHeartRateIndex = 0;

    async function loadHeartRateStream() {
      while (nextHeartRateIndex < heartRateRuns.length) {
        const run = heartRateRuns[nextHeartRateIndex];
        nextHeartRateIndex += 1;
        try {
          const streams = await stravaFetch(
            req,
            `/activities/${run.id}/streams?keys=heartrate,time,distance,velocity_smooth&key_by_type=true`,
          );
          const streamMap = Array.isArray(streams)
            ? Object.fromEntries(streams.map((stream) => [stream.type, stream]))
            : streams;
          const heartrate = streamMap.heartrate?.data || [];
          const velocity = streamMap.velocity_smooth?.data || [];
          const validRates = heartrate.filter((rate) => Number.isFinite(rate) && rate > 0);
          if (validRates.length) {
            run.average_heartrate =
              validRates.reduce((sum, rate) => sum + rate, 0) / validRates.length;
            run.max_heartrate = Math.max(...validRates);
          }
          if (heartrate.length === velocity.length && heartrate.length) {
            const pairs = heartrate
              .map((rate, index) => ({ rate, speed: velocity[index] }))
              .filter((sample) => Number.isFinite(sample.rate) && sample.rate > 0 && sample.speed > 0);
            if (pairs.length) {
              run.pace_heartrate = {
                pace: pairs.reduce((sum, sample) => sum + 1000 / (sample.speed * 60), 0) / pairs.length,
                heartrate: pairs.reduce((sum, sample) => sum + sample.rate, 0) / pairs.length,
              };
            }
          }
          detailCache[run.id] = run;
        } catch (error) {
          heartRateFailures.push({ id: run.id, error: error.message });
          if (isStravaRateLimitError(error)) nextHeartRateIndex = heartRateRuns.length;
        }
      }
    }

    await Promise.all(Array.from({ length: 3 }, () => loadHeartRateStream()));

    const gearIds = [...new Set(summaries.map((activity) => activity.gear_id).filter(Boolean))];
    const gears = new Map();
    for (const run of detailedRuns) {
      if (run.gear?.id) gears.set(run.gear.id, run.gear);
    }
    const missingGearIds = gearIds.filter((id) => !gears.has(id)).slice(0, 10);
    let nextGearIndex = 0;
    async function loadGear() {
      while (nextGearIndex < missingGearIds.length) {
        const gearId = missingGearIds[nextGearIndex];
        nextGearIndex += 1;
        try {
          const gear = await stravaFetch(req, `/gear/${encodeURIComponent(gearId)}`);
          gears.set(gear.id, {
            id: gear.id,
            name: gear.name || "Unnamed gear",
            distance: gear.distance || 0,
          });
        } catch (error) {
          detailFailures.push({ id: gearId, error: error.message });
          if (isStravaRateLimitError(error)) nextGearIndex = missingGearIds.length;
        }
      }
    }
    await Promise.all(Array.from({ length: 2 }, () => loadGear()));

    const gearMileage = new Map();
    for (const activity of summaries) {
      if (!activity.gear_id) continue;
      gearMileage.set(
        activity.gear_id,
        (gearMileage.get(activity.gear_id) || 0) + activity.distance,
      );
    }
    const gearStats = [...gearMileage.entries()].map(([id, distance]) => ({
      id,
      name: gears.get(id)?.name || "Unknown gear",
      distance: gears.get(id)?.distance || distance,
      historyDistance: distance,
      exact: Boolean(gears.get(id)?.distance),
    })).sort((a, b) => b.distance - a.distance);

    let yearlyStats = null;
    const athleteId = req.session.strava.athlete?.id;
    if (athleteId) {
      try {
        const stats = await stravaFetch(req, `/athletes/${athleteId}/stats`);
        yearlyStats = {
          ytd: stats.ytd_run_totals || null,
          allTime: stats.all_run_totals || null,
          recent: stats.recent_run_totals || null,
        };
      } catch (error) {
        detailFailures.push({ id: "athlete-stats", error: error.message });
      }
    }

    const result = {
      detailedRuns,
      gearStats,
      yearlyStats,
      historyRunCount: summaries.length,
      detailedRunCount: detailedRuns.length,
      detailLimit: 50,
      hrStreamLimit: 15,
      detailFailures: [...detailFailures, ...heartRateFailures],
      hasMoreGear: gearIds.length > 10 && missingGearIds.length === 10,
    };
    req.session.activityDetailCache = detailCache;
    req.session.insightsCache = result;
    res.json(result);
  } catch (error) {
    next(error);
  }
});

app.get("/api/activities/:id/photos", async (req, res, next) => {
  if (!req.session.strava) {
    return res.status(401).json({ error: "Connect your Strava account to load photos." });
  }
  if (!/^\d+$/.test(req.params.id)) {
    return res.status(400).json({ error: "Invalid activity id." });
  }
  try {
    const photos = await stravaFetch(
      req,
      `/activities/${req.params.id}/photos?size=600&photo_sources=true`,
    );
    res.json({
      photos: photos.map((photo) => ({
        id: photo.unique_id,
        caption: photo.caption || "",
        createdAt: photo.created_at || null,
        latlng:
          Array.isArray(photo.latlng) &&
          photo.latlng.length === 2 &&
          photo.latlng.every(Number.isFinite)
            ? photo.latlng
            : null,
        url:
          photo.urls?.["600"] ||
          photo.urls?.["300"] ||
          photo.urls?.["100"] ||
          null,
      })),
    });
  } catch (error) {
    next(error);
  }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(502).json({ error: error.message || "The Strava request failed." });
});

app.listen(port, () => {
  console.log(`Run Atlas API listening on http://localhost:${port}`);
});
