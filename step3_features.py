import pandas as pd
import re
from sklearn.feature_extraction.text import TfidfVectorizer
from scipy.sparse import hstack, csr_matrix
import pickle

# ── Load cleaned data ──────────────────────────────────────
df = pd.read_csv("data/cleaned_data.csv")
df['clean_headline'] = df['clean_headline'].fillna("")

# ── Feature 1: TF-IDF on cleaned headline ─────────────────
tfidf = TfidfVectorizer(max_features=10000, ngram_range=(1, 2))
X_tfidf = tfidf.fit_transform(df['clean_headline'])

# ── Feature 2: Handcrafted sarcasm signals ─────────────────
def extract_manual_features(text):
    original = str(text)
    exclamation  = original.count('!')
    question     = original.count('?')
    caps_ratio   = sum(1 for c in original if c.isupper()) / (len(original) + 1)
    word_count   = len(original.split())
    quotes       = original.count('"') + original.count("'")
    return [exclamation, question, caps_ratio, word_count, quotes]

manual_features = df['headline'].apply(extract_manual_features).tolist()
X_manual = csr_matrix(manual_features)

# ── Combine both feature sets ──────────────────────────────
X_combined = hstack([X_tfidf, X_manual])
y = df['is_sarcastic']

print(f"TF-IDF features:  {X_tfidf.shape}")
print(f"Manual features:  {X_manual.shape}")
print(f"Combined shape:   {X_combined.shape}")
print(f"Labels shape:     {y.shape}")

# ── Save for model training ────────────────────────────────
with open("data/features.pkl", "wb") as f:
    pickle.dump((X_combined, y, tfidf), f)

print("\n✅ Features saved to data/features.pkl")
