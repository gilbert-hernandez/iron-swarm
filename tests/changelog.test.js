import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { changelogSection, newestChangelogVersion } from '../scripts/changelog.js';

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

describe('changelogSection', () => {
  const changelog = [
    '# Changelog',
    '',
    '## [Unreleased]',
    '',
    '- Not yet',
    '',
    '## [0.1.10] - 2026-12-01',
    '',
    '### Added',
    '',
    '- Release workflow',
    '',
    '## [0.1.1] - 2026-11-29',
    '',
    '- Lives',
    '',
    '[0.1.1]: https://example.com/v0.1.1',
  ].join('\n');

  it('reads a middle section without its heading', () => {
    expect(changelogSection(changelog, '0.1.10')).toBe('### Added\n\n- Release workflow');
  });

  it('stops the last section at the link references', () => {
    expect(changelogSection(changelog, '0.1.1')).toBe('- Lives');
  });

  it('leaves Unreleased out of the newest section', () => {
    expect(changelogSection(changelog, '0.1.10')).not.toContain('Not yet');
  });

  it('does not match a prefix of another version or a missing one', () => {
    expect(changelogSection('## [0.1.10] - 2026-12-01\n\n- x', '0.1.1')).toBeNull();
    expect(changelogSection(changelog, '0.2.0')).toBeNull();
  });

  it('reads CRLF files', () => {
    expect(changelogSection(changelog.replace(/\n/g, '\r\n'), '0.1.1')).toBe('- Lives');
  });

  it('reads the real CHANGELOG for the package.json version', () => {
    expect(changelogSection(read('CHANGELOG.md'), JSON.parse(read('package.json')).version)).toBeTruthy();
  });
});
