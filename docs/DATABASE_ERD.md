# MediCheck Database Schema & ERD

Database name (XAMPP MySQL): `medicheck` (`utf8mb4_unicode_ci`)

```mermaid
erDiagram
    users ||--|| user_settings : has
    users ||--o{ api_tokens : issues
    users ||--o{ user_medicines : owns
    users ||--o{ prescriptions : uploads
    users ||--o{ ocr_results : reviews
    users ||--o{ medication_schedules : configures
    users ||--o{ medication_logs : records
    users ||--o{ notifications : receives

    medicine_catalog ||--o{ user_medicines : references
    medicine_catalog ||--o{ medicine_ingredients : contains
    active_ingredients ||--o{ medicine_ingredients : part_of

    prescriptions ||--o{ ocr_results : produces
    medicine_catalog ||--o{ ocr_results : matched_to

    user_medicines ||--o{ medication_schedules : scheduled_in
    medication_schedules ||--o{ medication_logs : logs

    interaction_sources ||--o{ medicine_interactions : cites
    active_ingredients ||--o{ medicine_interactions : ingredient_a
    active_ingredients ||--o{ medicine_interactions : ingredient_b
```

## Key Design Decisions

- **Global vs Personal Separation:** `medicine_catalog` holds shared reference records; `user_medicines` holds strictly isolated per-user entries (`user_id` indexed & enforced on every API route).
- **Private Prescription Storage:** `prescriptions.file_path` stores paths on Laravel's private `local` disk (`storage/app/private/prescriptions/{user_id}`), never exposed through public URLs.
- **Duplicate Notification Prevention:** `notifications.dedupe_key` has a `UNIQUE` constraint so scheduled reminder runs are idempotent.
- **Multiple Times Per Day:** `medication_schedules.times_of_day` stores JSON arrays such as `["08:00", "16:00", "22:00"]`.
