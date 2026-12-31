# Setting up accounts and leagues

Signing in, leagues and having the same habits on every device run on [Supabase](https://supabase.com). Use a project of its own, not one shared with another app.

1. **Create a project** at supabase.com and pick the region closest to your users.
2. **Create the database.** Open *SQL Editor* and run these two files once each, in this order:
   1. [`20261230000000_league.sql`](../supabase/migrations/20261230000000_league.sql) for leagues
   2. [`20261231000000_sync.sql`](../supabase/migrations/20261231000000_sync.sql) for the same habits on every device
3. **Send codes instead of links.** In *Authentication → Emails*, change both the *Magic Link* and *Confirm signup* templates so the message contains `{{ .Token }}`:
   ```html
   <p>Your Habit League code is <strong>{{ .Token }}</strong></p>
   ```
   In the email provider settings, set the code length to 6.
4. **Connect an email sender.** Supabase's built-in sender is for testing and only reaches your own team. In *Authentication → SMTP Settings*, add a provider such as Resend, Brevo or Amazon SES.
5. **Give the app its two values.** Copy `.env.example` to `.env` and fill in the project URL and the *publishable* key from *Settings → API Keys*. Never put the secret key in the app.
6. **Restart** with `npm start -- --clear`, sign in on two phones and add each other.
7. **Give the website the same two values.** On GitHub, open *Settings → Secrets and variables → Actions → Variables* and add `SUPABASE_URL` and `SUPABASE_KEY`. Then run the *Website* workflow again from the *Actions* tab.

## Putting the website online

In the repository, open *Settings → Pages* and set *Source* to *GitHub Actions*. After that, every push to `main` updates `https://<your name>.github.io/habit-league/`. Until step 7 is done, it works without accounts.

## Phone numbers

People can always add a friend by number: the app opens their messages with their friend code ready to send, which costs nothing.

For requests to arrive by themselves, both people need to prove their number with a text-message code. That needs a paid provider (Twilio, MessageBird or Vonage) in *Authentication → Sign In / Providers → Phone*. In India, senders also have to register with DLT. Once it works, set `EXPO_PUBLIC_PHONE_SIGN_IN=1` for the app and a `PHONE_SIGN_IN` variable with the value `1` for the website.

## Before you publish

- Check the limits under *Authentication → Rate Limits*, and set a spending cap with your email and text-message providers, so nobody can run up your bill.
- Leave CAPTCHA off for now. The app doesn't show one yet, so turning it on would block every sign-in.
- Read the `reports` table regularly. App stores expect reports about people to be handled.
- Both stores ask for a privacy policy page and a way to request account deletion on the web, as well as the one in the app.
