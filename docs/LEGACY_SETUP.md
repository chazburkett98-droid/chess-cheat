# ChessVision

A local-first Windows chess study workspace. Share a screen/window, calibrate an 8×8 digital board, review the reconstructed position, and analyze with real Stockfish. No external board control or automatic moves.

## What works

- React/TypeScript dark workspace with screen selection, live preview, freeze/resume, stop, image upload and drag-to-calibrate regions.
- Editable 64-square board, either orientation, FEN import/export, legal PGN import and move history.
- **Bundled real Stockfish 19 Lite WebAssembly engine**, running offline in a worker via UCI. Three legal candidate lines, SAN, depth, White-relative evaluation, arrows and factual position-based explanations. Fast (0.5 s), Balanced (2 s), Deep (10 s). Lite uses a smaller evaluation network than the full native engine.
- Python service via private JSON-lines stdin/stdout: OpenCV digital board localization, optional local ONNX classification, strict python-chess validation, legal one-ply history tracking (including castling, promotion and en passant), native Stockfish UCI analysis.
- Explicit game-state confirmation when capture cannot recover turn, castling or en passant. Low-confidence squares are marked; automatic analysis requires stable repeated recognition and high confidence.
- Electron shell with an explicit monitor/window picker, isolated renderer, sandboxed preload and restricted IPC. Capture never starts on launch.

## Important limits

**No trained recognition weights are bundled.** Without a compatible local model, automatic piece recognition returns a clear error and does not guess pieces. Use the fully working manual editor, FEN or PGN instead. The model contract is in [models/README.md](models/README.md). This is an integration for externally supplied weights, not a claim of universal recognition accuracy.

Automatic localization targets square, axis-aligned digital boards. Perspective photographs, obstructed boards and unusual themes may require manual calibration or correction. Confidence is the lowest square’s uncalibrated softmax confidence, not an accuracy benchmark. Unknown/multi-move changes require user confirmation; the tracker never invents missing moves.

Python and native Stockfish are optional for manual study with the bundled WASM engine, but required for the requested Python/OpenCV pipeline. The UI reports their real availability. If Python exists but native Stockfish is absent, WASM remains available. Native Python validation rejects additional impossible positions before native analysis; the browser fallback uses explicit chess.js validation and legality checks.

## Windows setup

Install **Node.js 22.18+** (Node 24 LTS recommended for TypeScript test loading), **Python 3.11 or 3.12 x64**, and the Microsoft Visual C++ 2015–2022 x64 runtime if ONNX Runtime requires it. Use a regular PowerShell terminal in this directory.

```powershell
npm install
npm run setup:desktop
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

`npm install` copies the included Stockfish JS/WASM files to `public/engine`; no engine download is needed at runtime. `setup:desktop` downloads Electron’s Windows runtime. It requires network access during setup. Python dependencies also require network once, or a local wheelhouse.

Download native Windows Stockfish from **https://stockfishchess.org/download/**. Extract the build suitable for your CPU, and place its executable at `engines\stockfish.exe`. Alternatively configure its full path in Settings or set `STOCKFISH_PATH` before launch. Do not download an executable from an untrusted mirror.

```powershell
# Optional overrides (no paid APIs or cloud credentials)
$env:STOCKFISH_PATH = 'C:\Tools\Stockfish\stockfish.exe'
$env:CHESSVISION_MODEL = 'C:\Models\pieces.onnx'
# Optional alternative Python interpreter
$env:CHESSVISION_PYTHON = 'C:\Python312\python.exe'
```

Settings path overrides last for the current service session. Environment variables provide persistent launch configuration. Empty paths restore default engine detection/manual recognition.

## Launch

```powershell
npm run desktop:dev
```

The command starts Next.js on localhost:3000 and then Electron. To reuse an existing preview:

```powershell
$env:CHESSVISION_DEV_URL = 'http://localhost:3000'
npm run desktop:dev
```

Browser-only study:

```powershell
npm run dev
```

Open the printed localhost URL in Chrome or Edge. The Ship Studio preview is also supported for manual study and engine analysis; its iframe may deny screen sharing. For capture, launch Electron or open localhost directly in a supported browser.

## Workflow

### Live recognition without Python

Share a screen, crop just the 8×8 board, and show the **standard starting position** in your chosen board theme. Click **Learn starting board** and explicitly confirm the source really is the starting position. The app extracts local pixel templates for all twelve piece classes and empty squares. With the same theme, zoom and crop, continuous tracking reconstructs stable legal single moves on the app board and analyzes them with Stockfish. Templates remain in memory for this session. They are theme-specific image templates, not a pretrained universal classifier. If your game is already in the middle, first obtain a starting-board reference in the same theme or use an installed model; do not label a midgame as a starting board.

**Who moves next?** is visible directly above the position board. Choosing White or Black changes the actual FEN turn and clears outdated engine results. The board starts empty until pieces are reconstructed, explicitly imported, edited or loaded. Screen preview status and position source are shown separately so a manual or starting position cannot be mistaken for recognized screen content.

1. Click **Share screen**, choose a monitor/window in the permission picker. Audio is never requested. **Stop sharing** ends every capture track immediately. Stop does not erase an already frozen local frame.
2. Freeze a frame, click **Select board region**, drag from the board’s top left to bottom right in the preview. Select White/Black orientation. Image upload is available beside “No source selected.”
3. Click **Recognize board** with installed model weights. Without weights, use **Edit position**: choose a piece (× erases), then click squares. Or **Import position** to paste FEN/PGN.
4. Confirm whose turn it is, castling rights (`KQkq`, a subset, or `-`) and en passant (`e3`, `d6`, or `-`). A screenshot does not establish these facts. Halfmove/fullmove counters come from the imported FEN or confirmed setup.
5. Click **Analyze position**. Select candidates to view their move arrows and variations. Positive evaluations favor White, negative favor Black; `M…` is a White-relative engine mate score, not a promised win.
6. Continuous preview requires three consecutive identical recognized arrangements, confidence ≥0.9, and a unique legal move from the previous position before automatic analysis. Animations, ambiguous changes and low confidence do not get analyzed automatically. Pause cancels the current search and suspends tracking.

Screen orientation is explicitly chosen rather than guessed. A board flip also changes interpretation of the capture. Do not flip while tracking a source unless its actual orientation changes.

## Tests and fixtures

```powershell
npm run typecheck
npm run lint
npm test
npm run test:python
```

Node tests cover real Stockfish UCI analysis, legality of every returned continuation, strict fallback validation, special moves, PGN history, checkmate/stalemate, missing Python, capture permission failure and stopping tracks. Python tests cover python-chess validation, special-move tracking, missing weights/engine, malformed images and OpenCV localization of sample themes. Set `STOCKFISH_PATH` for the native engine integration test; otherwise that test is explicitly skipped.

Reproducible PNG and SVG fixtures and ground-truth FEN/orientation are in **public/samples/**: start, midgame, flipped endgame, castling, promotion and checkmate. Regenerate with `npm run samples`. Serve/view them at `/samples/starting.png`, etc. These fixtures are generated digital boards for reproducible functional tests, not a recognition benchmark or training dataset.

Additional Windows manual checks:
- Decline and cancel the source picker; verify no capture indicator or stream begins.
- Share a window, freeze, resize the board region, stop; verify Windows’ capture indicator ends immediately.
- Test your installed model on both orientations and your actual board theme; correct any suspect squares.
- Change positions during Deep search; verify old results never replace the new position.

### Verification in this build environment

TypeScript, lint, production build, Node tests and actual browser WASM analysis were run. Python was not present, so Python/OpenCV/native-engine tests could not run here. Downloading Python and Electron was blocked by the environment’s network policy. Native capture and Windows installer execution have **not** been verified. No recognition accuracy or performance benchmarks are claimed. See [TESTING.md](TESTING.md) for observed results.

## Windows installer

Create a self-contained Python service first; PyInstaller must run on Windows x64 for Windows output:

```powershell
npm run package:service
npm run package:win
```

`package:win` checks for the Python service, Electron runtime and bundled engine, builds the standalone React renderer and creates an NSIS installer in **release/**. The installer includes the PyInstaller service and supplied local engine/model resources. It does not require Python installed on the target machine when `backend-bin/chessvision-service.exe` has been built successfully.

The native Stockfish executable and model weights are not fetched automatically. Include your native engine at `engines/stockfish.exe` and model at a chosen path, or configure them after install. WASM analysis remains included. Test the installer on a clean Windows VM before distribution; the local build environment could not produce or run an installer.

Stockfish is GPLv3. Its bundled license is at **public/engine/COPYING.txt**. The exact JS/WASM package version and source repository are in **public/engine/manifest.json**. When distributing binaries, include corresponding source and applicable notices as required. Native Stockfish archives also contain their license/source details. No model license is implied by this project.

## Architecture and troubleshooting

`app/` and `lib/`: React workspace, capture and WASM UCI adapter. `desktop/`: Electron main/preloads and process bridge. `backend/`: Python RPC, python-chess, OpenCV/ONNX. Python never listens on a network port. Desktop requests use restricted IPC and stdio; browser preview requests use a same-origin Next route which forwards to private stdio. Packaged Next binds an ephemeral loopback port.

- **Python unavailable:** create `.venv` and install requirements; click Settings → Recheck service. The bridge retries on the next request. Set `CHESSVISION_PYTHON` if your interpreter lives elsewhere.
- **Electron missing:** run `npm run setup:desktop` with network access. Current Electron packages use this separate download step.
- **Engine unavailable:** verify the native executable exists and matches the CPU. Use the bundled WASM engine for manual study; run `npm run setup:engine` if assets are missing.
- **Model unavailable/incompatible:** use manual/FEN/PGN; configure an actual model following the exact contract. Wrong class order/preprocessing can produce confident wrong predictions; review your model’s validation results.
- **No board found:** crop to the actual square board without clocks, margins or coordinates; choose orientation explicitly.
- **Permission failure:** retry from Electron or a top-level localhost browser window; capture permissions cannot be granted automatically.
- **Logs:** development uses terminal stderr. Packaged Electron writes app/backend errors to `%APPDATA%\ChessVision\logs\app.log`. Screen pixels are not written to logs. Image bytes stay in memory unless the user saves them outside the app.
