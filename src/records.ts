import type { Activity } from "./types";

export interface PersonalRecord {
  key: "distance" | "pace" | "elevation" | "duration";
  title: string;
  activity: Activity;
}

export function getPersonalRecords(activities: Activity[]): PersonalRecord[] {
  const runs = activities.filter(
    (activity) => activity.distance > 0 && activity.moving_time > 0,
  );
  const longestRun = runs.reduce<Activity | null>(
    (best, activity) => (!best || activity.distance > best.distance ? activity : best),
    null,
  );
  const fastestPace = runs
    .filter((activity) => activity.distance >= 1000)
    .reduce<Activity | null>(
      (best, activity) =>
        !best ||
        activity.moving_time / activity.distance < best.moving_time / best.distance
          ? activity
          : best,
      null,
    );
  const mostElevation = runs.reduce<Activity | null>(
    (best, activity) =>
      !best || activity.total_elevation_gain > best.total_elevation_gain ? activity : best,
    null,
  );
  const longestDuration = runs.reduce<Activity | null>(
    (best, activity) => (!best || activity.moving_time > best.moving_time ? activity : best),
    null,
  );

  return [
    longestRun && { key: "distance", title: "Longest run", activity: longestRun },
    fastestPace && { key: "pace", title: "Fastest average pace", activity: fastestPace },
    mostElevation && { key: "elevation", title: "Most elevation gain", activity: mostElevation },
    longestDuration && { key: "duration", title: "Longest moving time", activity: longestDuration },
  ].filter((record): record is PersonalRecord => Boolean(record));
}
