import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../common/paged_list.dart';
import '../common/widgets.dart';
import '../data/models.dart';
import '../data/staff_api.dart';
import 'driver_screen.dart';

enum _Filter {
  all('All'),
  online('Online'),
  approved('Approved', 'APPROVED'),
  pending('Pending', 'PENDING'),
  onHold('On hold', 'ON_HOLD'),
  rejected('Rejected', 'REJECTED');

  const _Filter(this.label, [this.status]);
  final String label;
  final String? status;
}

class DriversTab extends ConsumerStatefulWidget {
  const DriversTab({super.key});

  @override
  ConsumerState<DriversTab> createState() => _DriversTabState();
}

class _DriversTabState extends ConsumerState<DriversTab> {
  _Filter _filter = _Filter.all;
  String _q = '';

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: const TtAppBar(title: 'Drivers', showBack: false),
    body: Column(
      children: [
        SearchBox(hint: 'Name, phone or number plate', onSearch: (q) => setState(() => _q = q)),
        FilterRow(
          options: _Filter.values,
          selected: _filter,
          labelOf: (f) => f.label,
          onChanged: (f) => setState(() => _filter = f),
        ),
        Expanded(
          child: PagedList<DriverInfo>(
            query: (_filter, _q),
            load: (page) => ref
                .read(staffApiProvider)
                .drivers(
                  page,
                  q: _q.isEmpty ? null : _q,
                  status: _filter.status,
                  online: _filter == _Filter.online ? true : null,
                ),
            emptyIcon: Symbols.person_search_rounded,
            emptyText: 'No drivers here',
            itemBuilder: (context, d) => DriverCard(
              driver: d,
              onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => DriverScreen(id: d.id))),
            ),
          ),
        ),
      ],
    ),
  );
}

/// Searches a moment after the last key, not at each one.
class SearchBox extends StatefulWidget {
  const SearchBox({super.key, required this.hint, required this.onSearch});
  final String hint;
  final ValueChanged<String> onSearch;

  @override
  State<SearchBox> createState() => _SearchBoxState();
}

class _SearchBoxState extends State<SearchBox> {
  Timer? _wait;

  @override
  void dispose() {
    _wait?.cancel();
    super.dispose();
  }

  void _changed(String text) {
    _wait?.cancel();
    _wait = Timer(const Duration(milliseconds: 400), () => widget.onSearch(text.trim()));
  }

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(TtSpacing.gutter, TtSpacing.m, TtSpacing.gutter, 0),
    child: SearchField(
      hint: widget.hint,
      onChanged: _changed,
      leadingIcon: Symbols.search_rounded,
      leadingColor: TtColors.navy500,
      showMic: false,
    ),
  );
}
