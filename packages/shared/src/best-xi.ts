import { TACTIC_433_SLOTS } from './tactics';

export const BEST_XI_SLOTS = TACTIC_433_SLOTS;

export type BestXiSlot = (typeof BEST_XI_SLOTS)[number];

export const BEST_XI_SLOT_LABELS: Record<BestXiSlot, string> = {
  GK: 'Goleiro',
  LB: 'Lateral esquerdo',
  LCB: 'Zagueiro esquerdo',
  RCB: 'Zagueiro direito',
  RB: 'Lateral direito',
  LCM: 'Volante esquerdo',
  CM: 'Meia central',
  RCM: 'Volante direito',
  LW: 'Ponta esquerda',
  ST: 'Atacante',
  RW: 'Ponta direita',
};

export function isBestXiSlot(slot: string): slot is BestXiSlot {
  return (BEST_XI_SLOTS as readonly string[]).includes(slot);
}

export function bestXiSlotLabel(slot: string): string {
  return BEST_XI_SLOT_LABELS[slot as BestXiSlot] ?? slot;
}
