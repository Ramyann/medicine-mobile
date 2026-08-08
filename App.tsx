import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  Text,
  View,
} from 'react-native';

import {
  addToQueue,
  getCache,
  listQueue,
  listRejected,
  markRejected,
  recordAttempt,
  removeFromQueue,
  retryRejected,
  saveCache,
  type QueueItem,
} from './src/offline-store';
import { MedicineDetail, MedicinesScreen } from './src/medicines';
import {
  isPermanentFailure,
  login,
  request,
  type Hcp,
  type InventoryItem,
  type Pharmacy,
  type Product,
  type SignedInUser,
  type Visit,
} from './src/pharma-api';
import { secureStorage } from './src/secure-storage';
import {
  can,
  expiryLabel,
  expiryTone,
  money,
  radius,
  space,
  ThemeProvider,
  toneColors,
  useTheme,
  type ThemeMode,
} from './src/theme';
import {
  Banner,
  Button,
  Card,
  EmptyState,
  Field,
  Hint,
  Icon,
  Input,
  OptionRow,
  Pill,
  ScrollList,
  SearchBox,
  Stepper,
  initials,
  type IconName,
} from './src/ui';

type Tab = 'commercial' | 'medicines' | 'medical' | 'account';

const DEFAULT_API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000/api';
const TOKEN_KEY = 'pharmaflow_access_token';
const URL_KEY = 'pharmaflow_api_url';
const USER_KEY = 'pharmaflow_user';

const uuid = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
    const value = Math.floor(Math.random() * 16);
    return (character === 'x' ? value : (value & 0x3) | 0x8).toString(16);
  });

const roleLabel = (role: string) =>
  role.replaceAll('_', ' ').replace(/\b\w/g, (character) => character.toUpperCase());

export default function App() {
  return (
    <ThemeProvider>
      <Workspace />
    </ThemeProvider>
  );
}

function Workspace() {
  const { palette, mode, setMode } = useTheme();

  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<SignedInUser | null>(null);
  const [apiUrl, setApiUrl] = useState(DEFAULT_API_URL);
  const [tab, setTab] = useState<Tab>('commercial');
  const [queued, setQueued] = useState(0);
  const [rejected, setRejected] = useState<QueueItem[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<string | null>(null);

  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [hcps, setHcps] = useState<Hcp[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [openProduct, setOpenProduct] = useState<Product | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const [pharmacyId, setPharmacyId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [bonus, setBonus] = useState(0);
  const [price, setPrice] = useState('0');
  const [pharmacyQuery, setPharmacyQuery] = useState('');
  const [batchQuery, setBatchQuery] = useState('');

  const [visitId, setVisitId] = useState('');
  const [notes, setNotes] = useState('');

  const selectedBatch = useMemo(
    () => inventory.find((item) => item.batchId === batchId),
    [inventory, batchId],
  );
  const selectedVisit = useMemo(() => visits.find((item) => item.id === visitId), [visits, visitId]);

  async function loadLocal() {
    const [
      savedToken,
      savedUrl,
      savedUser,
      queue,
      rejectedQueue,
      pharmacyData,
      inventoryData,
      hcpData,
      visitData,
      productData,
    ] = await Promise.all([
      secureStorage.getItem(TOKEN_KEY),
      secureStorage.getItem(URL_KEY),
      secureStorage.getItem(USER_KEY),
      listQueue(),
      listRejected(),
      getCache<Pharmacy[]>('pharmacies'),
      getCache<InventoryItem[]>('inventory'),
      getCache<Hcp[]>('hcps'),
      getCache<Visit[]>('visits'),
      getCache<Product[]>('products'),
    ]);

    if (savedToken) setToken(savedToken);
    if (savedUrl) setApiUrl(savedUrl);
    if (savedUser) {
      const parsed = JSON.parse(savedUser) as SignedInUser;
      setUser(parsed);
      setTab(parsed.role === 'medical_rep' ? 'medical' : 'commercial');
    }
    setQueued(queue.length);
    setRejected(rejectedQueue);
    setPharmacies(pharmacyData ?? []);
    setInventory(inventoryData ?? []);
    setHcps(hcpData ?? []);
    setVisits(visitData ?? []);
    setProducts(productData ?? []);
    setReady(true);
  }

  useEffect(() => {
    void loadLocal();
  }, []);

  async function signIn() {
    setLoginError('');
    setSigningIn(true);
    try {
      const result = await login(apiUrl, email.trim().toLowerCase(), password);
      await Promise.all([
        secureStorage.setItem(TOKEN_KEY, result.accessToken),
        secureStorage.setItem(URL_KEY, apiUrl),
        secureStorage.setItem(USER_KEY, JSON.stringify(result.user)),
      ]);
      setToken(result.accessToken);
      setUser(result.user);
      setTab(result.user.role === 'medical_rep' ? 'medical' : 'commercial');
      setPassword('');
      await synchronize(result.accessToken, result.user, apiUrl, true);
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : 'Unable to sign in.');
    } finally {
      setSigningIn(false);
    }
  }

  function confirmSignOut() {
    Alert.alert(
      queued > 0 ? 'Sign out with unsynced work?' : 'Sign out',
      queued > 0
        ? `${queued} record${queued === 1 ? '' : 's'} are still queued on this phone. They stay saved, but nobody in the office can see them until you sync.`
        : 'You will need your credentials to sign back in.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
      ],
    );
  }

  async function signOut() {
    await Promise.all([secureStorage.deleteItem(TOKEN_KEY), secureStorage.deleteItem(USER_KEY)]);
    setToken(null);
    setUser(null);
  }

  async function refreshQueue() {
    const [pending, refused] = await Promise.all([listQueue(), listRejected()]);
    setQueued(pending.length);
    setRejected(refused);
  }

  /**
   * Uploads are isolated per record. A record the server refuses outright is
   * parked rather than retried forever — otherwise one stale order would block
   * every later order AND every download behind it, leaving the rep working
   * from stock figures that silently stopped updating.
   */
  async function synchronize(
    activeToken = token,
    activeUser = user,
    activeUrl = apiUrl,
    quiet = false,
  ) {
    if (!activeToken || !activeUser) return;
    setSyncing(true);

    let sent = 0;
    let refused = 0;
    let connectionLost: string | null = null;

    try {
      for (const item of await listQueue()) {
        try {
          const payload = JSON.parse(item.payload) as Record<string, unknown>;
          if (item.type === 'sales_order') {
            await request(activeUrl, activeToken, '/sales-orders', 'POST', payload);
          } else if (item.type === 'complete_visit') {
            await request(
              activeUrl,
              activeToken,
              `/medical/visits/${String(payload.visitId)}/complete`,
              'PATCH',
              { notes: payload.notes },
            );
          }
          await removeFromQueue(item.id);
          sent += 1;
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Unknown error.';
          if (isPermanentFailure(error)) {
            // The server will never accept this as-is; park it for a decision.
            await markRejected(item.id, message);
            refused += 1;
          } else {
            // Network or server trouble — keep the record and stop pushing.
            await recordAttempt(item.id, message);
            connectionLost = message;
            break;
          }
        }
      }

      if (!connectionLost) {
        const downloads: Promise<void>[] = [
          request(activeUrl, activeToken, '/pharmacies').then(async (data) => {
            setPharmacies(data as Pharmacy[]);
            await saveCache('pharmacies', data);
          }),
          request(activeUrl, activeToken, '/medical/healthcare-professionals').then(async (data) => {
            setHcps(data as Hcp[]);
            await saveCache('hcps', data);
          }),
          // The catalogue is readable by every role, so every rep can look a medicine up.
          request(activeUrl, activeToken, '/products').then(async (data) => {
            setProducts(data as Product[]);
            await saveCache('products', data);
          }),
        ];

        if (can(activeUser.role, ['commercial_rep', 'admin', 'supervisor']))
          downloads.push(
            request(activeUrl, activeToken, '/inventory').then(async (data) => {
              setInventory(data as InventoryItem[]);
              await saveCache('inventory', data);
            }),
          );
        if (activeUser.role === 'medical_rep')
          downloads.push(
            request(activeUrl, activeToken, '/medical/visits/me').then(async (data) => {
              setVisits(data as Visit[]);
              await saveCache('visits', data);
            }),
          );

        try {
          await Promise.all(downloads);
          setLastSync(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        } catch (error) {
          connectionLost = error instanceof Error ? error.message : 'The server could not be reached.';
        }
      }

      await refreshQueue();

      if (quiet) return;
      if (connectionLost) {
        Alert.alert(
          'Kept safe offline',
          `${sent > 0 ? `${sent} record${sent === 1 ? '' : 's'} went through before the connection dropped. ` : ''}Nothing was lost — everything still on this phone will go next time.`,
        );
      } else if (refused > 0) {
        Alert.alert(
          'Synchronised, with refusals',
          `${sent} record${sent === 1 ? '' : 's'} accepted. ${refused} ${refused === 1 ? 'was' : 'were'} refused by the server and ${refused === 1 ? 'is' : 'are'} waiting for you under Account → Needs attention.`,
        );
      } else {
        Alert.alert('Synchronised', 'Field data and the offline queue are up to date.');
      }
    } finally {
      setSyncing(false);
    }
  }

  const available = selectedBatch ? selectedBatch.quantity - selectedBatch.reservedQuantity : 0;
  const lineTotal = quantity * (Number(price) || 0);

  async function saveOrder() {
    if (!pharmacyId || !selectedBatch)
      return Alert.alert('Incomplete order', 'Choose a pharmacy and a medicine batch first.');
    if (quantity < 1) return Alert.alert('Incomplete order', 'Enter at least one billable unit.');
    if (quantity + bonus > available)
      return Alert.alert(
        'Stock unavailable',
        `Only ${available} units are available in batch ${selectedBatch.batchNumber}.`,
      );

    await addToQueue({
      id: uuid(),
      type: 'sales_order',
      createdAt: new Date().toISOString(),
      payload: JSON.stringify({
        clientRequestId: uuid(),
        pharmacyId,
        warehouseId: selectedBatch.warehouseId,
        lines: [
          {
            productId: selectedBatch.productId,
            batchId: selectedBatch.batchId,
            quantity,
            bonusQuantity: bonus,
            unitPriceIqd: Number(price) || 0,
          },
        ],
      }),
    });

    await refreshQueue();
    setQuantity(1);
    setBonus(0);
    setPrice('0');
    setBatchId('');
    Alert.alert('Saved on this phone', 'The order reserves stock as soon as it reaches the server.');
  }

  async function saveVisit() {
    if (!selectedVisit)
      return Alert.alert('Choose a call', 'Select one of your planned doctor calls.');
    await addToQueue({
      id: uuid(),
      type: 'complete_visit',
      createdAt: new Date().toISOString(),
      payload: JSON.stringify({ visitId: selectedVisit.id, notes }),
    });
    await refreshQueue();
    setNotes('');
    setVisitId('');
    Alert.alert('Saved on this phone', 'The visit report is queued for the next synchronisation.');
  }

  if (!ready) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: palette.navy,
          alignItems: 'center',
          justifyContent: 'center',
          gap: space.lg,
        }}
      >
        <StatusBar style="light" />
        <View
          style={{
            width: 56,
            height: 56,
            borderRadius: radius.lg,
            backgroundColor: palette.brand,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="shield" size={28} color={palette.brandContrast} />
        </View>
        <Text style={{ color: palette.navyText, fontSize: 18, fontWeight: '700' }}>PharmaFlow</Text>
        <Text style={{ color: palette.navyMuted, fontSize: 13 }}>
          Preparing your secure offline workspace…
        </Text>
      </SafeAreaView>
    );
  }

  if (!token || !user) {
    return (
      <LoginScreen
        apiUrl={apiUrl}
        setApiUrl={setApiUrl}
        email={email}
        setEmail={setEmail}
        password={password}
        setPassword={setPassword}
        error={loginError}
        loading={signingIn}
        onLogin={() => void signIn()}
      />
    );
  }

  const isCommercial = can(user.role, ['commercial_rep', 'admin', 'supervisor']);
  const isMedical = can(user.role, ['medical_rep', 'admin', 'supervisor']);
  const tabs: Array<{ key: Tab; label: string; icon: IconName }> = [
    ...(isCommercial ? [{ key: 'commercial' as Tab, label: 'Orders', icon: 'box' as IconName }] : []),
    { key: 'medicines', label: 'Medicines', icon: 'search' },
    ...(isMedical
      ? [{ key: 'medical' as Tab, label: 'Calls', icon: 'stethoscope' as IconName }]
      : []),
    { key: 'account', label: 'Account', icon: 'user' },
  ];
  const activeTab = tabs.some((item) => item.key === tab) ? tab : tabs[0].key;

  const filteredPharmacies = pharmacies.filter((item) =>
    `${item.name} ${item.code} ${item.city}`.toLowerCase().includes(pharmacyQuery.toLowerCase()),
  );
  const filteredBatches = inventory
    .filter((item) => item.quantity - item.reservedQuantity > 0)
    .filter((item) =>
      `${item.productName} ${item.batchNumber} ${item.warehouse}`
        .toLowerCase()
        .includes(batchQuery.toLowerCase()),
    )
    .sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());
  const plannedVisits = visits.filter((visit) => visit.status === 'planned');

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }}>
      <StatusBar style="light" />

      {/* App bar */}
      <View
        style={{
          backgroundColor: palette.navy,
          paddingHorizontal: space.lg,
          paddingTop: space.md,
          paddingBottom: space.lg,
          borderBottomLeftRadius: radius.xl,
          borderBottomRightRadius: radius.xl,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: radius.md,
              backgroundColor: palette.brand,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: palette.brandContrast, fontSize: 13, fontWeight: '800' }}>
              {initials(user.fullName)}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: palette.navyText, fontSize: 16, fontWeight: '700' }}>
              {user.fullName}
            </Text>
            <Text style={{ color: palette.navyMuted, fontSize: 12, marginTop: 1 }}>
              {roleLabel(user.role)}
              {lastSync ? ` · synced ${lastSync}` : ' · not synced yet'}
            </Text>
          </View>
          <Pressable
            accessibilityLabel="Synchronise now"
            onPress={() => void synchronize()}
            disabled={syncing}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: radius.pill,
              backgroundColor: queued > 0 ? palette.warningSoft : 'rgba(255,255,255,0.10)',
              opacity: pressed || syncing ? 0.7 : 1,
            })}
          >
            <Icon
              name="sync"
              size={14}
              color={queued > 0 ? palette.warning : palette.navyText}
            />
            <Text
              style={{
                color: queued > 0 ? palette.warning : palette.navyText,
                fontSize: 12,
                fontWeight: '700',
              }}
            >
              {syncing ? 'Syncing…' : queued > 0 ? `${queued} queued` : 'Synced'}
            </Text>
          </Pressable>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl }}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={syncing}
              onRefresh={() => void synchronize(token, user, apiUrl, true)}
              tintColor={palette.brand}
            />
          }
        >
          {rejected.length > 0 && (
            <Banner
              tone="danger"
              title={`${rejected.length} record${rejected.length === 1 ? '' : 's'} refused`}
              message="The server would not accept these. They are no longer blocking your other work — review them under Account."
              action={
                <Pressable
                  onPress={() => {
                    setOpenProduct(null);
                    setTab('account');
                  }}
                  accessibilityRole="button"
                >
                  <Text style={{ color: palette.danger, fontSize: 12.5, fontWeight: '700' }}>
                    Review
                  </Text>
                </Pressable>
              }
            />
          )}

          {queued > 0 && (
            <Banner
              tone="warning"
              title={`${queued} record${queued === 1 ? '' : 's'} waiting`}
              message="Saved securely on this phone. Pull down or tap sync when you have coverage."
            />
          )}

          {activeTab === 'commercial' && isCommercial && (
            <>
              <View>
                <Text style={{ color: palette.text, fontSize: 22, fontWeight: '700' }}>
                  New pharmacy order
                </Text>
                <Text
                  style={{ color: palette.textMuted, fontSize: 13, lineHeight: 19, marginTop: 4 }}
                >
                  Built from your cached stock list. It stays on this phone until it reaches the
                  server.
                </Text>
              </View>

              <Card title="Pharmacy" subtitle={`${pharmacies.length} accounts cached`}>
                {pharmacies.length === 0 ? (
                  <EmptyState
                    title="No pharmacies downloaded"
                    description="Synchronise while you have coverage to pull your account list."
                  />
                ) : (
                  <>
                    <SearchBox
                      value={pharmacyQuery}
                      onChangeText={setPharmacyQuery}
                      placeholder="Search pharmacy or city"
                    />
                    <ScrollList>
                      {filteredPharmacies.map((item) => (
                        <OptionRow
                          key={item.id}
                          title={item.name}
                          detail={`${item.code} · ${item.city}`}
                          selected={pharmacyId === item.id}
                          onPress={() => setPharmacyId(item.id)}
                        />
                      ))}
                      {filteredPharmacies.length === 0 && (
                        <Hint>No pharmacy matches “{pharmacyQuery}”.</Hint>
                      )}
                    </ScrollList>
                  </>
                )}
              </Card>

              <Card title="Medicine batch" subtitle="Oldest expiry first — sell that stock first">
                {inventory.length === 0 ? (
                  <EmptyState
                    title="No stock downloaded"
                    description="Synchronise to pull the live batch list for your warehouses."
                  />
                ) : (
                  <>
                    <SearchBox
                      value={batchQuery}
                      onChangeText={setBatchQuery}
                      placeholder="Search product or batch"
                    />
                    <ScrollList maxHeight={280}>
                      {filteredBatches.map((item) => (
                        <OptionRow
                          key={item.batchId}
                          title={item.productName}
                          detail={`${item.batchNumber} · ${item.quantity - item.reservedQuantity} available · ${item.warehouse}`}
                          selected={batchId === item.batchId}
                          onPress={() => setBatchId(item.batchId)}
                          meta={
                            <Pill
                              label={expiryLabel(item.expiryDate)}
                              tone={expiryTone(item.expiryDate)}
                            />
                          }
                        />
                      ))}
                      {filteredBatches.length === 0 && (
                        <Hint>No sellable batch matches “{batchQuery}”.</Hint>
                      )}
                    </ScrollList>
                  </>
                )}
              </Card>

              <Card title="Quantity & price">
                <Field label="Billable units">
                  <Stepper value={quantity} onChange={setQuantity} min={1} />
                </Field>
                <Field
                  label="Bonus units"
                  hint={
                    selectedBatch
                      ? `${available} units available in this batch`
                      : 'Select a batch to see availability'
                  }
                  hintTone={selectedBatch && quantity + bonus > available ? 'danger' : undefined}
                >
                  <Stepper value={bonus} onChange={setBonus} min={0} />
                </Field>
                <Field label="Unit price (IQD)" style={{ marginBottom: 0 }}>
                  <Input
                    keyboardType="number-pad"
                    value={price}
                    onChangeText={(text) => setPrice(text.replace(/[^0-9]/g, ''))}
                  />
                </Field>
              </Card>

              <Card padded={false}>
                <View style={{ padding: space.lg, gap: space.md }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ color: palette.textMuted, fontSize: 13 }}>Line total</Text>
                    <Text style={{ color: palette.text, fontSize: 20, fontWeight: '700' }}>
                      {money(lineTotal)}
                    </Text>
                  </View>
                  <Button
                    label="Save order offline"
                    icon="check"
                    onPress={() => void saveOrder()}
                    disabled={!pharmacyId || !selectedBatch}
                  />
                </View>
              </Card>
            </>
          )}

          {activeTab === 'medicines' &&
            (openProduct ? (
              <MedicineDetail
                product={openProduct}
                inventory={inventory}
                showStock={isCommercial}
                canOrder={isCommercial}
                onBack={() => setOpenProduct(null)}
                onSelectBatch={(batch) => {
                  setBatchId(batch.batchId);
                  setBatchQuery(batch.batchNumber);
                  setOpenProduct(null);
                  setTab('commercial');
                }}
              />
            ) : (
              <MedicinesScreen
                products={products}
                inventory={inventory}
                showStock={isCommercial}
                onOpen={setOpenProduct}
              />
            ))}

          {activeTab === 'medical' && isMedical && (
            <>
              <View>
                <Text style={{ color: palette.text, fontSize: 22, fontWeight: '700' }}>
                  Scientific call
                </Text>
                <Text
                  style={{ color: palette.textMuted, fontSize: 13, lineHeight: 19, marginTop: 4 }}
                >
                  Complete a planned doctor call now and report it when you are back in coverage.
                </Text>
              </View>

              <Card
                title="Planned calls"
                subtitle={`${plannedVisits.length} waiting on your report`}
              >
                {plannedVisits.length === 0 ? (
                  <EmptyState
                    icon="stethoscope"
                    title="Nothing planned"
                    description="Your supervisor assigns calls from the dashboard; synchronise to pull them."
                  />
                ) : (
                  <ScrollList maxHeight={300}>
                    {plannedVisits.map((visit) => {
                      const hcp = hcps.find((item) => item.id === visit.healthcareProfessionalId);
                      return (
                        <OptionRow
                          key={visit.id}
                          title={hcp?.fullName ?? 'Healthcare professional'}
                          detail={`${hcp?.specialty ?? 'Scientific call'} · ${new Date(visit.plannedAt).toLocaleDateString()}`}
                          selected={visitId === visit.id}
                          onPress={() => setVisitId(visit.id)}
                          meta={
                            hcp?.classification ? (
                              <Pill
                                label={`Class ${hcp.classification.toUpperCase()}`}
                                tone={hcp.classification.toLowerCase() === 'a' ? 'success' : 'info'}
                              />
                            ) : undefined
                          }
                        />
                      );
                    })}
                  </ScrollList>
                )}
              </Card>

              <Card title="Call notes" subtitle="What was discussed, and what happens next">
                <Input
                  multiline
                  placeholder="Doctor feedback, objections, samples left, agreed follow-up…"
                  value={notes}
                  onChangeText={setNotes}
                />
                <Button
                  label="Complete call offline"
                  icon="check"
                  onPress={() => void saveVisit()}
                  disabled={!selectedVisit}
                  style={{ marginTop: space.lg }}
                />
              </Card>
            </>
          )}

          {activeTab === 'account' && (
            <>
              <View>
                <Text style={{ color: palette.text, fontSize: 22, fontWeight: '700' }}>Account</Text>
                <Text
                  style={{ color: palette.textMuted, fontSize: 13, lineHeight: 19, marginTop: 4 }}
                >
                  Connection, appearance and session controls.
                </Text>
              </View>

              <Card>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                  <View
                    style={{
                      width: 46,
                      height: 46,
                      borderRadius: radius.pill,
                      backgroundColor: palette.brandSoft,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text style={{ color: palette.brand, fontSize: 15, fontWeight: '800' }}>
                      {initials(user.fullName)}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: palette.text, fontSize: 15.5, fontWeight: '700' }}>
                      {user.fullName}
                    </Text>
                    <Text style={{ color: palette.textMuted, fontSize: 12.5, marginTop: 2 }}>
                      {user.email}
                    </Text>
                  </View>
                  <Pill label={roleLabel(user.role)} tone="brand" />
                </View>
              </Card>

              <Card
                title="Synchronisation"
                subtitle={
                  rejected.length > 0
                    ? `${rejected.length} refused · ${queued} still waiting`
                    : queued > 0
                      ? `${queued} record${queued === 1 ? '' : 's'} still on this phone`
                      : 'Everything on this phone has reached the server'
                }
              >
                <View style={{ flexDirection: 'row', gap: space.md, marginBottom: space.lg }}>
                  <Stat label="Pharmacies" value={pharmacies.length} />
                  <Stat label="Medicines" value={products.length} />
                  <Stat label="Batches" value={inventory.length} />
                </View>
                <Button
                  label={syncing ? 'Synchronising…' : 'Synchronise now'}
                  icon="sync"
                  loading={syncing}
                  onPress={() => void synchronize()}
                />
              </Card>

              {rejected.length > 0 && (
                <Card
                  title="Needs attention"
                  subtitle="The server refused these. Fix the cause, then retry — or discard if the sale did not happen."
                >
                  {rejected.map((item, index) => (
                    <View
                      key={item.id}
                      style={{
                        paddingTop: index === 0 ? 0 : space.md,
                        marginTop: index === 0 ? 0 : space.md,
                        borderTopWidth: index === 0 ? 0 : 1,
                        borderTopColor: palette.border,
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                        <Pill
                          label={item.type === 'sales_order' ? 'Order' : 'Visit report'}
                          tone="danger"
                        />
                        <Text style={{ color: palette.textFaint, fontSize: 11.5 }}>
                          {new Date(item.createdAt).toLocaleString()}
                        </Text>
                      </View>
                      <Text
                        style={{
                          color: palette.text,
                          fontSize: 13,
                          lineHeight: 19,
                          marginTop: 6,
                        }}
                      >
                        {item.lastError ?? 'The server refused this record.'}
                      </Text>
                      <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.md }}>
                        <Button
                          label="Try again"
                          variant="secondary"
                          style={{ flex: 1 }}
                          onPress={() => {
                            void retryRejected(item.id).then(refreshQueue);
                          }}
                        />
                        <Button
                          label="Discard"
                          variant="secondary"
                          tone="danger"
                          style={{ flex: 1 }}
                          onPress={() =>
                            Alert.alert(
                              'Discard this record?',
                              'It will be deleted from this phone and never reaches the server.',
                              [
                                { text: 'Keep', style: 'cancel' },
                                {
                                  text: 'Discard',
                                  style: 'destructive',
                                  onPress: () => {
                                    void removeFromQueue(item.id).then(refreshQueue);
                                  },
                                },
                              ],
                            )
                          }
                        />
                      </View>
                    </View>
                  ))}
                </Card>
              )}

              <Card title="Appearance" subtitle="Dark mode helps in warehouses and late rounds">
                <View style={{ flexDirection: 'row', gap: space.sm }}>
                  {(['light', 'dark', 'system'] as ThemeMode[]).map((option) => {
                    const active = mode === option;
                    return (
                      <Pressable
                        key={option}
                        onPress={() => setMode(option)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        style={{
                          flex: 1,
                          alignItems: 'center',
                          paddingVertical: 11,
                          borderRadius: radius.md,
                          borderWidth: 1,
                          borderColor: active ? palette.brand : palette.border,
                          backgroundColor: active ? palette.brandSoft : 'transparent',
                        }}
                      >
                        <Text
                          style={{
                            color: active ? palette.brand : palette.textMuted,
                            fontWeight: '600',
                            fontSize: 13.5,
                            textTransform: 'capitalize',
                          }}
                        >
                          {option}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </Card>

              <Card title="Server address" subtitle="Only change this if IT asks you to">
                <Input
                  value={apiUrl}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                  onChangeText={setApiUrl}
                />
                <Hint>
                  On a physical phone use the LAN address of the server, for example
                  http://192.168.1.20:8000/api
                </Hint>
                <Button
                  label="Save server address"
                  variant="secondary"
                  onPress={() => {
                    void secureStorage.setItem(URL_KEY, apiUrl);
                    Alert.alert('Saved', 'This phone will use the new server address.');
                  }}
                  style={{ marginTop: space.lg }}
                />
              </Card>

              <Button
                label="Sign out"
                variant="secondary"
                tone="danger"
                onPress={confirmSignOut}
              />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Bottom tab bar */}
      <View
        style={{
          flexDirection: 'row',
          backgroundColor: palette.surface,
          borderTopWidth: 1,
          borderTopColor: palette.border,
          paddingTop: 6,
          paddingBottom: Platform.OS === 'ios' ? 2 : 6,
        }}
      >
        {tabs.map((item) => {
          const active = activeTab === item.key;
          return (
            <Pressable
              key={item.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => {
                if (item.key !== 'medicines') setOpenProduct(null);
                setTab(item.key);
              }}
              style={{ flex: 1, alignItems: 'center', paddingVertical: 8, gap: 4 }}
            >
              <Icon
                name={item.icon}
                size={20}
                color={active ? palette.brand : palette.textFaint}
              />
              <Text
                style={{
                  fontSize: 11.5,
                  fontWeight: active ? '700' : '500',
                  color: active ? palette.brand : palette.textFaint,
                }}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  const { palette } = useTheme();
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
      <Text style={{ color: palette.text, fontSize: 18, fontWeight: '700' }}>{value}</Text>
      <Text style={{ color: palette.textMuted, fontSize: 11.5, marginTop: 2 }}>{label}</Text>
    </View>
  );
}

function LoginScreen(props: {
  apiUrl: string;
  setApiUrl: (value: string) => void;
  email: string;
  setEmail: (value: string) => void;
  password: string;
  setPassword: (value: string) => void;
  error: string;
  loading: boolean;
  onLogin: () => void;
}) {
  const { palette } = useTheme();
  const [showAdvanced, setShowAdvanced] = useState(false);
  const danger = toneColors(palette, 'danger');

  return (
    <View style={{ flex: 1, backgroundColor: palette.navy }}>
      <StatusBar style="light" />
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={{ flexGrow: 1 }}
            keyboardShouldPersistTaps="handled"
          >
            <View style={{ paddingHorizontal: space.xl, paddingTop: space.xxl, paddingBottom: space.xl }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: radius.lg,
                    backgroundColor: palette.brand,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon name="shield" size={22} color={palette.brandContrast} />
                </View>
                <View>
                  <Text style={{ color: palette.navyText, fontSize: 17, fontWeight: '700' }}>
                    PharmaFlow
                  </Text>
                  <Text style={{ color: palette.navyMuted, fontSize: 12.5 }}>
                    Mandoub field app
                  </Text>
                </View>
              </View>

              <Text
                style={{
                  color: palette.navyText,
                  fontSize: 27,
                  fontWeight: '700',
                  lineHeight: 34,
                  marginTop: space.xxl,
                }}
              >
                Keep selling when the signal drops.
              </Text>
              <Text
                style={{
                  color: palette.navyMuted,
                  fontSize: 14,
                  lineHeight: 21,
                  marginTop: space.md,
                }}
              >
                Orders and doctor calls are saved on this phone and synchronised the moment you are
                back in coverage.
              </Text>
            </View>

            <View
              style={{
                flex: 1,
                backgroundColor: palette.background,
                borderTopLeftRadius: 26,
                borderTopRightRadius: 26,
                padding: space.xl,
              }}
            >
              <Text style={{ color: palette.text, fontSize: 18, fontWeight: '700' }}>
                Sign in
              </Text>
              <Text
                style={{ color: palette.textMuted, fontSize: 13, lineHeight: 19, marginTop: 4, marginBottom: space.xl }}
              >
                Use the account issued by your administrator.
              </Text>

              <Field label="Work email">
                <Input
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  textContentType="emailAddress"
                  placeholder="name@company.iq"
                  value={props.email}
                  onChangeText={props.setEmail}
                />
              </Field>

              <Field label="Password">
                <Input
                  secureTextEntry
                  textContentType="password"
                  placeholder="••••••••"
                  value={props.password}
                  onChangeText={props.setPassword}
                />
              </Field>

              <Pressable
                onPress={() => setShowAdvanced((value) => !value)}
                accessibilityRole="button"
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: space.md }}
              >
                <Text style={{ color: palette.brand, fontSize: 13, fontWeight: '600' }}>
                  {showAdvanced ? 'Hide server settings' : 'Server settings'}
                </Text>
                <View style={{ transform: [{ rotate: showAdvanced ? '90deg' : '0deg' }] }}>
                  <Icon name="chevron" size={14} color={palette.brand} />
                </View>
              </Pressable>

              {showAdvanced && (
                <Field label="Server address">
                  <Input
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                    value={props.apiUrl}
                    onChangeText={props.setApiUrl}
                  />
                </Field>
              )}

              {props.error ? (
                <View
                  style={{
                    backgroundColor: danger.bg,
                    borderRadius: radius.md,
                    padding: space.md,
                    marginBottom: space.lg,
                  }}
                >
                  <Text style={{ color: danger.fg, fontSize: 13, lineHeight: 18 }}>
                    {props.error}
                  </Text>
                </View>
              ) : null}

              <Button
                label={props.loading ? 'Signing in…' : 'Sign in and synchronise'}
                loading={props.loading}
                onPress={props.onLogin}
                disabled={!props.email || !props.password}
              />

              <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.xl }}>
                <Icon name="shield" size={15} color={palette.brand} />
                <Text
                  style={{ color: palette.textMuted, fontSize: 12, lineHeight: 18, flex: 1 }}
                >
                  Your credentials are stored in this phone&apos;s secure hardware and are never
                  shared between representatives.
                </Text>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}
