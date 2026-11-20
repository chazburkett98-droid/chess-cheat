No trained model weights are included or claimed.

Optional contract: float32 NCHW RGB tiles [N,3,64,64], scaled 0–1, no other normalization. Output raw logits [N,13]. Batch may be dynamic or fixed to 1.

Classes in exact order: empty, P, N, B, R, Q, K, p, n, b, r, q, k (uppercase White).

Set CHESSVISION_MODEL or select the local file in Settings. A model with different preprocessing or class order must be adapted or re-exported before use. Reported softmax confidence is uncalibrated; it is not a measured accuracy estimate.

Fallback is manual board editing / FEN / PGN. The app never substitutes guessed pieces for absent model weights.
