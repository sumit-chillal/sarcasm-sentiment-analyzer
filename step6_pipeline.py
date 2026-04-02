import pandas as pd
import pickle
import nltk
from nltk.sentiment.vader import SentimentIntensityAnalyzer
from sklearn.feature_extraction.text import TfidfVectorizer
from scipy.sparse import hstack, csr_matrix
import re
from nltk.tokenize import word_tokenize
from nltk.corpus import stopwords

# ── Load models ────────────────────────────────────────────
with open("data/sarcasm_model.pkl", "rb") as f:
    sarcasm_model, _, _ = pickle.load(f)

with open("data/features.pkl", "rb") as f:
    _, _, tfidf = pickle.load(f)

sia = SentimentIntensityAnalyzer()
stop_words = set(stopwords.words('english'))

# ── Preprocessing (same as step 2) ────────────────────────
def clean_text(text):
    text = text.lower()
    text = re.sub(r"[^a-z\s]", "", text)
    tokens = word_tokenize(text)
    tokens = [t for t in tokens if t not in stop_words]
    return " ".join(tokens)

# ── Manual features (same as step 3) ──────────────────────
def extract_manual_features(text):
    original = str(text)
    exclamation = original.count('!')
    question    = original.count('?')
    caps_ratio  = sum(1 for c in original if c.isupper()) / (len(original) + 1)
    word_count  = len(original.split())
    quotes      = original.count('"') + original.count("'")
    return [exclamation, question, caps_ratio, word_count, quotes]

# ── Flip logic ─────────────────────────────────────────────
def flip_sentiment(sentiment):
    if sentiment == "positive":
        return "negative"
    elif sentiment == "negative":
        return "positive"
    return "neutral"

# ── Full pipeline function ─────────────────────────────────
def analyze(text):
    # Step 1: clean & featurize
    cleaned    = clean_text(text)
    tfidf_feat = tfidf.transform([cleaned])
    manual_feat = csr_matrix([extract_manual_features(text)])
    features   = hstack([tfidf_feat, manual_feat])

    # Step 2: predict sarcasm
    is_sarcastic = sarcasm_model.predict(features)[0]
    sarcasm_prob = sarcasm_model.predict_proba(features)[0][1]

    # Step 3: get raw sentiment
    score = sia.polarity_scores(text)['compound']
    if score >= 0.05:
        raw_sentiment = "positive"
    elif score <= -0.05:
        raw_sentiment = "negative"
    else:
        raw_sentiment = "neutral"

    # Step 4: adjust if sarcastic
    final_sentiment = flip_sentiment(raw_sentiment) if is_sarcastic else raw_sentiment

    return {
        "text"            : text,
        "sarcastic"       : bool(is_sarcastic),
        "sarcasm_prob"    : round(sarcasm_prob, 3),
        "raw_sentiment"   : raw_sentiment,
        "final_sentiment" : final_sentiment
    }

# ── Test on examples ───────────────────────────────────────
test_headlines = [
    "Oh great, another Monday!",
    "Scientists discover cure for cancer",
    "Wow, what a wonderful government we have!",
    "Team wins championship in stunning victory",
    "Yeah sure, because that always works out perfectly",
    "Child receives gift from favorite superhero"
]

print(f"{'Headline':<48} {'Sarcastic':<10} {'Raw':<10} {'Final'}")
print("-" * 85)
for headline in test_headlines:
    r = analyze(headline)
    marker = "⚠" if r['sarcastic'] else " "
    print(f"{marker} {r['text'][:46]:<46} {str(r['sarcastic']):<10} "
          f"{r['raw_sentiment']:<10} → {r['final_sentiment']}")

# ── Save pipeline ──────────────────────────────────────────
with open("data/pipeline.pkl", "wb") as f:
    pickle.dump((sarcasm_model, tfidf, sia), f)

print("\n✅ Full pipeline saved to data/pipeline.pkl")
