# DevForge Core — by Polymath Productions
> Kostenlose, accountfreie Fullstack-Lernplattform mit lokalem Code-Labor

DevForge Core ist ein kostenloses Bildungsprodukt von [Regler Productions](https://reglerproductions.com/) / [Polymath Productions](https://reglerproductions.com/). Die App funktioniert ohne Accounts, ohne Login, ohne Profilserver und ohne API-Schlüssel. Lernfortschritt und XP bleiben im Browser.

## Quick Start (Local Development)

Du kannst die Oberfläche lokal mit Docker Compose oder den bereitgestellten Startskripten ausführen.

### Option 1: Docker Compose (Recommended)

1. Ensure Docker Desktop is running.
2. Run the shell script:
   ```bash
   chmod +x run-local.sh
   ./run-local.sh
   ```
   *Windows (PowerShell):*
   ```powershell
   .\run-local.ps1
   ```

3. The application will be available at:
   - **Frontend**: http://localhost:3000
   - **Backend API**: http://localhost:5000
   - **OpenAPI JSON**: http://localhost:5000/openapi/v1.json
   - **Isolated Python/C# runner**: http://localhost:2000 (bound to this computer only)

### Option 2: Manual Start

**Frontend (Next.js)**:
```bash
cd frontend
npm ci
npm run dev
```

To run Python and C# from this local Next.js server, start the isolated runner in another terminal from the project root:
```bash
docker compose up -d piston-init
```
Start the ASP.NET Core backend as described below before running Python or C#. The first start downloads the sandbox image plus the Python and .NET runtimes. HTML, CSS and JavaScript run in the browser sandbox and do not need this service.

**Backend (ASP.NET Core)**:
```bash
cd backend
dotnet restore
dotnet run
```

## Architektur

- **Frontend**: Next.js App Router, TypeScript, Tailwind CSS und lokale Browser-Speicherung.
- **Browser-Labor**: HTML, CSS und JavaScript laufen in einem `allow-scripts`-iframe.
- **Codeausführung**: HTML, CSS und JavaScript laufen in einem sandboxed Browser-Iframe. Python 3.12 und C# laufen in Piston-Sandboxes mit deaktiviertem Netzwerk, begrenzter Laufzeit, Arbeitsspeicher- und Ausgabemenge.
- **SQL-Übungen**: SQL läuft in einer temporären SQLite-Datenbank innerhalb des isolierten Runners.

## Datenschutz und Quellcode

Es werden keine Konten angelegt und keine Lernprofile synchronisiert. Die Kernfunktionen benötigen keine externen KI-, Analyse- oder Authentifizierungsdienste. Der optionale KI-Tutor ist standardmäßig deaktiviert und benötigt eine bewusste Serverkonfiguration. Der Quellcode enthält bewusst keine `LICENSE`-Datei; öffentliche Sichtbarkeit auf GitHub ist daher nicht automatisch eine Erlaubnis zum Kopieren oder Weiterverteilen.

Mehr über das Produkt und das [Polymath-Angebot](https://reglerproductions.com/preise.html).

## Recruiter Mode

Toggle **Recruiter Mode** from the sidebar to view architectural notes, system sequence diagrams, and complexity analysis for the underlying systems.

## Production ingress

The production container joins the external Docker network `polymath_intern` and listens on port `3000`. The shared Caddy reverse proxy must also join that network and load [`deploy/Caddyfile.devforge`](deploy/Caddyfile.devforge); this route provides HTTPS and proxies requests to `devforgecore:3000`. Piston runs on a separate `devforge_runner` network shared only with the ASP.NET Core API and the one-shot runtime installer. Next.js forwards validated requests to the API through the internal `devforge_api` network. The API enforces concurrency, payload, response and execution time limits and never runs user code in its own process. Neither Piston nor the API is exposed directly in production. Keep the proxy route with the deployment configuration so a Caddy rebuild cannot silently remove the DevForge hostname again.

## Lehrplan und Quellen

Die Lernbibliothek umfasst 110 frei zugängliche Lektionen in 16 Lernpfaden. Der CS50-Katalog enthält 11 aktive Kurse und zwei klar gekennzeichnete Archivkurse; alle 112 Vorlesungswochen verweisen auf passende Lernlektionen. Inhalte bereiten auf die Themen der HarvardX-Programme vor, ersetzen aber nicht deren offizielle Aufgaben und Bewertungen. Die Themenzuordnung, geprüften öffentlichen Quellen und Grenzen der Code-Laufzeiten stehen in [`docs/curriculum-coverage.md`](docs/curriculum-coverage.md). C, Scratch, R und Lua/React Native werden hier nicht nativ ausgeführt; betroffene Lektionen erklären die verfügbare Übungsalternative.


## Learning and safety improvements

- The learning-path overview shows local completion, the next unfinished lesson, and searchable lesson titles.
- JavaScript runs when explicitly requested; the sandbox blocks external resource loading and networking through its content policy. Browser JavaScript can still block its own tab, so use trusted examples.
- The .NET API only forwards Python and C# to Piston. SQL is executed against a disposable SQLite database inside the isolated Python runner; no SQL executes on the API host.
- For manual execution testing, use `backend/backend.http`. The local backend defaults to port 5298; Docker uses port 5000 on loopback.
- Piston requires a privileged container for its isolation mechanism. Before public launch, deploy it on a dedicated, hardened worker host, verify runtime isolation and size capacity through load tests. Local Docker Compose remains a development setup. Production now requires a dedicated sandbox worker configured using PISTON_WORKER_URL.

## Release candidate

The backend targets .NET 10 LTS. See [release readiness](docs/release-readiness.md) for production deployment, security gates, verification commands and open issues.

### Release checks

Requires .NET 10 SDK, Node.js 22 and Python 3. From the repository root:

```bash
dotnet build backend/backend.csproj -c Release -o /tmp/devforge-api
cd frontend
npm ci
npm run lint
npx tsc --noEmit
npm run build
node --experimental-strip-types --test ../tests/challenges.test.mjs
BACKEND_DLL=/tmp/devforge-api/backend.dll FRONTEND_DIR="$PWD" python3 ../tests/api_smoke.py
npx playwright install chromium
npx playwright test
```

The API tests use a controlled local runner substitute; the real isolated Piston worker requires separate deployment and security acceptance testing.

### Vercel production runner

Vercel uses a disposable, network-denied Sandbox for Python, C# and SQL. Set the server-only `DEVFORGE_RUNNER_SNAPSHOT` to a valid Frankfurt snapshot with Python 3 and a restored .NET 10 console project at /vercel/lab, using /vercel/dotnet/dotnet. Never embed credentials in the snapshot. Replace it before expiry. Local Docker and the dedicated Linux worker use Piston through the .NET 10 gateway. Do not deploy a privileged Piston container on Vercel Functions or expose its raw HTTP API.
