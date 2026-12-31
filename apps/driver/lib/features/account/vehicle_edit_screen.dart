import 'package:flutter/material.dart' hide Text;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';
import 'package:tamiltaxi_ui/tr.dart';

import '../../router/routes.dart';
import '../../state/driver_account.dart';
import '../../state/driver_session.dart';
import '../../state/live_helpers.dart';
import '../../state/registration.dart';
import '../onboarding/d06b_your_vehicle_screen.dart';
import '../onboarding/widgets/vehicle_form.dart';
import 'widgets/edit_form_scaffold.dart';

/// What [VehicleEditScreen] opens for.
enum VehicleEditMode {
  /// Account › Vehicle: the details of the vehicle they drive.
  edit,

  /// Account › Vehicle › Change vehicle: another vehicle of the same type (a new plate; the old one stays on record).
  change,

  /// Home's one-time sheet: what driver app 0.1.6 asks that isn't given yet (the date of birth too).
  details,
}

/// D-25b The vehicle form on its own (prefilled from the loaded profile; a spinner, then Retry, until it loads), Save →
/// back. Live, a new number plate needs a new RC check: the driver confirms first; once saved the API puts them back
/// under review (offline, RC to upload again), so the app goes offline and opens Home.
class VehicleEditScreen extends ConsumerStatefulWidget {
  const VehicleEditScreen({super.key, this.mode = VehicleEditMode.edit, this.showcase = false});

  final VehicleEditMode mode;

  /// Opened on its own from the Design gallery: render seed state, start no timers.
  final bool showcase;

  @override
  ConsumerState<VehicleEditScreen> createState() => _VehicleEditScreenState();
}

class _VehicleEditScreenState extends ConsumerState<VehicleEditScreen> {
  /// The profile the form was filled from (null until it loads: nothing seeded is shown or saved).
  DriverProfile? _p;
  VehicleFormController? _form;
  bool _askBirth = false;
  DateTime? _birth;
  bool _saving = false;
  bool _tried = false;

  /// Gallery: signed up before 0.1.6 (no birthday, year or fuel yet).
  static const _sample = DriverProfile(
    id: 'drv-karthik',
    name: 'Karthik S',
    phone: '+91 98430 12345',
    vehicleKind: VehicleKind.scooty,
    vehicleModel: 'Activa 6G',
    vehicleMake: 'Honda',
    vehicleColor: 'Grey',
    plate: 'TN 37 AB 4521',
    rating: 4.8,
    rides: 1240,
    upiId: 'karthik@okaxis',
  );

  DriverProfile get _showcaseProfile =>
      widget.mode == VehicleEditMode.details ? _sample : _sample.copyWith(vehicleYear: 2022, vehicleFuel: FuelType.petrol);

  @override
  void initState() {
    super.initState();
    final p = widget.showcase ? _showcaseProfile : ref.read(driverProfileProvider).value;
    if (p != null) _fill(p);
  }

  void _fill(DriverProfile p) {
    _p = p;
    _form = widget.mode == VehicleEditMode.change ? VehicleFormController(kind: p.vehicleKind) : VehicleFormController.of(p);
    _askBirth = widget.mode == VehicleEditMode.details && p.dateOfBirth == null;
  }

  @override
  void dispose() {
    _form?.dispose();
    super.dispose();
  }

  String get _title => switch (widget.mode) {
        VehicleEditMode.edit => 'Edit vehicle',
        VehicleEditMode.change => 'Change vehicle',
        VehicleEditMode.details => 'Add a few details',
      };

  static String _plateKey(String plate) => plate.replaceAll(RegExp(r'\s'), '').toUpperCase();

  Future<void> _save() async {
    final form = _form;
    if (form == null) return;
    setState(() => _tried = true);
    final formOk = form.check();
    if (!formOk || (_askBirth && _birth == null)) return;
    if (widget.showcase) {
      showTtSnack(context, 'Design preview: nothing is saved');
      return;
    }
    final current = ref.read(driverProfileProvider).value;
    if (current == null) return;
    final newPlate = ref.read(isLiveApiProvider) && _plateKey(form.plateText) != _plateKey(current.plate);
    if (newPlate) {
      final ok = await showTtConfirm(
        context,
        title: 'Change the number plate?',
        message: "Changing the number plate needs a new RC check. You can't go online until an admin verifies it.",
        confirmLabel: 'Change plate',
        cancelLabel: 'Keep the old plate',
        icon: Symbols.directions_car_rounded,
      );
      if (!ok || !mounted) return;
    }
    setState(() => _saving = true);
    try {
      await ref.read(driverProfileProvider.notifier).save(form.applyTo(current).copyWith(dateOfBirth: _birth));
    } on Exception catch (e) {
      if (!mounted) return;
      setState(() => _saving = false);
      showTtSnack(context, e is ApiException && e.status == 409 ? 'This number plate is already registered' : userMessage(e));
      return;
    }
    if (!mounted) return;
    if (newPlate) {
      // Under review again: offline here too (the server already is); Home's verify banner leads to the RC to upload.
      ref
        ..invalidate(driverProfileProvider)
        ..invalidate(kycProvider)
        ..invalidate(driverApprovalProvider);
      await ref.read(driverSessionProvider.notifier).goOffline(tellServer: false);
      if (!mounted) return;
      context.go(Routes.home);
      showTtSnack(context, 'Vehicle saved. Upload the RC of your new vehicle');
      return;
    }
    showTtSnack(context, widget.mode == VehicleEditMode.details ? 'Details saved, thank you' : 'Vehicle details saved', success: true);
    if (context.canPop()) {
      context.pop();
    } else {
      context.go(Routes.vehicleDetails);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    final profile = widget.showcase ? AsyncData(_showcaseProfile) : ref.watch(driverProfileProvider);
    if (_p == null && profile.value != null) _fill(profile.value!);
    final p = _p;
    final form = _form;
    if (p == null || form == null) {
      return EditFormScaffold(
        title: _title,
        loading: true,
        error: profile.hasError ? profile.error : null,
        what: 'your vehicle',
        onRetry: () => ref.invalidate(driverProfileProvider),
        onSave: null,
        children: const [],
      );
    }
    return EditFormScaffold(
      title: _title,
      saving: _saving,
      onSave: _save,
      children: [
        if (widget.mode == VehicleEditMode.details) ...[
          Text('We now ask every driver for their date of birth and a little more about the vehicle.',
              style: t.body.copyWith(color: TtColors.navy700)),
          const SizedBox(height: TtSpacing.l),
        ],
        if (_askBirth) ...[
          BirthDateField(value: _birth, showError: _tried && _birth == null, onChanged: (d) => setState(() => _birth = d)),
          const SizedBox(height: TtSpacing.l),
        ],
        VehicleTypeCard(kind: p.vehicleKind),
        const SizedBox(height: TtSpacing.l),
        VehicleFormFields(controller: form),
        if (widget.mode != VehicleEditMode.details) ...[
          const SizedBox(height: TtSpacing.l),
          Text('A new number plate needs a new RC check before you can go online. Your old vehicle stays on record.',
              style: t.caption),
        ],
      ],
    );
  }
}
