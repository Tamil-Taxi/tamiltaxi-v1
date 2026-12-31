import 'package:flutter/material.dart' hide Text;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';
import 'package:tamiltaxi_ui/tr.dart';

import '../../common/showcase.dart';
import '../../router/routes.dart';
import '../../state/driver_account.dart';
import '../../state/live_helpers.dart';
import 'd05_choose_vehicle_screen.dart';
import 'widgets/signup_widgets.dart';
import 'widgets/vehicle_form.dart';

/// D-06b Your vehicle (step 4 of 4): the vehicle type chosen on D-05 (Change goes back), then make and model from the
/// lists for that type, year, fuel as on the RC, colour and the number plate, spaced as it's typed. "Save and
/// continue" creates the driver account with D-06's details (live API; an edit later updates it) and opens Home,
/// where the verify banner leads to the documents.
class D06bYourVehicleScreen extends ConsumerStatefulWidget {
  const D06bYourVehicleScreen({super.key, this.showcase = false});

  /// Opened on its own from the Design gallery: render seed state, start no timers.
  final bool showcase;

  @override
  ConsumerState<D06bYourVehicleScreen> createState() => _D06bYourVehicleScreenState();
}

class _D06bYourVehicleScreenState extends ConsumerState<D06bYourVehicleScreen> {
  late final SignupDraft _draft = widget.showcase ? const SignupDraft(vehicle: VehicleKind.cab) : ref.read(signupProvider);
  late final bool _live = !widget.showcase && ref.read(isLiveApiProvider);
  late final VehicleFormController _form = _start();
  bool _saving = false;

  VehicleFormController _start() {
    final d = _draft;
    if (widget.showcase) {
      return VehicleFormController(
          kind: d.vehicle, make: 'Maruti Suzuki', model: 'Wagon R', year: 2021, fuel: FuelType.petrolCng, color: 'White', plate: 'TN 38 DS 4313');
    }
    if (!_live && d.plate.isEmpty) {
      // Mock: the seed driver's vehicle to start from.
      final seed = d.vehicle.isGoods ? Seed.selvam : Seed.karthik;
      return VehicleFormController(
          kind: d.vehicle, model: seed.vehicleModel, year: 2022, fuel: FuelType.forKind(d.vehicle).first, color: seed.vehicleColor, plate: seed.plate);
    }
    return VehicleFormController(
      kind: d.vehicle,
      make: d.vehicleMake,
      model: d.vehicleModel,
      year: d.vehicleYear,
      fuel: d.vehicleFuel,
      color: d.vehicleColor,
      plate: d.plate,
    );
  }

  @override
  void dispose() {
    _form.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (widget.showcase) return showTtSnack(context, kPreviewNote);
    if (_saving || !_form.check()) return;
    FocusScope.of(context).unfocus();
    setState(() => _saving = true);
    ref.read(signupProvider.notifier).update((d) => d.copyWith(
          vehicleMake: _form.make.trim(),
          vehicleModel: _form.model.trim(),
          vehicleYear: _form.year,
          vehicleFuel: _form.fuel,
          vehicleColor: _form.colourText,
          plate: _form.plateText,
        ));
    try {
      await ref.read(signupProvider.notifier).commit();
    } catch (e) {
      if (!mounted) return;
      setState(() => _saving = false);
      showTtSnack(context, e is Exception ? userMessage(e) : 'Something went wrong. Try again.');
      return;
    }
    if (!mounted) return;
    setState(() => _saving = false);
    // The driver exists now: Home, where the verify banner leads to the documents (the Meter and the rest work
    // meanwhile; Go online waits for the admin).
    context.go(Routes.home);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: TtColors.surface,
      appBar: SignupAppBar(title: 'Your vehicle', step: 4, onBack: backOr(context, Routes.personalDetails)),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(
            child: SingleChildScrollView(
              keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
              padding: const EdgeInsets.all(TtSpacing.l),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  VehicleTypeCard(
                    kind: _draft.vehicle,
                    onChange: widget.showcase
                        ? () => showTtSnack(context, kPreviewNote)
                        : () => context.go(Routes.chooseVehicle),
                  ),
                  const SizedBox(height: TtSpacing.l),
                  VehicleFormFields(controller: _form),
                ],
              ),
            ),
          ),
          BottomActions(
            children: [TtButton(label: 'Save and continue', loading: _saving, onPressed: _save)],
          ),
        ],
      ),
    );
  }
}

/// The vehicle type at the top of the vehicle form: picture, type and what it carries, and Change ([onChange]) or
/// "Set at sign-up" when it can't change here.
class VehicleTypeCard extends StatelessWidget {
  const VehicleTypeCard({super.key, required this.kind, this.onChange});

  final VehicleKind kind;
  final VoidCallback? onChange;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    return TtCard(
      padding: const EdgeInsets.symmetric(horizontal: TtSpacing.m, vertical: TtSpacing.s),
      child: Row(children: [
        VehicleArt(kind, width: 64, height: 46),
        const SizedBox(width: TtSpacing.m),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
            Text(kind.label, style: t.bodySemibold),
            Text(capacityText(kind), style: t.caption),
          ]),
        ),
        if (onChange != null)
          TextButton(onPressed: onChange, child: const Text('Change'))
        else
          Text('Set at sign-up', style: t.caption),
      ]),
    );
  }
}
