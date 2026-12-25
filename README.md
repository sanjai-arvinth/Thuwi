<div align="center">

<img src="docs/banner.svg" alt="Thuwi: plan like Linear, level up like an RPG" width="100%">

<br>

**A keyboard-first study & project tracker that feels like Linear and rewards you like Habitica.**<br>
Track issues, time every focus session, keep your streaks, climb a daily rank and spend the gold on real-life treats.

<br>

![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-Drizzle-003B57?style=for-the-badge&logo=sqlite&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-ready-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![Cloudflare](https://img.shields.io/badge/Cloudflare-Tunnel_%2B_R2-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)
![License](https://img.shields.io/badge/License-Apache_2.0-blue?style=for-the-badge)

[**Features**](#-features) · [**Commands**](#-commands) · [**Start it**](#start-it) · [**How the game works**](#how-the-game-works) · [**Host it**](#host-from-your-laptop-free-cloudflare-tunnel) · [**Security**](#security) · [**Backups**](#backups)

</div>

<br>

<p align="center">
  <img src="docs/screenshots/dashboard.jpg" alt="Thuwi dashboard: issues solved, today's rank, focus stats and a year heatmap" width="100%">
</p>

## ✨ Features

<table>
<tr>
<td width="50%" valign="top">

### 🗂️ Linear-style issues
Projects → issues (`STU-101`) with statuses, priorities, labels, markdown, **list & kanban board**, a command
palette and keyboard shortcuts for everything.

</td>
<td width="50%" valign="top">

### ⏱️ Built-in focus timer
Stopwatch, **Pomodoro 25/5 & 50/10** and manual logs on every issue and project, rolled up into a
LeetCode-style dashboard with 7/30-day charts and a year heatmap.

</td>
</tr>
<tr>
<td valign="top">

### 🏆 Daily ranks
Climb **Bronze I → Grandmaster** every day by focus time (10 h = the top), with rank-up and league-up
celebrations, sounds and motion.

</td>
<td valign="top">

### 🔥 Habits, dailies & to-dos
Streaks, subtasks, **XP / levels / HP / gold**, critical hits, and to-dos linked to issues: finish one and the
other follows.

</td>
</tr>
<tr>
<td valign="top">

### 🎁 Rewards shop
Spend gold on rewards you define ("Order biryani", "Movie night"), or attach a real treat to a task that
unlocks when it's done.

</td>
<td valign="top">

### 📝 Two activity tabs
Every issue and project has a **progress log** (what you learned, newest first) and a capped **change history**.

</td>
</tr>
<tr>
<td valign="top">

### 🔐 Private accounts
Username + password sign-in, **one SQLite database per account**, scrypt hashes, signed sessions, CSRF and
brute-force protection.

</td>
<td valign="top">

### ☁️ Backups & cloud sync
Compressed, de-duplicated, rotated snapshots, plus an optional free **cloud vault** (Cloudflare R2 / Backblaze
B2): log in on a new device and everything comes back.

</td>
</tr>
</table>

<details>
<summary><b>📸 More screenshots</b></summary>
<br>

| Issues: list | Issues: board |
| --- | --- |
| <img src="docs/screenshots/issues-list.jpg" alt="Issue list grouped by status"> | <img src="docs/screenshots/issues-board.jpg" alt="Kanban board"> |
| **Habits, dailies & to-dos** | **Rewards shop** |
| <img src="docs/screenshots/habits.jpg" alt="Habits, dailies and to-dos"> | <img src="docs/screenshots/shop.jpg" alt="Rewards shop"> |

<sub>Screenshots use the built-in demo data (`SEED_DEMO_DATA=true`).</sub>
</details>

---

## 🧰 Commands

Everything you need day to day, in one place. Run them from the project folder (`F:\Thuwi`).
Windows commands are for **PowerShell**; `start.cmd <flag>` does the same from a double-click or `cmd`.

### ▶️ Start, stop & status

| Windows (PowerShell) | macOS / Linux | What it does |
| --- | --- | --- |
| `.\start.ps1` *(or double-click `start.cmd`)* | `./start.sh` | Start Docker if needed, rebuild what changed, start Thuwi **and** the Cloudflare Tunnel, open the browser |
| `.\start.ps1 -NoBrowser` | — | Same, without opening the browser |
| `.\start.ps1 -Fast` | `./start.sh --fast` | Start without rebuilding (quickest) |
| `.\start.ps1 -NoTunnel` | `./start.sh --no-tunnel` | Start Thuwi **local only**: stops the tunnel, so the public site goes offline |
| `.\start.ps1 -Stop` | `./start.sh --stop` | Stop the tunnel **and** Thuwi (a final backup of every account is taken) |
| `.\start.ps1 -Status` | `./start.sh --status` | Container health, whether the tunnel is up, latest backups |
| `.\start.ps1 -Logs` | `./start.sh --logs` | Follow the server logs (`Ctrl+C` to leave) |
| `.\start.ps1 -Backup` | `./start.sh --backup` | Back up every account right now |
| `.\start.ps1 -Dev` | `./start.sh --dev` | Run without Docker, with hot reload (for coding) |

Local address: **http://localhost:3000** · public address: **https://thuwi.sanjaiarvinth.in** (while the tunnel runs).

### 🌐 Cloudflare Tunnel

| Command | What it does |
| --- | --- |
| `.\start.ps1` / `.\start.ps1 -NoTunnel` | Go public / go private (the script runs cloudflared hidden in the background) |
| `Get-Content logs\cloudflared.log -Tail 20 -Wait` | Watch the tunnel log |
| `Get-Process cloudflared` | Is any cloudflared running? (the script's own PID is in `logs\cloudflared.pid`) |
| `cloudflared tunnel list` | Your tunnels and how many connections each has |
| `cloudflared tunnel info thuwi` | Connector details for the `thuwi` tunnel |
| `cloudflared tunnel run thuwi` | Run the tunnel by hand in a terminal (not needed with `start.ps1`) |
| `cloudflared tunnel route dns thuwi thuwi.sanjaiarvinth.in` | One-time: point the subdomain at the tunnel |

### 👤 Accounts (sign-up is off)

| Command | What it does |
| --- | --- |
| `docker exec thuwi node scripts/user.mjs list` | List accounts and their last login |
| `docker exec thuwi node scripts/user.mjs add alice` | Create an account with a strong random password (printed once) |
| `docker exec thuwi node scripts/user.mjs add alice 'my-password'` | Create an account with a password you choose (8+ characters) |
| `docker exec thuwi node scripts/user.mjs passwd alice` | New password for `alice` and sign her out everywhere (add `'pass'` to choose it) |
| `npm run user -- list` *(also `add`, `passwd`)* | The same without Docker, on `./data` |

In the app: **Settings → Account** to rename, change password, *Log out* or *Log out everywhere*.

### 💾 Backups & data

| Command / place | What it does |
| --- | --- |
| **Settings → Backups → Back up now** | Snapshot your account (also pushed to the cloud vault if set up) |
| **Settings → Backups → Restore latest / Restore from file…** | Roll your account back (a safety backup is taken first) |
| **Settings → Backups → Sync now / Restore from cloud** | Push to / pull from the R2 cloud vault |
| `.\start.ps1 -Backup` | Back up every account from the terminal |
| `dir backups\<username>` | Your compressed backups on disk (`.db.gz`) |
| **Settings → Start fresh** (type `RESET`) | Wipe your own account's data (a full backup is saved first) |

### 🛠️ Development (Node, no Docker)

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies |
| `npm run dev` | Dev server with hot reload → http://localhost:3000 |
| `npm run build` then `npm start` | Production build and server |
| `npm run typecheck` | TypeScript check |
| `npm run db:migrate -- <username>` | Apply migrations to one account |
| `npm run db:seed -- <username>` | Fill an empty account with demo data |
| `npm run db:reset -- <username>` | Wipe one account and refill it with demo data (stop the server first) |
| `npm run db:generate` | New SQL migration after editing `src/db/schema.ts` |
| `npm run db:studio` | Browse a database with Drizzle Studio |
| `npm audit --omit=dev` | Check production dependencies for known vulnerabilities |

### 🐳 Docker directly

| Command | What it does |
| --- | --- |
| `docker compose up -d --build` | Build and start (what `start.ps1` runs) |
| `docker compose ps` | Is the container up and healthy? |
| `docker compose logs -f --tail 100 thuwi` | Follow logs |
| `docker compose restart thuwi` | Restart (snapshots every account on the way down) |
| `docker compose stop` | Stop, keeping all data |
| `docker compose down` | Remove the container; data stays in the `thuwi-data` volume |
| `docker exec -it thuwi sh` | Shell inside the container |
| ⚠️ `docker compose down -v` | **Deletes the live data volume.** Backups in `./backups` survive, but avoid this |

### 📦 Update & publish (git)

| Command | What it does |
| --- | --- |
| `git status` | What changed |
| `git add -A` then `git commit -m "message"` | Save a version locally |
| `git push` | Upload to GitHub |
| `git pull` then `.\start.ps1` | Get the latest code and rebuild |
| `git log --oneline` | History |

`.env`, `data/`, `backups/`, `logs/` and `test-accounts.txt` are git-ignored, so they never reach GitHub.

## Start it

**Windows:** double-click **`start.cmd`** (or run `.\start.ps1` in PowerShell). **macOS / Linux:** `./start.sh`.

The script starts Docker Desktop if it isn't running, builds the image (only what changed), starts the container,
waits until it's healthy and opens http://localhost:3000. A fresh install asks you to **create an account**, then for your
name and daily goal. The first account takes over anything that was already in Thuwi.

| Command | What it does |
| --- | --- |
| `start.cmd` / `.\start.ps1` | Start (rebuilds changed layers) and open the browser |
| `.\start.ps1 -Fast` | Start without rebuilding |
| `.\start.ps1 -Stop` | Stop — a final backup is taken on the way down |
| `.\start.ps1 -Backup` | Back up every account right now (a quick restart that snapshots on the way down) |
| `.\start.ps1 -Status` | Container status + latest backups |
| `.\start.ps1 -Logs` | Follow the server logs |
| `.\start.ps1 -Dev` | Run without Docker (`npm run dev`, hot reload) |
| `.\start.ps1 -NoTunnel` | Start without the Cloudflare Tunnel (stays on this computer) |

(`start.sh` takes the same options as `--fast`, `--stop`, `--backup`, `--status`, `--logs`, `--dev`, `--no-tunnel`.)

## Quick start without Docker

Requires Node.js 20.9+ (tested on Node 26).

```bash
npm install
cp .env.example .env      # already done if .env exists
npm run dev               # → http://localhost:3000
```

Open it, create your account, and you're in. Want sample data to explore first? Set `SEED_DEMO_DATA=true`
(every new account starts with demo data) or run `npm run db:seed -- <username>`.

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run build && npm start` | Production build + server |
| `npm run db:reset -- <username>` | Wipe one account's data and refill it with demo data (stop the server first) |
| `npm run db:seed -- <username>` | Demo data for an account, only if it's empty |
| `npm run db:generate` | Create a new SQL migration after editing `src/db/schema.ts` |
| `npm run db:studio` | Browse the DB with Drizzle Studio |
| `npm run typecheck` | TypeScript check |

To start over at any time use **Settings → Start fresh** (type `RESET`; a full backup is saved first). It only
touches your own account.

### Run it in Docker locally

The image uses Next.js `standalone` output (~450 MB, mostly the Node base image).

```bash
docker compose up -d --build   # → http://localhost:3000
docker compose logs -f thuwi
```

The live database lives in the `thuwi-data` volume (`/app/data/thuwi.db` inside the container). Backups are written to
`./backups` on your machine — a normal folder outside Docker, so even `docker compose down -v` can't delete them.

---

## Keyboard

| Keys | Action |
| --- | --- |
| `Ctrl/⌘ K` | Command palette (create, navigate, timers, status, search issues, check off dailies) |
| `C` | Create issue (in the current project) |
| `J` / `K`, `↑` / `↓` | Move selection in a list/board · `Enter` opens it |
| `Space` | Start / pause the timer on the selected (or hovered) issue |
| `T` | Pick a timer mode for the selected issue (stopwatch, pomodoro) |
| `S` / `P` | Change status / priority of the selected issue (`1`–`5` pick a status) |
| `B` | Toggle list ↔ board |
| `G` then `D` / `I` / `H` / `S` | Dashboard / All issues / Habits / Shop |
| `[` | Collapse sidebar |
| `M` | Mute / unmute sounds |
| `?` | Cheat sheet |

---

## How the game works

| Action | Reward |
| --- | --- |
| Complete an issue | 10–40 XP by priority (Urgent 40 · High 30 · Medium 20 · Low 12 · None 10), gold = 20% of XP |
| Focus time | 1 XP + 0.2 gold per minute (logged when you stop the timer) |
| Finish a Pomodoro round | +10 XP, +2 gold bonus |
| Check a daily | 12 XP × difficulty × (1 + 5% per daily-streak day, max +50%) |
| `+` on a habit / check a to-do | 8 / 10 XP × difficulty |
| `−` on a habit | −1 to −5 HP by difficulty |

- **Streak multiplier:** each streak day adds +2.5% to all XP and gold (max ×1.5 at 20 days).
- **Critical hits:** about 13% of completions roll a 1.5× crit and 3% roll a 2× crit, with a toast, a sparkle sound and confetti.
- **Daily goal / streak:** a day counts if you focus for the daily goal (default 60 min, set in Settings) *or* finish every daily that's due. The flame in the top bar flickers and shows a dot while today's goal is still open.
- **Day rollover:** the first visit of a new day settles the days you missed. A missed daily resets its own streak and costs a little HP for yesterday only, never compounding. You can turn HP penalties off.
- **HP & fainting:** at 0 HP you lose 10% of your gold and HP refills. You never lose levels.
- **No farming:** reopening an issue or unchecking a daily takes back its XP and gold, and the level-up fanfare only plays for a new highest level.
- **Shop:** define real-life rewards and buy them with gold. Health Potion (25 gold) restores 15 HP.
- **Custom rewards per task:** give a to-do, daily or issue its own treat ("Watch an episode"). Finishing it still earns
  XP but **no gold**; the treat appears in **Shop → Unlocked treats** to mark as enjoyed.
- **Subtasks:** to-dos and dailies take a checklist (dailies' ticks reset each day). Each finished subtask adds 10% to the
  task's reward when you complete it (up to double).
- **Linked to-dos:** link a to-do to an issue (edit the to-do, or "Add to my to-dos" on the issue). Checking the to-do moves
  the issue to Done and pays the issue's reward; moving the issue to Done checks the to-do. Undoing either undoes both.

### Daily ranks

Every day starts at **Bronze I** and climbs with focus minutes (logged time + the timer that's running):

| League | Tiers (minutes needed today) |
| --- | --- |
| Bronze | I 0 · II 25 · III 50 |
| Silver | I 75 · II 100 · III 125 |
| Gold | I 150 · II 175 · III 200 · IV 225 |
| Platinum | I 255 · II 285 · III 315 · IV 345 |
| Diamond | I 380 · II 415 · III 450 · IV 485 |
| Heroic | 520 (8h 40m) |
| Master | 560 (9h 20m) |
| Grandmaster | 600 (10 h) |

Moving up inside a league (Silver I → II) plays the neon **Rank up** card; entering a new league (Silver → Gold) plays the
cinematic **League up** with letterbox bars and confetti. Both fire the moment you cross the line, mid-session. The
built-in fanfares are original synth compositions. To use your own clips (any mp3/wav/ogg up to 3 MB), go to
**Settings → Rank-up sounds**; they're stored in the database, so backups carry them. The ladder lives in `src/lib/ranks.ts`
if you want to tune the thresholds.

---

## Architecture

```
Thuwi/
├─ src/
│  ├─ app/
│  │  ├─ (app)/                 # authenticated app shell (sidebar, top bar, palette)
│  │  │  ├─ page.tsx            # Dashboard: stat tiles, heatmap, dailies, charts, feed
│  │  │  ├─ issues/             # All issues (list/board)
│  │  │  ├─ projects/[slug]/    # Project: issues + overview/activity + timer
│  │  │  ├─ issue/[identifier]/ # Issue detail (STU-101): markdown, properties, timeline
│  │  │  ├─ habits/             # Habits · Dailies · To-dos
│  │  │  ├─ shop/               # Rewards shop
│  │  │  └─ settings/
│  │  ├─ login/ · signup/       # username + password screens
│  │  └─ api/                   # REST route handlers (JSON)
│  ├─ components/               # shell/, issues/, timer/, activity/, game/, dashboard/, ui/
│  ├─ db/                       # Drizzle schema + per-account libSQL client (picked per request)
│  ├─ server/                   # domain logic: game.ts (XP, streak, cron), issues, timer, habits, stats,
│  │                            #   accounts · session · users (auth), backup · vault (cloud sync) · s3
│  ├─ hooks/                    # TanStack Query hooks with optimistic mutations, timer controls
│  ├─ stores/                   # Zustand: UI state, FX (toasts, floaters, level-up)
│  ├─ sfx/sound-engine.ts       # Web Audio synthesizer — every sound effect
│  ├─ lib/                      # shared types, constants, game formulas, day math, auth
│  ├─ proxy.ts                  # login gate (Next 16 "proxy", formerly middleware)
│  └─ instrumentation.ts        # boot: session secret, backup + cloud sync schedulers
├─ drizzle/                     # SQL migrations (applied automatically on boot)
├─ scripts/                     # migrate / seed / reset CLIs
├─ deploy/                      # Caddy + prod compose overlay, nginx example, prod env template
├─ data/                        # accounts.db + users/<id>/thuwi.db (git-ignored)
├─ Dockerfile · docker-compose.yml
```

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Motion (Framer Motion) ·
Drizzle ORM + libSQL/SQLite · TanStack Query (optimistic UI) · Zustand · dnd-kit · cmdk · canvas-confetti.

**Data flow:** the server is the source of truth for rewards: XP, crits and streaks are all calculated in `src/server`.
Every mutation returns `{ data, events, player }`. The client updates its caches optimistically, so checkboxes and
status changes respond instantly. When the response arrives, `events` (reward, crit, levelUp, streak, damage…) are played
as sound, toasts, floaters and confetti by `src/lib/fx.ts`.

**Timer:** one active timer is stored in the DB (`active_timer`), so it survives reloads, tab switches and restarts. The
client only renders the clock. Pomodoro phases complete on time, ring a bell, log the focus round and start the break.
Moving an issue to Done while its timer runs stops the timer and logs the session; starting a timer on another issue logs the current one first.

### Database schema (SQLite)

`data/accounts.db` holds the accounts (username, scrypt password hash, session version, cloud sync state).
Each account's data is its own file, `data/users/<id>/thuwi.db`, with the tables below. Every API request runs as
the signed-in account (an `AsyncLocalStorage` scope), so one account can never read another's database.
Migrations run on each account's database the first time it's used after an update.

| Table | Purpose |
| --- | --- |
| `projects` | name, slug, icon, color, markdown description, archived |
| `issues` | `number` (→ `STU-101`), project, title, markdown, status, priority, sort order, reward granted |
| `labels`, `issue_labels` | tags (many-to-many) |
| `time_entries` | issue/project, mode (stopwatch/pomodoro/manual), start/end, duration, day key |
| `active_timer` | singleton running/paused timer (segments, phase, pomodoro count) |
| `activities` | `comment` = your progress log (never pruned); everything else is change history, capped per issue/project (Settings, default 50) |
| `habits` | type `habit`/`daily`/`todo`, difficulty, +/−, weekday bitmask, streaks, subtasks (JSON), linked issue, custom reward |
| `treats` | real-life rewards unlocked by tasks with a custom reward (claimed / not yet) |
| `media` | your uploaded rank-up sounds |
| `habit_logs` | each +/−/check with the XP & gold it granted (so it can be reversed) |
| `rewards` | shop items (custom or potion) |
| `player` | name, total XP (level is derived), max level, gold, HP, streak, cron bookkeeping |
| `settings` | issue prefix & counter, daily goal, HP penalty, pomodoro defaults, change-log limit |

Day boundaries (streaks, dailies, heatmap) use `TZ` (default `Asia/Kolkata`).

---

## Host from your laptop (free, Cloudflare Tunnel)

Thuwi can be public at `https://thuwi.sanjaiarvinth.in` straight from this computer. A **Cloudflare Tunnel** (free)
connects out to Cloudflare, so there's no router setup or port forwarding, HTTPS is automatic, and your home IP stays
hidden. The site is up while the laptop is on and Docker is running.

There are two ways to run the tunnel; `start.ps1` / `start.sh` handle both.

**A. cloudflared installed on the laptop (named tunnel).** Install cloudflared, then once:
```powershell
cloudflared tunnel login                     # pick sanjaiarvinth.in in the browser
cloudflared tunnel create thuwi
cloudflared tunnel route dns thuwi thuwi.sanjaiarvinth.in
```
and create `%USERPROFILE%\.cloudflared\config.yml`:
```yaml
tunnel: <tunnel id>
credentials-file: C:\Users\<you>\.cloudflared\<tunnel id>.json
ingress:
  - hostname: thuwi.sanjaiarvinth.in
    service: http://localhost:3000
  - service: http_status:404
```
From then on, `.\start.ps1` starts Thuwi **and** runs `cloudflared tunnel run thuwi` hidden in the background
(log: `logs\cloudflared.log`). `.\start.ps1 -Stop` stops both, `-Status` shows the tunnel, `-NoTunnel` keeps Thuwi local.
It refuses to go public while there's no account and sign-up is open, so nobody can claim your Thuwi first.
A cloudflared you start by hand is left alone. A different tunnel name? Set `CLOUDFLARE_TUNNEL_NAME`.

**B. Dashboard tunnel with a token (cloudflared runs in Docker):**

1. **Domain on Cloudflare:** add `sanjaiarvinth.in` to a free Cloudflare account and switch the nameservers at your
   registrar.
2. **Create your account first,** while Thuwi is still private: `.\start.ps1`, then sign up at http://localhost:3000.
3. **Create the tunnel:** Cloudflare dashboard → **Zero Trust → Networks → Tunnels → Create a tunnel → Cloudflared**,
   name it `thuwi`, pick **Docker** as the environment and copy the token (the long string after `--token`). You don't
   need to run the command it shows.
4. **Public hostname** (next screen of the same wizard): subdomain `thuwi`, domain `sanjaiarvinth.in`, service type
   **HTTP**, URL **`thuwi:3000`** (the container's name, because cloudflared runs next to it in Docker).
5. **In `.env`:**
   ```env
   THUWI_DOMAIN=thuwi.sanjaiarvinth.in
   CLOUDFLARE_TUNNEL_TOKEN=<the token>
   ALLOW_SIGNUP=false
   ```
6. `.\start.ps1`. It starts Thuwi plus the tunnel (`deploy/docker-compose.tunnel.yml`) and prints the public
   address. Everyone else comes in over HTTPS; port 3000 only ever listens on the laptop itself (`127.0.0.1`).

**Keep it up:**
- *Docker Desktop → Settings → General → Start Docker Desktop when you sign in.* The containers restart by themselves.
- *Windows Settings → System → Power:* never sleep when plugged in. *Control Panel → Power Options → Choose what
  closing the lid does → Do nothing* if you keep the lid closed.
- **Turn on the R2 cloud vault** (above). If the laptop dies, you log in to any new Thuwi and your data comes back.

**Extra lock (optional):** *Zero Trust → Access → Applications → Add → Self-hosted*, for `thuwi.sanjaiarvinth.in`,
with a policy allowing only your email. Cloudflare then asks for a one-time code sent to your email before anyone can
even see the Thuwi login page.

**Stop being public:** remove `CLOUDFLARE_TUNNEL_TOKEN` from `.env` and run `.\start.ps1` (or delete the tunnel in
Cloudflare). **Later, moving to a server:** follow *Deploy to your domain* below and log in there; your data comes
from R2.

## Deploy to your domain (e.g. `thuwi.sanjaiarvinth.in`)

The deploy uses one small VPS with Docker. Caddy sits in front and gets HTTPS certificates automatically.

1. **DNS:** create an `A` record `thuwi.sanjaiarvinth.in → <your VPS IP>`. Keep the apex `sanjaiarvinth.in` for your portfolio.
2. **On the VPS:**
   ```bash
   git clone <your repo> thuwi && cd thuwi
   cp deploy/.env.production.example .env
   # edit .env: set THUWI_DOMAIN (and the BACKUP_S3_* cloud variables, see below)
   docker compose -f docker-compose.yml -f deploy/docker-compose.prod.yml up -d --build
   ```
3. Open `https://thuwi.sanjaiarvinth.in/signup` and create your account. Sessions last 30 days.
4. **Close sign-up:** set `ALLOW_SIGNUP=false` in `.env` and run the same `docker compose … up -d` again, so nobody
   else can create an account on your public server. (Logging in keeps working.)

The production overlay:
- stops publishing port 3000, so only Caddy can reach the app;
- sets `COOKIE_SECURE=true` (cookies only over HTTPS);
- turns the demo seed off;
- serves the app on ports 80 and 443.

The session-signing secret is generated on first boot and kept in the data volume (`/app/data/.auth-secret`).

**Prefer Nginx?** See `deploy/nginx.conf.example`. Use plain `docker-compose.yml`, but bind the port to localhost
(`"127.0.0.1:3000:3000"`) and set `COOKIE_SECURE=true` in `.env`.

**Move your laptop data to the server:** easiest is the cloud vault: set the same `BACKUP_S3_*` values on both,
click **Back up now** on the laptop, then log in on the server with the same username and password. Without a
cloud: **Settings → Backups → Download latest** on the laptop, then **Restore from file…** on the server.

**Backups:** see [Backups](#backups) below. On a VPS, set the `BACKUP_S3_*` variables so copies leave the machine.

**Updates:** `git pull && docker compose -f docker-compose.yml -f deploy/docker-compose.prod.yml up -d --build`.
Migrations apply automatically on boot.

## Accounts

Thuwi asks everyone to sign in. Go to **/signup** and pick a username (3–32 characters: letters, numbers, `.`, `_`, `-`)
and a password (8+ characters). Then log in at **/login** with the same pair from any browser.

- **Your data is yours.** Each account has its own database, backups, sounds and ranks. Start fresh, restore and
  export only ever touch the signed-in account.
- **The first account** takes over whatever was in Thuwi before accounts existed, sounds and all.
- **Passwords** are stored only as salted **scrypt** hashes. Five wrong tries lock that login for a minute (then
  longer); 20 misses from one IP lock that IP out for 15 minutes. See [Security](#security).
- **Settings → Account:** change your name or password, log out, or *Log out everywhere*. Changing the password
  signs out every other device.
- **Public server?** Set `ALLOW_SIGNUP=false` once your account exists.

**Add accounts while sign-up is off** (for a friend, or test accounts), from the computer running Thuwi:

```bash
docker exec thuwi node scripts/user.mjs add alice          # prints a strong random password
docker exec thuwi node scripts/user.mjs add alice 'my-pass' # or choose one (8+ characters)
docker exec thuwi node scripts/user.mjs passwd alice        # new password; signs alice out everywhere
docker exec thuwi node scripts/user.mjs list
```

Without Docker, use `npm run user -- add alice` (works on `./data`, or `DATA_DIR`).

## Security

Thuwi is built to sit on the public internet behind a Cloudflare Tunnel (or Caddy). What's in place:

| Layer | Protection |
| --- | --- |
| **Passwords** | salted **scrypt** (N=16384, r=8, p=1), compared in constant time. Unknown usernames take the same time as wrong passwords, so accounts can't be discovered by timing |
| **Sessions** | HMAC-SHA256-signed cookie: `HttpOnly`, `SameSite=Lax`, `Secure` over HTTPS, 30 days. Changing the password or *Log out everywhere* revokes every other session |
| **Brute force** | 5 misses per IP + username → lockout that doubles up to 15 min; 20 misses per IP in 15 min → that IP is locked out. Uses Cloudflare's real client IP (`CF-Connecting-IP`) |
| **CSRF** | every state-changing `/api` request must come from Thuwi's own origin (`Origin` + `Sec-Fetch-Site` check), on top of `SameSite` cookies |
| **Sign-up** | `ALLOW_SIGNUP=false` closes it completely; the start script refuses to go public while there's no account and sign-up is open |
| **Headers** | strict **Content-Security-Policy** (`default-src 'self'`, no framing, no plugins), **HSTS**, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP/CORP; API responses are `no-store` |
| **Isolation** | one database per account; every query runs inside the signed-in user's scope, so one account can't read another's data |
| **Container** | runs as the unprivileged `node` user with **all Linux capabilities dropped**, `no-new-privileges` and a process limit; port 3000 binds to `127.0.0.1` only |
| **Secrets** | `.env`, `data/`, `backups/`, logs and tunnel credentials are git- and docker-ignored; the session secret is generated per install |

**Checklist for a public Thuwi**

- [x] Create your account, then set `ALLOW_SIGNUP=false` and `COOKIE_SECURE=true` in `.env`, and restart.
- [x] Keep `%USERPROFILE%\.cloudflared\*.json` and `cert.pem` private: they can run your tunnel.
- [ ] Cloudflare → **SSL/TLS → Edge Certificates**: *Always Use HTTPS* on, *Minimum TLS* 1.2.
- [ ] Cloudflare → **Security → Bots**: turn on *Bot Fight Mode*.
- [ ] Cloudflare → **Security → WAF → Rate limiting rules**: e.g. `/api/auth/login`, 10 requests / minute per IP → block.
- [ ] Optional, strongest: **Zero Trust → Access** in front of `thuwi.sanjaiarvinth.in` with an email one-time code,
      so strangers never even see the login page.
- [ ] Turn on the **R2 cloud vault** so a lost laptop doesn't mean lost data.

Found a security issue? Please open a private security advisory on GitHub rather than a public issue.

## Cloud backup & sync

Without a cloud, everything stays on the machine running Thuwi (plus the backup folder). Add a free S3-compatible
bucket and each account gets a **vault** there, so you can **log in on another device and your data comes back**.

```
<bucket>/thuwi/users/<username>/account.json    username + password hash + which snapshot is newest
<bucket>/thuwi/users/<username>/latest.db.gz    your newest data (one compressed blob, typically 20–150 KB)
<bucket>/thuwi/users/<username>/backups/…       your backup history (rotated like the local one)
```

**How it behaves**
- **Saving:** about 2 minutes after you change something (`SYNC_INTERVAL_MINUTES`), the account's data is snapshotted,
  compressed and uploaded. So does **Back up now**, the 6-hourly automatic backup, logging out, and stopping the app.
- **Another device:** log in with the same username and password. Thuwi finds the account in the vault, checks the
  password against it, and downloads your data. A device that already has the account pulls the newer copy when you
  log in, or when you click **Settings → Backups → Sync now**.
- **Restore from cloud** replaces this device's data with the vault copy, after backing it up.
- **Nothing is lost on a clash:** if two devices both changed things, the newer push wins, and the other version is
  kept as a backup (`pre-sync` or `cloud-conflict`) that you can restore. It's built for one person moving between
  devices, not for two people editing at the same moment.
- **Offline:** logging in still works with the local copy; it syncs when the cloud is reachable again.
- **Passwords:** the vault stores only the scrypt hash. A password change goes to the vault first, so every device
  agrees on it.

### Set it up with Cloudflare R2 (free: 10 GB storage, no egress fees)

1. Sign up at **dash.cloudflare.com**, then open **R2 Object Storage** and enable it (it may ask for a card even on the
   free plan; you won't be charged under 10 GB).
2. **Create bucket**, name it `thuwi`, and leave it **private**.
3. **R2 → Manage API tokens → Create API token**, with permission *Object Read & Write*, limited to the `thuwi` bucket.
   Copy the **Access Key ID**, the **Secret Access Key** and your **Account ID**.
4. Add to `.env`:
   ```env
   BACKUP_S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
   BACKUP_S3_REGION=auto
   BACKUP_S3_BUCKET=thuwi
   BACKUP_S3_ACCESS_KEY_ID=<access key id>
   BACKUP_S3_SECRET_ACCESS_KEY=<secret access key>
   ```
5. `.\start.ps1` (Docker) or restart `npm run dev`. **Settings → Backups** then shows *Cloud storage ready*. Click
   **Back up now** once to upload your existing data.
6. On every other device or server, use the **same five values**, start Thuwi and log in.

### …or Backblaze B2 (free: 10 GB, no card needed)

1. Sign up at **backblaze.com**, then **B2 Cloud Storage → Buckets → Create a Bucket**: name `thuwi-<something-unique>`,
   *Private*. Note the bucket's **Endpoint**, e.g. `s3.us-west-004.backblazeb2.com`.
2. **Application Keys → Add a New Application Key**, with access to that bucket only and *Read and Write*. Copy the
   **keyID** and **applicationKey** (it's shown once).
3. In `.env`: `BACKUP_S3_ENDPOINT=https://s3.us-west-004.backblazeb2.com`, `BACKUP_S3_REGION=us-west-004`, the bucket
   name, `BACKUP_S3_ACCESS_KEY_ID=<keyID>`, `BACKUP_S3_SECRET_ACCESS_KEY=<applicationKey>`. Then continue from step 5 above.

Keep the bucket private and the keys secret: anyone with them can read your data. Leave `.env` out of git; it already
is.

## Backups

Everything in an account (projects, issues, time logs, habits, notes, XP, uploaded sounds) is one SQLite database,
so a backup is one compressed blob. Each account has its own folder: `backups/<username>/`.

1. **Snapshot:** `VACUUM INTO` writes a consistent, compacted copy while the app keeps running.
2. **Compress:** gzip -9 (typically 8–10× smaller: a few months of data is ~20–100 KB).
3. **De-duplicate:** if nothing changed since the last backup, the automatic one is skipped (sha-256 of the snapshot).
4. **Rotate:** keeps the 12 newest automatic backups, plus one per day for 14 days, per week for 8 weeks and per month
   for 12 months. Manual and safety backups (before a restore or reset) keep the newest 30.
5. **Cloud (optional):** each backup also goes to the account's vault (see *Cloud backup & sync*).

When: on boot (after 1 minute), every `BACKUP_INTERVAL_HOURS` (default 6), on `docker stop`, before every restore or
reset, and whenever you click **Settings → Backups → Back up now** (or `.\start.ps1 -Backup`).

**Back up now** saves a snapshot of your current data immediately. **Restore latest** puts your newest backup back;
pick any other from the list, or *Restore from file…* to upload a `.db.gz`. Your current data is backed up first,
older backups are migrated to the current schema, and the swap happens in one transaction.
**Export JSON** gives a readable dump of every table.

### Free places to keep a copy

| Option | Free tier | How to use it with Thuwi |
| --- | --- | --- |
| **Cloudflare R2** | 10 GB, free egress | Full cloud vault: backups **and** log in on other devices (setup above). May ask for a card. |
| **Backblaze B2** | 10 GB, no card | Full cloud vault, same as R2 (setup above). |
| **Google Drive** (Drive for desktop) | 15 GB | Backup copies only: set `THUWI_BACKUP_DIR=G:/My Drive/Thuwi` in `.env`, then `.\start.ps1`. Restore by hand with *Restore from file…*. |
| **OneDrive** (built into Windows) | 5 GB | Same as Drive: `THUWI_BACKUP_DIR=C:/Users/<you>/OneDrive/Thuwi`. |

Your data is tiny, so any of these will hold years of history.

### Environment variables

| Variable | Default | Notes |
| --- | --- | --- |
| `DATABASE_URL` | `file:./data/thuwi.db` | the pre-accounts database (adopted by the first account); its folder is the data folder |
| `DATA_DIR` | folder of `DATABASE_URL` | where `accounts.db`, `users/` and the session secret live |
| `ALLOW_SIGNUP` | `true` | `false` = nobody can sign up, not even the first account; log in with an account from your cloud vault |
| `AUTH_SECRET` | generated | signs session cookies; leave empty to use `data/.auth-secret`. Changing it signs everyone out |
| `SEED_DEMO_DATA` | `false` | `true` gives every new account demo data |
| `BACKUP_DIR` | `data/backups` (dev), `/app/backups` (Docker) | where snapshots are written |
| `THUWI_BACKUP_DIR` | `./backups` | Docker: host folder mounted as the backup dir (point it at Google Drive / OneDrive) |
| `BACKUP_INTERVAL_HOURS` | `6` | `0` turns automatic backups off |
| `BACKUP_S3_ENDPOINT`, `_REGION`, `_BUCKET`, `_ACCESS_KEY_ID`, `_SECRET_ACCESS_KEY`, `_PREFIX` | — | the cloud vault bucket (R2, B2, MinIO, AWS) |
| `SYNC_INTERVAL_MINUTES` | `2` | how soon a change is pushed to the cloud (`0` = only on backup / logout / Sync now) |
| `THUWI_DEVICE_NAME` | hostname | shown in the cloud record as the device that last pushed |
| `TZ` | `Asia/Kolkata` | timezone for day boundaries |
| `COOKIE_SECURE` | `false` | `true` behind HTTPS (tunnel / Caddy); `http://localhost` keeps working |
| `THUWI_BIND` | `127.0.0.1` | Docker: interface port 3000 listens on. `0.0.0.0` opens it to your LAN |
| `THUWI_PORT` | `3000` | Docker: host port |
| `THUWI_DOMAIN` | `thuwi.sanjaiarvinth.in` | your public address (Caddy on a server; printed by the start script with a tunnel) |
| `CLOUDFLARE_TUNNEL_TOKEN` | — | publish through a dashboard tunnel, with cloudflared in Docker |
| `CLOUDFLARE_TUNNEL_NAME` | `thuwi` | the named tunnel `start.ps1` runs with cloudflared installed on this computer |

## License

[Apache License 2.0](LICENSE)
