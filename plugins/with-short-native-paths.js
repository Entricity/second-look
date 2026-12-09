// Windows caps paths at 260 characters, and CMake names its object files after the full source path,
// so React Native's C++ libraries overflow it. Two fixes, applied to every module from settings.gradle
// (so they run before each module is configured):
// 1. a short native build folder: <project>/.c/<8-char id>;
// 2. CMAKE_OBJECT_PATH_MAX=240, so CMake swaps the long middle of an object path for a hash. CMake does
//    this by itself when targeting Windows, but not when targeting Android from a Windows machine.
const { withSettingsGradle } = require('expo/config-plugins')

const MARKER = '// second-look: short native build folders'

const SNIPPET = `
${MARKER}
gradle.beforeProject { sub ->
  def shortCxx = { ->
    try {
      def ext = sub.extensions.findByName('android')
      if (ext != null && ext.externalNativeBuild != null) {
        ext.externalNativeBuild.cmake.buildStagingDirectory =
          new File(sub.rootDir.parentFile, ".c/" + Integer.toHexString(sub.path.hashCode()))
        ext.defaultConfig.externalNativeBuild.cmake.arguments("-DCMAKE_OBJECT_PATH_MAX=240")
      }
    } catch (Exception e) {
      sub.logger.warn("second-look: could not shorten the native build folder for \${sub.path}: \${e.message}")
    }
  }
  sub.plugins.withId('com.android.library') { shortCxx() }
  sub.plugins.withId('com.android.application') { shortCxx() }
}
`

module.exports = function withShortNativePaths(config) {
  return withSettingsGradle(config, (cfg) => {
    if (cfg.modResults.language === 'groovy' && !cfg.modResults.contents.includes(MARKER)) {
      cfg.modResults.contents += SNIPPET
    }
    return cfg
  })
}
