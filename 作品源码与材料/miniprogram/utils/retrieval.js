// 轻量离线检索：按标题与关键词优先、摘要与正文补充排序；没有可靠匹配就拒答。
// miniprogram 与云函数各有一份，修改后运行 node tools/sync-knowledge.mjs 同步。
const fillers = /请问|请教|我想知道|我想|我要|我需要|怎么|如何|可以|能不能|是否|哪里|在哪儿|在哪里|什么|一下|一下子|谢谢|麻烦|请帮我|帮我|有关|关于|的|了|呢|啊|吗|呀/g;
const generic = new Set(['校园', '学校', '服务', '资料', '流程', '信息', '事情', '学生', '查询', '问题', '需要', '请问']);

function normalize(value) {
  return String(value || '').toLowerCase().replace(fillers, '').replace(/[^\p{L}\p{N}]/gu, '');
}
function grams(value) {
  const clean = normalize(value);
  const result = new Set();
  for (let length = 2; length <= 3; length++) {
    for (let i = 0; i + length <= clean.length; i++) {
      const part = clean.slice(i, i + length);
      if (!generic.has(part)) result.add(part);
    }
  }
  return [...result];
}
function scoreDoc(question, doc) {
  const q = normalize(question);
  if (q.length < 2) return 0;
  const title = normalize(doc.title);
  const keywords = normalize((doc.keywords || []).join(' '));
  const summary = normalize(doc.summary);
  const body = normalize(doc.body);
  let score = title.includes(q) ? 12 : 0;
  for (const token of grams(q)) {
    if (title.includes(token)) score += token.length === 3 ? 7 : 5;
    if (keywords.includes(token)) score += token.length === 3 ? 6 : 4;
    if (summary.includes(token)) score += 1.5;
    if (body.includes(token)) score += 0.3;
  }
  return score;
}
function search(question, docs) {
  if (!Array.isArray(docs)) return [];
  return docs.map(doc => ({ doc, score: scoreDoc(question, doc) }))
    .filter(hit => hit.score >= 5)
    .sort((a, b) => b.score - a.score || a.doc.title.localeCompare(b.doc.title));
}
function makeExtractiveAnswer(question, docs) {
  const hits = search(question, docs);
  if (!hits.length) {
    return { matched: false, answer: '目前的示例知识库没有与这个问题可靠匹配的资料。请换一个具体问题，或查询学校官方渠道；我不会猜测答案。', references: [] };
  }
  const selected = hits[0].doc;
  const references = hits.slice(0, 2).map(hit => ({ id: hit.doc.id, title: hit.doc.title, category: hit.doc.category }));
  const asksExact = /几点|什么时候|何时|截止|具体时间|收费|多少钱|费用|确切地址|具体位置|电话|联系方式|几号|多少天/.test(question);
  const caveat = asksExact ? '示例资料不能提供可核验的具体时间、金额或地点，请向学校官方确认。\n\n' : '';
  const excerpt = String(selected.body).split('\n').slice(0, 2).join('\n');
  return {
    matched: true,
    answer: caveat + '据「' + selected.title + '」示例资料：\n' + excerpt + '\n\n这是虚构校园的演示指引，不能代替真实办事规则。',
    references
  };
}
module.exports = { normalize, search, makeExtractiveAnswer };
