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

/**
 * The body of a CHANGELOG section (`## [x.y.z] - date`) without its heading, or null if missing.
 * Stops at the next `## ` heading or at the link reference definitions at the end of the file.
 * Used for the GitHub release notes (IS-43).
 * @param {string} markdown the CHANGELOG.md contents
 * @param {string} version e.g. "0.2.0"
 * @returns {string | null}
 */
export function changelogSection(markdown, version) {
  const lines = markdown.split(/\r?\n/);
  const heading = new RegExp(`^## \\[${version.replace(/\./g, '\\.')}\\](\\s|$)`);
  const start = lines.findIndex((line) => heading.test(line));
  if (start === -1) return null;
  const body = [];
  for (const line of lines.slice(start + 1)) {
    if (/^## /.test(line) || /^\[[^\]]+\]:\s/.test(line)) break;
    body.push(line);
  }
  return body.join('\n').trim();
}
