import 'package:flutter/material.dart' hide Page;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:tamiltaxi_data/tamiltaxi_data.dart';
import 'package:tamiltaxi_ui/tamiltaxi_ui.dart';

import '../data/models.dart';
import '../data/staff_api.dart';

/// A list that loads more as it scrolls, pulls to refresh, and loads again when something changes ([refreshProvider]).
/// Another [query] (filter, search) starts it over.
class PagedList<T> extends ConsumerStatefulWidget {
  const PagedList({
    super.key,
    required this.query,
    required this.load,
    required this.itemBuilder,
    required this.emptyText,
    this.emptyIcon = Symbols.inbox_rounded,
  });

  final Object query;
  final Future<Page<T>> Function(int page) load;
  final Widget Function(BuildContext context, T item) itemBuilder;
  final String emptyText;
  final IconData emptyIcon;

  @override
  ConsumerState<PagedList<T>> createState() => _PagedListState<T>();
}

class _PagedListState<T> extends ConsumerState<PagedList<T>> {
  List<T>? _items;
  int _pages = 0;
  int _total = 0;
  Object? _error;
  bool _isLoadingMore = false;

  /// Answers of an older run (another query, a refresh meanwhile) are dropped.
  int _run = 0;

  @override
  void initState() {
    super.initState();
    _reload();
  }

  @override
  void didUpdateWidget(PagedList<T> old) {
    super.didUpdateWidget(old);
    if (old.query != widget.query) {
      _items = null;
      _pages = 0;
      _reload();
    }
  }

  /// Every page on screen again, keeping the place in the list.
  Future<void> _reload() async {
    final run = ++_run;
    final pages = _pages < 1 ? 1 : _pages;
    try {
      final got = await Future.wait([for (var p = 1; p <= pages; p++) widget.load(p)]);
      if (!mounted || run != _run) return;
      setState(() {
        _items = [for (final p in got) ...p.items];
        _pages = pages;
        _total = got.last.total;
        _error = null;
        _isLoadingMore = false;
      });
    } on Exception catch (e) {
      if (!mounted || run != _run) return;
      setState(() => _error = e);
      if (_items != null) showTtSnack(context, errorText(e));
    }
  }

  Future<void> _more() async {
    final items = _items;
    if (items == null || _isLoadingMore || items.length >= _total) return;
    _isLoadingMore = true;
    final run = _run;
    try {
      final next = await widget.load(_pages + 1);
      if (!mounted || run != _run) return;
      setState(() {
        _items = [...items, ...next.items];
        _pages++;
        // An empty page ends the list even when the total says otherwise.
        _total = next.items.isEmpty ? items.length : next.total;
      });
    } on Exception catch (e) {
      if (mounted && run == _run) showTtSnack(context, errorText(e));
    } finally {
      if (run == _run) _isLoadingMore = false;
    }
  }

  @override
  Widget build(BuildContext context) {
    ref.listen(refreshProvider, (_, _) => _reload());
    final items = _items;
    if (items == null) return _error == null ? const LoadingList() : LoadFailed(error: _error!, onRetry: _retry);
    return RefreshIndicator(
      onRefresh: () {
        // The counts on the tabs and Home come from their own call: keep them in step with the list.
        ref.invalidate(homeProvider);
        return _reload();
      },
      child: NotificationListener<ScrollNotification>(
        onNotification: (n) {
          if (n.metrics.axis == Axis.vertical && n.metrics.extentAfter < 400) _more();
          return false;
        },
        child: items.isEmpty
            ? LayoutBuilder(
                builder: (context, box) => ListView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  children: [
                    SizedBox(
                      height: box.maxHeight,
                      child: Notice(icon: widget.emptyIcon, text: widget.emptyText),
                    ),
                  ],
                ),
              )
            : ListView.separated(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(TtSpacing.gutter, TtSpacing.m, TtSpacing.gutter, TtSpacing.xl),
                itemCount: items.length + (items.length < _total ? 1 : 0),
                separatorBuilder: (_, _) => const SizedBox(height: 10),
                itemBuilder: (context, i) => i < items.length
                    ? widget.itemBuilder(context, items[i])
                    : const Padding(
                        padding: EdgeInsets.all(TtSpacing.l),
                        child: Center(child: CircularProgressIndicator()),
                      ),
              ),
      ),
    );
  }

  void _retry() {
    setState(() => _error = null);
    _reload();
  }
}

/// What to say about a failed call: the API's own message, else that the phone is offline.
String errorText(Object error) {
  if (error is ApiException) return error.message;
  if (error is OfflineException) return 'No internet. Check your connection and try again.';
  return 'Something went wrong. Please try again.';
}

class LoadingList extends StatelessWidget {
  const LoadingList({super.key});

  @override
  Widget build(BuildContext context) => SkeletonShimmer(
    child: ListView(
      physics: const NeverScrollableScrollPhysics(),
      padding: const EdgeInsets.all(TtSpacing.gutter),
      children: [
        for (var i = 0; i < 6; i++)
          const Padding(
            padding: EdgeInsets.only(bottom: 10),
            child: SkeletonBox(height: 84, radius: TtRadii.card),
          ),
      ],
    ),
  );
}

class LoadFailed extends StatelessWidget {
  const LoadFailed({super.key, required this.error, required this.onRetry});
  final Object error;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => Notice(
    icon: error is OfflineException ? Symbols.wifi_off_rounded : Symbols.error_rounded,
    text: errorText(error),
    action: TtButton.secondary(label: 'Try again', expand: false, onPressed: onRetry),
  );
}

/// A centred icon and line for an empty or failed screen.
class Notice extends StatelessWidget {
  const Notice({super.key, required this.icon, required this.text, this.action});
  final IconData icon;
  final String text;
  final Widget? action;

  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsets.all(TtSpacing.xxl),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 44, color: TtColors.navy300),
          const SizedBox(height: TtSpacing.m),
          Text(
            text,
            textAlign: TextAlign.center,
            style: context.type.bodySmall.copyWith(color: TtColors.navy700),
          ),
          if (action != null) ...[const SizedBox(height: TtSpacing.l), action!],
        ],
      ),
    ),
  );
}
