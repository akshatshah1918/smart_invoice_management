## Frontend – ERP Admin Dashboard (React + Vite + Tailwind)

### Prerequisites

- Node.js 18+ and npm
- Backend running at `http://localhost:3000`

### Install

```bash
cd frontend
npm install
```

### Run Dev Server

```bash
npm run dev
```

The app will be available at `http://localhost:5173`.

Axios base URL is configured in `src/lib/api.ts`:

- `http://localhost:3000`

### Main Routes

- `/login/superadmin`
- `/login/admin`
- `/login/user`
- `/dashboard`
- `/users`
- `/roles`
- `/permissions`
- `/suppliers`
- `/buyers`
- `/products`
- `/invoices`
- `/payments`
- `/orders`

All authenticated routes are protected by JWT (token stored in `localStorage` as `accessToken`) and use `/auth/me` to resolve the current user, role, and permission keys.

