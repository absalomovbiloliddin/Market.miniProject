# Market Web (Local Demo)

Simple market web app (backend + minimal frontend) built with Node.js + Express + SQLite.

## Setup

1. Copy `.env.example` to `.env` and adjust values.

2. Install deps:

```bash
npm install
```

3. Start the server:

```bash
npm run dev
```

4. Open http://localhost:4000 in your browser.

## Default Admin

The project will create an admin user on first run using `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`.

## API Overview

- `POST /api/auth/register` - register new user
- `POST /api/auth/login` - login and get JWT
- `GET /api/products` - list products
- `POST /api/orders` - place order (auth required)

## Notes

- Passwords are hashed using bcrypt.
- JWT token is returned on login/register and must be sent as `Authorization: Bearer TOKEN`.
- The frontend is a very basic SPA in `public/` for demo purposes.
