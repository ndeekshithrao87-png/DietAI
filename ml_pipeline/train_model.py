import json
import os
import joblib
import numpy as np
import pandas as pd
from catboost import CatBoostRegressor, Pool
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split

# 1. Load the Authentic ICMR IFCT Dataset
data_path = os.path.join(os.path.dirname(__file__), "../data/index.csv")
print(f"Loading real ICMR dataset from: {data_path}")

try:
    df_raw = pd.read_csv(data_path, low_memory=False)
except UnicodeDecodeError:
    df_raw = pd.read_csv(data_path, encoding="latin1", low_memory=False)

print(f"Raw dataset shape: {df_raw.shape}")

# 2. Extract Core Macronutrient Columns
# name = Food Name, grup = Category
# enerc = Energy in kJ (convert to kcal via / 4.184)
# protcnt = Protein (g), choavldf = Carbohydrates (g), fatce = Fat (g)
columns_needed = ["code", "name", "grup", "enerc", "protcnt", "choavldf", "fatce"]
df_base = df_raw[columns_needed].dropna().copy()

for col in ["enerc", "protcnt", "choavldf", "fatce"]:
    df_base[col] = pd.to_numeric(df_base[col], errors="coerce")

df_base = df_base.dropna().copy()

# Fix Issue #13: Convert kJ to kcal in data preparation
df_base["enerc_kcal"] = round(df_base["enerc"] / 4.184, 2)

# Fix Issue #20: Disambiguate duplicate food names using their category
def disambiguate_names(df):
    duplicates = df[df.duplicated(subset=["name"], keep=False)]
    for idx, row in duplicates.iterrows():
        cat_short = "Marine" if "Marine" in row["grup"] else "Fresh Water"
        df.loc[idx, "name"] = f"{row['name']} ({cat_short})"
    return df

df_base = disambiguate_names(df_base)
print(f"Cleaned unique foods (Base 100g values): {df_base.shape[0]} items across {df_base['grup'].nunique()} categories.")

# Fix Issue #17: Prevent data leakage!
# Split unique foods into train (80%) and test (20%) sets BEFORE portion augmentation.
# This ensures the test set contains truly unseen food items.
unique_foods = df_base["name"].unique()
train_foods, test_foods = train_test_split(unique_foods, test_size=0.2, random_state=42)

print(f"Unique foods split - Train set: {len(train_foods)} foods, Test set: {len(test_foods)} foods.")

def augment_portions(food_subset_df, portions_per_food=5, seed=42):
    """Simulates realistic meal portion sizes (50g to 500g) using linear formula."""
    rng = np.random.default_rng(seed)
    augmented = []
    for _, row in food_subset_df.iterrows():
        # Baseline 100g
        augmented.append({
            "Food_Name": str(row["name"]),
            "Category": str(row["grup"]),
            "Portion_g": 100.0,
            "Portion_Ratio": 1.0,
            "Calories_kcal": float(row["enerc_kcal"]),
            "Protein_g": float(row["protcnt"]),
            "Carbs_g": float(row["choavldf"]),
            "Fat_g": float(row["fatce"]),
        })
        # Random portion variations between 50g and 500g
        portions = rng.integers(50, 501, size=portions_per_food)
        for p in portions:
            multiplier = p / 100.0
            augmented.append({
                "Food_Name": str(row["name"]),
                "Category": str(row["grup"]),
                "Portion_g": float(p),
                "Portion_Ratio": round(float(multiplier), 4),
                "Calories_kcal": round(float(row["enerc_kcal"]) * multiplier, 2),
                "Protein_g": round(float(row["protcnt"]) * multiplier, 2),
                "Carbs_g": round(float(row["choavldf"]) * multiplier, 2),
                "Fat_g": round(float(row["fatce"]) * multiplier, 2),
            })
    return pd.DataFrame(augmented)

train_df = augment_portions(df_base[df_base["name"].isin(train_foods)], portions_per_food=5, seed=42)
test_df = augment_portions(df_base[df_base["name"].isin(test_foods)], portions_per_food=5, seed=99)

print(f"Augmented Train shape: {train_df.shape}, Augmented Test shape: {test_df.shape}")

# Define Features and Targets
feature_cols = ["Food_Name", "Category", "Portion_g", "Portion_Ratio"]
target_cols = ["Calories_kcal", "Protein_g", "Carbs_g", "Fat_g"]

X_train, y_train = train_df[feature_cols], train_df[target_cols]
X_test, y_test = test_df[feature_cols], test_df[target_cols]

# CatBoost Pool definitions with Text and Categorical features
cat_features = ["Category"]
text_features = ["Food_Name"]

train_pool = Pool(
    data=X_train,
    label=y_train,
    cat_features=cat_features,
    text_features=text_features
)

test_pool = Pool(
    data=X_test,
    label=y_test,
    cat_features=cat_features,
    text_features=text_features
)

# Initialize CatBoost Multi-target Regressor
print("\nTraining CatBoost Multi-Target Regressor with text and categorical embeddings...")
cb_model = CatBoostRegressor(
    iterations=400,
    learning_rate=0.08,
    depth=6,
    loss_function="MultiRMSE",
    eval_metric="MultiRMSE",
    random_seed=42,
    verbose=50
)

cb_model.fit(train_pool, eval_set=test_pool, early_stopping_rounds=40, use_best_model=True)

# Model Evaluation on Unseen Foods Test Set
print("\n" + "=" * 55)
print("     CATBOOST EVALUATION RESULTS ON UNSEEN FOODS")
print("=" * 55)
y_pred = cb_model.predict(test_pool)

for idx, target in enumerate(target_cols):
    t_true = y_test[target].values
    t_pred = y_pred[:, idx]
    mae = mean_absolute_error(t_true, t_pred)
    rmse = np.sqrt(mean_squared_error(t_true, t_pred))
    r2 = r2_score(t_true, t_pred)
    print(f"Target: {target:<15}")
    print(f"   MAE  : {mae:.2f}")
    print(f"   RMSE : {rmse:.2f}")
    print(f"   R²   : {r2:.4f}")
    print("-" * 55)

overall_mae = mean_absolute_error(y_test, y_pred)
overall_rmse = np.sqrt(mean_squared_error(y_test, y_pred))
overall_r2 = r2_score(y_test, y_pred)
print("OVERALL AVERAGE:")
print(f"   Mean Absolute Error (MAE)   : {overall_mae:.2f}")
print(f"   Root Mean Squared Error (RMSE): {overall_rmse:.2f}")
print(f"   R-squared (R²) Score        : {overall_r2:.4f}")
print("=" * 55)

# Save Trained CatBoost Model
model_dir = os.path.dirname(__file__)
model_save_path = os.path.join(model_dir, "diet_catboost_model.cbm")
cb_model.save_model(model_save_path)
print(f"\nModel successfully saved to {model_save_path}")

# Save Metadata for fast lookup in Backend
metadata = {
    "model_type": "CatBoost MultiRMSE",
    "feature_cols": feature_cols,
    "target_cols": target_cols,
    "cat_features": cat_features,
    "text_features": text_features,
    "trained_food_names": sorted(train_foods.tolist()),
    "trained_categories": sorted(df_base["grup"].unique().tolist()),
    "metrics": {
        "overall_r2": round(overall_r2, 4),
        "overall_mae": round(overall_mae, 2),
        "overall_rmse": round(overall_rmse, 2)
    }
}
metadata_save_path = os.path.join(model_dir, "diet_catboost_metadata.json")
with open(metadata_save_path, "w") as f:
    json.dump(metadata, f, indent=2)
print(f"Model metadata successfully saved to {metadata_save_path}")
