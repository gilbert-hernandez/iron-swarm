import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { newestChangelogVersion } from '../scripts/changelog.js';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

it('the newest dated CHANGELOG version equals package.json', () => {
  const newest = newestChangelogVersion(read('CHANGELOG.md'));
  expect(newest, 'newest CHANGELOG.md version vs package.json').toBe(JSON.parse(read('package.json')).version);
});

describe('newestChangelogVersion', () => {
  it('takes the first dated section', () => {
    expect(newestChangelogVersion('# Changelog\n\n## [0.2.0] - 2026-12-01\n\n## [0.1.0] - 2026-11-29\n')).toBe('0.2.0');
  });

  it('skips Unreleased', () => {
    expect(newestChangelogVersion('## [Unreleased]\n\n- wip\n\n## [0.1.4] - 2026-11-30\n')).toBe('0.1.4');
  });

  it('is null without a dated section', () => {
    expect(newestChangelogVersion('# Changelog\n\n## [Unreleased]\n')).toBeNull();
  });
});
