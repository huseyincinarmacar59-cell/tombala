# Tombala

Yılbaşı gecesi için dijital tombala. Herkes kendi telefonundan oynar.

- **Tablet ortada:** Tablet odayı kurar, sayıları çeker ve büyük gösterir. Oyuncular 4 rakamlı kodla girer.
- **Tablet yok:** Odayı bir oyuncu telefonundan kurar, sayıları çeker ve kendi kartıyla da oynar.
- Sayılar butonla ya da 5 saniyede bir otomatik çekilir.
- Kartı oyuncu kendisi kapatır. İsteyen kendi telefonunda otomatiği açar.
- Çinko ve tombalayı oyun bulur. Aynı sayıda tamamlayanlar paylaşır, sonraki sayı çekilince o çinko kapanır.
- Skor tablosu oda açık kaldıkça birikir.

Derleme adımı yok, düz HTML, CSS ve JavaScript. Bağlantı Firebase Realtime Database ile, giriş anonim.
Güvenlik kuralları `database.rules.json` içinde; değişirse Firebase konsoluna da yapıştırılmalı.
