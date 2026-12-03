const docs = require('../../data/knowledge.js');
const { search } = require('../../utils/retrieval.js');

Page({
  data: { categories: [], activeCategory: '全部', query: '', visibleDocs: docs },
  onLoad(options) {
    const categories = ['全部', ...new Set(docs.map(doc => doc.category))];
    const requested = options.category ? decodeURIComponent(options.category) : '全部';
    const activeCategory = categories.includes(requested) ? requested : '全部';
    this.setData({ categories, activeCategory });
    this.refresh();
  },
  onInput(event) { this.setData({ query: event.detail.value }); this.refresh(); },
  selectCategory(event) {
    this.setData({ activeCategory: event.currentTarget.dataset.category });
    this.refresh();
  },
  refresh() {
    const subset = this.data.activeCategory === '全部' ? docs : docs.filter(doc => doc.category === this.data.activeCategory);
    const query = this.data.query.trim();
    const visibleDocs = query ? search(query, subset).map(hit => hit.doc) : subset;
    this.setData({ visibleDocs });
  },
  openArticle(event) {
    wx.navigateTo({ url: '/pages/article/article?id=' + encodeURIComponent(event.currentTarget.dataset.id) });
  },
  openAsk() { wx.switchTab({ url: '/pages/ask/ask' }); }
});
