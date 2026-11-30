# Wander

Trip planner: trips, flights, stays, day-by-day plan (morning / evening), budget in RM + local currency, checklist, and sharing.

## Files
- `index.html`, `styles.css`, `app.js`: the app
- `config.js`: connects to the apolaki Supabase project (Wander uses only its own `wander_` tables)
- `sw.js`, `manifest.json`, `icons/`: install to home screen + open offline
- `sql/wander_schema.sql`: the database setup (already applied, kept for reference)

## Put it online
1. Make a new GitHub repo called `wander` and upload everything in this folder.
2. In Vercel: Add New → Project → import `wander` → Deploy (no settings needed).
3. In Supabase (apolaki project) → Authentication → URL Configuration → Redirect URLs → add your Wander address, e.g. `https://wander-xxxx.vercel.app`. This makes the "confirm your email" link for new buddies open Wander instead of Apolaki. Leave the Site URL as it is.
4. Open the Wander address on your iPhone in Safari → Share → Add to Home Screen.

## Signing in
- You sign in with the same email and password you use for the Apolaki app.
- Buddies tap "Create an account", confirm their email, then sign in. Invite them from Share using that same email.
- Buddies can't see anything in Apolaki: the shop data only opens for emails on the Apolaki allowed list.

## Sharing
- Travel buddies (Share → Invite): can edit the trip.
- View-only link (Share → switch on → Copy link): anyone with the link can view, no login. Switch it off to stop the link working.

## Offline
Every trip you've opened is saved on the phone, so it opens with no signal (view only). Changes need signal.

## Deleting
Deleting a trip, flight, stay, plan, cost or checklist item hides it (soft delete). It can be brought back from Supabase if needed.
