import { describe, expect, it } from 'vitest';
import { audioType, isBase64, MAX_AUDIO_CHARS, readCoords, roundCoord, toCoord, validCoords } from './validate.ts';

describe('toCoord', () => {
  it.each([
    [5, 5],
    [-12.5, -12.5],
    [0, 0],
    ['28.6', 28.6],
    [' 7 ', 7],
    ['0', 0],
  ])('reads %j as %d', (value, expected) => {
    expect(toCoord(value)).toBe(expected);
  });

  it.each([[null], [undefined], [''], ['   '], ['abc'], [true], [false], [[]], [[5]], [{}], ['1,5']])(
    'reads %j as not a number, never as 0',
    (value) => {
      expect(toCoord(value)).toBeNaN();
    },
  );
});

describe('readCoords', () => {
  it('returns both numbers for a valid pair, including the equator and the date line', () => {
    expect(readCoords(0, 0)).toEqual({ lat: 0, lon: 0 });
    expect(readCoords('90', '-180')).toEqual({ lat: 90, lon: -180 });
  });

  it.each([
    [null, null],
    ['', ''],
    [91, 0],
    [0, 181],
    [Infinity, 0],
    [NaN, 0],
    [10, undefined],
    [undefined, 10],
  ])('rejects (%j, %j)', (lat, lon) => {
    expect(readCoords(lat, lon)).toBeNull();
  });
});

describe('coordinate range edges', () => {
  it.each([
    [90, 0, true],
    [-90, 0, true],
    [90.0001, 0, false],
    [-90.0001, 0, false],
    [0, 180, true],
    [0, -180, true],
    [0, 180.0001, false],
    [0, -180.0001, false],
    [0, 0, true],
  ])('(%s, %s) is valid: %s', (lat, lon, valid) => {
    expect(validCoords(lat, lon)).toBe(valid);
    expect(readCoords(lat, lon) !== null).toBe(valid);
  });
});

describe('audio checks', () => {
  it.each([
    ['audio/webm', 'audio/webm'],
    ['audio/webm;codecs=opus', 'audio/webm'],
    [' AUDIO/MP4 ', 'audio/mp4'],
    ['audio/ogg', 'audio/ogg'],
    ['audio/wav', 'audio/wav'],
    ['audio/mpeg', 'audio/mpeg'],
    ['audio/x-m4a', 'audio/x-m4a'],
    ['audio/aac', 'audio/aac'],
    [undefined, 'audio/webm'],
    [null, 'audio/webm'],
  ])('reads the type %j as %s', (raw, expected) => {
    expect(audioType(raw)).toBe(expected);
  });

  it.each([['text/html'], ['video/webm'], ['audio/flac'], ['']])('refuses the type %j', (raw) => {
    expect(audioType(raw)).toBeNull();
  });

  it('allows exactly 400,000 base64 characters', () => {
    expect(MAX_AUDIO_CHARS).toBe(400_000);
  });

  it.each([
    ['QUJD', true],
    ['QUI=', true],
    ['QQ==', true],
    ['QUJD=', true],
    ['', false],
    ['QU JD', false],
    ['QUJD===', false],
    ['QU=JD', false],
    ['abc$', false],
  ])('%j is base64: %s', (text, ok) => {
    expect(isBase64(text)).toBe(ok);
  });
});

describe('roundCoord', () => {
  it('rounds to two decimals, about 1 km', () => {
    expect(roundCoord(35.12345)).toBe(35.12);
    expect(roundCoord(-45.6789)).toBe(-45.68);
  });
});
