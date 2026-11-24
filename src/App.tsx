import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import {
  Activity as ActivityIcon,
  ArrowDownRight,
  ArrowUpRight,
  Award,
  BarChart3,
  Camera,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  Compass,
  Footprints,
  Gauge,
  HeartPulse,
  Info,
  LoaderCircle,
  LogOut,
  Map,
  MapPin,
  Mountain,
  Moon,
  Search,
  Sparkles,
  Timer,
  Sun,
  X,
} from "lucide-react";
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  ZoomControl,
  useMap,
  useMapEvents,
} from "react-leaflet";
import {
  demoActivities,
  demoPhotos,
  formatDate,
  formatDistance,
  formatDuration,
  formatPace,
  routePoints,
} from "./demo";
import { getPersonalRecords } from "./records";
import { getRunTrends } from "./trends";
import {
  getBestDistanceEfforts,
  getConsistencyStats,
  getFavoriteStartArea,
  getHeartRateStats,
  getRepeatedRoutePatterns,
  getSegmentRecords,
  getSplitStats,
} from "./advancedStats";
import type { Activity, ActivityInsight, Athlete, LatLng, Photo, RunInsights } from "./types";
import type { TrendBar } from "./trends";

const startIcon = L.divIcon({
  className: "map-pin-icon",
  html: '<span class="map-start-pin"></span>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});
const finishIcon = L.divIcon({
  className: "map-pin-icon",
  html: '<span class="map-finish-pin"></span>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});
const photoIcon = L.divIcon({
  className: "map-pin-icon",
  html: '<span class="map-photo-pin"><span>▧</span></span>',
  iconSize: [34, 42],
  iconAnchor: [17, 38],
});

type AuthStatus = {
  connected: boolean;
  configured: boolean;
  athlete: Athlete | null;
};

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", ...options?.headers },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
  return data as T;
}

function MapBounds({
  activities,
  selectedId,
  photos,
}: {
  activities: Activity[];
  selectedId: number | null;
  photos: Photo[];
}) {
  const map = useMap();
  useEffect(() => {
    const selected = activities.find((activity) => activity.id === selectedId);
    const points = selected
      ? [...routePoints(selected), ...photos.flatMap((photo) => photo.latlng ? [photo.latlng] : [])]
      : activities.flatMap((activity) => routePoints(activity));
    if (points.length > 1) {
      map.fitBounds(L.latLngBounds(points), { padding: [52, 52], maxZoom: 15, animate: true });
    } else if (points.length === 1) {
      map.setView(points[0], 14, { animate: true });
    }
  }, [activities, map, photos, selectedId]);
  return null;
}

function ClearSelectionOnMapClick({ onClear }: { onClear: () => void }) {
  useMapEvents({ click: onClear });
  return null;
}

function MapView({
  activities,
  selectedId,
  photos,
  onSelect,
  darkTheme,
}: {
  activities: Activity[];
  selectedId: number | null;
  photos: Photo[];
  onSelect: (id: number | null) => void;
  darkTheme: boolean;
}) {
  const allPoints = activities.flatMap((activity) => routePoints(activity));
  const visibleActivities = selectedId === null
    ? activities
    : activities.filter((activity) => activity.id === selectedId);
  const center: LatLng = allPoints[0] || [52.52, 13.405];
  return (
    <MapContainer center={center} zoom={12} scrollWheelZoom zoomControl={false} className="map">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ZoomControl position="bottomright" />
      <MapBounds activities={activities} selectedId={selectedId} photos={photos} />
      <ClearSelectionOnMapClick onClear={() => onSelect(null)} />
      {visibleActivities.map((activity) => {
        const points = routePoints(activity);
        if (!points.length) return null;
        return (
          <Polyline
            key={activity.id}
            positions={points}
            pathOptions={{
              color: darkTheme ? "#83c9ff" : "#f46c4e",
              weight: 5,
              opacity: 0.98,
              lineCap: "round",
              lineJoin: "round",
            }}
            bubblingMouseEvents={false}
            eventHandlers={{ click: () => onSelect(activity.id) }}
          >
            <Popup>
              <strong>{activity.name}</strong>
              <br />
              {formatDistance(activity.distance)} · {formatDate(activity.start_date)}
            </Popup>
          </Polyline>
        );
      })}
      {activities
        .filter((activity) => activity.id === selectedId)
        .map((activity) => {
          const start = activity.start_latlng?.length === 2 ? activity.start_latlng : routePoints(activity)[0];
          const route = routePoints(activity);
          const end = activity.end_latlng?.length === 2
            ? activity.end_latlng
            : route[route.length - 1];
          return (
            <Fragment key={`markers-${activity.id}`}>
              {start && (
                <Marker position={start} icon={startIcon} bubblingMouseEvents={false}>
                  <Popup>
                    <strong>Start · {new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(new Date(activity.start_date))}</strong>
                    <br />
                    {activity.location_city || `${start[0].toFixed(4)}, ${start[1].toFixed(4)}`}
                  </Popup>
                </Marker>
              )}
              {end && (
                <Marker position={end} icon={finishIcon} bubblingMouseEvents={false}>
                  <Popup>
                    <strong>Finish</strong>
                    <br />
                    {formatDistance(activity.distance)} · {formatDuration(activity.moving_time)}
                  </Popup>
                </Marker>
              )}
            </Fragment>
          );
        })}
      {photos
        .filter((photo) => photo.latlng)
        .map((photo) => (
          <Marker key={photo.id} position={photo.latlng!} icon={photoIcon} bubblingMouseEvents={false}>
            <Popup className="photo-popup">
              {photo.url && <img src={photo.url} alt={photo.caption || "Run photo"} />}
              {photo.caption && <p>{photo.caption}</p>}
            </Popup>
          </Marker>
        ))}
    </MapContainer>
  );
}

function TrendChart({
  title,
  subtitle,
  bars,
  variant = "horizontal",
}: {
  title: string;
  subtitle: string;
  bars: TrendBar[];
  variant?: "horizontal" | "vertical";
}) {
  const maximum = Math.max(...bars.map((bar) => bar.value), 1);
  const maxIndex = bars.findIndex((bar) => bar.value === maximum);
  return (
    <section className={`trend-chart trend-chart-${variant}`}>
      <div className="trend-chart-heading">
        <h3>{title}</h3>
        <span>{subtitle}</span>
      </div>
      {variant === "horizontal" ? (
        <div className="trend-horizontal-bars">
          {bars.map((bar, index) => (
            <div className="trend-horizontal-row" key={bar.label} title={`${bar.label}: ${bar.detail}`}>
              <span className="trend-row-label">{bar.label}</span>
              <span className="trend-track">
                <span
                  className={`trend-fill ${index === maxIndex && bar.value > 0 ? "trend-fill-best" : ""}`}
                  style={{ width: `${bar.value ? Math.max((bar.value / maximum) * 100, 4) : 0}%` }}
                />
              </span>
              <span className="trend-row-value">{bar.detail}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="trend-vertical-bars">
          {bars.map((bar, index) => (
            <div className="trend-vertical-column" key={bar.label} title={`${bar.label}: ${bar.detail}`}>
              <span className="trend-column-value">{bar.detail}</span>
              <span className="trend-column-track">
                <span
                  className={`trend-column-fill ${index === maxIndex && bar.value > 0 ? "trend-fill-best" : ""}`}
                  style={{ height: `${bar.value ? Math.max((bar.value / maximum) * 100, 5) : 0}%` }}
                />
              </span>
              <span className="trend-column-label">{bar.label}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function topBars(bars: TrendBar[]) {
  const highest = Math.max(0, ...bars.map((bar) => bar.value));
  return highest ? bars.filter((bar) => bar.value === highest) : [];
}

function formatExactDuration(seconds: number) {
  if (!seconds || !Number.isFinite(seconds)) return "—";
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainder = total % 60;
  return hours
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`
    : `${minutes}:${String(remainder).padStart(2, "0")}`;
}

function App() {
  const [darkTheme, setDarkTheme] = useState(
    () => window.localStorage.getItem("run-atlas-theme") !== "light",
  );
  const [activities, setActivities] = useState<Activity[]>(demoActivities);
  const [selectedId, setSelectedId] = useState<number | null>(demoActivities[0].id);
  const [photos, setPhotos] = useState<Record<number, Photo[]>>({});
  const [auth, setAuth] = useState<AuthStatus>({
    connected: false,
    configured: false,
    athlete: null,
  });
  const [isDemo, setIsDemo] = useState(true);
  const [loading, setLoading] = useState(true);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [error, setError] = useState("");
  const [insights, setInsights] = useState<RunInsights | null>(null);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsError, setInsightsError] = useState("");
  const insightsRequested = useRef(false);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"map" | "records" | "trends">("map");

  useEffect(() => {
    window.localStorage.setItem("run-atlas-theme", darkTheme ? "dark" : "light");
  }, [darkTheme]);

  const loadActivities = useCallback(async () => {
    setLoading(true);
    setError("");
    setInsights(null);
    setInsightsError("");
    insightsRequested.current = false;
    setIsDemo(false);
    setActivities([]);
    setSelectedId(null);
    try {
      const result = await api<{ activities: Activity[] }>("/api/activities");
      const runs = result.activities.sort(
        (first, second) => Date.parse(second.start_date) - Date.parse(first.start_date),
      );
      setActivities(runs);
      setSelectedId(runs[0]?.id ?? null);
      setPhotos({});
      setIsDemo(false);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load your runs.");
    } finally {
      setLoading(false);
    }
  }, []);

  const checkAuth = useCallback(async () => {
    try {
      const status = await api<AuthStatus>("/api/auth/status");
      setAuth(status);
      if (status.connected) await loadActivities();
      else setLoading(false);
    } catch (statusError) {
      setLoading(false);
      setError(statusError instanceof Error ? statusError.message : "Could not check Strava connection.");
    }
  }, [loadActivities]);

  useEffect(() => {
    void checkAuth();
    const params = new URLSearchParams(window.location.search);
    const result = params.get("connect");
    if (result === "success") setError("");
    if (result === "cancelled") setError("Strava connection was cancelled.");
    if (result) window.history.replaceState({}, "", window.location.pathname);
  }, [checkAuth]);

  const selected = activities.find((activity) => activity.id === selectedId) ?? null;

  useEffect(() => {
    if (
      !auth.connected ||
      isDemo ||
      (activeTab !== "records" && activeTab !== "trends") ||
      insights ||
      insightsRequested.current
    ) return;
    insightsRequested.current = true;
    setInsightsLoading(true);
    setInsightsError("");
    api<RunInsights>("/api/insights")
      .then((result) => {
        setInsights(result);
      })
      .catch((insightsLoadError) => {
        setInsightsError(
          insightsLoadError instanceof Error
            ? insightsLoadError.message
            : "Could not load detailed run insights.",
        );
      })
      .finally(() => {
        setInsightsLoading(false);
      });
  }, [activeTab, auth.connected, insights, isDemo]);

  useEffect(() => {
    if (!selected || photos[selected.id] || isDemo) {
      setPhotoLoading(false);
      return;
    }
    let cancelled = false;
    setPhotoLoading(true);
    api<{ photos: Photo[] }>(`/api/activities/${selected.id}/photos`)
      .then((result) => {
        if (!cancelled) setPhotos((current) => ({ ...current, [selected.id]: result.photos }));
      })
      .catch((photoError) => {
        if (!cancelled) {
          setError(photoError instanceof Error ? photoError.message : "Could not load run photos.");
          setPhotos((current) => ({ ...current, [selected.id]: [] }));
        }
      })
      .finally(() => {
        if (!cancelled) setPhotoLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo, photos, selected]);

  const currentPhotos = selected
    ? isDemo
      ? demoPhotos[selected.id] || []
      : photos[selected.id] || []
    : [];
  const filteredActivities = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return activities;
    return activities.filter((activity) =>
      `${activity.name} ${activity.location_city || ""} ${formatDate(activity.start_date)}`
        .toLowerCase()
        .includes(query),
    );
  }, [activities, search]);

  const totalDistance = activities.reduce((sum, activity) => sum + activity.distance, 0);
  const totalElevation = activities.reduce(
    (sum, activity) => sum + activity.total_elevation_gain,
    0,
  );
  const photoCount = currentPhotos.length;
  const personalRecords = useMemo(() => getPersonalRecords(activities), [activities]);
  const runTrends = useMemo(() => getRunTrends(activities), [activities]);
  const favoriteDistance = topBars(runTrends.distanceBands);
  const favoriteRunPeriod = topBars(runTrends.runPeriods);
  const favoriteWeekday = topBars(runTrends.weekdays);
  const detailedRuns: ActivityInsight[] = insights?.detailedRuns || [];
  const bestDistanceEfforts = useMemo(() => getBestDistanceEfforts(detailedRuns), [detailedRuns]);
  const splitStats = useMemo(() => getSplitStats(detailedRuns), [detailedRuns]);
  const segmentRecords = useMemo(() => getSegmentRecords(detailedRuns), [detailedRuns]);
  const heartRateStats = useMemo(() => getHeartRateStats(detailedRuns), [detailedRuns]);
  const consistencyStats = useMemo(() => getConsistencyStats(activities), [activities]);
  const favoriteStartArea = useMemo(() => getFavoriteStartArea(activities), [activities]);
  const repeatedRoutes = useMemo(() => getRepeatedRoutePatterns(activities), [activities]);

  function recordValue(key: (typeof personalRecords)[number]["key"], activity: Activity) {
    switch (key) {
      case "distance":
        return formatDistance(activity.distance);
      case "pace":
        return formatPace(activity.distance, activity.moving_time);
      case "elevation":
        return `${Math.round(activity.total_elevation_gain).toLocaleString()} m`;
      case "duration":
        return formatDuration(activity.moving_time);
    }
  }

  async function disconnect() {
    try {
      await api("/api/auth/logout", { method: "POST" });
      setAuth((current) => ({ ...current, connected: false, athlete: null }));
      setActivities(demoActivities);
      setSelectedId(demoActivities[0].id);
      setPhotos({});
      setInsights(null);
      setInsightsError("");
      insightsRequested.current = false;
      setIsDemo(true);
      setError("");
    } catch (logoutError) {
      setError(logoutError instanceof Error ? logoutError.message : "Could not disconnect Strava.");
    }
  }

  return (
    <div className={`app-shell ${darkTheme ? "dark-theme" : "light-theme"}`}>
      <header className="topbar">
        <a className="brand" href="/" aria-label="Run Atlas home">
          <span className="brand-mark"><Compass size={19} strokeWidth={2.3} /></span>
          <span>run<span className="brand-accent">atlas</span></span>
        </a>
        <div className="topbar-right">
          <button
            className="theme-toggle"
            onClick={() => setDarkTheme((current) => !current)}
            aria-label={`Switch to ${darkTheme ? "light" : "dark"} theme`}
            title={`Switch to ${darkTheme ? "light" : "dark"} theme`}
          >
            {darkTheme ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <div className={`connection-status ${auth.connected ? "is-connected" : ""}`}>
            <span className="status-dot" />
            {auth.connected ? "Strava connected" : isDemo ? "Preview mode" : "Not connected"}
          </div>
          {auth.connected ? (
            <button className="connect-button connected-button" onClick={() => void disconnect()}>
              <LogOut size={15} />
              Disconnect
            </button>
          ) : (
            <a
              className={`connect-button ${!auth.configured ? "connect-disabled" : ""}`}
              href={auth.configured ? "/api/auth/strava" : undefined}
              onClick={(event) => {
                if (!auth.configured) event.preventDefault();
              }}
              title={!auth.configured ? "Add Strava API credentials in .env to enable" : "Connect your Strava account"}
            >
              <ActivityIcon size={16} />
              Connect Strava
              <ChevronRight size={15} />
            </a>
          )}
        </div>
      </header>

      <main className="page-content">
        <section className="intro-row">
          <div>
            <div className="eyebrow"><Sparkles size={13} /> YOUR PERSONAL RUNNING LOG</div>
            <h1>Your miles, <span>mapped.</span></h1>
            <p className="intro-copy">Every route, every little moment. All in one place.</p>
          </div>
          {auth.athlete && (
            <div className="athlete-chip">
              {auth.athlete.profile && <img src={auth.athlete.profile} alt="" />}
              <span>{auth.athlete.firstname} {auth.athlete.lastname}</span>
            </div>
          )}
        </section>

        <nav className="view-tabs" aria-label="Main views">
          <button
            className={activeTab === "map" ? "active" : ""}
            aria-current={activeTab === "map" ? "page" : undefined}
            onClick={() => setActiveTab("map")}
          >
            <Map size={15} /> Run map
          </button>
          <button
            className={activeTab === "records" ? "active" : ""}
            aria-current={activeTab === "records" ? "page" : undefined}
            onClick={() => setActiveTab("records")}
          >
            <Award size={15} /> Personal records
            <span className="tab-count">{personalRecords.length}</span>
          </button>
          <button
            className={activeTab === "trends" ? "active" : ""}
            aria-current={activeTab === "trends" ? "page" : undefined}
            onClick={() => setActiveTab("trends")}
          >
            <BarChart3 size={15} /> Trends
          </button>
        </nav>

        {isDemo && !auth.connected && (
          <div className="preview-notice">
            <Info size={16} />
            <span><strong>You’re exploring a preview.</strong> Connect Strava to see your own runs.</span>
            {!auth.configured && <span className="config-hint">Add your API keys to <code>.env</code> to get started.</span>}
          </div>
        )}
        {error && (
          <div className="error-notice" role="alert">
            <Info size={16} /> <span>{error}</span>
            <button onClick={() => setError("")} aria-label="Dismiss error"><X size={16} /></button>
          </div>
        )}

        {activeTab === "map" ? (
          <>
        <section className="stats-grid" aria-label="Run statistics">
          <div className="stat-card">
            <span className="stat-icon coral"><Footprints size={17} /></span>
            <span className="stat-label">Total distance</span>
            <strong>
              {loading ? "—" : <>{(totalDistance / 1000).toFixed(1)} <small>km</small></>}
            </strong>
            <span className="stat-note"><ArrowUpRight size={13} /> Across all your runs</span>
          </div>
          <div className="stat-card">
            <span className="stat-icon blue"><ActivityIcon size={17} /></span>
            <span className="stat-label">Runs mapped</span>
            <strong>{loading ? "—" : activities.length.toLocaleString()}</strong>
            <span className="stat-note"><Check size={13} /> {isDemo ? "Preview runs" : "Your run history"}</span>
          </div>
          <div className="stat-card">
            <span className="stat-icon green"><Mountain size={17} /></span>
            <span className="stat-label">Elevation gain</span>
            <strong>
              {loading ? "—" : <>{Math.round(totalElevation).toLocaleString()} <small>m</small></>}
            </strong>
            <span className="stat-note"><ArrowDownRight size={13} /> The climbs count too</span>
          </div>
        </section>

        <section className="workspace">
          <aside className="activity-panel">
            <div className="panel-heading">
              <div>
                <div className="panel-title">Your runs <span>{activities.length}</span></div>
                <div className="panel-subtitle">Pick a run to explore</div>
              </div>
              {loading && <LoaderCircle className="spin" size={17} />}
            </div>
            <label className="search-box">
              <Search size={16} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search your runs"
                aria-label="Search runs"
              />
              {search && <button onClick={() => setSearch("")} aria-label="Clear search"><X size={14} /></button>}
            </label>

            <div className="run-list">
              {filteredActivities.map((activity, index) => {
                const active = activity.id === selectedId;
                return (
                  <button
                    className={`run-item ${active ? "active" : ""}`}
                    key={activity.id}
                    onClick={() => setSelectedId(active ? null : activity.id)}
                  >
                    <span className={`run-index ${active ? "active-index" : ""}`}>
                      {active ? <Footprints size={16} /> : String(filteredActivities.length - index).padStart(2, "0")}
                    </span>
                    <span className="run-item-main">
                      <strong>{activity.name}</strong>
                      <span>{formatDate(activity.start_date)}{activity.location_city ? ` · ${activity.location_city}` : ""}</span>
                      <span className="run-item-meta">
                        <b>{formatDistance(activity.distance)}</b>
                        <i />
                        {formatDuration(activity.moving_time)}
                      </span>
                    </span>
                    {active && <ChevronRight size={16} className="run-chevron" />}
                  </button>
                );
              })}
              {!filteredActivities.length && (
                <div className="empty-list">
                  <Search size={20} />
                  <strong>No runs found</strong>
                  <span>Try a different search.</span>
                </div>
              )}
              {!activities.length && !loading && (
                <div className="empty-list">
                  <Footprints size={20} />
                  <strong>No runs yet</strong>
                  <span>Your Strava runs will show up here.</span>
                </div>
              )}
            </div>
            <div className="panel-footnote">
              <span className="route-key" />
              {isDemo ? "Preview routes" : "Run routes"}
              <span className="footnote-spacer" />
              <MapPin size={13} /> Start & finish
            </div>
          </aside>

          <section className="map-column">
            <div className="map-card">
              <div className="map-overline">
                <div className="map-title-wrap">
                  <span className="map-live-dot" />
                  <div>
                    <strong>{selected?.location_city || "Your running world"}</strong>
                    <span>{selected ? "Selected run highlighted" : "All your routes"}</span>
                  </div>
                </div>
                <button className="map-control" onClick={() => setSelectedId(null)} title="Show all run routes">
                  <Compass size={15} /> All routes
                </button>
              </div>
              <div className="map-frame">
                {activities.length ? (
                  <MapView
                    activities={activities}
                    selectedId={selectedId}
                    photos={currentPhotos}
                    onSelect={setSelectedId}
                    darkTheme={darkTheme}
                  />
                ) : (
                  <div className="map-empty">
                    <MapPin size={24} />
                    <strong>Your map is ready</strong>
                    <span>Connect Strava to see your run routes here.</span>
                  </div>
                )}
                <div className="map-caption"><span className="route-key" /> {selected ? "Selected route" : "Your run routes"}</div>
                {photoLoading && <div className="map-loading"><LoaderCircle className="spin" size={14} /> Loading photos</div>}
              </div>
              <div className="map-attribution">Map tiles by OpenStreetMap</div>
            </div>

            {selected ? (
              <div className="run-detail">
                <div className="detail-main">
                  <div className="detail-heading">
                    <span className="detail-date">{new Intl.DateTimeFormat("en", { weekday: "short" }).format(new Date(selected.start_date))}</span>
                    <div>
                      <div className="detail-date-full">{formatDate(selected.start_date)}</div>
                      <h2>{selected.name}</h2>
                    </div>
                  </div>
                  <div className="detail-stats">
                    <div><Footprints size={15} /><strong>{formatDistance(selected.distance)}</strong><span>Distance</span></div>
                    <div><Clock3 size={15} /><strong>{formatDuration(selected.moving_time)}</strong><span>Moving time</span></div>
                    <div><Timer size={15} /><strong>{formatPace(selected.distance, selected.moving_time)}</strong><span>Avg. pace</span></div>
                    <div><Mountain size={15} /><strong>{Math.round(selected.total_elevation_gain)} m</strong><span>Elevation</span></div>
                  </div>
                </div>
                <div className="photo-section">
                  <div className="photo-heading">
                    <span><Camera size={15} /> Run moments</span>
                    <span>{photoLoading ? "Loading…" : `${photoCount} ${photoCount === 1 ? "photo" : "photos"}`}</span>
                  </div>
                  {currentPhotos.length ? (
                    <div className="photo-grid">
                      {currentPhotos.slice(0, 3).map((photo) => (
                        <button
                          className="photo-thumb"
                          key={photo.id}
                          title={photo.caption || "Run photo"}
                          onClick={() => {
                            if (photo.latlng) {
                              setSelectedId(selected.id);
                            }
                          }}
                        >
                          {photo.url ? <img src={photo.url} alt={photo.caption || "Run photo"} /> : <span className="no-photo-image"><Camera size={20} /></span>}
                          <span className={`photo-location ${photo.latlng ? "located" : ""}`}>
                            {photo.latlng ? <MapPin size={11} /> : <Info size={11} />}
                            {photo.latlng ? "On map" : "No location"}
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="no-moments">
                      {photoLoading ? <LoaderCircle className="spin" size={19} /> : <Camera size={19} />}
                      <span>{photoLoading ? "Finding photos from this run…" : "No photos on this run"}</span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="all-routes-note">
                <Compass size={17} />
                <span>Viewing all routes</span>
                <span>Select a run to see its start, finish, stats and photos.</span>
              </div>
            )}
          </section>
        </section>
          </>
        ) : activeTab === "records" ? (
          <section className="records-page">
            <div className="records-heading">
              <div className="records-heading-icon"><Award size={21} /></div>
              <div>
                <div className="eyebrow">THE MILES THAT MADE IT</div>
                <h2>Your personal records</h2>
                <p>Run-level bests from the activities in your history, with the run behind each one.</p>
              </div>
            </div>
            <div className="records-note">
              <Info size={16} />
              <span>
                Run-level bests use your full loaded history. Distance efforts, splits, and segment
                results come from detailed activity data and are limited to the latest {insights?.detailLimit || 50} runs.
              </span>
            </div>
            {insightsError && (
              <div className="insight-alert" role="alert">
                <Info size={15} /> {insightsError}
                <button onClick={() => {
                  insightsRequested.current = false;
                  setInsightsError("");
                  setInsightsLoading(false);
                }}>Retry</button>
              </div>
            )}
            {loading ? (
              <div className="records-empty"><LoaderCircle className="spin" size={20} /> Loading your run history…</div>
            ) : personalRecords.length ? (
              <div className="records-grid">
                {personalRecords.map((record) => (
                  <article className={`record-card record-${record.key}`} key={record.key}>
                    <div className="record-card-top">
                      <span className="record-icon"><Award size={18} /></span>
                      <span className="record-label">{record.title}</span>
                    </div>
                    <strong className="record-value">{recordValue(record.key, record.activity)}</strong>
                    {record.key === "pace" && <span className="record-qualifier">Runs of 1 km or longer</span>}
                    <div className="record-run">
                      <span className="record-run-date">{formatDate(record.activity.start_date)}</span>
                      <strong>{record.activity.name}</strong>
                      <span>
                        {formatDistance(record.activity.distance)} · {formatDuration(record.activity.moving_time)}
                        {record.activity.location_city ? ` · ${record.activity.location_city}` : ""}
                      </span>
                    </div>
                    <button
                      className="record-map-link"
                      onClick={() => {
                        setSelectedId(record.activity.id);
                        setActiveTab("map");
                      }}
                    >
                      <Map size={14} /> View this run on map <ChevronRight size={14} />
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <div className="records-empty">
                <Footprints size={22} />
                <strong>No run records yet</strong>
                <span>Connect Strava and load your runs to find your personal bests.</span>
              </div>
            )}
            {insightsLoading && (
              <div className="records-empty compact"><LoaderCircle className="spin" size={18} /> Loading detailed distance efforts…</div>
            )}
            {insights?.detailFailures.length ? (
              <div className="insight-alert">
                <Info size={15} />
                Detailed records could not be loaded for {insights.detailFailures.length} request(s):
                {" "}{insights.detailFailures[0].error}
              </div>
            ) : null}
            {insights && bestDistanceEfforts.length > 0 && (
              <section className="record-efforts">
                <div className="insight-section-heading">
                  <div><Award size={17} /><h3>Distance personal bests</h3></div>
                  <span>Latest {insights.detailLimit} detailed runs</span>
                </div>
                <div className="effort-list">
                  {bestDistanceEfforts.map(({ effort, activity }) => {
                    const ownerRun = activities.find((run) => run.id === activity.id);
                    return (
                      <article className="effort-row" key={`${effort.name}-${activity.id}`}>
                        <span className="effort-distance">{effort.name}</span>
                        <strong>{formatExactDuration(effort.elapsed_time)}</strong>
                        <span className="effort-run">{formatDate(effort.start_date)} · {activity.name}</span>
                        {effort.pr_rank && <span className="effort-rank">PR #{effort.pr_rank}</span>}
                        {ownerRun && (
                          <button
                            className="effort-map-link"
                            aria-label={`View ${activity.name} on map`}
                            onClick={() => {
                              setSelectedId(ownerRun.id);
                              setActiveTab("map");
                            }}
                          ><Map size={14} /></button>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            )}
            {insights && segmentRecords.length > 0 && (
              <section className="record-efforts">
                <div className="insight-section-heading">
                  <div><Mountain size={17} /><h3>Segment bests</h3></div>
                  <span>From detailed activity efforts</span>
                </div>
                <div className="effort-list">
                  {segmentRecords.slice(0, 8).map(({ segment, activity }) => (
                    <article className="effort-row" key={`${segment.id}-${activity.id}`}>
                      <span className="effort-distance">{segment.name}</span>
                      <strong>{formatExactDuration(segment.moving_time)}</strong>
                      <span className="effort-run">
                        {activity.name} · {formatDate(activity.start_date)} · {formatDistance(segment.distance)}
                      </span>
                      {segment.pr_rank && <span className="effort-rank">PR #{segment.pr_rank}</span>}
                      <button
                        className="effort-map-link"
                        aria-label={`View ${activity.name} on map`}
                        onClick={() => {
                          setSelectedId(activity.id);
                          setActiveTab("map");
                        }}
                      ><Map size={14} /></button>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </section>
        ) : (
          <section className="trends-page">
            <div className="trends-heading">
              <div className="trends-heading-icon"><BarChart3 size={21} /></div>
              <div>
                <div className="eyebrow">YOUR ROUTINE, AT A GLANCE</div>
                <h2>Running trends</h2>
                <p>Patterns from your run history, based on each activity’s local start time.</p>
              </div>
            </div>
            {loading ? (
              <div className="trends-empty"><LoaderCircle className="spin" size={20} /> Looking at your running habits…</div>
            ) : runTrends.runCount ? (
              <>
                <div className="trends-summary">
                  <article className="trend-stat">
                    <span><Footprints size={15} /> Typical distance</span>
                    <strong>{runTrends.averageDistanceKm.toFixed(1)} <small>km avg.</small></strong>
                    <small>Average per run</small>
                  </article>
                  <article className="trend-stat">
                    <span><Gauge size={15} /> Favourite distance</span>
                    <strong>{favoriteDistance.length > 1 ? "Shared favourite" : favoriteDistance[0]?.label || "—"}</strong>
                    <small>{favoriteDistance.length > 1
                      ? `${favoriteDistance.map((bar) => bar.label).join(" · ")} · ${favoriteDistance[0].value} each`
                      : favoriteDistance[0]?.detail || "No runs yet"}</small>
                  </article>
                  <article className="trend-stat">
                    <span><Clock3 size={15} /> Usual run time</span>
                    <strong>{favoriteRunPeriod.length > 1 ? "Shared favourite" : favoriteRunPeriod[0]?.label || "—"}</strong>
                    <small>{favoriteRunPeriod.length > 1
                      ? `${favoriteRunPeriod.map((bar) => bar.label).join(" · ")} · ${favoriteRunPeriod[0].value} each`
                      : favoriteRunPeriod[0]?.detail || "No runs yet"}</small>
                  </article>
                  <article className="trend-stat">
                    <span><CalendarDays size={15} /> Most active day</span>
                    <strong>{favoriteWeekday.length > 1 ? "Shared favourite" : favoriteWeekday[0]?.label || "—"}</strong>
                    <small>{favoriteWeekday.length > 1
                      ? `${favoriteWeekday.map((bar) => bar.label).join(" · ")} · ${favoriteWeekday[0].value} each`
                      : favoriteWeekday[0]?.detail || "No runs yet"}</small>
                  </article>
                </div>
                <div className="trends-charts">
                  <TrendChart
                    title="Distance habits"
                    subtitle="Runs grouped by distance"
                    bars={runTrends.distanceBands}
                  />
                  <TrendChart
                    title="When you head out"
                    subtitle="Based on local activity start times"
                    bars={runTrends.runPeriods.map(({ value, detail }, index) => ({
                      label: ["5–8 AM", "8 AM–12 PM", "12–5 PM", "5–9 PM", "9 PM–5 AM"][index],
                      value,
                      detail,
                    }))}
                  />
                  <TrendChart
                    title="Your week"
                    subtitle={`${runTrends.averageRunsPerActiveWeek.toFixed(1)} runs per active week`}
                    bars={runTrends.weekdays}
                    variant="vertical"
                  />
                  <TrendChart
                    title="Monthly mileage"
                    subtitle="Six months through your latest run"
                    bars={runTrends.monthlyDistance}
                    variant="vertical"
                  />
                </div>
                <section className="habit-insights">
                  <div className="insight-section-heading">
                    <div><CalendarDays size={17} /><h3>Consistency & home ground</h3></div>
                    <span>Calculated across loaded run history</span>
                  </div>
                  <div className="habit-grid">
                    <article className="habit-card">
                      <span>Current run streak</span>
                      <strong>{consistencyStats.currentStreak} <small>days</small></strong>
                    </article>
                    <article className="habit-card">
                      <span>Longest run streak</span>
                      <strong>{consistencyStats.longestStreak} <small>days</small></strong>
                    </article>
                    <article className="habit-card">
                      <span>Longest gap between runs</span>
                      <strong>{consistencyStats.longestBreak} <small>days</small></strong>
                    </article>
                    <article className="habit-card">
                      <span>Most-used city</span>
                      <strong>{favoriteStartArea?.label || "—"}</strong>
                      <small>{favoriteStartArea ? `${favoriteStartArea.count} runs started here` : "Location data not available"}</small>
                    </article>
                    <article className="habit-card">
                      <span>Likely repeated route</span>
                      {repeatedRoutes[0] ? (
                        <>
                          <strong>{repeatedRoutes[0].activity.name}</strong>
                          <small>{repeatedRoutes[0].count} similar runs · about {repeatedRoutes[0].distanceKm.toFixed(1)} km each</small>
                          <button
                            className="habit-map-link"
                            onClick={() => {
                              setSelectedId(repeatedRoutes[0].activity.id);
                              setActiveTab("map");
                            }}
                          ><Map size={13} /> View a matching run</button>
                        </>
                      ) : (
                        <>
                          <strong>Not enough repeats</strong>
                          <small>Needs matching start/end areas and similar distance.</small>
                        </>
                      )}
                    </article>
                  </div>
                  <p className="route-match-note">
                    Route matches are approximate: runs are grouped by nearby start/end points and distance within roughly 500 m.
                  </p>
                </section>
                {!auth.connected && isDemo && (
                  <div className="insight-gate">
                    <Info size={16} />
                    Connect Strava to see your distance PRs, split consistency, segment records, heart-rate patterns, shoe mileage, and yearly totals.
                  </div>
                )}
                {insightsLoading && (
                  <div className="insight-loading"><LoaderCircle className="spin" size={17} /> Loading detailed insights for recent runs…</div>
                )}
                {insightsError && (
                  <div className="insight-alert" role="alert">
                    <Info size={15} /> {insightsError}
                    <button onClick={() => {
                      insightsRequested.current = false;
                      setInsightsError("");
                    }}>Retry</button>
                  </div>
                )}
                {insights?.detailFailures.length ? (
                  <div className="insight-alert">
                    <Info size={15} />
                    Some Strava data was unavailable ({insights.detailFailures.length} request(s) failed): {insights.detailFailures[0].error}
                  </div>
                ) : null}
                {insights && (
                  <>
                    <div className="insight-coverage">
                      Detailed efforts and splits use the latest {insights.detailLimit} of {insights.historyRunCount} runs.
                      Heart-rate streams are sampled for up to {insights.hrStreamLimit} eligible runs.
                      Some yearly totals include only activities set to “Everyone” in Strava.
                    </div>
                    <section className="habit-insights">
                      <div className="insight-section-heading">
                        <div><HeartPulse size={17} /><h3>Heart-rate & effort</h3></div>
                        <span>{heartRateStats ? `${heartRateStats.sampleCount} runs with heart rate` : "No heart-rate data in analyzed runs"}</span>
                      </div>
                      {heartRateStats ? (
                        <div className="heart-rate-layout">
                          <div className="heart-rate-kpis">
                            <article className="habit-card"><span>Average run heart rate</span><strong>{heartRateStats.average} <small>bpm</small></strong></article>
                            <article className="habit-card"><span>Highest recorded heart rate</span><strong>{heartRateStats.max} <small>bpm</small></strong></article>
                          </div>
                          {heartRateStats.paceSamples.length > 0 && (
                            <div className="pace-heart-list">
                              <span className="mini-section-label">Average pace ↔ heart rate, recent runs</span>
                              {heartRateStats.paceSamples.slice(0, 6).map((sample) => (
                                <div key={sample.id}>
                                  <span>{sample.name}</span>
                                  <strong>{Math.floor(sample.pace)}:{String(Math.round((sample.pace % 1) * 60)).padStart(2, "0")} /km</strong>
                                  <b>{Math.round(sample.heartrate)} bpm</b>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="insight-empty">Heart-rate stats appear for runs that recorded heart rate and returned stream data.</div>
                      )}
                    </section>
                    <section className="habit-insights">
                      <div className="insight-section-heading">
                        <div><Timer size={17} /><h3>Splits & pacing</h3></div>
                        <span>Latest {insights.detailLimit} detailed runs</span>
                      </div>
                      {splitStats.fastestKilometer || splitStats.negativeSplits ? (
                        <div className="split-kpis">
                          {splitStats.fastestKilometer && (
                            <article className="habit-card">
                              <span>Fastest full-kilometer split</span>
                              <strong>{formatExactDuration(splitStats.fastestKilometer.split.moving_time)}</strong>
                              <small>{splitStats.fastestKilometer.activity.name} · split {splitStats.fastestKilometer.split.split}</small>
                            </article>
                          )}
                          {splitStats.slowestKilometer && (
                            <article className="habit-card">
                              <span>Slowest full-kilometer split</span>
                              <strong>{formatExactDuration(splitStats.slowestKilometer.split.moving_time)}</strong>
                              <small>{splitStats.slowestKilometer.activity.name} · split {splitStats.slowestKilometer.split.split}</small>
                            </article>
                          )}
                          <article className="habit-card">
                            <span>Negative-split runs</span>
                            <strong>{splitStats.negativeSplits}</strong>
                            <small>Second half faster than first, based on recorded splits</small>
                          </article>
                          {splitStats.averageVariability !== null && splitStats.mostEvenRun && (
                            <article className="habit-card">
                              <span>Average split pace variation</span>
                              <strong>±{formatExactDuration(splitStats.averageVariability)} <small>/km</small></strong>
                              <small>Most even: {splitStats.mostEvenRun.activity.name}</small>
                            </article>
                          )}
                        </div>
                      ) : (
                        <div className="insight-empty">Split data is not available for the analyzed runs.</div>
                      )}
                    </section>
                    <div className="trends-charts">
                      <section className="habit-insights">
                        <div className="insight-section-heading">
                          <div><Mountain size={17} /><h3>Segment efforts</h3></div>
                          <span>{segmentRecords.length} distinct segments</span>
                        </div>
                        {segmentRecords.length ? (
                          <div className="compact-insight-list">
                            {segmentRecords.slice(0, 6).map(({ segment, activity }) => (
                              <div key={`${segment.id}-${activity.id}`}>
                                <span>{segment.name}<small>{formatDistance(segment.distance)} · {formatDate(activity.start_date)}</small></span>
                                <strong>{formatExactDuration(segment.moving_time)}</strong>
                                {segment.pr_rank && <em>PR #{segment.pr_rank}</em>}
                              </div>
                            ))}
                          </div>
                        ) : <div className="insight-empty">No segment efforts found in analyzed runs.</div>}
                      </section>
                      <section className="habit-insights">
                        <div className="insight-section-heading">
                          <div><Footprints size={17} /><h3>Shoe mileage</h3></div>
                          <span>Gear totals where available</span>
                        </div>
                        {insights.gearStats.length ? (
                          <div className="compact-insight-list">
                            {insights.gearStats.slice(0, 6).map((gear) => (
                              <div key={gear.id}>
                                <span>{gear.name}<small>{gear.exact ? "Strava gear lifetime distance" : "Distance from loaded run history"}</small></span>
                                <strong>{formatDistance(gear.distance)}</strong>
                              </div>
                            ))}
                            {insights.hasMoreGear && <small className="insight-muted">More gear could not be checked within the request budget.</small>}
                          </div>
                        ) : <div className="insight-empty">No gear has been assigned to the loaded runs.</div>}
                      </section>
                    </div>
                    {insights.yearlyStats && (
                      <section className="habit-insights">
                        <div className="insight-section-heading">
                          <div><BarChart3 size={17} /><h3>Yearly & all-time totals</h3></div>
                          <span>Strava athlete statistics</span>
                        </div>
                        <div className="year-totals-grid">
                          {[
                            { label: "This year", totals: insights.yearlyStats.ytd },
                            { label: "All time", totals: insights.yearlyStats.allTime },
                          ].map(({ label, totals }) => (
                            <article className="year-total-card" key={label}>
                              <strong>{label}</strong>
                              {totals ? (
                                <div>
                                  <span><b>{totals.count.toLocaleString()}</b> runs</span>
                                  <span><b>{formatDistance(totals.distance)}</b> distance</span>
                                  <span><b>{Math.round(totals.elevation_gain).toLocaleString()} m</b> elevation</span>
                                  <span><b>{formatDuration(totals.moving_time)}</b> moving time</span>
                                </div>
                              ) : <small>Totals unavailable</small>}
                            </article>
                          ))}
                        </div>
                      </section>
                    )}
                  </>
                )}
                <div className="trends-footnote">
                  <Info size={14} />
                  {runTrends.runCount} runs · {runTrends.totalDistanceKm.toFixed(1)} km total ·
                  {" "}{runTrends.activeWeeks} active {runTrends.activeWeeks === 1 ? "week" : "weeks"}.
                  Time-of-day uses Strava’s local start time when available.
                </div>
              </>
            ) : (
              <div className="trends-empty">
                <ActivityIcon size={22} />
                <strong>No trends to show yet</strong>
                <span>Connect Strava and load some runs to discover your patterns.</span>
              </div>
            )}
          </section>
        )}
        <footer className="page-footer">
          <span><span className="footer-symbol">✳</span> Made for the joy of going out.</span>
          <span>Data from Strava · Map © OpenStreetMap</span>
        </footer>
      </main>
    </div>
  );
}

export default App;
