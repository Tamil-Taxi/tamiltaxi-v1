import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:package_info_plus/package_info_plus.dart';

import '../providers.dart';
import 'push.dart' show PushApp;

/// `GET /v1/app-config`: public settings both apps read at start-up.
@immutable
class AppConfig {
  const AppConfig({
    required this.supportPhone,
    this.scheduledDispatchLeadMin = defaultDispatchLeadMin,
    this.passengerRelease = AppRelease.none,
    this.driverRelease = AppRelease.none,
  });

  /// The support line (calls and WhatsApp). Empty when none is set up: the apps then offer no call.
  final String supportPhone;

  /// Minutes before its pickup time that a trip booked for later starts looking for a driver.
  final int scheduledDispatchLeadMin;

  /// Each app's minimum version and store link (`apps.passenger` / `apps.driver`; none from older servers).
  final AppRelease passengerRelease;
  final AppRelease driverRelease;

  AppRelease releaseOf(PushApp app) => switch (app) {
        PushApp.passenger => passengerRelease,
        PushApp.driver => driverRelease,
        PushApp.team || PushApp.operator => AppRelease.none,
      };

  /// The API's default lead, for servers that don't send it.
  static const defaultDispatchLeadMin = 30;

  /// A real support number is set up (not empty).
  bool get hasSupportPhone => supportPhone.replaceAll(RegExp(r'[^0-9]'), '').length >= 8;

  /// Used before the API answers and while it can't be reached: no support number (none is made up).
  static const fallback = AppConfig(supportPhone: '');

  /// Mock mode (seed data, Design gallery): a sample support number.
  static const demo = AppConfig(supportPhone: '+91 422 000 0000');

  factory AppConfig.fromJson(Map<String, dynamic> j) {
    final lead = j['scheduledDispatchLeadMin'];
    final apps = j['apps'] is Map ? j['apps'] as Map : const {};
    return AppConfig(
      supportPhone: j['supportPhone'] is String ? (j['supportPhone'] as String).trim() : fallback.supportPhone,
      scheduledDispatchLeadMin: lead is num && lead >= 0 ? lead.round() : defaultDispatchLeadMin,
      passengerRelease: AppRelease.fromJson(apps['passenger']),
      driverRelease: AppRelease.fromJson(apps['driver']),
    );
  }
}

/// One app's versions in `GET /app-config` (admin Settings › Apps).
@immutable
class AppRelease {
  const AppRelease({this.minVersion = '', this.storeUrl = ''});

  /// Versions older than this must be updated before the app can be used; '' = no minimum.
  final String minVersion;

  /// Where "Update now" goes (the Google Play listing); '' when the server sends none.
  final String storeUrl;

  static const none = AppRelease();

  factory AppRelease.fromJson(Object? j) {
    if (j is! Map) return none;
    String text(Object? v) => v is String ? v.trim() : '';
    return AppRelease(minVersion: text(j['minVersion']), storeUrl: text(j['storeUrl']));
  }

  /// [installed] is older than [minVersion]. No minimum, or a version either side that can't be read, never blocks.
  bool requiresUpdate(String installed) => (compareVersions(installed, minVersion) ?? 0) < 0;
}

/// Compares dotted versions: -1, 0 or 1 ("0.1.10" is newer than "0.1.9"; a build after + or - is ignored; missing
/// parts count as 0). Null when either isn't a version (empty included).
int? compareVersions(String a, String b) {
  List<int>? parts(String v) {
    final core = v.trim().split(RegExp('[+-]')).first;
    if (core.isEmpty) return null;
    final p = core.split('.').map(int.tryParse).toList();
    return p.contains(null) ? null : p.cast<int>();
  }

  final x = parts(a);
  final y = parts(b);
  if (x == null || y == null) return null;
  for (var i = 0; i < math.max(x.length, y.length); i++) {
    final d = (i < x.length ? x[i] : 0) - (i < y.length ? y[i] : 0);
    if (d != 0) return d.sign;
  }
  return 0;
}

/// This app and the version installed on the phone.
@immutable
class InstalledApp {
  const InstalledApp({required this.app, required this.version, this.packageName = ''});

  final PushApp app;

  /// The build's `versionName` ("0.1.4"), as Google Play lists it.
  final String version;

  /// "com.tamiltaxi.driver"; '' when unknown.
  final String packageName;

  /// Reads the installed build itself, so it can never fall behind `version:` in pubspec.yaml.
  static Future<InstalledApp> load(PushApp app) async {
    final info = await PackageInfo.fromPlatform();
    return InstalledApp(app: app, version: info.version, packageName: info.packageName);
  }
}

/// Live API: this app as installed, set in main with [InstalledApp.load]. Null (mock mode, tests): no update check.
final installedAppProvider = Provider<InstalledApp?>((ref) => null);

/// The release this app must be updated to before it can be used, or null. Decided by the app config read at
/// start-up: while it loads, when the API can't be reached or a version can't be read, nothing is required. A
/// release with no store link gets this app's Google Play listing.
final requiredUpdateProvider = Provider<AppRelease?>((ref) {
  final installed = ref.watch(installedAppProvider);
  if (installed == null) return null;
  final release = ref.watch(appConfigProvider).value?.releaseOf(installed.app);
  if (release == null || !release.requiresUpdate(installed.version)) return null;
  if (release.storeUrl.isNotEmpty || installed.packageName.isEmpty) return release;
  return AppRelease(
    minVersion: release.minVersion,
    storeUrl: 'https://play.google.com/store/apps/details?id=${installed.packageName}',
  );
});

/// `GET /app-config` itself. A failure is not kept: it is fetched again with [backgroundRetry].
final _appConfigFetchProvider = FutureProvider<AppConfig>((ref) async {
  final json = await ref.watch(apiClientProvider).get('/app-config');
  return AppConfig.fromJson((json as Map).cast<String, dynamic>());
}, retry: backgroundRetry);

/// Live API: `GET /app-config`, [AppConfig.fallback] while it can't be reached (the next successful fetch replaces it).
/// Mock: [AppConfig.demo].
final appConfigProvider = FutureProvider<AppConfig>((ref) async {
  if (!ref.watch(isLiveApiProvider)) return AppConfig.demo;
  final fetched = ref.watch(_appConfigFetchProvider);
  if (fetched case AsyncData(:final value)) return value;
  if (fetched.hasError) {
    // Failing (and being fetched again in the background): the fallback until a fetch works.
    debugPrint('App config unavailable: ${fetched.error}');
    return AppConfig.fallback;
  }
  return ref.watch(_appConfigFetchProvider.future);
});

/// Minutes before its time that a trip booked for later starts finding a driver (the API's, else 30).
final dispatchLeadMinProvider = Provider<int>(
  (ref) => ref.watch(appConfigProvider).value?.scheduledDispatchLeadMin ?? AppConfig.defaultDispatchLeadMin,
);
