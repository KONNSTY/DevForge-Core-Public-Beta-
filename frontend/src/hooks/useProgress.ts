"use client";

import { useSyncExternalStore } from "react";
import { lessons } from "@/lib/curriculum";

export type ProgressData = Record<string, { completedLessons: string[]; xp: number; lastAccessed: number; activityDays?: string[] }>;
const KEY = "weblearn-progress";
const EMPTY: ProgressData = {};
let current = EMPTY;
let hydrated = false;
const subscribers = new Set<() => void>();

export function normalizeProgress(value: unknown): ProgressData {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: ProgressData = {};
  for (const [trackId, entry] of Object.entries(value)) {
    const trackLessons = lessons.filter(lesson => lesson.track_id === trackId);
    if (!trackLessons.length || !entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    const completed = trackLessons.filter(lesson => Array.isArray(record.completedLessons) && record.completedLessons.includes(lesson.lesson_id));
    result[trackId] = {
      completedLessons: completed.map(lesson => lesson.lesson_id),
      xp: completed.reduce((sum, lesson) => sum + lesson.xp, 0),
      activityDays: Array.isArray(record.activityDays) ? [...new Set(record.activityDays.filter((day): day is string => typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day)))].slice(-366) : [],
      lastAccessed: typeof record.lastAccessed === "number" && Number.isFinite(record.lastAccessed) ? Math.max(0, Math.min(Date.now(), record.lastAccessed)) : 0,
    };
  }
  return result;
}

function publish(value: unknown, persist = true) {
  current = normalizeProgress(value);
  if (persist) {
    try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* In-memory fallback. */ }
  }
  subscribers.forEach(listener => listener());
}

function hydrate() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  try { current = normalizeProgress(JSON.parse(localStorage.getItem(KEY) || "{}")); } catch { current = EMPTY; }
  window.addEventListener("storage", event => {
    if (event.key !== KEY && event.key !== null) return;
    try { publish(JSON.parse(event.newValue || "{}"), false); } catch { /* Keep last valid snapshot. */ }
  });
}

function subscribe(listener: () => void) {
  hydrate();
  subscribers.add(listener);
  return () => { subscribers.delete(listener); };
}

function snapshot() { return current; }
function serverSnapshot() { return EMPTY; }
function isReady() { return hydrated; }
function isServerReady() { return false; }

function markLessonComplete(trackId: string, lessonId: string, _xpReward: number) {
  void _xpReward;
  hydrate();
  if (!lessons.some(lesson => lesson.track_id === trackId && lesson.lesson_id === lessonId)) return;
  // Re-read current storage immediately before merging to reduce cross-tab overwrites.
  let stored = current;
  try { stored = normalizeProgress(JSON.parse(localStorage.getItem(KEY) || "{}")); } catch { /* Use in-memory state. */ }
  const existing = current[trackId]?.completedLessons ?? [];
  const saved = stored[trackId]?.completedLessons ?? [];
  const completedLessons = [...new Set([...existing, ...saved, lessonId])];
  const merged = { ...stored };
  for (const [id, item] of Object.entries(current)) {
    merged[id] = {
      completedLessons: [...new Set([...(stored[id]?.completedLessons ?? []), ...item.completedLessons])],
      xp: 0, lastAccessed: Math.max(stored[id]?.lastAccessed ?? 0, item.lastAccessed),
      activityDays: [...new Set([...(stored[id]?.activityDays ?? []), ...(item.activityDays ?? [])])],
    };
  }
  const day = new Date();
  const localDay = [day.getFullYear(), String(day.getMonth() + 1).padStart(2, "0"), String(day.getDate()).padStart(2, "0")].join("-");
  publish({ ...merged, [trackId]: { completedLessons, lastAccessed: Date.now(), activityDays: [...(merged[trackId]?.activityDays ?? []), localDay] } });
}

export function useProgress() {
  const progress = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const isHydrated = useSyncExternalStore(subscribe, isReady, isServerReady);
  return { progress, isHydrated, updateProgress: publish, markLessonComplete };
}
