AGROBOZOR UZ 3.0 — O'RNATISH VA ISHGA TUSHIRISH

1. KERAKLI DASTUR
   - Node.js 18 yoki undan yangi versiya.
   - Node.js o'rnatilgach CMD oynasini yopib, qayta oching.
   - Tekshirish:
       node -v
       npm -v

2. LOYIHANI ISHGA TUSHIRISH
   - ZIP faylni kompyuterga chiqaring (Extract All).
   - AgroBozor_UZ_3.0 papkasini oching.
   - Papka ichida manzil satriga cmd deb yozib Enter bosing.
   - Ochilgan qora oynada quyidagilarni ketma-ket yozing:
       npm install
       npm start
   - Brauzerda oching:
       http://localhost:3000

3. RO'YXATDAN O'TISH
   - Yuqoridagi "Kirish" tugmasini bosing.
   - "Ro'yxatdan o'tish"ni tanlang.
   - Ism, email va kamida 8 belgili parol kiriting.
   - E'lon qo'shish, ombor yaratish va guruh xaridi ochish uchun hisobga kiring.

4. MA'LUMOTLAR
   - agrobozor.db SQLite bazasi birinchi ishga tushishda avtomatik yaratiladi.
   - Demo e'lonlar va omborlar avtomatik qo'shiladi.
   - Bazani o'chirsangiz, server qayta ishga tushganda demo boshlang'ich ma'lumotlar qayta yaratiladi.

5. MUHIM CHEGARALAR
   Bu ishlaydigan full-stack MVP/prototip. API va SQLite haqiqiy ishlaydi.
   Quyidagilar hozircha demo yoki ulanmagan:
   - AgroAI narx tavsiyasi namunaviy/platforma e'lonlari asosida ishlaydi; haqiqiy AI modeli emas.
   - AI Export Match namunaviy xaridorlar katalogi bo'yicha nom mosligini tekshiradi.
   - Eksport xaridorlari haqiqiy, tekshirilgan kompaniyalar deb qabul qilinmasin.
   - To'lov, real logistika, davlat bojxona tizimlari, sertifikat tekshiruvi, real vaqt chat va xaridor identifikatsiyasi ulanmagan.
   - Mahsulot rasmi yuklash va QR mahsulot pasporti keyingi reliz uchun rejalashtirilgan.

6. XAVFSIZLIK
   - .env.example faylidan .env nusxa yarating.
   - JWT_SECRET qiymatini uzun va tasodifiy maxfiy kalitga almashtiring.
   - Haqiqiy serverga joylashdan oldin HTTPS, rate limit, input validation,
     zaxira nusxa, admin paneli, rolga asoslangan ruxsat va xavfsizlik auditi qo'shing.
   - .env va agrobozor.db fayllarini ommaga yubormang.

7. LOYIHA TUZILISHI
   server.js          Backend API va SQLite bazasi
   public/index.html  Interfeys
   public/app.js      Frontend funksiyalari
   package.json       Node.js bog'liqliklari
   .env.example      Muhit sozlamalari namunasi

Loyiha ta'limiy va prototip maqsadida tayyorlangan.
