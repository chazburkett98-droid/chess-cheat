"""Digital board localization and optional explicit-contract ONNX classification."""
import base64
import os
import cv2
import numpy as np

CLASSES = ['empty', 'P', 'N', 'B', 'R', 'Q', 'K', 'p', 'n', 'b', 'r', 'q', 'k']

def decode_image(data):
    if not isinstance(data, str) or len(data) > 24000000:
        raise ValueError('Image must be a PNG/JPEG/WebP data URL smaller than 18 MB.')
    raw = base64.b64decode(data.split(',', 1)[-1], validate=True)
    image = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
    if image is None or min(image.shape[:2]) < 80 or max(image.shape[:2]) > 12000:
        raise ValueError('Image is unreadable or dimensions are outside 80–12000 pixels.')
    return image

def crop_region(image, region):
    h, w = image.shape[:2]
    if not region:
        return image, [0, 0, w, h]
    x, y, rw, rh = [float(region[k]) for k in ('x', 'y', 'w', 'h')]
    if not (0 <= x < 100 and 0 <= y < 100 and rw > 0 and rh > 0 and x + rw <= 100.01 and y + rh <= 100.01):
        raise ValueError('Invalid calibration region.')
    x, y, rw, rh = int(x*w/100), int(y*h/100), int(rw*w/100), int(rh*h/100)
    if min(rw, rh) < 80:
        raise ValueError('Board region is too small. Use at least 80 × 80 pixels.')
    return image[y:y+rh, x:x+rw], [x, y, rw, rh]

def checker_score(image):
    """Score background corners instead of piece centers."""
    small = cv2.resize(image, (256, 256))
    values = []
    for r in range(8):
        for c in range(8):
            tile = small[r*32:(r+1)*32, c*32:(c+1)*32]
            samples = np.concatenate([tile[3:7, 3:7].reshape(-1, 3), tile[3:7, 25:29].reshape(-1, 3), tile[25:29, 3:7].reshape(-1, 3)])
            values.append(np.median(samples, axis=0))
    values = np.asarray(values)
    parity = np.array([(r+c) % 2 for r in range(8) for c in range(8)])
    means = [np.median(values[parity == p], axis=0) for p in (0, 1)]
    contrast = np.linalg.norm(means[0]-means[1])
    spread = np.mean([np.linalg.norm(values[i]-means[parity[i]]) for i in range(64)])
    return float(contrast / (spread + 8))

def locate_board(image):
    """Axis-aligned digital boards. Refuse ambiguous detection; no invented region."""
    h, w = image.shape[:2]
    scale = min(1., 1200/max(h, w))
    work = cv2.resize(image, None, fx=scale, fy=scale)
    gray = cv2.cvtColor(work, cv2.COLOR_BGR2GRAY)
    edges = cv2.Canny(gray, 35, 120)
    edges = cv2.morphologyEx(edges, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    contours, _ = cv2.findContours(edges, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
    candidates = []
    if .94 < w/h < 1.06:
        candidates.append((0, 0, w, h))
    for contour in contours:
        x, y, bw, bh = cv2.boundingRect(contour)
        if min(bw, bh) < 100*scale or not .94 < bw/bh < 1.06:
            continue
        candidates.append(tuple(round(v/scale) for v in (x, y, bw, bh)))
    ranked = []
    for x, y, bw, bh in candidates:
        crop = image[y:y+bh, x:x+bw]
        if crop.size:
            ranked.append((checker_score(crop), bw*bh, (x, y, bw, bh)))
    ranked.sort(reverse=True)
    if not ranked or ranked[0][0] < 2.0:
        raise ValueError('No reliable 8×8 board found. Select the board region manually.')
    _, _, (x, y, bw, bh) = ranked[0]
    return image[y:y+bh, x:x+bw], [x, y, bw, bh]

def board_placement(symbols):
    rows = []
    for r in range(8):
        row, empty = '', 0
        for symbol in symbols[r*8:r*8+8]:
            if not symbol:
                empty += 1
            else:
                if empty:
                    row += str(empty)
                row += symbol
                empty = 0
        rows.append(row + (str(empty) if empty else ''))
    return '/'.join(rows)

class Recognizer:
    def __init__(self, model_path=''):
        self.model_path = model_path
        self.session = None

    def recognize(self, data, region=None, orientation='white'):
        image = decode_image(data)
        image, box = crop_region(image, region)
        if region is None or (region.get('w') == 100 and region.get('h') == 100):
            image, detected = locate_board(image)
            box = [box[0]+detected[0], box[1]+detected[1], detected[2], detected[3]]
        elif not .92 < image.shape[1]/image.shape[0] < 1.08:
            raise ValueError('The selected board must be square. Adjust your calibration.')
        if not self.model_path or not os.path.isfile(self.model_path):
            raise ValueError('Board region located, but no trained piece model is installed. Use Edit position or import FEN/PGN. Configure a compatible pieces.onnx in Settings; see README. No pieces were guessed.')
        if self.session is None:
            import onnxruntime as ort
            self.session = ort.InferenceSession(self.model_path, providers=['CPUExecutionProvider'])
        input_meta = self.session.get_inputs()[0]
        if input_meta.shape != ['batch', 3, 64, 64] and (len(input_meta.shape) != 4 or input_meta.shape[1:] != [3, 64, 64]):
            raise ValueError('Model must accept float32 NCHW RGB 64×64 tiles. See README.')
        grid = cv2.resize(image, (512, 512))
        tiles = np.asarray([cv2.cvtColor(grid[r*64:(r+1)*64, c*64:(c+1)*64], cv2.COLOR_BGR2RGB).transpose(2, 0, 1)/255. for r in range(8) for c in range(8)], dtype=np.float32)
        batch_size = input_meta.shape[0]
        if isinstance(batch_size, int) and batch_size == 1:
            outputs = np.concatenate([self.session.run(None, {input_meta.name:tile[None]})[0] for tile in tiles])
        else:
            outputs = self.session.run(None, {input_meta.name:tiles})[0]
        if outputs.shape != (64, 13) or not np.all(np.isfinite(outputs)):
            raise ValueError('Model must output finite logits [N,13] in documented class order.')
        logits = outputs-outputs.max(axis=1, keepdims=True)
        probabilities = np.exp(logits)/np.exp(logits).sum(axis=1, keepdims=True)
        confidence = probabilities.max(axis=1)
        symbols = [CLASSES[i] if i else '' for i in probabilities.argmax(axis=1)]
        if orientation == 'black':
            symbols.reverse()
            confidence = confidence[::-1]
        elif orientation != 'white':
            raise ValueError('Select White or Black orientation.')
        warnings = []
        if confidence.min() < .8:
            warnings.append('Low-confidence squares need manual review before analysis.')
        return {'placement':board_placement(symbols), 'confidence':float(confidence.min()), 'confidences':confidence.tolist(), 'region':box, 'method':'ONNX CPU classifier', 'warnings':warnings}
