# API

| Endpoint | Successful response | Error behavior |
| --- | --- | --- |
| GET /api/v1/health | 200 with data.status "ok" | Independent of PostgreSQL |
| GET /api/v1/health/ready | 200 with data.status "ready" | 503 with error.code "NOT_READY" when PostgreSQL is unavailable |
 
Unknown routes return 404 with error.code "NOT_FOUND". Unexpected request errors use a generic message. The endpoints avoid caching and disclose no connection details.
