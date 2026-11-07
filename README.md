# Smart Traffic Signal Optimizer

**Intelligent Adaptive Traffic Management System**

Smart Traffic Signal Optimizer is a web-based traffic operations prototype for exploring intersection monitoring, adaptive signal timing, vehicle detection, and emergency-priority workflows. It combines a four-way traffic simulator with a separately hosted YOLO/OpenCV inference service and a Supabase-backed operations dashboard.

> **Simulation only.** This project does not connect to public traffic signals, roadside equipment, or real-world traffic controllers. Simulator outputs are modeled data; fuel, emissions, and waiting-time comparisons are estimates, not field measurements.

## Contents

- [What the project includes](#what-the-project-includes)
- [Architecture](#architecture)
- [Requirements](#requirements)
- [Local development](#local-development)
- [Environment variables](#environment-variables)
- [Database and Supabase setup](#database-and-supabase-setup)
- [Vision service setup](#vision-service-setup)
- [Commands](#commands)
- [Testing](#testing)
- [Deployment notes](#deployment-notes)
- [Known limits](#known-limits)

## What the project includes

### Operations workspace

- **Command Center** — intersection summaries, recent activity, and persisted traffic observations.
- **Live Intersection Simulator** — a four-approach simulation with queues, arrivals, departures, signal phases, and controller events.
- **Adaptive Signal Optimizer** — compares fixed-time and adaptive strategies against the same simulated demand and shows model-based timing allocations.
- **Vehicle Detection** — submits image frames from an uploaded image, sampled video, or webcam to the configured vision service; displays vehicle classes, confidence, and bounding boxes.
- **Camera & Simulator Dashboard** — reviews saved detection observations alongside the selected simulation.
- **Emergency Priority** — creates and processes ambulance, fire, and police priority requests through simulated safe phase transitions.
- **Intersections** — lists intersections and provides detail and configuration views.
- **Traffic Analytics and Reports** — summarizes saved simulation and detection records, supports report export, and labels derived fuel and CO₂ figures as estimates.

### Access and roles

Authentication uses Supabase Auth. Database access is protected with Postgres row-level security and application roles. The migration trigger assigns the first registered account the administrator role; subsequent signups receive read-only viewer access. An administrator can arrange operational roles using the secured role-management workflow. Permissions are enforced in the database as well as in the interface.

### Detection and simulation boundaries

Vehicle inference is performed by the Python service only when it is configured and available. If it is missing or returns an error, the app reports that error instead of inventing detections. A saved camera frame represents one observation; repeated video or webcam samples can observe the same vehicle more than once. Lane assignment and density are estimates based on the frame and selected lane count.

Fuel and CO₂ values are calculated estimates derived from simulation data. They do not represent measured emissions or guaranteed real-world savings. Browser webcam access requires permission and HTTPS, except on `localhost`.

## Architecture

| Part | Technology | Responsibility |
| --- | --- | --- |
| Web application | React, TypeScript, TanStack Start/Router, Vite | Public landing page, authenticated workspace, server functions, and UI |
| Data and identity | Supabase Auth, Postgres, Storage, Realtime | User sessions, role-protected records, image storage, and live record updates |
| Database migrations | Drizzle Kit and SQL migrations | Schema, RLS policies, triggers, and authorization rules |
| Vision inference | Python, FastAPI, OpenCV, Ultralytics YOLO | Authenticated image-frame inference and normalized detection results |

The vision service is called from an authenticated server function, so its shared token stays on the server. The simulator changes application simulation state and saved records only; it has no hardware-control integration.

## Requirements

- Node.js compatible with the Vite 8 toolchain and npm.
- A Supabase project, or a locally running Supabase stack, with a Postgres connection string.
- Python 3.10 or later for the vision service.
- Docker (optional, for containerizing the vision service).

## Local development

1. Install JavaScript dependencies from the repository root:

   ```sh
   npm install
   ```

2. Create `.env.local` in the repository root and set the application values shown in [Environment variables](#environment-variables). Keep server secrets out of `VITE_*` variables and source control.

3. Apply the database migrations after configuring `DATABASE_URL`:

   ```sh
   npx drizzle-kit migrate
   ```

   Migrations are in `drizzle/migrations`. Review them for your target database before applying them, especially when connecting to an existing project.

4. Start the vision service if you want to use camera detection. Follow [Vision service setup](#vision-service-setup). Detection remains unavailable until this service and its model are configured.

5. Start the web app:

   ```sh
   npm run dev
   ```

   Open the local URL printed by Vite. Sign-in and database-backed workspace features require a correctly configured Supabase project.

## Environment variables

Configure browser-safe values at build time and server-only values in the app server's runtime environment. For local development, put them in `.env.local` (do not commit that file).

| Variable | Used by | Required | Purpose |
| --- | --- | --- | --- |
| `VITE_SUPABASE_URL` | Browser build | Yes | Supabase project URL exposed to the browser |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser build | Yes | Supabase publishable/anon key; must be protected by RLS policies |
| `SUPABASE_URL` | App server | Yes | Supabase URL used by server functions and authenticated requests |
| `SUPABASE_PUBLISHABLE_KEY` | App server | Yes | Publishable/anon key used for server-side user-authenticated requests |
| `SUPABASE_SERVICE_ROLE_KEY` | App server | Yes for privileged server operations | Server-only key used by trusted administrative functions; bypasses RLS and must never be exposed to the browser |
| `DATABASE_URL` | Drizzle Kit | Yes for migrations | Postgres connection string used to apply schema migrations |
| `VISION_SERVICE_URL` | App server | For detection | Base URL of the Python vision service, e.g. `http://localhost:8000` |
| `VISION_API_TOKEN` | App server and vision service | For detection | Shared bearer token protecting the inference endpoint; use the same secret on both services |
| `YOLO_MODEL` | Vision service | No | Model filename/path or supported Ultralytics model name; defaults to `yolov8n.pt` |
| `YOLO_CONFIDENCE` | Vision service | No | Detection confidence threshold; defaults to `0.35` |
| `VITE_SITE_URL` | Browser build | Production | Canonical public HTTPS origin used by canonical links, sitemap, and robots.txt |
| `VITE_GA4_ID` | Browser build | No | GA4 measurement ID; analytics loads only after visitor consent |
| `VITE_SEARCH_CONSOLE_VERIFICATION` | Browser build | No | Google Search Console verification value |
| `CONTACT_WEBHOOK_URL` | App server | Optional | HTTPS endpoint that accepts `{ name, email, message }` JSON |
| `CONTACT_WEBHOOK_TOKEN` | App server | Optional | Bearer token for the contact webhook; never expose as a `VITE_*` value |

Example local settings (replace the placeholders):

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY

SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVER_ONLY_SERVICE_ROLE_KEY
DATABASE_URL=YOUR_POSTGRES_CONNECTION_STRING

VISION_SERVICE_URL=http://localhost:8000
VISION_API_TOKEN=replace-with-the-same-long-random-secret-on-both-services
VITE_SITE_URL=SET_TO_YOUR_PUBLIC_HTTPS_ORIGIN
# Optional; keep these server secrets in your host's secret manager.
CONTACT_WEBHOOK_URL=SET_TO_PROVIDER_HTTPS_ENDPOINT
CONTACT_WEBHOOK_TOKEN=replace-with-a-provider-issued-secret
```

`VITE_*` values are bundled for client use. Never put a service-role key, database password, or vision token in a `VITE_*` variable, a checked-in file, or client-side code.

## Database and Supabase setup

1. Create or select a Supabase project and copy its project URL, publishable/anon key, service-role key, and Postgres connection string into the appropriate environment variables.
2. Apply the Drizzle migrations with `npx drizzle-kit migrate`.
3. In the Supabase dashboard, configure the authentication providers and redirect URLs for your local and deployed app origins. Google sign-in also requires valid OAuth provider credentials and matching redirect URLs.
4. Choose the email-confirmation policy that fits your deployment. The repository's `supabase/config.toml` disables email confirmation for a local Supabase CLI stack; hosted project settings are configured separately in the Supabase dashboard.
5. Confirm that the required Storage bucket and Realtime publication are present as specified by the SQL migrations and application setup.

The first account created after the role trigger is installed becomes administrator. Later accounts are viewers by default. Do not make the service-role key available to browser code: it bypasses row-level security.

## Vision service setup

The inference API is an independent FastAPI service. From the repository root, create and activate a virtual environment:

```sh
cd vision-service
python -m venv .venv
```

Activate it, install dependencies, set the service token, and start the API:

```sh
python -m pip install -r requirements.txt
```

PowerShell:

```powershell
$env:VISION_API_TOKEN = "replace-with-the-same-long-random-secret"
uvicorn app:app --host 127.0.0.1 --port 8000
```

macOS/Linux:

```sh
export VISION_API_TOKEN="replace-with-the-same-long-random-secret"
uvicorn app:app --host 127.0.0.1 --port 8000
```

Set the same token in the app server's `VISION_API_TOKEN` and set `VISION_SERVICE_URL=http://localhost:8000`. The service exposes `GET /health` and an authenticated `POST /detect` endpoint. Detection accepts JPEG, PNG, or WebP frames up to 12 MB and returns vehicle classes (`car`, `motorcycle`, `bus`, `truck`), confidence, normalized bounding boxes, frame size, selected lane count, and a heuristic density label.

The default model is `yolov8n.pt`; Ultralytics may download it the first time inference runs. For deployments without model-download access, provision a supported model file and point `YOLO_MODEL` to it. The model must include the COCO vehicle class IDs used by this service.

Optional container run:

```sh
docker build -t smart-traffic-vision ./vision-service
docker run --rm -p 8000:8000 \
  -e VISION_API_TOKEN="replace-with-a-long-random-secret" \
  smart-traffic-vision
```

## Commands

Run these from the repository root:

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run build` | Create the production build |
| `npm run preview` | Preview the production build locally |
| `npm run test` | Run the Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run lint` | Run ESLint |
| `npx drizzle-kit migrate` | Apply pending database migrations |

Run Python vision-service tests from the `vision-service` directory after installing its dependencies:

```sh
python -m unittest
```

## Deployment notes

- Deploy the TanStack Start app and vision service as separate services.
- Build with `VITE_SITE_URL` set to the final HTTPS origin. GA4 and Search Console values are optional; verify Search Console ownership and submit `/sitemap.xml` after deployment.
- Configure the contact webhook URL and bearer token as server runtime secrets. The endpoint must accept JSON fields `name`, `email`, and `message`; test delivery and retention with the provider before launch. Contact throttling is best-effort per server isolate, so enable a managed edge rate limit and bot challenge at the hosting layer for public production traffic.
- Ensure the hosting layer redirects HTTP to HTTPS. The app adds HSTS on HTTPS responses and standard browser security headers.
- Provide server-only values through the hosting platform's secret manager. `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` must be available during the client build; server secrets must be available at runtime.
- Deploy the vision API behind HTTPS, restrict access to the app server where practical, and provision its model and shared token securely.
- Configure Supabase Auth redirect URLs, OAuth providers, email policy, database migrations, Storage, and Realtime for the production project.
- Keep public signal control disconnected. This application is designed for software simulation and does not provide certified controller logic or field safety systems.

## Known limits

- Signal behavior and vehicle movement are simulations, not commands sent to physical infrastructure.
- YOLO output depends on the configured model, camera/frame quality, and inference environment; results are not guaranteed to be accurate.
- Lane counts use image geometry and selected lane settings; density is a heuristic per-frame label.
- Sampling video or webcam frames can count the same vehicle repeatedly; this is not object tracking or unique-vehicle counting.
- Waiting time, fuel, throughput comparisons, and CO₂ values are simulation-derived estimates and should not be interpreted as measured operational results.
- Real deployment requires additional field validation, privacy review, accessibility/security review, and independent traffic engineering and safety certification.
