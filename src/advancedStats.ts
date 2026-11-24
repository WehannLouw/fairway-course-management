import type { Activity, ActivityInsight, SegmentEffort } from "./types";

function localDay(activity: Activity) {
  const source = activity.start_date_local || activity.start_date;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(source);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  const date = new Date(activity.start_date);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function dayNumber(date: Date) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
}

export function getConsistencyStats(activities: Activity[]) {
  const dates = [...new Set(
    activities
      .filter((activity) => Number.isFinite(Date.parse(activity.start_date)))
      .map((activity) => dayNumber(localDay(activity))),
  )].sort((a, b) => a - b);

  let longestStreak = 0;
  let currentStreak = 0;
  let streak = 0;
  let longestBreak = 0;
  for (let index = 0; index < dates.length; index += 1) {
    streak = index > 0 && dates[index] === dates[index - 1] + 1 ? streak + 1 : 1;
    longestStreak = Math.max(longestStreak, streak);
    if (index > 0) longestBreak = Math.max(longestBreak, dates[index] - dates[index - 1] - 1);
  }

  const today = dayNumber(new Date());
  if (dates.length && today - dates[dates.length - 1] <= 1) {
    currentStreak = 1;
    for (let index = dates.length - 1; index > 0; index -= 1) {
      if (dates[index] === dates[index - 1] + 1) currentStreak += 1;
      else break;
    }
  }

  return { currentStreak, longestStreak, longestBreak, activeDays: dates.length };
}

export function getFavoriteStartArea(activities: Activity[]) {
  const starts = new Map<string, { label: string; count: number; coordinate: [number, number] | null }>();
  for (const activity of activities) {
    if (activity.start_latlng?.length !== 2) continue;
    const [latitude, longitude] = activity.start_latlng;
    const key = activity.location_city?.trim().toLowerCase() ||
      `${Math.round(latitude * 100)},${Math.round(longitude * 100)}`;
    const entry = starts.get(key);
    if (entry) entry.count += 1;
    else {
      starts.set(key, {
        label: activity.location_city || `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`,
        count: 1,
        coordinate: [latitude, longitude],
      });
    }
  }
  return [...starts.values()].sort((a, b) => b.count - a.count)[0] || null;
}

export function getRepeatedRoutePatterns(activities: Activity[]) {
  const patterns = new Map<string, { activity: Activity; count: number; distanceKm: number }>();
  for (const activity of activities) {
    if (
      activity.start_latlng?.length !== 2 ||
      activity.end_latlng?.length !== 2 ||
      activity.distance <= 0
    ) continue;

    const [startLat, startLng] = activity.start_latlng;
    const [endLat, endLng] = activity.end_latlng;
    const cell = (latitude: number, longitude: number) => {
      const longitudeStep = 0.004 / Math.max(Math.cos((latitude * Math.PI) / 180), 0.2);
      return `${Math.round(latitude / 0.004)},${Math.round(longitude / longitudeStep)}`;
    };
    const endpoints = [cell(startLat, startLng), cell(endLat, endLng)].sort();
    const distanceKm = activity.distance / 1000;
    const distanceBand = Math.round(distanceKm * 2) / 2;
    const key = `${endpoints.join("|")}|${distanceBand}`;
    const existing = patterns.get(key);
    if (existing) {
      existing.count += 1;
      existing.distanceKm += distanceKm;
    } else {
      patterns.set(key, { activity, count: 1, distanceKm });
    }
  }
  return [...patterns.values()]
    .filter((pattern) => pattern.count > 1)
    .map((pattern) => ({
      activity: pattern.activity,
      count: pattern.count,
      distanceKm: pattern.distanceKm / pattern.count,
    }))
    .sort((a, b) => b.count - a.count || b.distanceKm - a.distanceKm);
}

export function getBestDistanceEfforts(runs: ActivityInsight[]) {
  const best = new Map<string, { effort: ActivityInsight["best_efforts"][number]; activity: ActivityInsight }>();
  for (const activity of runs) {
    for (const effort of activity.best_efforts) {
      if (!effort.name || effort.elapsed_time <= 0) continue;
      const previous = best.get(effort.name);
      if (!previous || effort.elapsed_time < previous.effort.elapsed_time) {
        best.set(effort.name, { effort, activity });
      }
    }
  }
  return [...best.values()].sort((a, b) => a.effort.distance - b.effort.distance);
}

export function getSplitStats(runs: ActivityInsight[]) {
  const kilometerSplits = runs
    .flatMap((activity) => activity.splits
      .filter((split) => split.distance >= 950 && split.distance <= 1050 && split.moving_time > 0)
      .map((split) => ({ activity, split })))
    .sort((a, b) =>
      a.split.moving_time / a.split.distance - b.split.moving_time / b.split.distance,
    );
  const fastestKilometer = kilometerSplits[0] || null;
  const slowestKilometer = kilometerSplits[kilometerSplits.length - 1] || null;

  const negativeSplits = runs.filter((activity) => {
    const splits = activity.splits.filter((split) => split.distance > 0 && split.moving_time > 0);
    if (splits.length < 2) return false;
    const halfway = splits.reduce((sum, split) => sum + split.distance, 0) / 2;
    let traversed = 0;
    let firstDistance = 0;
    let firstTime = 0;
    let secondDistance = 0;
    let secondTime = 0;
    for (const split of splits) {
      const firstPart = Math.max(0, Math.min(split.distance, halfway - traversed));
      const secondPart = split.distance - firstPart;
      firstDistance += firstPart;
      firstTime += split.moving_time * (firstPart / split.distance);
      secondDistance += secondPart;
      secondTime += split.moving_time * (secondPart / split.distance);
      traversed += split.distance;
    }
    return firstDistance > 0 && secondDistance > 0 &&
      secondTime / secondDistance < firstTime / firstDistance;
  }).length;

  const splitVariability = runs.flatMap((activity) => {
    const paces = activity.splits
      .filter((split) => split.distance >= 950 && split.distance <= 1050 && split.moving_time > 0)
      .map((split) => split.moving_time / (split.distance / 1000));
    if (paces.length < 2) return [];
    const average = paces.reduce((sum, pace) => sum + pace, 0) / paces.length;
    const deviation = Math.sqrt(
      paces.reduce((sum, pace) => sum + (pace - average) ** 2, 0) / paces.length,
    );
    return [{ activity, deviation }];
  });
  const mostEvenRun = splitVariability.sort((a, b) => a.deviation - b.deviation)[0] || null;
  const averageVariability = splitVariability.length
    ? splitVariability.reduce((sum, run) => sum + run.deviation, 0) / splitVariability.length
    : null;

  return { fastestKilometer, slowestKilometer, negativeSplits, mostEvenRun, averageVariability };
}

export function getSegmentRecords(runs: ActivityInsight[]) {
  const best = new Map<number, { segment: SegmentEffort; activity: ActivityInsight }>();
  for (const activity of runs) {
    for (const segment of activity.segments) {
      if (segment.moving_time <= 0) continue;
      const previous = best.get(segment.id);
      if (!previous || segment.moving_time < previous.segment.moving_time) {
        best.set(segment.id, { segment, activity });
      }
    }
  }
  return [...best.values()]
    .sort((a, b) => {
      const aRank = a.segment.pr_rank || Infinity;
      const bRank = b.segment.pr_rank || Infinity;
      return aRank - bRank || a.segment.name.localeCompare(b.segment.name);
    });
}

export function getHeartRateStats(runs: ActivityInsight[]) {
  const samples = runs.filter(
    (activity) =>
      activity.average_heartrate !== null &&
      Number.isFinite(activity.average_heartrate) &&
      activity.average_heartrate > 0,
  );
  if (!samples.length) return null;
  const average = samples.reduce((sum, activity) => sum + activity.average_heartrate!, 0) / samples.length;
  const max = Math.max(...samples.map((activity) => activity.max_heartrate || activity.average_heartrate!));
  return {
    sampleCount: samples.length,
    average: Math.round(average),
    max: Math.round(max),
    paceSamples: samples
      .filter((activity) => activity.pace_heartrate || activity.average_speed > 0)
      .map((activity) => ({
        id: activity.id,
        name: activity.name,
        pace: activity.pace_heartrate?.pace || 1000 / (activity.average_speed * 60),
        heartrate: activity.pace_heartrate?.heartrate || activity.average_heartrate!,
      })),
  };
}
