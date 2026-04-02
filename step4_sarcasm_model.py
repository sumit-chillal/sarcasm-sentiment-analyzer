import pickle
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, accuracy_score, confusion_matrix
import matplotlib.pyplot as plt
import seaborn as sns

# ── Load features ──────────────────────────────────────────
with open("data/features.pkl", "rb") as f:
    X, y, tfidf = pickle.load(f)

# ── Train/test split ───────────────────────────────────────
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)

# ── Train Logistic Regression ──────────────────────────────
print("Training sarcasm classifier...")
model = LogisticRegression(max_iter=1000, C=1.0)
model.fit(X_train, y_train)

# ── Evaluate ───────────────────────────────────────────────
y_pred = model.predict(X_test)
acc = accuracy_score(y_test, y_pred)

print(f"\nAccuracy: {acc:.4f}")
print("\nClassification Report:")
print(classification_report(y_test, y_pred, target_names=["Not Sarcastic", "Sarcastic"]))

# ── Confusion Matrix plot ──────────────────────────────────
cm = confusion_matrix(y_test, y_pred)
plt.figure(figsize=(6, 4))
sns.heatmap(cm, annot=True, fmt='d', cmap='Purples',
            xticklabels=["Not Sarcastic", "Sarcastic"],
            yticklabels=["Not Sarcastic", "Sarcastic"])
plt.title("Sarcasm Classifier - Confusion Matrix")
plt.ylabel("Actual")
plt.xlabel("Predicted")
plt.tight_layout()
plt.savefig("data/sarcasm_confusion_matrix.png")
plt.show()
print("\n✅ Confusion matrix saved to data/sarcasm_confusion_matrix.png")

# ── Save model ─────────────────────────────────────────────
with open("data/sarcasm_model.pkl", "wb") as f:
    pickle.dump((model, X_test, y_test), f)

print("✅ Sarcasm model saved to data/sarcasm_model.pkl")
