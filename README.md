# StayNight - Budget Short-Stay Room Finder for India

> **College Assignment Project** | 5-Day Guided Build  
> **Tech Stack**: React (Vite) + Node.js (Express) + MySQL + JWT + Leaflet + Razorpay + Cloudinary

---

## 📌 Project Overview
Students traveling for entrance exams (NEET, JEE, GATE, UPSC) and solo/duo budget travelers often need a clean, cheap room for just 1–2 nights. Hostel owners have vacant basic rooms but no simple platform to list them. **StayNight** connects budget travelers with verified hostel rooms across Indian cities.

---

## 🗂️ Project Structure

```text
HRooms/
├── package.json                 # Root npm scripts to run client & server
├── .gitignore                   # Ignores node_modules, .env, uploads
├── README.md                    # Project documentation & setup guide
│
├── server/                      # Node.js + Express Backend
│   ├── package.json             # Server dependencies (express, mysql2, etc.)
│   ├── .env.example             # Environment template
│   ├── .env                     # Local environment config
│   ├── server.js                # Server entry point (starts Express on :5000)
│   ├── uploads/                 # Local uploaded images directory (static)
│   └── src/
│       ├── app.js               # Express app config (CORS, body-parser, routes)
│       ├── config/
│       │   ├── db.js            # MySQL connection pool (mysql2/promise)
│       │   └── cloudinary.js    # Cloudinary config with fallback to local storage
│       ├── db/
│       │   ├── schema.sql       # Table definitions & relational constraints
│       │   ├── migrate.js       # Migration runner (creates DB and tables)
│       │   └── seed.js          # Seed places (exam centers, colleges, stations)
│       ├── controllers/
│       │   ├── authController.js# Register, login, user session
│       │   └── roomController.js# Create room, get my rooms, update, delete
│       ├── middleware/
│       │   ├── auth.js          # Central JWT auth & RBAC (Owner/Customer)
│       │   ├── errorHandler.js  # Centralized error handler
│       │   └── upload.js        # Multer image upload + Cloudinary/local fallback
│       ├── models/
│       │   ├── userModel.js     # User SQL queries
│       │   └── roomModel.js     # Room & Room Images SQL queries
│       └── routes/
│           ├── authRoutes.js    # /api/auth routes
│           └── roomRoutes.js    # /api/rooms routes
│
└── client/                      # React (Vite) Frontend
    ├── package.json             # React, React Router, Axios, Lucide
    ├── vite.config.js           # Vite dev server with proxy to /api
    ├── index.html               # Mobile-responsive HTML template
    └── src/
        ├── index.css            # Mobile-first clean stylesheet
        ├── main.jsx             # React DOM entry point
        ├── App.jsx              # Main routing & application layout
        ├── context/
        │   └── AuthContext.jsx  # React Context for user authentication state
        ├── components/
        │   ├── Navbar.jsx       # Header & navigation bar with role badges & Search link
        │   ├── Footer.jsx       # Footer component
        │   └── ProtectedRoute.jsx # Role-based route guard
        ├── pages/
        │   ├── Home.jsx         # Landing page with hero search & exam hub explorer
        │   ├── Rooms.jsx        # (Phase 3) Search, multi-criteria filters & pagination
        │   ├── Login.jsx        # Login page with demo auto-fill shortcuts
        │   ├── Register.jsx     # Registration page with Customer/Owner switch
        │   ├── OwnerDashboard.jsx # Hostel Owner room management portal
        │   ├── AddRoom.jsx      # Room onboarding form with image upload
        │   └── RoomDetail.jsx   # (Phase 3) Single room details, lightbox gallery & host actions
        └── services/
            └── api.js           # Axios instance with auth & room services
```

---

## 🗄️ Database Tables (`staynight_db`)

1. **`users`**:
   - `id`, `name`, `email`, `password_hash`, `phone`, `gender` (`male` | `female` | `other`), `role` (`customer` | `owner`), `created_at`
2. **`rooms`**:
   - `id`, `owner_id` (FK ➔ `users.id`), `title`, `description`, `price_per_night`, `address`, `city`, `latitude`, `longitude`, `is_available`, `gender_allowed` (`male` | `female` | `any`), `created_at`
3. **`room_images`**:
   - `id`, `room_id` (FK ➔ `rooms.id`), `image_url`, `created_at`
4. **`places`**:
   - `id`, `name`, `type` (`exam_center` | `college` | `railway` | `airport` | `attraction`), `city`, `latitude`, `longitude`, `created_at`
5. **`bookings`**:
   - `id`, `room_id` (FK ➔ `rooms.id`), `customer_id` (FK ➔ `users.id`), `check_in`, `check_out`, `total_amount`, `status` (`pending` | `confirmed` | `cancelled`), `payment_id`, `created_at`
6. **`refresh_tokens`**:
   - `id`, `user_id` (FK ➔ `users.id`), `token`, `expires_at`, `created_at`

---

## 📡 Phase 3 API Endpoints & Capabilities

### 🏨 Room Management & Discovery (`/api/rooms`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/rooms` | Public | List rooms with search keyword, city, price range, gender filter, sorting & pagination |
| `GET` | `/api/rooms/cities` | Public | Get distinct cities with available room counts |
| `GET` | `/api/rooms/:id` | Public | Single room details with images & host contact info |
| `GET` | `/api/rooms/:id/similar` | Public | Get up to 3 similar rooms located in the same city |
| `GET` | `/api/rooms/:id/nearby-places` | Public | (Phase 4) Get exam centers, colleges & transit hubs with Haversine distance & commute times |
| `GET` | `/api/rooms/my-rooms` | Owner Only | Get all rooms listed by the logged-in owner |
| `POST` | `/api/rooms` | Owner Only | List a new room (supports up to 5 image uploads or URLs) |
| `PUT` | `/api/rooms/:id` | Owner Only | Update room details or toggle availability |
| `DELETE` | `/api/rooms/:id` | Owner Only | Delete room listing and associated images |

### 📍 Places & Distance Engine (`/api/places`) - Phase 4
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/places` | Public | Query places with optional `?city=` and `?type=` filters |
| `GET` | `/api/places/nearby` | Public | Find landmarks near coordinates with `?latitude=&longitude=&radius=` |
| `GET` | `/api/places/room/:id` | Public | Calculate distances and commute estimates from a room to seeded places |

### 💳 Bookings & Razorpay Payments (`/api/bookings`) - Phase 5
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/bookings` | Student Only | Initialize room booking with date collision check & generate Razorpay order |
| `POST` | `/api/bookings/verify-payment` | Student Only | Verify Razorpay payment signature & confirm reservation |
| `GET` | `/api/bookings/my-bookings` | Student Only | Get customer booking history with countdowns & printable receipts |
| `GET` | `/api/bookings/owner-reservations` | Owner Only | Get all reservations for owner's properties & total revenue analytics |
| `GET` | `/api/bookings/:id` | Protected | Get single booking receipt details |
| `PATCH` | `/api/bookings/:id/cancel` | Protected | Cancel booking reservation |

### 🔐 Authentication (`/api/auth`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register as `customer` or `owner`, receives dual tokens (`accessToken` & `refreshToken`) |
| `POST` | `/api/auth/login` | Public | Log in with email & password, receives dual tokens |
| `POST` | `/api/auth/refresh` | Public | Rotates refresh token & issues new 15-minute access token |
| `POST` | `/api/auth/logout` | Public | Revokes refresh token in database |
| `GET` | `/api/auth/me` | Protected | Fetch current logged-in user profile |

---

## 🧪 Automated Testing
Run the comprehensive test suite verifying database connection, Haversine distance engine, auth, Razorpay order creation, payment verification, and host revenue analytics:
```bash
npm test --prefix server
```

---

## 🚀 Quick Setup Instructions

### 1. Install Dependencies
```bash
# In the project root:
npm install --prefix server
npm install --prefix client
```

### 2. Configure Database Credentials
Open `server/.env` and verify your MySQL credentials:
```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=staynight_db
DB_PORT=3306
```

### 3. Run Database Migration & Initial Seed
```bash
# Run migration to create database and tables:
npm run migrate --prefix server

# Seed initial places, demo users, rooms, and sample bookings:
npm run seed --prefix server
```

### 4. Start Development Servers
```bash
# Terminal 1: Start Express backend (Runs on http://localhost:5001)
npm run dev --prefix server

# Terminal 2: Start Vite React frontend (Runs on http://localhost:5173)
npm run dev --prefix client
```

Visit **http://localhost:5173** to view the live app!

### 🔑 Demo Accounts for Testing & Presentation
- **Hostel Owner**: `owner.sharma@staynight.com` / `OwnerPass123!` (Access to Owner Portal, Listings, Reservations & Revenue Analytics)
- **Student Candidate**: `rahul.student@staynight.com` / `StudentPass123!` (Access to My Bookings, Instant Checkout & Receipts)
