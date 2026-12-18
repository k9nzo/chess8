# Project architecture
- Keep React Router page modules lazy-loaded except the landing page, so chess and tournament dependencies are loaded only when needed.
- Keep pure chess state restoration and move validation in src/lib/game-state.ts, so board interactions and regression tests use the same rules.
