# Newfound handoff

Newfound is "Spotify for Africa, but better". People listen free with ads, or pay for Premium. New African creators get their first real listeners, and fans can send them gifts.

Live: https://newfound-app.vercel.app

## 1. Get the code

```bash
git clone https://github.com/AJ-505/newfound.git
cd newfound
pnpm install
cp .env.example .env.local
```

Ask AJ for the `.env.local` values. Get them in a private message. Never commit them: this repo is public.

Then run `pnpm dev`. Before you push, run `pnpm check`. A push to `main` deploys to the live site on Vercel.

## 2. The stack

- TanStack Start (the app), Convex (database and server code), Clerk (Google sign-in), Vercel (hosting).
- Whop sells Founding Premium (USD 7 for 12 months). The signed Whop webhook is in Convex at `/whop`.
- Paystack is in test mode only.

## 3. What is live

- Google sign-in, likes and interests.
- Creator pages, the studio at `/studio`, and uploads.
- Discover with a fair ranking: every new creator gets real listeners first, and nobody can pay to move up.
- Search, circles, share cards and gift moments.
- Gifts: a public fan landing page at `/gift`, a shareable creator gift link at `/gift/to/<creatorId>`, cash gifts and gifts of a work, a gift wall, and a studio ledger with the platform share and Paystack fee.
- 12 real licensed African songs (CC licence, with credit).
- Founding Premium checkout on Whop.
- Share image and home screen install (web app manifest).

## 4. What is next

1. "Found on the web" pages for real creators who have not joined. Read `docs/decisions/0035-found-on-the-web.md` first. Link out only. Never copy their songs or pictures.
2. Official YouTube embeds, so top artists can play inside the app legally.
3. Owner steps on Whop: webhook secret, plan id, and payout details.
4. Owner steps on Paystack: business KYC, live secret key, `PAYMENTS_LIVE=yes` and the `/paystack` webhook on the Convex site address. Confirm `GIFT_COMMISSION_BPS` (see 0036).
5. Launch film and the Whop cover images.

## 5. Where to read more

- `README.md`: setup and checks.
- `ROADMAP.md`: the plan.
- `docs/decisions/`: what we decided and why. Read the newest files first.
- `docs/launch-plan.md`: the launch plan.

## 6. Rules

- No keys, emails or phone numbers of creators or teammates in this repo.
- No money buttons on a page that the creator has not claimed.
- Keep commits small and push often.
