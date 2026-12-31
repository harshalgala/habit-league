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

It works offline and without an account. You only sign in for leagues and online backup.

**Privacy:** habits and reasons stay on the phone. Friends see a name, weekly score, check-in counts, streak and comeback score. No ads, no tracking, no access to contacts.

**Accessibility:** every control is labelled for TalkBack and VoiceOver, targets are at least 48 dp, layouts grow with the system text size, and check-in marks differ by shape as well as colour. Text contrast is tested against WCAG AA in both themes.

## Run it

You need Node 22 and [Expo Go](https://expo.dev/go) on a phone, or an Android emulator.

```sh
npm install
npm start            # scan the code with your phone
npm run android      # or open it on an emulator
npm run check        # types and tests
```

To try leagues without setting anything up, run a local server with demo friends on an emulator:

```sh
npm run league                          # sign-in code is always 123456
adb reverse tcp:54321 tcp:54321
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 EXPO_PUBLIC_SUPABASE_KEY=local npm run android
```

To set up leagues for real people, follow [docs/LEAGUE-SETUP.md](docs/LEAGUE-SETUP.md).

## How it's put together

| Folder | What's inside |
|---|---|
| `src/domain` | The rules: streaks, scores, suggestions, reminders. Plain functions with tests, no React. |
| `src/data` | Storage on the phone (SQLite), notifications, backup files. |
| `src/league` | Sign-in and calls to the league server. |
| `src/screens`, `src/components`, `src/theme` | What you see. |
| `src/app` | Routes only. |
| `supabase/migrations` | The league database. Tables are closed; everything goes through functions that check who is asking. |
| `tests` | The league database, tested on a real in-memory Postgres. |

[docs/ROADMAP.md](docs/ROADMAP.md) lists what comes next.
