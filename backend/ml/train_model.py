"""
Trains a scikit-learn RandomForest credit-risk classifier on synthetic financial data
and saves the model artifact, baseline statistics, and evaluation metrics.
"""

import json
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from generate_dataset import OUTPUT_PATH as DATASET_PATH, generate_synthetic_credit_data

ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"
MODEL_PATH = ARTIFACTS_DIR / "credit_risk_model.joblib"
META_PATH = ARTIFACTS_DIR / "model_metadata.json"

FEATURE_COLUMNS = [
    "monthly_income",
    "repayment_history_score",
    "existing_debt",
    "requested_loan_amount",
    "loan_tenure_months",
    "employment_months",
    "debt_to_income_ratio",
    "emi_to_income_ratio",
]

FEATURE_LABELS = {
    "monthly_income": "Monthly Income (Test INR)",
    "repayment_history_score": "Repayment History Score (0-100)",
    "existing_debt": "Existing Debt Burden (Test INR)",
    "requested_loan_amount": "Requested Loan Amount (Test INR)",
    "loan_tenure_months": "Loan Tenure (Months)",
    "employment_months": "Income Stability (Months)",
    "debt_to_income_ratio": "Annual Debt-to-Income Ratio",
    "emi_to_income_ratio": "Estimated EMI-to-Income Ratio",
}


def train_and_save() -> dict:
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    if not DATASET_PATH.exists():
        df = generate_synthetic_credit_data()
        df.to_csv(DATASET_PATH, index=False)
    else:
        df = pd.read_csv(DATASET_PATH)

    X = df[FEATURE_COLUMNS]
    y = df["risk_category"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    pipeline = Pipeline(
        [
            ("scaler", StandardScaler()),
            (
                "clf",
                RandomForestClassifier(
                    n_estimators=180,
                    max_depth=10,
                    min_samples_leaf=4,
                    random_state=42,
                    class_weight="balanced",
                ),
            ),
        ]
    )

    pipeline.fit(X_train, y_train)
    y_pred = pipeline.predict(X_test)

    acc = float(accuracy_score(y_test, y_pred))
    macro_f1 = float(f1_score(y_test, y_pred, average="macro"))
    report = classification_report(y_test, y_pred, output_dict=True)
    labels = list(pipeline.classes_)
    cm = confusion_matrix(y_test, y_pred, labels=labels).tolist()

    clf = pipeline.named_steps["clf"]
    importances = {
        col: round(float(imp), 4) for col, imp in zip(FEATURE_COLUMNS, clf.feature_importances_)
    }

    # Reference medians for Low-risk borrowers & overall population std for explainability
    low_df = X_train[y_train == "Low"]
    low_medians = {col: round(float(low_df[col].median()), 4) for col in FEATURE_COLUMNS}
    means = {col: round(float(X_train[col].mean()), 4) for col in FEATURE_COLUMNS}
    stds = {col: round(float(max(X_train[col].std(), 1e-6)), 4) for col in FEATURE_COLUMNS}

    bundle = {
        "pipeline": pipeline,
        "feature_columns": FEATURE_COLUMNS,
        "feature_labels": FEATURE_LABELS,
        "classes": labels,
        "importances": importances,
        "low_risk_medians": low_medians,
        "train_means": means,
        "train_stds": stds,
    }
    joblib.dump(bundle, MODEL_PATH)

    sample_rows = df.sample(5, random_state=7).to_dict(orient="records")
    metadata = {
        "model_type": "RandomForestClassifier (scikit-learn Pipeline with StandardScaler)",
        "dataset_size": int(len(df)),
        "train_size": int(len(X_train)),
        "test_size": int(len(X_test)),
        "accuracy": round(acc, 4),
        "macro_f1": round(macro_f1, 4),
        "classes": labels,
        "confusion_matrix": cm,
        "classification_report": report,
        "feature_importances": importances,
        "feature_labels": FEATURE_LABELS,
        "low_risk_medians": low_medians,
        "sample_rows": sample_rows,
        "limitations": [
            "Trained exclusively on 1,800 synthetic financial records generated for hackathon demonstration.",
            "Excludes protected/sensitive attributes (gender, age, caste, religion, Aadhaar/PAN, or real credit bureau data).",
            "Output is an educational risk indicator—not a regulated or production underwriting decision.",
            "Synthetic distributions may not capture macroeconomic shocks, regional income variance, or informal cashflows.",
        ],
    }

    with open(META_PATH, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)

    print(f"Model saved to {MODEL_PATH}")
    print(f"Accuracy: {acc:.4f} | Macro F1: {macro_f1:.4f}")
    return metadata


if __name__ == "__main__":
    train_and_save()
