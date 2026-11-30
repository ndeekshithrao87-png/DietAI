import pytest
from fastapi.testclient import TestClient
from Backend.main import app

@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client

def test_home_endpoint(client):
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "online"
    assert data["app"] == "DietAI API"
    assert data["database_items"] > 500

def test_categories_endpoint(client):
    response = client.get("/categories")
    assert response.status_code == 200
    categories = response.json()
    assert isinstance(categories, list)
    assert len(categories) == 20
    assert "Cereals and Millets" in categories
    assert "Fruits" in categories

def test_foods_search_endpoint(client):
    response = client.get("/foods?q=bajra")
    assert response.status_code == 200
    foods = response.json()
    assert isinstance(foods, list)
    assert any("bajra" in f.lower() for f in foods)

def test_predict_exact_match_linear_scaling(client):
    # Test 100g
    res_100 = client.post("/predict", json={
        "food_name": "Bajra",
        "category": "Cereals and Millets",
        "portion_g": 100.0
    })
    assert res_100.status_code == 200
    data_100 = res_100.json()
    assert data_100["is_exact_match"] is True
    assert data_100["warning"] is None
    
    # Test 250g (should be 2.5x of 100g)
    res_250 = client.post("/predict", json={
        "food_name": "Bajra",
        "category": "Cereals and Millets",
        "portion_g": 250.0
    })
    assert res_250.status_code == 200
    data_250 = res_250.json()
    assert data_250["is_exact_match"] is True
    
    cal_100 = data_100["predictions"]["Calories_kcal"]
    cal_250 = data_250["predictions"]["Calories_kcal"]
    assert pytest.approx(cal_100 * 2.5, abs=0.2) == cal_250

def test_predict_unknown_food_warning(client):
    response = client.post("/predict", json={
        "food_name": "Alien Space Burger X999",
        "category": "Miscellaneous Foods",
        "portion_g": 150.0
    })
    assert response.status_code == 200
    data = response.json()
    assert data["is_exact_match"] is False
    assert data["warning"] is not None
    assert "not found in the IFCT database" in data["warning"]
    assert "Calories_kcal" in data["predictions"]

def test_predict_validation_errors(client):
    # Negative portion
    res_neg = client.post("/predict", json={
        "food_name": "Bajra",
        "category": "Cereals and Millets",
        "portion_g": -50.0
    })
    assert res_neg.status_code == 422

    # Zero portion
    res_zero = client.post("/predict", json={
        "food_name": "Bajra",
        "category": "Cereals and Millets",
        "portion_g": 0.0
    })
    assert res_zero.status_code == 422

    # Huge portion exceeding 5000g
    res_huge = client.post("/predict", json={
        "food_name": "Bajra",
        "category": "Cereals and Millets",
        "portion_g": 10000.0
    })
    assert res_huge.status_code == 422

    # Empty food name
    res_empty = client.post("/predict", json={
        "food_name": "",
        "category": "Cereals and Millets",
        "portion_g": 100.0
    })
    assert res_empty.status_code == 422

def test_analyze_meal_text_endpoint(client):
    response = client.post("/analyze-meal-text", json={
        "text": "2 rotis and a bowl of dal"
    })
    assert response.status_code == 200
    data = response.json()
    assert "items" in data or "total_meal" in data
