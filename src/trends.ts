import type { Activity } from "./types";

export const DISTANCE_BANDS = [
  { label: "Under 5 km", min: 0, max: 5 },
  { label: "5–10 km", min: 5, max: 10 },
  { label: "10–15 km", min: 10, max: 15 },
  { label: "15–21.1 km", min: 15, max: 21.1 },
  { label: "Half marathon+", min: 21.1, max: Infinity },
] as const;

export const RUN_PERIODS = [
  { label: "Early morning", shortLabel: "Early AM", start: 5, end: 8 },
  { label: "Morning", shortLabel: "Morning", start: 8, end: 12 },
  { label: "Afternoon", shortLabel: "Afternoon", start: 12, end: 17 },
  { label: "Evening", shortLabel: "Evening", start: 17, end: 21 },
  { label: "Night", shortLabel: "Night", start: 21, end: 5 },
] as const;

export interface TrendBar {
  label: string;
  value: number;
  detail: string;
}

export interface RunTrends {
  runCount: number;
  totalDistanceKm: number;
  averageDistanceKm: number;
  activeWeeks: number;
  averageRunsPerActiveWeek: number;
  distanceBands: TrendBar[];
  runPeriods: TrendBar[];
  weekdays: TrendBar[];
  monthlyDistance: TrendBar[];
}

function localDateParts(activity: Activity) {
  const value = activity.start_date_local || activity.start_date;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2})/.exec(value);
  if (match) {
    const [, year, month, day, hour] = match;
    return {
      date: new Date(Number(year), Number(month) - 1, Number(day)),
      hour: Number(hour),
    };
  }
  const date = new Date(activity.start_date);
  return { date, hour: date.getHours() };
}

function getPeriod(hour: number) {
  return RUN_PERIODS.find((period) =>
    period.start < period.end
      ? hour >= period.start && hour < period.end
      : hour >= period.start || hour < period.end,
  )!;
}

function getMonthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(date: Date) {
  return new Intl.DateTimeFormat("en", { month: "short" }).format(date);
}

function mondayOf(date: Date) {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
}

export function getRunTrends(activities: Activity[]): RunTrends {
  const runs = activities.filter(
    (activity) =>
      activity.distance > 0 &&
      activity.moving_time > 0 &&
      Number.isFinite(Date.parse(activity.start_date)),
  );
  const distances = runs.map((activity) => activity.distance / 1000);
  const dates = runs.map(localDateParts);
  const distanceBands = DISTANCE_BANDS.map((band) => {
    const count = distances.filter((distance) => distance >= band.min && distance < band.max).length;
    return { label: band.label, value: count, detail: `${count} ${count === 1 ? "run" : "runs"}` };
  });
  const runPeriods = RUN_PERIODS.map((period) => {
    const count = dates.filter(({ hour }) => getPeriod(hour) === period).length;
    return { label: period.label, value: count, detail: `${count} ${count === 1 ? "run" : "runs"}` };
  });
  const weekdays = Array.from({ length: 7 }, (_, day) => {
    const count = dates.filter(({ date }) => date.getDay() === day).length;
    return {
      label: new Intl.DateTimeFormat("en", { weekday: "short" }).format(new Date(2024, 0, day + 7)),
      value: count,
      detail: `${count} ${count === 1 ? "run" : "runs"}`,
    };
  });

  const monthlyDistance = Array.from({ length: 6 }, (_, offset) => {
    const latestDate = dates.reduce(
      (latest, current) => (current.date > latest ? current.date : latest),
      dates[0]?.date || new Date(),
    );
    const month = new Date(latestDate.getFullYear(), latestDate.getMonth() - (5 - offset), 1);
    const key = getMonthKey(month);
    const total = runs.reduce((sum, activity, index) => {
      return getMonthKey(dates[index].date) === key ? sum + activity.distance / 1000 : sum;
    }, 0);
    return {
      label: monthLabel(month),
      value: Math.round(total * 10) / 10,
      detail: `${total.toFixed(1)} km`,
    };
  });

  const activeWeeks = new Set(dates.map(({ date }) => mondayOf(date).getTime())).size;
  const totalDistanceKm = distances.reduce((sum, distance) => sum + distance, 0);
  return {
    runCount: runs.length,
    totalDistanceKm,
    averageDistanceKm: runs.length ? totalDistanceKm / runs.length : 0,
    activeWeeks,
    averageRunsPerActiveWeek: activeWeeks ? runs.length / activeWeeks : 0,
    distanceBands,
    runPeriods,
    weekdays,
    monthlyDistance,
  };
}
