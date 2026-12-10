# Identity operations

From the repository root, run `npm ci`, set DATABASE_URL in server/.env, and apply the versioned migration with `npm run db:migrate --workspace server`. Build with `npm run build`.

Provision the seller from a trusted operator shell. Set KURASA_SERVER_NAME, KURASA_SERVER_PHONE, and KURASA_SERVER_PASSWORD in the process environment, then run `npm run auth:provision --workspace server`. KURASA_SERVER_EMAIL is optional. Inject the password through a secure prompt or secret store and clear it from the shell environment after provisioning. The command refuses to modify an existing account or elevate a CLIENT.

For HTTPS deployment, set NODE_ENV=production and APP_ORIGIN to the exact public HTTPS origin. The server issues a host-only Secure and HttpOnly cookie. Route browser API calls through that same origin. Configure trusted proxy hops and a shared login rate-limit store before distributing traffic across backend instances.

Recovery is pending a verified email or SMS delivery channel. Phone numbers are stored in normalized format, with verification status empty until verification actually occurs.
