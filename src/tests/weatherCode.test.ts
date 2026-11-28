import { describe, expect, it } from 'vitest';
import { describeWeather } from '../utils/weatherCode';

describe('describeWeather', () => {
  it('maps fog, rain, snow and storms', () => {
    expect(describeWeather(45).kind).toBe('fog');
    expect(describeWeather(61)).toEqual({ label: 'Light rain', kind: 'rain' });
    expect(describeWeather(73).kind).toBe('snow');
    expect(describeWeather(95).kind).toBe('storm');
  });
  it('falls back to cloudy for unknown or missing codes', () => {
    expect(describeWeather(1234).kind).toBe('cloud');
    expect(describeWeather(null).label).toBe('Cloudy');
  });
});