const docs = require('../../data/knowledge.js');

Page({
  data: { doc: null },
  onLoad(options) {
    const id = options.id ? decodeURIComponent(options.id) : '';
    const doc = docs.find(item => item.id === id) || null;
    this.setData({ doc });
    if (doc) wx.setNavigationBarTitle({ title: doc.title });
  },
  askFromArticle() {
    if (!this.data.doc) return;
    getApp().globalData.pendingQuestion = this.data.doc.title;
    wx.switchTab({ url: '/pages/ask/ask' });
  },
  onShareAppMessage() {
    const doc = this.data.doc;
    return { title: doc ? doc.title + '｜校园问路示例' : '校园问路', path: doc ? '/pages/article/article?id=' + encodeURIComponent(doc.id) : '/pages/home/home' };
  }
});
