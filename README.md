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
│   └── src/
│       ├── app.js               # Express app config (CORS, body-parser, routes)
│       ├── config/
│       │   └── db.js            # MySQL connection pool (mysql2/promise)
│       ├── db/
│       │   ├── schema.sql       # Table definitions & relational constraints
│       │   ├── migrate.js       # Migration runner (creates DB and tables)
│       │   └── seed.js          # Seed places (exam centers, colleges, stations)
│       ├── controllers/         # (Phase 2: Auth & room controllers)
│       ├── middleware/          # Central error handler & JWT auth middleware
│       ├── models/              # Data query helpers
│       └── routes/              # Express API route modules
│
└── client/                      # React (Vite) Frontend
    ├── package.json             # React, React Router, Axios, Lucide
    ├── vite.config.js           # Vite dev server with proxy to /api
    ├── index.html               # Mobile-responsive HTML template
    └── src/
        ├── index.css            # Mobile-first clean stylesheet
        ├── main.jsx             # React DOM entry point
        ├── App.jsx              # Main routing & application layout
        ├── components/
        │   ├── Navbar.jsx       # Header & navigation bar
        │   └── Footer.jsx       # Footer component
        ├── pages/
        │   └── Home.jsx         # Landing page & Phase 1 verification dashboard
        └── services/
            └── api.js           # Axios instance with interceptors
```

---

## 🗄️ Database Tables (`staynight_db`)

1. **`users`**:
   - `id`, `name`, `email`, `password_hash`, `phone`, `role` (`customer` | `owner`), `created_at`
2. **`rooms`**:
   - `id`, `owner_id` (FK ➔ `users.id`), `title`, `description`, `price_per_night`, `address`, `city`, `latitude`, `longitude`, `is_available`, `created_at`
3. **`room_images`**:
   - `id`, `room_id` (FK ➔ `rooms.id`), `image_url`, `created_at`
4. **`places`**:
   - `id`, `name`, `type` (`exam_center` | `college` | `railway` | `airport` | `attraction`), `city`, `latitude`, `longitude`, `created_at`
5. **`bookings`**:
   - `id`, `room_id` (FK ➔ `rooms.id`), `customer_id` (FK ➔ `users.id`), `check_in`, `check_out`, `total_amount`, `status` (`pending` | `confirmed` | `cancelled`), `payment_id`, `created_at`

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

# Seed initial places (exam centers, colleges, stations):
npm run seed --prefix server
```

### 4. Start Development Servers
```bash
# Terminal 1: Start Express backend (Runs on http://localhost:5000)
npm run dev --prefix server

# Terminal 2: Start Vite React frontend (Runs on http://localhost:5173)
npm run dev --prefix client
```

Visit **http://localhost:5173** to view the live app and check the Phase 1 system health status!
