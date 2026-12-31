import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:tamiltaxi_ui/tr.dart';

import '../l10n/tamil.dart';
import 'request_voice.dart';

/// The driver app's language. Tamil texts: lib/l10n/tamil.dart.
enum AppLanguage {
  english('English', VoiceLanguage.english),
  tamil('தமிழ்', VoiceLanguage.tamil);

  const AppLanguage(this.label, this.voice);

  /// Its name, in the language itself.
  final String label;

  /// The voice that reads requests out.
  final VoiceLanguage voice;

  static final _tamilBook = Phrasebook(driverTamil);
  static const _key = 'tamiltaxi.driver.language';

  Phrasebook? get book => this == tamil ? _tamilBook : null;

  /// English until [load] (tests stay in English).
  static AppLanguage get current => _current;
  static AppLanguage _current = english;

  static void _use(AppLanguage language) {
    _current = language;
    Phrasebook.current = language.book;
  }

  /// Before the first screen, and in the push handler's isolate: the driver's choice, English until they make one.
  static Future<void> load() async {
    String? saved;
    try {
      saved = (await SharedPreferences.getInstance()).getString(_key);
    } catch (e) {
      debugPrint('Language setting unavailable: $e');
    }
    _use(values.asNameMap()[saved] ?? english);
  }
}

class AppLanguageController extends Notifier<AppLanguage> {
  @override
  AppLanguage build() => AppLanguage.current;

  /// The whole app changes at once, and the voice that reads requests with it.
  Future<void> choose(AppLanguage language) async {
    AppLanguage._use(language);
    state = language;
    unawaited(ref.read(requestVoiceProvider.notifier).setLanguage(language.voice));
    try {
      await (await SharedPreferences.getInstance()).setString(AppLanguage._key, language.name);
    } catch (e) {
      debugPrint('Language not saved: $e');
    }
  }
}

final appLanguageProvider = NotifierProvider<AppLanguageController, AppLanguage>(AppLanguageController.new);
