import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
import joblib
import os

# 1. Load the Authentic ICMR IFCT Dataset
data_path = os.path.join(os.path.dirname(__file__), "../data/index.csv")
print(f"Loading real ICMR dataset from: {data_path}")

# Load dataset and handle potential encoding issues or bad lines
try:
    df_raw = pd.read_csv(data_path, low_memory=False)
except UnicodeDecodeError:
    df_raw = pd.read_csv(data_path, encoding='latin1', low_memory=False)

print(f"Raw dataset shape: {df_raw.shape}")

# 2. Extract Core Macronutrient Columns
# name = Food Name
# grup = Category (e.g., Cereals, Pulses)
# enerc = Energy (Calories in kcal)
# protcnt = Protein (g)
# choavldf = Carbohydrates (g)
# fatce = Fat (g)
columns_needed = ['name', 'grup', 'enerc', 'protcnt', 'choavldf', 'fatce']

# Filter only needed columns and drop any rows missing critical macro data
df_base = df_raw[columns_needed].dropna().copy()

# Ensure numeric columns are actually floats (sometimes raw data has strings/symbols)
for col in ['enerc', 'protcnt', 'choavldf', 'fatce']:
    df_base[col] = pd.to_numeric(df_base[col], errors='coerce')
    
df_base = df_base.dropna().copy()
print(f"Cleaned dataset shape (Base 100g values): {df_base.shape}")

# 3. Data Augmentation (Simulate Portion Sizes for ML Training)
# The ICMR data provides nutritional values per 100g. 
# We want our Random Forest to learn to predict macros based on 'Food Name' AND 'Portion Size'.
print("Augmenting dataset to simulate different portion sizes...")
augmented_data = []

# For every real food item, generate 5 random portion sizes between 50g and 500g
np.random.seed(42)
for _, row in df_base.iterrows():
    # Keep the 100g baseline
    augmented_data.append({
        'Food_Name': row['name'],
        'Category': row['grup'],
        'Portion_g': 100.0,
        'Calories_kcal': row['enerc'],
        'Protein_g': row['protcnt'],
        'Carbs_g': row['choavldf'],
        'Fat_g': row['fatce']
    })
    
    # Generate 5 additional random variations
    portions = np.random.randint(50, 501, size=5)
    for p in portions:
        multiplier = p / 100.0
        augmented_data.append({
            'Food_Name': row['name'],
            'Category': row['grup'],
            'Portion_g': float(p),
            'Calories_kcal': round(row['enerc'] * multiplier, 2),
            'Protein_g': round(row['protcnt'] * multiplier, 2),
            'Carbs_g': round(row['choavldf'] * multiplier, 2),
            'Fat_g': round(row['fatce'] * multiplier, 2)
        })

df = pd.DataFrame(augmented_data)
print(f"Final Augmented ML Training Dataset shape: {df.shape}")

# 4. Define Features (X) and Targets (y)
X = df[['Food_Name', 'Category', 'Portion_g']]
y = df[['Calories_kcal', 'Protein_g', 'Carbs_g', 'Fat_g']]

# 5. Preprocessing Pipeline
# - OneHotEncode Food_Name and Category (so the model understands text)
# - Scale Portion_g (so the model understands numerical weight)
preprocessor = ColumnTransformer(
    transformers=[
        ('cat', OneHotEncoder(handle_unknown='ignore'), ['Food_Name', 'Category']),
        ('num', StandardScaler(), ['Portion_g'])
    ])

# 6. Model Pipeline (Multi-Output Random Forest)
model = Pipeline(steps=[
    ('preprocessor', preprocessor),
    ('regressor', RandomForestRegressor(n_estimators=100, random_state=42, n_jobs=-1))
])

# 7. Train-Test Split (80/20)
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

print("Training Random Forest Regressor on 80% training data...")
model.fit(X_train, y_train)

# 8. Evaluation (Metrics for the presentation)
print("Evaluating model on 20% unseen test data...")
y_pred = model.predict(X_test)

mae = mean_absolute_error(y_test, y_pred)
rmse = np.sqrt(mean_squared_error(y_test, y_pred)) # RMSE
r2 = r2_score(y_test, y_pred)

print("\n" + "="*40)
print("   MODEL EVALUATION RESULTS (TEST SET)   ")
print("="*40)
print(f"Mean Absolute Error (MAE)   : {mae:.2f}")
print(f"Root Mean Squared Error (RMSE): {rmse:.2f}")
print(f"R-squared (R2) Score        : {r2:.4f}")
print("="*40)

# 9. Export Model
model_path = os.path.join(os.path.dirname(__file__), "diet_rf_model.joblib")
joblib.dump(model, model_path)
print(f"\nModel successfully saved to {model_path} for FastAPI Inference.")
