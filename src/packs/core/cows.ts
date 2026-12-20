import type { CowTypeDefinition } from '../types';

/** Standard pasture cow required to clear each stage. */
export const standardCow: CowTypeDefinition = {
  id: 'standard',
  spriteKey: 'cow-standard',
  isRequiredToClear: true,
  onTap: () => 'collect',
};

export const coreCowTypes: CowTypeDefinition[] = [standardCow];
