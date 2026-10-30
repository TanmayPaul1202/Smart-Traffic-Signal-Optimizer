# 🚦 Smart Traffic Signal Optimizer

A web-based traffic operations command center for monitoring intersections, simulating signal behavior, and coordinating emergency vehicle priority. The app is designed as a demonstration and training tool.

**Live app:** [smart-junction-retrofit-kit.lovable.app](https://smart-junction-retrofit-kit.lovable.app)  
**Lovable project:** [Open in Lovable](https://lovable.dev/projects/6e73657f-3f28-4eab-beaf-3a01b65e1690)

## ✨ What’s included

- **Command dashboard** with intersection status, traffic snapshots, and simulation controls.
- **Intersection simulator** for comparing adaptive and fixed-time signal behavior using modeled traffic.
- **AI vehicle detection** for analyzing uploaded intersection images and counting vehicles by lane.
- **Camera dashboard** for reviewing detection uploads alongside the simulator.
- **Emergency priority** workflow for submitting and reviewing ambulance, fire, and police corridor requests.
- **Analytics and reports** with traffic trends, estimated emissions, and CSV exports.
- **Role-aware access** for administrators, municipal engineers, traffic police, and ambulance responders.

> ⚠️ This project does not connect to or control public traffic signals. Traffic, signal behavior, and environmental figures are simulated or estimated. Emergency history examples shown before the first real request are labeled as sample data.

## 🧰 Tech stack

- React 19 and TypeScript
- TanStack Start and TanStack Router
- Supabase authentication, database, storage, and realtime updates
- Tailwind CSS 4 and Radix UI
- TanStack Query, Recharts, and Lucide icons

## 🚀 Run locally

You’ll need Node.js and npm installed.

```bash
git clone <repository-url>
cd smart-traffic-signal-optimizer
npm install
npm run dev
```

Open the local URL printed by Vite.

### Backend configuration

The deployed app uses its connected Lovable Cloud backend. For a standalone local setup, configure a Supabase project and provide its URL and publishable key to the app:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

Place these values in a local `.env.local` file. Do not commit credentials. The schema and initial intersection and traffic data are defined in `drizzle/migrations`.

For immediate email/password signup in a local Supabase stack, `supabase/config.toml` has email confirmations disabled. Hosted Lovable Cloud authentication settings are managed in Lovable under **More → Users → Settings → Email**.

## 📦 Useful commands

```bash
npm run dev       # Start the development server
npm run build     # Create a production build
npm run preview   # Preview the production build
npm run lint      # Run ESLint
npm test          # Run the test suite
```

## 🤝 Development with Lovable

This project is connected to [Lovable](https://lovable.dev). Changes made in the Lovable editor sync with the connected Git branch. Keep that branch in a working state so the project remains usable in both environments.
