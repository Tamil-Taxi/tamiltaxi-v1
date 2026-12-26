import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../common/paged_list.dart';
import '../common/widgets.dart';
import '../data/models.dart';
import '../data/staff_api.dart';

enum Audience {
  riders('Riders', 'every rider'),
  drivers('Drivers', 'every driver'),
  both('Both', 'every rider and every driver');

  const Audience(this.label, this.people);
  final String label;
  final String people;
}

enum SendTime {
  now('Now', null),
  morning('Morning 8 AM', 8),
  evening('Evening 5 PM', 17),
  custom('Pick a time', null);

  const SendTime(this.label, this.hour);
  final String label;
  final int? hour;
}

/// The next time it is [hour] o'clock: today, or tomorrow once that has passed.
DateTime nextAt(int hour, DateTime now) {
  final today = DateTime(now.year, now.month, now.day, hour);
  return today.isAfter(now.add(const Duration(minutes: 1))) ? today : DateTime(now.year, now.month, now.day + 1, hour);
}

/// Ready messages: one tap fills in who, what and when. Everything can still be changed.
const _starts = [
  (
    'Riders, morning',
    Audience.riders,
    SendTime.morning,
    'காலை வணக்கம்! 🚕',
    'வேலைக்கோ கல்லூரிக்கோ கிளம்புறீங்களா? Tamil Taxi-ல இப்பவே புக் பண்ணுங்க.',
  ),
  (
    'Riders, evening',
    Audience.riders,
    SendTime.evening,
    'வீட்டுக்கு கிளம்பலாமா? 🏠',
    'ஒரே டேப்ல பைக், ஆட்டோ, கேப் புக் பண்ணுங்க.',
  ),
  (
    'Drivers, morning',
    Audience.drivers,
    SendTime.morning,
    'காலை வணக்கம்! ☀️',
    'ஆன்லைன் வாங்க, சவாரி எடுங்க. 0% கமிஷன், முழு கட்டணமும் உங்களுக்கே.',
  ),
  (
    'Drivers, evening',
    Audience.drivers,
    SendTime.evening,
    'மாலை நேர சவாரிகள் 🚖',
    'வேலை முடிந்து வீடு திரும்பும் நேரம். ஆன்லைன்ல இருங்க!',
  ),
];

/// Writes a notification for the rider app, the driver app or both, and shows what was sent and what is planned.
class SendScreen extends ConsumerStatefulWidget {
  const SendScreen({super.key});

  @override
  ConsumerState<SendScreen> createState() => _SendScreenState();
}

class _SendScreenState extends ConsumerState<SendScreen> {
  // The API's limits.
  static const _titleMax = 65;
  static const _bodyMax = 180;

  final _title = TextEditingController();
  final _body = TextEditingController();
  final _scroll = ScrollController();
  Audience _audience = Audience.riders;
  CampaignTarget _target = CampaignTarget.home;
  SendTime _time = SendTime.now;
  DateTime? _custom;
  bool _isBusy = false;

  @override
  void dispose() {
    _title.dispose();
    _body.dispose();
    _scroll.dispose();
    super.dispose();
  }

  /// Null = now.
  DateTime? get _sendAt => switch (_time) {
    SendTime.now => null,
    SendTime.custom => _custom,
    _ => nextAt(_time.hour!, DateTime.now()),
  };

  /// As the API counts: a Tamil letter with its vowel sign is two characters.
  static int _length(TextEditingController c) => c.text.trim().runes.length;

  bool get _isReady =>
      _length(_title) >= 1 && _length(_title) <= _titleMax && _length(_body) >= 1 && _length(_body) <= _bodyMax;

  void _fill(String title, String body, Audience audience, {SendTime? time, CampaignTarget? target}) {
    setState(() {
      _title.text = title;
      _body.text = body;
      _audience = audience;
      _time = time ?? _time;
      _target = target ?? CampaignTarget.home;
    });
  }

  Future<void> _pickTime(SendTime time) async {
    if (time != SendTime.custom) return setState(() => _time = time);
    final now = DateTime.now();
    final start = _custom != null && _custom!.isAfter(now) ? _custom! : now.add(const Duration(hours: 1));
    final day = await showDatePicker(
      context: context,
      initialDate: start,
      firstDate: now,
      lastDate: now.add(const Duration(days: 60)),
    );
    if (day == null || !mounted) return;
    final at = await showTimePicker(context: context, initialTime: TimeOfDay.fromDateTime(start));
    if (at == null || !mounted) return;
    final picked = DateTime(day.year, day.month, day.day, at.hour, at.minute);
    if (!picked.isAfter(DateTime.now())) return showTtSnack(context, 'Pick a time in the future');
    setState(() {
      _custom = picked;
      _time = SendTime.custom;
    });
  }

  Future<void> _send() async {
    FocusScope.of(context).unfocus();
    final sendAt = _sendAt;
    if (sendAt != null && !sendAt.isAfter(DateTime.now())) return showTtSnack(context, 'Pick a time in the future');
    final title = _title.text.trim();
    final body = _body.text.trim();
    final isOk = await showTtConfirm(
      context,
      title: sendAt == null ? 'Send to ${_audience.people} now?' : 'Schedule for ${formatWhen(sendAt)}?',
      message: '$title\n$body\n\n${sendAt == null ? "It can't be taken back." : 'It goes to ${_audience.people}.'}',
      confirmLabel: sendAt == null ? 'Send now' : 'Schedule',
      cancelLabel: 'Not yet',
    );
    if (!isOk || !mounted) return;
    setState(() => _isBusy = true);
    final api = ref.read(staffApiProvider);
    // One call per app. If the second fails, only that app is left selected: nobody gets it twice.
    var worked = true;
    for (final toDrivers in [if (_audience != Audience.drivers) false, if (_audience != Audience.riders) true]) {
      worked = await runAction(
        context,
        ref,
        () => api.sendCampaign(title: title, body: body, toDrivers: toDrivers, target: _target, sendAt: sendAt),
      );
      if (!mounted) return;
      if (!worked) {
        if (toDrivers && _audience == Audience.both) {
          setState(() => _audience = Audience.drivers);
          showTtSnack(context, 'Riders are done, but drivers failed. Try again for drivers.');
        }
        break;
      }
    }
    setState(() => _isBusy = false);
    if (!worked) return;
    _title.clear();
    _body.clear();
    setState(() => _time = SendTime.now);
    showTtSnack(
      context,
      sendAt == null ? 'Sent to ${_audience.people}' : 'Scheduled: ${formatWhen(sendAt)}',
      success: true,
    );
  }

  Future<void> _cancel(Campaign c) async {
    final isOk = await showTtConfirm(
      context,
      title: 'Cancel this notification?',
      message: '"${c.title}" will not be sent.',
      confirmLabel: 'Cancel it',
      cancelLabel: 'Keep it',
    );
    if (!isOk || !mounted) return;
    await runAction(context, ref, () => ref.read(staffApiProvider).cancelCampaign(c.id), done: 'Cancelled');
  }

  void _useAgain(Campaign c) {
    _fill(c.title, c.body, c.isDriver ? Audience.drivers : Audience.riders, target: c.target);
    _scroll.animateTo(0, duration: const Duration(milliseconds: 250), curve: Curves.easeOut);
  }

  @override
  Widget build(BuildContext context) {
    final canSend = ref.watch(staffProvider).value?.can('engage.manage') ?? false;
    final campaigns = ref.watch(campaignsProvider);
    final list = campaigns.value;
    return Scaffold(
      appBar: const TtAppBar(title: 'Send a notification'),
      body: SingleChildScrollView(
        controller: _scroll,
        padding: const EdgeInsets.fromLTRB(TtSpacing.gutter, TtSpacing.m, TtSpacing.gutter, TtSpacing.xl),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (canSend) ..._form(context),
            if (list == null)
              campaigns.hasError && !campaigns.isLoading
                  ? LoadFailed(error: campaigns.error!, onRetry: () => ref.invalidate(campaignsProvider))
                  : const Padding(
                      padding: EdgeInsets.all(TtSpacing.xl),
                      child: Center(child: CircularProgressIndicator()),
                    )
            else ...[
              ..._section('SCHEDULED', list.where((c) => c.isScheduled), canSend),
              ..._section('EARLIER', list.where((c) => !c.isScheduled).take(30), canSend),
              if (list.isEmpty) const Notice(icon: Symbols.campaign_rounded, text: 'Nothing sent yet'),
            ],
          ],
        ),
      ),
    );
  }

  List<Widget> _form(BuildContext context) {
    final t = context.type;
    final sendAt = _sendAt;
    Widget chips(List<Widget> children) => Wrap(spacing: 8, runSpacing: 8, children: children);
    return [
      TtSegmented<Audience>(
        options: Audience.values,
        labelOf: (a) => a.label,
        selected: _audience,
        onChanged: (a) => setState(() => _audience = a),
      ),
      const SectionLabel('READY MESSAGES'),
      chips([
        for (final (label, audience, time, title, body) in _starts)
          ActionChip(
            label: Text(label),
            onPressed: () => _fill(title, body, audience, time: time),
          ),
      ]),
      const SectionLabel('MESSAGE'),
      _field('title', _title, 'Title', _titleMax),
      const SizedBox(height: TtSpacing.s),
      _field('body', _body, 'What they read under the title', _bodyMax, lines: 3),
      if (_audience != Audience.drivers) ...[
        const SectionLabel('A TAP OPENS (RIDER APP)'),
        chips([
          for (final o in CampaignTarget.values)
            TtChip(label: o.label, selected: o == _target, onTap: () => setState(() => _target = o)),
        ]),
      ],
      const SectionLabel('WHEN'),
      chips([for (final o in SendTime.values) TtChip(label: o.label, selected: o == _time, onTap: () => _pickTime(o))]),
      const SizedBox(height: TtSpacing.m),
      Text(sendAt == null ? 'Goes out right away' : 'Goes out ${formatWhen(sendAt)}', style: t.listMeta),
      const SizedBox(height: TtSpacing.m),
      TtButton(label: sendAt == null ? 'Send now' : 'Schedule', loading: _isBusy, onPressed: _isReady ? _send : null),
    ];
  }

  Widget _field(String key, TextEditingController controller, String hint, int max, {int lines = 1}) {
    final length = _length(controller);
    return TextField(
      key: ValueKey(key),
      controller: controller,
      minLines: lines,
      maxLines: lines + 2,
      textCapitalization: TextCapitalization.sentences,
      onChanged: (_) => setState(() {}),
      decoration: InputDecoration(
        hintText: hint,
        counterText: '$length/$max',
        errorText: length > max ? 'Too long: at most $max characters' : null,
      ),
    );
  }

  List<Widget> _section(String label, Iterable<Campaign> items, bool canSend) => [
    if (items.isNotEmpty) SectionLabel(label),
    for (final c in items)
      Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: _CampaignCard(
          campaign: c,
          onUse: canSend ? () => _useAgain(c) : null,
          onCancel: canSend && c.isScheduled ? () => _cancel(c) : null,
        ),
      ),
  ];
}

class _CampaignCard extends StatelessWidget {
  const _CampaignCard({required this.campaign, this.onUse, this.onCancel});
  final Campaign campaign;
  final VoidCallback? onUse;
  final VoidCallback? onCancel;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    final c = campaign;
    return TtCard(
      padding: const EdgeInsets.fromLTRB(14, 12, 14, 6),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  '${c.isDriver ? 'Drivers' : 'Riders'}${c.sendAt == null ? '' : ' · ${formatWhen(c.sendAt!)}'}',
                  style: t.listMeta,
                ),
              ),
              switch (c.status) {
                'SENT' => const StatusPill(StatusKind.completed, label: 'Sent'),
                'CANCELLED' => const StatusPill(StatusKind.cancelled),
                _ => const StatusPill(StatusKind.pending, label: 'Scheduled'),
              },
            ],
          ),
          const SizedBox(height: 4),
          Text(c.title, style: t.listTitle),
          Text(c.body, style: t.bodySmall),
          if (onUse != null)
            Row(
              children: [
                TextButton(onPressed: onUse, child: const Text('Use again')),
                if (onCancel != null)
                  TextButton(
                    onPressed: onCancel,
                    style: TextButton.styleFrom(foregroundColor: TtColors.error),
                    child: const Text('Cancel'),
                  ),
              ],
            )
          else
            const SizedBox(height: 6),
        ],
      ),
    );
  }
}
