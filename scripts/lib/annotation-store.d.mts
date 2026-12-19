type Item = Record<string, unknown>;
export class AnnotationStoreError extends Error { status: number; constructor(status: number, message: string); }
export function readAnnotations(file: string): Promise<Item[]>;
export function updateAnnotation(items: Item[], id: string, changes: Item): Item;
export function mutateAnnotations(file: string, change: (items: Item[]) => Item | undefined): Promise<{ annotation: Item | undefined; annotations: Item[] }>;
