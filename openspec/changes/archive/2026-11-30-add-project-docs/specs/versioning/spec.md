# Spec Delta

## ADDED Requirements

### Requirement: Changelog agreement
The newest dated version in `CHANGELOG.md` SHALL equal the `package.json` version, and a unit test SHALL check it.

#### Scenario: Forgotten changelog entry
- **WHEN** `package.json` is bumped without a matching dated CHANGELOG section
- **THEN** `npm test` fails and shows both versions

#### Scenario: Unreleased section ignored
- **WHEN** `CHANGELOG.md` has an `## [Unreleased]` section above the newest dated one
- **THEN** the check compares the newest dated section, not Unreleased

### Requirement: Version label is unit-tested
The version label formats SHALL be covered by unit tests, and a unit test SHALL check that the version injected into the build equals `package.json`.

#### Scenario: Label formats
- **WHEN** the unit tests format version 0.2.0 with commit `38aa0ce`
- **THEN** production gives `v0.2.0`, development gives `v0.2.0-dev (38aa0ce)`, and development with an empty or blank commit gives `v0.2.0-dev`

#### Scenario: Injected version
- **WHEN** the unit tests run
- **THEN** the build-time version constant equals the `version` in `package.json`, and the commit constant is a string
