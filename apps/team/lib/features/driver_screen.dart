import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../common/paged_list.dart';
import '../common/widgets.dart';
import '../data/models.dart';
import '../data/staff_api.dart';
import 'review_screen.dart';

const _rejectReasons = [
  'Documents are not valid',
  'Vehicle is not allowed on Tamil Taxi',
  'Already registered with another number',
];
const _holdReasons = ['Riders complained about you', 'Documents need to be checked again', 'Too many cancelled trips'];

/// One driver: contact, uploads to review, and what staff may do with the account.
class DriverScreen extends ConsumerStatefulWidget {
  const DriverScreen({super.key, required this.id});
  final String id;

  @override
  ConsumerState<DriverScreen> createState() => _DriverScreenState();
}

class _DriverScreenState extends ConsumerState<DriverScreen> {
  bool _isBusy = false;

  Future<void> _run(Future<void> Function(StaffApi api) action, String done) async {
    setState(() => _isBusy = true);
    await runAction(context, ref, () => action(ref.read(staffApiProvider)), done: done);
    if (mounted) setState(() => _isBusy = false);
  }

  Future<void> _approve(DriverInfo d) async {
    final isOk = await showTtConfirm(
      context,
      title: 'Approve ${d.name}?',
      message: 'They are told now and can go online.',
      confirmLabel: 'Approve',
      cancelLabel: 'Cancel',
    );
    if (isOk && mounted) await _run((api) => api.setDriverStatus(d.id, 'APPROVED'), '${d.name} is approved');
  }

  Future<void> _stop(DriverInfo d, {required bool isHold}) async {
    final reason = await askText(
      context,
      title: isHold ? 'Put on hold: why?' : 'Reject the application: why?',
      hint: 'The driver sees this',
      confirmLabel: isHold ? 'Put on hold' : 'Reject',
      suggestions: isHold ? _holdReasons : _rejectReasons,
      isDanger: true,
    );
    if (reason == null || !mounted) return;
    await _run(
      (api) => api.setDriverStatus(d.id, isHold ? 'ON_HOLD' : 'REJECTED', reason: reason),
      isHold ? '${d.name} is on hold' : 'Application rejected',
    );
  }

  Future<void> _reactivate(DriverInfo d) async {
    final isOk = await showTtConfirm(
      context,
      title: 'Reactivate ${d.name}?',
      message: 'They can go online again.',
      confirmLabel: 'Reactivate',
      cancelLabel: 'Cancel',
    );
    if (isOk && mounted) await _run((api) => api.setDriverStatus(d.id, 'APPROVED'), '${d.name} is active again');
  }

  Future<void> _offline(DriverInfo d) async {
    final isOk = await showTtConfirm(
      context,
      title: 'Take ${d.name} offline?',
      message: 'They get no requests until they go online again.',
      confirmLabel: 'Take offline',
      cancelLabel: 'Cancel',
    );
    if (isOk && mounted) await _run((api) => api.takeOffline(d.id), '${d.name} is offline');
  }

  void _review(DriverInfo d, Upload first) => Navigator.of(context).push(
    MaterialPageRoute<void>(
      fullscreenDialog: true,
      builder: (_) => ReviewScreen(driver: d, first: first.kind),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final driver = ref.watch(driverInfoProvider(widget.id));
    final d = driver.value;
    final canManage = ref.watch(staffProvider).value?.can('drivers.manage') ?? false;
    return Scaffold(
      appBar: const TtAppBar(title: 'Driver'),
      body: d == null
          ? driver.hasError && !driver.isLoading
                ? LoadFailed(error: driver.error!, onRetry: () => ref.invalidate(driverInfoProvider(widget.id)))
                : const LoadingList()
          : RefreshIndicator(
              onRefresh: () => ref
                  .refresh(driverInfoProvider(widget.id).future)
                  .then(
                    (_) {},
                    onError: (Object e) {
                      if (context.mounted) showTtSnack(context, errorText(e));
                    },
                  ),
              child: ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(TtSpacing.gutter, TtSpacing.m, TtSpacing.gutter, TtSpacing.xl),
                children: [_header(d), const SectionLabel('DOCUMENTS'), _uploads(d), if (canManage) ..._actions(d)],
              ),
            ),
      bottomNavigationBar: d == null || !canManage ? null : _mainAction(d),
    );
  }

  Widget _header(DriverInfo d) {
    final t = context.type;
    final face = d.face;
    return TtCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              TtAvatar(
                initials: initialsOf(d.name),
                size: 60,
                image: face == null ? null : ref.read(staffApiProvider).file(face),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(d.name, style: t.h2, maxLines: 2, overflow: TextOverflow.ellipsis),
                    Text(showPhone(d.phone), style: t.listMeta),
                    const SizedBox(height: 6),
                    driverPill(d),
                  ],
                ),
              ),
              ContactButtons(phone: d.phone),
            ],
          ),
          const Divider(height: 28),
          Row(
            children: [
              Expanded(child: Text('${d.vehicle.label} · ${d.vehicleModel}', style: t.bodySmallMedium)),
              const SizedBox(width: 8),
              NumberPlate(plate: d.plate, vehicle: d.vehicle),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            [
              '★ ${d.rating.toStringAsFixed(1)}',
              '${formatCount(d.rides)} trips',
              if (d.createdAt != null) 'Joined ${formatDate(d.createdAt!)}',
            ].join(' · '),
            style: t.listMeta,
          ),
        ],
      ),
    );
  }

  Widget _uploads(DriverInfo d) {
    final t = context.type;
    return TtCard(
      padding: EdgeInsets.zero,
      child: Column(
        children: [
          for (final (i, u) in d.uploads.indexed) ...[
            if (i > 0) const Divider(),
            ListTile(
              onTap: u.file == null ? null : () => _review(d, u),
              title: Text(u.kind.label, style: t.bodySmallMedium),
              subtitle: u.state == UploadState.rejected && u.rejectReason != null
                  ? Text(u.rejectReason!, style: t.caption.copyWith(color: TtColors.error))
                  : u.expiresOn != null
                  ? Text('Valid until ${formatDate(u.expiresOn!)}', style: t.caption)
                  : null,
              trailing: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  uploadPill(u.state),
                  if (u.file != null) const Icon(Symbols.chevron_right_rounded, color: TtColors.navy500),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  List<Widget> _actions(DriverInfo d) => [
    const SizedBox(height: TtSpacing.l),
    if (d.isOnline) TtButton.secondary(label: 'Take offline', onPressed: _isBusy ? null : () => _offline(d)),
    if (d.status == 'APPROVED')
      TtButton.text(label: 'Put on hold', expand: true, onPressed: _isBusy ? null : () => _stop(d, isHold: true)),
    if (d.status == 'PENDING')
      TtButton.text(
        label: 'Reject the application',
        expand: true,
        onPressed: _isBusy ? null : () => _stop(d, isHold: false),
      ),
  ];

  /// The next step for this driver, always in reach.
  Widget? _mainAction(DriverInfo d) {
    final waiting = d.waiting;
    final button = waiting.isNotEmpty
        ? TtButton(
            label: 'Review ${waiting.length} ${waiting.length == 1 ? 'upload' : 'uploads'}',
            onPressed: _isBusy ? null : () => _review(d, waiting.first),
          )
        : d.status == 'PENDING' && d.isReady
        ? TtButton(label: 'Approve driver', loading: _isBusy, onPressed: () => _approve(d))
        : d.status == 'ON_HOLD'
        ? TtButton(label: 'Reactivate', loading: _isBusy, onPressed: () => _reactivate(d))
        : null;
    if (button == null) return null;
    return DecoratedBox(
      decoration: const BoxDecoration(
        color: TtColors.surface,
        border: Border(top: BorderSide(color: TtColors.divider)),
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.all(TtSpacing.m),
          // As tall as the button, not the screen.
          child: Column(mainAxisSize: MainAxisSize.min, children: [button]),
        ),
      ),
    );
  }
}
