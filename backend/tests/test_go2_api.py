"""
Backend API tests for go2 ride-sharing app
Tests: Auth (register, login, me), Rides (create, list), Bookings, Packages
"""
import pytest
import requests
import os

# Load frontend .env to get EXPO_PUBLIC_BACKEND_URL
from dotenv import load_dotenv
from pathlib import Path
load_dotenv(Path(__file__).parent.parent.parent / 'frontend' / '.env')

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL', '').rstrip('/')
if not BASE_URL:
    raise ValueError("EXPO_PUBLIC_BACKEND_URL not set in environment")

class TestAuth:
    """Authentication endpoint tests"""

    def test_register_new_user(self, api_client):
        """Test user registration"""
        response = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "email": f"TEST_user_{os.urandom(4).hex()}@go2.ro",
            "password": "TestPass123!",
            "name": "Test User",
            "phone": "+40712345678"
        })
        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
        assert "id" in data
        assert data["email"].startswith("test_user_")
        assert data["name"] == "Test User"

    def test_register_duplicate_email(self, api_client):
        """Test registration with duplicate email fails"""
        email = f"TEST_dup_{os.urandom(4).hex()}@go2.ro"
        api_client.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "TestPass123!",
            "name": "Test User"
        })
        response = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "email": email,
            "password": "TestPass123!",
            "name": "Test User 2"
        })
        assert response.status_code == 400
        assert "already registered" in response.json()["detail"].lower()

    def test_login_success(self, api_client):
        """Test login with valid credentials"""
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "test@go2.ro",
            "password": "Test123!"
        })
        assert response.status_code == 200
        data = response.json()
        assert "access_token" in data
        assert "refresh_token" in data
        assert data["email"] == "test@go2.ro"
        assert "id" in data

    def test_login_invalid_credentials(self, api_client):
        """Test login with wrong password"""
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "test@go2.ro",
            "password": "WrongPassword123!"
        })
        assert response.status_code == 401
        assert "invalid credentials" in response.json()["detail"].lower()

    def test_login_nonexistent_user(self, api_client):
        """Test login with non-existent email"""
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": "nonexistent@go2.ro",
            "password": "Test123!"
        })
        assert response.status_code == 401

    def test_get_me_with_token(self, api_client, auth_token):
        """Test GET /api/auth/me with valid token"""
        response = api_client.get(
            f"{BASE_URL}/api/auth/me",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "id" in data
        assert "email" in data
        assert "name" in data
        assert "password_hash" not in data

    def test_get_me_without_token(self, api_client):
        """Test GET /api/auth/me without token fails"""
        response = api_client.get(f"{BASE_URL}/api/auth/me")
        assert response.status_code == 401


class TestRides:
    """Rides endpoint tests"""

    def test_list_rides(self, api_client):
        """Test GET /api/rides returns list"""
        response = api_client.get(f"{BASE_URL}/api/rides")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        # Should have 3 seeded rides
        assert len(data) >= 3

    def test_list_rides_structure(self, api_client):
        """Test ride object structure"""
        response = api_client.get(f"{BASE_URL}/api/rides")
        assert response.status_code == 200
        rides = response.json()
        if rides:
            ride = rides[0]
            assert "id" in ride
            assert "departure" in ride
            assert "destination" in ride
            assert "date" in ride
            assert "time" in ride
            assert "price" in ride
            assert "available_seats" in ride
            assert "driver_name" in ride
            assert "_id" not in ride  # MongoDB _id should be excluded

    def test_create_ride_with_auth(self, api_client, auth_token):
        """Test POST /api/rides creates a ride"""
        response = api_client.post(
            f"{BASE_URL}/api/rides",
            headers={"Authorization": f"Bearer {auth_token}"},
            json={
                "departure": "București",
                "destination": "Brașov",
                "date": "2026-05-01",
                "time": "10:00",
                "price": 50,
                "available_seats": 3,
                "vehicle": "Dacia Logan"
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert data["departure"] == "București"
        assert data["destination"] == "Brașov"
        assert data["price"] == 50
        assert "id" in data
        
        # Verify persistence with GET
        ride_id = data["id"]
        get_response = api_client.get(f"{BASE_URL}/api/rides/{ride_id}")
        assert get_response.status_code == 200
        assert get_response.json()["id"] == ride_id

    def test_create_ride_without_auth(self, api_client):
        """Test POST /api/rides without auth fails"""
        response = api_client.post(
            f"{BASE_URL}/api/rides",
            json={
                "departure": "București",
                "destination": "Brașov",
                "date": "2026-05-01",
                "time": "10:00",
                "price": 50,
                "available_seats": 3
            }
        )
        assert response.status_code == 401

    def test_get_driver_rides(self, api_client, auth_token):
        """Test GET /api/rides/driver/mine"""
        response = api_client.get(
            f"{BASE_URL}/api/rides/driver/mine",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)


class TestBookings:
    """Bookings endpoint tests"""

    def test_create_booking_with_auth(self, api_client, auth_token):
        """Test POST /api/bookings creates a booking"""
        # First get a ride
        rides_response = api_client.get(f"{BASE_URL}/api/rides")
        rides = rides_response.json()
        if not rides:
            pytest.skip("No rides available for booking test")
        
        ride = rides[0]
        response = api_client.post(
            f"{BASE_URL}/api/bookings",
            headers={"Authorization": f"Bearer {auth_token}"},
            json={
                "ride_id": ride["id"],
                "seats": 1,
                "seat_type": "back"
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert data["ride_id"] == ride["id"]
        assert data["seats"] == 1
        assert "id" in data
        
        # Verify persistence
        booking_id = data["id"]
        my_bookings = api_client.get(
            f"{BASE_URL}/api/bookings/mine",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert my_bookings.status_code == 200
        booking_ids = [b["id"] for b in my_bookings.json()]
        assert booking_id in booking_ids

    def test_create_booking_without_auth(self, api_client):
        """Test POST /api/bookings without auth fails"""
        response = api_client.post(
            f"{BASE_URL}/api/bookings",
            json={
                "ride_id": "507f1f77bcf86cd799439011",
                "seats": 1
            }
        )
        assert response.status_code == 401

    def test_get_my_bookings(self, api_client, auth_token):
        """Test GET /api/bookings/mine"""
        response = api_client.get(
            f"{BASE_URL}/api/bookings/mine",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)


class TestPackages:
    """Packages endpoint tests"""

    def test_create_package_with_auth(self, api_client, auth_token):
        """Test POST /api/packages creates a package"""
        response = api_client.post(
            f"{BASE_URL}/api/packages",
            headers={"Authorization": f"Bearer {auth_token}"},
            json={
                "size": "M",
                "departure": "București",
                "destination": "Cluj-Napoca",
                "receiver_name": "Ion Popescu",
                "receiver_phone": "+40712345678",
                "description": "Test package"
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert data["size"] == "M"
        assert data["departure"] == "București"
        assert "pin" in data
        assert "id" in data
        
        # Verify persistence
        pkg_id = data["id"]
        my_packages = api_client.get(
            f"{BASE_URL}/api/packages/mine",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert my_packages.status_code == 200
        package_ids = [p["id"] for p in my_packages.json()]
        assert pkg_id in package_ids

    def test_create_package_without_auth(self, api_client):
        """Test POST /api/packages without auth fails"""
        response = api_client.post(
            f"{BASE_URL}/api/packages",
            json={
                "size": "M",
                "departure": "București",
                "destination": "Cluj-Napoca",
                "receiver_name": "Ion Popescu",
                "receiver_phone": "+40712345678"
            }
        )
        assert response.status_code == 401

    def test_get_my_packages(self, api_client, auth_token):
        """Test GET /api/packages/mine"""
        response = api_client.get(
            f"{BASE_URL}/api/packages/mine",
            headers={"Authorization": f"Bearer {auth_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)


class TestSeed:
    """Seed endpoint test"""

    def test_seed_data(self, api_client):
        """Test GET /api/seed creates demo data"""
        response = api_client.get(f"{BASE_URL}/api/seed")
        assert response.status_code == 200
        data = response.json()
        assert "message" in data


# ============ FIXTURES ============

@pytest.fixture
def api_client():
    """Shared requests session"""
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    return session


@pytest.fixture
def auth_token(api_client):
    """Get auth token for test user"""
    response = api_client.post(f"{BASE_URL}/api/auth/login", json={
        "email": "test@go2.ro",
        "password": "Test123!"
    })
    if response.status_code != 200:
        pytest.skip("Cannot authenticate test user")
    return response.json()["access_token"]
