# ChessVision

Share a chessboard window, map its current position onto ChessVision, and highlight your next move. Screen pixels and engine analysis stay on your computer.

## The simple flow

1. Choose **White** or **Black**.
2. Click **Share screen** and grant permission for the board window.
3. Click **Recognize board**. The trained local model detects the board and its current pieces, including a midgame; no starting-board calibration is used.
4. Confirm whose turn it is and special-move rights once. A screenshot alone cannot establish those facts.
5. ChessVision keeps scanning, maps stable legal changes onto its own board, and highlights Stockfish’s recommendation when it is your turn. It waits during the opponent’s turn. Unclear frames remove the recommendation rather than showing a stale move.

If automatic detection misses the board, drag around it in the shared-screen preview and click Recognize board again. **Stop sharing** ends capture immediately. The app never plays moves on your behalf.

## One-time local setup

In a PowerShell terminal in this folder, using Node.js 22.18+:

```powershell
npm install
npm run setup:recognition
npm run dev
```

Open the printed localhost address directly in Chrome or Edge. The Ship Studio preview may block screen-sharing permission because it is embedded.

**Recognition assets are installed and verified in this workspace.** The real ONNX model has been checked against standard-piece board images, including a midgame, a flipped endgame, live moves and checkmate. Unsupported font artwork is refused. These are reproducible functional cases, not a universal recognition accuracy claim. For a fresh checkout, run the setup command once; it reuses installed dependencies without network access when available.

The setup command installs `@scoriiu/fenshot@0.1.5` and `onnxruntime-web@1.26.0`, then prepares the trained model, browser-native modules and WASM runtime under `public/recognition/`. No platform-specific bundler executable is required. This is a one-time dependency download, not an upload of your screenshots. After preparation, recognition and Stockfish run locally without cloud APIs. Ordinary `npm install` also prepares the local assets.

Choose the color displayed at the bottom of your shared board. This makes orientation explicit even in pawn-free endgames. Changing color, crop or capture source discards the old interpretation before reading again. The last board is marked as a last capture after sharing stops.

Recognition uses the [Fenshot trained ONNX pipeline](https://github.com/scoriiu/fenshot), under its MIT license. It supplies board detection and confidence checks; incompatible themes and uncertain reads are refused. We do not claim universal accuracy or measured benchmarks. The bundled Stockfish Lite engine uses its own GPLv3 license at `public/engine/COPYING.txt`.

## Desktop launch

```powershell
npm run setup:desktop
npm run desktop:dev
```

This downloads the Electron runtime once. Native runtime installation was blocked in this build environment, so browser localhost remains the verified launch path. The legacy Python/OpenCV service and Windows packaging source remain available; their setup is documented in [docs/LEGACY_SETUP.md](docs/LEGACY_SETUP.md). They are not required by the simplified browser recognition flow.

## Checks

```powershell
npm test
npm run typecheck
npm run lint
npm run build
```

See [TESTING.md](TESTING.md) for observed results and remaining native/inference checks. Screenshots cannot determine turn, castling history, en passant or skipped moves; initial confirmation and re-confirmation after ambiguous changes protect the legality of recommendations.

During development, `/diagnostics` runs the real browser model and Stockfish against saved fixtures without capturing a screen. It is unavailable in production. Regenerate the standard-piece inputs with `npm run samples:recognition`. Original Unicode samples remain for legacy tests and rejection checks. Cburnett artwork attribution and GPL source/license notices are included under `public/pieces/cburnett/`.
