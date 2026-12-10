# Book storage

Create two private Supabase buckets in a development project. Use kurasa-books-private for full PDFs and kurasa-assets-private for covers and generated samples. The backend uses SUPABASE_URL and SUPABASE_STORAGE_SECRET from the secret environment. Never include that secret in Vite variables or browser code.

Configure the full bucket for application/pdf with a 6 MiB limit. Configure the asset bucket for application/pdf and image/jpeg with a 6 MiB bucket limit. The app imposes a separate 1 MiB JPEG limit. Object names are randomized and clients never submit storage paths.

Samples are separate, shortened files. Seller previews are signed for 60 seconds. Sellers can retrieve cover and sample links. The API issues no full-PDF link. Public delivery for published covers and samples belongs to the storefront phase and must authorize only the chosen public assets.

A database outage after a storage write can leave an orphaned object. Verify objects against database references before any manual cleanup. Dev verification requires a configured Supabase project. The automated test adapter is defined in the test suite only.
