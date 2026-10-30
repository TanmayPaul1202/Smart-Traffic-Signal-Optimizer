# 🚦 Smart Traffic Signal Optimizer

**Intelligent Adaptive Traffic Management System**

Smart Traffic Signal Optimizer is a web command center for intersection monitoring, traffic simulation, camera-based vehicle detection, and emergency-priority workflows. Signal control is simulated in software. The app does not connect to public traffic lights or roadside equipment.

## Features

- 📊 Intersection dashboard with saved traffic snapshots and event history.
- 🚗 Adaptive and fixed-time four-way signal simulation with queues, phase timers, amber and all-red clearance.
- 📷 YOLO vehicle detection from uploaded images, video, or a browser camera. Results include vehicle classes, bounding boxes, lane counts, and a heuristic density label.
- 🚑 Emergency request workflow for ambulance, fire, and police vehicles, with role checks and safe simulated preemption.
- 📈 Persisted analytics and CSV reports. Fuel, CO₂, and waiting-time values are estimates based on the simulation inputs.
- 🔐 Supabase authentication, row-level security, storage, and Realtime updates.

## Modes and limits

Traffic and signal movement are simulations. A detection is produced by the configured YOLO service only when that service is available; the UI does not substitute generated AI results. Repeated video or webcam samples are separate observations and may count the same vehicle more than once. Detection density is a configurable heuristic, not an engineering traffic measurement. Fuel and emissions are estimates, not measured outcomes.

Camera capture requires browser permission and a secure origin (HTTPS or localhost). The Python vision service requires its model weights; Ultralytics downloads the configured model on first use if it is not already present. No real traffic controller or public signal API is used.

## Stack

- React, TypeScript, TanStack Start and TanStack Router
- Supabase Auth, Postgres, Storage, and Realtime
- Python, FastAPI, OpenCV, and Ultralytics YOLO
- Tailwind CSS, Radix UI, TanStack Query, and Recharts

## Local setup

Requirements: Node.js, npm, Python 3.10+, and a Supabase project or local Supabase stack.

1. Install the application dependencies:

   ```sh
   npm install
   ```

2. Configure the Supabase project. Put the browser-safe URL and publishable key in `.env.local`; server variables are used for SSR and migrations:

   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
   SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
   DATABASE_URL=YOUR_POSTGRES_CONNECTION_STRING
   ```

   Keep secret keys server-side. Never put a Supabase service-role key or database password in a `VITE_*` variable.

3. Apply the SQL migrations to the Supabase database using the project database connection:

   ```sh
   npx drizzle-kit migrate
   ```

   The initial migration installs the schema, row-level-security policies, realtime publication entries, and example intersection configurations. Later migrations add camera metadata, remove seeded metric history, and restrict signup roles and emergency transitions. The first account becomes an administrator; later signups receive read-only viewer access. An administrator must grant operational roles through the secured database administration workflow. Review these migrations against your target database before applying them.

4. Start the vision service in another terminal:

   ```sh
   cd vision-service
   python -m venv .venv
   # Activate .venv for your shell, then:
   pip install -r requirements.txt
   set VISION_API_TOKEN=replace-with-a-long-random-secret
   uvicorn app:app --host 0.0.0.0 --port 8000
   ```

   On PowerShell, set the token with `$env:VISION_API_TOKEN="replace-with-a-long-random-secret"`. Optionally set `YOLO_MODEL` to a model path or Ultralytics model name. The model must support the COCO vehicle class IDs used by the service.

5. Add the server-only vision settings to the app environment and run the app:

   ```env
   VISION_SERVICE_URL=http://localhost:8000
   VISION_API_TOKEN=the-same-long-random-secret
   ```

   ```sh
   npm run dev
   ```

For production, deploy the vision service behind HTTPS and configure the app’s server environment with its URL and shared token. Do not expose the token to the browser. Configure Supabase Auth providers, allowed redirect URLs, email confirmation policy, storage, and Realtime in the Supabase project dashboard.

The vision service can also be deployed as a container:

```sh
docker build -t smartjunction-vision ./vision-service
docker run --rm -p 8000:8000 -e VISION_API_TOKEN=replace-with-a-long-random-secret smartjunction-vision
```

The container downloads `yolov8n.pt` on its first inference unless `YOLO_MODEL` points to a model already provisioned in the container.

## Commands

```sh
npm run dev       # Start the app
npm run build     # Create the production build
npm run preview   # Preview the built app
npm run test      # Run unit tests
npm run lint      # Run ESLint
```

## Safe deployment

Deploy the TanStack Start application and the Python vision service as separate services. Provide the Supabase and vision-service environment values through the deployment platform’s secret manager. The app only changes its own simulated signal state and saved database records; any future field-controller integration requires separate safety engineering and is outside this project.
