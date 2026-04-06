from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from fastapi import FastAPI, APIRouter, HTTPException, Request, Depends
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import bcrypt
import jwt
import httpx
import uuid
from datetime import datetime, timezone, timedelta
from pydantic import BaseModel, Field
from typing import List, Optional
from bson import ObjectId

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_ALGORITHM = "HS256"

def get_jwt_secret():
    return os.environ["JWT_SECRET"]

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")

def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))

def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
        "type": "access"
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def create_refresh_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=30),
        "type": "refresh"
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user["id"] = str(user["_id"])
        del user["_id"]
        user.pop("password_hash", None)
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

def serialize_doc(doc):
    if doc is None:
        return None
    doc["id"] = str(doc["_id"])
    del doc["_id"]
    for k, v in doc.items():
        if isinstance(v, ObjectId):
            doc[k] = str(v)
        elif isinstance(v, datetime):
            doc[k] = v.isoformat()
    return doc

# Create the main app
app = FastAPI(title="go2 API")

# Create router with /api prefix
api_router = APIRouter(prefix="/api")

# ============ MODELS ============

class RegisterInput(BaseModel):
    email: str
    password: str
    name: str
    phone: Optional[str] = None

class LoginInput(BaseModel):
    email: str
    password: str

class RideCreate(BaseModel):
    departure: str
    destination: str
    departure_lat: Optional[float] = None
    departure_lng: Optional[float] = None
    destination_lat: Optional[float] = None
    destination_lng: Optional[float] = None
    intermediate_stops: List[str] = []
    date: str
    time: str
    vehicle: Optional[str] = "Standard"
    price: float
    front_seat_price: Optional[float] = None
    back_seat_price: Optional[float] = None
    available_seats: int = 3
    accept_packages: bool = False
    package_price_s: Optional[float] = None
    package_price_m: Optional[float] = None
    package_price_l: Optional[float] = None
    preferences: List[str] = []

class BookingCreate(BaseModel):
    ride_id: str
    seats: int = 1
    seat_type: Optional[str] = "back"
    pickup_note: Optional[str] = None
    pickup_lat: Optional[float] = None
    pickup_lng: Optional[float] = None

class PackageCreate(BaseModel):
    ride_id: Optional[str] = None
    size: str  # S, M, L
    departure: str
    destination: str
    departure_lat: Optional[float] = None
    departure_lng: Optional[float] = None
    destination_lat: Optional[float] = None
    destination_lng: Optional[float] = None
    receiver_name: str
    receiver_phone: str
    description: Optional[str] = None

class MessageCreate(BaseModel):
    ride_id: Optional[str] = None
    recipient_id: Optional[str] = None
    content: str
    chat_type: str = "group"  # group or private

class ReviewCreate(BaseModel):
    target_user_id: str
    ride_id: Optional[str] = None
    rating: int
    comment: Optional[str] = None

class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    avatar_url: Optional[str] = None
    vehicles: Optional[List[dict]] = None
    preferences: Optional[List[str]] = None
    bio: Optional[str] = None

# ============ AUTH ENDPOINTS ============

@api_router.post("/auth/register")
async def register(input: RegisterInput):
    email = input.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    user_doc = {
        "email": email,
        "password_hash": hash_password(input.password),
        "name": input.name,
        "phone": input.phone or "",
        "avatar_url": "",
        "vehicles": [],
        "preferences": [],
        "bio": "",
        "rating": 0.0,
        "rating_count": 0,
        "verified_phone": False,
        "verified_id": False,
        "role": "user",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    result = await db.users.insert_one(user_doc)
    user_id = str(result.inserted_id)
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)

    return {
        "id": user_id,
        "email": email,
        "name": input.name,
        "phone": input.phone or "",
        "access_token": access_token,
        "refresh_token": refresh_token
    }

@api_router.post("/auth/login")
async def login(input: LoginInput):
    email = input.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if not verify_password(input.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    user_id = str(user["_id"])
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)

    return {
        "id": user_id,
        "email": user["email"],
        "name": user["name"],
        "phone": user.get("phone", ""),
        "avatar_url": user.get("avatar_url", ""),
        "rating": user.get("rating", 0),
        "verified_phone": user.get("verified_phone", False),
        "verified_id": user.get("verified_id", False),
        "access_token": access_token,
        "refresh_token": refresh_token
    }

@api_router.get("/auth/me")
async def get_me(user=Depends(get_current_user)):
    return user

# ============ RIDES ENDPOINTS ============

@api_router.post("/rides")
async def create_ride(input: RideCreate, user=Depends(get_current_user)):
    ride_doc = {
        "driver_id": user["id"],
        "driver_name": user["name"],
        "driver_avatar": user.get("avatar_url", ""),
        "driver_rating": user.get("rating", 0),
        "departure": input.departure,
        "destination": input.destination,
        "departure_lat": input.departure_lat,
        "departure_lng": input.departure_lng,
        "destination_lat": input.destination_lat,
        "destination_lng": input.destination_lng,
        "intermediate_stops": input.intermediate_stops,
        "date": input.date,
        "time": input.time,
        "vehicle": input.vehicle,
        "price": input.price,
        "front_seat_price": input.front_seat_price or input.price,
        "back_seat_price": input.back_seat_price or input.price,
        "available_seats": input.available_seats,
        "booked_seats": 0,
        "accept_packages": input.accept_packages,
        "package_price_s": input.package_price_s,
        "package_price_m": input.package_price_m,
        "package_price_l": input.package_price_l,
        "preferences": input.preferences,
        "status": "active",
        "passengers": [],
        "packages": [],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    result = await db.rides.insert_one(ride_doc)
    ride_doc["id"] = str(result.inserted_id)
    ride_doc.pop("_id", None)
    return ride_doc

@api_router.get("/rides")
async def list_rides(
    departure: Optional[str] = None,
    destination: Optional[str] = None,
    date: Optional[str] = None,
    min_seats: Optional[int] = None,
    accept_packages: Optional[bool] = None,
    skip: int = 0,
    limit: int = 20
):
    query = {"status": "active"}
    if departure:
        query["departure"] = {"$regex": departure, "$options": "i"}
    if destination:
        query["destination"] = {"$regex": destination, "$options": "i"}
    if date:
        query["date"] = date
    if min_seats:
        query["available_seats"] = {"$gte": min_seats}
    if accept_packages:
        query["accept_packages"] = True

    cursor = db.rides.find(query).sort("created_at", -1).skip(skip).limit(limit)
    rides = []
    async for ride in cursor:
        rides.append(serialize_doc(ride))
    return rides

@api_router.get("/rides/driver/mine")
async def get_driver_rides(user=Depends(get_current_user)):
    cursor = db.rides.find({"driver_id": user["id"]}).sort("created_at", -1)
    rides = []
    async for ride in cursor:
        rides.append(serialize_doc(ride))
    return rides

@api_router.get("/rides/{ride_id}")
async def get_ride(ride_id: str):
    ride = await db.rides.find_one({"_id": ObjectId(ride_id)})
    if not ride:
        raise HTTPException(status_code=404, detail="Ride not found")
    return serialize_doc(ride)

@api_router.put("/rides/{ride_id}")
async def update_ride(ride_id: str, input: RideCreate, user=Depends(get_current_user)):
    ride = await db.rides.find_one({"_id": ObjectId(ride_id)})
    if not ride:
        raise HTTPException(status_code=404, detail="Ride not found")
    if ride["driver_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    update_data = input.dict(exclude_unset=True)
    await db.rides.update_one({"_id": ObjectId(ride_id)}, {"$set": update_data})
    return {"message": "Ride updated"}

@api_router.delete("/rides/{ride_id}")
async def delete_ride(ride_id: str, user=Depends(get_current_user)):
    ride = await db.rides.find_one({"_id": ObjectId(ride_id)})
    if not ride:
        raise HTTPException(status_code=404, detail="Ride not found")
    if ride["driver_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    await db.rides.update_one({"_id": ObjectId(ride_id)}, {"$set": {"status": "cancelled"}})
    return {"message": "Ride cancelled"}

# ============ BOOKINGS ENDPOINTS ============

@api_router.post("/bookings")
async def create_booking(input: BookingCreate, user=Depends(get_current_user)):
    ride = await db.rides.find_one({"_id": ObjectId(input.ride_id)})
    if not ride:
        raise HTTPException(status_code=404, detail="Ride not found")
    if ride["available_seats"] < input.seats:
        raise HTTPException(status_code=400, detail="Not enough seats")

    price = ride["back_seat_price"] if input.seat_type == "back" else ride["front_seat_price"]
    booking_doc = {
        "ride_id": input.ride_id,
        "passenger_id": user["id"],
        "passenger_name": user["name"],
        "passenger_avatar": user.get("avatar_url", ""),
        "driver_id": ride["driver_id"],
        "seats": input.seats,
        "seat_type": input.seat_type,
        "price": price * input.seats,
        "pickup_note": input.pickup_note,
        "pickup_lat": input.pickup_lat,
        "pickup_lng": input.pickup_lng,
        "status": "pending",
        "departure": ride["departure"],
        "destination": ride["destination"],
        "date": ride["date"],
        "time": ride["time"],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    result = await db.bookings.insert_one(booking_doc)
    booking_doc["id"] = str(result.inserted_id)
    booking_doc.pop("_id", None)
    return booking_doc

@api_router.get("/bookings/mine")
async def get_my_bookings(user=Depends(get_current_user)):
    cursor = db.bookings.find({"passenger_id": user["id"]}).sort("created_at", -1)
    bookings = []
    async for b in cursor:
        bookings.append(serialize_doc(b))
    return bookings

@api_router.get("/bookings/ride/{ride_id}")
async def get_ride_bookings(ride_id: str, user=Depends(get_current_user)):
    cursor = db.bookings.find({"ride_id": ride_id})
    bookings = []
    async for b in cursor:
        bookings.append(serialize_doc(b))
    return bookings

@api_router.put("/bookings/{booking_id}/status")
async def update_booking_status(booking_id: str, status: str, user=Depends(get_current_user)):
    booking = await db.bookings.find_one({"_id": ObjectId(booking_id)})
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    await db.bookings.update_one(
        {"_id": ObjectId(booking_id)},
        {"$set": {"status": status}}
    )
    if status == "accepted":
        await db.rides.update_one(
            {"_id": ObjectId(booking["ride_id"])},
            {
                "$inc": {"booked_seats": booking["seats"], "available_seats": -booking["seats"]},
                "$push": {"passengers": {"id": booking["passenger_id"], "name": booking["passenger_name"]}}
            }
        )
    return {"message": f"Booking {status}"}

# ============ PACKAGES ENDPOINTS ============

@api_router.post("/packages")
async def create_package(input: PackageCreate, user=Depends(get_current_user)):
    size_prices = {"S": 15, "M": 30, "L": 50}
    price = size_prices.get(input.size, 30)

    if input.ride_id:
        ride = await db.rides.find_one({"_id": ObjectId(input.ride_id)})
        if ride:
            price_key = f"package_price_{input.size.lower()}"
            if ride.get(price_key):
                price = ride[price_key]

    pin = str(uuid.uuid4().int)[:6]
    pkg_doc = {
        "sender_id": user["id"],
        "sender_name": user["name"],
        "ride_id": input.ride_id,
        "driver_id": None,
        "size": input.size,
        "departure": input.departure,
        "destination": input.destination,
        "departure_lat": input.departure_lat,
        "departure_lng": input.departure_lng,
        "destination_lat": input.destination_lat,
        "destination_lng": input.destination_lng,
        "receiver_name": input.receiver_name,
        "receiver_phone": input.receiver_phone,
        "description": input.description,
        "price": price,
        "pin": pin,
        "status": "pending",
        "created_at": datetime.now(timezone.utc).isoformat()
    }

    if input.ride_id:
        ride = await db.rides.find_one({"_id": ObjectId(input.ride_id)})
        if ride:
            pkg_doc["driver_id"] = ride["driver_id"]

    result = await db.packages.insert_one(pkg_doc)
    pkg_doc["id"] = str(result.inserted_id)
    pkg_doc.pop("_id", None)
    return pkg_doc

@api_router.get("/packages/mine")
async def get_my_packages(user=Depends(get_current_user)):
    cursor = db.packages.find({"sender_id": user["id"]}).sort("created_at", -1)
    packages = []
    async for p in cursor:
        packages.append(serialize_doc(p))
    return packages

@api_router.get("/packages/driver")
async def get_driver_packages(user=Depends(get_current_user)):
    cursor = db.packages.find({"driver_id": user["id"]}).sort("created_at", -1)
    packages = []
    async for p in cursor:
        packages.append(serialize_doc(p))
    return packages

@api_router.get("/packages/available")
async def get_available_packages(
    departure: Optional[str] = None,
    destination: Optional[str] = None
):
    query = {"status": "pending", "ride_id": None}
    if departure:
        query["departure"] = {"$regex": departure, "$options": "i"}
    if destination:
        query["destination"] = {"$regex": destination, "$options": "i"}
    cursor = db.packages.find(query).sort("created_at", -1)
    packages = []
    async for p in cursor:
        packages.append(serialize_doc(p))
    return packages

@api_router.put("/packages/{package_id}/status")
async def update_package_status(package_id: str, status: str, user=Depends(get_current_user)):
    await db.packages.update_one(
        {"_id": ObjectId(package_id)},
        {"$set": {"status": status}}
    )
    return {"message": f"Package {status}"}

@api_router.put("/packages/{package_id}/assign")
async def assign_package_driver(package_id: str, user=Depends(get_current_user)):
    await db.packages.update_one(
        {"_id": ObjectId(package_id)},
        {"$set": {"driver_id": user["id"], "status": "accepted"}}
    )
    return {"message": "Package assigned to driver"}

# ============ MESSAGES ENDPOINTS ============

@api_router.post("/messages")
async def send_message(input: MessageCreate, user=Depends(get_current_user)):
    msg_doc = {
        "sender_id": user["id"],
        "sender_name": user["name"],
        "ride_id": input.ride_id,
        "recipient_id": input.recipient_id,
        "content": input.content,
        "chat_type": input.chat_type,
        "read": False,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    result = await db.messages.insert_one(msg_doc)
    msg_doc["id"] = str(result.inserted_id)
    msg_doc.pop("_id", None)
    return msg_doc

@api_router.get("/messages/ride/{ride_id}")
async def get_ride_messages(ride_id: str, user=Depends(get_current_user)):
    cursor = db.messages.find({
        "ride_id": ride_id,
        "chat_type": "group"
    }).sort("created_at", 1)
    messages = []
    async for m in cursor:
        messages.append(serialize_doc(m))
    return messages

@api_router.get("/messages/private/{other_user_id}")
async def get_private_messages(other_user_id: str, user=Depends(get_current_user)):
    cursor = db.messages.find({
        "chat_type": "private",
        "$or": [
            {"sender_id": user["id"], "recipient_id": other_user_id},
            {"sender_id": other_user_id, "recipient_id": user["id"]}
        ]
    }).sort("created_at", 1)
    messages = []
    async for m in cursor:
        messages.append(serialize_doc(m))
    return messages

@api_router.get("/messages/conversations")
async def get_conversations(user=Depends(get_current_user)):
    pipeline = [
        {"$match": {"$or": [{"sender_id": user["id"]}, {"recipient_id": user["id"]}]}},
        {"$sort": {"created_at": -1}},
        {"$group": {
            "_id": {"$cond": [
                {"$eq": ["$chat_type", "group"]},
                "$ride_id",
                {"$cond": [{"$eq": ["$sender_id", user["id"]]}, "$recipient_id", "$sender_id"]}
            ]},
            "last_message": {"$first": "$$ROOT"},
            "unread_count": {"$sum": {"$cond": [
                {"$and": [{"$ne": ["$sender_id", user["id"]]}, {"$eq": ["$read", False]}]},
                1, 0
            ]}}
        }},
        {"$sort": {"last_message.created_at": -1}},
        {"$limit": 50}
    ]
    conversations = []
    async for conv in db.messages.aggregate(pipeline):
        doc = conv["last_message"]
        doc["id"] = str(doc["_id"])
        del doc["_id"]
        for k, v in doc.items():
            if isinstance(v, ObjectId):
                doc[k] = str(v)
            elif isinstance(v, datetime):
                doc[k] = v.isoformat()
        conversations.append({
            "conversation_id": str(conv["_id"]),
            "last_message": doc,
            "unread_count": conv["unread_count"]
        })
    return conversations

# ============ REVIEWS ENDPOINTS ============

@api_router.post("/reviews")
async def create_review(input: ReviewCreate, user=Depends(get_current_user)):
    review_doc = {
        "reviewer_id": user["id"],
        "reviewer_name": user["name"],
        "target_user_id": input.target_user_id,
        "ride_id": input.ride_id,
        "rating": input.rating,
        "comment": input.comment,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.reviews.insert_one(review_doc)

    # Update user rating
    pipeline = [
        {"$match": {"target_user_id": input.target_user_id}},
        {"$group": {"_id": None, "avg_rating": {"$avg": "$rating"}, "count": {"$sum": 1}}}
    ]
    result = await db.reviews.aggregate(pipeline).to_list(1)
    if result:
        avg = round(result[0]["avg_rating"], 1)
        count = result[0]["count"]
        await db.users.update_one(
            {"_id": ObjectId(input.target_user_id)},
            {"$set": {"rating": avg, "rating_count": count}}
        )

    review_doc["id"] = str(review_doc.pop("_id", ""))
    return review_doc

@api_router.get("/reviews/{user_id}")
async def get_user_reviews(user_id: str):
    cursor = db.reviews.find({"target_user_id": user_id}).sort("created_at", -1)
    reviews = []
    async for r in cursor:
        reviews.append(serialize_doc(r))
    return reviews

# ============ PROFILE ENDPOINTS ============

@api_router.get("/profile/{user_id}")
async def get_profile(user_id: str):
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user["id"] = str(user["_id"])
    del user["_id"]
    user.pop("password_hash", None)
    return user

@api_router.put("/profile")
async def update_profile(input: ProfileUpdate, user=Depends(get_current_user)):
    update_data = {k: v for k, v in input.dict(exclude_unset=True).items() if v is not None}
    if update_data:
        await db.users.update_one(
            {"_id": ObjectId(user["id"])},
            {"$set": update_data}
        )
    updated = await db.users.find_one({"_id": ObjectId(user["id"])})
    updated["id"] = str(updated["_id"])
    del updated["_id"]
    updated.pop("password_hash", None)
    return updated

# ============ DIRECTIONS (Mapbox) ============

@api_router.post("/directions")
async def get_directions(origin_lng: float, origin_lat: float, dest_lng: float, dest_lat: float):
    token = os.environ.get("MAPBOX_ACCESS_TOKEN", "")
    url = f"https://api.mapbox.com/directions/v5/mapbox/driving/{origin_lng},{origin_lat};{dest_lng},{dest_lat}"
    params = {
        "geometries": "geojson",
        "steps": "true",
        "overview": "full",
        "access_token": token
    }
    async with httpx.AsyncClient() as http_client:
        response = await http_client.get(url, params=params)
        if response.status_code != 200:
            raise HTTPException(status_code=502, detail="Mapbox API error")
        data = response.json()
        if data.get("code") != "Ok" or not data.get("routes"):
            raise HTTPException(status_code=400, detail="No route found")
        route = data["routes"][0]
        return {
            "geometry": route["geometry"],
            "distance": route["distance"],
            "duration": route["duration"]
        }

@api_router.get("/geocode")
async def geocode(query: str):
    token = os.environ.get("MAPBOX_ACCESS_TOKEN", "")
    url = f"https://api.mapbox.com/geocoding/v5/mapbox.places/{query}.json"
    params = {
        "access_token": token,
        "country": "ro",
        "limit": 5,
        "language": "ro"
    }
    async with httpx.AsyncClient() as http_client:
        response = await http_client.get(url, params=params)
        if response.status_code != 200:
            raise HTTPException(status_code=502, detail="Geocoding error")
        data = response.json()
        results = []
        for feature in data.get("features", []):
            results.append({
                "name": feature["place_name"],
                "lng": feature["center"][0],
                "lat": feature["center"][1]
            })
        return results

# ============ SEED DATA ============

@api_router.get("/seed")
async def seed_data():
    """Seed demo data for testing"""
    # Create demo driver
    driver_exists = await db.users.find_one({"email": "driver@go2.ro"})
    if not driver_exists:
        driver_doc = {
            "email": "driver@go2.ro",
            "password_hash": hash_password("Driver123!"),
            "name": "Andrei Popescu",
            "phone": "+40712345678",
            "avatar_url": "",
            "vehicles": [{"model": "Dacia Logan", "color": "Gri", "plate": "B-123-ABC", "year": 2022}],
            "preferences": ["muzica", "no_smoking", "pet_friendly"],
            "bio": "Șofer experimentat, cursa regulată București-Cluj",
            "rating": 4.8,
            "rating_count": 47,
            "verified_phone": True,
            "verified_id": True,
            "role": "user",
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        driver_result = await db.users.insert_one(driver_doc)
        driver_id = str(driver_result.inserted_id)

        # Create demo rides
        rides = [
            {
                "driver_id": driver_id,
                "driver_name": "Andrei Popescu",
                "driver_avatar": "",
                "driver_rating": 4.8,
                "departure": "București",
                "destination": "Cluj-Napoca",
                "departure_lat": 44.4268,
                "departure_lng": 26.1025,
                "destination_lat": 46.7712,
                "destination_lng": 23.6236,
                "intermediate_stops": ["Pitești", "Sibiu"],
                "date": (datetime.now(timezone.utc) + timedelta(days=1)).strftime("%Y-%m-%d"),
                "time": "08:00",
                "vehicle": "Dacia Logan",
                "price": 65,
                "front_seat_price": 75,
                "back_seat_price": 60,
                "available_seats": 3,
                "booked_seats": 0,
                "accept_packages": True,
                "package_price_s": 15,
                "package_price_m": 30,
                "package_price_l": 50,
                "preferences": ["no_smoking", "pet_friendly"],
                "status": "active",
                "passengers": [],
                "packages": [],
                "created_at": datetime.now(timezone.utc).isoformat()
            },
            {
                "driver_id": driver_id,
                "driver_name": "Andrei Popescu",
                "driver_avatar": "",
                "driver_rating": 4.8,
                "departure": "Cluj-Napoca",
                "destination": "Timișoara",
                "departure_lat": 46.7712,
                "departure_lng": 23.6236,
                "destination_lat": 45.7489,
                "destination_lng": 21.2087,
                "intermediate_stops": ["Alba Iulia", "Deva"],
                "date": (datetime.now(timezone.utc) + timedelta(days=2)).strftime("%Y-%m-%d"),
                "time": "14:00",
                "vehicle": "Dacia Logan",
                "price": 55,
                "front_seat_price": 65,
                "back_seat_price": 50,
                "available_seats": 4,
                "booked_seats": 0,
                "accept_packages": True,
                "package_price_s": 10,
                "package_price_m": 25,
                "package_price_l": 45,
                "preferences": ["muzica"],
                "status": "active",
                "passengers": [],
                "packages": [],
                "created_at": datetime.now(timezone.utc).isoformat()
            },
            {
                "driver_id": driver_id,
                "driver_name": "Andrei Popescu",
                "driver_avatar": "",
                "driver_rating": 4.8,
                "departure": "Iași",
                "destination": "București",
                "departure_lat": 47.1585,
                "departure_lng": 27.6014,
                "destination_lat": 44.4268,
                "destination_lng": 26.1025,
                "intermediate_stops": ["Bacău", "Buzău"],
                "date": (datetime.now(timezone.utc) + timedelta(days=3)).strftime("%Y-%m-%d"),
                "time": "06:00",
                "vehicle": "Dacia Logan",
                "price": 70,
                "front_seat_price": 80,
                "back_seat_price": 65,
                "available_seats": 2,
                "booked_seats": 1,
                "accept_packages": False,
                "package_price_s": None,
                "package_price_m": None,
                "package_price_l": None,
                "preferences": ["no_smoking", "ladies_only"],
                "status": "active",
                "passengers": [],
                "packages": [],
                "created_at": datetime.now(timezone.utc).isoformat()
            }
        ]
        await db.rides.insert_many(rides)

    return {"message": "Demo data seeded successfully"}

# ============ STARTUP ============

@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.rides.create_index([("departure", 1), ("destination", 1)])
    await db.rides.create_index("driver_id")
    await db.rides.create_index("status")
    await db.bookings.create_index("passenger_id")
    await db.bookings.create_index("ride_id")
    await db.packages.create_index("sender_id")
    await db.packages.create_index("driver_id")
    await db.messages.create_index([("ride_id", 1), ("created_at", 1)])
    await db.reviews.create_index("target_user_id")

    # Seed admin
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@go2.ro")
    admin_password = os.environ.get("ADMIN_PASSWORD", "Go2Admin123!")
    existing = await db.users.find_one({"email": admin_email})
    if not existing:
        await db.users.insert_one({
            "email": admin_email,
            "password_hash": hash_password(admin_password),
            "name": "Admin",
            "phone": "",
            "avatar_url": "",
            "vehicles": [],
            "preferences": [],
            "bio": "",
            "rating": 0,
            "rating_count": 0,
            "verified_phone": True,
            "verified_id": True,
            "role": "admin",
            "created_at": datetime.now(timezone.utc).isoformat()
        })

    logging.info("go2 API started successfully")

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
