# Security Policy

## Cosa non deve mai finire in questo repository

I workflow n8n contengono riferimenti a risorse esterne (fogli Google, cartelle Drive, endpoint API). Prima di fare commit, verifica che i file JSON non contengano:

| Tipo di dato | Dove compare | Come gestirlo |
|---|---|---|
| API key (es. Gemini) | Nodo HTTP Request, campo `auth` | Usa le **Credentials** di n8n, non hardcoding nel JSON |
| ID Google Sheets | Nodo Google Sheets, campo `documentId` | Sostituisci con `YOUR_SPREADSHEET_ID` |
| ID cartella Drive | Nodo Google Drive, campo `folderId` | Sostituisci con `YOUR_DRIVE_FOLDER_ID` |
| Webhook ID personali | Campo `webhookId` in ogni nodo trigger | Sostituisci con `YOUR_WEBHOOK_ID` |
| Host della tua istanza n8n | URL di esempio in README, guide e test | Usa l'indirizzo locale predefinito `http://localhost:5678`, mai un host reale |
| `instanceId` | Campo `meta` dei JSON esportati | Elimina la riga `instanceId` prima del commit |
| Token OAuth | Generati automaticamente da n8n | Non vengono esportati nei JSON — nessuna azione necessaria |

## Flusso di lavoro sicuro

1. Esporta il workflow da n8n (`Export → Download`)
2. Apri il JSON con un editor e cerca i valori sensibili con Ctrl+F (vedi tabella sopra)
3. Sostituisci i valori reali con i placeholder indicati
4. Solo allora fai commit

## Webhook pubblici

Il workflow 05 espone un webhook con path fisso e senza autenticazione. Se il workflow è attivo sulla tua istanza, chiunque conosca l'URL può inviare richieste e consumare la quota dell'API Gemini. Attiva il workflow solo per le prove oppure abilita la **Header Auth** sul nodo Webhook.

## Credenziali n8n

n8n gestisce le credenziali (Google OAuth, API key) nel proprio database locale e **non le include** nei file JSON esportati. Questo significa che i JSON dei workflow sono sicuri da condividere **a condizione** che tu abbia rimosso gli ID delle risorse (Sheets, Drive) come indicato sopra.

## Segnalare un problema di sicurezza

Se trovi credenziali esposte per errore in questo repository, apri una [GitHub Issue](../../issues) con tag `security` oppure contatta direttamente il maintainer.
