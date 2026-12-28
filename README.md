# 🛍️ Shopwave

[![Tests](https://github.com/Ilsuyuksel133/Shopwave/actions/workflows/test.yml/badge.svg?branch=master)](https://github.com/Ilsuyuksel133/Shopwave/actions/workflows/test.yml)

A small e-commerce marketplace built with Next.js and Supabase (PostgreSQL). Sellers list products; buyers fill a cart and place orders.

🌐 **Live demo:** [shopwave-rust.vercel.app](https://shopwave-rust.vercel.app)

## ✨ Features

- User registration and login with buyer and seller roles
- Sellers add, edit and delete their own products, with image upload
- Product listing with search and category filter
- Shopping cart, order creation and order history
- Sellers see incoming orders and move them forward; buyers can cancel until the seller approves

## 🔒 How an order is created

The browser sends only product ids, quantities and a request id. It never sends a price. The PostgreSQL function [`siparis_olustur`](supabase/migrations/0006_siparis_durumu.sql) does the rest in a single transaction:

1. Locks each product row (`select ... for update`), so two buyers cannot both take the last item.
2. Reads the price from the `urunler` table and checks the stock.
3. Reduces the stock and saves the order with its items.

If any step fails, everything is rolled back: there is no order without items, and no stock change without an order.

**Retries are safe.** If the connection drops before the answer arrives, the buyer can press the button again. The browser reuses the same request id for the same cart, and a unique constraint on `(alici_id, istek_id)` makes the function return the first order instead of creating a second one.

### Order status

One order can contain products from several sellers, so each order item has its own status. The function `siparis_durumu_degistir` allows only these steps:

- Seller: `beklemede` (waiting) → `onaylandi` (approved) → `kargoda` (shipped) → `teslim edildi` (delivered)
- Buyer or seller: `beklemede` → `iptal` (cancelled), which puts the items back in stock

## 🛡️ Who can do what

Access rules live in the database ([`0003_yetkiler.sql`](supabase/migrations/0003_yetkiler.sql)) as grants and Row Level Security policies, so they also apply to requests that bypass the website.

| Table | Visitor | Buyer | Seller |
|-------|---------|-------|--------|
| `kategoriler` (categories) | read | read | read |
| `urunler` (products) | read | read | read all, write own |
| `siparisler` (orders) | – | read own | read own purchases |
| `siparis_urunleri` (order items) | – | read own | read own purchases and sales |
| `profiles` | – | read own, change name | read own, change name |

Nobody can write to the order tables directly. Orders are only created and changed through the two functions above.

The first version had none of this: Row Level Security was off, and the browser wrote the order, its total and its items in separate requests. [`0001`](supabase/migrations/0001_baslangic.sql) records that starting point; the later files upgrade it without losing data.

## 🧪 Tests

```bash
npm test
```

The tests run the real migration files on an in-process PostgreSQL ([PGlite](https://pglite.dev)), so most of them need neither Docker nor a Supabase account. They check, among other things, that:

- no order is saved when stock is insufficient, even if only one of several items is short
- the database price is used even if the request contains a different one
- a seller cannot change another seller's product
- upgrading a database that already has orders keeps its data
- a buyer cannot see another buyer's orders or write to the order tables

Simultaneous orders need several connections, which PGlite does not support. Those tests run on a real PostgreSQL server when `TEST_DATABASE_URL` is set (a superuser connection; they create a temporary database and drop it afterwards) and are skipped otherwise:

```bash
TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres npm test
```

They check that two buyers cannot both get the last item, and that sending the same request twice at the same moment creates one order. GitHub Actions runs all tests and the build on every pull request and every push to `master`.

## 🛠️ Tech stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js 16, React 19, Tailwind CSS 4 |
| Database | PostgreSQL (Supabase), PL/pgSQL, Row Level Security |
| Auth and storage | Supabase Auth, Supabase Storage |
| Deployment | Vercel |

## 🚀 Getting started

1. Clone and install:

   ```bash
   git clone https://github.com/Ilsuyuksel133/Shopwave.git
   cd Shopwave
   npm install
   ```

2. Create an empty Supabase project and run the files in `supabase/migrations/` in order in its SQL Editor.

3. Create `.env.local`:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

4. Start the app and open [http://localhost:3000](http://localhost:3000):

   ```bash
   npm run dev
   ```

## 📁 Project structure

```
app/
├── components/     Navbar
├── giris/          Login
├── kayit/          Registration
├── urunler/        Product listing
├── sepet/          Cart and checkout
├── panel/          Seller dashboard
├── siparislerim/   Order history
├── satislar/       Incoming orders for sellers
└── lib/            Supabase client
supabase/migrations/   Tables, access rules, order function
tests/                 Order and access tests
```

## 📄 License

MIT
