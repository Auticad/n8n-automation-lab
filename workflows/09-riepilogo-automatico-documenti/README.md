# Guida — Document Summarizer (Riepilogo Automatico Documenti)

## Panoramica

**File JSON:** `Document_Summarizer.json`  
**Scopo:** Automazione di sorveglianza su una cartella Google Drive: ogni volta che viene caricato un nuovo PDF, il workflow lo scarica, estrae il testo, lo invia a GPT-4.1-mini per un'analisi strutturata (titolo, sommario, topic principale, keyword, livello di approfondimento) e registra il risultato su Google Sheets. Ideale per gestire archivi documentali, newsletter, report aziendali.  
**Trigger:** Polling ogni minuto su cartella Google Drive specifica.  
**Stack:** Google Drive (Trigger + Download), OpenAI GPT-4.1-mini, Google Sheets.

---

## Diagramma del flusso

```mermaid
flowchart LR
    A([📁 Google Drive Trigger\npolling ogni minuto]):::trigger --> B([⬇️ Download File\nda Google Drive]):::storage
    B --> C([📄 Extract from File\nPDF → testo]):::util
    C --> D([🤖 Basic LLM Chain\nGPT-4.1-mini]):::ai
    P([📐 Structured Output Parser]):::util -. parser .-> D
    M([💬 OpenAI Chat Model]):::ai -. modello .-> D
    D --> E([📊 Append row in Sheet1\nGoogle Sheets]):::storage

    classDef trigger fill:#6B48FF,color:#fff,stroke:#4B2FE0
    classDef ai fill:#10A37F,color:#fff,stroke:#0D7A5F
    classDef util fill:#888,color:#fff,stroke:#555
    classDef storage fill:#1E88E5,color:#fff,stroke:#1565C0
```

---

## Nodi — configurazione manuale

### 1. Google Drive Trigger
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.googleDriveTrigger` |
| **typeVersion** | 1 |
| **Polling** | Ogni minuto |
| **Evento** | `fileCreated` (nuovo file creato) |
| **Cartella monitorata** | ID cartella Drive (es. `YOUR_DRIVE_FOLDER_ID`) |
| **Credenziali** | Google Drive OAuth2 |

**Come configurarlo:**
1. Crea (o scegli) una cartella su Google Drive dedicata ai PDF da analizzare
2. Copia l'ID dalla URL: `drive.google.com/drive/folders/**<ID>**`
3. In n8n, aggiungi nodo **Google Drive Trigger**
4. Event: "File Created"
5. Trigger on: "Specific folder"
6. Incolla l'ID della cartella
7. Poll every: 1 minute (o il valore preferito)
8. Associa credenziali Google OAuth2

**Dati in uscita:** metadata del file (`id`, `name`, `mimeType`, `webViewLink`, ecc.)

---

### 2. Download File
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.googleDrive` |
| **Operazione** | `download` |
| **File ID** | `={{ $json.id }}` (dall'evento trigger) |
| **Credenziali** | Google Drive OAuth2 |

**Come configurarlo:**
1. Aggiungi nodo **Google Drive**
2. Operazione: "Download"
3. File: modalità "By ID" → espressione `={{ $json.id }}`

**Dati in uscita:** Binary data del file PDF (`data` come Buffer)

---

### 3. Extract from File
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.extractFromFile` |
| **Operazione** | `pdf` |
| **Binary Mode** | `separate` |

**Come configurarlo:**
1. Aggiungi nodo **Extract from File**
2. Operazione: "PDF"
3. Non è necessario specificare il binary field (usa quello di default dal nodo precedente)

**Dati in uscita:** `{ "text": "<contenuto testuale del PDF>" }`

---

### 4. Basic LLM Chain
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.chainLlm` |
| **typeVersion** | 1.7 |
| **Prompt type** | `define` |
| **Input** | `=Content: {{ $json.text }}` |
| **Output Parser** | Structured Output Parser (sotto-nodo) |

**System message (Role & Purpose):**
```
You are a Document Summary Agent. Your purpose is to analyze an uploaded document 
and produce a clear, structured summary along with basic document metadata.

Output format (strict JSON):
{
  "document_name": "string",
  "summary": "string",
  "key_topic": "string",
  "keywords": ["string"],
  "insight_level": "short|medium|detailed"
}

Notes:
- Always produce complete JSON; no explanations outside of it.
- If document title is missing, infer a short one based on context.
- Keep the summary proportional to document length.
```

**Come configurarlo:**
1. Aggiungi nodo **Basic LLM Chain**
2. Prompt type: "Define below"
3. Text: `=Content: {{ $json.text }}`
4. Abilita "Has Output Parser" e collega il nodo Structured Output Parser
5. Aggiungi il system message come prima voce nella sezione Messages

---

### 5. OpenAI Chat Model (sotto-nodo di Basic LLM Chain)
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.lmChatOpenAi` |
| **Modello** | `gpt-4.1-mini` |
| **Connessione** | → Basic LLM Chain (porta `ai_languageModel`) |
| **Credenziali** | OpenAI API |

---

### 6. Structured Output Parser (sotto-nodo di Basic LLM Chain)
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.outputParserStructured` |
| **typeVersion** | 1.3 |
| **Schema** | JSON Schema Example (vedi sotto) |
| **Connessione** | → Basic LLM Chain (porta `ai_outputParser`) |

**Schema JSON configurato:**
```json
{
  "document_name": "string",
  "summary": "string",
  "key_topic": "string",
  "keywords": ["string"],
  "insight_level": "short|medium|detailed"
}
```

**Come configurarlo:**
1. Aggiungi nodo **Structured Output Parser**
2. Schema type: "JSON Schema Example"
3. Incolla lo schema sopra
4. Collegalo al porto `ai_outputParser` del Basic LLM Chain

---

### 7. Append row in Sheet1
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.googleSheets` |
| **typeVersion** | 4.7 |
| **Operazione** | Append row |
| **Credenziali** | Google Sheets OAuth2 |

**Colonne mappate:**

| Colonna | Espressione |
|---------|------------|
| `Document Name` | `={{ $json.output.document_name }}` |
| `Summary` | `={{ $json.output.summary }}` |
| `Key Topic` | `={{ $json.output.key_topic }}` |
| `Keywords` | `={{ $json.output.keywords }}` |
| `Insight Level` | `={{ $json.output.insight_level }}` |

**Come configurarlo:**
1. Crea un Google Sheets con intestazioni: `Document Name`, `Summary`, `Key Topic`, `Keywords`, `Insight Level`
2. In n8n, aggiungi nodo **Google Sheets** → operazione Append
3. Seleziona il documento e Sheet1
4. Mappa le colonne con le espressioni sopra

---

## Credenziali necessarie

| Servizio | Tipo n8n | Come ottenerla |
|----------|----------|----------------|
| OpenAI | `openAiApi` | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) |
| Google Drive | `googleDriveOAuth2Api` | Google Cloud Console → Credenziali → OAuth 2.0 |
| Google Sheets | `googleSheetsOAuth2Api` | Stesse credenziali Google OAuth2 |

**Scope OAuth Google richiesti:** `drive.readonly`, `spreadsheets`

---

## Come usarlo

1. Attiva il workflow
2. Carica un PDF nella cartella Google Drive monitorata
3. Entro 1 minuto n8n rileva il file e avvia la pipeline
4. Il risultato appare su Google Sheets con tutti i campi strutturati

---

## Note tecniche

- Il workflow gestisce solo file PDF (tipo MIME `application/pdf`). Per altri tipi di documento (DOCX, TXT) occorre aggiungere un nodo IF prima di Extract from File e usare le operazioni appropriate.
- Il livello `insight_level` è determinato dal modello in base alla lunghezza del documento: breve → `short`, medio → `medium`, lungo/tecnico → `detailed`.
- Il polling ogni minuto consuma crediti API ad ogni esecuzione. Per volumi bassi considera di aumentarlo a ogni 5-15 minuti.
