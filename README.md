# Habit League

**A habit tracker built for bad days, with friendly leagues.**

Most habit apps work until the first bad week. This one plans for it: every habit has a version small enough for your worst day, a miss leads to a useful change, and coming back counts for more than never slipping.

<p>
  <img src="docs/images/miss.png" width="24%" alt="Today screen. A card asks what got in the way of Read, with the answers Forgot, Tired, No time and Didn't want to.">
  <img src="docs/images/suggestion.png" width="24%" alt="A suggestion: you've missed push-ups 4 times lately when tired. Move it to the morning?">
  <img src="docs/images/habit.png" width="24%" alt="One habit's page: a 24 day streak, comeback score 100, and a calendar of tiny, normal and stretch days.">
  <img src="docs/images/league.png" width="24%" alt="League board with three friends ranked by weekly score, and a group called Morning crew.">
</p>

## What it does

| | |
|---|---|
| **Three sizes per habit** | Tiny, normal and stretch: 1 push-up, 20 push-ups, a full workout. Tiny still keeps your streak. |
| **One tap says why** | When you miss, pick forgot, tired, no time or didn't want to. After 3 misses for the same reason, the app suggests one change, like moving the habit to the morning. You decide. |
| **Comeback score** | 100 if you return at the next chance after a miss, 20 less for each extra miss in a row. One bad day never wipes out 60 good ones. |
| **Streaks** | For every day habits and for "3 times a week" habits, with days off that don't break them. |
| **Leagues** | Add friends by email, phone or code, or start a group for family, a class or a team. The board ranks how much of your *own* plan you kept, so 2 habits can compete with 10. |
| **Reminders that know when to stop** | Skipped once you've logged it, merged when several are due together, with buttons to log from the notification. |

## On your phone and on the web

The same app runs on Android, iPhone and in a browser. On the web it opens at `https://harshalgala.github.io/habit-league/`, works offline, and can be added to a home screen, which also makes it the simplest way to use it on an iPhone.

<img src="docs/images/web.png" width="100%" alt="The Today screen in a computer's browser, with a menu on the left for Today, Progress and League.">

Without an account, each device keeps its own habits. Sign in and choose *Same habits on every device*, and what you log on one shows up on the others, including what you logged offline. Reminders come from the phone app, because a closed web page can't send them.

**Privacy:** habits and reasons stay on the device unless you choose to have them on every device; then they are also kept with your account, where no other member can see them, though whoever runs the server could. Friends see a name, weekly score, check-in counts, streak and comeback score. No ads, no tracking, no access to contacts.

**Accessibility:** every control is labelled for screen readers and works with a keyboard on the web, buttons are at least 48 dp tall, layouts grow with the system text size, and check-in marks differ by shape as well as colour. Text contrast is tested against WCAG AA in both themes.

## Run it

You need Node 22 and [Expo Go](https://expo.dev/go) on a phone, or an Android emulator.

```sh
npm install
npm start            # scan the code with your phone
npm run android      # or open it on an emulator
npm run web          # or in a browser
npm run check        # types and tests
```

To try accounts and leagues without setting anything up, run a local server with demo friends on an emulator:

```sh
npm run league                          # sign-in code is always 123456
adb reverse tcp:54321 tcp:54321
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 EXPO_PUBLIC_SUPABASE_KEY=local npm run android
```

`npm run web` takes the same two settings, and doesn't need the `adb` line. `npm run build:web` puts the finished website in `dist/web`.

To set up accounts and leagues for real people, follow [docs/LEAGUE-SETUP.md](docs/LEAGUE-SETUP.md).

## How it's put together

| Folder | What's inside |
|---|---|
| `src/domain` | The rules: streaks, scores, suggestions, reminders, and how two devices' changes are merged. Plain functions with tests, no React. |
| `src/data` | Storage (SQLite on phones, `localStorage` in browsers), syncing, notifications, backup files. |
| `src/league` | Sign-in and calls to the league server. |
| `src/screens`, `src/components`, `src/theme` | What you see. |
| `src/app` | Routes only. |
| `public`, `scripts/web.mjs` | The web page around the app, and the script that builds the website. |
| `supabase/migrations` | The database for leagues and syncing. Tables are closed; everything goes through functions that check who is asking. |
| `tests` | The database on a real in-memory Postgres, and two copies of the app syncing through it. |

Files ending in `.web.ts` or `.web.tsx` replace the file of the same name in a browser.

[docs/ROADMAP.md](docs/ROADMAP.md) lists what comes next.
