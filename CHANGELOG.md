# Changelog

Notable changes to architect. Versions follow [semantic versioning](https://semver.org).

## 0.1.0 (2026-12-16)

The first release.

- **Plan tab in Herdr.** Shows `.architect/plan.md` as a set of D2 diagrams in your Herdr theme, with zoom and pan.
- **Review in place.** Answer decisions and comment on boxes, arrows, views, steps and decisions. One button sends the review to the agent's terminal.
- **Versions.** After a review, the tab marks what is new, changed or removed in the next version.
- **The `architect` command.** `init`, `check`, `render`, `open` and `guide`.
- **Plan checks.** Find diagrams that don't compile, crowded views, unlabelled arrows and broken step dependencies.
- **Agent guide and Claude Code skill.** `/architect` for Claude Code. Other agents can follow `architect guide`.
- **Install and uninstall scripts.** Both leave other tools' files alone, and uninstalling keeps your drafts unless you pass `--purge`.
- **A warning before a review goes to a terminal without an agent,** because a shell could run the text as commands.
