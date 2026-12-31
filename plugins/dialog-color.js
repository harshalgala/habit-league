// Android draws dialog buttons in the theme's accent colour, which is teal unless it is set.
const { AndroidConfig, withAndroidColors, withAndroidColorsNight, withAndroidStyles } = require('expo/config-plugins');

const NAME = 'dialog_accent';
const set = (value) => (config) => {
  config.modResults = AndroidConfig.Colors.assignColorValue(config.modResults, { name: NAME, value });
  return config;
};

module.exports = (config) => {
  config = withAndroidColors(config, set('#2743D9'));
  config = withAndroidColorsNight(config, set('#93A6FF'));
  return withAndroidStyles(config, (c) => {
    c.modResults = AndroidConfig.Styles.assignStylesValue(c.modResults, {
      add: true,
      parent: AndroidConfig.Styles.getAppThemeGroup(),
      name: 'colorAccent',
      value: `@color/${NAME}`,
    });
    return c;
  });
};
