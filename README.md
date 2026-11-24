# Run Atlas

Run Atlas is a personal dashboard for exploring Strava runs on a real-world map. Routes are clickable, each run has start and finish markers, and photos with GPS coordinates are pinned at their recorded locations.

## Run locally

1. Install Node.js 20 or newer.
2. Install dependencies with `npm install`.
3. Copy `.env.example` to `.env`.
4. Create an API application at [Strava API settings](https://www.strava.com/settings/api). Set its Authorization Callback Domain to `localhost`, then put its client ID and client secret in `.env`.
5. Set `SESSION_SECRET` to a long, random value.
6. Run `npm run dev` and open <http://localhost:5173>.
7. Choose **Connect Strava** and approve read access.

Strava requests the `read` and `activity:read_all` scopes. The latter is needed for private activities. The callback must match `STRAVA_REDIRECT_URI` exactly.

## What it does

- Loads Run and VirtualRun activities, including route summaries and start/end coordinates.
- Includes a Personal Records tab with longest run, fastest average pace (for runs of at least 1 km), greatest elevation gain, longest moving time, and distance-based best efforts such as 5K, where returned by Strava. Detailed efforts are calculated from the latest 50 runs.
- Includes a Trends tab with average and favourite distance bands, run time of day, weekday habits, monthly mileage, and average runs per active week, calculated from loaded activity summaries and local start times.
- Uses a dark navy theme with light-blue accents by default. The header theme toggle switches to light mode, and the preference is saved in the browser.
- Adds streaks, approximate repeat-route matches, kilometer split and segment bests, heart-rate/pace comparisons, gear mileage, and year-to-date/all-time totals to Trends and Personal Records. Request-heavy activity detail is capped at the latest 50 runs; heart-rate streams are requested for at most 15 eligible runs, and gear lookups are capped at 10 items. Official athlete totals can omit activities not set to “Everyone,” while gear fallback mileage is limited to the loaded run history.
- Trend route matching is approximate, based on activity start/end locations and distance; it does not claim identical GPS tracks.
- Shows activity routes, search, distance/time/pace/elevation, and map start/finish markers.
- Loads photos for the selected run on demand to avoid making one photo request per activity. A photo with GPS coordinates is shown on the map and in the run detail panel. Strava does not always provide photo coordinates; those photos appear in the panel with a “No location” label.
- Refreshes the Strava access token on the server when it is close to expiring.
- Provides a clearly labeled Berlin preview when no Strava account is connected.

The map uses OpenStreetMap tiles. An internet connection is needed to load map tiles and preview images.

## Security and deployment notes

OAuth client credentials and access tokens remain on the server. The browser receives only activity and photo data needed by the UI; the session cookie is HTTP-only and SameSite=Lax.

This starter is intended for local, personal use. It uses Express's in-memory session store, so restarting the server clears the session and requires reconnecting. Before deploying for multiple users or production, configure HTTPS, a persistent session store, secure session settings, and a strong `SESSION_SECRET`. Do not commit `.env`.

Strava API limits apply. Activities are fetched in pages of 200, with a local display cap of 4,000 runs. Photos are requested only when a run is selected.
