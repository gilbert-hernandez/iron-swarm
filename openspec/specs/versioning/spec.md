# versioning Specification

## Purpose
Defines where Iron Swarm's version comes from, how it is shown to players, and how each version is recorded in the changelog.

## Requirements

### Requirement: Single version source
The version SHALL be defined only in `package.json` and shown on the title screen.

#### Scenario: Production build
- **WHEN** the production build of version 0.1.0 shows the title screen
- **THEN** a version label reads `v0.1.0`

#### Scenario: Development build
- **WHEN** the dev server shows the title screen
- **THEN** the label reads `v0.1.0-dev` followed by the short commit, or `v0.1.0-dev` alone when no commit is available

#### Scenario: Label stays out of the way
- **WHEN** the title screen's attract loop swaps between its panels
- **THEN** the version label stays in place in a screen corner and doesn't overlap the logo, panels or start prompt

### Requirement: Changelog section per version
`CHANGELOG.md` SHALL follow the Keep a Changelog format and SHALL have a dated section for every released version, naming the IS tickets it covers.

#### Scenario: First version
- **WHEN** a developer opens `CHANGELOG.md` at version 0.1.0
- **THEN** its newest dated section is 0.1.0 and lists the MVP (IS-1 to IS-18) and the move to npm, Vite and Phaser 4.2.1 (IS-35)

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
