# go2 - Ride-Sharing & Package Delivery App PRD

## Overview
**go2** is a high-performance ride-sharing and peer-to-peer package delivery mobile app built with React Native Expo. It features three distinct modes: Driver (Blue), Passenger (Green), and Sender (Orange), each with dedicated interfaces and functionality.

## Tech Stack
- **Frontend**: React Native Expo (SDK 54), Zustand state management, expo-router file-based navigation
- **Backend**: FastAPI (Python), MongoDB with Motor async driver
- **Auth**: JWT email/password authentication with bcrypt hashing
- **Maps**: Mapbox API (access token configured, backend proxy for directions/geocoding)
- **UI**: Dark theme (#000000 backgrounds), glassmorphism effects, mode-specific accent colors

## Implemented Features (MVP)

### Authentication
- Email/password registration and login
- JWT token-based auth (7-day access tokens)
- Persistent auth state via AsyncStorage
- Admin account seeding on startup

### Hub Screen
- Welcome screen with go2 branding for unauthenticated users
- Authenticated hub with 3 mode selection cards:
  - **Publică Cursa** (Driver - Blue) → Publish rides
  - **Călătorește** (Passenger - Green) → Search rides
  - **Trimite Pachet** (Sender - Orange) → Send packages

### Driver Mode (Blue Accents)
- **Publish Ride**: Route inputs, date/time, price controls, seat selection, preferences chips, package acceptance toggle
- **My Rides**: List of published rides with status badges, route info, booking counts
- **Messages**: Conversation list (group + private)
- **Profile**: User info, ratings, trust badges, travel preferences

### Passenger Mode (Green Accents)
- **Search Rides**: Search by departure/destination, filter chips, ride cards with driver info, booking action
- **My Bookings**: Booking list with status tracking (pending/accepted/rejected/completed)
- **Messages**: Conversation list
- **Profile**: User info, ratings, trust badges

### Sender Mode (Orange Accents)
- **Send Package**: T-shirt size selector (S/M/L), route inputs, receiver info, description
- **My Packages**: Package list with status tracking, PIN codes for delivery confirmation
- **Messages**: Conversation list
- **Profile**: User info, ratings, trust badges

### Backend API Endpoints
- Auth: register, login, me
- Rides: CRUD, driver's rides, search with filters
- Bookings: create, user's bookings, status updates
- Packages: create, user's packages, driver packages, available packages
- Messages: send, ride messages, private messages, conversations
- Reviews: create, user reviews
- Profile: get, update
- Directions: Mapbox directions proxy
- Geocoding: Mapbox geocoding proxy

## Design System
- True Black (#000000) backgrounds
- Deep Charcoal (#121212) cards
- Glass overlay effects (rgba(28, 28, 30, 0.65))
- Mode accents: Blue (#0A84FF), Green (#30D158), Orange (#FF9F0A)
- All UI text in Romanian
- 56px touch targets, 14-28px border radius

## API Keys Configured
- Mapbox Access Token (for maps and directions)
- Supabase credentials (stored for future migration)

## Future Enhancements
- Twilio SMS OTP authentication
- Supabase migration (currently using MongoDB)
- Mapbox interactive maps in frontend (native builds)
- Real-time chat with WebSockets
- Stripe Connect payments
- Live driver tracking
- Push notifications
- Tinder-style swipe for ride requests
