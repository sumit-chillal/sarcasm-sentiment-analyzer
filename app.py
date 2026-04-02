from flask import Flask, request, jsonify
from flask_cors import CORS
import pickle
import re
import nltk
from nltk.sentiment.vader import SentimentIntensityAnalyzer
from nltk.tokenize import word_tokenize
from nltk.corpus import stopwords
from scipy.sparse import hstack, csr_matrix

nltk.download('stopwords', quiet=True)
nltk.download('punkt', quiet=True)
nltk.download('punkt_tab', quiet=True)
nltk.download('vader_lexicon', quiet=True)

app = Flask(__name__)
CORS(app)

# Load pipeline
with open("data/pipeline.pkl", "rb") as f:
    sarcasm_model, tfidf, sia = pickle.load(f)

stop_words = set(stopwords.words('english'))

# ── Helpers ────────────────────────────────────────────────
def clean_text(text):
    text = text.lower()
    text = re.sub(r"[^a-z\s]", "", text)
    tokens = word_tokenize(text)
    tokens = [t for t in tokens if t not in stop_words]
    return " ".join(tokens)

def extract_manual_features(text):
    original = str(text)
    return [
        original.count('!'),
        original.count('?'),
        sum(1 for c in original if c.isupper()) / (len(original) + 1),
        len(original.split()),
        original.count('"') + original.count("'")
    ]

def flip_sentiment(s):
    return "Negative" if s == "Positive" else "Positive" if s == "Negative" else "Neutral"

POSITIVE_WORDS = {"great","good","amazing","wonderful","fantastic","love","best",
                  "excellent","happy","joy","perfect","awesome","brilliant","superb"}
SARCASM_WORDS  = {"sure","yeah","right","obviously","clearly","totally","definitely",
                  "absolutely","really","wow","oh","well"}

def extract_explanation(text, is_sarcastic, raw_sentiment):
    words = text.lower().split()
    pos_found  = [w for w in words if w.strip("'!?,") in POSITIVE_WORDS]
    sarc_found = [w for w in words if w.strip("'!?,") in SARCASM_WORDS] if is_sarcastic else []

    if is_sarcastic:
        reasoning = (f"Positive word(s) detected ({', '.join(pos_found) if pos_found else 'tone'}) "
                     f"used sarcastically — sentiment inverted to reflect true meaning.")
    else:
        reasoning = f"No sarcasm detected. Sentiment reflects the literal meaning of the text."

    return {
        "positiveWords"   : pos_found if pos_found else [],
        "sarcasmTriggers" : sarc_found if sarc_found else (["tone", "context"] if is_sarcastic else []),
        "reasoning"       : reasoning
    }

# ── Route ──────────────────────────────────────────────────
@app.route("/analyze", methods=["POST"])
def analyze():
    data = request.get_json()
    text = data.get("text", "").strip()
    if not text:
        return jsonify({"error": "No text provided"}), 400

    cleaned     = clean_text(text)
    tfidf_feat  = tfidf.transform([cleaned])
    manual_feat = csr_matrix([extract_manual_features(text)])
    features    = hstack([tfidf_feat, manual_feat])

    is_sarcastic = bool(sarcasm_model.predict(features)[0])
    confidence   = round(float(sarcasm_model.predict_proba(features)[0][1]), 3)

    score = sia.polarity_scores(text)['compound']
    raw   = "Positive" if score >= 0.05 else "Negative" if score <= -0.05 else "Neutral"
    final = flip_sentiment(raw) if is_sarcastic else raw

    return jsonify({
        "sentiment"         : raw,
        "sarcasm"           : is_sarcastic,
        "confidence"        : confidence,
        "adjustedSentiment" : final,
        "explanation"       : extract_explanation(text, is_sarcastic, raw)
    })

@app.route("/metrics", methods=["GET"])
def metrics():
    return jsonify({
        "accuracy" : 0.80,
        "f1Score"  : 0.79,
        "confusionMatrix": {
            "labels": ["Not Sarcastic", "Sarcastic"],
            "values": [[2598, 398], [688, 1658]]
        },
        "sentimentDist": [
            {"name": "Neutral",  "value": 722},
            {"name": "Negative", "value": 693},
            {"name": "Positive", "value": 585}
        ]
    })

if __name__ == "__main__":
    app.run(debug=True, port=5000)