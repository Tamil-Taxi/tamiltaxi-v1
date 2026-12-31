import 'package:flutter/material.dart' hide Text;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';
import 'package:tamiltaxi_ui/tr.dart';

import '../../common/load_error.dart';
import '../../router/routes.dart';
import '../../state/driver_account.dart';
import '../onboarding/widgets/signup_widgets.dart';

/// D-25 Account › Vehicle: the vehicle they drive (picture, number plate, make and model), its details (each opens
/// the vehicle form, D-25b), the RC and insurance, and Change vehicle (a new plate: the old vehicle stays on record).
class VehicleDetailsScreen extends ConsumerWidget {
  const VehicleDetailsScreen({super.key, this.showcase = false});

  /// Opened on its own from the Design gallery: render seed state, start no timers.
  final bool showcase;

  static const _sample = DriverProfile(
    id: 'drv-karthik',
    name: 'Karthik S',
    phone: '+91 98430 12345',
    vehicleKind: VehicleKind.scooty,
    vehicleModel: 'Activa 6G',
    vehicleMake: 'Honda',
    vehicleYear: 2022,
    vehicleFuel: FuelType.petrol,
    vehicleColor: 'Grey',
    plate: 'TN 37 AB 4521',
    rating: 4.8,
    rides: 1240,
    upiId: 'karthik@okaxis',
  );

  static const _sampleDocs = [
    KycDocument(type: KycDocType.vehicleRc, status: KycStatus.verified),
    KycDocument(type: KycDocType.insurance, status: KycStatus.underReview),
  ];

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final profile = showcase ? const AsyncData(_sample) : ref.watch(driverProfileProvider);
    final docs = showcase ? _sampleDocs : (ref.watch(kycProvider).value ?? const <KycDocument>[]);
    final p = profile.value;
    void open(String route) => showcase ? showTtSnack(context, 'Design preview: nothing opens') : context.push(route);
    return Scaffold(
      backgroundColor: TtColors.background,
      appBar: TtAppBar.driver(title: 'Vehicle', showBack: true),
      body: p == null
          ? (profile.hasError
              ? LoadError(error: profile.error!, onRetry: () => ref.invalidate(driverProfileProvider), what: 'your vehicle')
              : const Center(child: CircularProgressIndicator()))
          : Column(children: [
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(TtSpacing.gutter, TtSpacing.l, TtSpacing.gutter, TtSpacing.l),
                  children: [
                    _Summary(p: p),
                    const SizedBox(height: TtSpacing.m),
                    _Rows(rows: [
                      _Row('Make and model', p.vehicleMake == null ? null : p.vehicleTitle, () => open(Routes.vehicleEdit)),
                      _Row('Year', p.vehicleYear?.toString(), () => open(Routes.vehicleEdit)),
                      _Row('Fuel', p.vehicleFuel?.label, () => open(Routes.vehicleEdit)),
                      _Row('Colour', p.vehicleColor.isEmpty ? null : p.vehicleColor, () => open(Routes.vehicleEdit)),
                    ]),
                    const SizedBox(height: TtSpacing.l),
                    Text('DOCUMENTS', style: context.type.overline.copyWith(color: TtColors.navy500)),
                    const SizedBox(height: TtSpacing.s),
                    _Rows(rows: [
                      for (final type in const [KycDocType.vehicleRc, KycDocType.insurance])
                        _Row(
                          type == KycDocType.vehicleRc ? 'RC' : 'Insurance',
                          null,
                          () => open(Routes.accountDocuments),
                          trailing: _docPill(docs.where((d) => d.type == type).firstOrNull?.status ?? KycStatus.notUploaded),
                        ),
                    ]),
                    const SizedBox(height: TtSpacing.l),
                    Container(
                      padding: const EdgeInsets.all(TtSpacing.m),
                      decoration: BoxDecoration(color: TtColors.skyTint, borderRadius: TtRadii.cardRadius),
                      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        const Icon(Symbols.info_rounded, size: 18, color: TtColors.navy500),
                        const SizedBox(width: TtSpacing.s),
                        Expanded(
                          child: Text(
                            'Changed your vehicle? Enter the new one: your old vehicle stays on record and the new RC '
                            'goes for review.',
                            style: context.type.bodySmall.copyWith(color: TtColors.navy700),
                          ),
                        ),
                      ]),
                    ),
                  ],
                ),
              ),
              SafeArea(
                top: false,
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(TtSpacing.gutter, TtSpacing.s, TtSpacing.gutter, TtSpacing.l),
                  child: TtButton(
                    label: 'Change vehicle',
                    icon: Symbols.swap_horiz_rounded,
                    variant: TtButtonVariant.secondary,
                    onPressed: () => open(Routes.vehicleChange),
                  ),
                ),
              ),
            ]),
    );
  }

  static Widget _docPill(KycStatus status) => switch (status) {
        KycStatus.verified =>
          const IconPill(label: 'Verified', icon: Symbols.check_circle_rounded, bg: TtColors.successTint, fg: TtColors.successText),
        KycStatus.underReview =>
          const IconPill(label: 'Under review', icon: Symbols.schedule_rounded, bg: TtColors.warningTint, fg: TtColors.warningText),
        KycStatus.rejected =>
          const IconPill(label: 'Upload again', icon: Symbols.error_rounded, bg: TtColors.errorTint, fg: TtColors.error),
        KycStatus.notUploaded =>
          const IconPill(label: 'To upload', icon: Symbols.upload_rounded, bg: TtColors.coral50, fg: TtColors.coral600),
      };
}

/// The vehicle at the top: picture, number plate, make and model, and its type, year, fuel and colour.
class _Summary extends StatelessWidget {
  const _Summary({required this.p});

  final DriverProfile p;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    final facts = [p.vehicleKind.label, ?p.vehicleYear?.toString(), ?p.vehicleFuel?.label, if (p.vehicleColor.isNotEmpty) p.vehicleColor];
    return TtCard(
      child: Row(children: [
        VehicleArt(p.vehicleKind, width: 76, height: 56),
        const SizedBox(width: TtSpacing.m),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            FittedBox(fit: BoxFit.scaleDown, alignment: Alignment.centerLeft, child: NumberPlate(plate: p.plate, vehicle: p.vehicleKind)),
            const SizedBox(height: TtSpacing.s),
            Text(p.vehicleTitle, style: t.bodySemibold, maxLines: 2, overflow: TextOverflow.ellipsis),
            Text(facts.join(' · '), style: t.caption),
          ]),
        ),
      ]),
    );
  }
}

class _Row {
  const _Row(this.label, this.value, this.onTap, {this.trailing});

  final String label;

  /// Null: not given yet ("To add").
  final String? value;
  final VoidCallback onTap;
  final Widget? trailing;
}

class _Rows extends StatelessWidget {
  const _Rows({required this.rows});

  final List<_Row> rows;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    return TtCard(
      padding: EdgeInsets.zero,
      child: Column(children: [
        for (var i = 0; i < rows.length; i++)
          InkWell(
            onTap: rows[i].onTap,
            child: Container(
              constraints: const BoxConstraints(minHeight: 52),
              padding: const EdgeInsets.symmetric(horizontal: TtSpacing.m, vertical: 10),
              decoration: i == rows.length - 1
                  ? null
                  : const BoxDecoration(border: Border(bottom: BorderSide(color: TtColors.divider))),
              child: Row(children: [
                Expanded(child: Text(rows[i].label, style: t.body.copyWith(color: TtColors.navy700))),
                if (rows[i].trailing case final trailing?)
                  trailing
                else
                  Flexible(
                    child: Text(
                      rows[i].value ?? 'To add',
                      textAlign: TextAlign.end,
                      overflow: TextOverflow.ellipsis,
                      style: t.bodySemibold.copyWith(color: rows[i].value == null ? TtColors.coral600 : TtColors.navy900),
                    ),
                  ),
                const SizedBox(width: 4),
                const Icon(Symbols.chevron_right_rounded, size: 20, color: TtColors.navy300),
              ]),
            ),
          ),
      ]),
    );
  }
}
