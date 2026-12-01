// Reads CHANGELOG.md. Pure and Phaser-free, so the unit tests and the release script (IS-43) can share it.

/**
 * The newest dated version in a Keep a Changelog file: the first `## [x.y.z] - YYYY-MM-DD` heading.
 * `## [Unreleased]` and other undated headings are skipped.
 * @param {string} text the CHANGELOG.md contents
 * @returns {string | null} e.g. "0.1.5", or null when there is no dated section
 */
export function newestChangelogVersion(text) {
  return text.match(/^## \[(\d+\.\d+\.\d+)\] - \d{4}-\d{2}-\d{2}$/m)?.[1] ?? null;
}
