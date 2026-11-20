# ChessVision

Local chess study, from screen to insight.

## Product
- A Windows Electron app with a React study workspace, Python/OpenCV recognition, python-chess validation, and local Stockfish analysis.
- Main page: screen capture, calibration, editable board, engine candidates and game history.
- Training, puzzles and post-game analysis; never controls external boards.

## Visual language
- Deep charcoal workspace, moss green board, mint green actions, warm ivory pieces.
- Quiet typography, thin dividers, rounded panels and compact technical details.

## Build stages
1. Explicit screen selection, preview, freeze and stop.
2. Region calibration and board reconstruction.
3. Optional ONNX classifier and honest manual fallback.
4. Legal state validation and history.
5. Real Stockfish analysis.
6. Tests, documentation and Windows packaging.

## Recent changes
- 2026-11-19: Real browser recognition → legal tracking → Stockfish checks passed 10/10 named cases; all 27 automated tests and production build pass. Installed model assets are operational. Replaced ambiguous Unicode board glyphs with attributed standard vector pieces and made the shared-board bottom-side assumption explicit. Interactive screen permission and the user's actual theme still require a user-granted capture.
- 2026-11-19: Verified installed trained weights with real ONNX inference. Fixed invalid kingless reads, explicit bottom-side orientation (including endgames), bitmap cleanup, stable-read resets after errors, and stale confirmations after stop/crop/color changes. Recognition setup now runs offline when dependencies are present and prepares browser-native modules without a platform-specific bundler. Added real-model and browser fixture checks; unsupported Unicode artwork is refused rather than passed as a recognized position.
- 2026-11-19: Verified the simplified screen on desktop and mobile; 26 automated checks pass, including cancellation of obsolete searches. The page shows the exact recognition setup command before capture so missing model assets cannot be mistaken for working image recognition.
- 2026-11-19: Replaced the complex study dashboard with two views: shared screen and recognized board. Main controls are Share screen, White/Black, Recognize board and Stop. Recognition now targets the actual midgame using the Fenshot trained ONNX browser pipeline, followed by stable legal-move tracking and a single Stockfish arrow for the selected player. First-position turn and special rights are confirmed once; unrelated changes ask again. The trained model/runtime download was blocked in this environment; `npm run setup:recognition` must run with network access before this recognition path can operate. Starting-board calibration and other study controls were removed from the main UI.
- 2026-11-19: Removed the unsolicited example position. The board stays empty and analysis is disabled until a position is reconstructed or explicitly loaded. Source status is always visible above the board.
- 2026-11-19: Added visible White/Black-to-move buttons, explicit screen-versus-manual position status, automatic capture tracking after sharing, and locally learned piece-theme recognition from an explicitly confirmed starting-board crop. This works without Python for the calibrated theme; an arbitrary midgame still needs known templates or a trained model.
- 2026-11-18: Implemented the complete three-panel study workspace, explicit capture controls, calibration, editable board, FEN/PGN import, optional Python/OpenCV/ONNX service and native Stockfish integration.
- 2026-11-18: Added bundled real Stockfish 19 Lite WASM so manual study works without Python; candidate arrows, legal variations, factual explanations and cancellation are connected to actual engine output.
- 2026-11-18: Added reproducible sample board images, automated tests, Windows packaging scripts and setup documentation. Python and Electron runtime downloads are unavailable in this build environment; native recognition/capture/installer tests remain unverified.
- 2026-11-18: Created the ChessVision project foundation from the supplied product brief.
