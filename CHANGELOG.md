# Changelog

## [0.3.0]

- Prefer an active-agent handoff at 70% by default, with a switch and percentage in Settings. Existing compaction policies remain available as fallback.
- Check live Context Tools access and scope, restrict continuation to the prompted model round, and suppress repeated attempts.

## [0.2.1]

- Resolve Global's ID and use Pi Roam 1.12.0's public session model picker API instead of the obsolete private catalog declaration.
- Show loading, unavailable, failure and empty states. Keep settings and native fallback unchanged.
- Exercise selection and independent reasoning in Chromium and run compatibility checks on Node 26.15.1 in GitHub Actions.

## [0.2.0]

### Added

- Custom compaction threshold: an optional switch that triggers compaction at the lower of a fixed token count and a percentage of the current main model's context window, without choosing a model for the threshold. Works alongside either compaction model mode and keeps Pi's native threshold policy when turned off.

## [0.1.1]

### Fixed

- Use the configured dedicated compaction model even when it is not one of the session's models currently in use (`api.models` only holds models in use, which made the plugin fall back to the main model).
- Include the reason in the `unavailable` warning when a dedicated model cannot be used.

## [0.1.0]

### Added

- A Pi Roam settings page for choosing native compaction behavior.
- Follow-main-model and dedicated-model modes.
- Automatic fallback to the active conversation model when the dedicated model is unavailable or fails.
- Manual, threshold, and overflow compaction filters.
- English and Simplified Chinese localization.
