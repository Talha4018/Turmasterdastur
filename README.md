[README.md](https://github.com/user-attachments/files/35793963/README.md)
# TurMaster — Random Raqib va Reyting Tizimi

O‘yinchilarni avvalgi turlarda qayta tushmaydigan tasodifiy juftliklarga ajratuvchi, har tur yakunida natijalar va Elo reytinglarni avtomatik yangilab saqlovchi, Bosh akkaunt + Tashkilotchi + Demo (faqat reyting jadvali) kirish yo‘llariga ega turnir boshqaruv ilovasi.

## Asosiy imkoniyatlar

- **Akkauntlar tizimi**: Bosh akkaunt (yangi tashkilotchi akkauntlar yaratish, bloklash, parol yangilash) va tashkilotchi akkauntlar.
- **Demo rejim**: Parolsiz kirib, turnir nomi bo‘yicha qidirish va faqat reyting jadvali hamda yakunlangan musobaqaning birinchi uchta o‘rnini ko‘rish.
- **Takrorlanmas random qur’a**: Har bir turda avvalgi turlarda o‘ynamagan raqiblarni tasodifiy juftlashtirish va o‘zaro jadval orqali tekshirish.
- **Reyting va natijalar**: Har tur yakunida ochko, to‘plar farqi va Elo reytingini avtomatik yangilash, turlar tarixini saqlash va CSV eksport.
- **Musobaqani yakunlash**: Turnir tugatilganda 1-, 2- va 3-o‘rin g‘oliblarini alohida ko‘rsatish.

## Ishga tushirish

```bash
npm install
npm run dev
```

Ishlab chiqarish (production) yig‘ish va ishga tushirish:

```bash
npm run build
npm start
```

## Muhit o‘zgaruvchilari (`.env`)

`.env.example` faylidan nusxa olib, ixtiyoriy ravishda Bosh akkaunt uchun o‘zgaruvchilarni belgilashingiz mumkin:

```env
SUPER_ADMIN_USERNAME=Talha
SUPER_ADMIN_PASSWORD=your_secure_password
```
