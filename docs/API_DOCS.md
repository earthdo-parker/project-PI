# MediCheck REST API Documentation

Base URL (local development): `http://127.0.0.1:8000/api`

All protected endpoints require `Authorization: Bearer <token>`.

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | Public | API health & timezone check |
| `GET` | `/catalog?q=...` | Public | Search global `medicine_catalog` |
| `POST` | `/interactions/check` | Public | Compare 2–12 medicine labels against stored reference pairs |
| `POST` | `/auth/register` | Public | Register account (`privacy_consent` required) & return token |
| `POST` | `/auth/login` | Public | Login & issue hashed bearer token |
| `POST` | `/auth/forgot-password` | Public | Neutral password reset request |
| `GET` | `/auth/me` | Bearer | Current user & settings |
| `POST` | `/auth/logout` | Bearer | Revoke current API token |
| `DELETE` | `/auth/account` | Bearer | Delete account and cascade all personal data |
| `GET` | `/medicines` | Bearer | List user's personal medicines (`q`, `dosage_form`) |
| `POST` | `/medicines` | Bearer | Add medicine (auto-matches catalog conservatively) |
| `GET` | `/medicines/{id}` | Bearer | Show single user medicine (404 if owned by another user) |
| `PUT` | `/medicines/{id}` | Bearer | Update user medicine |
| `DELETE` | `/medicines/{id}` | Bearer | Delete user medicine |
| `POST` | `/prescriptions/scan` | Bearer | Upload private image & run OCR (`google_cloud_vision` or `mock`) |
| `GET` | `/prescriptions/{id}/file` | Bearer | Stream private prescription image (owner only) |
| `GET` | `/schedules` | Bearer | List user schedules with recent logs |
| `POST` | `/schedules` | Bearer | Create schedule (supports multiple `times_of_day`) |
| `PUT` | `/schedules/{id}` | Bearer | Update or activate/deactivate schedule |
| `DELETE` | `/schedules/{id}` | Bearer | Delete schedule |
| `POST` | `/schedules/{id}/logs` | Bearer | Record `upcoming`, `taken`, `skipped`, or `missed` |
| `GET` | `/notifications` | Bearer | List notification history |
| `POST` | `/notifications/dispatch` | Bearer | Run idempotent reminder/expiry dispatch for current user |
| `PATCH` | `/notifications/{id}/read` | Bearer | Mark notification as read |
| `GET` | `/settings` | Bearer | Get user settings |
| `PUT` | `/settings` | Bearer | Update threshold, timezone, camera preference, FCM token |
