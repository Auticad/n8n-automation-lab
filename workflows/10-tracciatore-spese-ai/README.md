# Guida — Finance Tracker (Tracciatore Spese AI)

## Panoramica

**File JSON:** `Finance_Tracker.json`  
**Scopo:** Chatbot conversazionale per la gestione finanziaria personale. L'utente descrive una transazione in linguaggio naturale ("Ho speso 12€ al bar stamattina") e il sistema la interpreta, estrae i dati strutturati e la salva automaticamente su Google Sheets. Supporta sia spese che entrate.  
**Trigger:** Chat n8n (interfaccia chat integrata).  
**Stack:** OpenAI GPT-4o-mini, Google Sheets.  
**Architettura:** Doppio workflow — workflow principale (agente conversazionale) + sotto-workflow tool (estrazione e salvataggio dati).

---

## Diagramma del flusso

Il workflow è composto da due flussi distinti nello stesso file:

```mermaid
flowchart TB
    subgraph WF1["🟦 Workflow Principale — Agente Conversazionale"]
        A([💬 Chat Trigger]):::trigger --> B([🤖 AI Agent\nGPT-4o-mini]):::ai
        B --> C([✏️ Edit Fields\nEstrai input chat]):::util
        M([🧠 Simple Memory]):::util -. memoria .-> B
        T([🛠️ Call n8n Workflow Tool]):::tool -. tool .-> B
    end

    subgraph WF2["🟩 Sotto-workflow — Estrazione e Salvataggio"]
        D([⚙️ Execute Workflow Trigger]):::trigger --> E([🔍 Information Extractor\nGPT-4o-mini]):::ai
        E --> F([📊 Google Sheets\nAppend row]):::storage
    end

    T -. "chiama" .-> D

    classDef trigger fill:#6B48FF,color:#fff,stroke:#4B2FE0
    classDef ai fill:#10A37F,color:#fff,stroke:#0D7A5F
    classDef util fill:#888,color:#fff,stroke:#555
    classDef tool fill:#E8652A,color:#fff,stroke:#C04A12
    classDef storage fill:#1E88E5,color:#fff,stroke:#1565C0
```

---

## Nodi — configurazione manuale

### WORKFLOW PRINCIPALE

### 1. When chat message received
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.chatTrigger` |
| **typeVersion** | 1.1 |

**Come configurarlo:** Aggiungi nodo "Chat Trigger". Non richiede configurazione aggiuntiva. Genera automaticamente l'interfaccia chat.

---

### 2. AI Agent
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.agent` |
| **typeVersion** | 1.9 |
| **System Message** | "You are a helpful assistant. You are used to save expenses or income. Always refer to `{{ $now.year }}` year." |
| **Max Iterations** | 3 |

**Come configurarlo:**
1. Aggiungi nodo **AI Agent**
2. System Message: `You are a helpful assistant. You are used to save expenses or income. Always refer to {{ $now.year }} year.`
3. Max Iterations: 3
4. Connetti (come sotto-nodi): OpenAI Chat Model, Simple Memory, Call n8n Workflow Tool

---

### 3. OpenAI Chat Model (sotto-nodo di AI Agent)
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.lmChatOpenAi` |
| **Modello** | `gpt-4o-mini` |
| **Connessione** | → AI Agent (porta `ai_languageModel`) |

**Come configurarlo:** Aggiungi nodo "OpenAI Chat Model", seleziona `gpt-4o-mini`, collega al porto `ai_languageModel` dell'agente.

---

### 4. Simple Memory (sotto-nodo di AI Agent)
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.memoryBufferWindow` |
| **typeVersion** | 1.3 |
| **Connessione** | → AI Agent (porta `ai_memory`) |

**Scopo:** Mantiene il contesto della conversazione tra più messaggi nella stessa sessione.

**Come configurarlo:** Aggiungi nodo "Window Buffer Memory" e collegalo al porto `ai_memory` dell'agente. Nessuna configurazione aggiuntiva.

---

### 5. Call n8n Workflow Tool (sotto-nodo di AI Agent)
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.toolWorkflow` |
| **typeVersion** | 2.1 |
| **Nome tool** | `expense_database` |
| **Descrizione** | "call this tool to save the expences to database" |
| **Workflow ID** | `Z2prdLuqZHmRjAap` (ID del sotto-workflow nello stesso file) |
| **Input** | `query: {{ $json.chatInput }}` |

**Come configurarlo:**
1. Aggiungi nodo **Call n8n Workflow**
2. Seleziona il workflow target (stesso file → Import first, poi seleziona per ID)
3. Definisci il parametro `query` mappato su `$json.chatInput`
4. Collega al porto `ai_tool` dell'agente

---

### 6. Edit Fields
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.set` |
| **Campo** | `response` = `={{ $('When chat message received').item.json.chatInput }}` |

**Scopo:** Normalizza e rende disponibile il testo originale dell'utente per eventuali usi downstream.

---

### SOTTO-WORKFLOW (Tool)

### 7. When Executed by Another Workflow
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.executeWorkflowTrigger` |
| **typeVersion** | 1.1 |
| **Input atteso** | `query` (stringa) |

**Come configurarlo:** Aggiungi nodo "Execute Workflow Trigger". Definisci i campi di input attesi: `query` (tipo stringa, obbligatorio).

---

### 8. Information Extractor
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.informationExtractor` |
| **typeVersion** | 1 |
| **Input testo** | `=convert expense to JSON:\n\nToday's date: {{ $now.toISO() }}\n\n{{ $json.query }}` |

**Attributi estratti:**

| Nome | Tipo | Descrizione | Obbligatorio |
|------|------|-------------|--------------|
| `cost` | number | Importo della spesa/entrata | ✅ |
| `description` | string | Descrizione della transazione | ✅ |
| `date` | date | Data in UTC+2 | ✅ |
| `type` | string | "expense" o "income" | ✅ |

**Come configurarlo:**
1. Aggiungi nodo **Information Extractor**
2. Input text: prompt con data attuale + query dell'utente
3. Aggiungi i 4 attributi con nome, tipo e descrizione
4. Collega OpenAI Chat Model al porto `ai_languageModel`

---

### 9. OpenAI Chat Model1 (sotto-nodo di Information Extractor)
| Proprietà | Valore |
|-----------|--------|
| **Modello** | `gpt-4o-mini` |
| **Connessione** | → Information Extractor (porta `ai_languageModel`) |

---

### 10. Google Sheets
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.googleSheets` |
| **Operazione** | Append row |
| **Spreadsheet** | "My Expenses" |
| **Credenziali** | Google Sheets OAuth2 |

**Colonne mappate:**

| Colonna | Espressione |
|---------|------------|
| `Description` | `={{ $json.output.description }}` |
| `Cost` | `={{ $json.output.cost }}` |
| `Date` | `={{ $json.output.date }}` |
| `Type` | `={{ $json.output.type }}` |

**Come configurarlo:**
1. Crea un Google Sheets con colonne: `Description`, `Cost`, `Date`, `Type`
2. In n8n, aggiungi nodo Google Sheets → operazione Append
3. Associa le credenziali Google OAuth2
4. Seleziona il documento e il foglio
5. Mappa le colonne con le espressioni sopra

---

## Credenziali necessarie

| Servizio | Tipo n8n | Come ottenerla |
|----------|----------|----------------|
| OpenAI | `openAiApi` | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) |
| Google Sheets | `googleSheetsOAuth2Api` | Google Cloud Console → Credenziali → OAuth 2.0 (scope `spreadsheets`) |

---

## Come usarlo

1. Apri l'interfaccia chat di n8n
2. Digita una transazione in linguaggio naturale:
   - `"Ho speso 35€ al supermercato ieri"`
   - `"Ricevuto stipendio 1200€ oggi"`
   - `"Benzina 60 euro stamattina"`
3. L'agente conferma e salva su Sheets automaticamente

---

## Note tecniche

- Il sotto-workflow `expense_database` è referenziato per ID (`Z2prdLuqZHmRjAap`). Dopo l'importazione in n8n, verifica che l'ID corrisponda al workflow salvato.
- La memoria è di sessione (Window Buffer): si azzera al riavvio del workflow.
- Il campo `type` distingue tra `expense` e `income` — il modello lo inferisce dal contesto.
