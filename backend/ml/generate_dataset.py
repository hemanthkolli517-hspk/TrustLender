"""
Generates a reproducible synthetic financial dataset for hackathon demonstration only.
Strictly excludes all protected/sensitive personal attributes (no gender, caste,
religion, race, Aadhaar, PAN, or real financial records).
"""

from pathlib import Path
import numpy as np
import pandas as pd

OUTPUT_PATH = Path(__file__).resolve().parent / "artifacts" / "synthetic_credit_data.csv"


def generate_synthetic_credit_data(n_samples: int = 1800, seed: int = 42) -> pd.DataFrame:
    rng = np.random.default_rng(seed)

    monthly_income = rng.lognormal(mean=10.55, sigma=0.55, size=n_samples).clip(10000, 220000)
    monthly_income = np.round(monthly_income / 500) * 500

    repayment_history_score = rng.beta(a=4.2, b=2.1, size=n_samples) * 100
    repayment_history_score = np.round(repayment_history_score.clip(10, 100), 1)

    employment_months = rng.gamma(shape=2.4, scale=18.0, size=n_samples).clip(1, 240)
    employment_months = np.round(employment_months).astype(int)

    existing_debt = (
        monthly_income * rng.uniform(0.0, 4.8, size=n_samples) * rng.beta(1.5, 2.2, size=n_samples)
    )
    existing_debt = np.round(existing_debt / 500) * 500

    requested_loan_amount = (
        monthly_income * rng.uniform(0.8, 9.5, size=n_samples)
    ).clip(5000, 750000)
    requested_loan_amount = np.round(requested_loan_amount / 1000) * 1000

    tenure_choices = np.array([6, 12, 18, 24, 36, 48, 60])
    loan_tenure_months = rng.choice(tenure_choices, size=n_samples, p=[0.1, 0.25, 0.15, 0.25, 0.15, 0.05, 0.05])

    # Derived financial ratios
    annual_income = np.maximum(monthly_income * 12.0, 1.0)
    debt_to_income_ratio = existing_debt / annual_income
    monthly_installment_est = requested_loan_amount / np.maximum(loan_tenure_months, 1)
    emi_to_income_ratio = monthly_installment_est / np.maximum(monthly_income, 1.0)

    # Latent continuous risk score + realistic stochastic variance
    latent_risk = (
        1.85 * emi_to_income_ratio
        + 1.35 * debt_to_income_ratio
        - 0.028 * (repayment_history_score - 65.0)
        - 0.004 * (employment_months - 24.0)
        - 0.000003 * (monthly_income - 40000.0)
        + rng.normal(0.0, 0.26, size=n_samples)
    )

    # Convert latent score into Low / Medium / High risk classes
    q_low, q_high = np.quantile(latent_risk, [0.38, 0.72])
    risk_category = np.where(
        latent_risk <= q_low,
        "Low",
        np.where(latent_risk <= q_high, "Medium", "High"),
    )

    df = pd.DataFrame(
        {
            "monthly_income": monthly_income,
            "repayment_history_score": repayment_history_score,
            "existing_debt": existing_debt,
            "requested_loan_amount": requested_loan_amount,
            "loan_tenure_months": loan_tenure_months,
            "employment_months": employment_months,
            "debt_to_income_ratio": np.round(debt_to_income_ratio, 4),
            "emi_to_income_ratio": np.round(emi_to_income_ratio, 4),
            "risk_category": risk_category,
        }
    )
    return df


if __name__ == "__main__":
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    dataset = generate_synthetic_credit_data()
    dataset.to_csv(OUTPUT_PATH, index=False)
    print(f"Generated {len(dataset)} synthetic records at {OUTPUT_PATH}")
    print(dataset["risk_category"].value_counts())
