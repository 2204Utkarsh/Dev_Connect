# DevConnect 2.0
MERN developer collaboration platform — continuation of the original DevConnect ZIP.

## Upgrade your existing installation (Windows)
1. Stop both old DevConnect terminals with Ctrl+C. Keep the original folder untouched as a backup. Back up important MongoDB data before upgrading; the application supports account/content deletion, which is irreversible without a backup.
2. Extract this archive into a NEW folder named DevConnect-v2. Open that folder in VS Code.
3. Copy the **existing** `server/.env` from the working v1 folder into the new server folder. Do NOT copy `node_modules`. Keep the exact Atlas URI, JWT secret, and database name. The models preserve the original `users`, `contents`, `messages`, and `notices` collections; new collections are added for sessions, reports, visits, communities and one-time actions. Older sessions are invalidated, so sign in again.
4. Compare your copied .env with the new `server/.env.example`. Add API_URL=http://localhost:4000 if you plan to configure OAuth. The optional variables can stay blank. Node.js 20+ (LTS recommended).
5. In terminal 1, from the new project root: `cd server`, `npm ci`, `npm run dev`. Expect DevConnect API ready. Confirm http://localhost:4000/api/health returns ok and database true.
6. In terminal 2, from the new project root: `cd client`, `npm ci`. Copy your old client/.env, or in Command Prompt run `copy .env.example .env`. Run `npm run dev` and open http://localhost:5173. If Vite chooses another port, stop the other process or set CLIENT_URL accordingly.
7. Log in with your existing DevConnect account; use Settings to complete your developer profile. Verify old posts and projects.

New users can start with the .env.example templates instead; set an Atlas MongoDB connection string with a devconnect database name and a secure JWT secret (node -e "console.log(require('crypto').randomBytes(48).toString('hex'))").

Never publish .env files. This archive includes templates only. Use a restricted Atlas database user with read/write access to the intended database. Allow your current public IP, not all IP addresses, for local development.

## Admin panel
Register or sign in normally. In a separate terminal in server, run:
```
npm run admin -- your-existing-account@example.com
```
Refresh/sign in again. The Admin menu appears only for an admin. The CLI operates on the database in server/.env; use your own account only. Admins can manage users, roles, content, reports and statistics. There is no hard-coded/default admin password.

## Optional integrations
### Email
Configure SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS and SMTP_FROM using your own email provider credentials. Registration sends a verification link; Settings can resend it, and the sign-in screen offers password reset when configured. Links expire after an hour and are single-use. Email verification is not enforced, to keep existing accounts usable while email delivery is unconfigured. OAuth-only accounts use their provider for authentication; setting a local password, changing email and self-removal for OAuth-only accounts are not supported. Email preferences are stored; notification digests are not sent.
### Cloudinary
Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET in server/.env. Restart server. Image upload buttons activate automatically. Images used in profiles, posts, projects and chat can be uploaded or referenced by HTTP(S) URLs. The API accepts image files only (JPEG/PNG/WebP/GIF, up to 5 MB); non-image files may be shared by URL, not uploaded directly. Deleting a post does not delete its Cloudinary asset.
### Google/GitHub OAuth
Create OAuth applications in their respective developer consoles. Use the backend callback URLs:
- http://localhost:4000/api/oauth/google/callback
- http://localhost:4000/api/oauth/github/callback

Set GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET or GITHUB_CLIENT_ID/GITHUB_CLIENT_SECRET, API_URL and CLIENT_URL. Use HTTPS URLs in deployment and register those exact callbacks. OAuth buttons appear when credentials are configured. Existing local accounts with the same email are NOT silently linked; sign in using the existing password. The OAuth implementation uses one-time expiring state, PKCE, verified provider email and an expiring exchange code. Provider integration requires live credential testing.

## API
Open http://localhost:4000/docs for Swagger UI, http://localhost:4000/api/openapi.json for the OpenAPI route catalog. Use login/register response token in Swagger's Authorize dialog (Bearer JWT). The catalog contains endpoint and basic body definitions; it is not a complete typed contract.
- `/api/me`, users, network, sessions, email/password, forgot/verify/action
- `/api/content`: post/project/discussion/resource; edit, delete, share, like, bookmark, nested comments, voting, application/invitation/approval
- `/api/communities`, trending, notifications, messages, stats, upload, report, admin
- Socket.IO authenticates with the current session token; events: message, notice, read, presence, typing (client emits {to, typing}).
- Frontend Redux store manages authentication token and theme; view data is fetched via REST. Sessions are revocable, use seven-day JWTs in sessionStorage, and are checked server-side. For a public production launch consider shorter access tokens, secure refresh-cookie rotation and additional security review.

## Deployment
This package includes Vercel/Render starting configuration, not a live deployment.
- Deploy client with root directory client, build command npm ci && npm run build, output dist. Set VITE_API_URL to backend HTTPS URL.
- Deploy server with root directory server, build npm ci, start npm start. Use the Atlas URI, strong secret, correct CLIENT_URL/API_URL, and appropriate network policy. Use one server instance until a shared Socket.IO adapter and distributed presence/storage are configured.
- Keep secrets in platform environment variables. Confirm health endpoint, CORS, OAuth callbacks, SMTP delivery, image upload and Socket.IO using HTTPS. Set up domain/TLS via hosting provider. Do not deploy to production before testing, reviewing privacy/security and implementing monitoring/backup procedures.
- For backups use Atlas backups if your tier supports them, or MongoDB Database Tools (mongodump/mongorestore) with a restricted backup account, secure encrypted storage and a scheduled job. Test restoring into a separate database first. Automated backup and monitoring services are not provisioned by this ZIP.

## Test
Backend unit tests: cd server && npm test
Frontend build: cd client && npm run build
Manual API smoke checks: start a backend pointing to a **separate disposable test database** (never your real database), then set SMOKE_CONFIRM=disposable, optionally SMOKE_API_URL, and run npm run smoke from server. It creates test accounts and data and exercises HTTP endpoints.
Manual UI test: login with two accounts in separate browser contexts; test follow/connect/cancel/accept, private profiles, posts, edits, nested replies, bookmarking, discussion votes, project application/invitation, messaging and admin review. Test the mobile layout.

## Scope
See FEATURE_STATUS.md for what has been added and remaining limitations. This is a portfolio/development release, not an audited production system.
