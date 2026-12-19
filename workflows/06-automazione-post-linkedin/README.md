# Guida — LinkedIn Automation (Automazione Post LinkedIn)

## Panoramica

**File JSON:** `Linkedin_Automation.json`  
**Scopo:** Pipeline fully-automated per la pubblicazione di contenuti su LinkedIn. L'utente invia un argomento tramite Telegram, un agente AI ricerca le tendenze attuali via Tavily, genera il testo del post ottimizzato per LinkedIn, crea un prompt per l'immagine, genera l'immagine con OpenAI `gpt-image-1` e pubblica automaticamente il post con immagine su LinkedIn.  
**Trigger:** Messaggio Telegram.  
**Stack:** Telegram, OpenAI GPT-4.1-mini, OpenAI Images API (gpt-image-1), Tavily Search, LinkedIn API.

---

## Diagramma del flusso

```mermaid
flowchart LR
    A([📱 Telegram Trigger\nmessaggio utente]):::trigger --> B([🔎 Get Post Idea\nAI Agent + Tavily]):::ai
    T([🌐 HTTP Tavily\nricerca web]):::http -. tool .-> B
    B --> C([✍️ Generate Post Content\nLLM Chain]):::ai
    C --> D([🎨 Generate a Prompt\nLLM Chain]):::ai
    D --> E([🖼️ Generate Image\nOpenAI gpt-image-1]):::http
    E --> F([🔄 Convert to File\nBase64 → Binary]):::util
    F --> G([📢 Create a post\nLinkedIn API]):::output

    classDef trigger fill:#6B48FF,color:#fff,stroke:#4B2FE0
    classDef ai fill:#10A37F,color:#fff,stroke:#0D7A5F
    classDef http fill:#E8652A,color:#fff,stroke:#C04A12
    classDef util fill:#888,color:#fff,stroke:#555
    classDef output fill:#0077B5,color:#fff,stroke:#005580
```

---

## Nodi — configurazione manuale

### 1. Telegram Trigger
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.telegramTrigger` |
| **typeVersion** | 1.2 |
| **Updates** | `["message"]` |
| **Credenziali** | Telegram API (Bot Token) |

**Come configurarlo:**
1. Crea un bot Telegram via [@BotFather](https://t.me/BotFather): `/newbot` → copia il token
2. In n8n, crea credenziale "Telegram" con il token
3. Aggiungi nodo **Telegram Trigger**
4. Updates to watch: "Message"

**Dati in uscita:** `{ "message": { "text": "<topic inserito dall'utente>", "chat": { "id": "..." } } }`

---

### 2. Get Post Idea (AI Agent)
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.agent` |
| **typeVersion** | 2 |
| **Prompt type** | `define` |
| **Input** | `=Topic: {{ $json.message.text }}` |

**System message (Role):**
```
You are a Viral Topic Research Agent. Your purpose is to use the internet to find 
current, trending, and high-engagement post ideas suitable for social media in 2025.

Capabilities:
- Real-time research using the web
- Analyze engagement metrics and viral potential
- Deliver ONE post idea with its viral rationale

Example Output:
**Viral Post Idea:** "The Rise of AI Companions..."
**Why It's Viral:** Taps into emotional and social debate...

Notes:
- Focus only on 2025-specific traction
- Avoid generating full posts — only the idea and rationale
```

**Come configurarlo:**
1. Aggiungi nodo **AI Agent**
2. Prompt type: "Define below" → `=Topic: {{ $json.message.text }}`
3. System message: incolla il prompt sopra
4. Connetti (sotto-nodi): OpenAI Chat Model, HTTP Tavily (come tool)

---

### 3. OpenAI Chat Model (sotto-nodo di Get Post Idea)
| Proprietà | Valore |
|-----------|--------|
| **Modello** | `gpt-4.1-mini` |
| **Connessione** | → Get Post Idea (porta `ai_languageModel`) |

---

### 4. HTTP Tavily (Tool di ricerca web)
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.httpRequestTool` |
| **typeVersion** | 4.4 |
| **URL** | `https://api.tavily.com/search` |
| **Metodo** | POST |
| **Autenticazione** | Header Auth (Tavily API Key) |
| **Connessione** | → Get Post Idea (porta `ai_tool`) |

**Body JSON:**
```json
{
  "query": "{{$fromAI('query','user query formatted for AI','string')}}",
  "topic": "general",
  "search_depth": "advanced",
  "chunks_per_source": 3,
  "max_results": 5,
  "include_answer": true,
  "include_raw_content": false,
  "include_images": false
}
```

**Come configurarlo:**
1. Ottieni API Key su [tavily.com](https://tavily.com)
2. Crea credenziale "HTTP Header Auth": header `Authorization`, value `tvly-<API_KEY>`
3. Aggiungi nodo **HTTP Request Tool** (non HTTP Request normale — serve la versione Tool)
4. Metodo POST, URL Tavily, autenticazione genericCredentialType → httpHeaderAuth
5. Body type: "JSON raw" → incolla il body sopra
6. Collega al porto `ai_tool` dell'agente

---

### 5. Generate Post Content (LLM Chain)
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.chainLlm` |
| **typeVersion** | 1.7 |
| **Input** | `=Topic: {{ $('Telegram Trigger').item.json.message.text }}\n\nResearch: {{ $json.output }}` |

**System message (Content Strategist):**
```
You are a professional LinkedIn content strategist. Turn any given idea or context 
into a compelling LinkedIn post that maximizes engagement, builds authority, 
and generates leads.

Core Principles:
- Hook-First: Begin with a short, powerful hook
- Value-Driven: Deliver actionable insights
- Audience-Centric: Speak to reader pain points
- Conversion-Focused: Clear CTAs
- Authentic Tone: Human, relatable voice

What to Avoid:
- No introduction headers or meta-content
- No "*" signs in output text
```

**Come configurarlo:**
1. Aggiungi nodo **Basic LLM Chain**
2. Input: topic originale + ricerca dell'agente
3. Collega la System message come prima voce in "Messages"
4. Collega OpenAI Chat Model1

**Dati in uscita:** `{ "text": "<testo del post LinkedIn>" }`

---

### 6. Generate a Prompt (LLM Chain)
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.chainLlm` |
| **typeVersion** | 1.7 |
| **Input** | `=Description: {{ $json.text }}` |

**System message:**
```
Your job is to create a clear & highly engaging prompt for the ChatGPT image generation 
based on its description. Don't use emojis, just plain text.
```

**Scopo:** Traduce il testo del post in un prompt ottimizzato per la generazione immagine (stile, composizione, mood visivo).

---

### 7. Generate Image
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.httpRequest` |
| **URL** | `https://api.openai.com/v1/images/generations` |
| **Metodo** | POST |
| **Autenticazione** | Predefined Credential → OpenAI API |
| **Modello** | `gpt-image-1` |
| **Size** | `1024x1536` |
| **Quality** | `high` |

**Come configurarlo:**
1. Aggiungi nodo **HTTP Request**
2. Authentication: "Predefined Credential Type" → "OpenAI"
3. Body parameters: `model`, `prompt` (`={{ $json.text }}`), `size`, `quality`

**Dati in uscita:** `{ "data": [{ "b64_json": "<immagine base64>" }] }`

---

### 8. Convert to File
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.convertToFile` |
| **Operazione** | `toBinary` |
| **Source** | `data[0].b64_json` |
| **Nome file** | `image.png` |
| **MIME type** | `image/png` |

**Scopo:** Converte la stringa Base64 dell'immagine in un file binario pronto per l'upload.

**Come configurarlo:**
1. Aggiungi nodo **Convert to File**
2. Operazione: "Convert Base64 to File"
3. Source property: `data[0].b64_json`
4. File name: `image.png`, MIME: `image/png`

---

### 9. Create a post (LinkedIn)
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.linkedIn` |
| **typeVersion** | 1 |
| **Autenticazione** | `communityManagement` |
| **Person ID** | `YOUR_LINKEDIN_PERSON_ID` ← **da compilare** |
| **Testo** | `={{ $('Generate Post Content').item.json.text }}` |
| **Media** | `IMAGE` |

**Come configurarlo:**
1. Crea un'app LinkedIn Developer: [developer.linkedin.com](https://developer.linkedin.com)
2. Scope richiesti: `w_member_social`, `r_liteprofile`
3. In n8n, crea credenziale "LinkedIn OAuth2"
4. Recupera il tuo Person ID via API: `GET https://api.linkedin.com/v2/me` → copia il campo `id`
5. Sostituisci `YOUR_LINKEDIN_PERSON_ID` con l'ID reale
6. Collega le credenziali al nodo

---

## Credenziali necessarie

| Servizio | Tipo n8n | Come ottenerla |
|----------|----------|----------------|
| Telegram Bot | `telegramApi` | [@BotFather](https://t.me/BotFather) → `/newbot` |
| OpenAI | `openAiApi` | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) |
| Tavily | `httpHeaderAuth` | [tavily.com](https://tavily.com) → API Keys |
| LinkedIn | `linkedInOAuth2Api` | [developer.linkedin.com](https://developer.linkedin.com) |

---

## Note tecniche

- **LinkedIn Person ID:** non è il nome utente (slug) ma l'ID numerico. Recuperarlo via API o dall'URL del profilo LinkedIn Developer.
- **Tavily:** il tool è collegato come `ai_tool` all'agente, non come nodo sequenziale. L'agente decide autonomamente quando usarlo in base alla query.
- **Qualità immagine:** `gpt-image-1` con `quality: high` ha un costo maggiore ma produce immagini professionali per feed LinkedIn. Abbassare a `medium` per ridurre i costi.
- **Limiti API LinkedIn:** il piano gratuito consente un numero limitato di post al giorno tramite API.
