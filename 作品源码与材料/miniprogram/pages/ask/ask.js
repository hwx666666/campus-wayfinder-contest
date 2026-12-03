const docs = require('../../data/knowledge.js');
const { makeExtractiveAnswer } = require('../../utils/retrieval.js');
const config = require('../../config.js');

Page({
  data: {
    question: '', busy: false, messages: [],
    modeText: config.useCloudAI && config.cloudEnvId ? '云端 AI · 有据回答' : '本地知识检索 · AI 未配置',
    scrollIntoView: '', suggestions: docs.slice(0, 3).map(doc => doc.title)
  },
  nextId: 0,
  onShow() {
    const app = getApp();
    if (app.globalData.pendingQuestion) {
      const question = app.globalData.pendingQuestion;
      app.globalData.pendingQuestion = '';
      this.setData({ question });
      this.send();
    }
  },
  onInput(event) { this.setData({ question: event.detail.value }); },
  pickSuggestion(event) {
    this.setData({ question: event.currentTarget.dataset.question });
    this.send();
  },
  openReference(event) {
    wx.navigateTo({ url: '/pages/article/article?id=' + encodeURIComponent(event.currentTarget.dataset.id) });
  },
  localAnswer(question, warning) {
    const result = makeExtractiveAnswer(question, docs);
    return { ...result, mode: 'extractive', warning: warning || '' };
  },
  async send() {
    if (this.data.busy) return;
    const question = String(this.data.question || '').trim();
    if (!question) { wx.showToast({ title: '先输入问题', icon: 'none' }); return; }
    if (question.length > 200) { wx.showToast({ title: '问题最多 200 字', icon: 'none' }); return; }

    this.nextId += 1;
    const userMessage = { id: 'u' + this.nextId, role: 'user', answer: question, references: [] };
    this.setData({ messages: [...this.data.messages, userMessage], question: '', busy: true });
    let result;
    if (config.useCloudAI && config.cloudEnvId && wx.cloud) {
      const app = getApp();
      let consent = app.globalData.aiConsent;
      if (!consent) {
        consent = await new Promise(resolve => wx.showModal({
          title: '使用云端 AI',
          content: '问题将发送到云函数及配置的大模型服务商。请勿输入个人敏感信息。是否继续？',
          confirmText: '继续提问', cancelText: '仅本地',
          success: response => resolve(response.confirm), fail: () => resolve(false)
        }));
        if (consent) app.globalData.aiConsent = true;
      }
      if (!consent) {
        result = this.localAnswer(question, '已按你的选择使用本地知识检索。');
      } else {
        try {
          const response = await wx.cloud.callFunction({ name: 'ask', data: { question } });
          result = response.result;
          if (!result || typeof result.answer !== 'string' || !Array.isArray(result.references)) {
            throw new Error('invalid response');
          }
        } catch (error) {
          result = this.localAnswer(question, '云端暂不可用，已切换本地知识检索。');
        }
      }
    } else {
      result = this.localAnswer(question);
    }
    this.nextId += 1;
    const botMessage = {
      id: 'a' + this.nextId, role: 'assistant', answer: result.answer,
      references: result.references, warning: result.warning || '',
      modeLabel: result.mode === 'ai' ? 'AI 依据资料回答（需自行核对）' : '知识库摘录',
      modeText: result.mode === 'ai' ? '云端 AI · 有据回答' : '本地知识检索 · AI 未配置或不可用'
    };
    this.setData({ messages: [...this.data.messages, botMessage], busy: false, modeText: botMessage.modeText, scrollIntoView: 'tail' });
    wx.pageScrollTo({ scrollTop: 99999, duration: 260 });
  },
  onShareAppMessage() { return { title: '校园问路｜示例校园知识库', path: '/pages/home/home' }; }
});
