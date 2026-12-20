import type { FieldDefinition } from '../types';

/** Classic grassy corral pasture with standard movement speed. */
export const classicPasture: FieldDefinition = {
  id: 'classic_pasture',
  backgroundSprite: 'pasture-bg',
  fenceSprite: 'fence-tile',
  speedMultiplier: 1,
};

export const coreFields: FieldDefinition[] = [classicPasture];
