const test = require('node:test');
const assert = require('node:assert/strict');
const { executeTool } = require('../server/mcp-tools');
const { SlotStore } = require('../server/store');

test('MCP tools reject invalid argument types, invalid mode/ttl_hours, and negative limits', async () => {
  const store = new SlotStore();

  // 1. Non-array messages
  const badMessages = await executeTool(store, 'u1', 'grab_conversation', {
    source_ai: 'claude',
    messages: 'not-an-array'
  });
  assert.equal(badMessages.isError, true);
  assert.match(badMessages.content[0].text, /messages.*array/i);

  // 2. Invalid mode
  const badMode = await executeTool(store, 'u1', 'grab_conversation', {
    source_ai: 'claude',
    mode: 'replace-all',
    messages: [{ role: 'user', content: 'hi' }]
  });
  assert.equal(badMode.isError, true);
  assert.match(badMode.content[0].text, /mode/i);

  // 3. Non-positive ttl_hours
  const badTtl = await executeTool(store, 'u1', 'grab_conversation', {
    source_ai: 'claude',
    ttl_hours: -5,
    messages: [{ role: 'user', content: 'hi' }]
  });
  assert.equal(badTtl.isError, true);
  assert.match(badTtl.content[0].text, /ttl_hours/i);

  // 4. Invalid max_turns and max_tokens on continue_conversation
  const badMaxTurns = await executeTool(store, 'u1', 'continue_conversation', {
    target_ai: 'gemini',
    max_turns: 0
  });
  assert.equal(badMaxTurns.isError, true);
  assert.match(badMaxTurns.content[0].text, /max_turns/i);

  const badMaxTokens = await executeTool(store, 'u1', 'continue_conversation', {
    target_ai: 'gemini',
    max_tokens: 'abc'
  });
  assert.equal(badMaxTokens.isError, true);
  assert.match(badMaxTokens.content[0].text, /max_tokens/i);
});

test('continue_conversation returns clear guidance when artifact-only slot is requested with include_artifacts: false', async () => {
  const store = new SlotStore();
  await executeTool(store, 'u1', 'grab_conversation', {
    source_ai: 'claude',
    slot: 'art-only',
    messages: [],
    artifacts: [{ name: 'schema.sql', language: 'sql', content: 'CREATE TABLE t (id INT);' }]
  });

  const res = await executeTool(store, 'u1', 'continue_conversation', {
    target_ai: 'gemini',
    slot: 'art-only',
    include_artifacts: false
  });
  assert.equal(res.isError, true);
  assert.match(res.content[0].text, /include_artifacts: true/i);
});
