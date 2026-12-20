import type { ContentPack } from '../types';
import { coreCowTypes } from './cows';
import { coreFields } from './fields';
import { coreStages } from './stages';

/** Built-in core 10-stage Flabby Cow content pack. */
export const corePack: ContentPack = {
  id: 'core-pack',
  name: 'Flabby Cow Core Pack',
  cowTypes: coreCowTypes,
  fields: coreFields,
  stages: coreStages,
};

export { coreCowTypes, standardCow } from './cows';
export { coreFields, classicPasture } from './fields';
export { coreStages } from './stages';
