import { PlayerPosition } from './enums';

export type PositionFitLevel = 'ideal' | 'ok' | 'mismatch' | 'unknown';

const WING_BACK_OK = new Set<PlayerPosition>([PlayerPosition.LB, PlayerPosition.RB]);

/** Maps tactic slot id to profile positions that fit well. */
export function slotToPlayerPositions(slotId: string): PlayerPosition[] {
  switch (slotId) {
    case 'GK':
      return [PlayerPosition.GK];
    case 'LCB':
    case 'RCB':
      return [PlayerPosition.CB];
    case 'LB':
      return [PlayerPosition.LB, PlayerPosition.CB];
    case 'RB':
      return [PlayerPosition.RB, PlayerPosition.CB];
    case 'CB':
      return [PlayerPosition.CB];
    case 'LM':
    case 'RM':
    case 'LWM':
    case 'RWM':
      return [PlayerPosition.LW, PlayerPosition.RW, PlayerPosition.CM];
    case 'LCM':
    case 'RCM':
      return [PlayerPosition.CM, PlayerPosition.CDM, PlayerPosition.CAM];
    case 'CM':
      return [PlayerPosition.CM, PlayerPosition.CDM, PlayerPosition.CAM];
    case 'STL':
    case 'STR':
      return [PlayerPosition.ST, PlayerPosition.LW, PlayerPosition.RW];
    case 'LW':
      return [PlayerPosition.LW, PlayerPosition.ST];
    case 'RW':
      return [PlayerPosition.RW, PlayerPosition.ST];
    case 'ST':
      return [PlayerPosition.ST, PlayerPosition.LW, PlayerPosition.RW];
    default:
      return [];
  }
}

export function positionFitLevel(
  slotId: string,
  profilePositions: PlayerPosition[],
): PositionFitLevel {
  if (!profilePositions.length) return 'unknown';
  const preferred = slotToPlayerPositions(slotId);
  if (!preferred.length) return 'unknown';

  const primary = profilePositions[0];
  if (primary && preferred.includes(primary)) return 'ideal';

  for (let i = 1; i < profilePositions.length; i++) {
    const pos = profilePositions[i];
    if (pos && preferred.includes(pos)) return 'ok';
  }

  if (
    (slotId === 'LB' || slotId === 'RB') &&
    profilePositions.some((p) => WING_BACK_OK.has(p))
  ) {
    return 'ok';
  }

  for (const pos of profilePositions) {
    if (preferred.includes(pos)) return 'ok';
  }

  return 'mismatch';
}

export const POSITION_LABELS_PT: Record<PlayerPosition, string> = {
  [PlayerPosition.GK]: 'Goleiro',
  [PlayerPosition.CB]: 'Zagueiro',
  [PlayerPosition.LB]: 'Lateral esq.',
  [PlayerPosition.RB]: 'Lateral dir.',
  [PlayerPosition.CDM]: 'Volante',
  [PlayerPosition.CM]: 'Meia',
  [PlayerPosition.CAM]: 'Meia atac.',
  [PlayerPosition.LW]: 'Ponta esq.',
  [PlayerPosition.RW]: 'Ponta dir.',
  [PlayerPosition.ST]: 'Atacante',
};