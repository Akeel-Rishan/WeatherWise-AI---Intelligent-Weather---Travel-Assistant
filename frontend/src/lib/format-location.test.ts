import { describe, expect, it } from 'vitest';

import {
  formatCoordinates,
  formatPopulation,
  getCountryFlagEmoji,
  looksLikeCoordinates,
  secondaryLabel,
} from './format-location';

describe('location formatting', () => {
  it('creates flags from country codes and handles invalid or missing values', () => {
    expect(getCountryFlagEmoji('LK')).toBe('🇱🇰');
    expect(getCountryFlagEmoji('gb')).toBe('🇬🇧');
    for (const invalid of [null, undefined, 'GB\n', 'L1', 'LKA'])
      expect(getCountryFlagEmoji(invalid)).toBeNull();
  });

  it('formats hemispheres and recognizes permissive coordinate searches', () => {
    expect(formatCoordinates(6.9271, 79.8612)).toBe('6.9271°N, 79.8612°E');
    expect(formatCoordinates(-36.84847, -0.1278)).toBe('36.8485°S, 0.1278°W');
    expect(looksLikeCoordinates(' -6.9°S 79.86 E ')).toBe(true);
    expect(looksLikeCoordinates('95, 200')).toBe(true);
    expect(looksLikeCoordinates('00100')).toBe(false);
  });

  it('deduplicates location labels and formats population compactly', () => {
    expect(secondaryLabel({ admin1: 'Western Province', country: 'Sri Lanka' })).toBe(
      'Western Province, Sri Lanka',
    );
    expect(secondaryLabel({ admin1: ' Singapore ', country: 'singapore' })).toBe('Singapore');
    expect(secondaryLabel({ admin1: null, country: 'Canada' })).toBe('Canada');
    expect(secondaryLabel({ admin1: ' ', country: null })).toBe('');
    expect(formatPopulation(1_200_000)).toBe('1.2M');
    expect(formatPopulation(340_000)).toBe('340K');
    expect(formatPopulation(null)).toBeNull();
  });
});
