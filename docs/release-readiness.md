# Release readiness

This is a release candidate, not an approved production release.

## Implemented
- .NET 10 LTS target and corresponding container images; isolated code runner gateway.
- SQL exercises run in a fresh SQLite database within Piston Python, limited to 20 statements and 50 result rows per statement. ATTACH, DETACH, PRAGMA and file/extension functions are denied.
- Public product landing, preserved portfolio at /portfolio, learning dashboard, local progress import/export, milestones, XP and activity streak.
- Eight standalone and seven curriculum-linked output-check exercises, four guided project briefs and track knowledge checks with downloadable non-accredited practice records.
- Server-side optional AI tutor, disabled by default; explicitly opt in and configure model/key/origin. No automatic transmission of exercise code.
- CI workflow, API mock integration tests, curriculum integrity tests and desktop/mobile Playwright smoke tests, including real browser JavaScript execution.

## Release gates — must pass before going live
1. **Locally passed:** .NET 10 SDK restore, Release build and API smoke tests against the migrated target.
2. **Partially passed:** frontend lint, typecheck, production build and manual desktop/mobile browser flows. Automated Playwright is blocked locally before navigation; run the Linux CI suite before release.
3. Remove existing generated binaries and local tooling artifacts from the Git index (not just the filesystem):
   `git rm -r --cached --ignore-unmatch backend/bin backend/obj backend/.local backend/.nuget backend/Library`
   Do not delete the legacy database without a backup and review. Review history for any secrets and rotate if necessary.
4. Complete independent security and dependency audits and fix confirmed findings.
5. Deploy Piston only on a dedicated disposable worker with a private VPN interface, host firewall allowing only the API host, resource monitoring, no business data or other workloads. Use deploy/docker-compose.worker.yml there. Configure PISTON_WORKER_URL for deploy/docker-compose.server.yml. Never expose port 2000 to the public Internet.
6. Verify actual Python, C# (Piston runtime is separately versioned and currently older), SQL runs, timeout/network/file isolation and concurrency under load. Test safe failure when the worker is down.
7. If enabling the tutor, configure explicit budget limits at the provider, monitor usage, obtain review of privacy notice and provider data handling, and validate the public origin and abuse protections. In-process rate limit is per instance, not a distributed quota.
8. Validate accessibility, multilingual content/labels (not yet fully translated), all 110 lesson pedagogical exercises and practical project grading. Output checks are transparent practice feedback, not tamper-proof exams or language-semantic verification.

## Local validation — 2026-12-25
- Project-local .NET SDK 10.0.405 / runtime 10.0.16: Release build passed with zero errors and warnings.
- Clean frontend install from the lockfile, ESLint, TypeScript and Next.js production build passed.
- Dependency audit: NuGet reports no known vulnerable packages; npm reported 22 production dependency findings initially. Next.js and its ESLint configuration were updated to 16.5.3, the unused shadcn generator CLI removed, and vulnerable transitive dependencies refreshed. Both production-only and full npm audits then reported zero known vulnerabilities. This is not a substitute for independent security review.
- Curriculum integrity and output-comparison tests: 3/3 passed; previous direct SQL checks: 4/4 passed.
- API smoke tests: 8/8 passed, including the production Next.js gateway, actual .NET API and controlled Piston substitute. SQL executes the generated SQLite wrapper with test data; Python and C# runner responses are mocked. The optional tutor is verified disabled.
- Integrated browser: desktop and 393 × 851 mobile viewport passed home, learning-path search, dashboard/export availability, real JavaScript execution with correct output, and invalid lesson handling. No horizontal overflow on checked mobile home, dashboard and practice screens.
- Playwright Chromium installation succeeded, but local launch failed before page navigation because macOS denied Mach port registration. The six original automated cases could not run; the real JavaScript case was added afterwards for both viewport projects. Linux CI execution is pending.
- Docker/Piston runtime isolation, production load and independent security acceptance are unverified. Review actual CI results before declaring release readiness.
