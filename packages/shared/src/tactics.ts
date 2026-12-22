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

export const TACTIC_442_SLOTS = [
  'GK',
  'LB',
  'LCB',
  'RCB',
  'RB',
  'LM',
  'LCM',
  'RCM',
  'RM',
  'STL',
  'STR',
] as const;

export const TACTIC_352_SLOTS = [
  'GK',
  'LCB',
  'CB',
  'RCB',
  'LWM',
  'LCM',
  'CM',
  'RCM',
  'RWM',
  'STL',
  'STR',
] as const;

export const TACTIC_343_SLOTS = [
  'GK',
  'LCB',
  'CB',
  'RCB',
  'LM',
  'LCM',
  'RCM',
  'RM',
  'LW',
  'ST',
  'RW',
] as const;

export const TACTIC_451_SLOTS = [
  'GK',
  'LB',
  'LCB',
  'RCB',
  'RB',
  'LM',
  'LCM',
  'CM',
  'RCM',
  'RM',
  'ST',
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

export const AVAILABLE_TACTICS = [
  '4-3-3',
  '4-4-2',
  '3-5-2',
  '3-4-3',
  '4-5-1',
] as const;

export type AvailableTactic = (typeof AVAILABLE_TACTICS)[number];

/** Pitch layout percentages for 4-3-3 (own half style: GK at bottom). */
export const PITCH_433_LAYOUT: PitchSlot[] = [
  { id: 'GK', label: 'GOL', x: 50, y: 92 },
  { id: 'LB', label: 'LE', x: 12, y: 72 },
  { id: 'LCB', label: 'ZG', x: 35, y: 78 },
  { id: 'RCB', label: 'ZG', x: 65, y: 78 },
  { id: 'RB', label: 'LD', x: 88, y: 72 },
  { id: 'LCM', label: 'VOL', x: 22, y: 52 },
  { id: 'CM', label: 'CAP', x: 50, y: 48 },
  { id: 'RCM', label: 'VOL', x: 78, y: 52 },
  { id: 'LW', label: 'PE', x: 15, y: 22 },
  { id: 'ST', label: 'ATA', x: 50, y: 14 },
  { id: 'RW', label: 'PD', x: 85, y: 22 },
];

export const PITCH_442_LAYOUT: PitchSlot[] = [
  { id: 'GK', label: 'GOL', x: 50, y: 92 },
  { id: 'LB', label: 'LE', x: 12, y: 72 },
  { id: 'LCB', label: 'ZG', x: 35, y: 78 },
  { id: 'RCB', label: 'ZG', x: 65, y: 78 },
  { id: 'RB', label: 'LD', x: 88, y: 72 },
  { id: 'LM', label: 'ME', x: 12, y: 48 },
  { id: 'LCM', label: 'VOL', x: 35, y: 52 },
  { id: 'RCM', label: 'CAP', x: 65, y: 52 },
  { id: 'RM', label: 'MD', x: 88, y: 48 },
  { id: 'STL', label: 'ATA', x: 35, y: 14 },
  { id: 'STR', label: 'ATA', x: 65, y: 14 },
];

export const PITCH_352_LAYOUT: PitchSlot[] = [
  { id: 'GK', label: 'GOL', x: 50, y: 92 },
  { id: 'LCB', label: 'ZG', x: 25, y: 78 },
  { id: 'CB', label: 'ZG', x: 50, y: 80 },
  { id: 'RCB', label: 'ZG', x: 75, y: 78 },
  { id: 'LWM', label: 'ALA', x: 10, y: 52 },
  { id: 'LCM', label: 'VOL', x: 30, y: 50 },
  { id: 'CM', label: 'CAP', x: 50, y: 48 },
  { id: 'RCM', label: 'VOL', x: 70, y: 50 },
  { id: 'RWM', label: 'ALA', x: 90, y: 52 },
  { id: 'STL', label: 'ATA', x: 38, y: 14 },
  { id: 'STR', label: 'ATA', x: 62, y: 14 },
];

export const PITCH_343_LAYOUT: PitchSlot[] = [
  { id: 'GK', label: 'GOL', x: 50, y: 92 },
  { id: 'LCB', label: 'ZG', x: 28, y: 78 },
  { id: 'CB', label: 'ZG', x: 50, y: 80 },
  { id: 'RCB', label: 'ZG', x: 72, y: 78 },
  { id: 'LM', label: 'ME', x: 15, y: 50 },
  { id: 'LCM', label: 'VOL', x: 38, y: 52 },
  { id: 'RCM', label: 'CAP', x: 62, y: 52 },
  { id: 'RM', label: 'MD', x: 85, y: 50 },
  { id: 'LW', label: 'PE', x: 18, y: 18 },
  { id: 'ST', label: 'ATA', x: 50, y: 12 },
  { id: 'RW', label: 'PD', x: 82, y: 18 },
];

export const PITCH_451_LAYOUT: PitchSlot[] = [
  { id: 'GK', label: 'GOL', x: 50, y: 92 },
  { id: 'LB', label: 'LE', x: 12, y: 72 },
  { id: 'LCB', label: 'ZG', x: 35, y: 78 },
  { id: 'RCB', label: 'ZG', x: 65, y: 78 },
  { id: 'RB', label: 'LD', x: 88, y: 72 },
  { id: 'LM', label: 'ALA', x: 10, y: 48 },
  { id: 'LCM', label: 'VOL', x: 30, y: 52 },
  { id: 'CM', label: 'CAP', x: 50, y: 50 },
  { id: 'RCM', label: 'VOL', x: 70, y: 52 },
  { id: 'RM', label: 'ALA', x: 90, y: 48 },
  { id: 'ST', label: 'ATA', x: 50, y: 14 },
];

const TACTIC_SLOTS: Record<string, readonly string[]> = {
  '4-3-3': TACTIC_433_SLOTS,
  '4-4-2': TACTIC_442_SLOTS,
  '3-5-2': TACTIC_352_SLOTS,
  '3-4-3': TACTIC_343_SLOTS,
  '4-5-1': TACTIC_451_SLOTS,
};

const TACTIC_LAYOUTS: Record<string, PitchSlot[]> = {
  '4-3-3': PITCH_433_LAYOUT,
  '4-4-2': PITCH_442_LAYOUT,
  '3-5-2': PITCH_352_LAYOUT,
  '3-4-3': PITCH_343_LAYOUT,
  '4-5-1': PITCH_451_LAYOUT,
};

export function normalizeTactic(tactic: string): string {
  const t = tactic.trim();
  return (AVAILABLE_TACTICS as readonly string[]).includes(t) ? t : '4-3-3';
}

export function slotsForTactic(tactic: string): readonly string[] {
  return TACTIC_SLOTS[normalizeTactic(tactic)] ?? TACTIC_433_SLOTS;
}

export function starterSlotsCount(tactic: string): number {
  return slotsForTactic(tactic).length;
}

export function pitchLayoutForTactic(tactic: string): PitchSlot[] {
  return TACTIC_LAYOUTS[normalizeTactic(tactic)] ?? PITCH_433_LAYOUT;
}

export function slotLabel(slotId: string, tactic: string): string {
  const layout = pitchLayoutForTactic(tactic);
  return layout.find((s) => s.id === slotId)?.label ?? slotId;
}

/** Slot onde o capitão é posicionado automaticamente ao confirmar a tática. */
export function captainSlotForTactic(tactic: string): string {
  const normalized = normalizeTactic(tactic);
  const slots = slotsForTactic(normalized);
  if (slots.includes('CM')) return 'CM';
  if (slots.includes('RCM')) return 'RCM';
  return slots[1] ?? 'CM';
}