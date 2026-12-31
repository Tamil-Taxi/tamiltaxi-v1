import 'package:flutter/widgets.dart' hide Text;
import 'package:flutter/widgets.dart' as w show Text;

/// Flutter's own Text: for what people typed (chat messages), which is never translated.
typedef RawText = w.Text;

/// Another language for an app written in English: English text → its translation. A key may have placeholders
/// (`'{0} of {1} verified'`), so texts put together at run time and the API's messages are found too. Text without a
/// translation stays English.
class Phrasebook {
  Phrasebook(Map<String, String> phrases) {
    for (final MapEntry(key: en, value: to) in phrases.entries) {
      if (_slot.hasMatch(en)) {
        _patterns.add(_Pattern(en, to));
      } else {
        _exact[en] = to;
        _lower[en.toLowerCase()] = to;
      }
    }
    // The most specific first: '{0} of {1} verified' before '{0} verified'.
    _patterns.sort((a, b) => b.literal.compareTo(a.literal));
  }

  static final _slot = RegExp(r'\{(\d+)\}');
  static final _letters = RegExp('[A-Za-z]');
  static const _separators = [' · ', '\n'];

  final _exact = <String, String>{};
  final _lower = <String, String>{};
  final _patterns = <_Pattern>[];
  final _cache = <String, String>{};

  /// The app's language where there is no [BuildContext] (notifications); null: English. Set with [TrScope]'s.
  static Phrasebook? current;

  String translate(String text) {
    if (!_letters.hasMatch(text)) return text;
    if (_cache.length > 2000) _cache.clear();
    return _cache[text] ??= _translate(text);
  }

  String _translate(String text) {
    final core = text.trim();
    // Labels drawn in capitals are found by their normal spelling.
    final exact = _exact[core] ?? _lower[core.toLowerCase()];
    if (exact != null) return text.replaceFirst(core, exact);
    for (final s in _separators) {
      if (!text.contains(s)) continue;
      return _match(text, (p) => p.en.contains(s)) ?? text.split(s).map(translate).join(s);
    }
    return _match(core, (_) => true)?.padded(text, core) ?? text;
  }

  String? _match(String text, bool Function(_Pattern) use) {
    for (final p in _patterns) {
      final m = use(p) ? p.regex.firstMatch(text) : null;
      if (m == null) continue;
      return p.to.replaceAllMapped(_slot, (s) => translate(m.group(int.parse(s[1]!) + 1)!));
    }
    return null;
  }
}

extension on String {
  /// This translation of [core] with the spaces [text] had around it.
  String padded(String text, String core) => text.replaceFirst(core, this);
}

class _Pattern {
  _Pattern(this.en, this.to)
      : literal = en.replaceAll(Phrasebook._slot, '').length,
        regex = RegExp('^${en.splitMapJoin(Phrasebook._slot, onMatch: (_) => '(.*?)', onNonMatch: RegExp.escape)}\$', dotAll: true);
  final String en;
  final String to;
  final int literal;
  final RegExp regex;
}

/// The language of the widgets below; without one (or with a null [book]) they are English.
class TrScope extends InheritedWidget {
  const TrScope({super.key, required this.book, required super.child});
  final Phrasebook? book;

  static Phrasebook? of(BuildContext context) => context.dependOnInheritedWidgetOfExactType<TrScope>()?.book;

  @override
  bool updateShouldNotify(TrScope old) => book != old.book;
}

extension TrContext on BuildContext {
  /// [text] in the app's language, where a [Text] can't be used (hints, tooltips).
  String tr(String text) => TrScope.of(this)?.translate(text) ?? text;
}

/// [text] in the app's language, outside the widget tree (notifications).
String trNow(String text) => Phrasebook.current?.translate(text) ?? text;

/// Flutter's Text, shown in the app's language ([TrScope]). Import Flutter with `hide Text` to use it.
class Text extends StatelessWidget {
  const Text(
    String this.data, {
    super.key,
    this.style,
    this.textAlign,
    this.softWrap,
    this.overflow,
    this.textScaler,
    this.maxLines,
    this.semanticsLabel,
  }) : span = null;

  /// Every part is translated on its own.
  const Text.rich(
    InlineSpan this.span, {
    super.key,
    this.style,
    this.textAlign,
    this.softWrap,
    this.overflow,
    this.textScaler,
    this.maxLines,
    this.semanticsLabel,
  }) : data = null;

  final String? data;
  final InlineSpan? span;
  final TextStyle? style;
  final TextAlign? textAlign;
  final bool? softWrap;
  final TextOverflow? overflow;
  final TextScaler? textScaler;
  final int? maxLines;
  final String? semanticsLabel;

  /// Tests have no system fonts: the Tamil one they load.
  @visibleForTesting
  static List<String>? fallbackFonts;

  static InlineSpan _span(InlineSpan s, Phrasebook book) => s is! TextSpan
      ? s
      : TextSpan(
          text: s.text == null ? null : book.translate(s.text!),
          children: s.children?.map((c) => _span(c, book)).toList(),
          style: s.style,
          recognizer: s.recognizer,
          semanticsLabel: s.semanticsLabel,
        );

  @override
  Widget build(BuildContext context) {
    final book = TrScope.of(context);
    final style = fallbackFonts == null
        ? this.style
        : (this.style ?? const TextStyle()).copyWith(fontFamilyFallback: fallbackFonts);
    final label = semanticsLabel == null ? null : book?.translate(semanticsLabel!) ?? semanticsLabel;
    if (span case final span?) {
      return w.Text.rich(
        book == null ? span : _span(span, book),
        style: style,
        textAlign: textAlign,
        softWrap: softWrap,
        overflow: overflow,
        textScaler: textScaler,
        maxLines: maxLines,
        semanticsLabel: label,
      );
    }
    return w.Text(
      book?.translate(data!) ?? data!,
      style: style,
      textAlign: textAlign,
      softWrap: softWrap,
      overflow: overflow,
      textScaler: textScaler,
      maxLines: maxLines,
      semanticsLabel: label,
    );
  }
}
