const docs = require('../../data/knowledge.js');

Page({
  data: { categories: [], featured: [], prompts: [] },
  onLoad() {
    const categories = [...new Set(docs.map(doc => doc.category))].map(name => ({
      name,
      count: docs.filter(doc => doc.category === name).length
    }));
    this.setData({
      categories,
      featured: docs.slice(0, 3),
      prompts: docs.slice(0, 2).map(doc => doc.title)
    });
  },
  openAsk() { wx.switchTab({ url: '/pages/ask/ask' }); },
  openLibrary() { wx.navigateTo({ url: '/pages/library/library' }); },
  openCategory(event) {
    wx.navigateTo({ url: '/pages/library/library?category=' + encodeURIComponent(event.currentTarget.dataset.category) });
  },
  openArticle(event) {
    wx.navigateTo({ url: '/pages/article/article?id=' + encodeURIComponent(event.currentTarget.dataset.id) });
  },
  quickAsk(event) {
    getApp().globalData.pendingQuestion = event.currentTarget.dataset.question;
    wx.switchTab({ url: '/pages/ask/ask' });
  },
  onShareAppMessage() { return { title: '校园问路｜示例校园知识库', path: '/pages/home/home' }; }
});
