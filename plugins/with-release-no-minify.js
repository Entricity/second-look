// Release builds skip R8 code shrinking. With R8 on, the release APK crashed at launch: R8 removed the constructor of
// WorkManager's Room database (WorkManager runs the background watchlist checks). Without R8 the release build runs
// the same code as the tested debug build; the APK is a few MB larger.
const { withGradleProperties } = require('expo/config-plugins')

const PROPERTIES = {
  'android.enableMinifyInReleaseBuilds': 'false',
  'android.enableShrinkResourcesInReleaseBuilds': 'false',
}

module.exports = (config) =>
  withGradleProperties(config, (cfg) => {
    for (const [key, value] of Object.entries(PROPERTIES)) {
      const existing = cfg.modResults.find((item) => item.type === 'property' && item.key === key)
      if (existing) existing.value = value
      else cfg.modResults.push({ type: 'property', key, value })
    }
    return cfg
  })
