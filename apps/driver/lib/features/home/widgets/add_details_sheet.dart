import 'package:flutter/material.dart' hide Text;
import 'package:go_router/go_router.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';
import 'package:tamiltaxi_ui/tr.dart';

import '../../../router/routes.dart';
import '../../onboarding/widgets/vehicle_form.dart';

/// Drivers who signed up before driver app 0.1.6 are asked once, on Home, for what it asks now: the date of birth,
/// the make, the year and the fuel. "Add now" opens the vehicle form for them; Later closes it for good (the details
/// stay in Account › Vehicle). Not while a request or a trip is on.
Future<void> askMissingDetailsOnce(BuildContext context, DriverProfile p, {required bool busy}) async {
  if (!p.isMissingDetails || busy || _asking) return;
  _asking = true;
  try {
    final prefs = await SharedPreferences.getInstance();
    final key = 'tamiltaxi.driver.askedDetails.${p.id}';
    if (prefs.getBool(key) ?? false) return;
    if (!context.mounted) return;
    await prefs.setBool(key, true);
    if (!context.mounted) return;
    final add = await showTtSheet<bool>(context, builder: (_) => AddDetailsSheet(profile: p));
    if (add == true && context.mounted) context.push(Routes.addDetails);
  } on Exception {
    // No preferences on this phone: not asked; Account › Vehicle still has the details.
  } finally {
    _asking = false;
  }
}

bool _asking = false;

/// D-14g The one-time sheet: what's missing and what's given, Add now (pops true) and Later.
class AddDetailsSheet extends StatelessWidget {
  const AddDetailsSheet({super.key, required this.profile});

  final DriverProfile profile;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    final p = profile;
    final rows = [
      ('Date of birth', p.dateOfBirth == null ? null : BirthDateField.label(p.dateOfBirth!)),
      ('Make and model', p.vehicleMake == null ? null : p.vehicleTitle),
      ('Year', p.vehicleYear?.toString()),
      ('Fuel', p.vehicleFuel?.label),
    ];
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Align(
          alignment: Alignment.centerLeft,
          child: Container(
            width: 52,
            height: 52,
            decoration: BoxDecoration(color: TtColors.coral50, borderRadius: TtRadii.cardRadius),
            child: const Icon(Symbols.assignment_rounded, color: TtColors.coral600, size: 28),
          ),
        ),
        const SizedBox(height: TtSpacing.m),
        Text('Add a few details', style: t.h2),
        const SizedBox(height: TtSpacing.xs),
        Text(
          'We now ask every driver for their date of birth and a little more about the vehicle. It takes 30 seconds.',
          style: t.body.copyWith(color: TtColors.navy700),
        ),
        const SizedBox(height: TtSpacing.l),
        TtCard(
          padding: EdgeInsets.zero,
          child: Column(children: [
            for (var i = 0; i < rows.length; i++)
              Container(
                constraints: const BoxConstraints(minHeight: 48),
                padding: const EdgeInsets.symmetric(horizontal: TtSpacing.m, vertical: 10),
                decoration: i == rows.length - 1
                    ? null
                    : const BoxDecoration(border: Border(bottom: BorderSide(color: TtColors.divider))),
                child: Row(children: [
                  Expanded(child: Text(rows[i].$1, style: t.body)),
                  if (rows[i].$2 case final given?) ...[
                    const Icon(Symbols.check_rounded, size: 16, color: TtColors.successText),
                    const SizedBox(width: 4),
                    Flexible(
                      child: Text(given,
                          overflow: TextOverflow.ellipsis,
                          style: t.bodySmallMedium.copyWith(color: TtColors.successText)),
                    ),
                  ] else
                    const _ToAddPill(),
                ]),
              ),
          ]),
        ),
        const SizedBox(height: TtSpacing.l),
        TtButton(label: 'Add now', onPressed: () => Navigator.of(context).pop(true)),
        const SizedBox(height: TtSpacing.xs),
        TextButton(
          onPressed: () => Navigator.of(context).pop(false),
          style: TextButton.styleFrom(minimumSize: const Size.fromHeight(48), foregroundColor: TtColors.navy900),
          child: Text('Later', style: t.bodySemibold),
        ),
        Text('Asked once. Later, it’s in Account › Vehicle.', textAlign: TextAlign.center, style: t.caption),
      ],
    );
  }
}

/// A small coral "To add" pill.
class _ToAddPill extends StatelessWidget {
  const _ToAddPill();

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
        decoration: BoxDecoration(color: TtColors.coral50, borderRadius: TtRadii.pillRadius),
        child: Text('To add', style: context.type.caption.copyWith(color: TtColors.coral600, fontWeight: FontWeight.w600)),
      );
}
