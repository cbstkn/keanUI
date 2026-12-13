import { Pipe, type PipeTransform } from '@angular/core';
import { formatReference, type KnownPerson, type ReferenceLabel } from '@keanui/ui-core';

export { isUuid, type KnownPerson } from '@keanui/ui-core';

const labels: Readonly<Record<ReferenceLabel, () => string>> = {
  'keanu.format.missing': () => $localize`:@@keanu.format.missing:n/a`,
  'keanu.format.unnamedUser': () => $localize`:@@keanu.format.unnamedUser:A user`,
  'keanu.format.unavailableName': () => $localize`:@@keanu.format.unavailableName:Name not available`,
};

/**
 * A reference as a reader can take it: the name of the person it knows, a readable
 * reference as it is, and never a bare internal identifier (a UUID): "A user" when it
 * is someone else, "Name not available" otherwise. Keep the original value for links,
 * actions and what support copies.
 */
export function displayReference(value: string | null | undefined, person?: KnownPerson | null): string {
  return formatReference(value, person, (id) => labels[id]());
}

/** `{{ value | keanuReference: person }}`: see `displayReference`. */
@Pipe({ name: 'keanuReference' })
export class KeanuReferencePipe implements PipeTransform {
  transform(value: string | null | undefined, person?: KnownPerson | null): string {
    return displayReference(value, person);
  }
}
