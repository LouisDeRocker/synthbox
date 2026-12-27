# Synthbox

Een muziekstudio in je browser. Kies een genre en beweeg je muis: je speelt mee in de juiste toonsoort en op de maat, en de geluiden bewegen in 8D rond je hoofd. Zet dus een koptelefoon op.

![Het speelveld van Synthbox](docs/bewegen.png)

*Pick a genre, move your mouse, and play along in key and in time, with every sound placed around your head (8D audio). Or build your own track with a step sequencer and synth editor. Plain JavaScript, no dependencies, no build step. The interface is in Dutch.*

## Starten

Download de code en open `index.html` in je browser. Er is niets om te installeren.

## Wat je kunt doen

- **Beweeg je muis** in het speelveld. Omhoog klinkt hoger, opzij hoor je links en rechts. Hoe meer je beweegt, hoe meer van de band meespeelt. Je kunt ook opnemen wat je speelt.
- **Kies een genre**: deep house, techno, reggae, drum & bass, hiphop, trap, UK garage of amapiano. Met Variatie krijg je telkens een andere versie.
- **Bouw zelf verder** in het tabblad Bouwen.

![Het tabblad Bouwen](docs/scherm.png)

- **Kies uit 89 geluiden**: drums, percussie, effecten, bassen, akkoorden, melodieën en bellen. Je kunt er twaalf tegelijk gebruiken, en ze vervangen, kopiëren of verwijderen.
- **Bouw je eigen synth**: begin van een van de 41 klanken en verander golven, verloop, filter, metaal, vibrato en meer. Bewaar het resultaat bij Mijn klanken.
- **Sleep de geluiden rond het hoofd**, of kies een beweging: draaien, zweven, springen, slingeren, spiraal of dwalen. Regel ook snelheid, afstand, hoogte en richting.
- **Voeg effecten toe**: helderheid, lage tonen weg, galm, echo, vervorming en pompen op de kick.
- **Teken je eigen patroon** in het raster (rechtsklik maakt een noot zachter), of laat er een verzinnen. De noten passen altijd bij de gekozen sfeer en toonsoort.
- **Speel zelf** op de toetsen en neem dat op in de loop.
- **Bewaar je nummer** als WAV, met het 8D-geluid erin, of kopieer een link waar het hele nummer in zit.

## Sneltoetsen

| Toets | Doet |
| --- | --- |
| Spatie | Speel of stop |
| 1 tot 9 | Bouwen: geluid aan of uit. Bewegen: ander instrument |
| A S D F G H J K | Zelf spelen in Bouwen |
| Ctrl+Z | Ongedaan maken |

## Hoe het werkt

Alle geluiden worden live berekend met de [Web Audio API](https://developer.mozilla.org/docs/Web/API/Web_Audio_API); er zitten geen geluidsbestanden in. Voor 8D gaat elk geluid door een `PannerNode` met HRTF, die nabootst hoe je oren richting horen.

| Bestand | Inhoud |
| --- | --- |
| `js/geluiden.js` | De bibliotheek: alle geluiden, synthklanken, patronen en genres |
| `js/muziek.js` | Noten, patronen, bewegingen en delen via een link |
| `js/geluid.js` | Drums, synths, ruimte, afspelen en WAV-export |
| `js/bewegen.js` | Het speelveld waar je met de muis speelt |
| `js/app.js` | Scherm en bediening |

Zelf een geluid toevoegen doe je in `js/geluiden.js`:

- een synthklank: een regel in `KLANKEN` en een regel in een `synth(...)`-lijst;
- een drum of effect: een regel in `SLAGEN` en een regel in een `slag(...)`-lijst.

Een genre toevoegen is een blok in `G`, in hetzelfde bestand.

Tests draaien met `npm test` (Node 22 of nieuwer).

## Licentie

[MIT](LICENSE). Het lettertype [Archivo](https://github.com/Omnibus-Type/Archivo) valt onder de [SIL Open Font License](fonts/OFL.txt).
