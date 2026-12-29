import { describe, expect, it } from 'vitest';
import { coversFork } from './fork-names.mjs';

describe('coversFork', () => {
  it('matches a fork to itself, ignoring case and accents', () => {
    expect(coversFork('Glamsterdam', 'glamsterdam')).toBe(true);
    expect(coversFork('Bogotá', 'Bogota')).toBe(true);
  });

  it('matches Hegota to the forks it was split into, and not the reverse', () => {
    expect(coversFork('Hegota', 'Heze')).toBe(true);
    expect(coversFork('Hegotá', 'Bogota')).toBe(true);
    expect(coversFork('Hegota', 'Izar')).toBe(false);
    expect(coversFork('Heze', 'Hegota')).toBe(false);
  });
});
