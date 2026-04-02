import pandas as pd
import pickle
import nltk
nltk.download('vader_lexicon')

from nltk.sentiment.vader import SentimentIntensityAnalyzer
from sklearn.metrics import classification_report

# ── Load cleaned data ──────────────────────────────────────
df = pd.read_csv("data/cleaned_data.csv")
df['clean_headline'] = df['clean_headline'].fillna("")

# ── Apply VADER sentiment ──────────────────────────────────
sia = SentimentIntensityAnalyzer()

def get_sentiment(text):
    score = sia.polarity_scores(str(text))['compound']
    if score >= 0.05:
        return "positive"
    elif score <= -0.05:
        return "negative"
    else:
        return "neutral"

df['sentiment'] = df['headline'].apply(get_sentiment)

# ── Preview results ────────────────────────────────────────
print("Sentiment distribution:")
print(df['sentiment'].value_counts())

print("\nSample predictions:")
samples = df[['headline', 'sentiment', 'is_sarcastic']].head(8)
for _, row in samples.iterrows():
    flag = "⚠ sarcastic" if row['is_sarcastic'] == 1 else ""
    print(f"  [{row['sentiment']:>8}]  {row['headline'][:65]}  {flag}")

# ── Save ───────────────────────────────────────────────────
df.to_csv("data/data_with_sentiment.csv", index=False)
with open("data/sentiment_analyzer.pkl", "wb") as f:
    pickle.dump(sia, f)

print("\n✅ Sentiment results saved to data/data_with_sentiment.csv")
print("✅ Sentiment analyzer saved to data/sentiment_analyzer.pkl")
