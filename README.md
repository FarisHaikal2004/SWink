# SWink

## Quotation API

The Express API is separate from the Vite frontend. Configure MySQL and copy
`.env.example` to `.env`, then apply `server/database/schema.sql` to the
configured database.

Start the API with `npm run dev:api` (watch mode) or `npm run start:api`.
It listens on port `3000` by default. `POST /api/quotations` accepts
`multipart/form-data` with a `cart` field containing a JSON array. Each entry
has `service_type`, `item_details`, and an optional `quantity` (items whose
service does not ask for quantity store `NULL`). Attach one `artwork` file for
each cart item; files are associated with items in array order. JPEG, PNG, PDF,
and PostScript files are accepted up to 300 MB each. Include `name` and
`phoneNumber`; `company` and `remark` are optional. A `deliveryMethod`
(`Pickup`, `Bus`, or `Courier`) is required; Courier requests also require a
`deliveryAddress`. Delivery fees and final totals are left `NULL` for admin
follow-up. The quotation and all its items are saved in one database
transaction. Successful requests return the new `quotation_id`. Legacy
quotation columns are retained as nullable for existing database compatibility.

## Customer dashboard API

The customer dashboard is the home page (`/`) and is also available at
`/dashboard/products`; quotation history is at
`/dashboard/quotations?customer_id=<id>`. The Sprint 1 quotation form is at
`/request-quotation`. The dashboard uses read-only endpoints:
`GET /api/products`, `GET /api/customer/quotations?customer_id=<id>`, and
`GET /api/customer/quotations/:id?customer_id=<id>`.

These endpoints expect a `products` table with `category`, `product_name`, and
`placeholder_price`, a `customer_id` column on `quotations`, and an `artwork`
table with `artwork_id`, `item_id`, and `artwork_path`. The artwork detail
query joins `artwork.item_id` to `quotation_items.item_id`. These dashboard
structures are not part of the current `server/database/schema.sql`; they
must exist in the database before the dashboard APIs can return data.
For local development, import `server/database/dashboard.sql` into the same
database. It adds them, with sample products priced as `RM XX.XX`.

The `customer_id` query parameter is only a development placeholder, not
authentication. The existing quotation form does not associate submissions
with a customer ID, so those requests will not appear in customer history
without a separate customer identity integration. Do not use this prototype
customer scoping for production customer data.

## Run locally

1. Start MySQL (XAMPP Control Panel) and apply `server/database/schema.sql` once.
2. Copy `.env.example` to `.env`.
3. Run `npm install` (first time, and again after pulling new packages), then
   `npm run dev:all`.

`npm run dev:all` starts the API (port 3000) and the website (port 5173) together
and opens the site in your browser. Press Ctrl+C to stop both. You can still start
them separately with `npm run dev:api` and `npm run dev`.

## Login (admin and customer)

One form at `/login` serves both roles. Customers sign up at `/register` and
return to the home page. Admins are taken to `/admin`.

1. Apply `server/database/schema.sql` again. It adds the `users` and
   `user_sessions` tables and keeps existing quotations.
2. Add `ADMIN_EMAIL` and `ADMIN_PASSWORD` (12+ characters) to `.env`.
3. Restart with `npm run dev:all`. The admin account is created on start.

On Railway, apply the schema to the Railway MySQL database, add the two admin
variables to the app service, and redeploy. After the first admin login, remove
`ADMIN_PASSWORD`. Changing it later does not change the account's password.

Hiding a page in React is not protection by itself. Protect every private API
route with `requireRole` from `server/middleware/auth.js`.

Not included yet: password reset, email verification, and changing passwords.

## Admin dashboard

| Tab | Address | What it does |
| --- | --- | --- |
| Home | `/admin` | Shows which open quotation to prioritise |
| Quotations | `/admin/quotations` | Lists requests, artwork downloads and status |
| Admins | `/admin/admins` | Adds new admins (password: 12+ characters) |

Priority is the soonest needed-by date. `Completed` and `Cancelled` quotations
are left out. Older requests without a date come last, oldest first.

The `needed_by` column is added automatically when the API starts.

Artwork is stored in `uploads/`. On Railway, attach a volume to that folder,
otherwise uploaded files are lost when the app is redeployed.
