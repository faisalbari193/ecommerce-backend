# E-Commerce Backend --- System Design

A secure, scalable, multi-vendor e-commerce backend built with Node.js,
Express.js, MongoDB, Redis, and CommonJS.

## 1. Project Overview

This project supports three roles:

-   **Admin:** manages users, merchants, products, categories, and all
    orders.
-   **Merchant:** manages own store, products, inventory, and merchant
    orders.
-   **User / Customer:** browses products, manages cart, places orders,
    and manages own profile.

### Architecture decisions

-   Architecture: Modular Monolith
-   Design pattern: Feature-based modules + MVC + Service Layer
-   Runtime: Node.js
-   Framework: Express.js
-   Module system: CommonJS
-   Database: MongoDB Atlas
-   ODM: Mongoose
-   Authentication: Stateful authentication with `express-session`
-   Session storage: Redis using `connect-redis`
-   Password hashing: `bcrypt` / `bcryptjs`
-   Image storage: Cloudinary
-   Email: Nodemailer
-   API style: REST API
-   API testing: Postman
-   Automated testing: Jest (planned)

**Why Modular Monolith?**

All modules run inside one backend application, but each feature has its
own files and responsibilities. This keeps development and deployment
simple while keeping code organized. If the project grows significantly,
selected modules can later move into separate services.

------------------------------------------------------------------------

## 2. High-Level System Architecture

``` mermaid
flowchart TD
    A[React / Next.js Client] --> B[Express API Entry Point]
    B --> C[Security Layer: CORS, Helmet, Rate Limit]
    C --> D[Middleware Layer]
    D --> D1[Session Authentication]
    D --> D2[Role-Based Access Control]
    D --> D3[Request Validation]
    D --> D4[Central Error Handling]
    D1 --> E[Feature Modules]
    D2 --> E
    D3 --> E
    E --> F[Controller]
    F --> G[Service Layer]
    G --> H[Mongoose Models]
    H --> I[(MongoDB Atlas)]
    G --> J[(Redis)]
    G --> K[Cloudinary]
    G --> L[Nodemailer]
```

### Main request flow

1.  Client sends HTTP request.
2.  Express receives request.
3.  Security middleware checks request.
4.  Session middleware loads session from Redis.
5.  Authentication middleware checks logged-in user.
6.  RBAC middleware checks role and permission.
7.  Validation middleware checks request data.
8.  Controller receives validated request.
9.  Service executes business logic.
10. Model reads/writes MongoDB.
11. Controller returns API response.

------------------------------------------------------------------------

## 3. Main Backend Modules

### 3.1 Authentication

Responsibilities:

-   User registration
-   User login
-   Password hashing with bcrypt
-   Email verification
-   Forgot password
-   Reset password
-   Create and regenerate sessions
-   Logout
-   Session expiration
-   Session revocation

### 3.2 Users

Responsibilities:

-   Get own profile
-   Update profile
-   Update profile photo
-   Change password
-   Delete own account
-   Admin user listing
-   Admin user details
-   Admin user status management

### 3.3 Merchants

Responsibilities:

-   Merchant application
-   Store profile
-   Store name and description
-   Store logo and banner
-   Admin approval
-   Admin rejection
-   Merchant suspension
-   Merchant activation
-   Merchant sales reporting

Merchant statuses:

-   `pending`
-   `approved`
-   `rejected`
-   `suspended`

Only approved and active merchants can publish products and manage store
operations.

### 3.4 Products

Responsibilities:

-   Create product
-   Get all active products
-   Get single product
-   Update product
-   Delete product
-   Upload multiple product images
-   Search products
-   Filter by category, price, stock, and merchant
-   Pagination
-   Sorting
-   Inventory management

Important product fields:

-   `name`
-   `slug`
-   `description`
-   `images`
-   `price`
-   `discount`
-   `stockQuantity`
-   `stockStatus`
-   `isActive`
-   `category`
-   `merchant`

Merchant can update/delete only own products. Admin can manage all
products.

### 3.5 Categories

Responsibilities:

-   Create category
-   Get all categories
-   Get single category
-   Update category
-   Delete category
-   Manage category slug
-   Activate/deactivate category

Category management is Admin-only.

### 3.6 Cart

Responsibilities:

-   Add product to cart
-   Get cart
-   Update item quantity
-   Remove cart item
-   Clear cart
-   Calculate subtotal
-   Validate product status and stock before checkout

### 3.7 Orders

Responsibilities:

-   Create order
-   Get own orders
-   Get order details
-   Admin: view all orders
-   Merchant: view own merchant orders
-   Update order status
-   Filter orders by date
-   Track order
-   Calculate totals and discounts

Order statuses:

-   `pending`
-   `confirmed`
-   `processing`
-   `shipped`
-   `delivered`
-   `cancelled`
-   `returned`

Order ownership and merchant permissions must be checked before reading
or updating an order.

### 3.8 Email

Responsibilities:

-   Registration confirmation
-   Email verification
-   Password reset
-   Merchant application notification
-   Merchant approval/rejection notification
-   Order confirmation
-   Order status update

------------------------------------------------------------------------

## 4. Authentication Architecture

This project uses **stateful authentication**, not JWT-based stateless
authentication.

-   `express-session` manages session lifecycle.
-   `connect-redis` stores session data in Redis.
-   Browser stores the session identifier in an HTTP-only cookie.
-   Server validates session on protected requests.

### Authentication diagram

``` mermaid
flowchart TD
    A[Client Login] --> B[POST /api/auth/login]
    B --> C[Validate Email and Password]
    C --> D[Find User in MongoDB]
    D --> E[bcrypt.compare]
    E --> F{Credentials Valid?}
    F -->|No| G[401 Unauthorized]
    F -->|Yes| H[Regenerate Existing Session]
    H --> I[Create New Session]
    I --> J[Save Session in Redis]
    J --> K[Send HTTP-only Cookie]
    K --> L[Client Authenticated]
    L --> M[Protected API Request]
    M --> N[Redis Session Validation]
    N --> O[Check User Role]
    O --> P{Authorized?}
    P -->|Yes| Q[Controller]
    P -->|No| R[403 Forbidden]
```

### Registration flow

1.  Client submits name, email, password, and optional profile photo.
2.  Backend validates input.
3.  Backend checks whether email already exists.
4.  Password is hashed using bcrypt.
5.  User is saved in MongoDB.
6.  Verification email is sent.
7.  User verifies email.

### Login flow

1.  Client submits email and password.
2.  Backend finds user in MongoDB.
3.  `bcrypt.compare()` checks password.
4.  Backend regenerates session to prevent session fixation.
5.  Session data is stored in Redis.
6.  Browser receives HTTP-only session cookie.

### Protected request flow

1.  Browser sends session cookie.
2.  `express-session` reads session identifier.
3.  Redis returns stored session data.
4.  Authentication middleware checks session.
5.  Backend loads/checks user and account status as required.
6.  RBAC middleware checks permission.
7.  Request proceeds to controller.

### Logout flow

1.  Client calls logout endpoint.
2.  Server destroys session.
3.  Redis session data is removed.
4.  Session cookie is cleared.

### Session security

-   Use HTTP-only cookies.
-   Use `secure: true` in production with HTTPS.
-   Configure `sameSite` according to frontend/backend deployment.
-   Regenerate session after login.
-   Destroy session on logout.
-   Configure session expiration.
-   Use Redis in production; do not use Express `MemoryStore`.
-   Configure CSRF protection for cookie-based authentication.
-   Restrict Redis network access.
-   Use a strong `SESSION_SECRET`.

------------------------------------------------------------------------

## 5. Role-Based Access Control (RBAC)

``` mermaid
flowchart TD
    A[Authenticated User] --> B{User Role}
    B -->|Admin| C[Admin Dashboard]
    B -->|Merchant| D[Merchant Dashboard]
    B -->|User| E[Customer Dashboard]

    C --> C1[Manage Users]
    C --> C2[Approve Merchants]
    C --> C3[Manage All Products]
    C --> C4[Manage Categories]
    C --> C5[Manage All Orders]

    D --> D1[Manage Own Store]
    D --> D2[Manage Own Products]
    D --> D3[Manage Own Inventory]
    D --> D4[View Own Merchant Orders]

    E --> E1[Browse Products]
    E --> E2[Manage Own Cart]
    E --> E3[Place Orders]
    E --> E4[Manage Own Profile]
```

### Permission rules

**Admin**

-   Manage all users.
-   Approve/reject/suspend merchants.
-   Manage all products.
-   Manage categories.
-   View and manage all orders.
-   Monitor merchant activity.

**Merchant**

-   Manage own store.
-   Create products after approval.
-   Update/delete own products only.
-   Manage own inventory.
-   View orders containing own products.
-   Update authorized merchant order status.

**User / Customer**

-   Browse active products.
-   Manage own cart.
-   Place orders.
-   View own orders.
-   Manage own profile.

### Important authorization checks

-   Never trust role sent by client.
-   Read role from trusted server-side user/session data.
-   Check resource ownership in service/controller.
-   Merchant must not access another merchant's products or orders.
-   Customer must not access another customer's cart or orders.
-   Pending, rejected, or suspended merchant cannot publish products.

------------------------------------------------------------------------

## 6. Database Architecture

### MongoDB collections

``` mermaid
flowchart TD
    U[Users] -->|One user can own one merchant profile| M[Merchants]
    M -->|One merchant has many products| P[Products]
    C[Categories] -->|Referenced by products| P
    U -->|One cart per user| CART[Carts]
    CART -->|Cart items reference products| P
    U -->|One user has many orders| O[Orders]
    O -->|One order has merchant orders/items| MO[Merchant Orders]
    MO -->|Items reference products| P
    MO -->|Belongs to merchant| M
```

### 6.1 Users collection

Suggested fields:

``` js
{
  name: String,
  email: String,
  password: String,
  role: {
    type: String,
    enum: ["admin", "merchant", "user"],
    default: "user"
  },
  profilePhoto: String,
  isVerified: Boolean,
  status: String,
  lastLoginAt: Date
}
```

Never return password hash in API responses.

### 6.2 Merchants collection

Suggested fields:

``` js
{
  user: ObjectId,
  storeName: String,
  description: String,
  logo: String,
  banner: String,
  status: {
    type: String,
    enum: ["pending", "approved", "rejected", "suspended"]
  },
  approvedBy: ObjectId,
  approvedAt: Date
}
```

### 6.3 Products collection

Suggested fields:

``` js
{
  name: String,
  slug: String,
  description: String,
  images: [String],
  price: Number,
  discount: Number,
  stockQuantity: Number,
  stockStatus: String,
  isActive: Boolean,
  category: ObjectId,
  merchant: ObjectId
}
```

### 6.4 Categories collection

Suggested fields:

``` js
{
  name: String,
  slug: String,
  description: String,
  isActive: Boolean
}
```

### 6.5 Carts collection

Suggested fields:

``` js
{
  user: ObjectId,
  items: [
    {
      product: ObjectId,
      quantity: Number
    }
  ]
}
```

Cart price should be recalculated from current product data during
checkout.

### 6.6 Orders collection

Suggested fields:

``` js
{
  user: ObjectId,
  orderNumber: String,
  shippingAddress: Object,
  subtotal: Number,
  discount: Number,
  total: Number,
  paymentStatus: String,
  status: String
}
```

### 6.7 Merchant Orders collection

For multi-vendor checkout, split one customer checkout into
merchant-specific order records.

Suggested fields:

``` js
{
  order: ObjectId,
  merchant: ObjectId,
  customer: ObjectId,
  items: [
    {
      product: ObjectId,
      productName: String,
      quantity: Number,
      price: Number,
      subtotal: Number
    }
  ],
  status: String,
  subtotal: Number
}
```

Store product name and price as order-time snapshots. Product details
may change later, but old order history must remain accurate.

### Database design notes

-   Add indexes for frequently queried fields such as email, slug,
    category, merchant, and order number.
-   Add unique indexes where required, such as user email and product
    slug (subject to slug uniqueness strategy).
-   Use references for relationships.
-   Use MongoDB transactions for checkout and inventory changes.
-   MongoDB transactions require a replica set; MongoDB Atlas supports
    replica-set deployments.

------------------------------------------------------------------------

## 7. Order Processing Flow

``` mermaid
flowchart TD
    A[Customer Cart] --> B[Checkout Request]
    B --> C[Validate Session]
    C --> D[Fetch Current Products from MongoDB]
    D --> E[Check Product Status and Stock]
    E --> F{Stock Available?}
    F -->|No| G[Return Stock Error]
    F -->|Yes| H[Calculate Price on Server]
    H --> I[Start MongoDB Transaction]
    I --> J[Create Parent Order]
    J --> K[Create Merchant Orders]
    K --> L[Update Inventory]
    L --> M[Commit Transaction]
    M --> N[Clear Cart]
    N --> O[Send Order Confirmation]
```

### Checkout rules

1.  Validate customer session.
2.  Fetch current products from DB.
3.  Check product is active.
4.  Check merchant is approved and active.
5.  Validate requested quantities against stock.
6.  Calculate prices and discounts on server.
7.  Create parent order.
8.  Split items into merchant-specific orders.
9.  Reduce inventory safely.
10. Commit transaction.
11. Clear cart.
12. Send confirmation email.

**Critical:** Never trust price, discount, subtotal, or total sent by
client. Recalculate on server.

**Atomicity:** Order creation and inventory update should run in MongoDB
transaction. If any critical operation fails, abort transaction so
partial order/inventory changes do not remain.

### Payment gateway

Payment integration is not part of initial implementation. When added:

-   Do not mark order as paid before verified payment confirmation.
-   Verify payment using gateway's server-side verification/webhook.
-   Make payment callbacks idempotent.
-   Store payment reference and payment status.
-   Handle failed, pending, refunded, and successful payments.

------------------------------------------------------------------------

## 8. Backend Folder Structure

``` text
ecommerce-backend/
│
├── src/
│   ├── config/
│   │   ├── db.js
│   │   ├── redis.js
│   │   ├── cloudinary.js
│   │   ├── session.js
│   │   └── env.js
│   │
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── auth.model.js
│   │   │   ├── auth.controller.js
│   │   │   ├── auth.service.js
│   │   │   ├── auth.routes.js
│   │   │   └── auth.validation.js
│   │   │
│   │   ├── users/
│   │   │   ├── user.model.js
│   │   │   ├── user.controller.js
│   │   │   ├── user.service.js
│   │   │   ├── user.routes.js
│   │   │   └── user.validation.js
│   │   │
│   │   ├── merchants/
│   │   │   ├── merchant.model.js
│   │   │   ├── merchant.controller.js
│   │   │   ├── merchant.service.js
│   │   │   ├── merchant.routes.js
│   │   │   └── merchant.validation.js
│   │   │
│   │   ├── products/
│   │   │   ├── product.model.js
│   │   │   ├── product.controller.js
│   │   │   ├── product.service.js
│   │   │   ├── product.routes.js
│   │   │   └── product.validation.js
│   │   │
│   │   ├── categories/
│   │   │   ├── category.model.js
│   │   │   ├── category.controller.js
│   │   │   ├── category.service.js
│   │   │   ├── category.routes.js
│   │   │   └── category.validation.js
│   │   │
│   │   ├── cart/
│   │   │   ├── cart.model.js
│   │   │   ├── cart.controller.js
│   │   │   ├── cart.service.js
│   │   │   └── cart.routes.js
│   │   │
│   │   ├── orders/
│   │   │   ├── order.model.js
│   │   │   ├── merchantOrder.model.js
│   │   │   ├── order.controller.js
│   │   │   ├── order.service.js
│   │   │   ├── order.routes.js
│   │   │   └── order.validation.js
│   │   │
│   │   └── email/
│   │       ├── email.service.js
│   │       └── email.templates.js
│   │
│   ├── middlewares/
│   │   ├── auth.middleware.js
│   │   ├── role.middleware.js
│   │   ├── merchant.middleware.js
│   │   ├── validate.middleware.js
│   │   ├── upload.middleware.js
│   │   ├── error.middleware.js
│   │   └── notFound.middleware.js
│   │
│   ├── utils/
│   │   ├── apiResponse.js
│   │   ├── asyncHandler.js
│   │   ├── AppError.js
│   │   ├── generateSlug.js
│   │   ├── calculateOrder.js
│   │   └── constants.js
│   │
│   ├── validators/
│   │   └── common.validator.js
│   │
│   ├── routes/
│   │   └── index.js
│   │
│   ├── app.js
│   └── server.js
│
├── tests/
│   ├── auth.test.js
│   ├── product.test.js
│   ├── order.test.js
│   └── merchant.test.js
│
├── uploads/
│
├── .env
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```

------------------------------------------------------------------------

## 9. Responsibility of Each Layer

### `config/`

Contains connection and application configuration:

-   `db.js`: MongoDB connection.
-   `redis.js`: Redis connection.
-   `cloudinary.js`: Cloudinary configuration.
-   `session.js`: Express session configuration.
-   `env.js`: Environment variable validation/configuration.

### `modules/`

Each feature keeps its own model, controller, service, routes, and
validation.

### `middlewares/`

Reusable request-processing functions:

-   `auth.middleware.js`: checks authenticated session.
-   `role.middleware.js`: checks role permissions.
-   `merchant.middleware.js`: checks merchant approval/status and
    ownership where appropriate.
-   `validate.middleware.js`: validates request data.
-   `upload.middleware.js`: handles file upload.
-   `error.middleware.js`: central error response.
-   `notFound.middleware.js`: handles unknown routes.

### `utils/`

Reusable helpers:

-   `apiResponse.js`: standard API response.
-   `asyncHandler.js`: async error wrapper.
-   `AppError.js`: custom application error.
-   `generateSlug.js`: slug generation.
-   `calculateOrder.js`: reusable order calculations.
-   `constants.js`: shared constants.

### `routes/`

Registers all module routes under `/api`.

### `app.js`

Creates Express app and registers middleware/routes.

### `server.js`

Connects dependencies and starts HTTP server.

------------------------------------------------------------------------

## 10. Module Request Lifecycle

Example: `POST /api/products`

``` mermaid
flowchart TD
    A[POST /api/products] --> B[product.routes.js]
    B --> C[product.validation.js]
    C --> D[auth.middleware.js]
    D --> E[role.middleware.js]
    E --> F[product.controller.js]
    F --> G[product.service.js]
    G --> H[product.model.js]
    H --> I[(MongoDB)]
    I --> G
    G --> F
    F --> J[API Response]
```

Layer responsibilities:

-   **Routes:** maps endpoint to middleware/controller.
-   **Validation:** checks incoming data.
-   **Middleware:** checks authentication, role, and access.
-   **Controller:** handles `req` and `res`; calls service.
-   **Service:** contains business logic.
-   **Model:** defines schema and DB operations.

Keep business logic out of route files. Keep controllers thin. Put
reusable business rules in services.

------------------------------------------------------------------------

## 11. API Endpoint Structure

Base URL:

``` text
http://localhost:5000/api
```

### Authentication

  Method   Endpoint                  Purpose
  -------- ------------------------- ------------------------
  POST     `/auth/register`          Register user and send verification OTP
  POST     `/auth/verify-otp`        Verify OTP
  POST     `/auth/resend-verification-otp`  Resend verification OTP
  POST     `/auth/login`             Login
  GET      `/auth/me`                Current user
  POST     `/auth/logout`            Destroy session
  POST     `/auth/forgot-password`   Request password reset
  POST     `/auth/reset-password`    Reset password

Email verification requests use `{ "email": "...", "otp": "550e8400-e29b-41d4-a716-446655440000" }`.
The OTP is a UUID and remains valid until it is used or replaced by a resent
OTP. Unverified accounts cannot log in.

Password reset requests use `{ "email": "..." }`. The reset email contains a
single-use OTP that expires after 15 minutes. Submit it with
`{ "email": "...", "otp": "...", "newPassword": "..." }` to reset the password.

### Categories and Subcategories

All category and subcategory endpoints require an authenticated admin session.

  Method   Endpoint                                  Purpose
  -------- ----------------------------------------- ----------------------------
  POST     `/categories`                             Create a category
  GET      `/categories`                             List categories
  PATCH    `/categories/:id`                         Update a category
  DELETE   `/categories/:id`                         Delete an empty category
  POST     `/sub-categories`                         Create a subcategory
  GET      `/sub-categories`                         List subcategories
  GET      `/categories/:categoryId/sub-categories`  List a category's subcategories
  PATCH    `/sub-categories/:id`                     Update a subcategory
  DELETE   `/sub-categories/:id`                     Delete a subcategory

Create a category with `{ "name": "...", "image": "..." }`; `isActive` is
optional and defaults to `true`. Category slugs are generated from the name.
Create a subcategory with `{ "name": "...", "categoryId": "..." }`;
`isActive` is optional and defaults to `true`, and its slug is generated from
the name. A category cannot be deleted while it still has subcategories.

### Users

  Method   Endpoint                   Access
  -------- -------------------------- --------
  GET      `/users/me`                User
  PUT      `/users/me`                User
  PUT      `/users/change-password`   User
  GET      `/users`                   Admin
  GET      `/users/:id`               Admin
  DELETE   `/users/:id`               Admin

### Merchants

  Method   Endpoint                   Access
  -------- -------------------------- ----------
  POST     `/merchants/apply`         User
  GET      `/merchants/me`            Merchant
  PUT      `/merchants/me`            Merchant
  GET      `/merchants`               Admin
  GET      `/merchants/:id`           Admin
  PATCH    `/merchants/:id/approve`   Admin
  PATCH    `/merchants/:id/reject`    Admin
  PATCH    `/merchants/:id/suspend`   Admin

### Products

  Method   Endpoint                  Access
  -------- ------------------------- ---------------------------
  POST     `/products`               Admin / Approved Merchant
  GET      `/products`               Public
  GET      `/products/:id`           Public
  PUT      `/products/:id`           Admin / Owner Merchant
  DELETE   `/products/:id`           Admin / Owner Merchant
  GET      `/products/my-products`   Merchant

### Categories

  Method   Endpoint            Access
  -------- ------------------- --------
  POST     `/categories`       Admin
  GET      `/categories`       Public
  GET      `/categories/:id`   Public
  PUT      `/categories/:id`   Admin
  DELETE   `/categories/:id`   Admin

### Cart

  Method   Endpoint          Access
  -------- ----------------- --------
  POST     `/cart`           User
  GET      `/cart`           User
  PUT      `/cart/:itemId`   User
  DELETE   `/cart/:itemId`   User
  DELETE   `/cart`           User

### Orders

  Method   Endpoint                    Access
  -------- --------------------------- -----------------------------
  POST     `/orders`                   User
  GET      `/orders/my-orders`         User
  GET      `/orders`                   Admin
  GET      `/orders/merchant-orders`   Merchant
  GET      `/orders/:id`               Authorized User
  PATCH    `/orders/:id/status`        Admin / Authorized Merchant
  GET      `/orders/filter`            Admin

These endpoints define the proposed API contract. Actual route
implementation and permissions must match the backend.

------------------------------------------------------------------------

## 12. Security Checklist

-   Hash passwords using bcrypt.
-   Never return password hashes.
-   Use HTTP-only session cookies.
-   Use secure cookies in production with HTTPS.
-   Configure SameSite correctly.
-   Add CSRF protection for cookie-based authentication.
-   Regenerate session after login.
-   Destroy session on logout.
-   Use Redis session storage in production.
-   Never use Express `MemoryStore` in production.
-   Apply rate limiting to login and password-reset endpoints.
-   Use Helmet.
-   Configure CORS with trusted frontend origins.
-   Validate and sanitize incoming data.
-   Keep secrets in environment variables.
-   Restrict Redis network access.
-   Check roles on every protected endpoint.
-   Check resource ownership for merchant products and orders.
-   Never trust client-submitted prices or totals.
-   Validate stock during checkout.
-   Use MongoDB transactions for checkout/inventory consistency.
-   Verify email and payment operations server-side.

------------------------------------------------------------------------

## 13. Environment Variables

Create `.env`:

``` env
PORT=5000
NODE_ENV=development

MONGO_URI=your_mongodb_connection_string

REDIS_URL=redis://localhost:6379

SESSION_SECRET=your_long_random_session_secret
SESSION_MAX_AGE=3600000

CLIENT_URL=http://localhost:3000

SMTP_USER=your_email@gmail.com
SMTP_PASS=your_google_app_password

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

Create `.env.example` with placeholder values only. Never commit real
`.env` credentials.

Email delivery uses Nodemailer's Gmail service, so only `SMTP_USER` and a
Google App Password are required; SMTP host, port, and secure settings are not
needed.

------------------------------------------------------------------------

## 14. Installation and Setup

### Prerequisites

-   Node.js v18 or later
-   npm
-   MongoDB Atlas account or local MongoDB
-   Redis
-   Git

### Install dependencies

``` bash
npm init -y

npm install express mongoose dotenv cors
npm install redis express-session connect-redis
npm install bcryptjs
npm install nodemailer multer cloudinary
npm install express-validator
npm install helmet express-rate-limit
```

Development dependency:

``` bash
npm install --save-dev nodemon
```

### Suggested package scripts

Add scripts to `package.json`:

``` json
{
  "scripts": {
    "start": "node src/server.js",
    "dev": "nodemon src/server.js"
  }
}
```

### Start Redis

``` bash
redis-server
```

Check Redis:

``` bash
redis-cli ping
```

Expected output:

``` text
PONG
```

### Start backend

``` bash
npm run dev
```

Backend URL:

``` text
http://localhost:5000
```

------------------------------------------------------------------------

## 15. API Testing Workflow

Use Postman.

Recommended test sequence:

1.  Register a user.
2.  Verify email.
3.  Login as user.
4.  Check `/auth/me`.
5.  Apply for merchant account.
6.  Login as admin and approve merchant.
7.  Login as approved merchant.
8.  Create product.
9.  Update own product.
10. Try updating another merchant's product; request must be rejected.
11. Login as customer.
12. Browse products.
13. Add product to cart.
14. Update cart quantity.
15. Place order.
16. Verify order and merchant order records.
17. Verify inventory update.
18. Merchant processes own order.
19. Admin checks all orders.
20. Logout.
21. Try protected endpoint after logout; request must be rejected.
22. Test expired session and unauthorized access.

------------------------------------------------------------------------

## 16. Development Roadmap

### Phase 1 --- Project Setup

-   Create folder structure.
-   Initialize Node.js project.
-   Configure Express.
-   Connect MongoDB Atlas.
-   Connect Redis.
-   Configure environment variables.
-   Configure session.
-   Add global error handling.
-   Add not-found middleware.
-   Test server and DB connections.

### Phase 2 --- Authentication

-   Register.
-   Login.
-   bcrypt password hashing.
-   Redis session.
-   HTTP-only cookie.
-   Logout.
-   Current-user endpoint.
-   Email verification.
-   Forgot password.
-   Reset password.

### Phase 3 --- RBAC and Users

-   Authentication middleware.
-   Role middleware.
-   User profile.
-   Profile update.
-   Password change.
-   Admin user management.
-   Account status checks.

### Phase 4 --- Merchants

-   Merchant application.
-   Store profile.
-   Admin approval.
-   Rejection.
-   Suspension.
-   Merchant ownership checks.

### Phase 5 --- Categories and Products

-   Category CRUD.
-   Product CRUD.
-   Cloudinary uploads.
-   Product ownership.
-   Search and filters.
-   Pagination and sorting.
-   Stock management.

### Phase 6 --- Cart

-   Add item.
-   Get cart.
-   Update quantity.
-   Remove item.
-   Clear cart.
-   Stock validation.

### Phase 7 --- Orders

-   Checkout.
-   Server-side price calculation.
-   Parent order.
-   Merchant-specific orders.
-   MongoDB transaction.
-   Inventory update.
-   Order status management.
-   Order ownership checks.

### Phase 8 --- Security and Testing

-   CSRF.
-   Helmet.
-   Rate limiting.
-   Validation.
-   Automated tests.
-   Postman testing.
-   API documentation with Swagger.

------------------------------------------------------------------------

## 17. Future Improvements

-   Payment gateway integration.
-   Merchant commission management.
-   Product reviews and ratings.
-   Coupon and discount management.
-   Wishlist.
-   Advanced inventory management.
-   Merchant analytics.
-   Real-time order tracking.
-   Advanced product search.
-   Swagger API documentation.
-   Two-factor authentication.
-   Multiple-device session management.
-   Revoke all active sessions.

------------------------------------------------------------------------

## 18. Final Architecture Summary

``` text
Client
  |
  v
Express API
  |
  v
Security Middleware
  |
  v
Session Authentication
  |
  v
RBAC + Validation
  |
  v
Routes
  |
  v
Controllers
  |
  v
Services
  |
  v
Mongoose Models
  |
  v
MongoDB Atlas

Redis       -> Session storage
Cloudinary  -> Image storage
Nodemailer  -> Email notifications
```

**Final recommendation:** Start with Modular Monolith. Complete and test
each phase before moving to next. Keep controllers thin, services
responsible for business logic, and DB ownership/security checks on
server.
