/** Slot ids for default 4-3-3 (GK + 10 outfield = 11). */
export const TACTIC_433_SLOTS = [
  'GK',
  'LB',
  'LCB',
  'RCB',
  'RB',
  'LCM',
  'CM',
  'RCM',
  'LW',
  'ST',
  'RW',
] as const;

export type TacticSlot433 = (typeof TACTIC_433_SLOTS)[number];

export type PitchSlot = {
  id: string;
  label: string;
  /** 0–100 relative X on pitch */
  x: number;
  /** 0–100 relative Y on pitch (0 = attack goal for that team view) */
  y: number;
};

/** Pitch layout percentages for 4-3-3 (own half style: GK at bottom). */
export const PITCH_433_LAYOUT: PitchSlot[] = [
  { id: 'GK', label: 'GOL', x: 50, y: 92 },
  { id: 'LB', label: 'LE', x: 12, y: 72 },
  { id: 'LCB', label: 'ZG', x: 35, y: 78 },
  { id: 'RCB', label: 'ZG', x: 65, y: 78 },
  { id: 'RB', label: 'LD', x: 88, y: 72 },
  { id: 'LCM', label: 'VOL', x: 22, y: 52 },
  { id: 'CM', label: 'MC', x: 50, y: 48 },
  { id: 'RCM', label: 'VOL', x: 78, y: 52 },
  { id: 'LW', label: 'PE', x: 15, y: 22 },
  { id: 'ST', label: 'ATA', x: 50, y: 14 },
  { id: 'RW', label: 'PD', x: 85, y: 22 },
];

export function slotsForTactic(tactic: string): readonly string[] {
  if (tactic === '4-3-3' || tactic === '4-3-3 ') {
    return TACTIC_433_SLOTS;
  }
  // fallback
  return TACTIC_433_SLOTS;
}

export function starterSlotsCount(tactic: string): number {
  return slotsForTactic(tactic).length;
}
