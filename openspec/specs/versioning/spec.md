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
