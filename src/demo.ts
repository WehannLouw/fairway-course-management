import type { Activity, LatLng, Photo } from "./types";

export const demoActivities: Activity[] = [
  {
    id: 1001,
    name: "A loop around the Tiergarten",
    type: "Run",
    distance: 8240,
    moving_time: 2594,
    total_elevation_gain: 28,
    start_date: "2025-05-18T07:24:00Z",
    start_date_local: "2025-05-18T07:24:00",
    start_latlng: [52.5145, 13.3501],
    end_latlng: [52.5142, 13.3508],
    location_city: "Berlin",
    coords: [
      [52.5145, 13.3501],
      [52.517, 13.354],
      [52.5197, 13.359],
      [52.5205, 13.365],
      [52.518, 13.371],
      [52.515, 13.373],
      [52.511, 13.369],
      [52.508, 13.362],
      [52.51, 13.354],
      [52.5142, 13.3508],
    ],
  },
  {
    id: 1002,
    name: "Sunday miles by the canal",
    type: "Run",
    distance: 12160,
    moving_time: 3912,
    total_elevation_gain: 44,
    start_date: "2025-05-11T08:06:00Z",
    start_date_local: "2025-05-11T08:06:00",
    start_latlng: [52.5004, 13.4292],
    end_latlng: [52.5008, 13.429],
    location_city: "Berlin",
    coords: [
      [52.5004, 13.4292],
      [52.503, 13.425],
      [52.506, 13.418],
      [52.507, 13.409],
      [52.504, 13.401],
      [52.499, 13.399],
      [52.495, 13.405],
      [52.494, 13.414],
      [52.496, 13.422],
      [52.5008, 13.429],
    ],
  },
  {
    id: 1003,
    name: "Golden hour, quiet streets",
    type: "Run",
    distance: 5360,
    moving_time: 1718,
    total_elevation_gain: 17,
    start_date: "2025-05-06T17:42:00Z",
    start_date_local: "2025-05-06T17:42:00",
    start_latlng: [52.5306, 13.4012],
    end_latlng: [52.5308, 13.4011],
    location_city: "Berlin",
    coords: [
      [52.5306, 13.4012],
      [52.533, 13.397],
      [52.535, 13.391],
      [52.533, 13.385],
      [52.529, 13.382],
      [52.526, 13.387],
      [52.527, 13.394],
      [52.5308, 13.4011],
    ],
  },
  {
    id: 1004,
    name: "First light at the river",
    type: "Run",
    distance: 10130,
    moving_time: 3290,
    total_elevation_gain: 31,
    start_date: "2025-04-27T05:58:00Z",
    start_date_local: "2025-04-27T05:58:00",
    start_latlng: [52.5204, 13.4239],
    end_latlng: [52.5201, 13.4233],
    location_city: "Berlin",
    coords: [
      [52.5204, 13.4239],
      [52.524, 13.43],
      [52.526, 13.438],
      [52.523, 13.447],
      [52.518, 13.451],
      [52.514, 13.445],
      [52.515, 13.435],
      [52.5201, 13.4233],
    ],
  },
];

export const demoPhotos: Record<number, Photo[]> = {
  1001: [
    {
      id: "demo-tiergarten",
      caption: "A little green in the middle of the city",
      createdAt: "2025-05-18T08:01:00Z",
      latlng: [52.518, 13.371],
      url: "https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=900&q=80",
    },
  ],
  1002: [
    {
      id: "demo-canal",
      caption: "Sunday by the water",
      createdAt: "2025-05-11T08:45:00Z",
      latlng: [52.499, 13.399],
      url: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=80",
    },
  ],
};

export function formatDistance(meters: number) {
  return `${(meters / 1000).toFixed(meters >= 10000 ? 1 : 2)} km`;
}

export function formatDuration(seconds: number) {
  const minutes = Math.round(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return hours ? `${hours}h ${String(remainder).padStart(2, "0")}m` : `${minutes} min`;
}

export function formatPace(distance: number, seconds: number) {
  if (!distance) return "—";
  const pace = Math.round(seconds / (distance / 1000));
  return `${Math.floor(pace / 60)}:${String(pace % 60).padStart(2, "0")} /km`;
}

export function formatDate(date: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(date));
}

export function routePoints(activity: Activity): LatLng[] {
  if (activity.coords?.length) return activity.coords;
  const encoded = activity.map?.summary_polyline;
  if (!encoded) return [];

  const points: LatLng[] = [];
  let index = 0;
  let latitude = 0;
  let longitude = 0;
  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index <= encoded.length);
    latitude += result & 1 ? ~(result >> 1) : result >> 1;

    result = 0;
    shift = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index <= encoded.length);
    longitude += result & 1 ? ~(result >> 1) : result >> 1;
    points.push([latitude / 1e5, longitude / 1e5]);
  }
  return points;
}
