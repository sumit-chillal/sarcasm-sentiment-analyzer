import pandas as pd
import json
import re
import nltk

nltk.download('stopwords')
nltk.download('punkt')
nltk.download('punkt_tab')

from nltk.corpus import stopwords
from nltk.tokenize import word_tokenize

# ── Load data ──────────────────────────────────────────────
with open("data/Sarcasm_Headlines_Dataset.json", "r") as f:
    data = [json.loads(line) for line in f]

df = pd.DataFrame(data)[['headline', 'is_sarcastic']]

# ── Cleaning function ──────────────────────────────────────
stop_words = set(stopwords.words('english'))

def clean_text(text):
    text = text.lower()                                      # lowercase
    text = re.sub(r"[^a-z\s]", "", text)                   # remove punctuation/numbers
    tokens = word_tokenize(text)                             # tokenize
    tokens = [t for t in tokens if t not in stop_words]     # remove stopwords
    return " ".join(tokens)

# ── Apply cleaning ─────────────────────────────────────────
df['clean_headline'] = df['headline'].apply(clean_text)

# ── Preview ────────────────────────────────────────────────
print("Original:  ", df['headline'][0])
print("Cleaned:   ", df['clean_headline'][0])
print("\nSample data:")
print(df[['headline', 'clean_headline', 'is_sarcastic']].head(5))

# ── Save for next step ─────────────────────────────────────
df.to_csv("data/cleaned_data.csv", index=False)
print("\n✅ Cleaned data saved to data/cleaned_data.csv")
