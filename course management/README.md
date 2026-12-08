# Fairway — Durbanville Golf Club

A phone-friendly, interactive hole map and distance guide for Durbanville Golf Club.

## Run locally

From the project root, install the existing dependencies if needed and run `npm run dev`. Open <http://localhost:5173/course%20management/>.

This page is separate from the Run Atlas app. It requires an internet connection for map tiles and the OpenStreetMap data request; it does not require an API key or a connected Strava account.

## Android APK

The golf app can be built as a standalone Android app using Capacitor. Install Java 21 and Android SDK Platform 36 with Android Build-Tools. In PowerShell, set `JAVA_HOME` to your JDK folder and `ANDROID_HOME` to your SDK folder, then run `npm run android:apk` from the project root:

```powershell
$env:JAVA_HOME = "D:\Android\jdk-21"
$env:ANDROID_HOME = "D:\AndriodSDK"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
npm run android:apk
```

The debug APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.

Copy the APK to your Android phone and open it to install; Android may ask you to allow installs from that file source. This debug APK is for personal installation, not Play Store distribution. The app requests location permission when **Use my location** is selected. Map tiles and online course searches still require internet access; saved course data stays local to the phone.

## Data and distance notes

- Street-map tiles and golf-course features come from [OpenStreetMap](https://www.openstreetmap.org/copyright); course features are queried using the free [Overpass API](https://wiki.openstreetmap.org/wiki/Overpass_API). Use **Aerial** for current Esri World Imagery or **Older** to select a dated capture from Esri's [World Imagery Wayback](https://livingatlas.arcgis.com/wayback/) when locating a green for manual pin placement; **Street** remains the default. Imagery coverage and resolution vary by location, and Esri imagery is a third-party service subject to [Esri's terms](https://www.esri.com/en-us/legal/terms/full-master-agreement). Required source attribution appears on the map.
- Course-name search uses OpenStreetMap’s [Nominatim](https://nominatim.org/release-docs/latest/api/Search/) geocoding service and is user-triggered (not live autocomplete). Results recognize both current and legacy Nominatim category fields and require a golf-course classification or a golf-course/club name; coverage depends on OpenStreetMap data.
- Automatic hole-map rotation uses [leaflet-rotate](https://www.npmjs.com/package/leaflet-rotate), licensed under GPL-3.0.
- Switch between **Course** (full course, north-up) and **Hole** (only the selected green and route). Selecting or placing a pin focuses the map at zoom level 18 on Street or 17 on Aerial/Older (two levels below each imagery layer’s maximum), centered on the green. When GPS or a tee position is available, the map fits both the selected green and starting point, zooming out only as much as needed to show both. Hole view turns the tee/starting point toward the bottom of the map when a location is available. If there is no location yet, hole view remains north-up until a starting point is set.
- The hole selector beside the map controls provides quick access to every hole; holes without a green pin can be placed directly from that selector. A map-toolbar target button also starts tee / position placement.
- Course, hole, imagery, and pin-number dropdowns use Fairway-styled menus rather than the Android browser’s native select popup. They remain keyboard-operable and keep the same saved selections.
- A course with no green pins opens in guided setup at hole 1. Tap each green in order; **Previous** removes the most recently placed pin and returns to that hole, while **Cancel** exits setup. Guided placement remains available if live map data cannot be loaded.
- Hole view hides other golf-course pins, hazards, and boundaries, but street names are part of the OpenStreetMap raster tiles and cannot be hidden independently. **Aerial** and **Older** use imagery without street labels, though visibility can vary with clouds and capture quality.
- Browser location is opt-in and follows your position during a session; start or stop GPS with the target button beside the map's hole selector. If no hole was manually selected, GPS initially selects the nearest mapped green and can follow the nearest hole as you move. If you manually select a hole, starting GPS updates your location and distance to that green without switching your selected hole. Selecting a hole manually while GPS is active stops GPS updates. Alternatively, choose **Set tee / position** and tap the map at your tee or starting point.
- The map’s wind badge shows current wind speed, direction (the direction it comes from), and gusts from [Open-Meteo](https://open-meteo.com/). Its arrow follows the map rotation while the direction label remains compass-based. It uses the course location, or your GPS coordinates while you are on the course; tap the badge to refresh it. This is a nearby weather-model estimate, not a sensor at the course, so local conditions and timing can differ.
- Search for a golf course using OpenStreetMap, select a result to load its mapped pins, then use **Edit hole numbers** to correct pin numbering. Assignments save automatically with the course. Selected courses, map data, pin-number edits, and tee positions are stored in this browser’s local course library; they are not synced to other devices.
- Delete a saved course using its **Delete** button in the **Saved courses** dropdown. Deleting a course also removes its locally saved map data, pins, and tee positions; the active course switches to another saved course. Keep at least one course in the library.
- Set **Course holes** to 9 or 18 for each saved course. The setting controls the displayed hole total and available pin-number options; switching to 9 hides higher-numbered pins without deleting their saved coordinates or tee positions.
- Choose **Edit hole numbers** to delete a pin placement with its × control. Manually placed pins are removed from that course; mapped OSM pins are hidden from that course and stay hidden after map refreshes. The pin’s number becomes available to place again.
- If pin loading fails or a green is missing, choose an unused hole under **Add a green pin**, select **Place on map**, then tap the green’s location; alternatively select the missing hole from the map toolbar dropdown. Manually placed pins are saved to that course in the local library and remain alongside pins returned by later map refreshes.
- The selected map layer and archived capture are remembered in this browser. Imagery helps you locate greens visually; it does not detect or add hole pins automatically.
- Green pins load in a small request first; optional hazard/boundary details load separately so they cannot prevent hole editing. If public Overpass instances are temporarily unavailable, saved course data remains visible and **Retry map data** lets you try again.
- Official tee-box coordinates are not present in the available course data, so the app does not guess them. For each hole, set the tee using GPS or **Set tee / position**, then choose **Save position as hole tee**. Saved tee positions are stored in browser-local storage on that device and are automatically used when you select that hole. They are not shared with other devices or users.
- The **Dark** control switches the interface theme without changing the map. The theme preference is remembered in browser-local storage.
- A dotted route runs from your location or starting point to the selected green. Tap or drag the route to add a bend point, then drag that point to shape the route. Segment distance labels stay near the bend and within the map viewport; the panel displays total distance. Distances are straight-line estimates between points, not playing distances along a fairway.
- OpenStreetMap does not provide official scorecard yardages, par, or stroke index for this South African course. Green pins are matched to the hole order provided by the golfer; the numbering is maintained separately from OSM's map data.
- OSM tee-box coordinates are not available in the current course data. GPS hole recognition therefore uses the nearest mapped green as an estimate; manually select a hole if an adjacent green is nearer to your GPS position.
- The last successful map response is cached in the browser for up to 30 days. A bundled OpenStreetMap pin snapshot keeps hole selection available if Overpass is temporarily unreachable. The app attempts a live refresh on each visit and reports when it has to use saved data.
