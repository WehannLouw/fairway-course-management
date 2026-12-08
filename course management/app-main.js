import L from "leaflet";
import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";
import "leaflet/dist/leaflet.css";

const DEFAULT_COURSE = {
  id: "durbanville-golf-club",
  name: "Durbanville Golf Club",
  location: "Durbanville, South Africa",
  holeCount: 18,
  center: [-33.8374813, 18.6607322],
  bounds: [
    [-33.8415022, 18.6554551],
    [-33.8336869, 18.6654915],
  ],
};
const PIN_SNAPSHOT_DATE = "2026-11-24";
const BUNDLED_PIN_SNAPSHOT = {
  elements: [
    { type: "node", id: 12777895380, lat: -33.8340854, lon: 18.6636024, tags: { golf: "pin" } },
    { type: "node", id: 12778007892, lat: -33.8380981, lon: 18.6633927, tags: { golf: "pin" } },
    { type: "node", id: 12778035043, lat: -33.8392245, lon: 18.6643919, tags: { golf: "pin" } },
    { type: "node", id: 12778048297, lat: -33.8349228, lon: 18.6634552, tags: { golf: "pin" } },
    { type: "node", id: 12778050601, lat: -33.8350339, lon: 18.6609193, tags: { golf: "pin" } },
    { type: "node", id: 12778174998, lat: -33.8397228, lon: 18.6648982, tags: { golf: "pin" } },
    { type: "node", id: 12778175000, lat: -33.8380240, lon: 18.6645904, tags: { golf: "pin" } },
    { type: "node", id: 12778197000, lat: -33.8351673, lon: 18.6600896, tags: { golf: "pin" } },
    { type: "node", id: 12778217603, lat: -33.8373923, lon: 18.6611423, tags: { golf: "pin" } },
    { type: "node", id: 12778847106, lat: -33.8376091, lon: 18.6585528, tags: { golf: "pin" } },
    { type: "node", id: 12778847113, lat: -33.8397506, lon: 18.6567908, tags: { golf: "pin" } },
    { type: "node", id: 12778847115, lat: -33.8411697, lon: 18.6558496, tags: { golf: "pin" } },
    { type: "node", id: 12778847118, lat: -33.8379092, lon: 18.6576205, tags: { golf: "pin" } },
    { type: "node", id: 12778863425, lat: -33.8408020, lon: 18.6587613, tags: { golf: "pin" } },
    { type: "node", id: 12778870222, lat: -33.8402399, lon: 18.6594674, tags: { golf: "pin" } },
    { type: "node", id: 12778870225, lat: -33.8398534, lon: 18.6641255, tags: { golf: "pin" } },
    { type: "node", id: 12778880994, lat: -33.8355935, lon: 18.6595969, tags: { golf: "pin" } },
    { type: "node", id: 12778880997, lat: -33.8387270, lon: 18.6612992, tags: { golf: "pin" } },
  ],
};
const PIN_HOLE_NUMBERS = new Map([
  [12777895380, 1],
  [12778007892, 3],
  [12778035043, 4],
  [12778048297, 5],
  [12778050601, 2],
  [12778174998, 7],
  [12778175000, 6],
  [12778197000, 9],
  [12778217603, 8],
  [12778847106, 13],
  [12778847113, 12],
  [12778847115, 11],
  [12778847118, 10],
  [12778863425, 14],
  [12778870222, 16],
  [12778870225, 15],
  [12778880994, 18],
  [12778880997, 17],
]);
const LIBRARY_KEY = "fairway.courses.v1";
const ACTIVE_COURSE_KEY = "fairway.active-course.v1";
const LEGACY_CACHE_KEY = "fairway.durbanville.osm.v1";
const LEGACY_TEE_POSITIONS_KEY = "fairway.durbanville.tees.v1";
const THEME_KEY = "fairway.theme.v1";
const MAP_LAYER_KEY = "fairway.map-layer.v1";
const WAYBACK_VERSION_KEY = "fairway.wayback-version.v1";
const WAYBACK_SERVICE_URL = "https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/MapServer?f=pjson";
const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];
const SELECTED_COLOR = "#214c37";
const MAP_TILES = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 20,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
});
const AERIAL_TILES = L.tileLayer(
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.esri.com/en-us/legal/terms/full-master-agreement">Esri</a> — Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community',
  },
);
const WAYBACK_ATTRIBUTION =
  '&copy; <a href="https://www.esri.com/en-us/legal/terms/full-master-agreement">Esri</a> — World Imagery Wayback; imagery sources vary by capture date';
const map = L.map("map", {
  zoomControl: false,
  scrollWheelZoom: true,
  rotate: true,
  rotateControl: false,
  touchRotate: false,
}).setView(DEFAULT_COURSE.center, 16);
L.control.zoom({ position: "bottomright" }).addTo(map);
const windIndicator = (() => {
  const control = L.control({ position: "topright" });
  let button;
  let arrow;
  let reading;
  let direction;
  let gust;
  let updated;
  let windDirectionDegrees = null;

  control.onAdd = () => {
    const container = L.DomUtil.create("div", "leaflet-control wind-indicator");
    button = L.DomUtil.create("button", "wind-indicator-button", container);
    button.type = "button";
    button.setAttribute("aria-live", "polite");
    button.setAttribute("aria-label", "Loading course wind estimate");
    button.title = "Nearby Open-Meteo model estimate, not an on-course sensor. Tap to refresh.";
    arrow = L.DomUtil.create("span", "wind-indicator-arrow", button);
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "↑";
    const details = L.DomUtil.create("span", "wind-indicator-details", button);
    reading = L.DomUtil.create("span", "wind-indicator-reading", details);
    direction = L.DomUtil.create("span", "wind-indicator-direction", details);
    gust = L.DomUtil.create("span", "wind-indicator-gust", details);
    updated = L.DomUtil.create("span", "wind-indicator-updated", details);
    L.DomEvent.disableClickPropagation(container);
    L.DomEvent.on(button, "click", () => {
      void refreshWindData(windCoordinates(), true);
    });
    return container;
  };
  control.addTo(map);

  return {
    showLoading() {
      windDirectionDegrees = null;
      button.setAttribute("aria-label", "Loading nearby wind estimate");
      reading.textContent = "Loading wind";
      direction.textContent = "";
      gust.textContent = "";
      updated.textContent = "";
      arrow.style.transform = "";
    },
    showUnavailable() {
      windDirectionDegrees = null;
      button.setAttribute("aria-label", "Wind estimate unavailable. Tap to retry.");
      reading.textContent = "Wind unavailable";
      direction.textContent = "";
      gust.textContent = "";
      updated.textContent = "Tap to retry";
      arrow.style.transform = "";
    },
    show(data) {
      const speed = data.current.wind_speed_10m;
      const degrees = data.current.wind_direction_10m;
      const gusts = data.current.wind_gusts_10m;
      if (
        !Number.isFinite(speed) || speed < 0 ||
        !Number.isFinite(degrees) || degrees < 0 || degrees > 360
      ) {
        throw new Error("Weather service returned invalid wind values");
      }
      const cardinal = windCardinalDirection(degrees);
      const hasGusts = Number.isFinite(gusts) && gusts >= 0;
      const gustText = hasGusts
        ? `, gusts ${Math.round(gusts)} kilometers per hour`
        : "";
      const time = typeof data.current.time === "string" ? data.current.time : "unknown";
      const timezone = typeof data.timezone === "string" ? data.timezone : "course local time";
      button.setAttribute(
        "aria-label",
        `Wind from ${cardinal}, ${Math.round(speed)} kilometers per hour${gustText}. Model time ${time}, ${timezone}.`,
      );
      reading.textContent = `${Math.round(speed)} km/h`;
      direction.textContent = `from ${cardinal}`;
      gust.textContent = hasGusts ? `Gusts ${Math.round(gusts)} km/h` : "";
      updated.textContent = `Updated ${time.slice(11, 16)}`;
      windDirectionDegrees = degrees;
      this.updateMapBearing(map.getBearing());
      button.title = `Nearby Open-Meteo model estimate, not an on-course sensor. Updated ${time} (${timezone}). Tap to refresh.`;
    },
    updateMapBearing(bearing) {
      if (windDirectionDegrees === null) return;
      const screenDirection = (windDirectionDegrees + bearing + 360) % 360;
      arrow.style.transform = `rotate(${screenDirection}deg)`;
    },
  };
})();
map.on("rotate", () => windIndicator.updateMapBearing(map.getBearing()));

const elements = {
  dataStatus: document.querySelector("#data-status"),
  selectedHole: document.querySelector("#selected-hole"),
  holeTotal: document.querySelector("#hole-total"),
  holeLabel: document.querySelector("#hole-label"),
  distanceValue: document.querySelector("#distance-value"),
  distanceUnit: document.querySelector("#distance-unit"),
  distanceContext: document.querySelector("#distance-context"),
  locationButton: document.querySelector("#location-button"),
  measureButton: document.querySelector("#measure-button"),
  measureHint: document.querySelector("#measure-hint"),
  notice: document.querySelector("#notice"),
  holeList: document.querySelector("#hole-list"),
  pickerCount: document.querySelector("#picker-count"),
  overviewButton: document.querySelector("#overview-mode"),
  holeViewButton: document.querySelector("#hole-mode"),
  streetLayerButton: document.querySelector("#street-layer"),
  aerialLayerButton: document.querySelector("#aerial-layer"),
  olderLayerButton: document.querySelector("#older-layer"),
  archiveVersion: document.querySelector("#archive-version"),
  mapHoleSelect: document.querySelector("#map-hole-select"),
  mapTeeButton: document.querySelector("#map-tee-button"),
  guidedPinPrompt: document.querySelector("#guided-pin-prompt"),
  guidedPinMessage: document.querySelector("#guided-pin-message"),
  guidedPinPrevious: document.querySelector("#guided-pin-previous"),
  guidedPinCancel: document.querySelector("#guided-pin-cancel"),
  modeHoleNumber: document.querySelector("#mode-hole-number"),
  saveTeeButton: document.querySelector("#save-tee-button"),
  saveTeeLabel: document.querySelector("#save-tee-label"),
  themeToggle: document.querySelector("#theme-toggle"),
  themeIcon: document.querySelector(".theme-icon"),
  themeLabel: document.querySelector(".theme-toggle-label"),
  courseSearchForm: document.querySelector("#course-search-form"),
  courseSearchInput: document.querySelector("#course-search"),
  courseSearchResults: document.querySelector("#course-search-results"),
  courseLibrarySelect: document.querySelector("#course-library-select"),
  courseLocation: document.querySelector("#course-location"),
  courseName: document.querySelector("#course-name"),
  courseHoleCount: document.querySelector("#course-hole-count"),
  courseHoleCountDisplay: document.querySelector("#course-hole-count-display"),
  mapCourseName: document.querySelector("#map-course-name"),
  editHolesButton: document.querySelector("#edit-holes-button"),
  manualPinTools: document.querySelector(".manual-pin-tools"),
  manualPinHole: document.querySelector("#manual-pin-hole"),
  manualPinButton: document.querySelector("#manual-pin-button"),
  manualPinHint: document.querySelector("#manual-pin-hint"),
};

const customSelectControls = new Map();

function syncCustomSelect(select) {
  const control = customSelectControls.get(select);
  if (!control) return;
  const selectedOption = select.selectedOptions[0];
  control.label.textContent = selectedOption?.textContent || "Select";
  control.button.setAttribute("aria-valuetext", selectedOption?.textContent || "Select");
  control.button.disabled = select.disabled;
  control.wrapper.hidden = select.hidden;
}

function closeCustomSelect(control, returnFocus = false) {
  control.menu.hidden = true;
  control.button.setAttribute("aria-expanded", "false");
  if (returnFocus) control.button.focus();
}

function openCustomSelect(control) {
  for (const otherControl of customSelectControls.values()) {
    if (otherControl !== control) closeCustomSelect(otherControl);
  }
  control.menu.replaceChildren();
  for (const option of control.select.options) {
    if (control.select === elements.courseLibrarySelect) {
      const row = document.createElement("div");
      row.className = "custom-select-course-row";
      row.setAttribute("role", "group");
      const courseOption = document.createElement("button");
      courseOption.type = "button";
      courseOption.className = "custom-select-option";
      courseOption.setAttribute("role", "option");
      courseOption.setAttribute("aria-selected", String(option.selected));
      courseOption.textContent = option.textContent;
      courseOption.addEventListener("click", () => {
        control.select.value = option.value;
        control.select.dispatchEvent(new Event("change", { bubbles: true }));
        syncCustomSelect(control.select);
        closeCustomSelect(control, true);
      });
      courseOption.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          closeCustomSelect(control, true);
        } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          const options = [...control.menu.querySelectorAll(".custom-select-option:not(:disabled)")];
          const index = options.indexOf(courseOption);
          options[(index + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length]?.focus();
        }
      });
      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "custom-select-delete";
      deleteButton.textContent = "Delete";
      deleteButton.setAttribute("aria-label", `Delete ${option.textContent}`);
      deleteButton.disabled = control.select.options.length <= 1;
      if (deleteButton.disabled) deleteButton.title = "At least one saved course must remain";
      deleteButton.addEventListener("click", () => {
        if (deleteCourse(option.value)) closeCustomSelect(control, true);
      });
      row.append(courseOption, deleteButton);
      control.menu.append(row);
      continue;
    }

    const item = document.createElement("button");
    item.type = "button";
    item.className = "custom-select-option";
    item.setAttribute("role", "option");
    item.setAttribute("aria-selected", String(option.selected));
    item.textContent = option.textContent;
    item.disabled = option.disabled;
    item.addEventListener("click", () => {
      control.select.value = option.value;
      control.select.dispatchEvent(new Event("change", { bubbles: true }));
      syncCustomSelect(control.select);
      closeCustomSelect(control, true);
    });
    item.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeCustomSelect(control, true);
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const options = [...control.menu.querySelectorAll(".custom-select-option:not(:disabled)")];
        const index = options.indexOf(item);
        options[(index + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length]?.focus();
      }
    });
    control.menu.append(item);
  }
  const bounds = control.button.getBoundingClientRect();
  const menuWidth = Math.max(bounds.width, 150);
  const left = Math.max(8, Math.min(bounds.left, window.innerWidth - menuWidth - 8));
  const maxHeight = Math.min(window.innerHeight * 0.46, 360);
  const menuHeight = Math.min(maxHeight, control.menu.children.length * 44 + 8);
  const availableBelow = window.innerHeight - bounds.bottom - 8;
  const top = availableBelow >= menuHeight
    ? bounds.bottom + 5
    : Math.max(8, bounds.top - menuHeight - 5);
  control.menu.style.left = `${left}px`;
  control.menu.style.top = `${top}px`;
  control.menu.style.width = `${Math.min(menuWidth, window.innerWidth - 16)}px`;
  control.menu.style.maxHeight = `${maxHeight}px`;
  control.menu.hidden = false;
  control.button.setAttribute("aria-expanded", "true");
  (control.menu.querySelector('.custom-select-option[aria-selected="true"]:not(:disabled)') ||
    control.menu.querySelector(".custom-select-option:not(:disabled)"))?.focus();
}

function createCustomSelect(select, className = "") {
  const wrapper = document.createElement("div");
  wrapper.className = `custom-select ${className}`.trim();
  const button = document.createElement("button");
  button.type = "button";
  button.className = "custom-select-trigger";
  button.setAttribute("aria-haspopup", "listbox");
  button.setAttribute("aria-expanded", "false");
  button.setAttribute("aria-label", select.getAttribute("aria-label") ||
    document.querySelector(`label[for="${select.id}"]`)?.textContent?.trim() ||
    "Choose an option");
  const label = document.createElement("span");
  label.className = "custom-select-label";
  button.append(label);
  const menu = document.createElement("div");
  menu.className = "custom-select-menu";
  menu.setAttribute("role", "listbox");
  menu.id = `${select.id}-options`;
  menu.hidden = true;
  button.setAttribute("aria-controls", menu.id);
  document.body.append(menu);
  select.before(wrapper);
  wrapper.append(button, select);
  select.classList.add("custom-select-source");
  const control = { select, wrapper, button, label, menu };
  customSelectControls.set(select, control);
  button.addEventListener("click", () => {
    if (menu.hidden) openCustomSelect(control);
    else closeCustomSelect(control);
  });
  select.addEventListener("change", () => syncCustomSelect(select));
  syncCustomSelect(select);
}

[
  [elements.courseLibrarySelect, "custom-select-course"],
  [elements.archiveVersion, "custom-select-archive"],
  [elements.mapHoleSelect, "custom-select-hole"],
  [elements.manualPinHole, "custom-select-manual-hole"],
  [elements.courseHoleCount, "custom-select-hole-count"],
].forEach(([select, className]) => createCustomSelect(select, className));

document.addEventListener("pointerdown", (event) => {
  for (const control of customSelectControls.values()) {
    if (!control.menu.hidden && !control.wrapper.contains(event.target) && !control.menu.contains(event.target)) {
      closeCustomSelect(control);
    }
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    for (const control of customSelectControls.values()) {
      if (!control.menu.hidden) closeCustomSelect(control, true);
    }
  }
});

let pins = [];
let hazards = [];
let boundaryLayers = [];
let hazardLayers = [];
let pinMarkers = [];
let selectedIndex = 0;
let manualHoleSelection = false;
let mapMode = "overview";
let origin = null;
let userMarker = null;
let waypoint = null;
let waypointMarker = null;
let routeLayers = [];
let waitingForMapPoint = false;
let waitingForManualPin = false;
let guidedPinPlacement = false;
let guidedPinHistory = [];
let guidedPinHole = null;
let watchId = null;
let nativeWatchId = null;
let nativeWatchToken = 0;
let nativeWatchStarting = false;
let gpsFixReceived = false;
let windRequestId = 0;
let windAbortController = null;
let windLastRequestedCoordinates = null;
let windLastRequestedAt = 0;
let gpsWindLocationRequested = false;
let currentTheme = loadTheme();
let currentMapLayer = loadMapLayer();
let selectedWaybackVersion = loadWaybackVersion();
let waybackVersions = null;
let activeBaseLayer = null;
let courseLibrary = loadCourseLibrary();
let currentCourse = courseLibrary.find((course) => course.id === getActiveCourseId()) ||
  courseLibrary.find((course) => course.id === DEFAULT_COURSE.id) ||
  courseLibrary[0] ||
  createDefaultCourse();
let pinNumbers = new Map(
  Object.entries(currentCourse.pinNumbers || {}).map(([id, number]) => [Number(id), number]),
);
let teePositions = new Map(
  Object.entries(currentCourse.teePositions || {}).map(([hole, coordinates]) => [Number(hole), coordinates]),
);
let editingHoleNumbers = false;
let courseLoadRequest = 0;
let selectedCourseResult = null;

function loadTheme() {
  try {
    return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch (error) {
    console.warn("Could not read the saved theme preference.", error);
    return "light";
  }
}

function loadMapLayer() {
  try {
    const savedLayer = localStorage.getItem(MAP_LAYER_KEY);
    return ["aerial", "wayback"].includes(savedLayer) ? savedLayer : "street";
  } catch (error) {
    console.warn("Could not read the saved map layer preference.", error);
    return "street";
  }
}

function loadWaybackVersion() {
  try {
    return localStorage.getItem(WAYBACK_VERSION_KEY);
  } catch (error) {
    console.warn("Could not read the saved imagery capture.", error);
    return null;
  }
}

async function loadWaybackVersions() {
  if (waybackVersions) return waybackVersions;
  const response = await fetch(WAYBACK_SERVICE_URL);
  if (!response.ok) {
    throw new Error(`Esri returned HTTP ${response.status}`);
  }
  const service = await response.json();
  waybackVersions = Array.isArray(service.Selection)
    ? service.Selection.filter((version) =>
        typeof version.Name === "string" && /^\d+$/.test(String(version.M)),
      )
    : [];
  if (waybackVersions.length === 0) {
    throw new Error("Esri did not return any archived imagery captures");
  }
  elements.archiveVersion.replaceChildren();
  for (const version of waybackVersions) {
    const option = document.createElement("option");
    option.value = String(version.M);
    option.textContent = version.Name.replace(/^World Imagery \(Wayback /, "").replace(/\)$/, "");
    elements.archiveVersion.append(option);
  }
  syncCustomSelect(elements.archiveVersion);
  return waybackVersions;
}

function createWaybackLayer(version) {
  return L.tileLayer(
    `https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/${version.M}/{z}/{y}/{x}`,
    {
      maxZoom: 19,
      attribution: WAYBACK_ATTRIBUTION,
    },
  );
}

async function applyMapLayer(layer, save = false) {
  const selectedLayer = ["aerial", "wayback"].includes(layer) ? layer : "street";
  let nextBaseLayer;
  if (selectedLayer === "wayback") {
    try {
      const versions = await loadWaybackVersions();
      const defaultVersion = versions[Math.min(1, versions.length - 1)];
      const version = versions.find(
        (candidate) => String(candidate.M) === String(selectedWaybackVersion),
      ) || defaultVersion;
      selectedWaybackVersion = String(version.M);
      elements.archiveVersion.value = selectedWaybackVersion;
      nextBaseLayer = createWaybackLayer(version);
    } catch (error) {
      console.error("Could not load archived imagery.", error);
      showNotice(
        `Could not load older imagery (${error instanceof Error ? error.message : "unknown error"}). You can keep using the street or aerial map.`,
        "error",
      );
      return;
    }
  } else {
    nextBaseLayer = selectedLayer === "aerial" ? AERIAL_TILES : MAP_TILES;
  }
  if (activeBaseLayer && map.hasLayer(activeBaseLayer)) map.removeLayer(activeBaseLayer);
  nextBaseLayer.addTo(map);
  activeBaseLayer = nextBaseLayer;
  currentMapLayer = selectedLayer;
  elements.streetLayerButton.setAttribute("aria-pressed", String(selectedLayer === "street"));
  elements.aerialLayerButton.setAttribute("aria-pressed", String(selectedLayer === "aerial"));
  elements.olderLayerButton.setAttribute("aria-pressed", String(selectedLayer === "wayback"));
  elements.streetLayerButton.classList.toggle("view-mode-active", selectedLayer === "street");
  elements.aerialLayerButton.classList.toggle("view-mode-active", selectedLayer === "aerial");
  elements.olderLayerButton.classList.toggle("view-mode-active", selectedLayer === "wayback");
  elements.archiveVersion.hidden = selectedLayer !== "wayback";
  syncCustomSelect(elements.archiveVersion);
  if (save) {
    try {
      localStorage.setItem(MAP_LAYER_KEY, selectedLayer);
      if (selectedLayer === "wayback") {
        localStorage.setItem(WAYBACK_VERSION_KEY, selectedWaybackVersion);
      }
    } catch (error) {
      console.warn("Could not save the map layer preference.", error);
      showNotice("Could not save your map imagery preference in browser storage.", "error");
    }
  }
}

function createDefaultCourse() {
  let savedData = BUNDLED_PIN_SNAPSHOT;
  let savedTeePositions = {};
  try {
    const cached = JSON.parse(localStorage.getItem(LEGACY_CACHE_KEY) || "null");
    if (Array.isArray(cached?.data?.elements)) savedData = cached.data;
    const tees = JSON.parse(localStorage.getItem(LEGACY_TEE_POSITIONS_KEY) || "{}");
    if (tees && typeof tees === "object" && !Array.isArray(tees)) savedTeePositions = tees;
  } catch (error) {
    console.warn("Could not migrate the saved Durbanville course data.", error);
  }
  return {
    ...DEFAULT_COURSE,
    data: savedData,
    pinNumbers: Object.fromEntries(PIN_HOLE_NUMBERS),
    teePositions: savedTeePositions,
    manualPins: [],
  };
}

function getActiveCourseId() {
  try {
    return localStorage.getItem(ACTIVE_COURSE_KEY);
  } catch (error) {
    console.warn("Could not read the selected course.", error);
    return null;
  }
}

function loadCourseLibrary() {
  try {
    const parsed = JSON.parse(localStorage.getItem(LIBRARY_KEY) || "null");
    const courses = Array.isArray(parsed)
      ? parsed.filter((course) =>
          course &&
          typeof course.id === "string" &&
          typeof course.name === "string" &&
          (!course.holeCount || course.holeCount === 9 || course.holeCount === 18) &&
          Array.isArray(course.center) &&
          course.center.length === 2 &&
          course.center.every(Number.isFinite) &&
          Array.isArray(course.bounds) &&
          course.bounds.length === 2 &&
          course.bounds.every((edge) => Array.isArray(edge) && edge.length === 2 && edge.every(Number.isFinite)) &&
          (!course.manualPins ||
            (Array.isArray(course.manualPins) &&
              course.manualPins.every((pin) =>
                pin &&
                Number.isInteger(pin.id) &&
                Number.isInteger(pin.number) &&
                pin.number >= 1 &&
                pin.number <= 18 &&
                Array.isArray(pin.coordinates) &&
                pin.coordinates.length === 2 &&
                pin.coordinates.every(Number.isFinite) &&
                pin.coordinates[0] >= -90 &&
                pin.coordinates[0] <= 90 &&
                pin.coordinates[1] >= -180 &&
                pin.coordinates[1] <= 180,
              ))) &&
          (!course.hiddenPins ||
            (Array.isArray(course.hiddenPins) &&
              course.hiddenPins.every(Number.isInteger))) &&
          (!course.data || Array.isArray(course.data.elements)),
      )
      : [];
    return courses.length ? courses : [createDefaultCourse()];
  } catch (error) {
    console.warn("Could not read the saved course library.", error);
    return [createDefaultCourse()];
  }
}

function saveCourseLibrary() {
  try {
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(courseLibrary));
    return true;
  } catch (error) {
    console.error("Could not save the course library.", error);
    showNotice("Could not save the course in this browser. Check available storage.", "error");
    return false;
  }
}

function persistCurrentCourse() {
  const updatedCourse = {
    ...currentCourse,
    holeCount: courseHoleCount(),
    pinNumbers: Object.fromEntries(pinNumbers),
    teePositions: Object.fromEntries(teePositions),
    manualPins: currentCourse.manualPins || [],
    hiddenPins: currentCourse.hiddenPins || [],
  };
  const index = courseLibrary.findIndex((course) => course.id === currentCourse.id);
  if (index === -1) courseLibrary.push(updatedCourse);
  else courseLibrary[index] = updatedCourse;
  currentCourse = updatedCourse;
  renderCourseLibrary();
  return saveCourseLibrary();
}

function courseHoleCount(course = currentCourse) {
  return course.holeCount === 9 ? 9 : 18;
}

function holeFocusZoom() {
  return currentMapLayer === "street" ? 18 : 17;
}

function renderCourseLibrary() {
  elements.courseLibrarySelect.replaceChildren();
  courseLibrary
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .forEach((course) => {
      const option = document.createElement("option");
      option.value = course.id;
      option.textContent = course.location ? `${course.name} · ${course.location}` : course.name;
      option.selected = course.id === currentCourse.id;
      elements.courseLibrarySelect.append(option);
    });
  syncCustomSelect(elements.courseLibrarySelect);
}

function deleteCourse(courseId) {
  const course = courseLibrary.find((savedCourse) => savedCourse.id === courseId);
  if (!course) return false;
  if (courseLibrary.length <= 1) {
    showNotice("At least one saved course must remain in your course library.", "warning");
    return false;
  }
  if (!window.confirm(`Delete "${course.name}" from saved courses? Its saved pins and tee positions will also be removed.`)) {
    return false;
  }

  const previousLibrary = courseLibrary;
  courseLibrary = courseLibrary.filter((savedCourse) => savedCourse.id !== courseId);
  if (!saveCourseLibrary()) {
    courseLibrary = previousLibrary;
    renderCourseLibrary();
    return false;
  }

  if (currentCourse.id === courseId) {
    const nextCourse = courseLibrary.slice().sort((a, b) => a.name.localeCompare(b.name))[0];
    activateCourse(nextCourse);
  } else {
    renderCourseLibrary();
  }
  showNotice(`Deleted ${course.name} from saved courses.`, "info");
  return true;
}

function updateCourseLabels() {
  document.title = `${currentCourse.name} — Fairway`;
  elements.courseName.textContent = currentCourse.name;
  elements.mapCourseName.textContent = currentCourse.name;
  elements.courseLocation.textContent = (currentCourse.location || "Saved course").toUpperCase();
  elements.courseHoleCount.value = String(courseHoleCount());
  syncCustomSelect(elements.courseHoleCount);
  elements.courseHoleCountDisplay.textContent = String(courseHoleCount());
  document.querySelector(".course-badge").setAttribute(
    "aria-label",
    `${courseHoleCount()}-hole course`,
  );
  document.querySelector(".topbar-link").href =
    `https://www.openstreetmap.org/?mlat=${currentCourse.center[0]}&mlon=${currentCourse.center[1]}#map=16/${currentCourse.center[0]}/${currentCourse.center[1]}`;
  document.querySelector("#map").setAttribute(
    "aria-label",
    `Focused map of the selected ${currentCourse.name} hole`,
  );
}

function applyTheme(theme, persist = false) {
  currentTheme = theme;
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content =
    theme === "dark" ? "#141a16" : "#f5f6ef";
  const isDark = theme === "dark";
  elements.themeToggle.setAttribute("aria-pressed", String(isDark));
  elements.themeToggle.setAttribute(
    "aria-label",
    isDark ? "Switch to light theme" : "Switch to dark theme",
  );
  elements.themeIcon.textContent = isDark ? "☀" : "☾";
  elements.themeLabel.textContent = isDark ? "Light" : "Dark";

  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (error) {
      console.error("Could not save the theme preference.", error);
      showNotice("Could not save your theme preference in browser storage.", "error");
    }
  }
}

function showNotice(message, kind = "info") {
  elements.notice.textContent = message;
  elements.notice.className = `notice notice-${kind}`;
  elements.notice.hidden = false;
}

function showCourseLoadFailure(message, course) {
  elements.notice.replaceChildren(document.createTextNode(message));
  elements.notice.className = "notice notice-warning";
  elements.notice.hidden = false;
  const retryButton = document.createElement("button");
  retryButton.type = "button";
  retryButton.className = "course-retry-button";
  retryButton.textContent = "Retry map data";
  retryButton.addEventListener("click", () => {
    const requestId = ++courseLoadRequest;
    retryButton.disabled = true;
    retryButton.textContent = "Retrying…";
    elements.dataStatus.textContent = "LOADING PINS";
    void refreshCourseData(course, requestId);
  });
  elements.notice.append(" ", retryButton);
}

function hideNotice() {
  elements.notice.hidden = true;
  elements.notice.textContent = "";
}

function formatDistance(metres) {
  if (!Number.isFinite(metres)) return "—";
  return Math.round(metres).toLocaleString();
}

function distanceBetween(a, b) {
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const earthRadius = 6_371_000;
  const dLat = radians(b[0] - a[0]);
  const dLon = radians(b[1] - a[1]);
  const lat1 = radians(a[0]);
  const lat2 = radians(b[0]);
  const haversine =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * earthRadius * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function holeNumber(index) {
  const number = pins[index]?.number;
  return number ? String(number).padStart(2, "0") : "--";
}

function selectedPin() {
  return pins[selectedIndex];
}

function routePoints() {
  const pin = selectedPin();
  if (!origin || !pin) return [];
  return [origin.coordinates, ...(waypoint ? [waypoint] : []), pin.coordinates];
}

function updateDistance() {
  const pin = selectedPin();
  elements.distanceUnit.textContent = "m";
  if (!pin || !origin) {
    elements.distanceValue.textContent = "—";
    elements.distanceContext.textContent = pin ? "Set a starting point to measure" : "No mapped pin selected";
    return;
  }
  const points = routePoints();
  const distance = points.slice(1).reduce(
    (total, point, index) => total + distanceBetween(points[index], point),
    0,
  );
  elements.distanceValue.textContent = formatDistance(distance);
  elements.distanceContext.textContent = waypoint
    ? "Total distance · via bend"
    : "Straight-line distance to green";
}

function drawDistanceLine(syncWaypoint = true) {
  routeLayers.forEach((layer) => map.removeLayer(layer));
  routeLayers = [];
  if (syncWaypoint) updateWaypointMarker();
  if (mapMode !== "hole") {
    updateDistance();
    return;
  }
  const points = routePoints();
  if (points.length < 2) {
    updateDistance();
    return;
  }

  const mapSize = map.getSize();
  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];
    const segmentDistance = distanceBetween(start, end);
    const line = L.polyline([start, end], {
      color: SELECTED_COLOR,
      weight: 3,
      opacity: 0.92,
      dashArray: "3 9",
      lineCap: "round",
      className: "route-segment",
    }).addTo(map);
    routeLayers.push(line);

    const startPoint = map.latLngToContainerPoint(start);
    const endPoint = map.latLngToContainerPoint(end);
    const ratio = waypoint ? (index === 0 ? 0.8 : 0.2) : 0.5;
    const padding = 60;
    const labelPoint = L.point(
      Math.max(padding, Math.min(mapSize.x - padding, startPoint.x + (endPoint.x - startPoint.x) * ratio)),
      Math.max(padding, Math.min(mapSize.y - padding, startPoint.y + (endPoint.y - startPoint.y) * ratio)),
    );
    const label = L.tooltip({
      permanent: true,
      direction: "center",
      className: "segment-tooltip",
      opacity: 1,
    })
      .setLatLng(map.containerPointToLatLng(labelPoint))
      .setContent(`<span class="segment-distance">${formatDistance(segmentDistance)} m</span>`)
      .addTo(map);
    routeLayers.push(label);

    if (!waypoint) {
      const hitTarget = L.polyline([start, end], {
        color: SELECTED_COLOR,
        weight: 22,
        opacity: 0.01,
        lineCap: "round",
        bubblingMouseEvents: false,
        className: "route-hit-target",
      }).addTo(map);
      hitTarget.on("click", (event) => {
        L.DomEvent.stop(event.originalEvent);
        setWaypoint([event.latlng.lat, event.latlng.lng]);
      });
      hitTarget.on("mousedown", beginWaypointDrag);
      routeLayers.push(hitTarget);
    }
  }

  updateDistance();
}

function updatePinStyles() {
  pinMarkers.forEach((marker) => map.removeLayer(marker));
  pinMarkers = [];
  const visiblePins = mapMode === "overview"
    ? pins.map((pin, index) => ({ pin, index }))
    : selectedPin()
      ? [{ pin: selectedPin(), index: selectedIndex }]
      : [];
  visiblePins.forEach(({ pin, index }) => {
    const marker = L.marker(pin.coordinates, {
      icon: markerIcon(index),
      keyboard: true,
      title: `Hole ${holeNumber(index)} green`,
      alt: `Hole ${holeNumber(index)} green`,
      zIndexOffset: index === selectedIndex ? 1000 : 0,
    }).addTo(map);
    marker.on("click", () => selectHole(index));
    pinMarkers.push(marker);
  });
}

function updateWaypointMarker() {
  if (!waypoint || mapMode !== "hole") {
    if (waypointMarker) map.removeLayer(waypointMarker);
    waypointMarker = null;
    return;
  }
  if (waypointMarker) {
    waypointMarker.setLatLng(waypoint);
    return;
  }
  waypointMarker = L.marker(waypoint, {
    draggable: true,
    keyboard: true,
    title: "Drag to adjust the route bend",
    alt: "Draggable route bend",
    icon: L.divIcon({
      className: "waypoint-marker-host",
      html: '<span class="waypoint-marker"><span>↕</span></span>',
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    }),
    zIndexOffset: 1500,
  }).addTo(map);
  waypointMarker.on("drag", () => {
    const point = waypointMarker.getLatLng();
    waypoint = [point.lat, point.lng];
    drawDistanceLine(false);
  });
}

function setWaypoint(coordinates) {
  if (mapMode !== "hole") setMapMode("hole");
  waypoint = coordinates;
  drawDistanceLine();
  elements.measureHint.textContent = "Drag the bend point to adjust either segment.";
}

function beginWaypointDrag(event) {
  if (!event.originalEvent || event.originalEvent.button !== 0 || !origin) return;
  L.DomEvent.stop(event.originalEvent);
  const wasDragging = map.dragging.enabled();
  map.dragging.disable();
  setWaypoint([event.latlng.lat, event.latlng.lng]);
  const move = (moveEvent) => {
    waypoint = [moveEvent.latlng.lat, moveEvent.latlng.lng];
    drawDistanceLine(false);
  };
  const finish = () => {
    map.off("mousemove", move);
    if (wasDragging) map.dragging.enable();
  };
  map.on("mousemove", move);
  map.once("mouseup", finish);
}

function bearingBetween(from, to) {
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const deltaLongitude = radians(to[1] - from[1]);
  const deltaLatitude = radians(to[0] - from[0]);
  const meanLatitude = radians((from[0] + to[0]) / 2);
  const east = Math.sin(deltaLongitude) * Math.cos(meanLatitude);
  const north = Math.sin(deltaLatitude);
  return (Math.atan2(east, north) * 180 / Math.PI + 360) % 360;
}

function orientHoleView(animate = true) {
  const pin = selectedPin();
  if (origin && pin) {
    const bearing = bearingBetween(origin.coordinates, pin.coordinates);
    map.setBearing((360 - bearing) % 360, {
      animate,
      duration: 0.45,
    });
  } else {
    map.resetNorth({ animate, duration: 0.45 });
  }
}

function focusSelectedHole(animate = true) {
  const pin = selectedPin();
  if (!pin) return;
  orientHoleView(false);
  map.stop();
  const points = [pin.coordinates, ...(origin ? [origin.coordinates] : []), ...(waypoint ? [waypoint] : [])];
  if (points.length === 1) {
    map.flyTo(pin.coordinates, holeFocusZoom(), { animate, duration: 0.55 });
    return;
  }
  map.fitBounds(L.latLngBounds(points).pad(0.18), {
    padding: [55, 55],
    maxZoom: holeFocusZoom(),
    animate,
  });
}

function selectedHoleRouteIsVisible() {
  const pin = selectedPin();
  if (!pin) return false;
  const visibleBounds = map.getBounds().pad(-0.12);
  return (
    visibleBounds.contains(pin.coordinates) &&
    (!origin || visibleBounds.contains(origin.coordinates)) &&
    (!waypoint || visibleBounds.contains(waypoint))
  );
}

function setMapMode(mode, animate = true, focus = true) {
  mapMode = mode;
  const inHoleView = mode === "hole";
  elements.modeHoleNumber.textContent = holeNumber(selectedIndex);
  elements.overviewButton.setAttribute("aria-pressed", String(!inHoleView));
  elements.holeViewButton.setAttribute("aria-pressed", String(inHoleView));
  elements.overviewButton.classList.toggle("view-mode-active", !inHoleView);
  elements.holeViewButton.classList.toggle("view-mode-active", inHoleView);
  boundaryLayers.concat(hazardLayers).forEach((layer) => {
    const shouldShow = !inHoleView;
    if (shouldShow && !map.hasLayer(layer)) layer.addTo(map);
    if (!shouldShow && map.hasLayer(layer)) map.removeLayer(layer);
  });
  if (userMarker) {
    if (inHoleView && !map.hasLayer(userMarker)) userMarker.addTo(map);
    if (!inHoleView && map.hasLayer(userMarker)) map.removeLayer(userMarker);
  }
  updatePinStyles();
  updateWaypointMarker();
  drawDistanceLine(false);
  if (inHoleView && focus) {
    focusSelectedHole(animate);
  } else if (!inHoleView) {
    map.resetNorth({ animate, duration: 0.45 });
    map.fitBounds(currentCourse.bounds, { padding: [18, 18], animate });
  }
}

function updateSelectedHole() {
  if (!pins.length) return;
  const pin = selectedPin();
  const number = holeNumber(selectedIndex);
  elements.selectedHole.textContent = number;
  elements.modeHoleNumber.textContent = number;
  elements.mapHoleSelect.value = pin.number ? String(pin.number) : "";
  elements.holeTotal.textContent = String(courseHoleCount()).padStart(2, "0");
  elements.holeLabel.textContent = pin.number
    ? `Hole ${holeNumber(selectedIndex)} · mapped green`
    : `Unnumbered mapped pin · ${pin.id}`;
  const teeIsCurrent =
    pin.number &&
    origin?.type === "tee" &&
    origin.holeNumber === pin.number;
  elements.saveTeeButton.disabled = !origin || !pin.number;
  elements.saveTeeLabel.textContent = teeIsCurrent
    ? "Tee saved for this hole"
    : "Save position as hole tee";
  if (!origin) {
    elements.measureHint.textContent =
      "Tee position not set. Tap the tee on the map, then save it for this hole.";
  } else if (teeIsCurrent) {
    elements.measureHint.textContent = `Saved tee position loaded for hole ${holeNumber(selectedIndex)}.`;
  }
  updateDistance();
  drawDistanceLine();
  updatePinStyles();
  elements.holeList.querySelectorAll(".hole-choice").forEach((button, index) => {
    const active = index === selectedIndex;
    button.classList.toggle("hole-choice-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function selectHole(
  index,
  shouldPan = true,
  fromGps = false,
  focus = true,
  lockToSelection = !fromGps && shouldPan && focus,
) {
  if (!pins[index]) return;
  if (lockToSelection) manualHoleSelection = true;
  if (!fromGps && guidedPinPlacement && pins[index].number !== guidedPinHole) {
    stopManualPinPlacement();
  }
  if (!fromGps && watchId !== null) {
    stopLocationWatch();
  } else if (!fromGps && (nativeWatchId !== null || nativeWatchStarting)) {
    stopLocationWatch();
  }
  const holeChanged = index !== selectedIndex;
  if (holeChanged) {
    waypoint = null;
  }
  const hole = pins[index].number;
  const teeCoordinates = !fromGps && hole ? teePositions.get(hole) : null;
  if (!fromGps && holeChanged && teeCoordinates) {
    setOrigin(teeCoordinates, `Hole ${holeNumber(index)} tee`, false, "tee", hole);
  } else if (!fromGps && holeChanged) {
    origin = null;
    if (userMarker) map.removeLayer(userMarker);
    userMarker = null;
  }
  selectedIndex = index;
  if (mapMode !== "hole") {
    setMapMode("hole", false, false);
    updateSelectedHole();
    if (shouldPan && focus) {
      map.stop();
      focusSelectedHole();
    }
    return;
  }
  updateSelectedHole();
  if (shouldPan && focus) {
    map.stop();
    focusSelectedHole();
  }
}

function markerIcon(index) {
  return L.divIcon({
    className: "pin-marker-host",
    html: `<span class="pin-marker${index === selectedIndex ? " pin-marker-selected" : ""}"><span>${holeNumber(index)}</span></span>`,
    iconSize: [38, 46],
    iconAnchor: [19, 41],
  });
}

function renderHoleChoices() {
  elements.holeList.replaceChildren();
  elements.holeList.classList.toggle("hole-list-editing", editingHoleNumbers);
  pins.forEach((pin, index) => {
    if (editingHoleNumbers) {
      const card = document.createElement("div");
      card.className = `hole-choice hole-choice-editing${index === selectedIndex ? " hole-choice-active" : ""}`;
      const label = document.createElement("span");
      label.className = "choice-label";
      label.textContent = `PIN ${pin.id}`;
      const select = document.createElement("select");
      select.className = "hole-number-editor";
      select.setAttribute("aria-label", `Set hole number for pin ${pin.id}`);
      const unassigned = document.createElement("option");
      unassigned.value = "";
      unassigned.textContent = "—";
      select.append(unassigned);
      for (let hole = 1; hole <= courseHoleCount(); hole += 1) {
        const option = document.createElement("option");
        option.value = String(hole);
        option.textContent = String(hole).padStart(2, "0");
        option.selected = pin.number === hole;
        select.append(option);
      }
      select.addEventListener("change", () => assignHoleNumber(pin.id, select.value));
      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "hole-pin-delete";
      deleteButton.setAttribute("aria-label", `Delete pin ${pin.id}`);
      deleteButton.title = "Delete this pin placement";
      deleteButton.textContent = "×";
      deleteButton.addEventListener("click", () => deletePinPlacement(pin.id));
      card.append(label, select, deleteButton);
      elements.holeList.append(card);
      return;
    }

    const button = document.createElement("button");
    button.type = "button";
    button.className = `hole-choice${index === selectedIndex ? " hole-choice-active" : ""}`;
    button.setAttribute(
      "aria-label",
      pin.number ? `Select hole ${pin.number}` : `Select unnumbered mapped pin ${pin.id}`,
    );
    button.setAttribute("aria-pressed", String(index === selectedIndex));
    button.innerHTML = `<span class="choice-number">${holeNumber(index)}</span><span class="choice-label">${pin.number ? "HOLE" : "PIN"}</span><span class="choice-dot"></span>`;
    button.addEventListener("click", () => selectHole(index));
    elements.holeList.append(button);
  });
  elements.pickerCount.textContent = editingHoleNumbers
    ? `${pins.length} pins · auto-saved`
    : `${pins.length} mapped pins`;
  elements.holeTotal.textContent = String(courseHoleCount()).padStart(2, "0");
  updateMapHoleOptions();
  renderManualPinHoleOptions();
}

function updateMapHoleOptions() {
  const selectedNumber = selectedPin()?.number;
  elements.mapHoleSelect.replaceChildren();
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Hole";
  placeholder.disabled = true;
  placeholder.selected = !selectedNumber;
  elements.mapHoleSelect.append(placeholder);
  for (let hole = 1; hole <= courseHoleCount(); hole += 1) {
    const option = document.createElement("option");
    option.value = String(hole);
    const pin = pins.find((candidate) => candidate.number === hole);
    option.textContent = pin
      ? `Hole ${String(hole).padStart(2, "0")}`
      : `Hole ${String(hole).padStart(2, "0")} · add`;
    option.selected = selectedNumber === hole;
    elements.mapHoleSelect.append(option);
  }
  syncCustomSelect(elements.mapHoleSelect);
}

function renderManualPinHoleOptions() {
  const assignedHoles = new Set(pins.map((pin) => pin.number).filter(Boolean));
  const previousValue = Number(elements.manualPinHole.value);
  elements.manualPinHole.replaceChildren();
  for (let hole = 1; hole <= courseHoleCount(); hole += 1) {
    if (assignedHoles.has(hole)) continue;
    const option = document.createElement("option");
    option.value = String(hole);
    option.textContent = `Hole ${String(hole).padStart(2, "0")}`;
    elements.manualPinHole.append(option);
  }
  if ([...elements.manualPinHole.options].some((option) => Number(option.value) === previousValue)) {
    elements.manualPinHole.value = String(previousValue);
  }
  const noHolesLeft = elements.manualPinHole.options.length === 0;
  elements.manualPinHole.disabled = noHolesLeft;
  elements.manualPinButton.disabled = noHolesLeft;
  syncCustomSelect(elements.manualPinHole);
  if (noHolesLeft && !waitingForManualPin) {
    elements.manualPinHint.textContent = `All ${courseHoleCount()} hole numbers already have pins.`;
  } else if (!waitingForManualPin) {
    elements.manualPinHint.textContent = "Choose a hole, then place its green on the map.";
  }
}

function stopManualPinPlacement(cancelGuided = true) {
  waitingForManualPin = false;
  if (cancelGuided) {
    guidedPinPlacement = false;
    guidedPinHistory = [];
    guidedPinHole = null;
    elements.guidedPinPrompt.hidden = true;
  }
  elements.manualPinTools.classList.remove("is-placing");
  elements.manualPinButton.textContent = "Place on map";
  map.getContainer().classList.remove("map-crosshair");
  renderManualPinHoleOptions();
}

function armManualPinPlacement(hole, guided = false) {
  guidedPinHole = hole;
  elements.manualPinHole.value = String(hole);
  waitingForManualPin = true;
  elements.manualPinTools.classList.add("is-placing");
  elements.manualPinButton.textContent = guided ? "Cancel setup" : "Cancel placement";
  map.getContainer().classList.add("map-crosshair");
  if (guided) {
    elements.guidedPinPrompt.hidden = false;
    elements.guidedPinMessage.textContent = `Tap on the green for hole ${hole}.`;
    elements.guidedPinPrevious.disabled = guidedPinHistory.length === 0;
  }
  elements.manualPinHint.textContent = `Tap the map to place the green for hole ${String(hole).padStart(2, "0")}.`;
  showNotice(`Tap on the green for hole ${hole}.`, "info");
}

function startGuidedPinPlacement() {
  guidedPinPlacement = true;
  guidedPinHistory = [];
  const firstHole = Array.from({ length: courseHoleCount() }, (_, index) => index + 1)
    .find((hole) => !pins.some((pin) => pin.number === hole));
  if (!firstHole) {
    guidedPinPlacement = false;
    elements.guidedPinPrompt.hidden = true;
    return;
  }
  armManualPinPlacement(firstHole, true);
}

function focusPlacedPin(pin) {
  map.stop();
  map.flyTo(pin.coordinates, holeFocusZoom(), {
    animate: true,
    duration: 0.35,
  });
}

function advanceGuidedPinPlacement() {
  const placedPinId = guidedPinHistory[guidedPinHistory.length - 1];
  const placedPin = pins.find((pin) => pin.id === placedPinId);
  if (placedPin) focusPlacedPin(placedPin);
  const nextHole = Array.from(
    { length: courseHoleCount() - (guidedPinHole || 0) },
    (_, index) => (guidedPinHole || 0) + index + 1,
  ).find((hole) => !pins.some((pin) => pin.number === hole));
  if (!nextHole) {
    guidedPinPlacement = false;
    stopManualPinPlacement(false);
    elements.guidedPinPrompt.hidden = true;
    elements.manualPinHint.textContent = `All ${courseHoleCount()} green pins have been placed.`;
    showNotice(`Green pins saved for all ${courseHoleCount()} holes at ${currentCourse.name}.`, "info");
    return;
  }
  armManualPinPlacement(nextHole, true);
}

function undoGuidedPinPlacement() {
  const previousPinId = guidedPinHistory.pop();
  const previousPin = pins.find((pin) => pin.id === previousPinId);
  if (!previousPin) {
    guidedPinHistory = [];
    elements.guidedPinPrevious.disabled = true;
    return;
  }
  const hole = previousPin.number;
  if (!deletePinPlacement(previousPinId, true)) {
    guidedPinHistory.push(previousPinId);
    return;
  }
  guidedPinPlacement = true;
  focusPlacedPin(previousPin);
  armManualPinPlacement(hole, true);
}

function addManualPin(coordinates) {
  const hole = Number(elements.manualPinHole.value);
  if (!Number.isInteger(hole) || hole < 1 || hole > courseHoleCount()) {
    showNotice("Choose an available hole number before placing a pin.", "warning");
    stopManualPinPlacement();
    return;
  }
  if (pins.some((pin) => pin.number === hole)) {
    showNotice(`Hole ${String(hole).padStart(2, "0")} already has a pin. Choose another available hole.`, "warning");
    stopManualPinPlacement();
    return;
  }

  const manualPins = currentCourse.manualPins || [];
  const nextId = Math.min(0, ...manualPins.map((pin) => pin.id)) - 1;
  const pin = { id: nextId, number: hole, coordinates };
  const previousMappings = new Map(pinNumbers);
  currentCourse.manualPins = [...manualPins, pin];
  pinNumbers.set(pin.id, hole);
  if (!persistCurrentCourse()) {
    currentCourse.manualPins = manualPins;
    pinNumbers = previousMappings;
    currentCourse.pinNumbers = Object.fromEntries(pinNumbers);
    stopManualPinPlacement();
    return;
  }

  if (guidedPinPlacement) {
    waitingForManualPin = false;
    elements.manualPinTools.classList.remove("is-placing");
    elements.manualPinButton.textContent = "Cancel setup";
    map.getContainer().classList.remove("map-crosshair");
    guidedPinHistory.push(pin.id);
  } else {
    stopManualPinPlacement();
  }
  renderCourseData(currentCourse.data || { elements: [] });
  const pinIndex = pins.findIndex((candidate) => candidate.id === pin.id);
  elements.dataStatus.textContent = currentCourse.data ? "SAVED + MANUAL PINS" : "MANUAL PINS";
  showNotice(`Hole ${String(hole).padStart(2, "0")} pin added and saved with ${currentCourse.name}.`, "info");
  if (pinIndex >= 0) {
    selectHole(pinIndex, false, false, false);
    if (!guidedPinPlacement) focusPlacedPin(pins[pinIndex]);
  }
  if (guidedPinPlacement) advanceGuidedPinPlacement();
}

function assignHoleNumber(pinId, value) {
  const pin = pins.find((candidate) => candidate.id === pinId);
  if (!pin) return;
  const previousMappings = new Map(pinNumbers);
  const selectedNumber = pin.number;
  const nextNumber = value ? Number(value) : null;
  const conflictingPin = nextNumber
    ? pins.find((candidate) => candidate.id !== pinId && candidate.number === nextNumber)
    : null;

  if (nextNumber) pinNumbers.set(pinId, nextNumber);
  else pinNumbers.delete(pinId);
  if (conflictingPin) {
    if (selectedNumber) pinNumbers.set(conflictingPin.id, selectedNumber);
    else pinNumbers.delete(conflictingPin.id);
  }

  pins.forEach((candidate) => {
    candidate.number = pinNumbers.get(candidate.id) || null;
  });
  const selectedId = selectedPin()?.id;
  pins.sort((a, b) => (a.number ?? Infinity) - (b.number ?? Infinity) || a.id - b.id);
  selectedIndex = Math.max(0, pins.findIndex((candidate) => candidate.id === selectedId));
  if (!persistCurrentCourse()) {
    pinNumbers = previousMappings;
    pins.forEach((candidate) => {
      candidate.number = pinNumbers.get(candidate.id) || null;
    });
    currentCourse.pinNumbers = Object.fromEntries(pinNumbers);
    pins.sort((a, b) => (a.number ?? Infinity) - (b.number ?? Infinity) || a.id - b.id);
    selectedIndex = Math.max(0, pins.findIndex((candidate) => candidate.id === selectedId));
  }
  renderHoleChoices();
  updateSelectedHole();
  if (mapMode === "hole") focusSelectedHole(false);
  else map.fitBounds(currentCourse.bounds, { padding: [18, 18] });
}

function deletePinPlacement(pinId, silent = false) {
  const pin = pins.find((candidate) => candidate.id === pinId);
  if (!pin) return;

  const previousCourse = currentCourse;
  const previousPinNumbers = new Map(pinNumbers);
  const previousTeePositions = new Map(teePositions);
  const previousManualPins = currentCourse.manualPins || [];
  const previousHiddenPins = currentCourse.hiddenPins || [];
  const nextManualPins = previousManualPins.filter((candidate) => candidate.id !== pinId);
  const nextHiddenPins = pinId > 0
    ? [...new Set([...previousHiddenPins, pinId])]
    : previousHiddenPins.filter((id) => id !== pinId);

  currentCourse.manualPins = nextManualPins;
  currentCourse.hiddenPins = nextHiddenPins;
  pinNumbers.delete(pinId);
  if (pin.number) teePositions.delete(pin.number);
  if (!persistCurrentCourse()) {
    pinNumbers = previousPinNumbers;
    teePositions = previousTeePositions;
    currentCourse = previousCourse;
    currentCourse.manualPins = previousManualPins;
    currentCourse.hiddenPins = previousHiddenPins;
    const courseIndex = courseLibrary.findIndex((course) => course.id === currentCourse.id);
    if (courseIndex >= 0) courseLibrary[courseIndex] = currentCourse;
    renderCourseLibrary();
    return;
  }

  if (origin?.type === "tee" && origin.holeNumber === pin.number) {
    origin = null;
    if (userMarker) map.removeLayer(userMarker);
    userMarker = null;
  }
  waypoint = null;
  if (waypointMarker) map.removeLayer(waypointMarker);
  waypointMarker = null;
  renderCourseData(currentCourse.data || { elements: [] });
  if (pins.length) {
    selectedIndex = Math.min(selectedIndex, pins.length - 1);
    updateSelectedHole();
    if (mapMode === "hole") focusSelectedHole(false);
  }
  if (!silent) {
    showNotice(
      `Pin ${pin.number ? `for hole ${String(pin.number).padStart(2, "0")}` : pin.id} deleted from ${currentCourse.name}.`,
      "info",
    );
  }
  return true;
}

function startTeePlacement() {
  if (waitingForManualPin) stopManualPinPlacement();
  waitingForMapPoint = !waitingForMapPoint;
  elements.measureButton.classList.toggle("button-measuring", waitingForMapPoint);
  elements.measureButton.querySelector("span").textContent = waitingForMapPoint
    ? "Cancel"
    : "Set tee / position";
  elements.mapTeeButton.classList.toggle("map-control-active", waitingForMapPoint);
  elements.measureHint.textContent = waitingForMapPoint
    ? "Tap the map at your tee box or starting point."
    : "Use GPS or tap the map to set your tee box / starting point.";
  map.getContainer().classList.toggle("map-crosshair", waitingForMapPoint);
}

function cancelTeePlacement() {
  waitingForMapPoint = false;
  elements.measureButton.classList.remove("button-measuring");
  elements.measureButton.querySelector("span").textContent = "Set tee / position";
  elements.mapTeeButton.classList.remove("map-control-active");
  map.getContainer().classList.remove("map-crosshair");
}

function renderCourseData(data) {
  const previousPinId = selectedPin()?.id;
  const inferredNumbers = new Set(
    Object.values(currentCourse.pinNumbers || {}).map(Number).filter(Number.isInteger),
  );
  const hiddenPinIds = new Set(currentCourse.hiddenPins || []);
  const mappedPinElements = data.elements.filter(
    (item) => item.type === "node" && item.tags?.golf === "pin",
  ).filter((item) => !hiddenPinIds.has(item.id));
  const mappedPinIds = new Set(mappedPinElements.map((item) => item.id));
  const manualPinElements = (currentCourse.manualPins || [])
    .filter((pin) => !mappedPinIds.has(pin.id))
    .map((pin) => ({
      type: "node",
      id: pin.id,
      lat: pin.coordinates[0],
      lon: pin.coordinates[1],
      tags: { golf: "pin" },
    }));
  pins = [...mappedPinElements, ...manualPinElements]
    .map((item) => ({
      id: item.id,
      number: pinNumbers.get(item.id) ?? PIN_HOLE_NUMBERS.get(item.id) ?? null,
      coordinates: [item.lat, item.lon],
    }))
    .map((pin, index, mappedPins) => {
      if (pin.number) return pin;
      const item = data.elements.find((element) => element.type === "node" && element.id === pin.id);
      const tagNumber = Number(item?.tags?.ref || item?.tags?.["golf:hole"]);
      if (Number.isInteger(tagNumber) && tagNumber >= 1 && tagNumber <= 18 && !inferredNumbers.has(tagNumber)) {
        inferredNumbers.add(tagNumber);
        pinNumbers.set(pin.id, tagNumber);
        return { ...pin, number: tagNumber };
      }
      return pin;
    })
    .filter((pin) => pin.number === null || pin.number <= courseHoleCount())
    .sort((a, b) => (a.number ?? Infinity) - (b.number ?? Infinity) || a.id - b.id);
  if (previousPinId !== undefined) {
    const previousIndex = pins.findIndex((pin) => pin.id === previousPinId);
    if (previousIndex >= 0) selectedIndex = previousIndex;
  }
  hazards = data.elements.filter((item) => item.type === "way" && item.tags?.golf);
  const boundaries = data.elements.filter(
    (item) => item.type === "way" && item.tags?.leisure === "golf_course" && item.geometry?.length,
  );

  boundaryLayers.concat(hazardLayers).forEach((layer) => map.removeLayer(layer));
  pinMarkers.forEach((marker) => map.removeLayer(marker));
  boundaryLayers = [];
  hazardLayers = [];
  pinMarkers = [];

  boundaries.forEach((way) => {
    const outline = way.geometry.map((point) => [point.lat, point.lon]);
    const polygon = L.polygon(outline, {
      color: "#345f48",
      weight: 2,
      opacity: 0.55,
      fillColor: "#749575",
      fillOpacity: 0.06,
      dashArray: "5 7",
      interactive: false,
    }).addTo(map);
    boundaryLayers.push(polygon);
  });

  hazards.forEach((way) => {
    if (!way.geometry?.length) return;
    const outline = way.geometry.map((point) => [point.lat, point.lon]);
    const water = /water_hazard/.test(way.tags.golf);
    const layer = L.polygon(outline, {
      color: water ? "#4c8b91" : "#b69e68",
      weight: 1.5,
      fillColor: water ? "#8dc3c3" : "#d9c896",
      fillOpacity: 0.55,
      opacity: 0.8,
      interactive: false,
    }).addTo(map);
    hazardLayers.push(layer);
  });

  renderHoleChoices();
  if (pins.length) {
    selectedIndex = Math.min(selectedIndex, pins.length - 1);
    const initialTee = pins[selectedIndex].number
      ? teePositions.get(pins[selectedIndex].number)
      : null;
    if (initialTee) {
      setOrigin(
        initialTee,
        `Hole ${holeNumber(selectedIndex)} tee`,
        false,
        "tee",
        pins[selectedIndex].number,
      );
    }
    setMapMode(mapMode, false);
    updateSelectedHole();
    if (mapMode === "overview") map.fitBounds(currentCourse.bounds, { padding: [18, 18] });
  } else {
    elements.selectedHole.textContent = "—";
    elements.holeLabel.textContent = "No pin points found";
    elements.holeTotal.textContent = String(courseHoleCount()).padStart(2, "0");
    elements.pickerCount.textContent = "No mapped pins";
    elements.holeList.innerHTML = '<p class="empty-holes">No green pins are available in the map data yet.</p>';
    elements.holeList.classList.remove("hole-list-editing");
    showNotice("No green pins are available for this course. Add a pin manually or retry the map data.", "warning");
    drawDistanceLine();
  }
  elements.dataStatus.textContent = pins.length ? "MAP DATA LIVE" : "MAP DATA LIMITED";
}

function overpassQuery(course) {
  const [[south, west], [north, east]] = course.bounds;
  return `[out:json][timeout:15];node(${south},${west},${north},${east})["golf"="pin"];out body;`;
}

function courseDetailsQuery(course) {
  const [[south, west], [north, east]] = course.bounds;
  return `[out:json][timeout:15];(way(${south},${west},${north},${east})["golf"~"^(bunker|water_hazard|lateral_water_hazard)$"];way(${south},${west},${north},${east})["leisure"="golf_course"];);out geom;`;
}

async function fetchOverpassData(query) {
  const errors = [];
  for (const endpoint of OVERPASS_ENDPOINTS) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch(`${endpoint}?data=${encodeURIComponent(query)}`, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error(`Map service returned HTTP ${response.status}`);
      const data = await response.json();
      if (!Array.isArray(data.elements)) throw new Error("Map service returned an unexpected response");
      window.clearTimeout(timeout);
      return data;
    } catch (error) {
      window.clearTimeout(timeout);
      errors.push(
        controller.signal.aborted
          ? "Map service timed out after 10 seconds"
          : error instanceof Error
            ? error.message
            : "Unknown map service error",
      );
    }
  }
  throw new Error(errors.join("; "));
}

async function fetchCourseData(course) {
  return fetchOverpassData(overpassQuery(course));
}

async function refreshCourseData(course, requestId) {
  try {
    const data = await fetchCourseData(course);
    if (requestId !== courseLoadRequest || course.id !== currentCourse.id) return;
    const livePins = data.elements.filter(
      (item) => item.type === "node" && item.tags?.golf === "pin",
    );
    if (!livePins.length && !course.manualPins?.length) {
      throw new Error("No mapped green pins were returned for this course");
    }
    if (livePins.length && guidedPinPlacement) stopManualPinPlacement();
    currentCourse.data = data;
    renderCourseData(data);
    const saved = persistCurrentCourse();
    elements.dataStatus.textContent = "MAP DATA LIVE";
    if (saved) hideNotice();
    if (saved && pins.length !== courseHoleCount()) {
      showNotice(`OpenStreetMap currently has ${pins.length} mapped pin${pins.length === 1 ? "" : "s"} here; this may not match the full ${courseHoleCount()}-hole course.`, "warning");
    }
    void enrichCourseData(course, requestId, data);
  } catch (error) {
    if (requestId !== courseLoadRequest || course.id !== currentCourse.id) return;
    console.error(`Could not refresh map data for ${course.name}.`, error);
    elements.dataStatus.textContent = course.data
      ? "SAVED MAP DATA"
      : course.manualPins?.length
        ? "MANUAL PINS"
        : "MAP DATA LIMITED";
    showCourseLoadFailure(
      course.data
        ? `Could not refresh ${course.name} (${error.message}). Showing saved course data.`
        : course.manualPins?.length
          ? `Could not load more mapped pins for ${course.name} (${error.message}). Your manually saved pins are still available.`
          : `Could not load mapped pins for ${course.name} (${error.message}). You can retry, or come back when OpenStreetMap services are available.`,
      course,
    );
  }
}

async function enrichCourseData(course, requestId, pinData) {
  try {
    const details = await fetchOverpassData(courseDetailsQuery(course));
    if (requestId !== courseLoadRequest || course.id !== currentCourse.id) return;
    const latestPins = pinData.elements.filter(
      (item) => item.type === "node" && item.tags?.golf === "pin",
    );
    const uniqueElements = new Map(
      [...latestPins, ...details.elements].map((item) => [`${item.type}/${item.id}`, item]),
    );
    currentCourse.data = { elements: [...uniqueElements.values()] };
    renderCourseData(currentCourse.data);
    persistCurrentCourse();
  } catch (error) {
    console.warn(`Could not load optional course hazards for ${course.name}.`, error);
  }
}

function activateCourse(course) {
  stopManualPinPlacement();
  cancelTeePlacement();
  currentCourse = course;
  gpsWindLocationRequested = false;
  windLastRequestedCoordinates = null;
  pinNumbers = new Map(
    Object.entries(course.pinNumbers || {}).map(([id, number]) => [Number(id), number]),
  );
  teePositions = new Map(
    Object.entries(course.teePositions || {}).map(([hole, coordinates]) => [Number(hole), coordinates]),
  );
  selectedIndex = 0;
  manualHoleSelection = false;
  waypoint = null;
  origin = null;
  if (userMarker) map.removeLayer(userMarker);
  userMarker = null;
  routeLayers.forEach((layer) => map.removeLayer(layer));
  routeLayers = [];
  if (waypointMarker) map.removeLayer(waypointMarker);
  waypointMarker = null;
  pins = [];
  mapMode = "overview";
  updateCourseLabels();
  renderCourseLibrary();
  try {
    localStorage.setItem(ACTIVE_COURSE_KEY, course.id);
  } catch (error) {
    console.error("Could not remember the selected course.", error);
    showNotice("Could not remember the selected course in browser storage.", "error");
  }
  map.setView(course.center, 16);
  void refreshWindData(course.center, true);
  setMapMode("overview", false);
  renderCourseData(course.data || { elements: [] });
  elements.dataStatus.textContent = course.data ? "SAVED MAP DATA" : "LOADING PINS";
  if (course.data) {
    showNotice(`Showing saved map data for ${course.name} while we check for updates.`, "info");
  } else {
    showNotice(`Loading the green-pin data for ${course.name}. This uses a small map request and may take a little while.`, "info");
  }
  if (!pins.length) startGuidedPinPlacement();
  courseLoadRequest += 1;
  void refreshCourseData(course, courseLoadRequest);
}

async function searchCourses(query) {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", query);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("limit", "10");
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`Course search returned HTTP ${response.status}`);
  const results = await response.json();
  if (!Array.isArray(results)) throw new Error("Course search returned an unexpected response");
  return results
    .filter((result) => {
      const category = result.category || result.class;
      const name = result.name || result.display_name?.split(",")[0] || "";
      const isGolfCourse = category === "leisure" && result.type === "golf_course";
      const hasGolfCourseName = /golf course|golf club|country club/i.test(
        `${name} ${result.display_name || ""}`,
      );
      return (
        Array.isArray(result.boundingbox) &&
        result.boundingbox.length === 4 &&
        (isGolfCourse || hasGolfCourseName)
      );
    })
    .map((result) => {
      const [south, north, west, east] = result.boundingbox.map(Number);
      const name = result.name || result.display_name.split(",")[0];
      const address = result.address || {};
      const localArea =
        address.city ||
        address.town ||
        address.village ||
        address.municipality ||
        address.county;
      const location = [localArea, address.state, address.country].filter(Boolean).join(", ");
      return {
        id: `osm:${result.osm_type}:${result.osm_id}`,
        name,
        location: location || result.display_name.split(",").slice(1, 3).join(",").trim(),
        center: [Number(result.lat), Number(result.lon)],
        bounds: [[south, west], [north, east]],
        osmType: result.osm_type,
        osmId: Number(result.osm_id),
        pinNumbers: {},
        teePositions: {},
        holeCount: 18,
        data: null,
      };
    })
    .filter((course) =>
      course.center.every(Number.isFinite) &&
      course.bounds.flat().every(Number.isFinite) &&
      course.bounds[0][0] < course.bounds[1][0] &&
      course.bounds[0][1] < course.bounds[1][1],
    );
}

function renderCourseSearchResults(results) {
  elements.courseSearchResults.replaceChildren();
  elements.courseSearchResults.hidden = false;
  if (!results.length) {
    elements.courseSearchResults.textContent =
      "No golf courses found. Try a more specific course name or nearby town.";
    return;
  }
  results.forEach((course) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "course-result";
    const name = document.createElement("strong");
    name.textContent = course.name;
    const location = document.createElement("span");
    location.textContent = course.location || "OpenStreetMap course";
    button.append(name, location);
    button.addEventListener("click", () => {
      const existing = courseLibrary.find((saved) =>
        saved.id === course.id ||
        (saved.name.toLocaleLowerCase() === course.name.toLocaleLowerCase() &&
          distanceBetween(saved.center, course.center) < 500),
      );
      persistCurrentCourse();
      const selectedCourse = existing || course;
      if (!existing) courseLibrary.push(selectedCourse);
      const saved = saveCourseLibrary();
      elements.courseSearchResults.hidden = true;
      activateCourse(selectedCourse);
      if (!saved) showNotice("Course selected, but it could not be saved to this browser’s library.", "error");
    });
    elements.courseSearchResults.append(button);
  });
}

elements.courseSearchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const query = elements.courseSearchInput.value.trim();
  if (!query) return;
  elements.courseSearchResults.hidden = false;
  elements.courseSearchResults.textContent = "Searching OpenStreetMap for golf courses…";
  const searchButton = elements.courseSearchForm.querySelector('button[type="submit"]');
  searchButton.disabled = true;
  try {
    renderCourseSearchResults(await searchCourses(query));
  } catch (error) {
    console.error("Could not search for courses.", error);
    elements.courseSearchResults.textContent =
      `Could not search OpenStreetMap (${error instanceof Error ? error.message : "unknown error"}). Check your connection and try again.`;
  } finally {
    searchButton.disabled = false;
  }
});

elements.courseLibrarySelect.addEventListener("change", () => {
  const course = courseLibrary.find((saved) => saved.id === elements.courseLibrarySelect.value);
  if (course) activateCourse(course);
});

elements.editHolesButton.addEventListener("click", () => {
  editingHoleNumbers = !editingHoleNumbers;
  elements.editHolesButton.setAttribute("aria-pressed", String(editingHoleNumbers));
  elements.editHolesButton.classList.toggle("edit-holes-active", editingHoleNumbers);
  elements.editHolesButton.textContent = editingHoleNumbers ? "Done editing" : "Edit hole numbers";
  renderHoleChoices();
});

elements.courseHoleCount.addEventListener("change", () => {
  const previousCount = courseHoleCount();
  const nextCount = Number(elements.courseHoleCount.value);
  if (nextCount !== 9 && nextCount !== 18) {
    elements.courseHoleCount.value = String(previousCount);
    return;
  }
  currentCourse.holeCount = nextCount;
  if (!persistCurrentCourse()) {
    currentCourse.holeCount = previousCount;
    elements.courseHoleCount.value = String(previousCount);
  }
  updateCourseLabels();
  renderCourseData(currentCourse.data || { elements: [] });
});

elements.manualPinButton.addEventListener("click", () => {
  if (waitingForManualPin) {
    stopManualPinPlacement();
    return;
  }
  if (!elements.manualPinHole.value) {
    showNotice("All hole numbers already have pins, or there are no available hole numbers.", "warning");
    return;
  }
  waitingForMapPoint = false;
  elements.measureButton.classList.remove("button-measuring");
  elements.measureButton.querySelector("span").textContent = "Set tee / position";
  elements.mapTeeButton.classList.remove("map-control-active");
  armManualPinPlacement(Number(elements.manualPinHole.value));
});

function setOrigin(coordinates, label, focus = true, type = "location", holeNumberValue = null) {
  origin = { coordinates, label, type, holeNumber: holeNumberValue };
  if (userMarker) map.removeLayer(userMarker);
  userMarker = L.circleMarker(coordinates, {
    radius: 8,
    color: "#fff",
    weight: 3,
    fillColor: "#d18b53",
    fillOpacity: 1,
  }).addTo(map).bindTooltip(label, { direction: "top", offset: [0, -9] });
  if (mapMode !== "hole") map.removeLayer(userMarker);
  elements.saveTeeButton.disabled = !selectedPin()?.number;
  elements.saveTeeLabel.textContent = "Save position as hole tee";
  elements.measureHint.textContent = `${label} set. Tap or drag the dotted line to add a bend.`;
  updateDistance();
  drawDistanceLine();
  if (focus) {
    if (mapMode !== "hole") {
      setMapMode("hole");
    } else {
      focusSelectedHole();
    }
  }
}

function updateLocationButton(label, active = false) {
  elements.locationButton.querySelector("span").textContent = label;
  elements.locationButton.setAttribute("aria-label", label);
  elements.locationButton.title = label;
  elements.locationButton.classList.toggle("map-gps-active", active);
}

elements.locationButton.addEventListener("click", async () => {
  const isNativeAndroid = Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
  if (!isNativeAndroid && !navigator.geolocation) {
    showNotice("Location isn’t available in this browser. Use “Measure on map” instead.", "error");
    return;
  }
  if (watchId !== null || nativeWatchId !== null || nativeWatchStarting) {
    stopLocationWatch();
    elements.measureHint.textContent = "GPS sharing stopped. Your last starting point is kept.";
    return;
  }

  updateLocationButton("Finding you…", true);
  if (isNativeAndroid) {
    const requestToken = ++nativeWatchToken;
    nativeWatchStarting = true;
    try {
      let permissions = await Geolocation.checkPermissions();
      if (permissions.location !== "granted") {
        permissions = await Geolocation.requestPermissions({ permissions: ["location"] });
      }
      if (permissions.location !== "granted") {
        throw new Error("Location permission was not granted");
      }
      const id = await Geolocation.watchPosition(
        { enableHighAccuracy: true, timeout: 20_000, maximumAge: 5_000 },
        (position, error) => {
          if (requestToken !== nativeWatchToken) return;
          if (error) {
            console.error("Native GPS update failed.", error);
            showNotice(`Could not read your location (${error.message || "unknown error"}). Check location permissions and GPS.`, "error");
            stopLocationWatch();
            return;
          }
          if (position) handleLocationPosition(position);
        },
      );
      if (requestToken !== nativeWatchToken) {
        await Geolocation.clearWatch({ id });
      } else {
        nativeWatchId = id;
        nativeWatchStarting = false;
      }
    } catch (error) {
      nativeWatchStarting = false;
      console.error("Could not start native GPS updates.", error);
      stopLocationWatch();
      showNotice(
        `Could not start GPS (${error instanceof Error ? error.message : "unknown error"}). Check location permission and device location settings.`,
        "error",
      );
    }
    return;
  }

  watchId = navigator.geolocation.watchPosition(
    handleLocationPosition,
    (error) => {
      const messages = {
        1: "Location permission was denied. Allow location access or set your starting point on the map.",
        2: "Your location could not be determined. Try again or set your starting point on the map.",
        3: "The location request timed out. Try again or set your starting point on the map.",
      };
      showNotice(messages[error.code] || "Could not read your location. Set your starting point on the map.", "error");
      stopLocationWatch();
    },
    { enableHighAccuracy: true, timeout: 20_000, maximumAge: 5_000 },
  );
});

elements.measureButton.addEventListener("click", () => {
  startTeePlacement();
});

elements.mapTeeButton.addEventListener("click", startTeePlacement);

elements.mapHoleSelect.addEventListener("change", () => {
  if (waitingForManualPin) stopManualPinPlacement();
  if (waitingForMapPoint) cancelTeePlacement();
  const hole = Number(elements.mapHoleSelect.value);
  const pinIndex = pins.findIndex((pin) => pin.number === hole);
  if (pinIndex >= 0) {
    if (guidedPinPlacement) stopManualPinPlacement();
    selectHole(pinIndex);
    return;
  }
  if (![...elements.manualPinHole.options].some((option) => Number(option.value) === hole)) {
    return;
  }
  setMapMode("overview");
  armManualPinPlacement(hole);
});

elements.guidedPinPrevious.addEventListener("click", undoGuidedPinPlacement);
elements.guidedPinCancel.addEventListener("click", () => stopManualPinPlacement());

map.on("click", (event) => {
  if (waitingForManualPin) {
    addManualPin([event.latlng.lat, event.latlng.lng]);
    return;
  }
  if (!waitingForMapPoint) return;
  waitingForMapPoint = false;
  elements.measureButton.classList.remove("button-measuring");
  elements.measureButton.querySelector("span").textContent = "Set tee / position";
  elements.mapTeeButton.classList.remove("map-control-active");
  map.getContainer().classList.remove("map-crosshair");
  setOrigin([event.latlng.lat, event.latlng.lng], "Map point", true, "map");
});

elements.saveTeeButton.addEventListener("click", () => {
  const pin = selectedPin();
  if (!pin?.number || !origin) return;
  const previousTee = teePositions.get(pin.number);
  teePositions.set(pin.number, origin.coordinates);
  if (!persistCurrentCourse()) {
    if (previousTee) teePositions.set(pin.number, previousTee);
    else teePositions.delete(pin.number);
    currentCourse.teePositions = Object.fromEntries(teePositions);
    return;
  }
  origin = {
    coordinates: origin.coordinates,
    label: `Hole ${holeNumber(selectedIndex)} tee`,
    type: "tee",
    holeNumber: pin.number,
  };
  if (userMarker) {
    userMarker.bindTooltip(origin.label, { direction: "top", offset: [0, -9] });
  }
  elements.measureHint.textContent = `Tee position saved for hole ${holeNumber(selectedIndex)} on this device.`;
  updateDistance();
  updateSelectedHole();
  focusSelectedHole();
});

document.querySelector("#recenter-button").addEventListener("click", () => {
  if (mapMode === "overview") {
    map.fitBounds(currentCourse.bounds, { padding: [18, 18], animate: true });
  } else {
    focusSelectedHole();
  }
});

elements.overviewButton.addEventListener("click", () => setMapMode("overview"));
elements.holeViewButton.addEventListener("click", () => setMapMode("hole"));
elements.streetLayerButton.addEventListener("click", () => void applyMapLayer("street", true));
elements.aerialLayerButton.addEventListener("click", () => void applyMapLayer("aerial", true));
elements.olderLayerButton.addEventListener("click", () => void applyMapLayer("wayback", true));
elements.archiveVersion.addEventListener("change", () => {
  selectedWaybackVersion = elements.archiveVersion.value;
  void applyMapLayer("wayback", true);
});
elements.themeToggle.addEventListener("click", () => {
  applyTheme(currentTheme === "dark" ? "light" : "dark", true);
});

function nearestPinIndex(coordinates) {
  return pins.reduce(
    (nearest, pin, index) =>
      distanceBetween(coordinates, pin.coordinates) <
      distanceBetween(coordinates, pins[nearest].coordinates)
        ? index
        : nearest,
    0,
  );
}

function stopLocationWatch() {
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  watchId = null;
  nativeWatchToken += 1;
  nativeWatchStarting = false;
  if (nativeWatchId !== null) {
    const id = nativeWatchId;
    nativeWatchId = null;
    void Geolocation.clearWatch({ id }).catch((error) => {
      console.error("Could not stop native location updates.", error);
      showNotice("Could not stop GPS updates. Close and reopen the app if location keeps updating.", "error");
    });
  }
  gpsFixReceived = false;
  updateLocationButton("Use my location");
}

function handleLocationPosition(position) {
  const coordinates = [position.coords.latitude, position.coords.longitude];
  setOrigin(coordinates, "Your GPS location", false, "gps");
  if (isNearCourse(coordinates) && pins.length) {
    if (!gpsWindLocationRequested) {
      gpsWindLocationRequested = true;
      void refreshWindData(coordinates, true);
    } else {
      void refreshWindData(coordinates);
    }
    if (manualHoleSelection) {
      orientHoleView(false);
      if (!gpsFixReceived || !selectedHoleRouteIsVisible()) {
        focusSelectedHole(!gpsFixReceived);
      }
    } else {
      const previousIndex = selectedIndex;
      const nearest = nearestPinIndex(coordinates);
      const currentDistance = distanceBetween(coordinates, selectedPin().coordinates);
      const nearestDistance = distanceBetween(coordinates, pins[nearest].coordinates);
      if (!gpsFixReceived || nearest === selectedIndex || nearestDistance + 25 < currentDistance) {
        selectHole(nearest, false, true);
      }
      if (!gpsFixReceived || previousIndex !== selectedIndex) {
        focusSelectedHole();
      } else {
        orientHoleView(false);
        if (!selectedHoleRouteIsVisible()) focusSelectedHole(false);
      }
    }
    hideNotice();
  } else {
    showNotice("GPS is updating. Move onto the course or choose a hole to focus the map.", "info");
  }
  gpsFixReceived = true;
  updateLocationButton("Stop GPS", true);
}

function isNearCourse(coordinates) {
  const [[south, west], [north, east]] = currentCourse.bounds;
  const latitudeMargin = 0.0015;
  const longitudeMargin = 0.002;
  return (
    coordinates[0] >= south - latitudeMargin &&
    coordinates[0] <= north + latitudeMargin &&
    coordinates[1] >= west - longitudeMargin &&
    coordinates[1] <= east + longitudeMargin
  );
}

function windCoordinates() {
  return origin?.type === "gps" && isNearCourse(origin.coordinates)
    ? origin.coordinates
    : currentCourse.center;
}

function windCardinalDirection(degrees) {
  const directions = [
    "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
    "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW",
  ];
  return directions[Math.round((degrees % 360) / 22.5) % directions.length];
}

async function refreshWindData(coordinates, force = false) {
  const now = Date.now();
  const movedMeters = windLastRequestedCoordinates
    ? distanceBetween(coordinates, windLastRequestedCoordinates)
    : Number.POSITIVE_INFINITY;
  if (!force && movedMeters < 1_000 && now - windLastRequestedAt < 10 * 60 * 1_000) {
    return;
  }

  if (windAbortController) windAbortController.abort();
  const controller = new AbortController();
  windAbortController = controller;
  const requestId = ++windRequestId;
  windLastRequestedCoordinates = coordinates;
  windLastRequestedAt = now;
  windIndicator.showLoading();

  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(coordinates[0]));
  url.searchParams.set("longitude", String(coordinates[1]));
  url.searchParams.set("current", "wind_speed_10m,wind_direction_10m,wind_gusts_10m");
  url.searchParams.set("wind_speed_unit", "kmh");
  url.searchParams.set("timezone", "auto");
  const timeout = window.setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`Wind service returned HTTP ${response.status}`);
    const data = await response.json();
    if (!data || !data.current) throw new Error("Wind service returned no current conditions");
    if (requestId === windRequestId) windIndicator.show(data);
  } catch (error) {
    if (requestId !== windRequestId) return;
    console.warn("Could not load the current wind estimate.", error);
    windIndicator.showUnavailable();
  } finally {
    window.clearTimeout(timeout);
    if (requestId === windRequestId) windAbortController = null;
  }
}

applyTheme(currentTheme);
void applyMapLayer(currentMapLayer);
updateCourseLabels();
renderCourseLibrary();
activateCourse(currentCourse);
window.setInterval(() => {
  void refreshWindData(windCoordinates());
}, 10 * 60 * 1_000);
window.setTimeout(() => map.invalidateSize(), 200);
