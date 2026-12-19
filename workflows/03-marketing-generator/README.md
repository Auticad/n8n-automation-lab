# Workflow: Marketing Generator

**Livello di complessità:** ⚡⚡⚡⚡ Esperto  
**Nodi:** 19 · **Trigger:** Manuale · **ID n8n:** `1hRhUQ8JI2zH6ZJN`

---

## Cosa fa

Legge da un Google Sheet i prodotti in promozione, seleziona quello con la maggiore quantità disponibile e genera — in parallelo su tre branch AI — un post social ottimizzato, un prompt immagine per generatori come Midjourney/FLUX, e un prompt video per Google Veo/Runway.

I tre output vengono ricombinati, salvati come Google Docs, convertiti in PDF con nome `Report_Strategico_YYYY-MM-DD.pdf` e inviati via email come allegato.

---

## Diagramma del flusso

```mermaid
flowchart TB
    A([▶️ Manual Trigger]):::trigger --> B([📊 Get rows in sheet\nPromozione = si]):::storage
    B --> C([↕️ Sort\nQuantità decrescente]):::util
    C --> D([1️⃣ Limit\ntop 1 prodotto]):::util
    D --> E([🔎 HTTP Request\ngpt-4o-search-preview]):::http

    subgraph PAR["⚡ Tre branch in parallelo — OpenAI gpt-4o"]
        F1([✍️ Basic LLM Chain\npost social]):::ai --> G1([🏷️ Edit Fields\nSocial]):::util
        F2([🎨 Basic LLM Chain1\nprompt immagine]):::ai --> G2([🏷️ Edit Fields1\nImage]):::util
        F3([🎬 Basic LLM Chain2\nprompt video]):::ai --> G3([🏷️ Edit Fields2\nVideo]):::util
    end

    E --> F1
    E --> F2
    E --> F3
    G1 --> H([🔀 Merge\ncombine by position]):::util
    G2 --> H
    G3 --> H
    H --> I([📝 Creo un DOCS\nGoogle Drive]):::storage
    I --> J([📑 Coverto in PDF\nGoogle Drive]):::storage
    J --> K([🏷️ Code in JavaScript\nrinomina il PDF con la data]):::util
    K --> L([✉️ Send a message\nGmail con allegato PDF]):::output

    classDef trigger fill:#6B48FF,color:#fff,stroke:#4B2FE0
    classDef ai fill:#10A37F,color:#fff,stroke:#0D7A5F
    classDef http fill:#E8652A,color:#fff,stroke:#C04A12
    classDef util fill:#888,color:#fff,stroke:#555
    classDef storage fill:#1E88E5,color:#fff,stroke:#1565C0
    classDef output fill:#0077B5,color:#fff,stroke:#005580
```

---

## Nodi utilizzati

| Nodo | Tipo | Funzione |
|---|---|---|
| When clicking 'Execute workflow' | Manual Trigger | Avvio manuale |
| Get row(s) in sheet | Google Sheets | Legge prodotti con Promozione = "si" |
| Sort | Sort | Ordina per Quantità decrescente |
| Limit | Limit | Prende solo il top 1 |
| HTTP Request a OpenAI Search | HTTP Request | Chiama gpt-4o-search-preview per report mercato |
| Basic LLM Chain | LLM Chain | Genera post social Instagram/LinkedIn |
| Basic LLM Chain1 | LLM Chain | Genera prompt immagine (Midjourney/FLUX) |
| Basic LLM Chain2 | LLM Chain | Genera prompt video (Veo/Runway) |
| OpenAI Chat Model | OpenAI Chat Model | Sub-node gpt-4o per Branch A |
| OpenAI Chat Model1 | OpenAI Chat Model | Sub-node gpt-4o per Branch B |
| OpenAI Chat Model2 | OpenAI Chat Model | Sub-node gpt-4o per Branch C |
| Edit Fields | Set | Rinomina output Branch A → "Social" |
| Edit Fields1 | Set | Rinomina output Branch B → "Image" |
| Edit Fields2 | Set | Rinomina output Branch C → "Video" |
| Merge | Merge | Ricombina i 3 branch per posizione |
| Creo un DOCS | Google Drive | Crea Google Docs con il report completo |
| Coverto in PDF | Google Drive | Esporta Docs in PDF |
| Code in JavaScript | Code | Rinomina il PDF con data odierna |
| Send a message | Gmail | Invia il PDF come allegato email |

---

## Prerequisiti

- Istanza n8n funzionante (versione ≥ 1.x per i nodi LangChain)
- Credenziale **Google OAuth2** configurata (Sheets + Drive + Gmail usano la stessa)
- Credenziale **HTTP Header Auth** con la tua chiave OpenAI (per il nodo HTTP Request)
- Credenziale **OpenAI API** nativa (per i tre LLM Chain)
- Google Sheet con colonne `Nome`, `Quantità`, `Promozione` (valori "si"/"no")

---

## Configurazione prima dell'uso

1. Importa `marketing-generator.json` in n8n (`Workflow → Import from file`)
2. Crea una credenziale **HTTP Header Auth**:
   - Nome parametro: `Authorization`
   - Valore: `Bearer sk-...` (la tua chiave OpenAI)
   - Collega al nodo **HTTP Request a OpenAI Search**
3. Crea una credenziale **OpenAI API** e collegala ai tre nodi **OpenAI Chat Model**
4. Crea una credenziale **Google OAuth2** e collegala a **Google Sheets**, **Google Drive** (entrambi i nodi) e **Gmail**
5. Nel nodo **Get row(s) in sheet** → sostituisci `YOUR_SPREADSHEET_ID` con l'ID del tuo foglio
6. Nel nodo **Send a message** → imposta il tuo indirizzo email in `sendTo`
7. Esegui manualmente per il primo test

---

## Concetti chiave appresi

- **Fork e parallelismo**: un nodo con più connessioni in uscita lancia branch paralleli — n8n li esegue contemporaneamente, non in serie
- **gpt-4o-search-preview via HTTP**: questo modello (con web search) non è disponibile nel nodo OpenAI nativo di n8n — richiede una chiamata HTTP diretta con autenticazione header
- **Sub-node LLM in n8n**: i nodi `chainLlm` richiedono un language model provider collegato tramite connessione `ai_languageModel` (filo tratteggiato nell'editor), non una connessione main standard
- **Merge by position**: funziona correttamente solo se tutti i branch producono lo stesso numero di item — il nodo Limit garantisce 1 item per branch
- **Dati binari + rinomina**: Google Drive restituisce un binario; il nodo Code modifica `$input.item.binary.data.fileName` senza toccare il file

---

## Guida completa

[→ Apri la guida HTML dettagliata con schema a colori](https://auticad.github.io/n8n-automation-lab/guida_workflow_marketing_generator.html)
