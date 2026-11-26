# DOTIVA — 3D web prodavnica sa admin panelom

Statičan sajt (bez build koraka) i Netlify funkcija za narudžbine. Narudžbine se čuvaju u Netlify Blobs, pa ne treba posebna baza.

```
index.html            sajt: 3D priča „jedan dan u pet tačaka“, prodavnica, korpa, kviz, kasa
admin/                admin panel (adresa: /admin/)
js/shop-data.js       PROIZVODI, CENE, POPUSTI, DOSTAVA (koriste ga sajt i server)
js/config.js          PODACI O FIRMI (obavezno popuni)
js/legal.js           uslovi, dostava, odustanak, reklamacije, privatnost (šablon za pravnika)
js/stage.js           fotorealistična scena: renderovani kadrovi kesica koje skrol i prst okreću
media/                renderi (Blender Cycles): 9 uglova po ritualu, hero, flaster, isečci za prodavnicu
netlify/functions/    server: prijem narudžbine, prijava admina, statusi, dodatak u pošiljku
```

## 1. Puštanje u rad (Netlify)

Admin panel radi samo kada Netlify pokrene funkciju iz `netlify/functions`. To se dešava kada sajt objaviš preko Git-a ili Netlify CLI-ja. Kod objave prevlačenjem fascikle (Netlify Drop) funkcije možda neće biti aktivne. Tada sajt radi u **demo režimu**: narudžbine ostaju samo u pregledaču kupca, a vlasnik ih ne vidi.

**Varijanta A: GitHub (preporučeno)**
1. Napravi GitHub repozitorijum i ubaci sadržaj ove fascikle.
2. Na app.netlify.com izaberi *Add new project → Import an existing project* i izaberi repozitorijum. Podešavanja build-a ostavi kako jesu (`netlify.toml` ih već sadrži).

**Varijanta B: Netlify CLI, iz ove fascikle**
```
npm install
npx netlify-cli login
npx netlify-cli deploy --prod
```

## 2. Promenljive okruženja

Netlify → Site configuration → Environment variables. Posle izmene pokreni novi deploy.

| Ime | Obavezno | Šta je |
|---|---|---|
| `ADMIN_PASSWORD` | da | lozinka za /admin/ |
| `ADMIN_SECRET` | preporučeno | dug nasumičan tekst za potpis sesije |
| `RESEND_API_KEY`, `MAIL_FROM` | preporučeno | automatski email potvrde kupcu (resend.com; domen dotiva.rs mora biti verifikovan) |
| `OWNER_EMAIL` | ne | email vlasnika za svaku novu narudžbinu |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | ne | poruka na Telegram za svaku novu narudžbinu |

Provera: otvori `https://tvoj-sajt/api/health`. Treba da vrati `{"ok":true,"admin":true,...}`.

## 3. Šta obavezno izmeniti pre prve prodaje

- `js/config.js`: naziv firme, adresa, PIB, matični broj, telefon, email, odgovorno lice za kozmetiku.
- `js/legal.js`: sve u uglastim zagradama, plus pregled pravnika (Zakon o zaštiti potrošača iz 2026, Zakon o elektronskoj trgovini, ZZPL).
- Email potvrda je zakonska obaveza: potvrda prijema i dokumenti na „trajnom nosaču“. Bez `RESEND_API_KEY` šalji je ručno ili stavljaj odštampane uslove i obrazac za odustanak u svaki paket.
- Fiskalni račun za prodaju pouzećem: dogovori trenutak izdavanja sa knjigovođom.
- Klasifikacija proizvoda (kozmetika) i tvrdnje: neka potvrdi regulatorni konsultant. Tekstovi na sajtu su pisani kao ritual, bez medicinskih tvrdnji.
- Izuzetak za otvorena pakovanja važi samo ako je svaka kesica zaista zapečaćena.
- Cene, dostava i popusti se menjaju u `js/shop-data.js`. Server uvek računa cenu iz ovog fajla, pa kupac ne može da podmetne svoju.

## 4. Admin panel (/admin/)

- Lista narudžbina, pretraga, filteri po statusu, zemlji i periodu. Sam se osvežava na 30 sekundi i zvoni kad stigne nova narudžbina.
- Statusi: Nova → Potvrđena → Spakovana → Poslata → Isporučena (i Vraćena, Otkazana). Uz svaku promenu se pamti istorija.
- U detaljima narudžbine: poziv, Viber, SMS potvrda, kopiranje adrese, štampa otpremnice sa otkupninom, broj pošiljke, interna beleška.
- Oznaka za kupca koji je ranije odbio paket i za kupca koji se vraća.
- Izvoz u CSV za kurira (Excel, separator `;`).
- Lista kupaca za podsetnik na ponovnu kupovinu, 25–35 dana posle isporuke, sa gotovim SMS-om.

## 5. Oglasi i analitika

Sajt šalje događaje `add_to_cart`, `begin_checkout`, `purchase` i `view_item` u `window.dataLayer`. Ako postoji `fbq`, šalje ih i Meta Pixel-u. Izvor posete (UTM, fbclid, gclid) se čuva uz narudžbinu i vidi se u adminu. Ako uključiš Meta Pixel ili Google Analytics, dodaj traku za pristanak na kolačiće i ažuriraj politiku privatnosti.

## 6. Fotografije proizvoda (renderi)

Kesice na sajtu su fotorealistični renderi iz Blendera (Cycles): pravi materijali (mat laminat, sjajni lak na krugu, nabori folije, utisnut šav i rajsferšlus), prave senke i dubinska oštrina. Pozadina je providna, pa boja papira dolazi sa sajta i menja se po ritualu.

Alati za nove rendere su u fascikli `tools/` (posebno, nisu deo sajta):
1. `tools/tex-export.html` + `tools/export_tex.py`: grafika kesice iz `pouch.js` u visokoj rezoluciji
2. `tools/scene.py`: Blender scena (`pip install bpy`), npr. `python3 scene.py turn --product jutro --preset jutro --angles=-40,40,9 --out out/turn_jutro`
3. `tools/post.py`: WebP sa providnošću i isečci za prodavnicu, u `media/`

Kada stignu prave fotografije ili gotov dizajn kesice od dobavljača, zameni fajlove u `media/` istim imenima.

## 7. Logo

Logo „DOTIVA“ (Barlow SemiBold, velika slova, širok razmak) je u fascikli `logo/` kao SVG i PNG, u varijantama za svetlu i tamnu podlogu, sa podnaslovom „WELLNESS RITUAL“ i kao ikonica „D“. Verzija za izmene postoji i u Canvi.
