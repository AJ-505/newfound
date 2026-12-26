# Recommendation algorithm

## How ours works

`rank(creators, history, options)` returns `[{ creator, lane, score, reason }]`.

1. **Learn.** Skip -3, open 1, play 1.5, full listen 3, repeat 4, like 4, gift 5. Each action adds to the mood, genre, kind, place and language of that creator. It loses half its strength in 30 days. Each chosen interest adds 4.
2. **Score.** Taste plus response. Response is the rate of people who finish or come back, compared with the usual rate for the same kind of work. Large totals do not help. A rate above 1.25 times the usual rate gives no more points, so a perfect false rate cannot beat good honest work. When response rows are given, an account earns trust from the number of different creators in its rows: it gets no trust at 5 or fewer, and full trust at 10 or more. A new account with one page of 10 rows counts. A small group that touches only 5 creators does not. A response earns at most what trusted rows prove: with no trusted rows, a creator's finishes count as nothing, so the response sits at or below the usual rate and cannot lift a creator above ordinary work or earn the next step. A rate below usual still counts against a creator.
3. **Fill places.** Each 10 results have 5 for "what you are used to", 2 for "new for you", 2 for creators with less than 100 people, and 1 for creators who earned the next step (1,000, then 10,000). Taste selects the creator in each place. The number of missing people has only a small weight (0.1). Language has weight 0.1 because only some kinds of work have a language.
4. **Mix.** Similar work gets a penalty. The genre penalty is 0.08, the mood penalty is 0.02, and the medium penalty is 0.01. A third result in a row with the same genre is not permitted if there is another choice.

**The promise:** if new creators need N more views in total to get 100 people each, all of them get there in at most N / 2 pages of 10 on the All tab. This is true for any taste. After 100, a creator continues only while the response is better than usual for that kind of work. The 100, 1,000 and 10,000 steps are not yet approved by you.

**Money:** the code reads no payment field. A gift changes only the taste of the person who gave it.

## Data

- Creator: `id, name, medium, genre, mood, language, place, shown, finished, returned`.
- History: `{ events: [{ creatorId, type, at }], interests: { mood: [], genre: [] } }`. Types: `shown, open, play, finish, repeat, like, gift, skip`.
- Options: `limit` (20), `medium` (the tab), `seed` (use the user and page number), `now`, `responses` (rows with `accountId, creatorId, at, finished, returned`).

The server must obey these rules, because the ranking can limit false accounts but cannot see them:

- Count signed-in people, not plays. One person counts once for each creator.
- Count `finished` and `returned` only for people to whom Discover showed the creator. Then a shared link or a bot cannot increase the rate.
- Do not count what a creator does on their own page.
- A return is a play after a full listen, or a picture opened again on a later day.
- Save a `shown` event when a card is on the screen, so that a person does not see it again as new.

## Cost

No training and no dependencies. One pass over the creators for each place on the page. 5,000 creators took 113 ms in the last run on this PC (60 ms in an earlier run; 26 ms on the CI runner). Live Convex speed and cost were not measured.

## Test results

Test: `node --test rank.test.mjs`, invented creators and listeners. **Last run: 23 of 23 passed.** The relevance limit is 1.5 times random order.

- **Relevance:** passed. In the first test world the lowest ratio was 1.74 times random order: calmHighlife 0.487 against 0.198, boldLagos 0.500 against 0.216, kanoPictures 0.500 against 0.295. In 8 other test worlds with 24 listeners, the lowest was 1.84 and the average 2.36 with totals. With account rows the lowest was 1.84 and the average 2.36.
- **What you are used to:** the strict check is back: the match places must be strictly better than the full page for each listener. They are: calmHighlife 0.550 against 0.487, boldLagos 0.525 against 0.500, kanoPictures 0.675 against 0.500. The average gap is 0.088. Language weight is 0.10 and the medium penalty is 0.01, so a real taste match is not pushed into a later place.
- **New creators:** 40 of 40 got 100 people in 220 pages. The promise was 495. First-time visitors did the same: 40 of 40 in 306 pages against a promise of 495. So the 1.5 limit and the promise do not conflict.
- **False accounts with account rows:** 300 false accounts gave a perfect rate to each of 5 weak creators in three attack plans: one creator only, 4 cover creators on one day, and 4 cover creators over 30 days. For a new listener the creator was on 0% of pages before and 0% after in all three plans. For the other listeners the measured share did not rise in the last run: calmHighlife 20% before and 20% after, kanoPictures 20% before and 20% after, boldLagos 0% before and 0% after. The old code gave a false account full trust after 5 finished creators, which is the exact number in the 4 cover plan. Trust now needs different creators in the rows, so a 5 creator account has no trust.
- **False accounts when only totals are known:** with no account rows, 300 false accounts changed nothing in the last run: newListener 0% of pages before and 0% after, calmHighlife 20% and 20%, kanoPictures 28% and 28%, boldLagos 0% and 0%. Unverified finishes count as nothing for the score and cannot open the next-step place. The test allows 5 points.
- **Server rules:** `convex/events.test.ts` checks that plays do not count, one account counts once, finishes and returns need a shown event, and account keys do not expose Clerk ids. These tests use `convex-test`, not live traffic.
- **Cost of the ceiling:** the first page of a new user has 0.586 invented quality against 0.400 for all creators, about 1.47 times the usual quality. The ceiling keeps a perfect false rate from beating good honest work.

## Not proven

- Real people. The weights are my estimates, and the listeners are invented.
- A larger or slower group of false accounts. The 300 account tests cover three plans, not many months of slow accounts with more cover creators.
- A creator with no account rows. The ranking then treats the response as ordinary work, so an honest creator without rows cannot show a good response.
- Live Convex behavior, including real server limits and how fast `shown` is saved.
- Many visitors at the same moment, when the `shown` counts are late.
