# Sapore

Ricettario personale offline per iPhone, Android e desktop. HTML, CSS e JavaScript senza build, account o server applicativo. JSZip 3.10.1 è incluso localmente sotto licenza MIT (vedi vendor). Il sito distribuisce il programma. Ogni installazione conserva il proprio archivio in IndexedDB.

## Pubblicazione su GitHub Pages

1. Estrai lo ZIP. Crea un repository GitHub e carica il contenuto della cartella Sapore nel ramo main. Verifica che index.html sia alla radice insieme a vendor e agli altri file. Non caricare backup personali. Puoi omettere esempio.json se non vuoi pubblicare la ricetta dimostrativa.
2. In Settings → Pages scegli Deploy from a branch, main e / (root). Salva e attendi la pubblicazione. Usa il link HTTPS mostrato da Pages.
3. Su iPhone aprilo in Safari → Condividi → Aggiungi alla schermata Home → Apri come app web. Su Android usa Chrome → menu → Installa app oppure Aggiungi alla schermata Home.
4. Avvia dall’icona mentre sei online. Controlla nelle impostazioni “Pronta offline”, chiudi, attiva la modalità aereo e riapri. Importa le ricette direttamente nell'app installata. Safari e l'icona possono avere archivi distinti.

Per una prova locale esegui dalla radice `python3 -m http.server 8000 --bind 127.0.0.1` e visita http://localhost:8000 sullo stesso computer. Aprire index.html come file o usare HTTP su un IP della LAN non abilita il funzionamento offline completo.

## Uso

- Nuova richiede solo il titolo. Inserisci ingredienti e passaggi uno per riga. Puoi spostare le righe con taglia e incolla. La prima foto è la copertina. Attivando l'ottimizzazione, le nuove foto diventano JPEG fino a 1800 px. Le immagini non standard leggibili dal browser sono convertite anche senza ottimizzazione.
- I tempi sono minuti interi. Filtro e ordinamento usano la somma delle fasi, anche se contemporanee. Le spunte sugli ingredienti valgono per la consultazione in corso.
- Seleziona consente esportazione, eliminazione e aggiunta di un tag in gruppo. Per unire due tag rinomina il primo come il secondo nelle impostazioni.
- Importa accetta uno o più file oppure JSON incollato. Prova esempio.json. In anteprima i numeri indicano ingredienti e foto. Il simbolo ≈ indica stesso ID o titolo (ignorando maiuscole e spazi esterni). Puoi deselezionare ricette, saltare i duplicati, sostituirli per intero o creare copie. In caso di omonimi prevale l’ID, poi la prima corrispondenza. Il ripristino mantiene le altre ricette.
- Backup → Esporta ZIP include tutte le ricette con foto, tag e preferiti. Lingua e impostazioni restano locali. Tocca Salva nella finestra che appare. Salva il file fuori dal dispositivo e verifica che sia leggibile con Importa → Anteprima. La data indica l'avvio del download, non la riuscita del salvataggio. Il promemoria appare in home dopo sette giorni o prima del primo backup.
- La cancellazione dei dati del sito, la disinstallazione o la pressione sullo spazio possono causare perdita di dati. Nessuna sincronizzazione automatica. Prima di cambiare indirizzo, dispositivo o browser esporta un backup. Usa solo archivi fidati. I backup non sono cifrati. Per librerie grandi esporta gruppi separati, perché le immagini sono elaborate in memoria e i limiti dipendono dal dispositivo. Lo ZIP in ingresso deve avere meno di 200 MB decompressi e massimo 5000 elementi.

## Formato di scambio v1

Vedi [esempio.json](esempio.json). Sono accettati un oggetto, un array o una busta con version numerico 1 e recipes. Campi facoltativi salvo name (stringa non vuota).

| Campo | Contenuto |
|---|---|
| description, source | Testo, nome del documento o URL |
| type | starter, first, main, dessert, snack, other |
| tags, ingredients, steps | Array di stringhe |
| times | Array di oggetti con name e minutes intero positivo |
| servings | Intero positivo o null |
| photos | Array di data URL Base64 JPEG, PNG, GIF o WebP |
| id, created, updated, favorite | Identificativo stringa, date in millisecondi Unix, booleano |

Per ZIP usa recipes.json alla radice e percorsi relativi come photos/0-0.jpeg al posto dei data URL. Supporto parziale per Schema.org Recipe (name, recipeIngredient, recipeInstructions come stringhe o elementi con text, url). Evita link remoti alle immagini. Nessun import diretto da PDF o siti. Converti prima in JSON.

## Traduzioni, aggiornamenti e test

Copia il blocco en in languages.json con una nuova chiave ISO, ad esempio pt. Traduci i valori, incluso lang con il nome nella lingua stessa. Mantieni tutte le chiavi. All'avvio i dizionari sono inseriti o aggiornati nello store languages. Il selettore viene generato da quel database. Lo store settings conserva la preferenza. Il fallback è inglese. I testi delle ricette rimangono nella lingua originale.

A ogni rilascio incrementa il suffisso cacheName in sw.js, aggiorna addAll se aggiungi file e pubblica sullo stesso percorso. Apri online, chiudi tutte le finestre dell'app e riapri per attivare la versione nuova. Per modifiche agli store incrementa la versione IndexedDB e implementa la migrazione in onupgradeneeded. Non cancellare il database per aggiornare.

Test dalla radice con Python, Chromium nel PATH e Playwright installato (`python -m pip install playwright`), poi `python tests/test.py`. Prima del rilascio verifica anche su dispositivi reali foto, salvataggio in File e riapertura offline.

## 1.1 · My Recipe Box

Aggiorna app.js, languages.json, sw.js e README.md sullo stesso percorso dopo un backup. Chiudi e riapri online fino a vedere Sapore 1.1 nelle impostazioni. Importa → RTK → Anteprima. Le ricette RTK con ID distinti mantengono anche i titoli uguali. Le categorie diventano tag. Il programma legge recipes_N.json e cerca le foto per nome base, riconoscendo il formato dalla firma. Controlla gli avvisi e conserva sempre il file di origine. Non vengono scaricate immagini remote. Quantità ambigue, tempi anomali e informazioni aggiuntive sono raccolti nelle note. I dati originali per ricetta rimangono nel campo rtk, inclusi eventuali percorsi locali, anche dopo modifiche. Prima di condividere un export verifica i metadati. Calendario, liste della spesa e categorie non assegnate non sono importati. Esportazione solo JSON e ZIP Sapore.
