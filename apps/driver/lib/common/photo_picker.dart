import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:image_picker/image_picker.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Sign-up photos (profile photo, documents) that survive Android closing the app behind the camera. Phones low on
/// memory do that: the app then starts again at the splash, or gets a new activity, and the photo never comes back
/// from `pickImage`. The page that asked is remembered, so the splash can reopen it ([pendingPhotoRoute]) and the
/// page can collect its photo ([takeLostPhoto]).
const _routeKey = 'tt.photo.route';
const _sinceKey = 'tt.photo.since';
const _maxAge = Duration(minutes: 15);

/// The running pick's listener: only the latest pick may collect a photo.
AppLifecycleListener? _resumes;

/// `pickImage` for the page at [route].
Future<XFile?> pickPhotoFor(
  String route, {
  required ImageSource source,
  required double maxSize,
  required int quality,
  CameraDevice camera = CameraDevice.rear,
}) async {
  await _withPrefs((p) async {
    await p.setString(_routeKey, route);
    await p.setInt(_sinceKey, DateTime.now().millisecondsSinceEpoch);
  });
  final result = Completer<XFile?>();
  _resumes?.dispose();
  // Only the activity was closed: the app runs on, but `pickImage` never answers. Give it a moment, then collect.
  // Not while the camera is open (the resume was the permission dialog's): that would clear what Android saved.
  final resumes = _resumes = AppLifecycleListener(onResume: () async {
    await Future<void>.delayed(const Duration(milliseconds: 1500));
    if (result.isCompleted || WidgetsBinding.instance.lifecycleState != AppLifecycleState.resumed) return;
    final lost = await _lostPhoto();
    if (lost != null && !result.isCompleted) result.complete(lost);
  });
  unawaited(ImagePicker()
      .pickImage(source: source, maxWidth: maxSize, maxHeight: maxSize, imageQuality: quality, preferredCameraDevice: camera)
      .then((file) {
    if (!result.isCompleted) result.complete(file);
  }, onError: (Object e, StackTrace s) {
    if (!result.isCompleted) result.completeError(e, s);
  }));
  try {
    return await result.future;
  } finally {
    if (identical(_resumes, resumes)) {
      resumes.dispose();
      _resumes = null;
    }
    await _forget();
  }
}

/// The page whose photo was being taken when the app was closed, or null.
Future<String?> pendingPhotoRoute() => _withPrefs((p) async {
      final since = p.getInt(_sinceKey);
      if (since == null) return null;
      final age = DateTime.now().difference(DateTime.fromMillisecondsSinceEpoch(since));
      return age < _maxAge ? p.getString(_routeKey) : null;
    });

/// The photo taken for the page at [route] before the app was closed; null when there is none.
Future<XFile?> takeLostPhoto(String route) async {
  if (await pendingPhotoRoute() != route) return null;
  await _forget();
  return _lostPhoto();
}

Future<XFile?> _lostPhoto() async {
  try {
    return (await ImagePicker().retrieveLostData()).file;
  } catch (_) {
    return null; // Android only.
  }
}

Future<void> _forget() => _withPrefs((p) async {
      await p.remove(_routeKey);
      await p.remove(_sinceKey);
    });

/// Null where there are no preferences (widget tests without the mock).
Future<T?> _withPrefs<T>(Future<T?> Function(SharedPreferences prefs) use) async {
  try {
    return await use(await SharedPreferences.getInstance());
  } catch (_) {
    return null;
  }
}
