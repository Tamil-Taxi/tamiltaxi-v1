import 'package:flutter_overlay_window/flutter_overlay_window.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:permission_handler/permission_handler.dart' as perm;
import 'package:shared_preferences/shared_preferences.dart';

import '../overlay/offer_alerts.dart';
import 'driver_location.dart';

/// Android permissions that ride requests depend on. D-03c asks for all of them before the driver gets past
/// sign-in (live API); one that isn't [isRequired] is let go after [maxTries], as some phones can't turn it on. Home
/// shows a banner for the first missing one (besides location, which has its own
/// [LocationAccess] banner) until it's allowed.
enum AppPermission {
  /// Precise location, "while using the app" (the online foreground service keeps it in the background).
  location,

  /// Requests with the app in the background or closed, and the "You're online" notification.
  notifications,

  /// "Display over other apps": the floating bubble and requests popping up over other apps.
  overlay,

  /// Android 14+ "Full-screen notifications": requests light up a locked phone.
  fullScreen,

  /// No battery limits (battery optimisation off): the phone's battery saver doesn't pause requests and GPS.
  battery;

  /// No rides without it, and every phone can turn it on.
  bool get isRequired => this == location || this == notifications;

  /// Android doesn't say whether a phone can turn the others on: still off after this many tries, it can't.
  static const maxTries = 2;
}

/// Reads and asks for the [AppPermission]s (overridable in tests).
class AppPermissionChecker {
  const AppPermissionChecker();

  static const _locator = DriverLocator();

  /// Whether this phone has the setting at all.
  Future<bool> isAvailable(AppPermission p) async => p != AppPermission.overlay || await OfferAlerts.hasOverlaySetting();

  Future<bool> isGranted(AppPermission p) async {
    try {
      return switch (p) {
        // Unknown (not on this platform): nothing to ask.
        AppPermission.location => !const {
          LocationAccess.denied,
          LocationAccess.deniedForever,
          LocationAccess.approximate,
        }.contains(await _locator.access(service: false)),
        AppPermission.notifications => await perm.Permission.notification.isGranted,
        AppPermission.overlay => await FlutterOverlayWindow.isPermissionGranted(),
        AppPermission.fullScreen => await OfferAlerts.canUseFullScreenIntent(),
        AppPermission.battery => await perm.Permission.ignoreBatteryOptimizations.isGranted,
      };
    } catch (_) {
      return true; // Not on this platform: nothing to ask.
    }
  }

  /// Asks for [p]: the system prompt while Android still shows it, else the matching settings page. [again]: it was
  /// asked before and is still off.
  Future<void> request(AppPermission p, {bool again = false}) async {
    try {
      switch (p) {
        case AppPermission.location:
          final access = await _locator.access(ask: true, service: false);
          // Refused twice, or precise refused: only the app's settings page can allow it now.
          if (access == LocationAccess.deniedForever || access == LocationAccess.approximate) {
            await _locator.openSettings(LocationFix.appSettings);
          }
        case AppPermission.notifications:
          final status = await perm.Permission.notification.request();
          // Refused twice: Android no longer shows the prompt, only the app's settings page can allow it.
          if (status.isPermanentlyDenied) await perm.openAppSettings();
        case AppPermission.overlay:
          await FlutterOverlayWindow.requestPermission();
        case AppPermission.fullScreen:
          await OfferAlerts.openFullScreenIntentSettings();
        case AppPermission.battery:
          final status = await perm.Permission.ignoreBatteryOptimizations.request();
          // Some phones ignore Android's dialog: their own switch is on the app's settings page (Battery).
          if (again && !status.isGranted) await perm.openAppSettings();
      }
    } catch (_) {
      // No settings screen on this platform.
    }
  }
}

final appPermissionCheckerProvider = Provider<AppPermissionChecker>((ref) => const AppPermissionChecker());

/// The missing [AppPermission]s, most important first. Refreshed when Home or D-03c opens and whenever the driver
/// comes back to the app (e.g. from a settings page), so the banner goes away and D-03c ticks once allowed.
class MissingPermissionsController extends Notifier<List<AppPermission>> {
  static const _triedKey = 'tamiltaxi.driver.triedPermissions';

  /// The name of each one asked for, once per try.
  var _tried = <String>[];

  @override
  List<AppPermission> build() => const [];

  int _tries(AppPermission p) => _tried.where((name) => name == p.name).length;

  /// The missing ones that keep D-03c's Continue closed: required, or not yet tried [AppPermission.maxTries] times.
  List<AppPermission> get blocking =>
      [for (final p in state) if (p.isRequired || _tries(p) < AppPermission.maxTries) p];

  /// Only ones that were tried and stayed off keep Continue closed: one more try opens it.
  bool get needsRetry => blocking.isNotEmpty && blocking.every((p) => !p.isRequired && _tries(p) > 0);

  Future<void> refresh() async {
    final checker = ref.read(appPermissionCheckerProvider);
    final missing = [
      for (final p in AppPermission.values)
        if (await checker.isAvailable(p) && !await checker.isGranted(p)) p,
    ];
    try {
      _tried = (await SharedPreferences.getInstance()).getStringList(_triedKey) ?? _tried;
    } catch (_) {
      // No preferences (widget tests): kept for this run only.
    }
    if (ref.mounted) state = missing;
  }

  Future<void> fix(AppPermission p) async {
    final again = _tried.contains(p.name);
    _tried = [..._tried, p.name];
    try {
      await (await SharedPreferences.getInstance()).setStringList(_triedKey, _tried);
    } catch (_) {
      // As in [refresh].
    }
    await ref.read(appPermissionCheckerProvider).request(p, again: again);
    await refresh();
  }
}

/// The [AppPermission]s this phone has.
final availablePermissionsProvider = FutureProvider<List<AppPermission>>((ref) async {
  final checker = ref.watch(appPermissionCheckerProvider);
  return [for (final p in AppPermission.values) if (await checker.isAvailable(p)) p];
});

final missingPermissionsProvider =
    NotifierProvider<MissingPermissionsController, List<AppPermission>>(MissingPermissionsController.new);
