// app.json holds the settings. This adds the one that differs between a website build and everything else.
module.exports = ({ config }) =>
  process.env.WEB_BASE ? { ...config, experiments: { ...config.experiments, baseUrl: process.env.WEB_BASE } } : config;
