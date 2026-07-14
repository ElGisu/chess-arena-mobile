package com.chessarena

import android.media.AudioAttributes
import android.media.SoundPool
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class ChessSoundModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private val soundPool: SoundPool
  private val soundIds = mutableMapOf<String, Int>()
  private val loadedSoundIds = mutableSetOf<Int>()
  private val lastPlayedAt = mutableMapOf<String, Long>()

  init {
    val audioAttributes =
      AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_GAME)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()

    soundPool =
      SoundPool.Builder()
        .setAudioAttributes(audioAttributes)
        .setMaxStreams(2)
        .build()

    soundPool.setOnLoadCompleteListener { _, sampleId, status ->
      if (status == 0) {
        loadedSoundIds.add(sampleId)
      }
    }

    soundIds["move"] = soundPool.load(reactContext, R.raw.move, 1)
    soundIds["capture"] = soundPool.load(reactContext, R.raw.capture, 1)
    soundIds["check"] = soundPool.load(reactContext, R.raw.check, 1)
  }

  override fun getName(): String = "ChessSound"

  @ReactMethod
  fun play(name: String) {
    val soundId = soundIds[name] ?: return
    if (!loadedSoundIds.contains(soundId)) {
      return
    }

    val now = System.currentTimeMillis()
    val previous = lastPlayedAt[name] ?: 0L

    if (now - previous < 430L) {
      return
    }

    lastPlayedAt[name] = now
    val volume = if (name == "check") 0.84f else 0.9f
    soundPool.play(soundId, volume, volume, 1, 0, 1f)
  }

  override fun invalidate() {
    soundPool.release()
    super.invalidate()
  }
}
