# Tamil Taxi Team (staff app)

Internal Flutter app for the people who run Tamil Taxi: check driver documents, approve drivers, answer support tickets
and SOS alerts, look up drivers and trips, send notifications to the rider and driver apps, and get a push when something
needs attention.

Android id `com.tamiltaxi.team`. Workspace name `@tamiltaxi/team`. Not on Google Play: share the APK directly.

```bash
sh ../../scripts/flutter.sh run                                                   # talks to the default API
sh ../../scripts/flutter.sh run --dart-define=TT_API_URL=http://10.0.2.2:3000/v1  # your local API (emulator)
npx turbo run analyze test --filter=@tamiltaxi/team
../../scripts/build_apks.sh team                                                  # dist/tamiltaxi-team.apk
```

Sign in with an admin panel email and password; for a local backend make one with `npm run admin:login` (see the root
`CLAUDE.md`). Tabs and buttons follow the role set in the admin panel.

Pushes need a `google-services.json` with this app's id in `android/app/` (git-ignored). Without it everything else works.

More: [using.tech.md §7c10](../../docs/tech-docs/using.tech.md#7c10-staff-app-appsteam-26-dec-2026).
