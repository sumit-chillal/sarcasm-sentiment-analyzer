import re
import pickle
import nltk
from nltk.sentiment.vader import SentimentIntensityAnalyzer
from nltk.tokenize import word_tokenize
from nltk.corpus import stopwords
from scipy.sparse import hstack, csr_matrix

# ── Load pipeline ──────────────────────────────────────────
with open("data/pipeline.pkl", "rb") as f:
    sarcasm_model, tfidf, sia = pickle.load(f)

stop_words = set(stopwords.words('english'))

# ── Helper functions ───────────────────────────────────────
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
    return "negative" if s == "positive" else "positive" if s == "negative" else "neutral"

def analyze(text):
    cleaned      = clean_text(text)
    tfidf_feat   = tfidf.transform([cleaned])
    manual_feat  = csr_matrix([extract_manual_features(text)])
    features     = hstack([tfidf_feat, manual_feat])

    is_sarcastic = sarcasm_model.predict(features)[0]
    sarcasm_prob = sarcasm_model.predict_proba(features)[0][1]

    score = sia.polarity_scores(text)['compound']
    raw   = "positive" if score >= 0.05 else "negative" if score <= -0.05 else "neutral"
    final = flip_sentiment(raw) if is_sarcastic else raw

    return is_sarcastic, round(sarcasm_prob, 3), raw, final

# ── Emoji helpers ──────────────────────────────────────────
def sentiment_emoji(s):
    return "😊 positive" if s == "positive" else "😠 negative" if s == "negative" else "😐 neutral"

# ── Interactive loop ───────────────────────────────────────
print("=" * 60)
print("   Sarcasm-Aware Sentiment Analyzer")
print("   Type any headline. Type 'quit' to exit.")
print("=" * 60)

while True:
    text = input("\n Enter headline: ").strip()
    if text.lower() in ['quit', 'exit', 'q']:
        print("\n Goodbye! 👋")
        break
    if not text:
        continue

    is_sarcastic, prob, raw, final = analyze(text)

    print("\n" + "-" * 60)
    print(f"  Input      : {text}")
    print(f"  Sarcastic  : {'⚠ YES' if is_sarcastic else '✅ NO'} (confidence: {prob:.1%})")
    print(f"  Raw sent.  : {sentiment_emoji(raw)}")
    if is_sarcastic:
        print(f"  Adjusted   : {sentiment_emoji(final)}  ← flipped due to sarcasm!")
    else:
        print(f"  Final sent.: {sentiment_emoji(final)}")
    print("-" * 60)
