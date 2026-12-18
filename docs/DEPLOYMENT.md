# Deploying TaskFlow

This guide puts TaskFlow online for free, with a public URL you can put on your CV.

| Part | Service | Free tier |
|------|---------|-----------|
| Database | [MongoDB Atlas](https://www.mongodb.com/atlas) | M0 cluster, 512 MB |
| API + WebSockets | [Render](https://render.com) | Web service (sleeps when idle, see [Free-tier notes](#free-tier-notes)) |
| Frontend | [Vercel](https://vercel.com) | Hobby plan |

Allow about 30 minutes. You need the code in a GitHub repository. Render and Vercel can deploy private repos once you let them access it, but make the repo **public** if you want recruiters to read the code.

```
Browser ──► Vercel (React app) ──HTTPS + WebSocket──► Render (Express + Socket.IO) ──► MongoDB Atlas
```

The steps go in this order because each service needs the previous one's URL:

1. [MongoDB Atlas](#1-database-mongodb-atlas): get a connection string
2. [Render](#2-api-render): deploy the API using that string, and get the API URL
3. [Vercel](#3-frontend-vercel): deploy the frontend using the API URL, and get the app URL
4. [Connect them](#4-connect-the-frontend-to-the-api): tell the API the app URL

---

## 1. Database: MongoDB Atlas

1. Sign up at [mongodb.com/atlas](https://www.mongodb.com/atlas) and create a **free (M0)** cluster. Pick the region closest to where you'll run the API (for example, AWS Frankfurt if you choose Render's Frankfurt region).
2. **Database Access** → *Add New Database User*. Choose password authentication, a username such as `taskflow`, and a generated password. Copy the password now.
3. **Network Access** → *Add IP Address* → **Allow access from anywhere** (`0.0.0.0/0`).
   Render's free services don't have fixed IP addresses, so you can't allow a single address. The database is still protected by the username and password.
4. **Database** → *Connect* → *Drivers*. Copy the connection string and make two changes:
   - Replace `<password>` with your password. If the password contains `@ : / ? # [ ] %`, [URL-encode](https://www.urlencoder.org/) it first.
   - Add the database name `taskflow` after `.net/`:

   ```
   mongodb+srv://taskflow:YOUR_PASSWORD@cluster0.abcde.mongodb.net/taskflow?retryWrites=true&w=majority
   ```

Keep this string private. It is your `MONGO_URI`.

## 2. API: Render

The repo includes a [`render.yaml`](../render.yaml) Blueprint, so Render already knows how to build and start the API.

1. Sign up at [render.com](https://render.com) with GitHub.
2. **New** → **Blueprint** → choose your `taskflow` repository → **Connect**.
3. Render asks for the two values marked `sync: false`:
   - `MONGO_URI`: the Atlas string from step 1.
   - `CLIENT_URL`: you don't have the frontend URL yet, so enter `http://localhost:5173` for now. You'll change it in step 4.

   `JWT_SECRET` is generated for you, and `NODE_ENV=production` is already set.
4. Click **Apply**. The first build takes a few minutes. When it's done, copy the service URL, for example `https://taskflow-api.onrender.com`.
5. Check it: open `https://YOUR-API.onrender.com/api/health`. You should see:

   ```json
   { "status": "ok", "db": "up", "uptime": 12.3 }
   ```

   If `db` is `down`, or the deploy failed, see [Troubleshooting](#troubleshooting).

<details>
<summary>Prefer to set it up by hand instead of using the Blueprint?</summary>

**New** → **Web Service** → your repo, then:

| Setting | Value |
|---------|-------|
| Root Directory | `server` |
| Runtime | Node |
| Build Command | `npm ci --omit=dev` |
| Start Command | `npm start` |
| Health Check Path | `/api/health` |
| Instance Type | Free |

Then add the [environment variables](#environment-variables) yourself. For `JWT_SECRET`, generate a value with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```
</details>

## 3. Frontend: Vercel

1. Sign up at [vercel.com](https://vercel.com) with GitHub.
2. **Add New…** → **Project** → import your `taskflow` repository.
3. Set **Root Directory** to `client`. Vercel then detects Vite and fills in the build settings (`npm run build`, output `dist`).
4. Under **Environment Variables**, add:

   | Name | Value |
   |------|-------|
   | `VITE_API_URL` | your Render URL, e.g. `https://taskflow-api.onrender.com` |

5. Click **Deploy**, then copy your app URL, for example `https://taskflow-yourname.vercel.app`. You can change the name under *Settings → Domains*.

> `VITE_API_URL` is built into the JavaScript when the app is built. If you change it later, redeploy: **Deployments** → ⋯ → **Redeploy**.

Refreshing a page such as `/boards/123` works because [`client/vercel.json`](../client/vercel.json) sends every path to the React app.

## 4. Connect the frontend to the API

For security, the API only accepts requests from the origins listed in `CLIENT_URL`. Add your Vercel URL:

1. Render → your service → **Environment** → edit `CLIENT_URL` → `https://taskflow-yourname.vercel.app`
   - No trailing slash is needed, though the API removes one if you add it.
   - To allow several origins, separate them with commas: `https://taskflow-yourname.vercel.app,https://taskflow.yourdomain.com`
2. Save. Render redeploys automatically, which takes about a minute.

## 5. Check that it works

1. Open your Vercel URL and **create an account**.
2. Create a board and add a few tasks.
3. Open the same board in a **private window** as a second user. Invite them from *👥 → Invite*. You should see each other's avatars, and changes should appear in both windows instantly.
4. If anything fails, open the browser's DevTools → **Console** and **Network** tabs, and check [Troubleshooting](#troubleshooting).

### Optional: add demo data for recruiters

Visitors can try the app without signing up if you seed the demo account. Run this from your computer, using your Atlas string:

```bash
cd server
MONGO_URI="mongodb+srv://…/taskflow?retryWrites=true&w=majority" npm run seed
```

On Windows PowerShell:

```powershell
cd server; $env:MONGO_URI="mongodb+srv://…"; npm run seed
```

Then mention the login in your README: **demo@taskflow.dev / password123**. Anyone can use this account, so don't put anything private in it, and re-run the seed whenever you want to reset it.

### Optional: put the live link in the README

Replace the placeholder near the top of the [README](../README.md):

```markdown
**Live demo:** https://taskflow-yourname.vercel.app (demo login: demo@taskflow.dev / password123)
```

## Updating the app

Both services redeploy automatically when you push to `main`:

```bash
git push origin main
```

To deploy only commits that passed the tests, look in Render's service settings for an option to wait for CI checks before auto-deploying, if your plan offers it. Vercel creates a separate preview URL for each pull request, so you can try changes before merging.

## Free-tier notes

- **Render's free service sleeps after about 15 minutes without traffic.** The next request wakes it, which takes up to about a minute. TaskFlow shows *"The server is waking up…"* during that time, so visitors aren't left on a spinner. If you want the demo to respond instantly, for example during a job-application period, upgrade the service or use an uptime monitor to request `/api/health` regularly. Check Render's current free-tier hours and terms first.
- **Atlas M0** gives you 512 MB, which is plenty for a demo.
- Free plans and limits change, so check each provider's pricing page.

## Environment variables

### API (`server`)

| Variable | Required in production | Example | Purpose |
|----------|----------------------|---------|---------|
| `MONGO_URI` | ✅ | `mongodb+srv://…/taskflow` | Database connection string |
| `JWT_SECRET` | ✅ (32+ chars) | *(random)* | Signs login tokens. Changing it logs everyone out |
| `CLIENT_URL` | ✅ | `https://taskflow.vercel.app` | Allowed frontend origins (comma-separated) for CORS and WebSockets |
| `NODE_ENV` | ✅ | `production` | Turns on the production checks and logging |
| `PORT` | set by host | `10000` | Port to listen on. Render sets it automatically |
| `JWT_EXPIRES_IN` | | `7d` | How long a login lasts |
| `TRUST_PROXY` | | `1` | Number of proxies in front of the API (default `1` in production). Used for client IPs and rate limiting |

In production, the API **refuses to start** if `MONGO_URI` or `CLIENT_URL` is missing, or if `JWT_SECRET` is shorter than 32 characters. The deploy log shows exactly what's wrong.

### Frontend (`client`)

| Variable | Example | Purpose |
|----------|---------|---------|
| `VITE_API_URL` | `https://taskflow-api.onrender.com` | Where the API lives. Leave it empty for local development |

## Troubleshooting

| Symptom | Likely cause and fix |
|---------|----------------------|
| Render deploy fails with `Invalid production configuration` | A required variable is missing or too short. The log lists which one. Set it under **Environment**. |
| `MongoServerSelectionError` or health check shows `"db": "down"` | Atlas **Network Access** doesn't allow `0.0.0.0/0`, the password is wrong or needs URL-encoding, or the cluster is paused. |
| Browser console: `blocked by CORS policy` | `CLIENT_URL` on Render doesn't exactly match your frontend origin (check `https://` and the exact subdomain). Fix it and wait for the redeploy. |
| Requests go to `vercel.app/api/…` and return 404 | `VITE_API_URL` wasn't set when the app was built. Add it and **redeploy** on Vercel. |
| Login works but live updates don't (no green dot) | `VITE_API_URL` must be the `https://` Render URL. Check DevTools → Network → *WS* for a failed `socket.io` connection, and check that `CLIENT_URL` is correct. |
| `404` when refreshing a board page | The Vercel Root Directory isn't `client`, so `vercel.json` isn't being used. |
| First request takes ~1 minute | The free Render service was asleep. See [Free-tier notes](#free-tier-notes). |
| `429 Too Many Requests` on login | The rate limiter (20 sign-in attempts per 15 minutes per IP). Wait, or adjust it in `server/src/routes/auth.js`. |
| Everyone got logged out | `JWT_SECRET` changed, for example because the Blueprint was recreated. Log in again. |

## Other hosting options

- **Netlify instead of Vercel:** set Base directory `client`, build command `npm run build`, publish directory `client/dist`, and `VITE_API_URL`. The SPA redirect is already in [`client/public/_redirects`](../client/public/_redirects).
- **Railway or Fly.io instead of Render:** both support WebSockets. Use root directory `server`, start command `npm start`, and the same environment variables.
- **Your own server (VPS) with Docker:** `docker compose up -d --build` serves everything on port 8080 behind Nginx. Before exposing it, set a real secret (`JWT_SECRET=$(openssl rand -base64 32) docker compose up -d --build`), change `CLIENT_URL` in `docker-compose.yml` to your domain, and put HTTPS in front of it (for example Caddy or Certbot).
