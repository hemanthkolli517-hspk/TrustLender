import json
from pathlib import Path
import joblib
import pandas as pd

ML_ARTIFACTS_DIR = Path(__file__).resolve().parent.parent / "ml" / "artifacts"
MODEL_PATH = ML_ARTIFACTS_DIR / "credit_risk_model.joblib"
META_PATH = ML_ARTIFACTS_DIR / "model_metadata.json"


class CreditRiskMLEngine:
    def __init__(self):
        self._bundle = None
        self._metadata = None

    def _ensure_loaded(self):
        if self._bundle is None:
            if not MODEL_PATH.exists():
                raise RuntimeError(
                    f"Trained ML model missing at {MODEL_PATH}. Run backend/ml/train_model.py first."
                )
            self._bundle = joblib.load(MODEL_PATH)
        if self._metadata is None and META_PATH.exists():
            self._metadata = json.loads(META_PATH.read_text(encoding="utf-8"))

    def get_metadata(self) -> dict:
        self._ensure_loaded()
        return self._metadata or {}

    def predict(
        self,
        monthly_income: float,
        repayment_history_score: float,
        existing_debt: float,
        requested_amount: float,
        tenure_months: int,
        employment_months: int,
    ) -> dict:
        self._ensure_loaded()
        bundle = self._bundle
        pipeline = bundle["pipeline"]
        feature_cols = bundle["feature_columns"]
        feature_labels = bundle["feature_labels"]
        importances = bundle["importances"]
        low_medians = bundle["low_risk_medians"]
        train_stds = bundle["train_stds"]

        annual_income = max(monthly_income * 12.0, 1.0)
        debt_to_income_ratio = round(existing_debt / annual_income, 4)
        emi_est = requested_amount / max(tenure_months, 1)
        emi_to_income_ratio = round(emi_est / max(monthly_income, 1.0), 4)

        row = {
            "monthly_income": float(monthly_income),
            "repayment_history_score": float(repayment_history_score),
            "existing_debt": float(existing_debt),
            "requested_loan_amount": float(requested_amount),
            "loan_tenure_months": int(tenure_months),
            "employment_months": int(employment_months),
            "debt_to_income_ratio": float(debt_to_income_ratio),
            "emi_to_income_ratio": float(emi_to_income_ratio),
        }

        df = pd.DataFrame([row], columns=feature_cols)
        predicted_class = str(pipeline.predict(df)[0])
        proba_arr = pipeline.predict_proba(df)[0]
        classes = list(pipeline.classes_)
        probs = {cls: round(float(p), 4) for cls, p in zip(classes, proba_arr)}

        trust_score = round(
            100.0
            * (
                probs.get("Low", 0.0) * 0.96
                + probs.get("Medium", 0.0) * 0.56
                + probs.get("High", 0.0) * 0.14
            ),
            1,
        )

        # Higher value increases risk for these features; lower increases risk for the others
        higher_means_higher_risk = {
            "existing_debt",
            "requested_loan_amount",
            "debt_to_income_ratio",
            "emi_to_income_ratio",
        }
        higher_means_lower_risk = {
            "monthly_income",
            "repayment_history_score",
            "employment_months",
        }

        factors = []
        for col in feature_cols:
            val = row[col]
            ref = low_medians.get(col, val)
            std = train_stds.get(col, 1.0)
            imp = importances.get(col, 0.05)

            z_diff = (val - ref) / max(std, 1e-6)
            if col in higher_means_higher_risk:
                risk_delta = z_diff * imp
            elif col in higher_means_lower_risk:
                risk_delta = -z_diff * imp
            else:
                # Tenure alone is neutral unless extreme; slight relief on longer tenure
                risk_delta = -0.15 * z_diff * imp

            direction = "increases_risk" if risk_delta > 0.01 else ("reduces_risk" if risk_delta < -0.01 else "neutral")
            factors.append(
                {
                    "feature": col,
                    "label": feature_labels.get(col, col),
                    "value": round(val, 4),
                    "low_risk_benchmark": round(ref, 4),
                    "model_importance": round(imp, 4),
                    "risk_contribution": round(float(risk_delta), 4),
                    "direction": direction,
                }
            )

        factors.sort(key=lambda x: abs(x["risk_contribution"]), reverse=True)
        top_drivers = factors[:4]
        summary_parts = []
        for f in top_drivers:
            if f["direction"] == "increases_risk":
                summary_parts.append(f"{f['label']} ({f['value']}) elevated credit risk")
            elif f["direction"] == "reduces_risk":
                summary_parts.append(f"{f['label']} ({f['value']}) supported lower risk")

        meta = self.get_metadata()
        return {
            "risk_category": predicted_class,
            "trust_score": trust_score,
            "probabilities": probs,
            "estimated_monthly_emi": round(emi_est, 2),
            "debt_to_income_ratio": debt_to_income_ratio,
            "emi_to_income_ratio": emi_to_income_ratio,
            "influential_factors": factors,
            "summary": "; ".join(summary_parts) if summary_parts else "Balanced financial indicators.",
            "model_info": {
                "model_type": meta.get("model_type", "RandomForestClassifier"),
                "accuracy": meta.get("accuracy"),
                "macro_f1": meta.get("macro_f1"),
                "dataset_size": meta.get("dataset_size"),
            },
            "limitations": meta.get("limitations", []),
        }


ml_engine = CreditRiskMLEngine()
