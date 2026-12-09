package app.secondlook.shareintake

import android.content.Intent
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Receives text from other apps two ways:
//  - the share sheet (ACTION_SEND, text/plain): "Share > Second Look" on a post or link
//  - the text selection menu (ACTION_PROCESS_TEXT): select an address anywhere, tap "Second Look"
class ShareIntakeModule : Module() {
  private var pending: String? = null
  private var consumedInitial = false

  override fun definition() = ModuleDefinition {
    Name("ShareIntake")

    Events("onShare")

    OnNewIntent { intent ->
      textFrom(intent)?.let { text ->
        pending = text
        sendEvent("onShare", mapOf("text" to text))
      }
    }

    // Returns the text the app was opened with (once), or null.
    Function("getInitialShare") {
      val queued = pending
      if (queued != null) {
        pending = null
        return@Function queued
      }
      if (consumedInitial) return@Function null
      consumedInitial = true
      textFrom(appContext.currentActivity?.intent)
    }
  }

  private fun textFrom(intent: Intent?): String? {
    if (intent == null) return null
    return when (intent.action) {
      Intent.ACTION_SEND ->
        if (intent.type?.startsWith("text/") == true) {
          intent.getStringExtra(Intent.EXTRA_TEXT) ?: intent.getStringExtra(Intent.EXTRA_SUBJECT)
        } else {
          null
        }
      Intent.ACTION_PROCESS_TEXT -> intent.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT)?.toString()
      else -> null
    }
  }
}
