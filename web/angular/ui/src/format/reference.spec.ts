import * as core from '@keanui/ui-core';

import { displayReference, isUuid, KeanuReferencePipe } from './reference';

const id = '3f2b8c1e-9a4d-4f6b-8e2a-1c5d7e9f0a3b';

it('uses the framework-free UUID recognizer', () => {
  expect(core).toHaveProperty('isUuid', isUuid);
});

describe('isUuid', () => {
  it('recognises a UUID in either case, and nothing else', () => {
    expect(isUuid(id)).toBe(true);
    expect(isUuid(id.toUpperCase())).toBe(true);
    expect(isUuid('not-a-uuid')).toBe(false);
    expect(isUuid(id + '0')).toBe(false);
  });
});

describe('displayReference', () => {
  it('shows the name of the person it knows', () => {
    expect(displayReference(id, { id, name: 'Sample User' })).toBe('Sample User');
  });

  it('shows a readable reference as it is', () => {
    expect(displayReference('ORD-2026-0042')).toBe('ORD-2026-0042');
  });

  it('never shows a bare internal identifier', () => {
    expect(displayReference(id)).toBe('Name not available');
    expect(displayReference(id, { id: 'another', name: 'Sample User' })).toBe('A user');
  });

  it('says that a missing reference is not available', () => {
    expect(displayReference(null)).toBe('n/a');
    expect(displayReference(undefined)).toBe('n/a');
  });

  it('is also a pipe', () => {
    expect(new KeanuReferencePipe().transform(id, { id, name: 'Sample User' })).toBe('Sample User');
  });
});
