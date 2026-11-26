// DOTIVA — pravne strane. ŠABLON: pre puštanja u rad neka ih pregleda pravnik.
import { COMPANY } from './config.js';
import { COUNTRIES, formatMoney } from './shop-data.js';

const C = COMPANY;
const firm = `<p><b>${C.legalName}</b><br>${C.address}<br>PIB: ${C.pib} · MB: ${C.mb}<br>Email: ${C.email} · Telefon: ${C.phone} (${C.phoneHours})</p>`;
const tmpl = `<p class="warn">Šablon teksta. Pre puštanja sajta u rad zameni podatke u uglastim zagradama i daj pravniku da pregleda tekst prema važećem Zakonu o zaštiti potrošača, Zakonu o elektronskoj trgovini i Zakonu o zaštiti podataka o ličnosti.</p>`;
const rs = COUNTRIES.RS, ba = COUNTRIES.BA, me = COUNTRIES.ME;

export const LEGAL = {
  uslovi: {
    title: 'Uslovi kupovine',
    html: `${tmpl}
<h2>Prodavac</h2>${firm}
<h2>Proizvodi</h2><p>DOTIVA flasteri su kozmetički proizvodi za spoljnu upotrebu na koži. Nisu lek, dodatak ishrani niti medicinsko sredstvo i ne služe za sprečavanje, ublažavanje ili lečenje bolesti. Sastav sa količinom po flasteru naveden je uz svaki proizvod i na pakovanju.</p>
<h2>Cene</h2><p>Sve cene su izražene u valuti zemlje isporuke (RSD za Srbiju, KM za Bosnu i Hercegovinu, EUR za Crnu Goru) i sadrže PDV. Troškovi dostave prikazuju se u korpi i na stranici za plaćanje pre potvrde narudžbine. Ukupna cena koju plaćaš vidi se pre klika na dugme „Naruči uz obavezu plaćanja“.</p>
<h2>Popusti</h2><p>Za dve kesice od 30 flastera popust je 10%, za tri ili četiri 15%, a za pet i više 20%. Popust se računa automatski u korpi i ne odnosi se na probni set.</p>
<h2>Narudžbina i ugovor</h2><p>Ugovor je zaključen kada klikneš na dugme „Naruči uz obavezu plaćanja“. Odmah potom na tvoj email šaljemo potvrdu prijema narudžbine, a najkasnije do isporuke i potvrdu ugovora, ove uslove i obrazac za odustanak.</p>
<h2>Plaćanje</h2><p>Plaćanje je pouzećem: iznos plaćaš kuriru prilikom preuzimanja paketa. Fiskalni račun dobijaš uz pošiljku.</p>
<h2>Isporuka</h2><p>Detalji su na strani <a href="#/dostava">Dostava i plaćanje</a>. Rok isporuke nije duži od 30 dana od narudžbine.</p>
<h2>Odustanak i reklamacije</h2><p>Pogledaj <a href="#/odustanak">Pravo na odustanak</a> i <a href="#/reklamacije">Reklamacije</a>.</p>
<h2>Vansudsko rešavanje sporova</h2><p>Ako spor ne rešimo dogovorom, možeš se obratiti telu za vansudsko rešavanje potrošačkih sporova sa liste ministarstva nadležnog za zaštitu potrošača. [Dopuni tačnim nazivom i adresom tela.]</p>`,
  },
  dostava: {
    title: 'Dostava i plaćanje',
    html: `${tmpl}
<h2>Gde šaljemo</h2>
<table><tr><td><b>${rs.name}</b></td><td>${formatMoney(rs.shipping, 'RSD')} · besplatno od ${formatMoney(rs.freeFrom, 'RSD')}</td><td>${rs.delivery}</td></tr>
<tr><td><b>${ba.name}</b></td><td>${formatMoney(ba.shipping, 'BAM')} · besplatno od ${formatMoney(ba.freeFrom, 'BAM')}</td><td>${ba.delivery}</td></tr>
<tr><td><b>${me.name}</b></td><td>${formatMoney(me.shipping, 'EUR')} · besplatno od ${formatMoney(me.freeFrom, 'EUR')}</td><td>${me.delivery}</td></tr></table>
<p>Pošiljke šaljemo kurirskom službom [naziv kurira]. Rok isporuke računa se u radnim danima od potvrde narudžbine.</p>
<h2>Potvrda narudžbine</h2><p>Posle narudžbine možemo da te pozovemo ili pošaljemo SMS da potvrdimo adresu. Tako paket sigurno stiže na pravo mesto.</p>
<h2>Plaćanje pouzećem</h2><p>Iznos plaćaš kuriru gotovinom pri preuzimanju. Za plaćanje pouzećem ne naplaćujemo dodatnu naknadu. [Proveri sa kurirom i ažuriraj.]</p>`,
  },
  odustanak: {
    title: 'Pravo na odustanak',
    html: `${tmpl}
<h2>Rok</h2><p>Od ugovora možeš odustati bez navođenja razloga u roku od <b>14 dana</b> od dana kada si preuzeo/la paket. Za kupce iz Bosne i Hercegovine rok je <b>15 dana</b>.</p>
<h2>Izuzetak za otvorena pakovanja</h2><p>Iz higijenskih razloga ne možeš odustati od ugovora za kesicu koja je otvorena (otkinut zatvarač ili oštećena zaštita) posle isporuke. Neotvorene, neoštećene kesice možeš vratiti. [Proveri da je svaka kesica zaista zapečaćena.]</p>
<h2>Kako odustaješ</h2><p>Pošalji nam izjavu o odustanku na ${C.email} ili poštom na adresu prodavca. Možeš koristiti obrazac ispod. Proizvod vrati u roku od 14 dana od slanja izjave. Troškove povraćaja snosiš ti.</p>
<h2>Povraćaj novca</h2><p>Novac, uključujući standardnu dostavu, vraćamo najkasnije u roku od 14 dana od prijema izjave o odustanku (u BiH 15 dana), uplatom na tekući račun koji nam tada dostaviš. Možemo zadržati povraćaj dok ne primimo vraćenu robu.</p>
<h2>Obrazac za odustanak</h2>
<p>Prodavcu: ${C.legalName}, ${C.address}, ${C.email}</p>
<p>Ovim obaveštavam da odustajem od ugovora o prodaji sledeće robe: ____________<br>
Broj narudžbine: ____________ · Datum prijema: ____________<br>
Ime i prezime: ____________<br>Adresa: ____________<br>
Datum: ____________ · Potpis (samo za papirni obrazac): ____________</p>`,
  },
  reklamacije: {
    title: 'Reklamacije',
    html: `${tmpl}
<p>Ako proizvod stigne oštećen, pogrešan ili sa nedostatkom, reklamaciju možeš izjaviti emailom na ${C.email}, telefonom ${C.phone} ili poštom na adresu prodavca. Navedi broj narudžbine i, ako možeš, pošalji fotografiju.</p>
<p>Prijem reklamacije potvrđujemo bez odlaganja, sa brojem pod kojim je zavedena u evidenciji reklamacija. Odgovor dobijaš najkasnije u roku od <b>8 dana</b>, a reklamacija se rešava najkasnije u roku od <b>15 dana</b> od podnošenja.</p>
<p>Evidenciju primljenih reklamacija čuvamo najmanje dve godine.</p>`,
  },
  privatnost: {
    title: 'Politika privatnosti',
    html: `${tmpl}
<h2>Rukovalac podacima</h2>${firm}
<h2>Koje podatke prikupljamo</h2><p>Za izvršenje narudžbine: ime i prezime, telefon, email, adresu isporuke i napomenu za kurira, kao i sadržaj narudžbine. Ne tražimo JMBG, broj lične karte niti podatke o kartici.</p>
<h2>Zašto</h2><p>Da bismo isporučili narudžbinu, potvrdili je telefonom ili SMS-om, poslali potvrdu i dokumenta emailom, rešili eventualni povraćaj ili reklamaciju i ispunili poreske obaveze. Pravni osnov je izvršenje ugovora i zakonska obaveza.</p>
<h2>Kome dajemo podatke</h2><p>Kurirskoj službi radi isporuke, knjigovodstvu radi zakonskih obaveza i pružaocu usluge hostinga [Netlify, Inc., SAD] na čijim serverima se čuvaju narudžbine. [Proveri osnov za prenos podataka u SAD.]</p>
<h2>Koliko dugo</h2><p>Podatke o narudžbini čuvamo onoliko koliko propisi o računovodstvu i zaštiti potrošača zahtevaju, a zatim ih brišemo.</p>
<h2>Tvoja prava</h2><p>Imaš pravo na pristup, ispravku, brisanje, ograničenje obrade, prenosivost i prigovor, kao i pravo na pritužbu Povereniku za informacije od javnog značaja i zaštitu podataka o ličnosti. Piši nam na ${C.email}.</p>
<h2>Kolačići</h2><p>Sajt koristi samo lokalno skladište pregledača neophodno za rad korpe. Ne koristimo kolačiće za analitiku ni oglašavanje. [Ako uključiš Meta Pixel ili Google Analytics, dodaj traku za pristanak i ažuriraj ovaj odeljak.]</p>`,
  },
};
