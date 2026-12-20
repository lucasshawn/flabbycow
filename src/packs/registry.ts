import type {
  ContentPack,
  CowTypeDefinition,
  FieldDefinition,
  StageDefinition,
} from './types';

/** Central registry for loading and querying cow types, fields, and stages from content packs. */
export class PackRegistry {
  private readonly cowTypes = new Map<string, CowTypeDefinition>();
  private readonly fields = new Map<string, FieldDefinition>();
  private readonly stages = new Map<number, StageDefinition>();

  /** Registers all cow types, fields, and stages from a content pack. */
  registerPack(pack: ContentPack): void {
    for (const cowType of pack.cowTypes) {
      this.cowTypes.set(cowType.id, cowType);
    }
    for (const field of pack.fields) {
      this.fields.set(field.id, field);
    }
    for (const stage of pack.stages) {
      this.stages.set(stage.id, stage);
    }
  }

  /** Looks up a cow type definition by ID. */
  getCowType(id: string): CowTypeDefinition | undefined {
    return this.cowTypes.get(id);
  }

  /** Looks up a field definition by ID. */
  getField(id: string): FieldDefinition | undefined {
    return this.fields.get(id);
  }

  /** Looks up a stage definition by numeric ID. */
  getStage(id: number): StageDefinition | undefined {
    return this.stages.get(id);
  }

  /** Returns all registered stages sorted in ascending order by stage ID. */
  getAllStages(): StageDefinition[] {
    return Array.from(this.stages.values()).sort((a, b) => a.id - b.id);
  }
}
