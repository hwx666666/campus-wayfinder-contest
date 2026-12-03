const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const docs = require('../miniprogram/data/knowledge.js');
const { search, makeExtractiveAnswer } = require('../miniprogram/utils/retrieval.js');
const cloud = require('../cloudfunctions/ask/index.js');
const root = resolve(__dirname, '..');

test('示例知识库结构完整、ID 唯一，且两端资料一致', () => {
  assert.equal(new Set(docs.map(doc => doc.id)).size, docs.length);
  for (const doc of docs) {
    for (const field of ['id', 'title', 'category', 'summary', 'body', 'updated']) assert.ok(doc[field], field);
    assert.ok(doc.body.includes('演示') || doc.body.includes('示例'));
  }
  for (const [left, right] of [
    ['miniprogram/data/knowledge.js', 'cloudfunctions/ask/knowledge.js'],
    ['miniprogram/utils/retrieval.js', 'cloudfunctions/ask/retrieval.js']
  ]) assert.equal(readFileSync(resolve(root, left), 'utf8'), readFileSync(resolve(root, right), 'utf8'));
});

test('检索找对校园卡与图书借阅主题', () => {
  assert.equal(search('校园卡丢了怎么挂失', docs)[0].doc.id, 'card-lost');
  assert.equal(search('图书馆借书如何续借', docs)[0].doc.id, 'library-loan');
  assert.equal(search('我要预约实验室', docs)[0].doc.id, 'lab-booking');
});

test('本地回答具备引用与明确演示声明', () => {
  const result = makeExtractiveAnswer('自习座位怎么预约', docs);
  assert.equal(result.matched, true);
  assert.equal(result.references[0].id, 'study-seat');
  assert.match(result.answer, /虚构校园|演示/);
});

test('没有资料时拒答；具体时间不能凭空编造', () => {
  const noHit = makeExtractiveAnswer('现在天气怎么样', docs);
  assert.equal(noHit.matched, false);
  assert.deepEqual(noHit.references, []);
  const exact = makeExtractiveAnswer('图书馆几点开门', docs);
  assert.match(exact.answer, /不能提供可核验的具体时间/);
  assert.doesNotMatch(exact.answer, /8[:：]00/);
});

test('云函数对非法输入安全拒答，对未配置模型使用摘录', async () => {
  const old = ['AI_API_KEY', 'AI_API_URL', 'AI_MODEL'].map(k => process.env[k]);
  for (const key of ['AI_API_KEY', 'AI_API_URL', 'AI_MODEL']) delete process.env[key];
  try {
    const invalid = await cloud.main({ question: 'x'.repeat(201) });
    assert.equal(invalid.references.length, 0);
    const unknown = await cloud.main({ question: '火星飞船票价是多少' });
    assert.equal(unknown.matched, false);
    const good = await cloud.main({ question: '校园卡挂失' });
    assert.equal(good.mode, 'extractive');
    assert.equal(good.references[0].id, 'card-lost');
    assert.match(good.warning, /尚未配置/);
  } finally {
    ['AI_API_KEY', 'AI_API_URL', 'AI_MODEL'].forEach((k, i) => { if (old[i] === undefined) delete process.env[k]; else process.env[k] = old[i]; });
  }
});

test('模型接口拒绝明文 HTTP 和携带 URL 凭证', async () => {
  const hits = search('图书借阅', docs);
  await assert.rejects(cloud._test.callModel('图书借阅', hits, { AI_API_URL: 'http://example.com', AI_API_KEY: 'test', AI_MODEL: 'test' }), /HTTPS/);
  await assert.rejects(cloud._test.callModel('图书借阅', hits, { AI_API_URL: 'https://user:pass@example.com', AI_API_KEY: 'test', AI_MODEL: 'test' }), /HTTPS/);
});

test('云函数限频：窗口内超过 30 次后回退摘录', async () => {
  const saved = ['AI_API_KEY', 'AI_API_URL', 'AI_MODEL'].map(k => process.env[k]);
  process.env.AI_API_URL = 'https://example.invalid/v1/chat/completions';
  process.env.AI_API_KEY = 'test-key';
  process.env.AI_MODEL = 'test-model';
  try {
    let limited = null;
    for (let i = 0; i < 31 && !limited; i++) {
      const result = await cloud.main({ question: '图书借阅怎么办理' });
      if (result.warning && result.warning.includes('频繁')) limited = result;
      else assert.equal(result.mode, 'extractive', '未接通真实模型时应为摘录模式');
    }
    assert.ok(limited, '第 31 次调用应触发限频提示');
    assert.equal(limited.references[0].id, 'library-loan');
  } finally {
    ['AI_API_KEY', 'AI_API_URL', 'AI_MODEL'].forEach((k, i) => { if (saved[i] === undefined) delete process.env[k]; else process.env[k] = saved[i]; });
  }
});
