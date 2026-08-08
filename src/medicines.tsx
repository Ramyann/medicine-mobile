import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { InventoryItem, Product } from './pharma-api';
import {
  daysUntil,
  expiryLabel,
  expiryTone,
  radius,
  space,
  toneColors,
  useTheme,
  type Tone,
} from './theme';
import { Banner, Button, Card, EmptyState, Icon, Pill, SearchBox } from './ui';

/** Stock rolled up per product from the cached inventory rows. */
export type ProductStock = {
  batches: InventoryItem[];
  /** Sellable units only — expired batches are excluded, never counted as stock. */
  available: number;
  expiredUnits: number;
  onHand: number;
  reserved: number;
  warehouses: number;
  /** Soonest expiry among the batches a rep may actually sell. */
  soonestExpiry: string | null;
};

export function sellable(batch: InventoryItem) {
  return daysUntil(batch.expiryDate) >= 0 && batch.quantity - batch.reservedQuantity > 0;
}

export function rollUpStock(inventory: InventoryItem[]) {
  const map = new Map<string, ProductStock>();
  for (const row of inventory) {
    const entry =
      map.get(row.productId) ??
      {
        batches: [],
        available: 0,
        expiredUnits: 0,
        onHand: 0,
        reserved: 0,
        warehouses: 0,
        soonestExpiry: null,
      };
    entry.batches.push(row);
    entry.onHand += row.quantity;
    entry.reserved += row.reservedQuantity;
    const free = Math.max(row.quantity - row.reservedQuantity, 0);
    if (daysUntil(row.expiryDate) < 0) entry.expiredUnits += free;
    else entry.available += free;
    map.set(row.productId, entry);
  }
  for (const entry of map.values()) {
    entry.batches.sort((a, b) => daysUntil(a.expiryDate) - daysUntil(b.expiryDate));
    entry.warehouses = new Set(entry.batches.map((batch) => batch.warehouseId)).size;
    entry.soonestExpiry = entry.batches.find(sellable)?.expiryDate ?? null;
  }
  return map;
}

type StockFilter = 'all' | 'in-stock' | 'short-dated' | 'out';

const FILTERS: Array<{ key: StockFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'in-stock', label: 'In stock' },
  { key: 'short-dated', label: 'Short-dated' },
  { key: 'out', label: 'No stock' },
];

/**
 * Catalogue browser. Product identity always renders; stock only appears when
 * the role is allowed to download inventory (medical reps are not).
 */
export function MedicinesScreen({
  products,
  inventory,
  showStock,
  onOpen,
}: {
  products: Product[];
  inventory: InventoryItem[];
  showStock: boolean;
  onOpen: (product: Product) => void;
}) {
  const { palette } = useTheme();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<StockFilter>('all');

  const stock = useMemo(() => rollUpStock(inventory), [inventory]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return products
      .filter((product) => {
        const matchesQuery =
          !needle ||
          `${product.brandName} ${product.genericName} ${product.sku} ${product.strength} ${product.dosageForm}`
            .toLowerCase()
            .includes(needle);
        if (!matchesQuery) return false;
        if (!showStock || filter === 'all') return true;

        const entry = stock.get(product.id);
        const available = entry?.available ?? 0;
        if (filter === 'in-stock') return available > 0;
        if (filter === 'out') return available <= 0;
        return Boolean(
          entry?.batches.some(
            (batch) => sellable(batch) && daysUntil(batch.expiryDate) <= 90,
          ),
        );
      })
      .sort((a, b) => a.brandName.localeCompare(b.brandName));
  }, [products, query, filter, showStock, stock]);

  return (
    <>
      <View>
        <Text style={{ color: palette.text, fontSize: 22, fontWeight: '700' }}>Medicines</Text>
        <Text style={{ color: palette.textMuted, fontSize: 13, lineHeight: 19, marginTop: 4 }}>
          {showStock
            ? 'Search the catalogue and check what is actually on the shelf before you promise it.'
            : 'Search the product catalogue. Stock figures are not available for your role.'}
        </Text>
      </View>

      <SearchBox
        value={query}
        onChangeText={setQuery}
        placeholder="Search brand, generic, SKU or strength"
      />

      {showStock && (
        <View style={{ flexDirection: 'row', gap: space.sm, marginBottom: space.sm }}>
          {FILTERS.map((item) => {
            const active = filter === item.key;
            return (
              <Pressable
                key={item.key}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setFilter(item.key)}
                style={{
                  flex: 1,
                  alignItems: 'center',
                  paddingVertical: 9,
                  borderRadius: radius.md,
                  borderWidth: 1,
                  borderColor: active ? palette.brand : palette.border,
                  backgroundColor: active ? palette.brandSoft : 'transparent',
                }}
              >
                <Text
                  style={{
                    color: active ? palette.brand : palette.textMuted,
                    fontSize: 12,
                    fontWeight: '600',
                  }}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {products.length === 0 ? (
        <Card>
          <EmptyState
            title="No catalogue downloaded"
            description="Synchronise while you have coverage to pull the medicine list onto this phone."
          />
        </Card>
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState
            icon="search"
            title="Nothing matches"
            description={
              query
                ? `No medicine matches “${query}”.`
                : 'No medicine matches the selected stock filter.'
            }
          />
        </Card>
      ) : (
        <View style={{ gap: space.md }}>
          <Text style={{ color: palette.textFaint, fontSize: 12 }}>
            {visible.length} of {products.length} medicines
          </Text>
          {visible.map((product) => (
            <ProductRow
              key={product.id}
              product={product}
              stock={stock.get(product.id)}
              showStock={showStock}
              onPress={() => onOpen(product)}
            />
          ))}
        </View>
      )}
    </>
  );
}

function ProductRow({
  product,
  stock,
  showStock,
  onPress,
}: {
  product: Product;
  stock?: ProductStock;
  showStock: boolean;
  onPress: () => void;
}) {
  const { palette } = useTheme();
  const available = stock?.available ?? 0;

  const stockTone: Tone = available <= 0 ? 'danger' : available <= 20 ? 'warning' : 'success';
  const stockLabel = available <= 0 ? 'No stock' : `${available} available`;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: pressed ? palette.surfaceAlt : palette.surface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: palette.border,
        padding: space.lg,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
      })}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ color: palette.text, fontSize: 15.5, fontWeight: '700' }} numberOfLines={1}>
          {product.brandName}
        </Text>
        <Text style={{ color: palette.textMuted, fontSize: 12.5, marginTop: 2 }} numberOfLines={1}>
          {product.genericName} · {product.strength} · {product.dosageForm}
        </Text>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: space.sm,
            marginTop: space.sm,
          }}
        >
          <Text style={{ color: palette.textFaint, fontSize: 11.5 }}>{product.sku}</Text>
          {showStock && <Pill label={stockLabel} tone={stockTone} dot />}
          {showStock && stock?.soonestExpiry && (
            <Pill
              label={expiryLabel(stock.soonestExpiry)}
              tone={expiryTone(stock.soonestExpiry)}
            />
          )}
          {showStock && (stock?.expiredUnits ?? 0) > 0 && (
            <Pill label={`${stock!.expiredUnits} expired`} tone="danger" />
          )}
        </View>
      </View>
      <Icon name="chevron" size={18} color={palette.textFaint} />
    </Pressable>
  );
}

/** Full record for one medicine, with every batch a rep could sell. */
export function MedicineDetail({
  product,
  inventory,
  showStock,
  canOrder,
  onBack,
  onSelectBatch,
}: {
  product: Product;
  inventory: InventoryItem[];
  showStock: boolean;
  canOrder: boolean;
  onBack: () => void;
  onSelectBatch: (batch: InventoryItem) => void;
}) {
  const { palette } = useTheme();

  const batches = useMemo(
    () =>
      inventory
        .filter((row) => row.productId === product.id)
        .sort((a, b) => daysUntil(a.expiryDate) - daysUntil(b.expiryDate)),
    [inventory, product.id],
  );

  const available = batches.reduce(
    (total, row) => total + (daysUntil(row.expiryDate) < 0 ? 0 : Math.max(row.quantity - row.reservedQuantity, 0)),
    0,
  );
  const reserved = batches.reduce((total, row) => total + row.reservedQuantity, 0);
  const expiredUnits = batches.reduce(
    (total, row) => total + (daysUntil(row.expiryDate) < 0 ? Math.max(row.quantity - row.reservedQuantity, 0) : 0),
    0,
  );
  const shortDated = batches.filter(
    (row) => sellable(row) && daysUntil(row.expiryDate) <= 90,
  ).length;

  const byWarehouse = useMemo(() => {
    const map = new Map<string, { warehouse: string; city?: string; available: number }>();
    for (const row of batches) {
      const entry = map.get(row.warehouseId) ?? {
        warehouse: row.warehouse,
        city: row.city,
        available: 0,
      };
      if (daysUntil(row.expiryDate) >= 0)
        entry.available += Math.max(row.quantity - row.reservedQuantity, 0);
      map.set(row.warehouseId, entry);
    }
    return [...map.values()].sort((a, b) => b.available - a.available);
  }, [batches]);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={onBack}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' }}
      >
        <View style={{ transform: [{ rotate: '180deg' }] }}>
          <Icon name="chevron" size={16} color={palette.brand} />
        </View>
        <Text style={{ color: palette.brand, fontSize: 13.5, fontWeight: '600' }}>
          All medicines
        </Text>
      </Pressable>

      <View>
        <Text style={{ color: palette.text, fontSize: 24, fontWeight: '700' }}>
          {product.brandName}
        </Text>
        <Text style={{ color: palette.textMuted, fontSize: 14, marginTop: 4 }}>
          {product.genericName}
        </Text>
      </View>

      <Card title="Product record">
        <DetailRow label="SKU" value={product.sku} mono />
        <DetailRow label="Strength" value={product.strength} />
        <DetailRow label="Dosage form" value={product.dosageForm} />
        <DetailRow label="Generic name" value={product.genericName} last />
      </Card>

      {!showStock ? (
        <Card>
          <EmptyState
            title="Stock is not shared with your role"
            description="Medical representatives see the catalogue only. Ask a commercial rep or supervisor for availability."
          />
        </Card>
      ) : batches.length === 0 ? (
        <Card>
          <EmptyState
            title="No stock recorded"
            description="This medicine has no batches in the warehouses you can sell from."
          />
        </Card>
      ) : (
        <>
          {expiredUnits > 0 && (
            <Banner
              tone="danger"
              title={`${expiredUnits} expired units on the shelf`}
              message="Expired batches are excluded from availability. Flag them for quarantine — they must not be sold."
            />
          )}

          <Card
            title="Availability"
            subtitle={`Sellable stock across ${byWarehouse.length} warehouse${byWarehouse.length === 1 ? '' : 's'}`}
          >
            <View style={{ flexDirection: 'row', gap: space.md, marginBottom: space.lg }}>
              <Metric label="Available" value={available} tone={available > 0 ? 'success' : 'danger'} />
              <Metric label="Reserved" value={reserved} />
              <Metric
                label="Short-dated"
                value={shortDated}
                tone={shortDated > 0 ? 'warning' : undefined}
              />
            </View>
            {byWarehouse.map((entry) => (
              <View
                key={entry.warehouse}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: 9,
                  borderTopWidth: 1,
                  borderTopColor: palette.border,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: palette.text, fontSize: 14 }}>{entry.warehouse}</Text>
                  {entry.city && (
                    <Text style={{ color: palette.textMuted, fontSize: 11.5, marginTop: 1 }}>
                      {entry.city}
                    </Text>
                  )}
                </View>
                <Text
                  style={{
                    color: entry.available > 0 ? palette.text : palette.danger,
                    fontSize: 14,
                    fontWeight: '700',
                  }}
                >
                  {entry.available}
                </Text>
              </View>
            ))}
          </Card>

          <Card
            title="Batches"
            subtitle={
              canOrder
                ? 'Oldest expiry first. Tap a batch to start an order with it.'
                : 'Oldest expiry first.'
            }
          >
            {batches.map((batch, index) => {
              const batchAvailable = batch.quantity - batch.reservedQuantity;
              const canSell = sellable(batch);
              return (
                <Pressable
                  key={batch.batchId}
                  accessibilityRole="button"
                  disabled={!canOrder || !canSell}
                  onPress={() => onSelectBatch(batch)}
                  style={({ pressed }) => ({
                    paddingVertical: space.md,
                    paddingHorizontal: space.md,
                    borderRadius: radius.md,
                    marginTop: index === 0 ? 0 : space.sm,
                    borderWidth: 1,
                    borderColor: palette.border,
                    backgroundColor: pressed && canOrder && canSell ? palette.surfaceAlt : 'transparent',
                    opacity: canSell ? 1 : 0.6,
                  })}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                    <Text style={{ color: palette.text, fontSize: 14, fontWeight: '600', flex: 1 }}>
                      {batch.batchNumber}
                    </Text>
                    <Pill label={expiryLabel(batch.expiryDate)} tone={expiryTone(batch.expiryDate)} />
                  </View>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginTop: 6,
                    }}
                  >
                    <Text style={{ color: palette.textMuted, fontSize: 12 }}>
                      {batch.warehouse} · expires {batch.expiryDate}
                    </Text>
                    <Text
                      style={{
                        color: batchAvailable > 0 ? palette.text : palette.danger,
                        fontSize: 12.5,
                        fontWeight: '700',
                      }}
                    >
                      {batchAvailable} available
                    </Text>
                  </View>
                  {canOrder && canSell && (
                    <Text style={{ color: palette.brand, fontSize: 12, fontWeight: '600', marginTop: 6 }}>
                      Start an order with this batch →
                    </Text>
                  )}
                  {!canSell && (
                    <Text style={{ color: palette.danger, fontSize: 12, marginTop: 6 }}>
                      {daysUntil(batch.expiryDate) < 0
                        ? 'Expired — quarantine, do not sell.'
                        : 'Fully reserved against open orders.'}
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </Card>

          {canOrder && batches.some(sellable) && (
            <Button
              label="Order the earliest-expiring batch"
              icon="check"
              onPress={() => {
                const first = batches.find(sellable);
                if (first) onSelectBatch(first);
              }}
            />
          )}
        </>
      )}
    </>
  );
}

function DetailRow({
  label,
  value,
  mono,
  last,
}: {
  label: string;
  value: string;
  mono?: boolean;
  last?: boolean;
}) {
  const { palette } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: space.md,
        paddingVertical: 10,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: palette.border,
      }}
    >
      <Text style={{ color: palette.textMuted, fontSize: 13 }}>{label}</Text>
      <Text
        style={{
          color: palette.text,
          fontSize: 13.5,
          fontWeight: '600',
          flexShrink: 1,
          textAlign: 'right',
          letterSpacing: mono ? 0.4 : 0,
        }}
      >
        {value}
      </Text>
    </View>
  );
}

function Metric({ label, value, tone }: { label: string; value: number; tone?: Tone }) {
  const { palette } = useTheme();
  const color = tone ? toneColors(palette, tone).fg : palette.text;
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: palette.surfaceAlt,
        borderRadius: radius.md,
        paddingVertical: space.md,
        alignItems: 'center',
      }}
    >
      <Text style={{ color, fontSize: 18, fontWeight: '700' }}>{value}</Text>
      <Text style={{ color: palette.textMuted, fontSize: 11.5, marginTop: 2 }}>{label}</Text>
    </View>
  );
}
