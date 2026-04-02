import pandas as pd
import pickle
import matplotlib.pyplot as plt
import matplotlib.gridspec as gridspec
import re
import nltk
from nltk.sentiment.vader import SentimentIntensityAnalyzer
from nltk.tokenize import word_tokenize
from nltk.corpus import stopwords
from scipy.sparse import hstack, csr_matrix

# ── Load pipeline ──────────────────────────────────────────
with open("data/pipeline.pkl", "rb") as f:
    sarcasm_model, tfidf, sia = pickle.load(f)

df = pd.read_csv("data/data_with_sentiment.csv")
df['clean_headline'] = df['clean_headline'].fillna("")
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
    cleaned     = clean_text(text)
    tfidf_feat  = tfidf.transform([cleaned])
    manual_feat = csr_matrix([extract_manual_features(text)])
    features    = hstack([tfidf_feat, manual_feat])
    is_sarcastic = sarcasm_model.predict(features)[0]
    score = sia.polarity_scores(text)['compound']
    raw = "positive" if score >= 0.05 else "negative" if score <= -0.05 else "neutral"
    final = flip_sentiment(raw) if is_sarcastic else raw
    return is_sarcastic, raw, final

# ── Run pipeline on full dataset (sample 2000 for speed) ──
sample = df.sample(2000, random_state=42).copy()
results = sample['headline'].apply(lambda x: pd.Series(analyze(x),
          index=['is_sarcastic_pred', 'raw_sentiment', 'final_sentiment']))
sample = pd.concat([sample, results], axis=1)

# ── Plot dashboard ─────────────────────────────────────────
fig = plt.figure(figsize=(14, 10))
fig.suptitle("Sarcasm-Aware Sentiment Analysis — Results Dashboard", 
             fontsize=15, fontweight='bold', y=0.98)
gs = gridspec.GridSpec(2, 2, figure=fig, hspace=0.4, wspace=0.35)

colors_sent = ['#4CAF50', '#F44336', '#9E9E9E']

# Plot 1: Sentiment BEFORE sarcasm adjustment
ax1 = fig.add_subplot(gs[0, 0])
raw_counts = sample['raw_sentiment'].value_counts()
ax1.bar(raw_counts.index, raw_counts.values, color=colors_sent)
ax1.set_title("Sentiment BEFORE Sarcasm Adjustment")
ax1.set_ylabel("Count")
for i, v in enumerate(raw_counts.values):
    ax1.text(i, v + 10, str(v), ha='center', fontweight='bold')

# Plot 2: Sentiment AFTER sarcasm adjustment
ax2 = fig.add_subplot(gs[0, 1])
final_counts = sample['final_sentiment'].value_counts()
ax2.bar(final_counts.index, final_counts.values, color=colors_sent)
ax2.set_title("Sentiment AFTER Sarcasm Adjustment")
ax2.set_ylabel("Count")
for i, v in enumerate(final_counts.values):
    ax2.text(i, v + 10, str(v), ha='center', fontweight='bold')

# Plot 3: Sarcasm detection distribution
ax3 = fig.add_subplot(gs[1, 0])
sarc_counts = sample['is_sarcastic_pred'].value_counts()
ax3.pie(sarc_counts.values,
        labels=['Not Sarcastic', 'Sarcastic'],
        autopct='%1.1f%%',
        colors=['#7E57C2', '#CE93D8'],
        startangle=90)
ax3.set_title("Sarcasm Detection Distribution")

# Plot 4: Sentiment shift caused by sarcasm
ax4 = fig.add_subplot(gs[1, 1])
shifted = sample[sample['raw_sentiment'] != sample['final_sentiment']]
shift_counts = shifted['raw_sentiment'].value_counts()
ax4.bar(shift_counts.index, shift_counts.values, color=['#FF7043', '#42A5F5'])
ax4.set_title("Sentiment Flips Due to Sarcasm")
ax4.set_ylabel("Count")
ax4.set_xlabel("Original Sentiment → Flipped")
for i, v in enumerate(shift_counts.values):
    ax4.text(i, v + 2, str(v), ha='center', fontweight='bold')

plt.savefig("data/results_dashboard.png", dpi=150, bbox_inches='tight')
plt.show()
print("✅ Dashboard saved to data/results_dashboard.png")

# ── Final summary ──────────────────────────────────────────
total    = len(sample)
sarcastic = sample['is_sarcastic_pred'].sum()
flipped  = len(shifted)
print(f"\n📊 Final Summary (on 2000 samples)")
print(f"   Total headlines analyzed : {total}")
print(f"   Detected as sarcastic    : {sarcastic} ({100*sarcastic/total:.1f}%)")
print(f"   Sentiment flips applied  : {flipped} ({100*flipped/total:.1f}%)")
print(f"\n   Sentiment BEFORE → AFTER adjustment:")
print(f"   {dict(raw_counts)} → {dict(final_counts)}")
