# Contributing to TaskFlow

Thanks for your interest! Contributions of all sizes are welcome.

## Getting started

1. Fork the repo and create a branch: `git checkout -b feature/my-change`
2. Follow the **Local development** steps in the [README](README.md).
3. Make your change, and add or update tests in `server/tests/` for API changes.
4. Run `npm test` in `server/` and `npm run build` in `client/`.
5. Open a pull request describing what changed and why.

## Guidelines

- Keep pull requests focused on one change.
- Use clear commit messages, e.g. `feat: add due-date reminders`, `fix: task order after move`.
- Validate all request input with zod schemas in `server/src/utils/validators.js`.
- Be kind and constructive in reviews and issues.

## Good first issues

Look for issues labelled `good first issue`, or pick something from the roadmap in the README.
