## Backend – ERP Admin Dashboard (NestJS-style)

### Prerequisites

- Node.js 18+ and npm
- PostgreSQL running locally

### Environment

Create a `.env` file in `backend`:

```bash
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/erp_db?schema=public"
JWT_SECRET="super_secret_jwt_key_change_me"
```

Replace `USER`, `PASSWORD`, and database name as needed.

### Install & Setup

```bash
cd backend
npm install

# Prisma client + migrations + seed
npx prisma generate
npx prisma migrate dev --name init
npm run prisma:seed
```

Seed includes:

- Roles: `SUPER_ADMIN`, `ADMIN`, `EMPLOYEE`
- Full permission set with Role ↔ Permission mappings
- Default Super Admin user:
  - Email: `superadmin@gmail.com`
  - Password: `Admin@123`
- Buyers, Suppliers, Products, Invoices (draft + completed)

### Run Backend

```bash
npm run start:dev
```

The API will be available at `http://localhost:3000`.

Key endpoints (JWT protected unless `auth`):

- `POST /auth/login`
- `GET /auth/me`
- `GET /dashboard/stats`
- `GET/POST/PUT/PATCH/DELETE /users`
- `GET/POST/PUT/PATCH/DELETE /buyers`
- `GET/POST/PUT/PATCH/DELETE /suppliers`
- `GET/POST/PUT/PATCH/DELETE /products`
- `GET/POST/PUT/DELETE /roles`
- `PUT /roles/:id/permissions`
- `GET/POST/PUT/DELETE /permissions`

