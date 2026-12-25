# Contributing to LEXORA

Thank you for your interest in contributing to LEXORA!

## Getting Started

1. Fork the repository on GitHub and clone your fork:
   ```bash
   git clone https://github.com/YOUR-USERNAME/lexora.git
   cd lexora
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```

## Development Guidelines

- Keep everything **local-first** — do not introduce API keys, secrets, or backend dependencies for core reading/vault functionality.
- Preserve existing theme tokens (`#0B0F19` background, `#182235` cards, `#38BDF8` accent, `#263449` borders) and ensure keyboard focus rings and `aria-label` attributes remain intact.
- Keep `streakService.ts` rules pure and deterministic (no direct `Date.now()` calls inside rule functions).
- Add or update Vitest unit tests when changing streak, validation, or parsing logic.

## Checks Before Opening a Pull Request

Run all checks and ensure they pass with zero warnings or errors:

```bash
npm test
npm run lint
npm run build
```

## Submitting Changes

1. Create a descriptive branch from `main` (or `master`):
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. Commit clear, focused changes and push to your fork.
3. Open a pull request describing what changed and how it was verified.
