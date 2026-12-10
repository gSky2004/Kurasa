# API

| Endpoint | Successful response | Error behavior |
| --- | --- | --- |
| GET /api/v1/health | 200 with data.status "ok" | Independent of PostgreSQL |
| GET /api/v1/health/ready | 200 with data.status "ready" | 503 with error.code "NOT_READY" when PostgreSQL is unavailable |
 
Unknown routes return 404 with error.code "NOT_FOUND". Unexpected request errors use a generic message. The endpoints avoid caching and disclose no connection details.

## Identity

Under `/api/v1/auth`, POST register creates a CLIENT account, POST login creates a session cookie, and POST logout revokes it. GET me returns the authenticated profile. GET server verifies SERVER access. Write requests require an allowed Origin and JSON. Cookie values and password hashes are excluded from API response bodies.
