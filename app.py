"""
app.py — Context-Aware, Explainable Sarcasm Detection System
Upgraded from original Sarcasm-Aware Sentiment Analyzer.

NEW features added (existing endpoints/fields untouched):
  1. sarcasm_score + sarcasm_intensity
  2. confidence score
  3. Enhanced explainability (positive_words, negative_words, sarcasm_triggers, reasoning)
  4. Multi-platform analysis  (twitter / news / reviews)
  5. /analyze-image endpoint  (OCR via pytesseract)
  6. Modular helper functions
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import pickle
import re
import nltk
from nltk.sentiment.vader import SentimentIntensityAnalyzer
from nltk.tokenize import word_tokenize
from nltk.corpus import stopwords
from scipy.sparse import hstack, csr_matrix

# OCR — only imported when /analyze-image is called (graceful fallback if missing)
try:
    import pytesseract
    from PIL import Image
    import io
    OCR_AVAILABLE = True
except ImportError:
    OCR_AVAILABLE = False

nltk.download('stopwords',   quiet=True)
nltk.download('punkt',       quiet=True)
nltk.download('punkt_tab',   quiet=True)
nltk.download('vader_lexicon', quiet=True)

app  = Flask(__name__)
CORS(app)

# ── Load pipeline ──────────────────────────────────────────
with open("data/pipeline.pkl", "rb") as f:
    sarcasm_model, tfidf, sia = pickle.load(f)

stop_words = set(stopwords.words('english'))

# ── Lexicons ───────────────────────────────────────────────
POSITIVE_WORDS = {
    "great","good","amazing","wonderful","fantastic","love","best",
    "excellent","happy","joy","perfect","awesome","brilliant","superb",
    "delightful","incredible","outstanding","terrific","fabulous","nice",
}
NEGATIVE_WORDS = {
    "bad","terrible","awful","horrible","worst","hate","poor","dreadful",
    "disgusting","pathetic","useless","disappointing","mediocre","rubbish",
    "appalling","dull","boring","lousy","atrocious","inferior",
}
# Words that commonly signal sarcasm when mixed with positive context
SARCASM_TRIGGER_WORDS = {
    "sure","yeah","right","obviously","clearly","totally","definitely",
    "absolutely","really","wow","oh","well","certainly","naturally",
    "of course","brilliant","genius","great","just","exactly","perfect",
    "wonderful","lovely","fantastic","love","best","awesome",
}

# ═══════════════════════════════════════════════════════════
# ── HELPER FUNCTIONS ───────────────────────────────────────
# ═══════════════════════════════════════════════════════════

def clean_text(text: str) -> str:
    """Lowercase, strip non-alpha, remove stopwords. (Unchanged from original.)"""
    text   = text.lower()
    text   = re.sub(r"[^a-z\s]", "", text)
    tokens = word_tokenize(text)
    tokens = [t for t in tokens if t not in stop_words]
    return " ".join(tokens)


def extract_manual_features(text: str) -> list:
    """5 handcrafted sarcasm-signal features. (Unchanged from original.)"""
    original = str(text)
    return [
        original.count('!'),
        original.count('?'),
        sum(1 for c in original if c.isupper()) / (len(original) + 1),
        len(original.split()),
        original.count('"') + original.count("'"),
    ]


def flip_sentiment(s: str) -> str:
    """Invert sentiment when sarcasm is detected. (Unchanged from original.)"""
    return "Negative" if s == "Positive" else "Positive" if s == "Negative" else "Neutral"


# ── NEW: Feature 1 ─────────────────────────────────────────
def compute_sarcasm_intensity(score: float) -> str:
    """
    Map raw sarcasm probability to a human-readable intensity label.
    0.00–0.33 → Low | 0.34–0.66 → Medium | 0.67–1.00 → High
    """
    if score <= 0.33:
        return "Low"
    elif score <= 0.66:
        return "Medium"
    else:
        return "High"


# ── NEW: Feature 4 ─────────────────────────────────────────
def adjust_for_platform(score: float, platform: str) -> float:
    """
    Scale sarcasm probability based on the source platform.
    Twitter amplifies sarcasm; formal news tones it down.
    """
    multipliers = {
        "twitter" : 1.2,
        "news"    : 0.8,
        "reviews" : 1.0,
    }
    adjusted = score * multipliers.get(platform, 1.0)
    return round(min(max(adjusted, 0.0), 1.0), 4)   # clamp [0, 1]


# ── NEW: Feature 3 ─────────────────────────────────────────
def generate_explanation(text: str, raw_sentiment: str, sarcasm_score: float) -> dict:
    """
    Build a structured, readable explanation:
    - positive_words / negative_words detected in text
    - sarcasm_triggers  (overlap words + contradiction signal)
    - reasoning         (human-readable summary)
    """
    words_raw  = re.sub(r"[^a-z\s]", "", text.lower()).split()

    pos_found  = [w for w in words_raw if w in POSITIVE_WORDS]
    neg_found  = [w for w in words_raw if w in NEGATIVE_WORDS]
    trig_found = [w for w in words_raw if w in SARCASM_TRIGGER_WORDS]

    # Contradiction = positive words present AND sentiment is negative (or vice-versa)
    has_contradiction = (
        (len(pos_found) > 0 and raw_sentiment == "Negative") or
        (len(neg_found) > 0 and raw_sentiment == "Positive")
    )
    if has_contradiction:
        trig_found = list(set(trig_found + ["contradiction"]))

    is_sarcastic = sarcasm_score >= 0.5

    # Dynamic reasoning text
    if not is_sarcastic:
        if raw_sentiment == "Positive":
            reasoning = "Positive words detected with no contextual contradiction found."
        elif raw_sentiment == "Negative":
            reasoning = "Negative tone detected. No sarcasm indicators present."
        else:
            reasoning = "Neutral tone detected. Sentiment reflects the literal meaning."
    else:
        if pos_found and has_contradiction:
            reasoning = (
                f"Positive word(s) ({', '.join(set(pos_found))}) used in a contradictory "
                f"context — indicating sarcasm. Sentiment inverted to reflect true meaning."
            )
        elif trig_found:
            reasoning = (
                f"Sarcasm trigger(s) detected ({', '.join(set(trig_found))}) alongside "
                f"{'positive' if pos_found else 'neutral'} language — likely sarcastic."
            )
        else:
            reasoning = (
                "Tone and phrasing suggest sarcasm based on contextual patterns. "
                "Sentiment adjusted accordingly."
            )

    return {
        "positive_words"   : list(set(pos_found)),
        "negative_words"   : list(set(neg_found)),
        "sarcasm_triggers" : list(set(trig_found)),
        "reasoning"        : reasoning,
        # Keep old keys for frontend backward-compatibility
        "positiveWords"    : list(set(pos_found)),
        "sarcasmTriggers"  : list(set(trig_found)),
    }


# ── NEW: Feature 5 ─────────────────────────────────────────
def extract_text_from_image(image_bytes: bytes) -> str:
    """
    Run OCR on uploaded image bytes using pytesseract.
    Returns cleaned extracted text string.
    """
    if not OCR_AVAILABLE:
        raise RuntimeError("pytesseract / Pillow not installed. Run: pip install pytesseract pillow")
    image = Image.open(io.BytesIO(image_bytes))
    raw   = pytesseract.image_to_string(image)
    # Basic cleanup: strip extra whitespace and non-printable chars
    cleaned = re.sub(r"[^\x20-\x7E\n]", "", raw)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


# ── NEW: Feature 6 — Core analysis function ────────────────
def analyze_text(text: str, platform: str = "reviews") -> dict:
    """
    Central analysis function. Used by both /analyze and /analyze-image.
    Returns the full enriched response dict.
    """
    # Build features
    cleaned     = clean_text(text)
    tfidf_feat  = tfidf.transform([cleaned])
    manual_feat = csr_matrix([extract_manual_features(text)])
    features    = hstack([tfidf_feat, manual_feat])

    # Sarcasm model
    is_sarcastic    = bool(sarcasm_model.predict(features)[0])
    raw_sarc_score  = float(sarcasm_model.predict_proba(features)[0][1])

    # Platform adjustment  (NEW)
    sarcasm_score     = adjust_for_platform(raw_sarc_score, platform)
    sarcasm_intensity = compute_sarcasm_intensity(sarcasm_score)

    # Re-evaluate binary sarcasm after platform adjustment
    is_sarcastic = sarcasm_score >= 0.5

    # VADER sentiment
    vader_score = sia.polarity_scores(text)['compound']
    raw_sent    = "Positive" if vader_score >= 0.05 else "Negative" if vader_score <= -0.05 else "Neutral"
    final_sent  = flip_sentiment(raw_sent) if is_sarcastic else raw_sent

    # Confidence = max probability across both signals  (NEW)
    sentiment_conf = max(
        abs(vader_score),          # VADER gives [-1, 1]; abs as proxy confidence
        0.5                        # floor so neutral isn't zero-confidence
    )
    confidence = round(max(sarcasm_score, min(sentiment_conf, 1.0)), 3)

    # Explanation  (UPGRADED)
    explanation = generate_explanation(text, raw_sent, sarcasm_score)

    return {
        # ── Original fields (unchanged) ──
        "sentiment"         : raw_sent,
        "sarcasm"           : is_sarcastic,
        "confidence"        : confidence,          # was raw prob; now enriched
        "adjustedSentiment" : final_sent,
        "explanation"       : explanation,
        # ── NEW fields ──
        "sarcasm_score"     : round(sarcasm_score, 3),
        "sarcasm_intensity" : sarcasm_intensity,
        "platform"          : platform,
    }


# ═══════════════════════════════════════════════════════════
# ── ENDPOINTS ──────────────────────────────────────────────
# ═══════════════════════════════════════════════════════════

@app.route("/analyze", methods=["POST"])
def analyze():
    """
    Existing endpoint — EXTENDED with new fields.
    Now accepts optional 'platform' field in JSON body.
    All original response fields preserved.
    """
    data     = request.get_json()
    text     = data.get("text", "").strip()
    platform = data.get("platform", "reviews").lower()

    if not text:
        return jsonify({"error": "No text provided"}), 400
    if platform not in ("twitter", "news", "reviews"):
        platform = "reviews"

    result = analyze_text(text, platform)
    return jsonify(result)


@app.route("/analyze-image", methods=["POST"])
def analyze_image():
    """
    NEW endpoint — accepts an image file via multipart/form-data.
    Extracts text via OCR then runs full analysis pipeline.

    Form fields:
        image    : image file (required)
        platform : twitter | news | reviews (optional, default reviews)
    """
    if "image" not in request.files:
        return jsonify({"error": "No image file provided. Use field name 'image'."}), 400

    platform    = request.form.get("platform", "reviews").lower()
    image_bytes = request.files["image"].read()

    try:
        extracted_text = extract_text_from_image(image_bytes)
    except RuntimeError as e:
        return jsonify({"error": str(e)}), 501     # 501 Not Implemented

    if not extracted_text:
        return jsonify({"error": "No text could be extracted from the image."}), 422

    analysis = analyze_text(extracted_text, platform)

    return jsonify({
        "extracted_text" : extracted_text,
        "analysis"       : analysis,
    })


@app.route("/metrics", methods=["GET"])
def metrics():
    """Original metrics endpoint — unchanged."""
    return jsonify({
        "accuracy" : 0.80,
        "f1Score"  : 0.79,
        "confusionMatrix": {
            "labels": ["Not Sarcastic", "Sarcastic"],
            "values": [[2598, 398], [688, 1658]],
        },
        "sentimentDist": [
            {"name": "Neutral",  "value": 722},
            {"name": "Negative", "value": 693},
            {"name": "Positive", "value": 585},
        ],
    })


if __name__ == "__main__":
    app.run(debug=True, port=5000)