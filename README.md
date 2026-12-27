# Synthbox

Maak muziek in je browser door op vormen te klikken. Elk geluid staat op een plek rond je hoofd en kan daar rondjes draaien: 8D-geluid, dus zet een koptelefoon op.

![Synthbox met geluiden rond het hoofd](docs/scherm.png)

*Click shapes to build a beat, play synths live, and drag every sound around your head for 8D audio. Plain JavaScript, no dependencies, no build step. The interface is in Dutch.*

## Starten

Download de code en open `index.html` in je browser. Er is niets om te installeren.

## Wat je kunt doen

- **Klik op een geluid** en het speelt meteen mee.
- **Kies uit 64 geluiden**: drums, percussie, effecten, bassen, akkoorden, melodieën en bellen. Je kunt er twaalf tegelijk gebruiken, en ze vervangen, kopiëren of verwijderen.
- **Bouw je eigen synth**: begin van een van de 27 klanken en verander golven, verloop, filter, metaal, vibrato en meer. Bewaar het resultaat bij Mijn klanken.
- **Sleep de vormen rond het hoofd**, of kies een beweging: draaien, zweven, springen, slingeren, spiraal of dwalen. Regel ook snelheid, afstand, hoogte en richting.
- **Voeg effecten toe**: helderheid, lage tonen weg, galm, echo, vervorming en pompen op de kick.
- **Teken je eigen patroon** in het raster, of laat er een verzinnen. De noten passen altijd bij de gekozen sfeer en toonsoort.
- **Speel zelf** op de toetsen en neem dat op in de loop.
- **Bewaar je nummer** als WAV, met het 8D-geluid erin, of kopieer een link waar het hele nummer in zit.

## Sneltoetsen

| Toets | Doet |
| --- | --- |
| Spatie | Speel of stop |
| 1 tot 9 | Geluid aan of uit |
| A S D F G H J K | Zelf spelen |
| Ctrl+Z | Ongedaan maken |

## Hoe het werkt

Alle geluiden worden live berekend met de [Web Audio API](https://developer.mozilla.org/docs/Web/API/Web_Audio_API); er zitten geen geluidsbestanden in. Voor 8D gaat elk geluid door een `PannerNode` met HRTF, die nabootst hoe je oren richting horen.

| Bestand | Inhoud |
| --- | --- |
| `js/geluiden.js` | De bibliotheek: alle geluiden, synthklanken en patronen |
| `js/muziek.js` | Noten, patronen, bewegingen en delen via een link |
| `js/geluid.js` | Drums, synths, ruimte, afspelen en WAV-export |
| `js/app.js` | Scherm en bediening |

Zelf een geluid toevoegen doe je in `js/geluiden.js`:

- een synthklank: een regel in `KLANKEN` en een regel in een `synth(...)`-lijst;
- een drum of effect: een regel in `SLAGEN` en een regel in een `slag(...)`-lijst.

Tests draaien met `npm test` (Node 22 of nieuwer).

## Licentie

[MIT](LICENSE). Het lettertype [Gabarito](https://github.com/naipefoundry/gabarito) valt onder de [SIL Open Font License](fonts/OFL.txt).
