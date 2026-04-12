# 🛍️ Shopwave

A modern and user-friendly e-commerce marketplace platform built with Next.js and Supabase.

🌐 **Live Demo:** [shopwave-rust.vercel.app](https://shopwave-rust.vercel.app)

## ✨ Features

- 🔐 User registration and login (Buyer / Seller)
- 📦 Add, edit and delete products
- 🗂️ Category-based product listing
- 🔍 Product search and filtering
- 🛒 Shopping cart system
- 📋 Order creation and tracking
- 🖼️ Product image upload

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js 14, Tailwind CSS |
| Backend | Supabase (PostgreSQL) |
| Auth | Supabase Auth |
| Storage | Supabase Storage |
| Deploy | Vercel |

## 🚀 Getting Started

1. Clone the repository:
\`\`\`bash
git clone https://github.com/Ilsuyuksel133/Shopwave.git
cd Shopwave
\`\`\`

2. Install dependencies:
\`\`\`bash
npm install
\`\`\`

3. Create `.env.local` file:
\`\`\`env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
\`\`\`

4. Start the development server:
\`\`\`bash
npm run dev
\`\`\`

5. Open in browser: [http://localhost:3000](http://localhost:3000)

## 📁 Project Structure

\`\`\`
app/

├── components/     → Navbar

├── giris/          → Login page

├── kayit/          → Register page

├── urunler/        → Product listing

├── sepet/          → Shopping cart

├── panel/          → Seller dashboard

├── siparislerim/   → Order tracking

└── lib/            → Supabase client

\`\`\`

## 📄 License

MIT License — free to use.
