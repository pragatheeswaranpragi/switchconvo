const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../shared/handoff-core');

test('sanitizeSlotName normalizes and falls back to latest', () => {
  assert.equal(Core.sanitizeSlotName(''), 'latest');
  assert.equal(Core.sanitizeSlotName('  Auth Bug #12! '), 'auth-bug-12');
  assert.equal(Core.sanitizeSlotName('db_migration'), 'db_migration');
});

test('normalizeMessages cleans whitespace and normalizes roles', () => {
  const result = Core.normalizeMessages([
    { role: 'You', content: '  Check this query\r\n\r\n\r\nplease  ' },
    { role: 'Claude', content: 'Share the EXPLAIN plan.' },
    { role: 'user', content: '   ' },
    { role: 'model', content: 'Looks good.' }
  ]);

  assert.deepEqual(result, [
    { role: 'user', content: 'Check this query\n\nplease' },
    { role: 'assistant', content: 'Share the EXPLAIN plan.' },
    { role: 'assistant', content: 'Looks good.' }
  ]);
});

test('createHandoffPayload auto-derives a concise title when omitted', () => {
  const payload = Core.createHandoffPayload({
    sourcePlatform: 'claude',
    messages: [
      { role: 'user', content: 'Help me debug why my PostgreSQL query is doing a sequential scan on 5 million rows\nMore details...' }
    ]
  });
  assert.ok(payload.title.startsWith('Help me debug why my PostgreSQL query'));
  assert.ok(payload.title.length <= 60);
  assert.ok(payload.title.endsWith('...'));
});

test('buildContinuationPrompt enforces strict conversation-only isolation', () => {
  const payload = Core.createHandoffPayload({
    sourcePlatform: 'claude',
    slot: 'sql-tuning',
    title: 'Postgres Indexing',
    currentState: 'Decided to use a GIN index on metadata JSONB column.',
    openQuestion: 'Should we add a partial index for active=true?',
    messages: [
      { role: 'user', content: 'Should I use GIN or GiST for JSONB?' },
      { role: 'assistant', content: 'Use GIN for containment queries like @>.' }
    ]
  });

  const prompt = Core.buildContinuationPrompt(payload, { targetPlatform: 'gemini' });
  assert.match(prompt, /CONVERSATION HANDOFF — CONTINUE THIS CHAT ONLY/);
  assert.match(prompt, /Source: Claude -> Target: Gemini \| Slot: "sql-tuning"/);
  assert.match(prompt, /STRICT ISOLATION RULE: Continue ONLY the conversation below/);
  assert.match(prompt, /Active Thread State \(this chat only\):\nDecided to use a GIN index/);
  assert.match(prompt, /Pending request to continue with: Should we add a partial index/);
  assert.match(prompt, /User:\nShould I use GIN or GiST for JSONB\?/);
  assert.match(prompt, /Claude:\nUse GIN for containment queries like @>\./);
});

test('buildContinuationPrompt respects maxTurns slicing and unanswered user turn', () => {
  const payload = Core.createHandoffPayload({
    sourcePlatform: 'gemini',
    title: 'Slice Test',
    messages: [
      { role: 'user', content: 'Turn 1' },
      { role: 'assistant', content: 'Turn 2' },
      { role: 'user', content: 'Turn 3 unanswered' }
    ]
  });

  const prompt = Core.buildContinuationPrompt(payload, { targetPlatform: 'claude', maxTurns: 2 });
  assert.doesNotMatch(prompt, /Turn 1/);
  assert.match(prompt, /Turn 2/);
  assert.match(prompt, /Turn 3 unanswered/);
  assert.match(prompt, /has not been answered yet/);
});

test('formatGrabConfirmation guides user to say convo continue this on target AI', () => {
  const now = Date.now();
  const payload = {
    ...Core.createHandoffPayload({
      sourcePlatform: 'claude',
      messages: [{ role: 'user', content: 'Hi' }]
    }),
    expiresAtMs: now + 6 * 60 * 60 * 1000
  };
  const msg = Core.formatGrabConfirmation(payload, now);
  assert.match(msg, /Grabbed 1 message from Claude/);
  assert.match(msg, /auto-expires in 6h/);
  assert.match(msg, /Open Gemini.*say: "convo continue this"/);
});

test('formatSlotList displays relative age and expiry countdown', () => {
  const now = Date.now();
  const list = Core.formatSlotList(
    [
      {
        slot: 'auth-bug',
        sourcePlatform: 'claude',
        title: 'JWT Bug',
        messageCount: 4,
        updatedAtMs: now - 5 * 60 * 1000,
        expiresAtMs: now + 2 * 60 * 60 * 1000
      }
    ],
    now
  );
  assert.match(list, /slot "auth-bug"/);
  assert.match(list, /5m ago/);
  assert.match(list, /2h left/);
});
