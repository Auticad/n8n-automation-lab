# Guida — HR Expert (Valutatore CV)

## Panoramica

**File JSON:** `HR_Expert.json`  
**Scopo:** Sistema automatizzato di screening curriculum. Un form web raccoglie nome, email e CV in PDF. Il workflow estrae automaticamente dati personali, qualifiche, storico lavorativo e competenze, genera un sommario del candidato, confronta il profilo con la posizione ricercata e assegna un punteggio da 1 a 10 con motivazione. Tutto viene salvato su Google Sheets e il CV originale su Google Drive.  
**Trigger:** Form n8n (pagina web pubblica).  
**Stack:** OpenAI GPT-4.1-mini, Google Drive, Google Sheets.

---

## Diagramma del flusso

```mermaid
flowchart TB
    A([📋 Form Trigger\nNome + Email + CV PDF]):::trigger --> B([📄 Extract from File\nPDF → testo]):::util
    A --> U([☁️ Upload CV\nGoogle Drive]):::storage
    B --> C([👤 Personal Data\nInfo Extractor]):::ai
    B --> D([🎓 Qualifications\nInfo Extractor]):::ai
    C --> E([🔀 Merge\ncombine all]):::util
    D --> E
    E --> F([📝 Summarization Chain\nGPT-4.1-mini]):::ai
    F --> G([🎯 Position Target\nSet nodo]):::util
    G --> H([⚖️ HR Expert\nLLM Chain + Score]):::ai
    P([📐 Structured Output Parser]):::util -. parser .-> H
    H --> I([📊 Google Sheets\nAppend row]):::storage

    classDef trigger fill:#6B48FF,color:#fff,stroke:#4B2FE0
    classDef ai fill:#10A37F,color:#fff,stroke:#0D7A5F
    classDef util fill:#888,color:#fff,stroke:#555
    classDef storage fill:#1E88E5,color:#fff,stroke:#1565C0
```

---

## Nodi — configurazione manuale

### 1. On form submission (Form Trigger)
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.formTrigger` |
| **typeVersion** | 2.2 |
| **Titolo form** | "Send CV" |

**Campi del form:**

| Campo | Tipo | Obbligatorio |
|-------|------|--------------|
| Name | Text | ✅ |
| Email | Email | ✅ |
| CV | File (solo .pdf) | ✅ |

**Come configurarlo:**
1. Aggiungi nodo **n8n Form Trigger**
2. Form title: "Send CV" (o personalizzato)
3. Aggiungi 3 field: Name (text), Email (email), CV (file, accepted types: `.pdf`)
4. Attiva il workflow → n8n genera un URL pubblico del form

**Dati in uscita:** `{ "Name": "...", "Email": "...", "CV": [{ binary file data }] }`

---

### 2. Extract from File
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.extractFromFile` |
| **Operazione** | `pdf` |
| **Binary field** | `CV` |

**Come configurarlo:**
1. Aggiungi nodo **Extract from File**
2. Operazione: "PDF"
3. Binary property name: `CV` (deve corrispondere al nome del campo nel form)

**Dati in uscita:** `{ "text": "<testo completo del CV>" }`

---

### 3. Upload CV
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.googleDrive` |
| **Operazione** | Upload |
| **Nome file** | `=CV-{{ $now.format('yyyyLLdd') }}-{{ $json.CV[0].filename }}` |
| **Cartella** | ID cartella "CV" su Drive |
| **Credenziali** | Google Drive OAuth2 |

**Come configurarlo:**
1. Crea una cartella "CV" su Google Drive
2. Copia l'ID dalla URL
3. Aggiungi nodo Google Drive → Upload
4. Input data field: `CV`
5. File name: espressione con data e nome originale (vedi sopra)
6. Folder: seleziona per ID

---

### 4. Personal Data (Information Extractor)
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.informationExtractor` |
| **typeVersion** | 1 |
| **Input** | `={{ $json.text }}` |

**Attributi estratti:**

| Nome | Tipo | Descrizione |
|------|------|-------------|
| `telephone` | string | Numero di telefono |
| `city` | string | Città di residenza |
| `birthdate` | string | Data di nascita |
| `name` | string | Nome completo |
| `email` | string | Email del candidato |

**System prompt:** "You are an expert extraction algorithm. Only extract relevant information from the text. If you do not know the value of an attribute asked to extract, you may omit the attribute's value."

**Come configurarlo:**
1. Aggiungi nodo **Information Extractor**
2. Text: `={{ $json.text }}`
3. Schema type: "Manual" → inserisci il JSON schema con i 5 campi
4. Collega OpenAI Chat Model1 (gpt-4.1-mini) al porto `ai_languageModel`

---

### 5. Qualifications (Information Extractor)
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.informationExtractor` |
| **typeVersion** | 1 |
| **Input** | `={{ $json.text }}` |

**Attributi estratti:**

| Nome | Descrizione | Limite |
|------|-------------|--------|
| `Educational qualification` | Percorso accademico (liceo + università, voto se disponibile) | 100 parole max |
| `Job History` | Esperienze lavorative più recenti | 100 parole max |
| `Skills` | Competenze tecniche (software, framework) in lista puntata | - |

**Come configurarlo:**
1. Aggiungi nodo **Information Extractor**
2. Aggiungi i 3 attributi con name, description e obbligatorietà
3. Collega OpenAI Chat Model2 (gpt-4.1-mini) al porto `ai_languageModel`

---

### 6. Merge
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.merge` |
| **Modalità** | `combine` → `combineAll` |

**Scopo:** Unisce i risultati paralleli di Personal Data (porta 0) e Qualifications (porta 1) in un unico item.

**Come configurarlo:**
1. Aggiungi nodo **Merge**
2. Mode: "Combine" → By: "Combine All Items Together"
3. Connetti Personal Data alla porta 0, Qualifications alla porta 1

---

### 7. Summarization Chain
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.chainSummarization` |
| **typeVersion** | 2 |

**Prompt:**
```
Write a concise summary of the following:

City: {{ $json.output.city }}
Birthdate: {{ $json.output.birthdate }}
Educational qualification: {{ $json.output["Educational qualification"] }}
Job History: {{ $json.output["Job History"] }}
Skills: {{ $json.output.Skills }}

Use 100 words or less. Be concise and conversational.
```

**Come configurarlo:**
1. Aggiungi nodo **Summarization Chain**
2. In "Summarization Method and Prompts": personalizza il prompt con le variabili sopra
3. Collega OpenAI Chat Model (gpt-4.1-mini)

**Dati in uscita:** `{ "response": { "text": "<sommario candidato>" } }`

---

### 8. Position Target (Set nodo)
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `n8n-nodes-base.set` |
| **typeVersion** | 3.4 |
| **Campo** | `profile_wanted` = `"We are a web agency and we are looking for a full-stack web developer who knows how to use PHP, Python and Javascript."` |

**Scopo:** Inietta la descrizione della posizione ricercata nel flusso. Modifica questo testo per adattare il valutatore a qualsiasi ruolo.

**Come configurarlo:** Aggiungi nodo **Edit Fields (Set)**. Crea un campo `profile_wanted` (stringa) con la descrizione del profilo cercato.

---

### 9. HR Expert (LLM Chain valutatore)
| Proprietà | Valore |
|-----------|--------|
| **Tipo** | `@n8n/n8n-nodes-langchain.chainLlm` |
| **typeVersion** | 1.5 |
| **Input** | Target Position + profilo candidato |
| **Output Parser** | Structured Output Parser |

**Prompt input:**
```
Target Position
{{ $json.profile_wanted }}

Candidate:
{{ $('Summarization Chain').item.json.response.text }}
```

**System message:**
```
You are an experienced HR evaluator. Assess whether a candidate matches the company's 
desired profile. Give a score from 1 to 10.

Output format (strict JSON):
{
  "score": "integer (1-10)",
  "consideration": "string – short explanation"
}
```

**Come configurarlo:**
1. Aggiungi nodo **Basic LLM Chain**
2. Prompt type: "Define" → imposta il testo con le variabili di input
3. Aggiungi System message con le istruzioni per il valutatore HR
4. Abilita "Has Output Parser" → collega Structured Output Parser
5. Collega OpenAI Chat Model3 (gpt-4.1-mini)

---

### 10. Structured Output Parser (sotto-nodo di HR Expert)
| Proprietà | Valore |
|-----------|--------|
| **Schema** | `{ "vote": "string", "consideration": "string" }` |

**Come configurarlo:** Schema type: "Manual" → JSON con campi `vote` e `consideration`.

---

### 11. Google Sheets (Append)
**Colonne mappate:**

| Colonna | Espressione |
|---------|------------|
| DATA | `={{ $now.format('yyyy-MM-dd') }}` |
| DOCUMENT TITLE | `={{ $('Merge').item.json.output.name }}` |
| NUMBER | `={{ $('Personal Data').item.json.output.telephone.replace('+39', '') }}` |
| EDUCATIONAL | `={{ $('Qualifications').item.json.output['Educational qualification'] }}` |
| JOB HISTORY | `={{ $('Qualifications').item.json.output['Job History'] }}` |
| SKILLS | `={{ $('Qualifications').item.json.output.Skills }}` |
| SUMMARIZE | `={{ $('Summarization Chain').item.json.response.text }}` |
| VOTE | `={{ $json.output.vote }}` |
| CONSIDERATION | `={{ $json.output.consideration }}` |
| CITY | `={{ $('Personal Data').item.json.output.city }}` |
| EMAIL | `={{ $('Merge').item.json.output.email }}` |

---

## Credenziali necessarie

| Servizio | Tipo n8n | Come ottenerla |
|----------|----------|----------------|
| OpenAI | `openAiApi` | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) |
| Google Drive | `googleDriveOAuth2Api` | Google Cloud Console → Credenziali → OAuth 2.0 |
| Google Sheets | `googleSheetsOAuth2Api` | Stesse credenziali Google OAuth2 |

---

## Personalizzare il profilo cercato

Modifica il valore del nodo **Position Target** per adattare il valutatore a qualsiasi ruolo:

```
"We are a fintech startup looking for a Senior Data Scientist 
with experience in Python, machine learning and SQL."
```

Il punteggio e la motivazione si adatteranno automaticamente al nuovo profilo.
