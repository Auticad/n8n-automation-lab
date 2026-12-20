# n8n-automation-lab

Raccolta di **11 workflow n8n** per automazioni con intelligenza artificiale, ordinati per **complessità crescente**: dal form che scrive su un foglio Google fino a un webhook con classificazione AI, retry e gestione degli errori. Ogni workflow è un file JSON importabile, accompagnato da un README che spiega il flusso, i nodi e le credenziali da configurare.

> **Guide online (workflow 01–05):** [auticad.github.io/n8n-automation-lab](https://auticad.github.io/n8n-automation-lab/)

---

## Cosa contiene il repository

- **11 workflow esportati da n8n**, ripuliti prima della pubblicazione: ID di credenziali, fogli, cartelle e webhook sono sostituiti da segnaposto.
- **Un README per ogni workflow**, con schema del flusso, configurazione nodo per nodo e credenziali necessarie.
- **Guide HTML dettagliate** per i workflow 01–05, pubblicate su GitHub Pages, più un diagramma del workflow 05.
- **Workflow 05 documentato come un piccolo progetto software:** specifiche di progetto (Kiro), test automatici in Jest sul codice dei nodi Code e sette chiamate `curl` di prova con risultati attesi.
- **File di sicurezza:** `SECURITY.md`, `.gitignore` e `.env.example`, per non pubblicare per errore dati personali.

Il repository nasce come percorso di apprendimento e come portfolio: i workflow 01–05 sono numerati per difficoltà, i workflow 06–11 sono stati aggiunti in seguito.

---

## Mappa dei workflow

| # | Nome | Complessità | Trigger | Tecnologie | Guida |
|---|---|---|---|---|---|
| 01 | [Consulenza](workflows/01-consulenza/) | ⚡⚡ Intermedio | Form pubblico | Google Sheets, Gemini, Gmail, AI Agent | [HTML](https://auticad.github.io/n8n-automation-lab/guida_workflow_consulenza.html) |
| 02 | [Progetto1](workflows/02-progetto1/) | ⚡⚡⚡ Avanzato | Form con upload | Gemini API (HTTP), Google Drive, dati binari, If | [HTML](https://auticad.github.io/n8n-automation-lab/guida_workflow_progetto1.html) |
| 03 | [Marketing Generator](workflows/03-marketing-generator/) | ⚡⚡⚡⚡ Esperto | Manuale | OpenAI Search, gpt-4o (×3), Google Sheets, Drive, Gmail, fork parallelo | [HTML](https://auticad.github.io/n8n-automation-lab/guida_workflow_marketing_generator.html) |
| 04 | [Video VEO3.1 KIE AI](workflows/04-video-veo31-kie-ai/) | ⚡⚡⚡⚡ Esperto | Form con upload | gpt-4o, KIE AI Veo 3.1, binary upload, polling loop, Gmail | [HTML](https://auticad.github.io/n8n-automation-lab/guida_workflow_video_veo31.html) |
| 05 | [Webhook Gemini Classifier](workflows/05-webhook-gemini-classifier/) | ⚡⚡⚡⚡ Esperto | HTTP Webhook | Gemini 2.5 Flash, Google Sheets, retry loop, dead-letter | [HTML](https://auticad.github.io/n8n-automation-lab/guida_workflow_webhook_gemini_classifier.html) |
| 06 | [Automazione Post LinkedIn](workflows/06-automazione-post-linkedin/) | ⚡⚡⚡ Avanzato | Messaggio Telegram | OpenAI GPT-4.1-mini, AI Agent, Tavily, generazione immagine, LinkedIn | [README](workflows/06-automazione-post-linkedin/README.md) |
| 07 | [Generatore Storie AI](workflows/07-generatore-storie-ai/) | ⚡⚡⚡⚡ Esperto | Chat n8n | OpenAI, Runway ML, ElevenLabs, Wait, Google Drive, Google Sheets | [README](workflows/07-generatore-storie-ai/README.md) |
| 08 | [Panoramica Nodi AI](workflows/08-guida-nodi-ai-n8n/) | ⚡⚡ Intermedio | Manuale | AI Agent, LLM Chain, Information Extractor, Sentiment Analysis, Text Classifier, Summarization | [README](workflows/08-guida-nodi-ai-n8n/README.md) |
| 09 | [Riepilogo Automatico Documenti](workflows/09-riepilogo-automatico-documenti/) | ⚡⚡ Intermedio | Google Drive (polling) | Google Drive, Extract from File, LLM Chain, Output Parser, Google Sheets | [README](workflows/09-riepilogo-automatico-documenti/README.md) |
| 10 | [Tracciatore Spese AI](workflows/10-tracciatore-spese-ai/) | ⚡⚡⚡ Avanzato | Chat n8n | AI Agent con memoria, Tool Workflow, Information Extractor, Google Sheets | [README](workflows/10-tracciatore-spese-ai/README.md) |
| 11 | [Valutatore CV HR Expert](workflows/11-valutatore-cv-hr-expert/) | ⚡⚡⚡ Avanzato | Form con upload | Extract from File, Information Extractor, Summarization Chain, Merge, Google Drive, Google Sheets | [README](workflows/11-valutatore-cv-hr-expert/README.md) |

> Il workflow **GMAIL** (base) non è incluso perché considerato troppo semplice per documentazione dedicata.
>
> I workflow **06–11** sono stati aggiunti in un secondo momento e numerati in ordine di inserimento, non di difficoltà. Non hanno una guida HTML: la documentazione è nel README della rispettiva cartella.

---

## Cosa fa ogni workflow

| # | Cosa fa |
|---|---|
| 01 | Gestisce le prenotazioni di consulenze da un form. All'invio, in parallelo, registra la richiesta su Google Sheets e fa scrivere a un AI Agent (Gemini) un'email di conferma personalizzata, inviata con Gmail. |
| 02 | Riceve da un form un'immagine e un prompt, chiama direttamente l'API Gemini 2.5 Flash Image per generare una nuova immagine, verifica che la risposta contenga davvero un'immagine e la salva su Google Drive con un nome basato sul timestamp. |
| 03 | Legge da Google Sheets i prodotti in promozione e sceglie quello con la maggiore quantità disponibile. Genera in parallelo un post social, un prompt per un generatore di immagini e un prompt per un generatore di video, poi crea un documento, lo converte in PDF e lo invia per email. |
| 04 | Da un form (descrizione, stile, immagine del prodotto) genera con gpt-4o il prompt del video e carica l'immagine su KIE AI. Chiama Veo 3.1 con l'immagine come riferimento, attende il risultato con un polling ogni 60 secondi e invia il video via Gmail come allegato. |
| 05 | Espone un endpoint HTTP che accetta un payload JSON e lo classifica con Gemini in una di cinque categorie (`informational`, `transactional`, `error`, `alert`, `other`), scrivendo il risultato su Google Sheets. Gestisce rate limit (3 tentativi, 60 s di attesa), risposte non valide, payload errati (400/415) ed errori di scrittura (500 con dead-letter). |
| 06 | Parte da un argomento inviato su Telegram: un agente AI cerca le tendenze con Tavily, scrive il post, genera un prompt e l'immagine e pubblica tutto su LinkedIn. |
| 07 | Da un'idea scritta in chat produce un contenuto multimediale: prompt in stile anime (GPT-4o-mini), immagine, video animato (Runway ML) e narrazione audio (ElevenLabs). Salva l'audio su Google Drive e registra il risultato su Google Sheets. |
| 08 | Workflow didattico: in un solo canvas mostra i principali nodi AI di n8n (AI Agent con memoria, parser di output, LLM Chain, Information Extractor, Sentiment Analysis, Text Classifier, Summarization Chain, Q&A con Supabase). |
| 09 | Controlla ogni minuto una cartella di Google Drive. Per ogni nuovo PDF estrae il testo e fa produrre a GPT-4.1-mini titolo, sommario, topic principale, keyword e livello di approfondimento, registrati su Google Sheets. |
| 10 | Chatbot per le finanze personali: descrivi una spesa o un'entrata in linguaggio naturale, un agente con memoria chiama un sotto-workflow che estrae i dati e li salva su Google Sheets. |
| 11 | Screening di CV da form (nome, email, PDF): estrae dati personali, qualifiche, storico e competenze, ne fa un riepilogo, lo confronta con la posizione cercata e assegna un punteggio da 1 a 10 con motivazione. Salva su Google Drive e Google Sheets. |

---

## Pattern e competenze dimostrati

| Pattern | Workflow |
|---|---|
| Trigger diversi: form, chat, Telegram, webhook HTTP, polling su Drive, esecuzione manuale | 01–11 (vedi mappa) |
| Esecuzione parallela e Merge dei rami | 01, 03, 04, 11 |
| Dati binari: upload, base64, download di file | 02, 04, 06, 09, 11 |
| Chiamate REST dirette con payload dinamico | 02, 03, 04, 05, 06, 07 |
| API asincrone: polling loop o attesa fissa | 04, 07 |
| Retry con contatore, dead-letter su Google Sheets, risposte HTTP per ogni errore | 05 |
| AI Agent con modello, memoria e strumenti | 01, 06, 08, 10 |
| Sotto-workflow usato come strumento di un agente | 10 |
| LLM Chain, Information Extractor, Structured Output Parser | 03, 06, 08, 09, 10, 11 |
| Codice JavaScript nei nodi Code, coperto da test automatici | 05 |
| Sviluppo guidato dalle specifiche (Kiro) | 05 |

---

## Prerequisiti generali

Serve **n8n** su una tua istanza, per esempio in Docker:

```bash
docker run -d --name n8n -p 127.0.0.1:5678:5678 -v n8n_data:/home/node/.n8n n8nio/n8n:2.30.7
```

Tutti gli 11 workflow sono stati importati senza errori su **n8n 2.30.7** in Docker (prova del 20/12/2026). La prova riguarda l'importazione: l'esecuzione richiede le credenziali dei servizi elencati sotto. Gli altri servizi dipendono dal workflow che vuoi usare:

| Servizio | Workflow | Note |
|---|---|---|
| Account Google (OAuth2: Sheets, Drive, Docs, Gmail) | 01, 02, 03, 04, 05, 07, 09, 10, 11 | Una sola autorizzazione guidata in n8n |
| Google Gemini API | 01, 02, 05 | Chiave gratuita fino a una soglia: [aistudio.google.com](https://aistudio.google.com/app/apikey) |
| OpenAI API | 03, 04, 06, 07, 08, 09, 10, 11 | Uso a consumo |
| KIE AI (Veo 3.1) | 04 | Uso a consumo o a crediti |
| Telegram (bot), Tavily, LinkedIn | 06 | Ogni README elenca le credenziali necessarie |
| Runway ML, ElevenLabs | 07 | Uso a consumo o a crediti, con eventuali piani gratuiti limitati |
| Supabase | 08 | Solo per l'esempio di Q&A |

Prima di importare un workflow controlla piani e listini dei servizi: alcune pipeline (03, 04, 07) fanno più chiamate per ogni esecuzione.

---

## Come importare un workflow

1. Apri la tua istanza n8n nel browser
2. Clicca su **+ New Workflow** (in alto a destra)
3. Nel menu del workflow, seleziona **Import from file**
4. Carica il file `.json` dalla cartella del workflow scelto
5. Segui le istruzioni di configurazione nel README del workflow (credenziali, ID risorse)
6. Prova il workflow con **Execute workflow**. Attivalo (toggle **Activate**) solo quando serve: i workflow con form o webhook pubblici sono raggiungibili da chiunque conosca l'URL (vedi [Sicurezza](#sicurezza))

In alternativa, dalla riga di comando di un'istanza in Docker (il file deve essere visibile dentro il container, per esempio con `docker cp`):

```bash
docker cp workflows/01-consulenza/consulenza.json n8n:/tmp/consulenza.json
docker exec n8n n8n import:workflow --input=/tmp/consulenza.json
```

L'importazione da riga di comando richiede il campo `id` nel JSON: tutti i file della raccolta lo hanno. I workflow importati restano inattivi e senza credenziali.

---

## Configurazione credenziali in n8n

Le credenziali non sono incluse nei file JSON — vengono gestite da n8n nel suo database locale e non viaggiano mai fuori dall'istanza. Devi configurarle una volta sola:

**Google OAuth (Sheets, Drive, Gmail)**  
`Settings → Credentials → Add Credential → Google OAuth2 API`  
Segui la procedura guidata di autorizzazione Google.

**Google Gemini (per AI Agent)**  
`Settings → Credentials → Add Credential → Google Gemini(PaLM) Api`  
Incolla la tua API key.

**HTTP Query Auth (per chiamate dirette API Gemini nel workflow Progetto1)**  
`Settings → Credentials → Add Credential → HTTP Query Auth`  
- Name: `key`  
- Value: la tua chiave API Gemini

**Google Gemini API key (per Webhook Gemini Classifier — workflow 05)**  
Non usa credenziali n8n. La chiave va inserita direttamente nell'URL del nodo HTTP Request:  
`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=YOUR_KEY`  
Ottienila gratuitamente su [aistudio.google.com](https://aistudio.google.com).

**OpenAI API (per Marketing Generator — LLM Chain)**  
`Settings → Credentials → Add Credential → OpenAI API`  
Incolla la tua chiave `sk-...`

**HTTP Header Auth (per Marketing Generator — gpt-4o-search-preview)**  
`Settings → Credentials → Add Credential → HTTP Header Auth`  
- Name: `Authorization`  
- Value: `Bearer sk-...` (la stessa chiave OpenAI)

**KIE AI API Key (per Video VEO3.1)**  
Non usa credenziali n8n native — il Bearer token va inserito direttamente nel campo `value` dell'header nei nodi HTTP Request (upload, submit, status). Formato: `Bearer KIE_YOUR_API_KEY`

**Workflow 06–11**  
Ogni README ha una sezione «Credenziali necessarie» con l'elenco completo.

> **Nota sui workflow 04 e 05.** Inserire la chiave nell'URL o nell'header di un nodo è la scelta più semplice per un esempio didattico, ma la chiave finisce nel JSON esportato. In un uso reale è preferibile una credenziale n8n (Header Auth o Query Auth), come indicato in [SECURITY.md](SECURITY.md).

---

## Valori da sostituire nei JSON

Alcuni ID di risorse sono stati anonimizzati per sicurezza. Prima di attivare un workflow, verifica e sostituisci i seguenti placeholder:

| Placeholder | Dove si trova | Come trovare il valore reale |
|---|---|---|
| `YOUR_SPREADSHEET_ID` | Nodo Google Sheets | URL del foglio: `docs.google.com/spreadsheets/d/[ID]/edit` |
| `YOUR_DRIVE_FOLDER_ID` | Nodo Google Drive | URL della cartella: `drive.google.com/drive/folders/[ID]` |
| `YOUR_WEBHOOK_ID` | Nodi trigger | Generato automaticamente da n8n all'importazione |
| `YOUR_GEMINI_API_KEY` | URL nodo HTTP_Classifier_Gemini (workflow 05) | [aistudio.google.com](https://aistudio.google.com) → Get API key |

Gli URL di esempio usano l'indirizzo predefinito di un'istanza locale, `http://localhost:5678`: sostituiscilo con quello della tua istanza.

---

## Sicurezza

- **Nessun dato personale nei JSON:** ID di credenziali, fogli, cartelle e webhook sono segnaposto. Il file [SECURITY.md](SECURITY.md) elenca cosa controllare prima di ogni commit.
- **`.gitignore` ed `.env.example`:** i file `.env` e le credenziali esportate sono esclusi dal versionamento; `.env.example` è il modello delle variabili.
- **Workflow con endpoint pubblici:** i form (01, 02, 04, 11) e il webhook del workflow 05 sono raggiungibili da chiunque conosca l'URL, il webhook 05 senza autenticazione. Il JSON del workflow 05 è importato **inattivo**: attivalo solo per le prove oppure abilita la Header Auth sul nodo Webhook. Per le prove usa la modalità test (`/webhook-test/`).

---

## Struttura del repository

```
n8n-automation-lab/
├── README.md                                    ← questo file
├── SECURITY.md                                  ← linee guida per non esporre credenziali
├── .gitignore                                   ← esclude .env e file sensibili
├── .env.example                                 ← template variabili d'ambiente
├── .kiro/
│   └── specs/
│       └── webhook-gemini-classifier/           ← artefatti Spec-Driven Development (Kiro)
│           ├── requirements.md                  ← user stories + acceptance criteria (EARS)
│           ├── design.md                        ← architettura, data model, diagrammi Mermaid
│           └── tasks.md                         ← piano di implementazione con dipendenze
├── workflows/
│   ├── 01-consulenza/
│   │   ├── consulenza.json                      ← workflow importabile (sanitizzato)
│   │   └── README.md                            ← schema, nodi, istruzioni
│   ├── 02-progetto1/
│   │   ├── progetto1.json                       ← workflow importabile (sanitizzato)
│   │   └── README.md                            ← schema, nodi, istruzioni
│   ├── 03-marketing-generator/
│   │   ├── marketing-generator.json             ← workflow importabile (sanitizzato)
│   │   └── README.md                            ← schema, nodi, istruzioni
│   ├── 04-video-veo31-kie-ai/
│   │   ├── video-veo31-kie-ai.json              ← workflow importabile (sanitizzato)
│   │   └── README.md                            ← schema, nodi, istruzioni
│   ├── 05-webhook-gemini-classifier/
│   │   ├── webhook-gemini-classifier.json       ← workflow importabile (sanitizzato, inattivo)
│   │   ├── README.md                            ← schema, nodi, istruzioni, troubleshooting
│   │   ├── test.md                              ← 7 curl di test con risultati attesi
│   │   ├── package.json, jest.config.js         ← configurazione dei test (Jest, fast-check)
│   │   └── tests/                               ← test unitari sui moduli di riferimento
│   │       └── integration/                     ← test sul JSON e sul codice reale dei nodi
│   ├── 06-automazione-post-linkedin/
│   │   ├── Linkedin_Automation.json             ← workflow importabile (sanitizzato)
│   │   └── README.md                            ← guida: nodi, credenziali, istruzioni
│   ├── 07-generatore-storie-ai/
│   │   ├── AI_Story_Generator.json              ← workflow importabile (sanitizzato)
│   │   ├── AI_Story_Creator.pdf                 ← documento di accompagnamento
│   │   └── README.md                            ← guida: nodi, credenziali, istruzioni
│   ├── 08-guida-nodi-ai-n8n/
│   │   ├── Panoramica_Nodi_AI.json              ← workflow importabile (sanitizzato)
│   │   └── README.md                            ← guida: nodi, credenziali, istruzioni
│   ├── 09-riepilogo-automatico-documenti/
│   │   ├── Document_Summarizer.json             ← workflow importabile (sanitizzato)
│   │   └── README.md                            ← guida: nodi, credenziali, istruzioni
│   ├── 10-tracciatore-spese-ai/
│   │   ├── Finance_Tracker.json                 ← workflow importabile (sanitizzato)
│   │   └── README.md                            ← guida: nodi, credenziali, istruzioni
│   └── 11-valutatore-cv-hr-expert/
│       ├── HR_Expert.json                       ← workflow importabile (sanitizzato)
│       └── README.md                            ← guida: nodi, credenziali, istruzioni
└── docs/                                        ← sorgente di GitHub Pages
    ├── index.html                               ← pagina iniziale con l'elenco dei workflow
    ├── guida_workflow_consulenza.html           ← guida dettagliata passo-passo
    ├── guida_workflow_progetto1.html            ← guida dettagliata passo-passo
    ├── guida_workflow_marketing_generator.html  ← guida dettagliata con schema a colori
    ├── guida_workflow_video_veo31.html          ← guida dettagliata con schema a colori
    ├── guida_workflow_webhook_gemini_classifier.html ← guida con architettura e troubleshooting
    └── diagramma_webhook_gemini_classifier.html ← diagramma del workflow 05 (anche in PNG)
```

---

## Test del workflow 05

Il workflow 05 contiene logica in JavaScript nei nodi Code (validazione e troncamento del payload, parsing della risposta di Gemini, gestione dei casi di errore). I test (Jest e fast-check) sono su due livelli:

- **unitari e basati su proprietà**, su tre moduli di riferimento in `tests/` che modellano la logica dei nodi;
- **di integrazione**, in `tests/integration/`: leggono il JSON esportato, controllano la struttura del grafo (connessioni, codici 200/400/415/429/500, retry da 60 secondi con limite di 3, tab `Errors` e `Classificazioni`, assenza di chiavi e host reali, workflow importato inattivo) ed eseguono il codice reale dei nodi Code, senza bisogno di n8n.

```bash
cd workflows/05-webhook-gemini-classifier
npm install
npx jest --runInBand
```

I test non toccano Gemini né Google Sheets. Le chiamate di prova end-to-end contro un'istanza n8n sono in `test.md` (sette `curl` con risultati attesi, da eseguire in modalità test).

---

## Progressione di complessità

I workflow 01–05 sono numerati in ordine di difficoltà per facilitare l'apprendimento progressivo.

**01 — Consulenza (Intermedio)**  
Introduce l'esecuzione parallela, l'integrazione con un LLM tramite AI Agent sub-node e la scrittura su Google Sheets.

**02 — Progetto1 (Avanzato)**  
Introduce la gestione di dati binari (file upload → base64 → binary), la chiamata diretta a un'API REST con payload JSON dinamico composto da nodi non contigui, e il branching condizionale con gestione esplicita degli errori.

**03 — Marketing Generator (Esperto)**  
Introduce il fork parallelo su tre branch AI simultanei, l'uso di `gpt-4o-search-preview` (web search) via chiamata HTTP diretta, i sub-node LLM con connessione `ai_languageModel`, il Merge by position, e la pipeline completa Docs → PDF → email con rinomina binaria via Code node.

**04 — Video VEO3.1 KIE AI (Esperto)**  
Introduce il Form Trigger con upload file binario, l'estrazione manuale del binario via Code (base64), il pattern polling loop (HTTP + If + Wait) per API asincrone, e l'integrazione con KIE AI Veo 3.1 in modalità REFERENCE_2_VIDEO. Aggiunge il download del video come file binario (Response Format: File) e l'invio via Gmail come allegato — con la distinzione critica tra URL stringa e campo binario nell'Attachment Field Name.

**05 — Webhook Gemini Classifier (Esperto)**  
Introduce il response mode sincrono del webhook (il client aspetta la risposta), la gestione esplicita del rate limiting con retry loop (If + Wait + contatore), il pattern dead-letter su Google Sheets per errori non recuperabili, e il multi-branch error handling con un nodo Respond dedicato per ogni codice HTTP. È il primo workflow della collection costruito con **Spec-Driven Development** tramite Kiro IDE (vedi sezione metodologia).

**06–11 — Workflow aggiunti in seguito**  
Non seguono l'ordine di difficoltà delle sezioni precedenti. Coprono: un agente AI che ricerca con Tavily e pubblica su LinkedIn partendo da Telegram (06); una pipeline multimediale con OpenAI, Runway ML ed ElevenLabs (07); una bacheca didattica dei principali nodi AI di n8n (08); il monitoraggio di una cartella Drive con estrazione e riepilogo dei PDF (09); un chatbot che registra spese ed entrate su Google Sheets tramite agente e sotto-workflow (10); lo screening di CV da form con estrazione dei dati, riepilogo e punteggio da 1 a 10 (11).

---

## Metodologia — Spec-Driven Development con Kiro

Il workflow 05 è stato costruito usando [Kiro IDE](https://kiro.dev), un ambiente di sviluppo che inverte il flusso tradizionale: la specifica è la sorgente di verità, il codice è un artefatto derivato.

Il processo ha prodotto tre artefatti, conservati in `.kiro/specs/webhook-gemini-classifier/`:

| Artefatto | Contenuto | Notazione |
|---|---|---|
| `requirements.md` | 6 requisiti con user stories e acceptance criteria | EARS (Easy Approach to Requirements Syntax) |
| `design.md` | Architettura a nodi, data model, diagrammi Mermaid, testing strategy | Markdown + Mermaid |
| `tasks.md` | 12 task con dipendenze esplicite e dependency graph a wave | Checklist con `depends_on` |

Questi file non sono documentazione secondaria aggiunta a posteriori: sono stati prodotti **prima** del codice e hanno guidato ogni decisione implementativa. Rappresentano la tracciabilità completa dal requisito alla riga di codice.

> La scelta di includere `.kiro/specs/` nel repository (e non il `.kiro/steering/` che è configurazione IDE) segue il principio che gli artefatti di progettazione appartengono al progetto, la configurazione dell'ambiente appartiene allo sviluppatore.

---

## Limiti noti

- **Non sono workflow pronti all'uso.** I JSON sono ripuliti: servono credenziali tue e gli ID delle tue risorse (fogli, cartelle) prima del primo avvio.
- **Servizi e modelli esterni cambiano.** I workflow usano modelli come `gemini-2.5-flash`, `gpt-4o` e `gpt-4.1-mini` e API di terze parti (KIE AI, Runway ML, ElevenLabs, Tavily): nomi dei modelli, endpoint e limiti possono cambiare nel tempo.
- **Le API a pagamento hanno un costo** per ogni esecuzione.
- **I test coprono solo il workflow 05**: struttura del JSON e codice dei nodi Code, non le chiamate ai servizi esterni. Gli altri workflow si verificano eseguendoli in n8n.
- **Le guide HTML coprono solo i workflow 01–05**; per 06–11 la documentazione è il README della cartella.

---

## Autore

**Pietro Cammise** — AI/ML Engineer  
GitHub: [Auticad](https://github.com/Auticad) · Portfolio: [auticad.github.io/cv_cammise](https://auticad.github.io/cv_cammise/)

---

This project is licensed under the [MIT License](LICENSE).
