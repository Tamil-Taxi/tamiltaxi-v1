import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

/// The loud ring for a new request: loops on the alarm volume, so it is heard with the phone on silent or vibrate.
/// Android only. Never throws: a request must still show when it can't ring.
abstract final class OfferRing {
  static const _methods = MethodChannel('tamiltaxi/offer_ring');

  /// Rings until [stop], for [timeout] at most. Already ringing: carries on, for [timeout] from now.
  static Future<void> start(Duration timeout) => _call('start', timeout.inMilliseconds);

  /// From the push handler, which may run without the app. Ignored just after [stop] (a late push). True when only the
  /// handler keeps the process alive, so it must not finish before the ring does.
  static Future<bool> startFromPush(Duration timeout) async =>
      await _call('startFromPush', timeout.inMilliseconds) == true;

  /// Called by the app only (answered, closed, or the app just opened).
  static Future<void> stop() => _call('stop');

  /// Low while the request is read aloud.
  static Future<void> setLow(bool low) => _call('setLow', low);

  static Future<Object?> _call(String method, [Object? argument]) async {
    if (defaultTargetPlatform != TargetPlatform.android) return null;
    try {
      return await _methods.invokeMethod<Object>(method, argument);
    } catch (e) {
      debugPrint('Offer ring: $e');
      return null;
    }
  }
}
