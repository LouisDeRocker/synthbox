# Synthbox

Maak muziek in je browser door op vormen te klikken. Elk geluid staat op een plek rond je hoofd en kan daar rondjes draaien: 8D-geluid, dus zet een koptelefoon op.

![Synthbox met zes geluiden rond het hoofd](docs/scherm.png)

*Click shapes to build a beat, play synths live, and drag every sound around your head for 8D audio. Plain JavaScript, no dependencies, no build step. The interface is in Dutch.*

## Starten

Download de code en open `index.html` in je browser. Er is niets om te installeren.

## Wat je kunt doen

- **Klik op een geluid** en het speelt meteen mee: kick, snare, hi-hat, klap, bas, akkoorden, melodie en belletjes.
- **Sleep de vormen rond het hoofd**, of laat ze draaien, zweven of springen. Met de knop 8D hoor je het verschil met gewoon geluid.
- **Kies een synthklank**: Zacht, Zaag, Game, Acid, Orgel, Bel of Ruimte. Regel helderheid, galm en echo.
- **Teken je eigen patroon** in het raster. De noten passen altijd bij de gekozen sfeer.
- **Speel zelf** op de toetsen en neem dat op in de loop.
- **Bewaar je nummer** als WAV, met het 8D-geluid erin, of kopieer een link waar het hele nummer in zit.

## Sneltoetsen

| Toets | Doet |
| --- | --- |
| Spatie | Speel of stop |
| 1 tot 8 | Geluid aan of uit |
| A S D F G H J K | Zelf spelen |
| Ctrl+Z | Ongedaan maken |

## Hoe het werkt

Alle geluiden worden live berekend met de [Web Audio API](https://developer.mozilla.org/docs/Web/API/Web_Audio_API); er zitten geen geluidsbestanden in. Voor 8D gaat elk geluid door een `PannerNode` met HRTF, die nabootst hoe je oren richting horen.

| Bestand | Inhoud |
| --- | --- |
| `js/muziek.js` | Noten, patronen, bewegingen en delen via een link |
| `js/geluid.js` | Drums, synths, ruimte, afspelen en WAV-export |
| `js/app.js` | Scherm en bediening |

Een nieuwe synthklank toevoegen: zet een regel in `SYNTHS` (`js/geluid.js`) en een naam in `KLANKEN` (`js/muziek.js`).

Tests draaien met `npm test` (Node 22 of nieuwer).

## Licentie

[MIT](LICENSE). Het lettertype [Gabarito](https://github.com/naipefoundry/gabarito) valt onder de [SIL Open Font License](fonts/OFL.txt).
