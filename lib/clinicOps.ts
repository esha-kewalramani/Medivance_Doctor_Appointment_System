/**
 * MEDIVANCE Clinic Operations Store (Steps 8, 9, 10, 11)
 * Manages Lab & Pharmacy Orders, Medicine Stock Inventory, Uploaded Reports,
 * and Follow-Up schedules with localStorage + BroadcastChannel real-time sync.
 */

export interface InventoryItem {
  id: string;
  name: string;
  keywords: string[];
  unitPrice: number; // PKR per course/pack
  stock: number;
  lowThreshold: number;
}

export interface LabTestCatalogItem {
  id: string;
  name: string;
  price: number; // PKR
}

export interface OrderLineItem {
  name: string;
  quantity: number;
  unitPrice: number;
  inventoryId?: string;
}

export interface ClinicOrder {
  id: string;
  type: "lab" | "pharmacy";
  patientId: string;
  patientName: string;
  doctorName: string;
  appointmentId?: string;
  rxNumber?: string;
  items: OrderLineItem[];
  totalAmount: number;
  status: "pending" | "ready" | "dispensed";
  createdAt: string;
  updatedAt?: string;
}

export interface ClinicOpsState {
  inventory: InventoryItem[];
  orders: ClinicOrder[];
}

const STORAGE_KEY = "mdv:clinic-ops";
const CHANNEL_NAME = "medivance_clinic_ops";

export const LAB_TEST_CATALOG: LabTestCatalogItem[] = [
  { id: "lab-cbc", name: "CBC (Complete Blood Count)", price: 850 },
  { id: "lab-sugar", name: "Blood Sugar (Fasting / Random)", price: 350 },
  { id: "lab-lipid", name: "Lipid Profile", price: 1400 },
  { id: "lab-xray", name: "Chest X-Ray", price: 1200 },
  { id: "lab-ecg", name: "12-Lead ECG", price: 900 },
  { id: "lab-urine", name: "Urine DR", price: 450 },
];

export const DEFAULT_INVENTORY: InventoryItem[] = [
  { id: "inv-aug", name: "Augmentin 625mg", keywords: ["augmentin", "amoxicillin", "co-amoxiclav"], unitPrice: 480, stock: 24, lowThreshold: 6 },
  { id: "inv-pan", name: "Panadol 500mg", keywords: ["panadol", "paracetamol"], unitPrice: 80, stock: 50, lowThreshold: 10 },
  { id: "inv-ome", name: "Omeprazole 20mg (Risek)", keywords: ["omeprazole", "risek"], unitPrice: 220, stock: 18, lowThreshold: 5 },
  { id: "inv-cet", name: "Cetirizine 10mg (Zyrtec)", keywords: ["cetirizine", "zyrtec"], unitPrice: 120, stock: 30, lowThreshold: 8 },
  { id: "inv-bru", name: "Brufen 400mg", keywords: ["brufen", "ibuprofen"], unitPrice: 110, stock: 22, lowThreshold: 6 },
  { id: "inv-azi", name: "Azithromycin 500mg", keywords: ["azithromycin"], unitPrice: 520, stock: 12, lowThreshold: 4 },
];

export function loadClinicOps(): ClinicOpsState {
  if (typeof window === "undefined") {
    return { inventory: DEFAULT_INVENTORY, orders: [] };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { inventory: DEFAULT_INVENTORY, orders: [] };
    const parsed = JSON.parse(raw) as Partial<ClinicOpsState>;
    return {
      inventory: Array.isArray(parsed.inventory) && parsed.inventory.length ? parsed.inventory : DEFAULT_INVENTORY,
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
    };
  } catch {
    return { inventory: DEFAULT_INVENTORY, orders: [] };
  }
}

export function saveClinicOps(state: ClinicOpsState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    if ("BroadcastChannel" in window) {
      const bc = new BroadcastChannel(CHANNEL_NAME);
      bc.postMessage({ type: "OPS_UPDATE", state });
      bc.close();
    }
  } catch {
    // ignore storage quota errors
  }
}

export function subscribeClinicOps(onChange: (state: ClinicOpsState) => void): () => void {
  if (typeof window === "undefined") return () => {};
  let bc: BroadcastChannel | null = null;
  try {
    if ("BroadcastChannel" in window) {
      bc = new BroadcastChannel(CHANNEL_NAME);
      bc.onmessage = (ev) => {
        if (ev.data?.type === "OPS_UPDATE" && ev.data.state) {
          onChange(ev.data.state as ClinicOpsState);
        }
      };
    }
  } catch {
    // ignore BroadcastChannel errors
  }
  const onStorage = (ev: StorageEvent) => {
    if (ev.key === STORAGE_KEY) onChange(loadClinicOps());
  };
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener("storage", onStorage);
    bc?.close();
  };
}

function matchInventory(medName: string, inventory: InventoryItem[]): InventoryItem | undefined {
  const lower = medName.toLowerCase();
  return inventory.find(
    (inv) => lower.includes(inv.name.toLowerCase()) || inv.keywords.some((k) => lower.includes(k))
  );
}

/** Auto-create Pharmacy order from a doctor's issued prescription */
export function createPharmacyOrderFromRx(params: {
  patientId: string;
  patientName: string;
  doctorName: string;
  appointmentId?: string;
  rxNumber?: string;
  medications: Array<{ name: string }>;
}): ClinicOrder | null {
  if (!params.medications.length) return null;
  const state = loadClinicOps();
  const items: OrderLineItem[] = params.medications.map((m) => {
    const inv = matchInventory(m.name, state.inventory);
    return {
      name: m.name,
      quantity: 1,
      unitPrice: inv?.unitPrice ?? 250,
      inventoryId: inv?.id,
    };
  });
  const totalAmount = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const order: ClinicOrder = {
    id: `ord-ph-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: "pharmacy",
    patientId: params.patientId,
    patientName: params.patientName,
    doctorName: params.doctorName,
    appointmentId: params.appointmentId,
    rxNumber: params.rxNumber,
    items,
    totalAmount,
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  saveClinicOps({ ...state, orders: [order, ...state.orders] });
  return order;
}

/** Auto-create Lab order for tests selected during consultation */
export function createLabOrder(params: {
  patientId: string;
  patientName: string;
  doctorName: string;
  appointmentId?: string;
  rxNumber?: string;
  testIds: string[];
}): ClinicOrder | null {
  if (!params.testIds.length) return null;
  const tests = LAB_TEST_CATALOG.filter((t) => params.testIds.includes(t.id));
  if (!tests.length) return null;
  const state = loadClinicOps();
  const items: OrderLineItem[] = tests.map((t) => ({ name: t.name, quantity: 1, unitPrice: t.price }));
  const totalAmount = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const order: ClinicOrder = {
    id: `ord-lab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: "lab",
    patientId: params.patientId,
    patientName: params.patientName,
    doctorName: params.doctorName,
    appointmentId: params.appointmentId,
    rxNumber: params.rxNumber,
    items,
    totalAmount,
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  saveClinicOps({ ...state, orders: [order, ...state.orders] });
  return order;
}

/** Advance order status; when a pharmacy order is dispensed, decrement stock automatically. */
export function advanceOrderStatus(orderId: string, nextStatus: ClinicOrder["status"]): {
  state: ClinicOpsState;
  lowStockNames: string[];
} {
  const cur = loadClinicOps();
  const target = cur.orders.find((o) => o.id === orderId);
  if (!target) return { state: cur, lowStockNames: [] };

  let inventory = cur.inventory;
  const lowStockNames: string[] = [];

  if (target.type === "pharmacy" && nextStatus === "dispensed" && target.status !== "dispensed") {
    inventory = cur.inventory.map((inv) => {
      const used = target.items
        .filter((it) => it.inventoryId === inv.id)
        .reduce((s, it) => s + it.quantity, 0);
      if (!used) return inv;
      const updatedStock = Math.max(0, inv.stock - used);
      if (updatedStock <= inv.lowThreshold) lowStockNames.push(`${inv.name} (${updatedStock} left)`);
      return { ...inv, stock: updatedStock };
    });
  }

  const orders = cur.orders.map((o) =>
    o.id === orderId ? { ...o, status: nextStatus, updatedAt: new Date().toISOString() } : o
  );
  const next: ClinicOpsState = { inventory, orders };
  saveClinicOps(next);
  return { state: next, lowStockNames };
}

/** Restock a medicine item quickly from the Admin panel */
export function restockInventoryItem(inventoryId: string, addQty = 10): ClinicOpsState {
  const cur = loadClinicOps();
  const inventory = cur.inventory.map((inv) =>
    inv.id === inventoryId ? { ...inv, stock: inv.stock + addQty } : inv
  );
  const next: ClinicOpsState = { ...cur, inventory };
  saveClinicOps(next);
  return next;
}

/** Sum pharmacy & lab charges linked to an appointment (used in Step 9: Billing) */
export function getExtraChargesForAppointment(appointmentId: string, patientId: string): {
  labItems: OrderLineItem[];
  pharmacyItems: OrderLineItem[];
  extraTotal: number;
} {
  const state = loadClinicOps();
  const linked = state.orders.filter(
    (o) => (appointmentId && o.appointmentId === appointmentId) || (!o.appointmentId && o.patientId === patientId)
  );
  const labItems = linked.filter((o) => o.type === "lab").flatMap((o) => o.items);
  const pharmacyItems = linked.filter((o) => o.type === "pharmacy").flatMap((o) => o.items);
  const extraTotal = [...labItems, ...pharmacyItems].reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  return { labItems, pharmacyItems, extraTotal };
}
