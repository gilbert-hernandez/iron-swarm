# Spec Delta

## MODIFIED Requirements

### Requirement: Continuous integration
The repository SHALL contain a CI workflow that runs on every push and pull request, installs dependencies from the lockfile, runs `npm run check`, builds the game and then runs the browser tests (`npm run e2e`). The run SHALL fail if any step fails. When a run fails, the browser-test report and videos SHALL be kept as a downloadable artifact for 14 days.

#### Scenario: Passing push
- **WHEN** a commit that passes every check, builds cleanly and passes the browser tests is pushed
- **THEN** the CI run is marked successful

#### Scenario: Failing check
- **WHEN** a pushed commit has a lint, format, type or unit-test failure, or the build fails
- **THEN** the CI run is marked failed and its log shows which step failed

#### Scenario: Failing browser test
- **WHEN** a pushed commit makes a browser test fail
- **THEN** the CI run is marked failed, and the Playwright report and the test videos can be downloaded from the run for 14 days
