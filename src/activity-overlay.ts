import { copyJson, exact, record } from './core.js';

/** A semantic ID is an opaque name, never a selector or a reference to DOM. */
const anchorPattern = /^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*){0,3}$/;
const commandIdPattern = /^[a-zA-Z0-9_-]{1,64}$/;
export const ACTIVITY_EFFECT_KINDS = Object.freeze(['pulse', 'glow'] as const);
export const ACTIVITY_GESTURE_KINDS = Object.freeze(['activate', 'drag'] as const);
export const ACTIVITY_GESTURE_GRID_SIZE = 16;
export type ActivityEffectKind = (typeof ACTIVITY_EFFECT_KINDS)[number];
export type ActivityGestureKind = (typeof ACTIVITY_GESTURE_KINDS)[number];
export type ActivityEffectCommand = {
  kind: 'effect';
  id: string;
  anchorId: string;
  effect: ActivityEffectKind;
  durationMs: number;
  intensity: 1 | 2 | 3;
};
export type ActivityGesture =
  | { kind: 'gesture'; anchorId: string; action: 'activate'; sequence: number }
  | { kind: 'gesture'; anchorId: string; action: 'drag'; sequence: number; stepX: number; stepY: number };
export interface ActivityGesturePoint { stepX: number; stepY: number }

export function isActivityAnchorId(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 64 && anchorPattern.test(value) && !/\s/.test(value);
}
function isCommandId(value: unknown): value is string {
  return typeof value === 'string' && commandIdPattern.test(value) && !/\s/.test(value);
}
function copyMessage(value: unknown): Record<string, unknown> | null {
  try { return record(copyJson(value, 1024)); } catch { return null; }
}
/** Validate a pure data effect command. No anchor registry, access or execution
 * is implied. A trusted host must independently own and authorize its target. */
export function parseActivityEffectCommand(input: unknown): ActivityEffectCommand | null {
  const value = copyMessage(input);
  if (!value || !exact(value, ['kind', 'id', 'anchorId', 'effect', 'durationMs', 'intensity']) ||
    value['kind'] !== 'effect' || !isCommandId(value['id']) || !isActivityAnchorId(value['anchorId']) ||
    (value['effect'] !== 'pulse' && value['effect'] !== 'glow') ||
    typeof value['durationMs'] !== 'number' || !Number.isInteger(value['durationMs']) ||
    value['durationMs'] < 100 || value['durationMs'] > 3000 ||
    (value['intensity'] !== 1 && value['intensity'] !== 2 && value['intensity'] !== 3)) return null;
  return { kind: 'effect', id: value['id'], anchorId: value['anchorId'], effect: value['effect'],
    durationMs: value['durationMs'], intensity: value['intensity'] };
}
function isStep(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < ACTIVITY_GESTURE_GRID_SIZE;
}
/** Parse bounded advisory gestures only; data cannot establish event trust,
 * account identity, authority, achievement completion or actual input. */
export function parseActivityGesture(input: unknown): ActivityGesture | null {
  const value = copyMessage(input);
  if (!value || value['kind'] !== 'gesture' || !isActivityAnchorId(value['anchorId']) ||
    typeof value['sequence'] !== 'number' || !Number.isSafeInteger(value['sequence']) || value['sequence'] < 1) return null;
  if (value['action'] === 'activate' && exact(value, ['kind', 'anchorId', 'action', 'sequence'])) {
    return { kind: 'gesture', anchorId: value['anchorId'], action: 'activate', sequence: value['sequence'] };
  }
  if (value['action'] === 'drag' && exact(value, ['kind', 'anchorId', 'action', 'sequence', 'stepX', 'stepY']) &&
    isStep(value['stepX']) && isStep(value['stepY'])) {
    return { kind: 'gesture', anchorId: value['anchorId'], action: 'drag', sequence: value['sequence'],
      stepX: value['stepX'] === 0 ? 0 : value['stepX'], stepY: value['stepY'] === 0 ? 0 : value['stepY'] };
  }
  return null;
}
/** Pure helper for a trusted host's local, normalized fractional point. The
 * output deliberately contains no actual location, geometry or pointer data. */
export function quantizeActivityGesturePoint(horizontalFraction: number, verticalFraction: number): ActivityGesturePoint | null {
  if (![horizontalFraction, verticalFraction].every(value => Number.isFinite(value) && value >= 0 && value <= 1)) return null;
  const quantize = (value: number) => value === 0 ? 0 : Math.min(ACTIVITY_GESTURE_GRID_SIZE - 1, Math.floor(value * ACTIVITY_GESTURE_GRID_SIZE));
  return { stepX: quantize(horizontalFraction), stepY: quantize(verticalFraction) };
}

/** Demonstrates the portable wire vocabulary only. This service does not
 * connect to DOM, send messages, register hooks or grant a capability. */
const activityOverlay = Object.freeze({
  effects: ACTIVITY_EFFECT_KINDS,
  gestures: ACTIVITY_GESTURE_KINDS,
  gridSize: ACTIVITY_GESTURE_GRID_SIZE,
  isAnchorId: isActivityAnchorId,
  parseEffect: parseActivityEffectCommand,
  parseGesture: parseActivityGesture,
  quantizePoint: quantizeActivityGesturePoint,
});
export default activityOverlay;
