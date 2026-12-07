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

test('buildContinuationPrompt enforces strict isolation and renders artifacts, decisions, and tags', () => {
  const payload = Core.createHandoffPayload({
    sourcePlatform: 'claude',
    slot: 'sql-tuning',
    title: 'Postgres Indexing',
    tags: ['Postgres', 'Performance!'],
    decisions: ['Use GIN jsonb_path_ops for @> containment queries'],
    artifacts: [
      {
        name: 'migrations/001_idx.sql',
        language: 'sql',
        description: 'Partial GIN index',
        content: 'CREATE INDEX idx_meta ON events USING gin (metadata) WHERE active = true;'
      }
    ],
    currentState: 'Decided to use a GIN index on metadata JSONB column.',
    openQuestion: 'Should we use CONCURRENTLY in production?',
    messages: [
      { role: 'user', content: 'Should I use GIN or GiST for JSONB?' },
      { role: 'assistant', content: 'Use GIN for containment queries like @>.' }
    ]
  });

  const prompt = Core.buildContinuationPrompt(payload, { targetPlatform: 'gemini' });
  assert.match(prompt, /CONVERSATION HANDOFF — CONTINUE THIS CHAT ONLY/);
  assert.match(prompt, /Source: Claude -> Target: Gemini \| Slot: "sql-tuning"/);
  assert.match(prompt, /STRICT ISOLATION RULE: Continue ONLY the conversation below/);
  assert.match(prompt, /Tags: #postgres #performance/);
  assert.match(prompt, /Key Decisions Established in This Chat:\n- Use GIN jsonb_path_ops/);
  assert.match(prompt, /migrations\/001_idx\.sql/);
  assert.match(prompt, /CREATE INDEX idx_meta ON events/);
  assert.match(prompt, /Active Thread State \(this chat only\):\nDecided to use a GIN index/);
  assert.match(prompt, /Pending request to continue with: Should we use CONCURRENTLY/);
});

test('mergeHandoffPayload increments revision, tracks handoffChain, and merges artifacts', () => {
  const v1 = Core.createHandoffPayload({
    sourcePlatform: 'claude',
    slot: 'api-refactor',
    title: 'API v2',
    decisions: ['Keep REST over GraphQL'],
    artifacts: [{ name: 'routes.js', language: 'js', content: 'app.get("/v1")' }],
    messages: [{ role: 'user', content: 'Design v2 routes' }]
  });

  const v2 = Core.mergeHandoffPayload(v1, {
    sourcePlatform: 'gemini',
    decisions: ['Add cursor pagination'],
    artifacts: [{ name: 'routes.js', language: 'js', content: 'app.get("/v2")' }],
    messages: [{ role: 'assistant', content: 'Updated routes to v2 with cursor.' }]
  });

  assert.equal(v2.revision, 2);
  assert.deepEqual(v2.handoffChain, ['claude', 'gemini']);
  assert.equal(v2.messageCount, 2);
  assert.equal(v2.artifacts.length, 1);
  assert.equal(v2.artifacts[0].content, 'app.get("/v2")');
  assert.equal(v2.decisions.length, 2);
});

test('buildContinuationPrompt respects maxTurns slicing and unanswered user turn', () => {
  const payload = Core.createHandoffPayload({
    sourcePlatform: 'gemini',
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

test('formatGrabConfirmation guides user to say switchconvo continue on target AI', () => {
  const payload = Core.createHandoffPayload({
    sourcePlatform: 'claude',
    messages: [{ role: 'user', content: 'Hi' }]
  });
  const msg = Core.formatGrabConfirmation(payload);
  assert.match(msg, /Grabbed 1 message from Claude/);
  assert.match(msg, /To continue in Gemini.*say: "switchconvo continue"/);
});

test('mergeHandoffPayload deduplicates overlapping turns during multi-hop append', () => {
  const v1 = Core.createHandoffPayload({
    sourcePlatform: 'claude',
    slot: 'dedup-test',
    messages: [
      { role: 'user', content: 'Turn 1' },
      { role: 'assistant', content: 'Turn 2' },
      { role: 'user', content: 'Turn 3' }
    ]
  });

  const v2 = Core.mergeHandoffPayload(v1, {
    sourcePlatform: 'gemini',
    messages: [
      { role: 'assistant', content: 'Turn 2' },
      { role: 'user', content: 'Turn 3' },
      { role: 'assistant', content: 'Turn 4' }
    ]
  });

  assert.equal(v2.messageCount, 4);
  assert.deepEqual(
    v2.messages.map((m) => m.content),
    ['Turn 1', 'Turn 2', 'Turn 3', 'Turn 4']
  );
});

test('buildContinuationPrompt respects maxTokens budget and includeArtifacts flag', () => {
  const payload = Core.createHandoffPayload({
    sourcePlatform: 'opencode',
    slot: 'budget-test',
    currentState: 'Refactoring auth middleware.',
    artifacts: [{ name: 'auth.js', language: 'js', content: 'export const X = 1;\n'.repeat(40) }],
    messages: Array.from({ length: 12 }, (_, idx) => ({
      role: idx % 2 === 0 ? 'user' : 'assistant',
      content: `Message ${idx + 1}: ` + 'x'.repeat(240)
    }))
  });

  const budgeted = Core.buildContinuationPrompt(payload, {
    targetPlatform: 'claude',
    maxTokens: 320,
    includeArtifacts: false
  });
  assert.doesNotMatch(budgeted, /BEGIN PINNED ARTIFACTS/);
  assert.match(budgeted, /earlier turn\(s\) omitted to fit token budget/);
  assert.match(budgeted, /Message 12:/);
  assert.doesNotMatch(budgeted, /Message 1:/);
  assert.match(budgeted, /Source: OpenCode -> Target: Claude/);
});
