import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../common/widgets.dart';
import '../data/models.dart';
import '../data/staff_api.dart';

const _docReasons = [
  'Blurry or too dark, please retake it',
  'Cut off: show all 4 corners',
  'Not the right document',
  'This document has expired',
  "The name doesn't match your account",
  'Photo of a screen or a copy: photograph the original',
];
const _photoReasons = [
  'Face not clear or too dark, please retake it',
  'Take off the cap, mask or dark glasses',
  'Only you should be in the photo',
  "Doesn't match the face on your licence",
];

/// A driver's uploads one by one, large enough to read: pinch to zoom, turn a sideways photo, then Verify or Reject
/// with the reason the driver sees. The next waiting one follows; after the last the driver's page is back.
class ReviewScreen extends ConsumerStatefulWidget {
  const ReviewScreen({super.key, required this.driver, required this.first});
  final DriverInfo driver;
  final UploadKind first;

  @override
  ConsumerState<ReviewScreen> createState() => _ReviewScreenState();
}

class _ReviewScreenState extends ConsumerState<ReviewScreen> {
  late final List<Upload> _uploads = [
    for (final u in widget.driver.uploads)
      if (u.file != null) u,
  ];
  late final Map<UploadKind, UploadState> _states = {for (final u in _uploads) u.kind: u.state};
  late UploadKind _current = widget.first;
  final _zoom = TransformationController();
  int _turns = 0;
  bool _isBusy = false;

  @override
  void dispose() {
    _zoom.dispose();
    super.dispose();
  }

  Upload get _upload => _uploads.firstWhere((u) => u.kind == _current);

  void _pick(UploadKind kind) => setState(() {
    _current = kind;
    _turns = 0;
    _zoom.value = Matrix4.identity();
  });

  Future<void> _verify() async {
    DateTime? until;
    if (_current.hasDate) {
      final answer = await showModalBottomSheet<(DateTime?,)>(
        context: context,
        builder: (_) => _ValidUntilSheet(kind: _current),
      );
      if (answer == null) return;
      until = answer.$1;
    }
    await _decide(isOk: true, validUntil: until);
  }

  Future<void> _reject() async {
    final reason = await askText(
      context,
      title: 'Reject ${_current.label.toLowerCase()}: why?',
      hint: 'Or write your own. The driver sees this.',
      confirmLabel: 'Reject',
      suggestions: _current == UploadKind.photo ? _photoReasons : _docReasons,
      isDanger: true,
    );
    if (reason != null) await _decide(isOk: false, reason: reason);
  }

  Future<void> _decide({required bool isOk, String? reason, DateTime? validUntil}) async {
    if (!mounted) return;
    final kind = _current;
    setState(() => _isBusy = true);
    final worked = await runAction(
      context,
      ref,
      () =>
          ref.read(staffApiProvider).review(widget.driver.id, kind, isOk: isOk, reason: reason, validUntil: validUntil),
      done: isOk ? '${kind.label} verified' : '${kind.label} rejected: the driver is told why',
    );
    if (!mounted) return;
    setState(() => _isBusy = false);
    if (!worked) return;
    _states[kind] = isOk ? UploadState.verified : UploadState.rejected;
    final next = _uploads.where((u) => _states[u.kind] == UploadState.waiting).firstOrNull;
    if (next == null) {
      Navigator.of(context).pop();
    } else {
      _pick(next.kind);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    final canManage = ref.watch(staffProvider).value?.can('drivers.manage') ?? false;
    return Scaffold(
      backgroundColor: TtColors.navy900,
      appBar: TtAppBar.driver(title: widget.driver.name, subtitle: widget.driver.plate, showBack: true),
      body: Column(
        children: [
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.fromLTRB(TtSpacing.gutter, 0, TtSpacing.gutter, TtSpacing.m),
            child: Row(
              children: [
                for (final u in _uploads)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: TtChip(
                      label: u.kind.label,
                      selected: u.kind == _current,
                      icon: switch (_states[u.kind]!) {
                        UploadState.verified => Symbols.check_circle_rounded,
                        UploadState.rejected => Symbols.cancel_rounded,
                        _ => Symbols.schedule_rounded,
                      },
                      onTap: _isBusy ? null : () => _pick(u.kind),
                    ),
                  ),
              ],
            ),
          ),
          Expanded(child: _picture()),
          Container(
            width: double.infinity,
            color: TtColors.surface,
            child: SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.all(TtSpacing.l),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (_current.isIdProof || _current == UploadKind.photo) ...[_compare(), const SizedBox(height: 12)],
                    if (_states[_current] != UploadState.waiting)
                      Row(
                        children: [
                          Expanded(child: Text(_current.label, style: t.bodySmallMedium)),
                          uploadPill(_states[_current]!),
                        ],
                      )
                    else if (!canManage)
                      Text('Your role can look at documents, not verify them.', style: t.bodySmall)
                    else
                      Row(
                        children: [
                          Expanded(
                            child: TtButton.secondary(label: 'Reject', onPressed: _isBusy ? null : _reject),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: TtButton(label: 'Verify', loading: _isBusy, onPressed: _verify),
                          ),
                        ],
                      ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _picture() {
    final file = _upload.file!;
    if (file.toLowerCase().endsWith('.pdf')) {
      return const Center(
        child: Padding(
          padding: EdgeInsets.all(TtSpacing.xxl),
          child: Text(
            'This one is a PDF. Open it in the admin panel on a computer to read it.',
            textAlign: TextAlign.center,
            style: TextStyle(color: Colors.white),
          ),
        ),
      );
    }
    return Stack(
      children: [
        Positioned.fill(
          child: InteractiveViewer(
            transformationController: _zoom,
            maxScale: 6,
            child: RotatedBox(
              quarterTurns: _turns,
              child: Image(
                key: ValueKey(file),
                image: ref.read(staffApiProvider).file(file),
                fit: BoxFit.contain,
                loadingBuilder: (context, child, progress) =>
                    progress == null ? child : const Center(child: CircularProgressIndicator(color: Colors.white)),
                errorBuilder: (context, _, _) => const Center(
                  child: Text("Couldn't load this file", style: TextStyle(color: Colors.white)),
                ),
              ),
            ),
          ),
        ),
        Positioned(
          right: 12,
          bottom: 12,
          child: IconButton.filled(
            tooltip: 'Turn',
            style: IconButton.styleFrom(backgroundColor: TtColors.surface, foregroundColor: TtColors.navy900),
            onPressed: () => setState(() => _turns = (_turns + 1) % 4),
            icon: const Icon(Symbols.rotate_right_rounded),
          ),
        ),
      ],
    );
  }

  /// The account's name (and face, beside an ID proof) to compare with the document.
  Widget _compare() {
    final t = context.type;
    final isPhoto = _current == UploadKind.photo;
    final face = widget.driver.face;
    return Row(
      children: [
        if (!isPhoto && face != null) ...[
          TtAvatar(initials: initialsOf(widget.driver.name), size: 56, image: ref.read(staffApiProvider).file(face)),
          const SizedBox(width: 12),
        ],
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Name on the account: ${widget.driver.name}', style: t.bodySmallMedium),
              Text(
                isPhoto
                    ? 'A clear face, alone, no cap or dark glasses; it should match the licence.'
                    : face != null
                    ? 'Compare the face and the name with the document.'
                    : 'No profile photo yet: compare the name.',
                style: t.caption.copyWith(color: TtColors.navy500),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// "Valid until" before a dated document is verified. Pops `(date,)`, or `(null,)` for none.
class _ValidUntilSheet extends StatefulWidget {
  const _ValidUntilSheet({required this.kind});
  final UploadKind kind;

  @override
  State<_ValidUntilSheet> createState() => _ValidUntilSheetState();
}

class _ValidUntilSheetState extends State<_ValidUntilSheet> {
  DateTime? _date;

  Future<void> _choose() async {
    final today = DateUtils.dateOnly(DateTime.now());
    final picked = await showDatePicker(
      context: context,
      initialDate: _date ?? today,
      firstDate: today,
      lastDate: DateTime(today.year + 30),
    );
    if (picked != null) setState(() => _date = picked);
  }

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(TtSpacing.gutter, 20, TtSpacing.gutter, TtSpacing.l),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('${widget.kind.label}: valid until?', style: t.h2),
            const SizedBox(height: 4),
            Text(
              'The date on the document. The driver is reminded 30 and 7 days before.',
              style: t.bodySmall.copyWith(color: TtColors.navy500),
            ),
            const SizedBox(height: TtSpacing.l),
            TtButton.secondary(
              label: _date == null ? 'Choose the date' : formatDate(_date!),
              icon: Symbols.calendar_month_rounded,
              onPressed: _choose,
            ),
            const SizedBox(height: TtSpacing.m),
            TtButton(
              label: _date == null ? 'Verify without a date' : 'Verify',
              onPressed: () => Navigator.of(context).pop((_date,)),
            ),
          ],
        ),
      ),
    );
  }
}
