# MediCheck — Healthcare Management Web Application

Responsive healthcare management web application with a **React + TypeScript + Vite + Tailwind CSS v4** frontend (Bahasa Indonesia UI) and a **Laravel 13 + MySQL (XAMPP)** REST API backend.

> **Disclaimer:** MediCheck is not a substitute for a doctor or pharmacist. AI/OCR identification and drug interaction checks currently run with clearly labeled **demonstration / simulation** data until external production APIs are connected.

## Architecture

- `/` — React 19 + TypeScript + Vite + Tailwind v4 frontend (`http://localhost:5173`)
- `/backend` — Laravel 13 API (`http://127.0.0.1:8000/api`) connected to MySQL database `medicheck`
- `/docs/DATABASE_ERD.md` — Normalized 13-table ERD & design notes
- `/docs/API_DOCS.md` — REST API endpoint reference

## Local Setup (XAMPP + Laravel + Vite)

1. Start **Apache** and **MySQL** in XAMPP Control Panel.
2. Open `http://localhost/phpmyadmin` and verify database `medicheck` exists (`utf8mb4_unicode_ci`).
3. Configure `backend/.env` (copy from `backend/.env.example`):
   - `DB_CONNECTION=mysql`
   - `DB_HOST=127.0.0.1`
   - `DB_PORT=3306`
   - `DB_DATABASE=medicheck`
   - `DB_USERNAME=root`
   - `DB_PASSWORD=`
4. Install backend dependencies, generate key, migrate, and seed:
   ```bash
   cd backend
   composer install
   php artisan key:generate
   php artisan migrate
   php artisan db:seed --class=MediCheckSeeder
   ```
5. Start the Laravel API server:
   ```bash
   php artisan serve --port=8000
   ```
6. Start the frontend development server:
   ```bash
   cd ..
   npm install
   npm run dev
   ```
7. Open `http://localhost:5173`.

## Demo Account (Seeded Locally)

- Email: `demo@medicheck.local`
- Password: `MediCheck123!`

## Running Automated Tests

```bash
cd backend
php artisan test --filter=MediCheckApiTest
```

And frontend build:

```bash
npm run build
```

## External Integrations (Configuration Placeholders in `backend/.env.example`)

- **BPOM Product Master** (`BPOM_DATASET_URL`): `https://satudata.pom.go.id/datasets/322-app---product-master?lang=id` — ready for CSV/dataset import into `medicine_catalog`.
- **Google Cloud Vision API** (`GOOGLE_CLOUD_PROJECT_ID`, `GOOGLE_APPLICATION_CREDENTIALS`): falls back cleanly to mock OCR when unset.
- **DrugBank API** (`DRUGBANK_API_KEY`, `DRUGBANK_API_URL`): uses limited local demonstration dataset until licensed credentials are provided.
- **Firebase Cloud Messaging** (`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_WEB_VAPID_KEY`): in-app notifications work via database + `php artisan medicheck:dispatch-reminders`.
