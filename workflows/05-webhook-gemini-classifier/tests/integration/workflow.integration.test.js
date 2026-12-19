/**
 * Test di integrazione del workflow 05 — Webhook Gemini Classifier.
 *
 * Non serve un'istanza n8n: il test legge il JSON esportato del workflow e
 *   1) verifica la struttura (nodi, connessioni, codici di risposta, retry, dead-letter);
 *   2) esegue il codice JavaScript REALE dei nodi Code, non una copia;
 *   3) controlla che i campi prodotti da un nodo siano quelli che il nodo successivo si aspetta.
 *
 * Esecuzione: npx jest tests/integration
 */
const fs = require('fs');
const path = require('path');
const fc = require('fast-check');

const { validateAndTruncate } = require('../validate-truncate');
const { parseGeminiResponse } = require('../parse-gemini-response');

const WORKFLOW_PATH = path.join(__dirname, '..', '..', 'webhook-gemini-classifier.json');
const rawWorkflow = fs.readFileSync(WORKFLOW_PATH, 'utf8');
const workflow = JSON.parse(rawWorkflow);

const nodesByName = new Map(workflow.nodes.map((n) => [n.name, n]));

function node(name) {
  const n = nodesByName.get(name);
  if (!n) throw new Error(`Nodo non trovato nel workflow: ${name}`);
  return n;
}

/** Archi del grafo: { from, to, output } */
const edges = [];
for (const [from, conn] of Object.entries(workflow.connections)) {
  (conn.main || []).forEach((targets, output) => {
    (targets || []).forEach((t) => edges.push({ from, to: t.node, output }));
  });
}

const next = (name, output) =>
  edges.filter((e) => e.from === name && (output === undefined || e.output === output)).map((e) => e.to);

/** Esegue il jsCode di un nodo Code con un $input simulato e restituisce il json in uscita. */
function runCodeNode(name, json) {
  const fn = new Function('$input', node(name).parameters.jsCode);
  const out = fn({ first: () => ({ json }), all: () => [{ json }] });
  expect(Array.isArray(out)).toBe(true);
  expect(out).toHaveLength(1);
  return out[0].json;
}

const JSON_HEADERS = { 'content-type': 'application/json' };
const RECEIVED_AT = '2026-01-01T10:00:00.000Z';

const validateInput = (body, headers = JSON_HEADERS, extra = {}) => ({
  body,
  headers,
  received_at: RECEIVED_AT,
  retry_count: 0,
  ...extra,
});

const geminiResponse = (text) => ({ candidates: [{ content: { parts: [{ text }] } }] });
const parseInput = (text, extra = {}) => ({
  statusCode: 200,
  body: geminiResponse(text),
  received_at: RECEIVED_AT,
  payload_raw: '{"evento":"acquisto"}',
  truncated: false,
  retry_count: 0,
  ...extra,
});
const validResult = { category: 'transactional', confidence: 0.92, summary: 'Acquisto di 49,99 euro' };

// ---------------------------------------------------------------------------
describe('Struttura del workflow', () => {
  test('il file è importato inattivo', () => {
    expect(workflow.active).toBe(false);
  });

  test('il webhook accetta POST sul path atteso e risponde tramite nodo Respond to Webhook', () => {
    const p = node('Webhook_Trigger').parameters;
    expect(p.httpMethod).toBe('POST');
    expect(p.path).toBe('webhook-gemini-classifier');
    expect(p.responseMode).toBe('responseNode');
  });

  test('tutte le connessioni collegano nodi esistenti', () => {
    for (const e of edges) {
      expect(nodesByName.has(e.from)).toBe(true);
      expect(nodesByName.has(e.to)).toBe(true);
    }
  });

  test('ogni nodo è raggiungibile dal trigger', () => {
    const seen = new Set(['Webhook_Trigger']);
    const queue = ['Webhook_Trigger'];
    while (queue.length) {
      for (const t of next(queue.shift())) {
        if (!seen.has(t)) {
          seen.add(t);
          queue.push(t);
        }
      }
    }
    const unreachable = workflow.nodes.map((n) => n.name).filter((name) => !seen.has(name));
    expect(unreachable).toEqual([]);
  });

  test('ogni percorso termina con un nodo Respond to Webhook (il client non resta in attesa)', () => {
    const terminals = workflow.nodes.filter((n) => next(n.name).length === 0);
    expect(terminals.length).toBeGreaterThan(0);
    for (const t of terminals) {
      expect(t.type).toMatch(/respondToWebhook$/);
    }
  });

  test('risponde con i codici 200, 400, 415, 429 e 500', () => {
    const codes = new Set(
      workflow.nodes
        .filter((n) => /respondToWebhook$/.test(n.type))
        .map((n) => Number(n.parameters.options.responseCode))
    );
    for (const code of [200, 400, 415, 429, 500]) {
      expect(codes.has(code)).toBe(true);
    }
  });

  test('retry: attesa di 60 secondi, ritorno alla chiamata Gemini, limite di 3 tentativi', () => {
    const wait = node('Wait_60s').parameters;
    expect(wait.amount).toBe(60);
    expect(wait.unit).toBe('seconds');
    expect(next('Wait_60s')).toEqual(['HTTP_Classifier_Gemini']);

    const cond = node('If_Check_Retry_Limit').parameters.conditions.conditions[0];
    expect(cond.leftValue).toContain('retry_count');
    expect(cond.rightValue).toBe(3);
    expect(cond.operator.operation).toBe('lt');

    // ramo "vero" -> attesa, ramo "falso" -> dead-letter rate limit
    expect(next('If_Check_Retry_Limit', 0)).toEqual(['Wait_60s']);
    expect(next('If_Check_Retry_Limit', 1)).toEqual(['Code_DeadLetter_RateLimit']);
  });

  test('la chiamata Gemini restituisce la risposta completa (statusCode e body)', () => {
    const opts = node('HTTP_Classifier_Gemini').parameters.options;
    expect(opts.response.response.fullResponse).toBe(true);
  });

  test('gli errori non recuperabili finiscono nel tab Errors, i risultati nel tab Classificazioni', () => {
    for (const kind of ['RateLimit', 'Parse', 'Gemini']) {
      expect(next(`Code_DeadLetter_${kind}`)).toEqual([`GoogleSheets_DeadLetter_${kind}`]);
      expect(node(`GoogleSheets_DeadLetter_${kind}`).parameters.sheetName.value).toBe('Errors');
    }
    expect(node('GoogleSheets_Writer_Classificazioni').parameters.sheetName.value).toBe('Classificazioni');
  });

  test('le colonne scritte sono quelle documentate nel README', () => {
    const cols = (name) => Object.keys(node(name).parameters.columns.value);
    expect(cols('GoogleSheets_Writer_Classificazioni')).toEqual([
      'timestamp',
      'category',
      'confidence',
      'summary',
      'payload_raw',
      'truncated',
    ]);
    for (const kind of ['RateLimit', 'Parse', 'Gemini']) {
      expect(cols(`GoogleSheets_DeadLetter_${kind}`)).toEqual(['timestamp', 'error_type', 'error_message', 'payload_raw']);
    }
  });

  test('il JSON non contiene chiavi, ID di istanza o host reali', () => {
    expect(rawWorkflow).not.toMatch(/AIza[0-9A-Za-z_-]{20,}/);
    expect(rawWorkflow).not.toMatch(/instanceId/);
    expect(rawWorkflow).not.toMatch(/n8n\.cloud/);
    expect(node('HTTP_Classifier_Gemini').parameters.url).toContain('key=YOUR_');
    const sheets = workflow.nodes.filter((n) => /googleSheets$/.test(n.type));
    expect(sheets.length).toBeGreaterThan(0);
    for (const s of sheets) {
      expect(s.parameters.documentId.value).toMatch(/^YOUR_/);
    }
  });
});

// ---------------------------------------------------------------------------
describe('Code_ValidateTruncate (codice reale del nodo)', () => {
  test('payload valido: restituisce payload, payload_raw, received_at e retry_count', () => {
    const body = { evento: 'acquisto', importo: 49.99 };
    const out = runCodeNode('Code_ValidateTruncate', validateInput(body));
    expect(out._error).toBe(false);
    expect(out.payload).toEqual(body);
    expect(out.payload_raw).toBe(JSON.stringify(body));
    expect(out.received_at).toBe(RECEIVED_AT);
    expect(out.retry_count).toBe(0);
    expect(out.truncated).toBe(false);
  });

  test('accetta Content-Type con maiuscole e charset', () => {
    const out = runCodeNode(
      'Code_ValidateTruncate',
      validateInput({ a: 1 }, { 'Content-Type': 'application/json; charset=utf-8' })
    );
    expect(out._error).toBe(false);
  });

  test.each([
    ['text/plain', { 'content-type': 'text/plain' }],
    ['application/xml', { 'content-type': 'application/xml' }],
    ['header assente', {}],
  ])('Content-Type non valido (%s): 415', (_label, headers) => {
    const out = runCodeNode('Code_ValidateTruncate', validateInput({ a: 1 }, headers));
    expect(out.statusCode).toBe(415);
    expect(out._error).toBe(true);
    expect(out._errorCode).toBe(415);
    expect(out.body.error).toBe('unsupported_media_type');
  });

  test.each([
    ['stringa', 'testo'],
    ['null', null],
    ['numero', 42],
    ['undefined', undefined],
  ])('body non oggetto (%s): 400', (_label, body) => {
    const out = runCodeNode('Code_ValidateTruncate', validateInput(body));
    expect(out.statusCode).toBe(400);
    expect(out._error).toBe(true);
    expect(out._errorCode).toBe(400);
    expect(out.body.error).toBe('invalid_payload');
  });

  test('payload di esattamente 10.000 caratteri: non troncato', () => {
    const body = { x: 'a'.repeat(9992) }; // {"x":"..."} = 8 caratteri di struttura
    expect(JSON.stringify(body)).toHaveLength(10000);
    const out = runCodeNode('Code_ValidateTruncate', validateInput(body));
    expect(out.truncated).toBe(false);
    expect(out.payload_raw).toHaveLength(10000);
  });

  test('payload oltre 10.000 caratteri: troncato e segnalato', () => {
    const out = runCodeNode('Code_ValidateTruncate', validateInput({ x: 'a'.repeat(10050) }));
    expect(out.truncated).toBe(true);
    expect(out.payload_raw).toHaveLength(10000);
  });

  test('proprietà: payload_raw non supera mai 10.000 caratteri e truncated è coerente', () => {
    const keys = fc.string({ minLength: 1, maxLength: 10 }).filter((k) => k !== '__proto__');
    fc.assert(
      fc.property(fc.dictionary(keys, fc.jsonValue()), (body) => {
        const out = runCodeNode('Code_ValidateTruncate', validateInput(body));
        const full = JSON.stringify(body);
        return out._error === false && out.payload_raw.length <= 10000 && out.truncated === full.length > 10000;
      }),
      { numRuns: 100 }
    );
  });
});

// ---------------------------------------------------------------------------
describe('Code_ParseGeminiResponse (codice reale del nodo)', () => {
  test('risposta valida: campi di classificazione e contesto conservati', () => {
    const out = runCodeNode('Code_ParseGeminiResponse', parseInput(JSON.stringify(validResult), { truncated: true, retry_count: 2 }));
    expect(out._parseOk).toBe(true);
    expect(out).toMatchObject({ ...validResult, received_at: RECEIVED_AT, payload_raw: '{"evento":"acquisto"}', truncated: true, retry_count: 2 });
  });

  test('JSON avvolto in blocchi markdown (```json ... ```): accettato', () => {
    const fenced = '```json\n' + JSON.stringify(validResult) + '\n```';
    expect(runCodeNode('Code_ParseGeminiResponse', parseInput(fenced))._parseOk).toBe(true);
    const plainFence = '```\n' + JSON.stringify(validResult) + '\n```';
    expect(runCodeNode('Code_ParseGeminiResponse', parseInput(plainFence))._parseOk).toBe(true);
  });

  test('valori al limite: confidence 0 e 1, summary di 200 caratteri', () => {
    for (const confidence of [0, 1]) {
      const text = JSON.stringify({ ...validResult, confidence, summary: 'x'.repeat(200) });
      expect(runCodeNode('Code_ParseGeminiResponse', parseInput(text))._parseOk).toBe(true);
    }
  });

  test.each([
    ['categoria fuori elenco', { ...validResult, category: 'spam' }],
    ['confidence sopra 1', { ...validResult, confidence: 1.5 }],
    ['confidence negativa', { ...validResult, confidence: -0.1 }],
    ['confidence come stringa', { ...validResult, confidence: '0.9' }],
    ['summary di 201 caratteri', { ...validResult, summary: 'x'.repeat(201) }],
    ['campi mancanti', { category: 'alert' }],
  ])('risposta non valida (%s): parse_error', (_label, obj) => {
    const out = runCodeNode('Code_ParseGeminiResponse', parseInput(JSON.stringify(obj)));
    expect(out._parseOk).toBe(false);
    expect(out.error_type).toBe('parse_error');
    expect(out.payload_raw).toBe('{"evento":"acquisto"}');
  });

  test.each([
    ['testo non JSON', 'Non so classificare questo evento'],
    ['array JSON', '[1,2,3]'],
    ['null', 'null'],
  ])('%s: parse_error', (_label, text) => {
    const out = runCodeNode('Code_ParseGeminiResponse', parseInput(text));
    expect(out._parseOk).toBe(false);
    expect(out.error_type).toBe('parse_error');
  });

  test('risposta senza candidates: parse_error con messaggio esplicito', () => {
    const out = runCodeNode('Code_ParseGeminiResponse', { statusCode: 200, body: {}, received_at: RECEIVED_AT });
    expect(out._parseOk).toBe(false);
    expect(out.error_message).toMatch(/Cannot extract text/);
  });

  test('proprietà: qualsiasi risposta valida è accettata', () => {
    const category = fc.constantFrom('informational', 'transactional', 'error', 'alert', 'other');
    fc.assert(
      fc.property(
        category,
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.string({ maxLength: 200 }),
        (cat, confidence, summary) => {
          const out = runCodeNode('Code_ParseGeminiResponse', parseInput(JSON.stringify({ category: cat, confidence, summary })));
          return out._parseOk === true && out.category === cat && out.summary === summary;
        }
      ),
      { numRuns: 100 }
    );
  });

  test('proprietà: qualsiasi testo produce un esito, senza eccezioni', () => {
    fc.assert(
      fc.property(fc.string(), (text) => {
        const out = runCodeNode('Code_ParseGeminiResponse', parseInput(text));
        return typeof out._parseOk === 'boolean';
      }),
      { numRuns: 100 }
    );
  });
});

// ---------------------------------------------------------------------------
describe('Nodi dead-letter (codice reale)', () => {
  const longPayload = 'p'.repeat(6000);

  test('rate limit esaurito: errore rate_limit_exceeded, payload limitato a 5.000 caratteri', () => {
    const out = runCodeNode('Code_DeadLetter_RateLimit', { payload_raw: longPayload, retry_count: 3 });
    expect(out.error_type).toBe('rate_limit_exceeded');
    expect(out.payload_raw).toHaveLength(5000);
    expect(new Date(out.timestamp).toISOString()).toBe(out.timestamp);
  });

  test('errore di parsing: usa il messaggio ricevuto, altrimenti uno di default', () => {
    expect(runCodeNode('Code_DeadLetter_Parse', { payload_raw: 'x', error_message: 'Invalid category: spam' }).error_message).toBe(
      'Invalid category: spam'
    );
    const out = runCodeNode('Code_DeadLetter_Parse', { payload_raw: longPayload });
    expect(out.error_type).toBe('parse_error');
    expect(out.error_message).toMatch(/could not be parsed/);
    expect(out.payload_raw).toHaveLength(5000);
  });

  test('errore Gemini non 429: gemini_error con codice e messaggio', () => {
    const out = runCodeNode('Code_DeadLetter_Gemini', {
      payload_raw: 'x',
      statusCode: 503,
      error: { message: 'Service unavailable' },
    });
    expect(out.error_type).toBe('gemini_error');
    expect(out.error_message).toBe('Service unavailable');
    const noDetails = runCodeNode('Code_DeadLetter_Gemini', { payload_raw: 'x', statusCode: 500 });
    expect(noDetails.error_message).toContain('500');
  });

  test('i quattro campi prodotti coincidono con le colonne del tab Errors', () => {
    const expected = ['timestamp', 'error_type', 'error_message', 'payload_raw'];
    for (const kind of ['RateLimit', 'Parse', 'Gemini']) {
      const out = runCodeNode(`Code_DeadLetter_${kind}`, { payload_raw: 'x', statusCode: 500 });
      const sheetCols = Object.keys(node(`GoogleSheets_DeadLetter_${kind}`).parameters.columns.value);
      expect(sheetCols).toEqual(expected);
      for (const field of expected) {
        expect(out).toHaveProperty(field);
      }
    }
  });
});

// ---------------------------------------------------------------------------
describe('Coerenza tra i nodi (pipeline)', () => {
  /** Campi $json.<nome> citati in una stringa di espressione n8n. */
  const jsonFields = (expr) => [...String(expr).matchAll(/\$json\.([A-Za-z_]\w*)/g)].map((m) => m[1]);

  test('percorso felice: la riga scritta su Classificazioni ha tutti i campi che servono', () => {
    const validated = runCodeNode('Code_ValidateTruncate', validateInput({ evento: 'acquisto' }));
    const parsed = runCodeNode(
      'Code_ParseGeminiResponse',
      { statusCode: 200, body: geminiResponse(JSON.stringify(validResult)), ...validated }
    );
    expect(parsed._parseOk).toBe(true);

    const mapping = node('GoogleSheets_Writer_Classificazioni').parameters.columns.value;
    for (const expr of Object.values(mapping)) {
      for (const field of jsonFields(expr)) {
        expect(parsed).toHaveProperty(field);
      }
    }
    expect(parsed.payload_raw).toBe('{"evento":"acquisto"}');
    expect(parsed.received_at).toBe(RECEIVED_AT);
  });

  test('i nodi If leggono campi che il nodo precedente produce in entrambi i rami', () => {
    const okValidate = runCodeNode('Code_ValidateTruncate', validateInput({ a: 1 }));
    const errValidate = runCodeNode('Code_ValidateTruncate', validateInput({ a: 1 }, {}));
    const field = (ifName) => jsonFields(node(ifName).parameters.conditions.conditions[0].leftValue)[0];

    expect(okValidate).toHaveProperty(field('If_Route_Errors'));
    expect(errValidate).toHaveProperty(field('If_Route_Errors'));
    expect(errValidate).toHaveProperty(field('If_Is415'));

    const okParse = runCodeNode('Code_ParseGeminiResponse', parseInput(JSON.stringify(validResult)));
    const errParse = runCodeNode('Code_ParseGeminiResponse', parseInput('non json'));
    expect(okParse).toHaveProperty(field('If_Parse_Ok'));
    expect(errParse).toHaveProperty(field('If_Parse_Ok'));
  });

  test('il nodo di parsing e il dead-letter di parsing si passano il messaggio di errore', () => {
    const errParse = runCodeNode('Code_ParseGeminiResponse', parseInput('non json'));
    const dead = runCodeNode('Code_DeadLetter_Parse', errParse);
    expect(dead.error_message).toBe(errParse.error_message);
  });
});

// ---------------------------------------------------------------------------
describe('Modello di riferimento (tests/*.js) e codice del nodo', () => {
  test('validazione: stesso esito sui casi comuni', () => {
    const cases = [
      [{ evento: 'acquisto' }, JSON_HEADERS],
      [{ x: 'a'.repeat(10050) }, JSON_HEADERS],
      ['testo', JSON_HEADERS],
      [null, JSON_HEADERS],
      [{ a: 1 }, { 'content-type': 'text/plain' }],
    ];
    for (const [body, headers] of cases) {
      const ref = validateAndTruncate(body, headers);
      const real = runCodeNode('Code_ValidateTruncate', validateInput(body, headers));
      if (ref.statusCode) {
        expect(real.statusCode).toBe(ref.statusCode);
      } else {
        expect(real.payload_raw).toBe(ref.payload_raw);
        expect(real.truncated).toBe(ref.truncated);
      }
    }
  });

  test('parsing: stesso esito sulle risposte senza decorazioni markdown', () => {
    for (const obj of [validResult, { ...validResult, category: 'spam' }, { ...validResult, confidence: 2 }]) {
      const text = JSON.stringify(obj);
      const ref = parseGeminiResponse(text);
      const real = runCodeNode('Code_ParseGeminiResponse', parseInput(text));
      expect(real._parseOk).toBe(!ref.error);
      if (!ref.error) {
        expect({ category: real.category, confidence: real.confidence, summary: real.summary }).toEqual(ref);
      }
    }
  });

  test('differenza nota: il nodo toglie i blocchi markdown, il modello di riferimento no', () => {
    const fenced = '```json\n' + JSON.stringify(validResult) + '\n```';
    expect(parseGeminiResponse(fenced).error).toBe(true);
    expect(runCodeNode('Code_ParseGeminiResponse', parseInput(fenced))._parseOk).toBe(true);
  });
});
