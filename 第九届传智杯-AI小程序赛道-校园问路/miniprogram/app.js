const config = require('./config.js');

App({
  globalData: { pendingQuestion: '', aiConsent: false },
  onLaunch() {
    if (config.useCloudAI && config.cloudEnvId && wx.cloud) {
      wx.cloud.init({ env: config.cloudEnvId, traceUser: true });
    }
  }
});
