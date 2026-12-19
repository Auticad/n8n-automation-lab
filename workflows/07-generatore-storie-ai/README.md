# Guida — AI Story Generator (Generatore di Storie Multimediali)

## Panoramica

**File JSON:** `AI_Story_Generator.json`  
**Scopo:** Pipeline multimodale completamente automatica che trasforma un'idea testuale (es. "una ragazza che aspetta il treno sotto la pioggia") in un contenuto multimediale completo: prompt anime-style → immagine generativa → video animato → narrazione audio → archiviazione su Google Drive + registro su Google Sheets.  
**Trigger:** Messaggio in una chat n8n (interfaccia chat integrata).  
**Stack:** OpenAI GPT-4o-mini, OpenAI Images API (gpt-image-1), Runway ML gen3a_turbo, ElevenLabs TTS, Google Drive, Google Sheets.

---

## Diagramma del flusso

```mermaid
flowchart LR
    A([💬 Chat Trigger]):::trigger --> B([✍️ Generate Prompt\nGPT-4o-mini]):::ai
    B --> C([🎨 Generate Image\nOpenAI Images API]):::http
    C --> D([🎬 Generate Video\nRunway ML]):::http
    D --> E([⏳ Wait 90s]):::util
    E --> F([📥 Get Video\nRunway GET task]):::http
    F --> G([🔊 Generate Audio\nElevenLabs TTS]):::http
    G --> H([☁️ Google Drive\nUpload audio]):::storage
    H --> I([📊 Google Sheets\nAppend row]):::storage

    classDef trigger fill:#6B48FF,color:#fff,stroke:#4B2FE0
    classDef ai fill:#10A37F,color:#fff,stroke:#0D7A5F
    classDef http fill:#E8652A,color:#fff,stroke:#C04A12
    classDef util fill:#888,color:#fff,stroke:#555
    classDef storage fill:#1E88E5,color:#fff,stroke:#1565C0
```

---

## Nodi — configurazione manuale

### 1. When chat message received
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.chatTrigger` |
| **typeVersion** | 1.1 |
| **Configurazione** | Nessuna opzione richiesta |

**Come configurarlo:** In n8n, aggiungi il nodo "Chat Trigger" (nella sezione Trigger). Genera automaticamente un webhook URL per l'interfaccia chat. Non richiede credenziali.

**Dati in uscita:** `{ "chatInput": "<testo inserito dall'utente>" }`

---

### 2. Generate Prompt
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.openAi` |
| **typeVersion** | 1.8 |
| **Modello** | `gpt-4o-mini` |
| **JSON Output** | ✅ abilitato |
| **Credenziali** | OpenAI API |

**System prompt:** Trasforma il testo dell'utente in un prompt cinematografico anime-style (max 950 caratteri). Il modello deve restituire sempre un campo `"prompt"` nel JSON.

**Espressione input:** `{{ $json.chatInput }}`

**Come configurarlo manualmente:**
1. Aggiungi nodo **OpenAI** (non Chat Model — usa il nodo "OpenAI" diretto con modalità Messages)
2. Seleziona modello `gpt-4o-mini`
3. Attiva "JSON Output"
4. Nella sezione Messages → inserisci il system prompt completo (vedi JSON originale, sezione `content` del nodo)
5. Collega le credenziali OpenAI

**⚠️ Nota:** Il nodo genera `message.content.prompt` (minuscolo) — usare sempre questa chiave nei nodi successivi.

---

### 3. Generate Image
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.httpRequest` |
| **URL** | `https://api.openai.com/v1/images/generations` |
| **Metodo** | POST |
| **Autenticazione** | Predefined Credential → OpenAI API |
| **Modello immagine** | `gpt-image-1` |
| **Dimensione** | `1024x1536` (verticale) |
| **Prompt** | `={{ $json.message.content.prompt }}` |

**Come configurarlo manualmente:**
1. Aggiungi nodo **HTTP Request**
2. Metodo: POST, URL: `https://api.openai.com/v1/images/generations`
3. Authentication: "Predefined Credential Type" → seleziona "OpenAI"
4. Body Type: "JSON" → aggiungi parametri: `model`, `prompt`, `size`
5. Per il campo `prompt` usa l'espressione: `={{ $json.message.content.prompt }}`

**⚠️ IMPORTANTE — sicurezza:** Non inserire mai l'API Key direttamente nell'header `Authorization`. Usa sempre la credenziale n8n.

**Dati in uscita:** `{ "data": [{ "b64_json": "<immagine in base64>" }] }`

---

### 4. Generate Video
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.httpRequest` |
| **URL** | `https://api.dev.runwayml.com/v1/image_to_video` |
| **Metodo** | POST |
| **Autenticazione** | Custom Auth (Runway) |
| **Modello** | `gen3a_turbo` |
| **Durata** | 10 secondi |
| **Ratio** | `1280:768` |

**Body JSON:**
```json
{
  "promptImage": "data:image/jpeg;base64,{{ $json.data[0].b64_json }}",
  "model": "gen3a_turbo",
  "promptText": "{{ $('Generate Prompt').first().json.message.content.prompt }}",
  "duration": 10,
  "ratio": "1280:768",
  "watermark": false
}
```

**Come configurarlo manualmente:**
1. Aggiungi nodo **HTTP Request**
2. Autenticazione: "Generic Credential Type" → "HTTP Custom Auth"
3. Crea credenziale Runway: Header name `Authorization`, Value `Bearer <TUA_CHIAVE_RUNWAY>`
4. Aggiungi header: `X-Runway-Version: 2024-11-06`
5. Body: JSON raw come sopra

**Dati in uscita:** `{ "id": "<task_id>", "status": "PENDING" }`

---

### 5. Wait 90 Seconds
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.wait` |
| **Durata** | 90 secondi |

**Motivo:** Runway ML elabora il video in modo asincrono. 90 secondi è il tempo medio di generazione per un clip da 10s con gen3a_turbo.

**Come configurarlo:** Aggiungi nodo "Wait" → modalità "After time interval" → 90 secondi.

---

### 6. Get Video
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.httpRequest` |
| **URL** | `https://api.dev.runwayml.com/v1/tasks/{{ $json.id }}` |
| **Metodo** | GET |
| **Autenticazione** | Custom Auth (Runway) |
| **Header extra** | `X-Runway-Version: 2024-11-06` |

**Come configurarlo:** Stesso schema del nodo Generate Video. L'URL usa l'ID del task restituito dal nodo precedente.

**Dati in uscita:** `{ "output": ["<URL_pubblico_video>"], "status": "SUCCEEDED" }`

---

### 7. Generate Audio
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.httpRequest` |
| **URL** | `https://api.elevenlabs.io/v1/text-to-speech/LcfcDJNUP1GQjkzn1xUU` |
| **Metodo** | POST |
| **Autenticazione** | Header Auth (ElevenLabs) |
| **Voice ID** | `LcfcDJNUP1GQjkzn1xUU` (Charlotte) |

**Come configurarlo:**
1. Crea credenziale "HTTP Header Auth": Header `xi-api-key`, Value `<TUA_CHIAVE_ELEVENLABS>`
2. Body JSON: `{ "text": "<testo del prompt>" }`
3. L'espressione per il testo: `={{ JSON.stringify($('Generate Prompt').item.json.message.content.prompt).replace(/(^\"|\"$)/g, '') }}`

**Dati in uscita:** Binary (file audio MP3)

---

### 8. Google Drive (Upload audio)
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.googleDrive` |
| **Operazione** | Upload file |
| **Nome file** | `={{ $json.id }}` |
| **Cartella destinazione** | ID cartella su Drive (`YOUR_DRIVE_FOLDER_ID`) |
| **Credenziali** | Google Drive OAuth2 |

**Come configurarlo:**
1. Crea una cartella su Google Drive (es. "Upload Sound Runway")
2. Copia l'ID dalla URL della cartella
3. Connetti credenziali Google OAuth2 con scope `drive.file`
4. Operazione: "Upload" → parent folder: ID copiato

**Dati in uscita:** `{ "id": "<id_file>", "webViewLink": "<URL_file>" }`

---

### 9. Get Content (Google Sheets Append)
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.googleSheets` |
| **Operazione** | Append row |
| **Colonne** | `Video` (URL Runway), `Audio` (URL Drive) |
| **Credenziali** | Google Sheets OAuth2 |

**Come configurarlo:**
1. Crea un Google Sheets con colonne: `Video`, `Audio`
2. Copia l'ID del documento dalla URL
3. Configura i valori mappati:
   - `Video` → `={{ $('Get Video').item.json.output[0] }}`
   - `Audio` → `={{ $json.webViewLink }}`

---

## Credenziali necessarie

| Servizio | Tipo n8n | Come ottenerla |
|----------|----------|----------------|
| OpenAI | `openAiApi` | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) |
| Runway ML | `httpCustomAuth` | [runwayml.com](https://runwayml.com) → Account → API Keys |
| ElevenLabs | `httpHeaderAuth` | [elevenlabs.io](https://elevenlabs.io) → Profile → API Key |
| Google Drive | `googleDriveOAuth2Api` | Google Cloud Console → Credenziali → OAuth 2.0 |
| Google Sheets | `googleSheetsOAuth2Api` | Stesso OAuth2 di Drive |

---

## Problemi noti e soluzioni

| Problema | Soluzione |
|----------|-----------|
| Video non ancora pronto dopo 90s | Aumentare il wait a 120-180s o aggiungere un loop con IF che controlla `status == "SUCCEEDED"` |
| Inconsistenza `Prompt` vs `prompt` | ✅ Già corretta nel file JSON — usare sempre `prompt` minuscolo |
| Chiave OpenAI hardcoded | ✅ Già rimossa — usare credenziale n8n |
