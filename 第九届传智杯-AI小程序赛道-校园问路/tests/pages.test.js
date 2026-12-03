const test = require('node:test');
const assert = require('node:assert/strict');

function loadPage(path) {
  let page;
  global.Page = definition => { page = definition; };
  delete require.cache[require.resolve(path)];
  require(path);
  page.data = { ...page.data };
  page.setData = patch => Object.assign(page.data, patch);
  return page;
}

test('小程序页面核心交互：分类、提问、查看来源与拒答', async () => {
  const calls = [];
  global.wx = {
    switchTab: args => calls.push(['switchTab', args.url]),
    navigateTo: args => calls.push(['navigateTo', args.url]),
    showToast: args => calls.push(['toast', args.title]),
    pageScrollTo: () => {}
  };
  global.getApp = () => ({ globalData: { pendingQuestion: '' } });
  try {
    const home = loadPage('../miniprogram/pages/home/home.js');
    home.onLoad();
    assert.ok(home.data.categories.length >= 4);
    home.openCategory({ currentTarget: { dataset: { category: '学习服务' } } });
    assert.match(calls.at(-1)[1], /category=/);

    const library = loadPage('../miniprogram/pages/library/library.js');
    library.onLoad({ category: encodeURIComponent('学习服务') });
    assert.ok(library.data.visibleDocs.every(doc => doc.category === '学习服务'));
    library.onInput({ detail: { value: '座位' } });
    assert.equal(library.data.visibleDocs[0].id, 'study-seat');

    const ask = loadPage('../miniprogram/pages/ask/ask.js');
    ask.setData({ question: '校园卡怎么挂失' });
    await ask.send();
    assert.equal(ask.data.messages.length, 2);
    assert.equal(ask.data.messages[1].references[0].id, 'card-lost');
    assert.equal(ask.data.messages[1].modeLabel, '知识库摘录');
    ask.openReference({ currentTarget: { dataset: { id: 'card-lost' } } });
    assert.match(calls.at(-1)[1], /card-lost/);
    ask.setData({ question: '现在的天气怎么样' });
    await ask.send();
    assert.equal(ask.data.messages[3].references.length, 0);
    assert.match(ask.data.messages[3].answer, /不会猜测答案/);

    const article = loadPage('../miniprogram/pages/article/article.js');
    global.wx.setNavigationBarTitle = args => calls.push(['title', args.title]);
    article.onLoad({ id: 'card-lost' });
    assert.equal(article.data.doc.title, '校园卡遗失与挂失');
  } finally {
    delete global.Page; delete global.wx; delete global.getApp;
  }
});
