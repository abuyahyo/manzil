# Manzil — Full-Stack Real-Time Taxi Platform

AI yordamida (**Vibe Coding**) noldan yaratilgan real vaqtdagi taksi platformasi: yo‘lovchi narxni o‘zi taklif qiladi, haydovchilar rozilik bildiradi yoki o‘z narxini beradi.

## Tuzilishi

```
manzil/
├── backend/                # Node.js, Express 5, Socket.io 4, PostgreSQL (Supabase)
│   ├── migrations/         # 19 ta SQL migratsiya (RLS, Telegram, Google, nizo, PIN...)
│   ├── test/               # 11 ta avtomatlashtirilgan test
│   └── TOLOV.md            # Payme / Click to‘lov integratsiya hujjati
├── frontend/               # React 19, Vite 8, Leaflet, PWA (push-sw.js), Vitest
└── start.ps1               # Build + backend + tunnel bitta buyruqda
```

## Asosiy funksiyalar

- **Narx kelishuvi va real vaqt:** Socket.io orqali tezkor taklif/qarshi taklif, haydovchi uchun oldindan **yo‘l prevyusi**, ichki chat va jonli GPS kuzatuv.
- **Xavfsizlik va adolat:**
  - **Shaffof bloklash:** admin sababsiz bloklay olmaydi; sabab va vaqt bazada (`blok_sababi`, `blok_vaqti`) saqlanadi va foydalanuvchiga aniq ko‘rsatiladi.
  - **GPS tasdiq:** "Yetib keldim" tugmasi 200 m radiusda tekshiriladi.
  - **PIN-kod**, **Row-Level Security (`enable_rls.sql`)**, JWT va bcryptjs.
- **Kengaytirilgan servis modullari (migratsiyalarda):**
  - Google OAuth va Telegram bot/webhook integratsiyasi
  - Payme + Click checkout URL va webhook’lar (`TOLOV.md`), obuna va reklama to‘lovlari
  - Oraliq manzillar (*multi-stop*), oldindan rejalashtirilgan safar, kutish haqi
  - Nizolar (*disputes*), yo‘qolgan/topilgan buyumlar (*lost & found*), referal tizimi
  - Haydovchi onboarding, haydovchi kodi, tariflar, sevimli haydovchilar, saqlangan manzillar
  - Reyting va ogohlantirishlar tizimi
- **Oila uchun jonli kuzatuv:** `/k/:kalit` — ro‘yxatdan o‘tmasdan real vaqtda kuzatish havolasi (4 soat).
- **Til va PWA:** 3 til (O‘zbek kirill, O‘zbek lotin, Rus), `push-sw.js` push bildirishnomalar va to‘liq PWA ikonkalari.

## Testlar (`backend/test/`)

11 ta test moduli mavjud: `payme`, `click`, `tolovHolat`, `google`, `telegram`, `telegramWebhook`, `kutishHaqi`, `nizo`, `pin`, `referral`, `reyting`. Frontend’da `vitest.config.js` sozlangan.

## Ishga tushirish

```bash
cd backend
npm install
createdb taxi_app
psql -d taxi_app -f src/config/schema.sql
cp .env.example .env
npm run dev
```

```bash
cd frontend
npm install
npm run dev
```

Production’da backend `frontend/dist` ni **same-origin** (5000-port) da beradi; Windows’da `.\start.ps1` orqali Cloudflare Tunnel yoki ngrok bilan ishga tushirish mumkin.

## Texnologiyalar

- **Backend:** Node.js, Express 5, Socket.io 4, PostgreSQL (Supabase + RLS), JWT, bcryptjs
- **Frontend:** React 19, Vite 8, React Router 7, Leaflet, Axios, Socket.io-client, Vitest
