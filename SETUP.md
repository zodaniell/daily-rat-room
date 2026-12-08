# Setting up login and saved scores

Until you do this, the game runs in offline mode (scores saved only in the browser, no login).
Nothing below needs a domain. Plan on about 30 minutes.

## 1. Create the Supabase project

1. Sign up at supabase.com and create a new project. Save the database password somewhere safe.
2. Open **SQL Editor**. Paste and run these files, one at a time, in this order:
   1. `supabase/001_init.sql`
   2. `supabase/002_allowed_domains.sql`
   3. `supabase/003_display_name.sql`
   4. `supabase/004_email_only.sql`
   5. `supabase/005_grants.sql`
   6. `supabase/006_shop.sql` (the closet and coin shop)

## 2. Decide who can sign up

- Any `@hubspot.com` address can create an account without an invite.
- Everyone else must be on the invite list. In the SQL Editor:

```sql
insert into public.allowed_emails (email, note) values
  ('friend@gmail.com', 'friend'),
  ('other@example.com', 'other friend');
```

Emails must be lowercase. Each person signs up with the same address you invited.

Auto-allowed domains live in the `allowed_domains` table:

```sql
select * from public.allowed_domains;
insert into public.allowed_domains (domain) values ('example.com');
delete from public.allowed_domains where domain = 'hubspot.com';
```

- HubSpot-only: `delete from public.allowed_emails;`
- Invite-only: delete the `hubspot.com` row.
- Only exact matches count. `sub.hubspot.com` and lookalikes such as `hubspot.com.evil.com` are refused.
- To remove someone: delete their row from `allowed_emails` and delete their user under
  **Authentication > Users**. Deleting only the invite does not lock out an existing account.

## 3. Turn on email and password sign-in

In Supabase: **Authentication > Sign In / Providers** (older dashboards: **Authentication > Providers**).

1. Click **Email** and make sure it is enabled.
2. Keep **Confirm email** switched ON. This proves each person owns their address, and the HubSpot
   rule depends on it. If you switch it off, anyone could create an account with any `@hubspot.com`
   address they don't own.
3. Set the minimum password length to 8.
4. Leave Google and every other provider off. The database refuses them as a second layer.

## 4. Set up email sending (required)

Confirmation and password-reset emails need a real sender. Supabase's built-in email service only
delivers to addresses that belong to your own Supabase team, so everyone else would get an error and
could never sign up. The simplest sender that needs no domain is a Gmail account.

Use a personal Gmail account, not a work account. Work accounts often block app passwords. Emails
will arrive "from" this address, so a fresh one such as `dailyratroom@gmail.com` is neat.

### 4a. Make a Gmail app password

1. Sign in to the Gmail account at myaccount.google.com.
2. Open **Security**. Under "How you sign in to Google", turn on **2-Step Verification** if it is off.
3. Go to myaccount.google.com/apppasswords (or search "App passwords" in the account search bar).
4. Name it `Supabase` and click **Create**.
5. Copy the 16-letter password Google shows. You will not see it again. Remove the spaces when you paste it.

### 4b. Give the details to Supabase

In Supabase: **Authentication > Emails > SMTP Settings** (older dashboards: **Authentication > SMTP Settings**).
Switch on **Enable custom SMTP** and fill in:

| Field | Value |
|---|---|
| Sender email | the Gmail address |
| Sender name | `Daily Rat Room` |
| Host | `smtp.gmail.com` |
| Port number | `465` |
| Username | the full Gmail address |
| Password | the 16-letter app password |

Click **Save**.

### 4c. Raise the email limit

In Supabase: **Authentication > Rate Limits**. The limit on emails sent per hour starts low (about 30
once custom SMTP is on). Raise it if you will invite many people at once. Gmail itself allows roughly
500 emails a day, which is plenty for about 50 people.

### 4d. Optional: friendlier emails

In **Authentication > Emails > Templates**, you can change the subject and wording of the "Confirm
sign up" and "Reset password" emails. Keep the `{{ .ConfirmationURL }}` link in place.

Free senders can land in spam. Tell people to check there for the confirmation link. When you buy a
domain later, switch to a sender on that domain for better delivery.

## 5. Allow your site's address

In Supabase: **Authentication > URL Configuration**.

- **Site URL**: `http://localhost:8765` for now. Change it to your hosted address when you publish.
- **Redirect URLs**: click **Add URL** and add `http://localhost:8765/`. Add your hosted address here too later.

The confirmation and reset links in the emails send people back to this address.

## 6. Connect the game

In Supabase: **Project Settings > API**. Copy the **Project URL** and the **anon public** key into
`config.js`. Use the long legacy `anon` key (it starts with `eyJ`). The newer `sb_publishable_...`
keys may not work with the library version this game loads. If the dashboard hides the legacy key,
look for a "Legacy API keys" tab.

```js
export const SUPABASE_URL = 'https://YOUR-PROJECT-REF.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJ...';
```

The anon key is meant to be public. The database rules in the SQL files are what protect the data.
Never put the `service_role` key in this file.

## 7. Run it and test

Locally: `python3 -m http.server 8765` in this folder, then open http://localhost:8765/.

1. Click **New here? Create an account**, enter a display name, an `@hubspot.com` address and a password.
2. Open the confirmation email (check spam), click the link, and you land back in the game, signed in.
3. Test **Forgot password?** once too.

To share it, host the folder on any static host (GitHub Pages works) and add that address in step 5.

### If something goes wrong

| What you see | Likely cause |
|---|---|
| "We can't send emails yet" | Step 4 is not finished, or the app password is wrong. Re-check the host, port, username and password. |
| "That email isn't on the invite list yet" | The address is not `@hubspot.com` and is not in `allowed_emails`. Add it (step 2). |
| No confirmation email arrives | Check spam. Check the **Authentication > Logs** page for an SMTP error. Wait a minute and try again, since emails to the same person are limited to one per minute. |
| The link opens the wrong address or an error page | The address is missing from **Redirect URLs**, or **Site URL** is wrong (step 5). |
| "Too many tries" | You hit the email rate limit (step 4c). Wait, or raise the limit. |
| The Closet button is missing | `supabase/006_shop.sql` has not been run. Run it in the SQL Editor, then refresh. |
| Sign-in works, then "permission denied for table profiles" | `supabase/005_grants.sql` has not been run. Run it in the SQL Editor. |
| HubSpot sync returns 502 with "permission denied for table profiles" | The function's `service_role` lacks read access. Run `grant select on public.profiles, public.runs, public.inventory to service_role;` (included in `007`). |
| Sign-in works but you see "Could not reach the server" | `config.js` has the wrong project URL or key. |

### Admin tips

- Reset someone's password: **Authentication > Users**, open the user, and send a recovery email.
- Confirm someone by hand if their email never arrives: open the user in **Authentication > Users**
  and confirm the email.

## 8. Optional: sync players to HubSpot contacts

Once a player confirms their email, they become a HubSpot contact. Their contact is updated whenever
they sign in, press Start on a room, escape a room, or buy or equip something. Test dates never sync.

1. In HubSpot, create a **private app** (Settings > Integrations > Private Apps) with the scopes
   `crm.objects.contacts.write`, `crm.objects.contacts.read` and `crm.schemas.contacts.write`. For shop purchases (section 9) also add `crm.objects.deals.write`, `crm.objects.deals.read`, `crm.schemas.deals.write`, `crm.objects.line_items.write` and `crm.objects.products.write`, `crm.objects.products.read`.
2. Create the contact properties (a "Daily Rat Room" group with 25 `rat_*` properties). Safe to re-run:

   ```bash
   HUBSPOT_TOKEN=pat-... node scripts/hubspot-create-properties.mjs
   ```

3. Deploy the function and give it its secrets (needs the Supabase CLI, linked to your project):

   ```bash
   supabase secrets set HUBSPOT_TOKEN=pat-... HUBSPOT_SYNC_SECRET=<long random string>
   supabase functions deploy hubspot-sync --no-verify-jwt
   ```

4. In the SQL Editor, run `supabase/007_hubspot_sync.sql` and `supabase/008_starts.sql`, then store where to call and the same secret:

   ```sql
   select vault.create_secret('https://YOUR-PROJECT-REF.supabase.co/functions/v1/hubspot-sync', 'hubspot_sync_url');
   select vault.create_secret('<the same long random string>', 'hubspot_sync_secret');
   ```

5. Copy in everyone who already has an account (one call, run once):

   ```bash
   curl -X POST https://YOUR-PROJECT-REF.supabase.co/functions/v1/hubspot-sync \
     -H 'Content-Type: application/json' -H 'x-webhook-secret: <the same long random string>' \
     -d '{"backfill": true}'
   ```

What lands on the contact: email and first name (the display name), sign-up date, email confirmed
date, last sign-in, when they last started and last completed a room, how many days they started and how many of those they never finished, coins, current and longest streak, total escapes, best time, last played date,
runs that used a hint, total coins earned, each equipped outfit slot, and the list and count of
closet items owned.

Notes:

- A HubSpot outage never blocks sign-up or play. The database call is fire-and-forget; failures show
  in **Edge Functions > hubspot-sync > Logs**.
- The first name is overwritten with the game display name on every sync.
- Deleting a player in Supabase does not delete their HubSpot contact.
- A start is recorded once per player per day, the first time they press Start. Players who start while offline are not counted.
- Until step 4's secrets exist, the triggers do nothing, so it is safe to run `007` first.

## How scoring works

- When you escape, the game sends your time to the server on its own. Nothing is typed in.
- The server decides the coins, allows one run per player per day, and recomputes your streak.
- If you are offline, the run is kept on your device and sent next time you open the game.
- Test dates (`?date=YYYY-MM-DD`) never send anything to the server.

## 9. Optional: shop items as HubSpot products and purchases as deals

Coins act as US dollars in HubSpot (1 coin = $1). The `shop_items` table stays the source of truth.
Each item is pushed to HubSpot as a product, and each purchase becomes a closed deal with one line item,
associated to the player's contact. Nothing is charged.

1. Run `supabase/012_hubspot_deals.sql`. It adds `hubspot_product_id` to `shop_items` and `price_paid` and `hubspot_deal_id` to `inventory`, and `buy_item` starts recording the price paid.
2. Make sure the private app has the deal, line item and product scopes listed in section 8, then create the deal properties, the "Rat Shop" pipeline (one closed stage, "Purchased") and one product per item. Safe to re-run after changing prices or names in `shop_items`:

   ```bash
   HUBSPOT_TOKEN=pat-... SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co SUPABASE_SERVICE_ROLE_KEY=... node scripts/hubspot-setup-commerce.mjs
   ```

3. Redeploy the function (`supabase functions deploy hubspot-sync --no-verify-jwt`), then run the backfill from section 8 step 5 to record purchases made earlier.

Notes:

- Each purchase has a unique key (`rat_purchase_key`, player id and item id), so retries never create a second deal.
- If a purchase has no `price_paid` (bought before 010), the item's current price is used.
- If the line item call fails after the deal was created, a retry will not add the line item. Delete the deal in HubSpot and run the sync again.
- Without the "Rat Shop" pipeline, the function logs a warning and skips purchases. Contacts still sync.
