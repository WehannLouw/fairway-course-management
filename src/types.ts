export type LatLng = [number, number];

export interface Activity {
  id: number;
  name: string;
  type: string;
  distance: number;
  moving_time: number;
  total_elevation_gain: number;
  start_date: string;
  start_date_local?: string;
  gear_id?: string | null;
  start_latlng: LatLng | [];
  end_latlng: LatLng | [];
  map?: { summary_polyline?: string };
  coords?: LatLng[];
  location_city?: string | null;
  location_state?: string | null;
  photos?: { primary?: { urls?: Record<string, string> } } | null;
}

export interface Photo {
  id: string;
  caption: string;
  createdAt: string | null;
  latlng: LatLng | null;
  url: string | null;
}

export interface Athlete {
  id: number;
  firstname: string;
  lastname: string;
  profile: string;
}

export interface BestEffort {
  name: string;
  distance: number;
  elapsed_time: number;
  moving_time: number;
  start_date: string;
  pr_rank: number | null;
}

export interface RunSplit {
  split: number;
  distance: number;
  moving_time: number;
  average_speed: number;
  elevation_difference: number;
}

export interface SegmentEffort {
  id: number;
  name: string;
  distance: number;
  moving_time: number;
  pr_rank: number | null;
  average_grade: number;
}

export interface PaceHeartRate {
  pace: number;
  heartrate: number;
}

export interface ActivityInsight {
  id: number;
  name: string;
  start_date: string;
  average_speed: number;
  best_efforts: BestEffort[];
  splits: RunSplit[];
  segments: SegmentEffort[];
  average_heartrate: number | null;
  max_heartrate: number | null;
  has_heartrate: boolean;
  pace_heartrate?: PaceHeartRate;
  gear: { id: string; name: string; distance: number } | null;
}

export interface GearStat {
  id: string;
  name: string;
  distance: number;
  historyDistance: number;
  exact: boolean;
}

export interface AthleteRunTotals {
  count: number;
  distance: number;
  moving_time: number;
  elevation_gain: number;
}

export interface RunInsights {
  detailedRuns: ActivityInsight[];
  gearStats: GearStat[];
  yearlyStats: {
    ytd: AthleteRunTotals | null;
    allTime: AthleteRunTotals | null;
    recent: AthleteRunTotals | null;
  } | null;
  historyRunCount: number;
  detailedRunCount: number;
  detailLimit: number;
  hrStreamLimit: number;
  detailFailures: { id: string | number; error: string }[];
  hasMoreGear: boolean;
}
