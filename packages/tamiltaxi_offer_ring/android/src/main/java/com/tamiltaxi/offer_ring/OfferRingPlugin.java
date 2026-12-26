package com.tamiltaxi.offer_ring;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.util.Log;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import io.flutter.embedding.engine.plugins.FlutterPlugin;
import io.flutter.plugin.common.MethodCall;
import io.flutter.plugin.common.MethodChannel;

/**
 * Rings for a new request on the alarm volume, so it is heard with the phone on silent or vibrate. The app and the
 * push handler run in separate Flutter engines of one process: the player is static, so they share a single ring.
 * Channel calls and the timer all run on the main thread.
 */
public class OfferRingPlugin implements FlutterPlugin, MethodChannel.MethodCallHandler {
  private static final long MAX_RING_MS = 120_000;
  /** A push can arrive just after the driver answered: it must not start the ring again. */
  private static final long PUSH_IGNORED_AFTER_STOP_MS = 5_000;
  private static final float LOW_VOLUME = 0.3f;
  /** In a phone call the ring would be in the driver's ear. */
  private static final float IN_CALL_VOLUME = 0.1f;

  private static final Handler main = new Handler(Looper.getMainLooper());
  private static final Runnable timeUp = OfferRingPlugin::release;
  @Nullable private static MediaPlayer player;
  /** The app itself (not only the push handler) runs in this process. */
  private static boolean appRunning;
  private static long stoppedAt = -PUSH_IGNORED_AFTER_STOP_MS;

  private Context context;
  private MethodChannel methods;

  @Override
  public void onAttachedToEngine(@NonNull FlutterPluginBinding binding) {
    context = binding.getApplicationContext();
    methods = new MethodChannel(binding.getBinaryMessenger(), "tamiltaxi/offer_ring");
    methods.setMethodCallHandler(this);
  }

  @Override
  public void onDetachedFromEngine(@NonNull FlutterPluginBinding binding) {
    methods.setMethodCallHandler(null);
  }

  @Override
  public void onMethodCall(@NonNull MethodCall call, @NonNull MethodChannel.Result result) {
    switch (call.method) {
      case "start":
        appRunning = true;
        ring(((Number) call.arguments).longValue());
        result.success(null);
        break;
      case "startFromPush":
        if (SystemClock.elapsedRealtime() - stoppedAt >= PUSH_IGNORED_AFTER_STOP_MS) {
          ring(((Number) call.arguments).longValue());
        }
        // Whether the handler must keep the process alive while it rings.
        result.success(!appRunning && player != null);
        break;
      case "stop":
        appRunning = true;
        stoppedAt = SystemClock.elapsedRealtime();
        release();
        result.success(null);
        break;
      case "setLow":
        if (player != null) setVolume(Boolean.TRUE.equals(call.arguments));
        result.success(null);
        break;
      default:
        result.notImplemented();
    }
  }

  /** Starts ringing, or keeps the current ring going, for [ms] from now. */
  private void ring(long ms) {
    main.removeCallbacks(timeUp);
    main.postDelayed(timeUp, Math.min(ms, MAX_RING_MS));
    if (player != null) return;
    MediaPlayer p = new MediaPlayer();
    try {
      p.setAudioAttributes(new AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_ALARM)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
          .build());
      p.setWakeMode(context, PowerManager.PARTIAL_WAKE_LOCK);
      p.setDataSource(context, Uri.parse("android.resource://" + context.getPackageName() + "/" + R.raw.tt_offer_ring));
      p.setLooping(true);
      p.prepare();
      player = p;
      setVolume(false);
      p.start();
    } catch (Exception e) {
      Log.w("OfferRing", "Can't ring", e);
      p.release();
      player = null;
    }
  }

  private void setVolume(boolean low) {
    AudioManager audio = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
    int mode = audio.getMode();
    float volume = 1f;
    if (mode == AudioManager.MODE_IN_CALL || mode == AudioManager.MODE_IN_COMMUNICATION) {
      volume = IN_CALL_VOLUME;
    } else if (low && audio.getStreamVolume(AudioManager.STREAM_MUSIC) > 0) {
      // The voice plays on the media volume: with that at zero nothing is spoken, so the ring stays loud.
      volume = LOW_VOLUME;
    }
    player.setVolume(volume, volume);
  }

  private static void release() {
    main.removeCallbacks(timeUp);
    if (player == null) return;
    player.release();
    player = null;
  }
}
