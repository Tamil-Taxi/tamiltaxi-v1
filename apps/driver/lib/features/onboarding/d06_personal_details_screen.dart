import 'package:flutter/material.dart' hide Text;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';
import 'package:tamiltaxi_ui/tr.dart';

import '../../common/showcase.dart';
import '../../router/routes.dart';
import '../../state/driver_account.dart';
import '../../state/driver_location.dart';
import '../../state/live_helpers.dart';
import 'widgets/signup_widgets.dart';
import 'widgets/vehicle_form.dart';

/// D-06 About you (step 3 of 4): photo (mock), name, date of birth (18 or older, as on the licence), gender, city,
/// emergency contact and the UPI ID that receives fares. Continue keeps them in the sign-up draft and opens D-06b
/// Your vehicle, which creates the driver account.
class D06PersonalDetailsScreen extends ConsumerStatefulWidget {
  const D06PersonalDetailsScreen({super.key, this.showcase = false});

  /// Opened on its own from the Design gallery: render seed state, start no timers.
  final bool showcase;

  @override
  ConsumerState<D06PersonalDetailsScreen> createState() =>
      _D06PersonalDetailsScreenState();
}

class _D06PersonalDetailsScreenState
    extends ConsumerState<D06PersonalDetailsScreen> {
  late final SignupDraft _draft = ref.read(signupProvider);
  late final TextEditingController _name = TextEditingController(
    text: _draft.name,
  );
  late final TextEditingController _emergency = TextEditingController(
    text: _draft.emergencyContact.replaceFirst('+91', '').trim(),
  );
  late final TextEditingController _upi = TextEditingController(
    text: _draft.upiId,
  );
  late final bool _live = ref.read(isLiveApiProvider);

  /// Live API: fields start empty, so errors show only after the first Continue.
  bool _tried = false;
  late Gender _gender = _draft.gender;
  late bool _hasPhoto = _draft.hasPhoto;

  /// Mock: a sample birthday until the driver picks one.
  late DateTime? _birth = _draft.dateOfBirth ?? (_live ? null : DateTime(1994, 3, 14));

  @override
  void dispose() {
    _name.dispose();
    _emergency.dispose();
    _upi.dispose();
    super.dispose();
  }

  bool get _upiValid {
    final v = _upi.text.trim();
    if (_live) return kUpiPattern.hasMatch(v);
    final at = v.indexOf('@');
    return at > 0 && at < v.length - 1;
  }

  bool get _showErrors => !_live || _tried;

  bool get _valid =>
      _name.text.trim().length >= 2 &&
      _birth != null &&
      _upiValid &&
      PhoneInput.digitsOf(_emergency.text).length == 10 &&
      _cityValid;

  String get _initials {
    final parts = _name.text
        .trim()
        .split(RegExp(r'\s+'))
        .where((p) => p.isNotEmpty)
        .toList();
    if (parts.isEmpty) return 'D';
    return parts.take(2).map((p) => p[0].toUpperCase()).join();
  }

  void _continue() {
    if (widget.showcase) return showTtSnack(context, kPreviewNote);
    if (!_valid) {
      setState(() => _tried = true);
      return;
    }
    FocusScope.of(context).unfocus();
    final digits = PhoneInput.digitsOf(_emergency.text);
    ref
        .read(signupProvider.notifier)
        .update(
          (d) => d.copyWith(
            name: _name.text.trim(),
            dateOfBirth: _birth,
            gender: _gender,
            emergencyContact:
                '+91 ${digits.substring(0, 5)} ${digits.substring(5)}',
            upiId: _upi.text.trim(),
            hasPhoto: _hasPhoto,
            cityId: _cityIdIn(_cities),
          ),
        );
    context.push(Routes.yourVehicle);
  }

  /// Where the phone is (its last known position, no prompt; null until known): picks the City.
  LatLng? _here;

  @override
  void initState() {
    super.initState();
    _locate();
  }

  Future<void> _locate() async {
    final fix = await ref.read(driverLocatorProvider).lastKnownFix();
    if (mounted && fix != null) setState(() => _here = fix.point);
  }

  /// The city the driver chose in the City dropdown (null: not changed here).
  String? _picked;

  List<ServiceCity> get _cities => ref.read(serviceCitiesProvider).value ?? const <ServiceCity>[];

  /// The City: the one chosen here, else the saved one, else the only one or the one nearest the phone (null while
  /// unknown: the driver chooses). Sent with the details; the API keeps it as the driver's city. (It used to be the
  /// city nearest the default map centre, which is simply the API's first city.)
  String? _cityIdIn(List<ServiceCity> cities) {
    bool known(String? id) => id != null && cities.any((c) => c.id == id);
    if (known(_picked)) return _picked;
    if (known(_draft.cityId)) return _draft.cityId;
    if (cities.length == 1) return cities.single.id;
    final here = _here;
    return here == null ? null : nearestCity(cities, here)?.id;
  }

  /// A city must be chosen once there are cities to choose from.
  bool get _cityValid => _cities.isEmpty || _cityIdIn(_cities) != null;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    return Scaffold(
      backgroundColor: TtColors.surface,
      appBar: SignupAppBar(title: 'About you', step: 3, onBack: backOr(context, Routes.chooseVehicle)),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(
            child: SingleChildScrollView(
              keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
              padding: const EdgeInsets.fromLTRB(TtSpacing.l, TtSpacing.l, TtSpacing.l, TtSpacing.l),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // Live: the real profile photo is taken on D-07 (an admin approves it).
                  if (!ref.watch(isLiveApiProvider)) ...[
                    _photoRow(t),
                    const SizedBox(height: TtSpacing.l),
                  ],
                  TtTextField(
                    label: 'Full name (as on licence)',
                    controller: _name,
                    textCapitalization: TextCapitalization.words,
                    textInputAction: TextInputAction.next,
                    onChanged: (_) => setState(() {}),
                    errorText: _showErrors && _name.text.trim().length < 2
                        ? 'Enter your name as on your licence'
                        : null,
                  ),
                  const SizedBox(height: TtSpacing.l),
                  BirthDateField(
                    value: _birth,
                    showError: _showErrors && _birth == null,
                    onChanged: (d) => setState(() => _birth = d),
                  ),
                  const SizedBox(height: TtSpacing.l),
                  Text('Gender', style: t.bodySmallMedium.copyWith(color: TtColors.navy700)),
                  const SizedBox(height: 6),
                  ChoiceChips<Gender>(
                    options: const [Gender.male, Gender.female, Gender.preferNotToSay],
                    labelOf: (g) => switch (g) {
                      Gender.male => 'Male',
                      Gender.female => 'Female',
                      Gender.preferNotToSay => 'Other',
                    },
                    selected: {_gender},
                    onChanged: (g) => setState(() => _gender = g),
                  ),
                  const SizedBox(height: TtSpacing.l),
                  _CityDropdown(
                    cities: ref.watch(serviceCitiesProvider).value ?? const <ServiceCity>[],
                    cityId: _cityIdIn(ref.watch(serviceCitiesProvider).value ?? const <ServiceCity>[]),
                    showError: _showErrors && !_cityValid,
                    onChanged: (id) => setState(() => _picked = id),
                  ),
                  const SizedBox(height: TtSpacing.l),
                  PhoneInput(
                    label: 'Emergency contact',
                    controller: _emergency,
                    onChanged: (_) => setState(() {}),
                    errorText: !_showErrors || PhoneInput.digitsOf(_emergency.text).length == 10 ? null : 'Enter a 10-digit number',
                  ),
                  const SizedBox(height: TtSpacing.l),
                  TtTextField(
                    label: 'UPI ID for receiving fares',
                    controller: _upi,
                    keyboardType: TextInputType.emailAddress,
                    textInputAction: TextInputAction.done,
                    onChanged: (_) => setState(() {}),
                    errorText: !_showErrors || _upiValid ? null : 'Enter a valid UPI ID, like name@bank',
                    suffix: _upiValid
                        ? const Icon(Symbols.check_circle_rounded,
                            color: TtColors.success, fill: 1, semanticLabel: 'Valid UPI ID')
                        : null,
                  ),
                  if (_upiValid && !_live) ...[
                    const SizedBox(height: 6),
                    Text('Verified · ${_name.text.trim().toUpperCase()}',
                        style: t.caption.copyWith(color: TtColors.successText, fontWeight: FontWeight.w600)),
                  ],
                ],
              ),
            ),
          ),
          BottomActions(
            children: [
              TtButton(label: 'Continue', onPressed: _valid || _live ? _continue : null),
            ],
          ),
        ],
      ),
    );
  }

  Widget _photoRow(TtTextStyles t) {
    return Semantics(
      button: true,
      label: _hasPhoto ? 'Remove profile photo' : 'Add profile photo',
      excludeSemantics: true,
      child: InkWell(
        borderRadius: TtRadii.cardRadius,
        onTap: () => setState(() => _hasPhoto = !_hasPhoto),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: TtSpacing.xs),
          child: Row(
            children: [
              SizedBox(
                width: 88,
                height: 88,
                child: Stack(
                  children: [
                    if (_hasPhoto)
                      TtAvatar(initials: _initials, size: 84, tone: AvatarTone.dark)
                    else
                      Container(
                        width: 84,
                        height: 84,
                        decoration: const BoxDecoration(color: TtColors.coral50, shape: BoxShape.circle),
                        child: const DashedRing(
                          size: 84,
                          color: TtColors.coral100,
                          strokeWidth: 2,
                          dash: 6,
                          gap: 5,
                          child: Icon(Symbols.person_rounded, color: TtColors.coral600, size: 36),
                        ),
                      ),
                    Positioned(
                      right: 0,
                      bottom: 0,
                      child: Container(
                        width: 32,
                        height: 32,
                        decoration: BoxDecoration(
                          color: TtColors.coral600,
                          shape: BoxShape.circle,
                          border: Border.all(color: Colors.white, width: 2),
                        ),
                        child: Icon(_hasPhoto ? Symbols.edit_rounded : Symbols.photo_camera_rounded,
                            size: 16, color: Colors.white),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: TtSpacing.l),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(_hasPhoto ? 'Profile photo added' : 'Add profile photo', style: t.bodySemibold),
                    Text(_hasPhoto ? 'Tap to remove or retake.' : 'Riders see this. Clear face, no sunglasses.',
                        style: t.bodySmall.copyWith(color: TtColors.navy500)),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// D-06 City: the service cities in a dropdown, the one nearest the phone picked to start with.
class _CityDropdown extends StatelessWidget {
  const _CityDropdown({required this.cities, required this.cityId, required this.showError, required this.onChanged});

  final List<ServiceCity> cities;
  final String? cityId;
  final bool showError;
  final ValueChanged<String?> onChanged;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
      Text('City', style: t.bodySmallMedium.copyWith(color: TtColors.navy700)),
      const SizedBox(height: 6),
      DropdownButtonFormField<String>(
        // A form field reads its first value once: keyed, it follows the suggestion as the cities and the position load.
        key: ValueKey('city-$cityId-${cities.length}'),
        initialValue: cityId,
        isExpanded: true,
        items: [for (final c in cities) DropdownMenuItem(value: c.id, child: Text(c.name))],
        onChanged: cities.isEmpty ? null : onChanged,
        hint: Text(cities.isEmpty ? 'Loading cities…' : 'Choose your city', style: t.body.copyWith(color: TtColors.navy500)),
        icon: const Icon(Symbols.expand_more_rounded, color: TtColors.navy500),
        borderRadius: TtRadii.cardRadius,
        dropdownColor: TtColors.surface,
        style: t.body.copyWith(color: TtColors.navy900),
        decoration: InputDecoration(errorText: showError ? 'Choose the city you drive in' : null),
      ),
    ]);
  }
}
