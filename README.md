# nSedo

nSedo is a messaging app for direct chats and small groups, with voice and video calls. The name, mark, and colours are its own: cobalt `#2457E6` (dark mode `#6E96FF`) on ink `#14202B`.

The interface is Bangla by default, with English beside it, and a light or dark theme. People are found from the chat search by @username (at least 3 characters), an exact numeric ID, or an exact phone number. A phone is optional at signup, stored as E.164 with Bangladesh +880 as the default, and can be hidden from phone search. The Android app can match the device address book; those numbers are not stored on the server. The web app searches by hand. There is no server-address field. Production builds use `https://nsedo-chat.onrender.com` unless `VITE_API_URL` is set. `npm run dev` uses localhost.

```
server/     Node + TypeScript API, Socket.IO, Postgres
web/        Vite + React client
web/android Capacitor wrapper, package app.nsedo.chat
```

Calls use a mesh of WebRTC peer connections (about six people). Signaling is a targeted relay, so a selective forwarding unit can replace `web/src/call/mesh.ts` later without changing the socket events.

## Run it locally

You need Node 22 and Postgres 16.

```bash
docker compose up -d
# or create the role and database yourself:
#   postgresql://nsedo:nsedo@localhost:5432/nsedo

cd server
cp .env.example .env
npm install
npm run seed
npm run dev
```

The API listens on `0.0.0.0:4000`. `GET /health` returns `{ "ok": true }`.

```bash
cd web
cp .env.example .env.local
npm install
npm run dev
```

Open http://localhost:5173. The seeded accounts are:

| Username | Password       | Name        |
| -------- | -------------- | ----------- |
| mina     | MinaPass123!   | মিনা হাসান  |
| rahim    | RahimPass123!  | রহিম করিম   |
| sara     | SaraPass123!   | সারা আহমেদ  |

Mina and Rahim already have a direct chat. All three are in the group নকশা দল.

```bash
cd server && npm test
```

## Environment variables

Copy `server/.env.example`. Do not commit `.env`.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres URL. On Neon, use the **pooled** connection string (the host contains `-pooler`). |
| `JWT_SECRET` | At least 16 characters. Render can generate this. |
| `PORT` | HTTP port. Render sets this; the process binds `0.0.0.0`. |
| `CORS_ORIGINS` | Comma-separated browser origins, for example `https://robinwebc.github.io`. Localhost and the Capacitor origin are always allowed. |
| `PUBLIC_BASE_URL` | Public API origin used in file links. Optional; the request host is used when it is empty. |
| `BCRYPT_ROUNDS` | Password hash cost. Default `12`. |
| `UPLOAD_DIR` | Local upload folder. Default `uploads`. |
| `MAX_UPLOAD_BYTES` | Upload limit. Default 10 MB. |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` | Optional S3-compatible storage (AWS, R2, MinIO, Neon Object Storage). Used when `S3_BUCKET` is set. |
| `S3_PUBLIC_URL` | Optional public base if the bucket is world-readable. Otherwise the API streams the object. |
| `STUN_URLS` | Comma-separated STUN URLs. Default `stun:stun.l.google.com:19302`. |
| `TURN_URL`, `TURN_USERNAME`, `TURN_CREDENTIAL` | Optional TURN server. Calls across strict mobile networks usually need one. |

Web build:

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | Optional API origin baked into the client. `npm run dev` uses `http://localhost:4000` when this is empty. Production builds (GitHub Pages and the Android APK) use `https://nsedo-chat.onrender.com` when this is empty. |
| `VITE_BASE` | Vite base path. GitHub Pages uses `/nSedo/`. Local dev stays `/`. |

## Deploy the API on Render and Neon

1. Create a Neon project and copy the **pooled** connection string.
2. In Render, create a Blueprint from this repo (`render.yaml`) or a free web service with root directory `server`, build `npm ci && npm run build`, start `npm start`, health check `/health`.
3. Set `DATABASE_URL` to the Neon string and `CORS_ORIGINS` to the site origin (no path), for example `https://robinwebc.github.io`.
4. Set `PUBLIC_BASE_URL` to the Render URL, `https://nsedo-chat.onrender.com`.
5. For files that must survive sleep and deploys, set the `S3_*` variables. The free plan has an ephemeral disk, so local uploads disappear when the service sleeps or redeploys.
6. Add `TURN_*` when you want calls to work on mobile networks, not only on the same Wi-Fi.

A free Render web service sleeps after 15 minutes without HTTP or WebSocket traffic and takes about a minute to wake. The client keeps trying for that minute. Live calls and presence live in one process; the free plan runs a single instance.

Schema migrations run when the API starts.

## GitHub Pages

Pages for this repo is published by GitHub Actions (`.github/workflows/pages.yml`) from the `main` branch, at base path `/nSedo/`.

The site talks to `https://nsedo-chat.onrender.com` unless the repository variable `VITE_API_URL` is set. The site origin to allow in `CORS_ORIGINS` is `https://<user>.github.io`.

## Android

The wrapper is Capacitor, application id `app.nsedo.chat`. The manifest asks for internet, camera, microphone, audio routing, and notifications. A small plugin switches the speaker and can post a message notification.

Pushing `main` runs `.github/workflows/android.yml`, builds a debug-signed APK, and publishes GitHub release `v1.0.2` with the asset `nSedo.apk`. Debug signing is what makes the file installable for testing without a release keystore. The app talks to `https://nsedo-chat.onrender.com` unless `VITE_API_URL` is set for that workflow.

To build on a machine with the Android SDK:

```bash
cd web
npm install
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

The APK is `web/android/app/build/outputs/apk/debug/app-debug.apk`. A production build does not ask for a server address.

---

# nSedo (বাংলা)

nSedo একটা বার্তা আদান-প্রদানের অ্যাপ। একান্ত আলাপ, ছোট দল, ভয়েস ও ভিডিও কল। নাম, চিহ্ন আর রং নিজের: কোবাল্ট `#2457E6` (অন্ধকার চেহারায় `#6E96FF`) ইঙ্ক `#14202B`-এর উপর।

ভাষা প্রথমে বাংলা, পাশে ইংরেজি। চেহারা আলো বা অন্ধকার।

## নিজের কম্পিউটারে চালানো

Node 22 আর Postgres 16 লাগবে।

```bash
docker compose up -d

cd server
cp .env.example .env
npm install
npm run seed
npm run dev
```

API চলে `0.0.0.0:4000`-এ। তারপর ওয়েব ক্লায়েন্ট:

```bash
cd web
cp .env.example .env.local
npm install
npm run dev
```

http://localhost:5173 খুলুন। সিড করা অ্যাকাউন্ট:

| ইউজারনেম | পাসওয়ার্ড      | নাম        |
| -------- | -------------- | ---------- |
| mina     | MinaPass123!   | মিনা হাসান |
| rahim    | RahimPass123!  | রহিম করিম  |
| sara     | SaraPass123!   | সারা আহমেদ |

মিনা আর রহিমের একটা আলাপ আছে। তিনজনই «নকশা দল»-এ।

টেস্ট: `cd server && npm test`

## এনভায়রনমেন্ট ভ্যারিয়েবল

`server/.env.example` দেখুন। `.env` কখনো কমিট করবেন না।

| ভ্যারিয়েবল | কাজ |
| --- | --- |
| `DATABASE_URL` | Postgres। Neon-এ **pooled** স্ট্রিং ব্যবহার করুন (হোস্টে `-pooler` থাকে)। |
| `JWT_SECRET` | অন্তত ১৬ অক্ষর। |
| `PORT` | পোর্ট। অ্যাপ `0.0.0.0`-তে বাঁধে। |
| `CORS_ORIGINS` | কমা দিয়ে আলাদা করা অরিজিন, যেমন `https://robinwebc.github.io`। |
| `PUBLIC_BASE_URL` | ফাইল লিঙ্কের পাবলিক ঠিকানা। খালি থাকলে রিকোয়েস্টের হোস্ট নেওয়া হয়। |
| `BCRYPT_ROUNDS` | পাসওয়ার্ড হ্যাশের খরচ। ডিফল্ট `12`। |
| `UPLOAD_DIR`, `MAX_UPLOAD_BYTES` | লোকাল আপলোড ফোল্ডার আর সাইজ সীমা। |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_PUBLIC_URL` | ঐচ্ছিক S3-সামঞ্জস্য স্টোরেজ। `S3_BUCKET` সেট থাকলে ফাইল সেখানে যায়। |
| `STUN_URLS` | STUN। ডিফল্ট `stun:stun.l.google.com:19302`। |
| `TURN_URL`, `TURN_USERNAME`, `TURN_CREDENTIAL` | ঐচ্ছিক TURN। মোবাইল নেটওয়ার্কে কলের জন্য সাধারণত দরকার। |

ওয়েব বিল্ড: `VITE_API_URL` খালি থাকলে ডেভে `http://localhost:4000`, প্রোডাকশনে `https://nsedo-chat.onrender.com`। `VITE_BASE` GitHub Pages-এ `/nSedo/`। অ্যাপে সার্ভারের ঠিকানা লেখার জায়গা নেই।

## Render আর Neon-এ লাইভ করা

1. Neon-এ প্রজেক্ট খুলে **pooled** কানেকশন স্ট্রিং নিন।
2. Render-এ এই রিপোর Blueprint (`render.yaml`) থেকে ফ্রি ওয়েব সার্ভিস বানান। রুট `server`, বিল্ড `npm ci && npm run build`, স্টার্ট `npm start`, হেলথ `/health`।
3. `DATABASE_URL`-এ Neon স্ট্রিং দিন। `CORS_ORIGINS`-এ সাইটের অরিজিন দিন, পাথ ছাড়া, যেমন `https://robinwebc.github.io`।
4. `PUBLIC_BASE_URL`-এ Render-এর ঠিকানা দিন, `https://nsedo-chat.onrender.com`।
5. ফাইল যেন ঘুমানোর পরও থাকে, সেজন্য `S3_*` দিন। ফ্রি প্ল্যানের ডিস্ক অস্থায়ী।
6. মোবাইল নেটওয়ার্কে কল চাইলে `TURN_*` দিন।

ফ্রি সার্ভিস ১৫ মিনিট চুপ থাকলে ঘুমায়। জাগতে প্রায় এক মিনিট লাগে। কল আর অনলাইন অবস্থা একটা প্রসেসে থাকে। স্কিমা সার্ভার চালু হওয়ার সময় তৈরি হয়।

## GitHub Pages

`main`-এ পুশ করলে `.github/workflows/pages.yml` সাইট পাবলিশ করে, বেস পাথ `/nSedo/`। সাইট `https://nsedo-chat.onrender.com`-এ যায়, যদি না রিপো ভ্যারিয়েবল `VITE_API_URL` সেট থাকে। `CORS_ORIGINS`-এ `https://<user>.github.io` দিন।

## অ্যান্ড্রয়েড

প্যাকেজ `app.nsedo.chat`। ক্যামেরা, মাইক, স্পিকার আর নোটিফিকেশনের অনুমতি আছে। `main`-এ পুশ করলে ডিবাগ-সাইন করা `nSedo.apk` রিলিজ `v1.0.2`-এ ওঠে। অ্যাপ সরাসরি `https://nsedo-chat.onrender.com`-এ কথা বলে।

নিজে বানাতে Android SDK লাগে:

```bash
cd web
npm install && npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```
