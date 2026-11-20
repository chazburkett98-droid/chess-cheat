# Verification record

Windows / Node 26.7.0. Updated after the trained recognition model was installed.

## Observed

- 27 automated tests pass, including actual ONNX inference with the installed weights and a real bundled Stockfish UCI search. No model or engine responses are mocked in these integration checks.
- The browser diagnostic runs the same local recognition adapter as the live screen flow. It compares recognized pieces against known FENs, checks legal continuations through real Stockfish, and checks safe rejection of unsupported artwork.
- Standard-piece fixtures cover starting position, midgame, Black-oriented endgame, castling, promotion, checkmate, and the live sequence e4 / e5. Tracking preserves turn and en passant metadata. The opponent-turn case suppresses recommendations.
- The older Unicode-font fixtures are not reliable inputs for this CNN. One initially produced a confident kingless position. The adapter now requires a plausible position as well as classifier confidence and rejects these unsafe reads.
- Trained model SHA-256 matches the installed npm package. Browser module/runtime assets load locally; no screenshot is uploaded.
- TypeScript, lint and production builds are checked separately. Generated third-party runtime files are excluded from project lint.

## Fixes verified during this review

- Explicit player-bottom orientation handles endgames whose pawn layout cannot establish orientation.
- Captured image bitmaps are closed after inference.
- Recognition errors reset the consecutive-stability count. Stale engine searches and pending loads are cancelled; recovery can request a fresh recommendation.
- Stop, crop and color changes discard stale confirmations and arrows. Confirmation is blocked while the observed board is moving.
- Recognition asset preparation works offline once dependencies are installed, using native browser modules rather than an external bundler executable.

## Reproduce

```powershell
npm run setup:recognition
npm run samples:recognition
npm test
npm run typecheck
npm run lint
npm run build
```

With `npm run dev`, open `/diagnostics` and click **Run recognition check**. It uses saved images, not screen-capture permission. This route is disabled in production.

## Still requires an interactive Windows check

- User-granted screen/window selection and the actual board theme being shared. Automated tests do not grant screen permission.
- Electron runtime, Python/native-engine integration and packaged installer execution, which remain unverified here.

These are functional checks on named fixtures, not a measured recognition accuracy benchmark or a guarantee for every piece theme. The app must refuse unclear frames and confirm unknown game-state metadata.
