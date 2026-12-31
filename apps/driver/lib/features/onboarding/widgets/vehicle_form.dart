import 'package:flutter/material.dart' hide Text;
import 'package:flutter/services.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';
import 'package:tamiltaxi_ui/tr.dart';

/// What the vehicle form holds (D-06b at sign-up, Account › Vehicle): make and model from the lists for the vehicle
/// type (or typed under Other), model year, fuel as on the RC, colour and the number plate, spaced as it's typed.
class VehicleFormController extends ChangeNotifier {
  VehicleFormController({
    required this.kind,
    String? make,
    String model = '',
    this.year,
    this.fuel,
    String color = '',
    String plate = '',
  })  : make = make ?? '',
        model = model,
        plate = TextEditingController(text: formatPlate(plate)) {
    // Signed up before driver app 0.1.6: "Honda Activa" and no make starts as Honda + Activa.
    if (this.make.isEmpty) {
      final split = splitMake(kind, model);
      if (split != null) {
        this.make = split.$1;
        this.model = split.$2;
      }
    }
    final listed = kVehicleColours.any((c) => c.name.toLowerCase() == color.trim().toLowerCase());
    if (listed || color.trim().isEmpty) {
      colour = kVehicleColours.where((c) => c.name.toLowerCase() == color.trim().toLowerCase()).firstOrNull?.name ?? '';
    } else {
      otherColour = true;
      otherColourText.text = color.trim();
    }
    this.plate.addListener(notifyListeners);
    otherColourText.addListener(notifyListeners);
  }

  /// The form filled from a saved driver.
  factory VehicleFormController.of(DriverProfile p) => VehicleFormController(
        kind: p.vehicleKind,
        make: p.vehicleMake,
        model: p.vehicleModel,
        year: p.vehicleYear,
        fuel: p.vehicleFuel,
        color: p.vehicleColor,
        plate: p.plate,
      );

  final VehicleKind kind;
  String make;
  String model;
  int? year;
  FuelType? fuel;

  /// A colour from [kVehicleColours]; with [otherColour], the one typed in [otherColourText].
  String colour = '';
  bool otherColour = false;
  final TextEditingController otherColourText = TextEditingController();
  final TextEditingController plate;

  /// Errors show once the driver tried to save.
  bool tried = false;

  bool get makeOk => make.trim().length >= 2 && make.trim().length <= 40;
  bool get modelOk => model.trim().length >= 2 && model.trim().length <= 60;
  bool get yearOk => year != null;
  bool get fuelOk => fuel != null;
  bool get plateOk => isValidPlate(plate.text);
  bool get isValid => makeOk && modelOk && yearOk && fuelOk && plateOk;

  String get colourText => (otherColour ? otherColourText.text : colour).trim();
  String get plateText => formatPlate(plate.text);

  void update(void Function(VehicleFormController c) change) {
    change(this);
    notifyListeners();
  }

  /// Shows the errors; true when everything is filled in.
  bool check() {
    tried = true;
    notifyListeners();
    return isValid;
  }

  /// [p] with the details from the form.
  DriverProfile applyTo(DriverProfile p) => p.copyWith(
        vehicleMake: make.trim(),
        vehicleModel: model.trim(),
        vehicleYear: year,
        vehicleFuel: fuel,
        vehicleColor: colourText,
        plate: plateText,
      );

  @override
  void dispose() {
    plate.dispose();
    otherColourText.dispose();
    super.dispose();
  }
}

/// A colour swatch on the form.
class VehicleColour {
  const VehicleColour(this.name, this.color);

  final String name;
  final Color color;
}

/// The common vehicle colours (then Other, typed).
const kVehicleColours = [
  VehicleColour('White', Color(0xFFFFFFFF)),
  VehicleColour('Silver', Color(0xFFC0C6CE)),
  VehicleColour('Grey', Color(0xFF6B7280)),
  VehicleColour('Black', Color(0xFF111827)),
  VehicleColour('Red', Color(0xFFDC2626)),
  VehicleColour('Blue', Color(0xFF2563EB)),
  VehicleColour('Green', Color(0xFF16A34A)),
  VehicleColour('Yellow', Color(0xFFFACC15)),
];

/// Make, model and year, fuel, colour and the number plate (D-06b, Account › Vehicle).
class VehicleFormFields extends StatelessWidget {
  const VehicleFormFields({super.key, required this.controller});

  final VehicleFormController controller;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
        listenable: controller,
        builder: (context, _) {
          final c = controller;
          final t = context.type;
          final fuels = [...FuelType.forKind(c.kind), if (c.fuel != null && !FuelType.forKind(c.kind).contains(c.fuel)) c.fuel!];
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              PickerField(
                label: 'Make',
                value: c.make,
                hint: 'Choose the make',
                errorText: c.tried && !c.makeOk ? 'Choose the make' : null,
                onTap: () async {
                  final picked = await showOptionSheet(
                    context,
                    title: 'Choose the make',
                    options: [for (final m in vehicleMakesFor(c.kind)) m.name],
                    selected: c.make,
                    searchHint: 'Search makes',
                    otherHint: 'Type the make',
                  );
                  if (picked == null || picked == c.make) return;
                  c.update((c) {
                    c.make = picked;
                    c.model = '';
                  });
                },
              ),
              const SizedBox(height: TtSpacing.l),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    flex: 3,
                    child: PickerField(
                      label: 'Model',
                      value: c.model,
                      hint: 'Choose',
                      errorText: c.tried && !c.modelOk ? 'Choose the model' : null,
                      onTap: () async {
                        if (!c.makeOk) {
                          c.check();
                          return;
                        }
                        final picked = await showOptionSheet(
                          context,
                          title: '${c.make} models',
                          options: vehicleModelsFor(c.kind, c.make),
                          selected: c.model,
                          searchHint: 'Search models',
                          otherHint: 'Type the model',
                        );
                        if (picked != null) c.update((c) => c.model = picked);
                      },
                    ),
                  ),
                  const SizedBox(width: TtSpacing.m),
                  Expanded(
                    flex: 2,
                    child: PickerField(
                      label: 'Year',
                      value: c.year?.toString() ?? '',
                      hint: 'Choose',
                      errorText: c.tried && !c.yearOk ? 'Choose the year' : null,
                      onTap: () async {
                        final picked = await showOptionSheet(
                          context,
                          title: 'Model year',
                          options: [for (final y in modelYears()) '$y'],
                          selected: c.year?.toString(),
                        );
                        if (picked != null) c.update((c) => c.year = int.parse(picked));
                      },
                    ),
                  ),
                ],
              ),
              const SizedBox(height: TtSpacing.l),
              _Label('Fuel', error: c.tried && !c.fuelOk),
              const SizedBox(height: 6),
              ChoiceChips<FuelType>(
                options: fuels,
                labelOf: (f) => f.label,
                selected: {?c.fuel},
                onChanged: (f) => c.update((c) => c.fuel = f),
              ),
              if (c.tried && !c.fuelOk) ...[
                const SizedBox(height: 6),
                Text('Choose the fuel on your RC', style: t.caption.copyWith(color: TtColors.error)),
              ],
              const SizedBox(height: TtSpacing.l),
              const _Label('Colour'),
              const SizedBox(height: 6),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final colour in kVehicleColours)
                    _SwatchChip(
                      label: colour.name,
                      color: colour.color,
                      selected: !c.otherColour && c.colour == colour.name,
                      onTap: () => c.update((c) {
                        c.colour = colour.name;
                        c.otherColour = false;
                      }),
                    ),
                  _SwatchChip(
                    label: 'Other',
                    selected: c.otherColour,
                    onTap: () => c.update((c) => c.otherColour = true),
                  ),
                ],
              ),
              if (c.otherColour) ...[
                const SizedBox(height: TtSpacing.m),
                TtTextField(
                  hint: 'Type the colour',
                  controller: c.otherColourText,
                  textCapitalization: TextCapitalization.words,
                  inputFormatters: [LengthLimitingTextInputFormatter(30)],
                ),
              ],
              const SizedBox(height: TtSpacing.l),
              TtTextField(
                label: 'Number plate',
                hint: 'TN 38 DS 4313',
                fieldKey: const ValueKey('plate-field'),
                controller: c.plate,
                textCapitalization: TextCapitalization.characters,
                inputFormatters: [PlateInputFormatter()],
                errorText: c.tried && !c.plateOk ? 'Enter a valid number plate, like TN 38 DS 4313' : null,
                suffix: c.plateOk
                    ? const Icon(Symbols.check_circle_rounded,
                        color: TtColors.success, fill: 1, semanticLabel: 'Valid number plate')
                    : null,
              ),
              if (!(c.tried && !c.plateOk)) ...[
                const SizedBox(height: 6),
                Text('Spaces are added for you as you type.', style: t.caption),
              ],
            ],
          );
        },
      );
}

class _Label extends StatelessWidget {
  const _Label(this.text, {this.error = false});

  final String text;
  final bool error;

  @override
  Widget build(BuildContext context) =>
      Text(text, style: context.type.bodySmallMedium.copyWith(color: error ? TtColors.error : TtColors.navy700));
}

/// A colour chip: a dot of the colour and its name ([color] null: no dot, for Other).
class _SwatchChip extends StatelessWidget {
  const _SwatchChip({required this.label, required this.selected, required this.onTap, this.color});

  final String label;
  final Color? color;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    final fg = selected ? TtColors.coral600 : TtColors.navy700;
    return Semantics(
      selected: selected,
      button: true,
      child: Material(
        color: selected ? TtColors.coral50 : TtColors.surface,
        shape: StadiumBorder(side: BorderSide(color: selected ? TtColors.coral100 : TtColors.divider)),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 40),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                if (color != null) ...[
                  Container(
                    width: 12,
                    height: 12,
                    decoration: BoxDecoration(
                      color: color,
                      shape: BoxShape.circle,
                      border: Border.all(color: TtColors.navy300.withValues(alpha: 0.6)),
                    ),
                  ),
                  const SizedBox(width: 8),
                ],
                Text(label, style: t.bodySmallMedium.copyWith(color: fg, fontWeight: selected ? FontWeight.w600 : null)),
              ]),
            ),
          ),
        ),
      ),
    );
  }
}

/// A field that opens a list to choose from (make, model, year, date of birth): looks like a text field, with a
/// chevron.
class PickerField extends StatefulWidget {
  const PickerField({
    super.key,
    required this.label,
    required this.value,
    required this.onTap,
    this.hint,
    this.errorText,
    this.icon = Symbols.expand_more_rounded,
  });

  final String label;
  final String value;
  final VoidCallback onTap;
  final String? hint;
  final String? errorText;
  final IconData icon;

  @override
  State<PickerField> createState() => _PickerFieldState();
}

class _PickerFieldState extends State<PickerField> {
  late final _text = TextEditingController(text: widget.value);

  @override
  void didUpdateWidget(PickerField old) {
    super.didUpdateWidget(old);
    if (_text.text != widget.value) _text.text = widget.value;
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => TtTextField(
        label: widget.label,
        hint: widget.hint,
        controller: _text,
        readOnly: true,
        onTap: widget.onTap,
        errorText: widget.errorText,
        suffix: Icon(widget.icon, color: TtColors.navy500),
      );
}

/// Spaces a number plate as it's typed ([formatPlate]): `tn38ds4313` → `TN 38 DS 4313`. The cursor stays after the
/// same letter or digit.
class PlateInputFormatter extends TextInputFormatter {
  @override
  TextEditingValue formatEditUpdate(TextEditingValue oldValue, TextEditingValue newValue) {
    final text = formatPlate(newValue.text);
    final cursor = newValue.selection.end.clamp(0, newValue.text.length);
    final typedBefore = newValue.text.substring(0, cursor).replaceAll(RegExp('[^A-Za-z0-9]'), '').length;
    var seen = 0;
    var offset = 0;
    while (offset < text.length && seen < typedBefore) {
      if (text[offset] != ' ') seen++;
      offset++;
    }
    return TextEditingValue(text: text, selection: TextSelection.collapsed(offset: offset));
  }
}

/// A list to choose one from, in a sheet: [options] (filtered by a search box when [searchHint] is set) and, with
/// [otherHint], "Other" to type one that isn't listed. Returns the choice, or null when closed.
Future<String?> showOptionSheet(
  BuildContext context, {
  required String title,
  required List<String> options,
  String? selected,
  String? searchHint,
  String? otherHint,
}) {
  FocusManager.instance.primaryFocus?.unfocus();
  return showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: TtColors.surface,
    shape: const RoundedRectangleBorder(borderRadius: TtRadii.sheetTop),
    builder: (_) => OptionSheet(
      title: title,
      options: options,
      selected: selected,
      searchHint: searchHint,
      otherHint: otherHint,
    ),
  );
}

/// The body of [showOptionSheet] (also shown on its own in the Design gallery).
class OptionSheet extends StatefulWidget {
  const OptionSheet({
    super.key,
    required this.title,
    required this.options,
    this.selected,
    this.searchHint,
    this.otherHint,
  });

  final String title;
  final List<String> options;
  final String? selected;
  final String? searchHint;
  final String? otherHint;

  @override
  State<OptionSheet> createState() => _OptionSheetState();
}

class _OptionSheetState extends State<OptionSheet> {
  final _query = TextEditingController();
  final _focus = FocusNode();

  @override
  void initState() {
    super.initState();
    // Nothing listed (a make typed under Other has no models): straight to typing.
    if (widget.options.isEmpty && widget.otherHint != null) _focus.requestFocus();
  }

  @override
  void dispose() {
    _query.dispose();
    _focus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    final q = _query.text.trim();
    final shown = q.isEmpty ? widget.options : [for (final o in widget.options) if (o.toLowerCase().contains(q.toLowerCase())) o];
    final exact = widget.options.any((o) => o.toLowerCase() == q.toLowerCase());
    final typing = widget.otherHint != null && q.length >= 2 && !exact;
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.8),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const SheetHandle(),
            Padding(
              padding: const EdgeInsets.fromLTRB(TtSpacing.gutter, 0, TtSpacing.gutter, TtSpacing.m),
              child: Text(widget.title, style: t.h2),
            ),
            if (widget.searchHint != null)
              Padding(
                padding: const EdgeInsets.fromLTRB(TtSpacing.gutter, 0, TtSpacing.gutter, TtSpacing.s),
                child: TtTextField(
                  hint: widget.options.isEmpty ? widget.otherHint : widget.searchHint,
                  controller: _query,
                  focusNode: _focus,
                  prefixIcon: Symbols.search_rounded,
                  textCapitalization: TextCapitalization.words,
                  textInputAction: TextInputAction.done,
                  inputFormatters: [LengthLimitingTextInputFormatter(40)],
                  onChanged: (_) => setState(() {}),
                  onSubmitted: (_) {
                    if (typing) Navigator.of(context).pop(q);
                  },
                ),
              ),
            Flexible(
              child: ListView(
                shrinkWrap: true,
                padding: const EdgeInsets.fromLTRB(TtSpacing.gutter, 0, TtSpacing.gutter, TtSpacing.l),
                children: [
                  for (final o in shown) _OptionRow(label: o, selected: o == widget.selected, onTap: () => Navigator.of(context).pop(o)),
                  if (typing)
                    _OptionRow(label: 'Use “$q”', icon: Symbols.add_rounded, onTap: () => Navigator.of(context).pop(q))
                  else if (widget.otherHint != null)
                    _OptionRow(
                      label: 'Other',
                      trailing: widget.otherHint,
                      onTap: () {
                        _query.clear();
                        _focus.requestFocus();
                        setState(() {});
                      },
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _OptionRow extends StatelessWidget {
  const _OptionRow({required this.label, required this.onTap, this.selected = false, this.trailing, this.icon});

  final String label;
  final VoidCallback onTap;
  final bool selected;
  final String? trailing;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    return Semantics(
      selected: selected,
      button: true,
      child: InkWell(
        onTap: onTap,
        child: Container(
          constraints: const BoxConstraints(minHeight: 52),
          decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: TtColors.divider))),
          padding: const EdgeInsets.symmetric(vertical: 12),
          child: Row(children: [
            if (icon != null) ...[
              Icon(icon, size: 20, color: TtColors.coral600),
              const SizedBox(width: TtSpacing.s),
            ],
            Expanded(
              child: Text(label,
                  style: (selected || icon != null ? t.bodySemibold : t.body)
                      .copyWith(color: selected || icon != null ? TtColors.coral600 : TtColors.navy900)),
            ),
            if (trailing != null) Text(trailing!, style: t.caption),
            if (selected) const Icon(Symbols.check_circle_rounded, color: TtColors.coral600, fill: 1, size: 22),
          ]),
        ),
      ),
    );
  }
}

/// Date of birth: opens a date picker limited to 18 to 100 years ago (the API's rule), "As on your licence".
class BirthDateField extends StatelessWidget {
  const BirthDateField({super.key, required this.value, required this.onChanged, this.showError = false, this.now});

  final DateTime? value;
  final ValueChanged<DateTime> onChanged;
  final bool showError;

  /// Today (tests).
  final DateTime? now;

  static const _months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /// "20 May 1990".
  static String label(DateTime d) => '${d.day} ${_months[d.month - 1]} ${d.year}';

  /// The latest birthday that is 18 today.
  static DateTime latest(DateTime today) => DateTime(today.year - 18, today.month, today.day);

  @override
  Widget build(BuildContext context) {
    final t = context.type;
    final today = now ?? DateTime.now();
    final last = latest(today);
    final first = DateTime(today.year - 100, today.month, today.day + 1);
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, mainAxisSize: MainAxisSize.min, children: [
      PickerField(
        label: 'Date of birth',
        value: value == null ? '' : label(value!),
        hint: 'Choose your date of birth',
        icon: Symbols.calendar_month_rounded,
        errorText: showError ? 'Enter your date of birth: you must be 18 or older' : null,
        onTap: () async {
          final start = value ?? DateTime(today.year - 30, today.month, 1);
          final picked = await showDatePicker(
            context: context,
            initialDate: start.isAfter(last) ? last : (start.isBefore(first) ? first : start),
            firstDate: first,
            lastDate: last,
            initialDatePickerMode: value == null ? DatePickerMode.year : DatePickerMode.day,
            helpText: 'Date of birth, as on your licence',
          );
          if (picked != null) onChanged(DateTime(picked.year, picked.month, picked.day));
        },
      ),
      if (!showError) ...[
        const SizedBox(height: 6),
        Text('As on your licence. You must be 18 or older.', style: t.caption),
      ],
    ]);
  }
}
