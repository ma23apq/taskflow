import { describe, expect, it } from 'vitest';
import { timeAgo } from '../utils/time';

const now = new Date('2026-06-15T12:00:00Z').getTime();
const before = (s) => new Date(now - s * 1000);

describe('timeAgo', () => {
  it.each([
    [10, 'just now'],
    [90, '2 minutes ago'],
    [3 * 3600, '3 hours ago'],
    [86400, 'yesterday'],
    [3 * 86400, '3 days ago'],
    [14 * 86400, '2 weeks ago'],
    [400 * 86400, 'last year'],
  ])('%i seconds ago -> %s', (seconds, text) => {
    expect(timeAgo(before(seconds), now)).toBe(text);
  });
});
