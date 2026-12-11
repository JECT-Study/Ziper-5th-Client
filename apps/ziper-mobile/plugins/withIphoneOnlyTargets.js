// app.json 의 ios.supportsTablet: false 는 앱 타깃에만 적용된다. expo-sharing 은 공유 확장을 늘 iPad 지원("1,2")으로
// 만들어서, 앱과 어긋나지 않게 모든 타깃을 iPhone 전용으로 맞춘다.
// 나중에 등록한 mod 가 먼저 실행되므로 plugins 목록에서 expo-sharing 보다 앞에 둬야 한다.
const { withXcodeProject } = require('expo/config-plugins');

module.exports = function withIphoneOnlyTargets(config) {
  return withXcodeProject(config, (cfg) => {
    const configurations = cfg.modResults.pbxXCBuildConfigurationSection();
    for (const { buildSettings } of Object.values(configurations)) {
      if (buildSettings?.TARGETED_DEVICE_FAMILY) buildSettings.TARGETED_DEVICE_FAMILY = '"1"';
    }
    return cfg;
  });
};
