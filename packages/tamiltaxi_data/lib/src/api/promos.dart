import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:latlong2/latlong.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../providers.dart';
import 'api_client.dart';
import 'api_config.dart';

/// A picture the admin put in an app (6j): the rider app's splash and Home banners (`GET /v1/promos`), or a popup in
/// either app (`GET /v1/promos/popups`, `GET /v1/drivers/me/popups`).
@immutable
class Promo {
  const Promo({
    required this.id,
    required this.title,
    required this.imageUrl,
    required this.startsAt,
    this.linkUrl,
    this.buttonLabel,
    this.endsAt,
  });

  final String id;

  /// What the picture says (screen readers).
  final String title;
  final String imageUrl;

  /// Banners: opened in the browser on tap. Null = picture only. Popups: what the button opens.
  final String? linkUrl;

  /// Popups: the button's words, as the admin wrote them.
  final String? buttonLabel;
  final DateTime startsAt;
  final DateTime? endsAt;

  bool isLiveAt(DateTime now) => !startsAt.isAfter(now) && (endsAt == null || endsAt!.isAfter(now));

  /// [baseUrl] is the API's (`…/v1`); the API sends the picture as a path under it.
  static Promo? fromJson(Object? json, {String baseUrl = kApiBaseUrl}) {
    if (json is! Map) return null;
    final id = json['id'];
    final path = json['imagePath'];
    final startsAt = DateTime.tryParse('${json['startsAt']}');
    if (id is! String || path is! String || !path.startsWith('/') || startsAt == null) return null;
    final link = json['linkUrl'];
    return Promo(
      id: id,
      title: json['title'] is String ? json['title'] as String : '',
      imageUrl: '$baseUrl$path',
      linkUrl: link is String && link.startsWith('https://') ? link : null,
      buttonLabel: json['buttonLabel'] is String && (json['buttonLabel'] as String).trim().isNotEmpty
          ? (json['buttonLabel'] as String).trim()
          : null,
      startsAt: startsAt,
      endsAt: json['endsAt'] is String ? DateTime.tryParse(json['endsAt'] as String) : null,
    );
  }
}

/// The splash (live, or starting within 3 days so it can be downloaded early) and the live Home banners, in order.
@immutable
class Promos {
  const Promos({this.splash, this.banners = const []});

  final Promo? splash;
  final List<Promo> banners;

  static const none = Promos();

  factory Promos.fromJson(Object? json, {String baseUrl = kApiBaseUrl}) {
    if (json is! Map) return none;
    final banners = json['banners'];
    return Promos(
      splash: Promo.fromJson(json['splash'], baseUrl: baseUrl),
      banners: [
        if (banners is List)
          for (final b in banners) ?Promo.fromJson(b, baseUrl: baseUrl),
      ],
    );
  }
}

/// Live API: `GET /promos` (public, so it works before sign-in); a failure is fetched again in the background.
/// Mock mode and the Design gallery: none.
final promosProvider = FutureProvider<Promos>((ref) async {
  if (!ref.watch(isLiveApiProvider)) return Promos.none;
  return Promos.fromJson(await ref.watch(apiClientProvider).get('/promos'));
}, retry: backgroundRetry);

/// The popups in an API answer, in its order: only whole ones (a picture, a button and its https link).
List<Promo> popupsFromJson(Object? json, {String baseUrl = kApiBaseUrl}) => [
      if (json is List)
        for (final p in json)
          if (Promo.fromJson(p, baseUrl: baseUrl) case final popup? when popup.linkUrl != null && popup.buttonLabel != null) popup,
    ];

/// The rider app's popups where the rider is now (`GET /promos/popups`, public): [at] is the phone's position from
/// Home's location fix; null (no permission, no fix) gives only the ones for every city. Failures: none.
Future<List<Promo>> fetchRiderPopups(ApiClient api, LatLng? at) async {
  try {
    return popupsFromJson(await api.get('/promos/popups', query: at == null ? null : {'lat': at.latitude, 'lng': at.longitude}));
  } catch (e) {
    debugPrint('Popups unavailable: $e');
    return const [];
  }
}

/// What this phone did with popups: a tapped one never shows again; one closed with × waits for the next start.
abstract final class PopupMemory {
  static const _key = 'tamiltaxi.popups.tapped';

  /// Closed since the app started (memory only, so they are back on the next start).
  static final Set<String> closedThisRun = {};

  /// Whether a popup has been shown since the app started: at most one a start.
  static bool shownThisRun = false;

  static Future<Set<String>> tapped() async {
    try {
      return ((await SharedPreferences.getInstance()).getStringList(_key) ?? const []).toSet();
    } catch (_) {
      return const {};
    }
  }

  static Future<void> markTapped(String id) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      // The newest 50 are plenty: an ended popup never comes back from the API anyway.
      final ids = [...?prefs.getStringList(_key)?.where((x) => x != id), id];
      await prefs.setStringList(_key, ids.length > 50 ? ids.sublist(ids.length - 50) : ids);
    } catch (_) {
      // No preferences on this phone: it shows again on the next start.
    }
  }

  /// The first of [popups] this phone hasn't tapped or closed since the app started; null when none, or when one has
  /// already been shown since the app started.
  static Future<Promo?> next(List<Promo> popups) async {
    if (shownThisRun || popups.isEmpty) return null;
    final done = await tapped();
    for (final p in popups) {
      if (!done.contains(p.id) && !closedThisRun.contains(p.id)) return p;
    }
    return null;
  }
}
