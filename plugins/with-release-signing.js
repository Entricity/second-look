// Signs release builds with your own upload key instead of the shared debug key.
// The key never lives in this repo: point these environment variables at it when you build.
//   SECOND_LOOK_KEYSTORE           absolute path to the .jks file
//   SECOND_LOOK_KEYSTORE_PASSWORD  store password
//   SECOND_LOOK_KEY_ALIAS          key alias
//   SECOND_LOOK_KEY_PASSWORD       key password (defaults to the store password)
// If they are not set, release builds fall back to the debug key, as the template does.
const { withAppBuildGradle } = require('expo/config-plugins')

const MARKER = '// second-look: release signing from environment'

const SIGNING_CONFIG = `
        release {
            ${MARKER}
            def ksPath = System.getenv('SECOND_LOOK_KEYSTORE')
            if (ksPath) {
                storeFile file(ksPath)
                storePassword System.getenv('SECOND_LOOK_KEYSTORE_PASSWORD')
                keyAlias System.getenv('SECOND_LOOK_KEY_ALIAS')
                keyPassword System.getenv('SECOND_LOOK_KEY_PASSWORD') ?: System.getenv('SECOND_LOOK_KEYSTORE_PASSWORD')
            }
        }`

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let src = cfg.modResults.contents
    if (cfg.modResults.language !== 'groovy' || src.includes(MARKER)) return cfg

    // 1. Add a release signing config next to the debug one.
    const debugBlock = /(signingConfigs\s*\{\s*debug\s*\{[^}]*\})/
    if (!debugBlock.test(src)) throw new Error('with-release-signing: signingConfigs.debug not found in app/build.gradle')
    src = src.replace(debugBlock, `$1${SIGNING_CONFIG}`)

    // 2. Use it for release builds when the keystore variable is set.
    const releaseUsesDebug = /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/
    if (!releaseUsesDebug.test(src)) throw new Error('with-release-signing: release signingConfig line not found')
    src = src.replace(
      releaseUsesDebug,
      `$1signingConfig System.getenv('SECOND_LOOK_KEYSTORE') ? signingConfigs.release : signingConfigs.debug`,
    )

    cfg.modResults.contents = src
    return cfg
  })
}
