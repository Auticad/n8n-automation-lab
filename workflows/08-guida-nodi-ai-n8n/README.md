# Guida — Panoramica Nodi AI n8n (Bacheca Didattica)

## Panoramica

**File JSON:** `Panoramica_Nodi_AI.json`  
**Scopo:** Workflow puramente didattico che mostra in un unico canvas tutti i principali nodi AI disponibili in n8n. Non è una pipeline sequenziale: ogni gruppo dimostra un nodo AI diverso con un esempio funzionante. Ideale come riferimento visivo e punto di partenza per costruire workflow personalizzati.  
**Trigger:** Esecuzione manuale (pulsante "Execute Workflow").  
**Stack:** OpenAI GPT-4.1-mini, Supabase (per RAG/Q&A).

---

## Mappa dei nodi dimostrati

```mermaid
flowchart TB
    START([▶️ Manual Trigger]):::trigger

    subgraph GRP1["🟣 AI Agent + Output Parsers"]
        START --> A([🤖 AI Agent\n+ Memoria]):::ai
        A1([🧠 Simple Memory]):::util -. memoria .-> A
        A2([📋 Structured Output Parser]):::util -. parser .-> A
        A3([📝 Item List Output Parser]):::util -. parser .-> A
    end

    subgraph GRP2["🟢 Basic LLM Chain"]
        START --> B([⛓️ Basic LLM Chain\nbatch summarization]):::ai
    end

    subgraph GRP3["🔵 Information Extractor"]
        START --> C([🔍 Information Extractor\nextract name + email]):::ai
    end

    subgraph GRP4["🟡 Sentiment + Classification + Summarization"]
        START --> D([😊 Sentiment Analysis\nPos/Neu/Neg]):::ai
        D --> E([🏷️ Text Classifier\nveg/fruit/meat]):::ai
        E --> F([📄 Summarization Chain]):::ai
    end

    subgraph GRP5["🔴 Question and Answer Chain (RAG)"]
        G([❓ Question and Answer Chain\nRAG su vector store]):::ai
    end

    classDef trigger fill:#6B48FF,color:#fff,stroke:#4B2FE0
    classDef ai fill:#10A37F,color:#fff,stroke:#0D7A5F
    classDef util fill:#888,color:#fff,stroke:#555
```

---

## Nodi dimostrati — spiegazione e configurazione

### 1. When clicking 'Execute workflow' (Manual Trigger)
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.manualTrigger` |
| **Scopo** | Avvia il workflow manualmente dal canvas n8n |

**Come configurarlo:** Aggiungi nodo "Manual Trigger" — nessuna configurazione richiesta.

---

### 2. AI Agent
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.agent` |
| **typeVersion** | 2.1 |
| **Prompt type** | `define` |
| **Input** | `=In the response return only this data: onion+ pepper+ carrot` |
| **Output Parser** | Item List Output Parser |

**Scopo didattico:** Mostra come l'AI Agent usa la memoria conversazionale e come forzare un output strutturato tramite parser.

**Sotto-nodi collegati:**
- **OpenAI Chat Model1** → porta `ai_languageModel`
- **Simple Memory** → porta `ai_memory`
- **Item List Output Parser** → porta `ai_outputParser`

**Come configurarlo:**
1. Aggiungi nodo **AI Agent** (typeVersion 2.x)
2. Prompt type: "Define" → inserisci il testo di test
3. Connetti i sotto-nodi alle porte appropriate

---

### 3. Simple Memory (sotto-nodo di AI Agent)
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.memoryBufferWindow` |
| **typeVersion** | 1.4 |

**Scopo:** Mantiene il contesto tra più chiamate all'agente nella stessa sessione.

**Come configurarlo:** Aggiungi e collega al porto `ai_memory`. Di default conserva gli ultimi 10 messaggi.

---

### 4. Structured Output Parser
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.outputParserStructured` |
| **typeVersion** | 1.3 |

**Scopo:** Forza il modello a restituire JSON conforme a uno schema predefinito. Utile quando i dati di output devono avere campi certi.

**Come configurarlo:**
1. Aggiungi nodo **Structured Output Parser**
2. Schema type: "JSON Schema Example" o "Manual"
3. Definisci lo schema JSON dei campi attesi
4. Collega al porto `ai_outputParser` del nodo LLM

---

### 5. Item List Output Parser
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.outputParserItemList` |
| **typeVersion** | 1 |
| **N. di item** | 3 |
| **Separatore** | `\n` |

**Scopo:** Forza il modello a restituire una lista con un numero definito di elementi separati da un carattere specifico.

**Come configurarlo:**
1. Aggiungi nodo **Item List Output Parser**
2. Number of items: 3 (o il numero desiderato)
3. Separator: `\n` (newline)
4. Collega al porto `ai_outputParser`

---

### 6. Basic LLM Chain
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.chainLlm` |
| **typeVersion** | 1.7 |
| **Batch size** | 10 |
| **Delay tra batch** | 3000ms |
| **Input** | `=Content: {{ $json.Content }}` |
| **System message** | "summarize content" |

**Scopo didattico:** Mostra l'uso del batch processing — elabora 10 item alla volta con pause di 3 secondi tra un batch e l'altro (utile per rispettare i rate limit API).

**Come configurarlo:**
1. Aggiungi nodo **Basic LLM Chain**
2. Prompt type: "Define" → `=Content: {{ $json.Content }}`
3. Messages: aggiungi sistema `"summarize content"`
4. Batching section: Batch size 10, Delay 3000ms
5. Collega OpenAI Chat Model

---

### 7. Information Extractor
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.informationExtractor` |
| **typeVersion** | 1.2 |
| **Input** | Testo statico di esempio (dati fittizi di "Sarah Johnson") |

**Testo di esempio:**
```
Hi, my name is Sarah Johnson. I live in New York, and I recently purchased 
the Zapier Masterclass Course on February 12, 2025. I paid $79 using my Visa 
card ending in 4567. Please send the invoice to my email: sarah.johnson@example.com.
```

**Attributi estratti:**

| Nome | Descrizione |
|------|-------------|
| `name` | Nome della persona |
| `email` | Email della persona |

**Scopo didattico:** Mostra come estrarre dati strutturati da testo libero, indipendentemente dalla posizione o formato nel testo. Il modello ignora i dati non richiesti (carta di credito, telefono, ecc.).

**Come configurarlo:**
1. Aggiungi nodo **Information Extractor**
2. Text: inserisci testo di prova (o usa `{{ $json.text }}` in produzione)
3. Schema: aggiungi gli attributi da estrarre con nome e descrizione
4. Collega OpenAI Chat Model2

---

### 8. Sentiment Analysis
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.sentimentAnalysis` |
| **typeVersion** | 1.1 |
| **Input** | `={{ $json.chatInput }}` |
| **Categorie** | `Positive, Neutral, Negatives` |
| **Risultati dettagliati** | ✅ abilitato |

**Scopo didattico:** Classifica il sentiment di un testo in categorie personalizzabili. Utile per analisi di feedback, recensioni, messaggi clienti.

**Come configurarlo:**
1. Aggiungi nodo **Sentiment Analysis**
2. Input text: `={{ $json.chatInput }}` (o testo diretto)
3. Categories: `Positive, Neutral, Negatives` (personalizzabile)
4. Enable detailed results: ON
5. Collega OpenAI Chat Model4

---

### 9. Text Classifier
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.textClassifier` |
| **typeVersion** | 1.1 |
| **Input** | `={{ $json.chatInput }}` |

**Categorie configurate:**

| Categoria | Descrizione |
|-----------|-------------|
| `vegeteable` | This is for a vegetable |
| `fruit` | This is for a fruit |
| `meat` | This is for a meat |

**Scopo didattico:** Classifica un testo in una delle categorie definite. Il nome categoria errato (`vegeteable` invece di `vegetable`) è intenzionale nell'esempio originale — in produzione correggere sempre i typo.

**Come configurarlo:**
1. Aggiungi nodo **Text Classifier**
2. Input: `={{ $json.chatInput }}`
3. Aggiungi le categorie con nome e descrizione
4. Collega OpenAI Chat Model5

---

### 10. Summarization Chain
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.chainSummarization` |
| **typeVersion** | 2.1 |

**Scopo didattico:** Riassume documenti lunghi, con supporto per map-reduce (elabora chunk separati e poi combina). Differisce dal Basic LLM Chain perché gestisce testi troppo lunghi per il context window.

**Come configurarlo:**
1. Aggiungi nodo **Summarization Chain**
2. Nessuna configurazione base richiesta (usa prompt di default)
3. Per personalizzare: "Summarization Method and Prompts" → custom prompt
4. Collega OpenAI Chat Model6

---

### 11. Question and Answer Chain (RAG)
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.chainRetrievalQa` |
| **typeVersion** | 1.6 |
| **Input** | `.` (placeholder — in produzione: `={{ $json.chatInput }}`) |

**Scopo didattico:** Implementa Retrieval Augmented Generation (RAG). Il modello risponde a domande basandosi su un vector store esterno (es. Supabase con embeddings) anziché sul solo training data.

**⚠️ Nota:** In questo workflow didattico il nodo è standalone (non connesso). Per usarlo in produzione occorre:
1. Un Vector Store collegato al porto `ai_vectorStore`
2. Un Embedding Model collegato al porto `ai_embedding`
3. Un Language Model al porto `ai_languageModel`

**Come configurarlo in produzione:**
1. Aggiungi nodo **Question and Answer Chain**
2. Collega un **Vector Store Retriever** (es. Supabase, Pinecone) al porto `ai_vectorStore`
3. Collega **Embeddings OpenAI** al porto `ai_embedding`
4. Collega **OpenAI Chat Model3** al porto `ai_languageModel`
5. Input: query dell'utente

---

## Riepilogo nodi AI n8n

| Nodo | Caso d'uso principale |
|------|----------------------|
| AI Agent | Task complessi con tool, multi-step, memoria |
| Basic LLM Chain | Trasformazioni testo semplici, batch |
| Information Extractor | Estrarre dati strutturati da testo libero |
| Sentiment Analysis | Classificare tono/emozione di un testo |
| Text Classifier | Classificare testo in categorie custom |
| Summarization Chain | Riassumere documenti lunghi (map-reduce) |
| Q&A Chain | RAG: rispondere con fonti da vector store |
| Structured Output Parser | Forzare output JSON con schema fisso |
| Item List Output Parser | Forzare output come lista di N elementi |
| Simple Memory | Memoria conversazionale di sessione |

---

## Credenziali necessarie

| Servizio | Tipo n8n | Come ottenerla |
|----------|----------|----------------|
| OpenAI | `openAiApi` | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) |
| Supabase (opzionale, per Q&A) | `supabaseApi` | [supabase.com](https://supabase.com) → Project Settings → API |
