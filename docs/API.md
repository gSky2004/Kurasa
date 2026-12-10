# API

| Endpoint | Successful response | Error behavior |
| --- | --- | --- |
| GET /api/v1/health | 200 with data.status "ok" | Independent of PostgreSQL |
| GET /api/v1/health/ready | 200 with data.status "ready" | 503 with error.code "NOT_READY" when PostgreSQL is unavailable |
 
Unknown routes return 404 with error.code "NOT_FOUND". Unexpected request errors use a generic message. The endpoints avoid caching and disclose no connection details.

## Identity

Under `/api/v1/auth`, POST register creates a CLIENT account, POST login creates a session cookie, and POST logout revokes it. GET me returns the authenticated profile. GET server verifies SERVER access. Write requests require an allowed Origin and JSON. Cookie values and password hashes are excluded from API response bodies.

## Seller catalogue

All routes under /api/v1/seller require a SERVER session. Writes require an allowed Origin. The categories resource supports GET and POST, and its ID route supports PUT and DELETE. Books support GET and POST, and the book ID route supports PUT. POST /books/:id/status changes publishing status. PUT /books/:id/cover accepts JPEG bytes. POST /books/:id/versions accepts PDF bytes and a samplePages query parameter. GET cover and edition sample routes issue expiring preview links without exposing the full PDF.

## Public storefront

GET /api/v1/storefront returns configured store and author details. GET /categories lists categories with published books. GET /books accepts q, category and page; returns up to 12 published books and pagination metadata. GET /books/:id returns published details, including sample page count for the latest edition. GET /books/:id/assets/cover and /sample serve the corresponding asset after checking publication status. The route namespace is /api/v1/storefront.
