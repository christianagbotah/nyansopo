import { tenantRoute } from "@/lib/tenant-route";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { opsAuth } from "@/lib/ops-auth";
import { receiptSchool, posSaleReceipt } from "@/lib/receipt-payload";
import { nextReceiptNo } from "@/lib/codes";
import { postPayment } from "@/lib/accounting";

// ── GET /api/school/[id]/ops/inventory — items, movements, suppliers ──
async function GET_impl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: schoolId } = await params;
  const url = new URL(req.url);
  const auth = await opsAuth(req, schoolId, "GET", { perms: ["inventory.view"] });
  if (!auth.ok) return auth.res;

  const items = await db.inventoryItem.findMany({ where: { schoolId }, orderBy: { name: "asc" } });
  const movements = await db.stockMovement.findMany({
    where: { schoolId },
    orderBy: { createdAt: "desc" },
    take: 80,
    include: { item: true, student: true },
  });
  const suppliers = await db.supplier.findMany({ where: { schoolId }, orderBy: { name: "asc" } });
  // wave 93 — school-defined inventory item categories
  const itemCategories = await db.customCategory.findMany({ where: { schoolId, kind: "INVENTORY", active: true }, orderBy: { name: "asc" } });

  const stockValue = items.reduce((s, i) => s + i.stockQty * i.unitCostCents, 0);
  const lowStock = items.filter((i) => i.stockQty < i.reorderLevel);
  const students = await db.enrollment.findMany({ where: { schoolId, status: "ACTIVE" }, include: { student: true, classroom: true }, orderBy: { classroom: { name: "asc" } } });

  // purchase orders (restocking)
  const purchaseOrders = await db.purchaseOrder.findMany({ where: { schoolId }, orderBy: { createdAt: "desc" }, take: 30, include: { supplier: true } });

  // returns (refunds): RETURN movements carrying a saleNo
  const returnLines = await db.stockMovement.findMany({
    where: { schoolId, type: "RETURN", saleNo: { not: null } },
    orderBy: { createdAt: "desc" }, take: 60, include: { item: true },
  });
  const returnMap: Record<string, { saleNo: string; buyer: string; refunded: number; at: string; lines: { item: string; qty: number; amount: number }[] }> = {};
  for (const l of returnLines) {
    const no = l.saleNo!;
    returnMap[no] ??= { saleNo: no, buyer: l.partyName ?? "—", refunded: 0, at: l.createdAt.toISOString(), lines: [] };
    returnMap[no].refunded += l.amountCents ?? 0;
    returnMap[no].lines.push({ item: l.item.name, qty: Math.abs(l.qty), amount: l.amountCents ?? 0 });
  }
  const returns = Object.values(returnMap).sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 12);
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const returns30 = returnLines.filter((l) => l.createdAt >= monthStart).reduce((s, l) => s + (l.amountCents ?? 0), 0);

  // counter sales (POS): group ISSUE movements carrying a saleNo.
  // wave 93 — with from/to the query widens into the full sales-history window
  // (default keeps the recent-24 feed the POS tab shows).
  const salesFrom = url.searchParams.get("from");
  const salesTo = url.searchParams.get("to");
  const salesRange = salesFrom || salesTo
    ? {
        ...(salesFrom && /^\d{4}-\d{2}-\d{2}$/.test(salesFrom) ? { gte: new Date(`${salesFrom}T00:00:00.000Z`) } : {}),
        ...(salesTo && /^\d{4}-\d{2}-\d{2}$/.test(salesTo) ? { lte: new Date(`${salesTo}T23:59:59.999Z`) } : {}),
      }
    : undefined;
  const saleLines = await db.stockMovement.findMany({
    where: { schoolId, type: "ISSUE", saleNo: { not: null }, ...(salesRange ? { createdAt: salesRange } : {}) },
    orderBy: { createdAt: "desc" },
    take: salesRange ? 2000 : 240,
    include: { item: true },
  });
  const saleMap: Record<string, { saleNo: string; buyer: string; method: string; total: number; at: string; lines: { item: string; qty: number; amount: number }[] }> = {};
  for (const l of saleLines) {
    const no = l.saleNo!;
    saleMap[no] ??= {
      saleNo: no, buyer: l.partyName ?? "Walk-in", method: "",
      total: 0, at: l.createdAt.toISOString(), lines: [],
    };
    saleMap[no].total += l.amountCents ?? 0;
    saleMap[no].lines.push({ item: l.item.name, qty: Math.abs(l.qty), amount: l.amountCents ?? 0 });
    if (l.note?.startsWith("METHOD:")) saleMap[no].method = l.note.slice(7);
  }
  const sales = Object.values(saleMap).sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, salesRange ? 400 : 24);
  const monthStart2 = new Date(); monthStart2.setDate(1); monthStart2.setHours(0, 0, 0, 0);
  const salesMonth = saleLines.filter((l) => l.createdAt >= monthStart2).reduce((s, l) => s + (l.amountCents ?? 0), 0);

  return NextResponse.json({
    items: items.map((i) => ({ id: i.id, name: i.name, sku: i.sku, category: i.category, unit: i.unit, unitCost: i.unitCostCents, sellPrice: i.sellPriceCents, stockQty: i.stockQty, reorderLevel: i.reorderLevel, location: i.location })),
    movements: movements.map((m) => ({
      id: m.id, item: m.item.name, itemId: m.itemId, type: m.type, qty: m.qty,
      unitCost: m.unitCostCents, partyType: m.partyType, partyName: m.partyName,
      student: m.student ? `${m.student.firstName} ${m.student.lastName}` : null,
      chargedToInvoice: m.chargedToInvoice, note: m.note, createdAt: m.createdAt,
    })),
    suppliers: suppliers.map((s) => ({ id: s.id, name: s.name, phone: s.phone, email: s.email, itemsSupplied: s.itemsSupplied, notes: s.notes })),
    itemCategories: itemCategories.map((c) => ({ id: c.id, name: c.name })),
    stats: { stockValue, lowStock: lowStock.length, items: items.length, movements: movements.length, salesMonth, salesCount: sales.length, returns30, pendingOrders: purchaseOrders.filter((p) => p.status === "PENDING").length, pendingOrdersValue: purchaseOrders.filter((p) => p.status === "PENDING").reduce((s, p) => s + p.totalCents, 0) },
    lowStockItems: lowStock.map((i) => ({ id: i.id, name: i.name, stockQty: i.stockQty, reorderLevel: i.reorderLevel, unit: i.unit })),
    students: students.map((e) => ({ id: e.studentId, name: `${e.student.firstName} ${e.student.lastName}`, classroom: e.classroom.name })),
    sales,
    returns,
    purchaseOrders: purchaseOrders.map((p) => ({
      id: p.id, poNo: p.poNo, supplier: p.supplier?.name ?? "—", lines: JSON.parse(p.linesJson) as { itemId: string; name: string; qty: number; unitCostCents: number }[],
      total: p.totalCents, status: p.status, expectedAt: p.expectedDate, receivedAt: p.receivedAt, createdByName: p.createdByName, note: p.note, createdAt: p.createdAt,
    })),
  });
}
export const GET = tenantRoute(GET_impl);

// ── POST /api/school/[id]/ops/inventory ──
async function POST_impl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: schoolId } = await params;
  const body = await req.json().catch(() => ({}));
  const action: string = body.action;
  const auth = await opsAuth(req, schoolId, "POST", { perms: action === "sale" ? ["inventory.pos", "inventory.manage"] : ["inventory.manage"] });
  if (!auth.ok) return auth.res;
  const user = auth.user;

  // ── wave 93 — school-defined inventory item categories ──
  if (action === "item-cat-save") {
    const { id, name } = body;
    const trimmed = (name ?? "").toString().trim();
    if (!trimmed) return NextResponse.json({ error: "Category name is required" }, { status: 400 });
    if (trimmed.length > 40) return NextResponse.json({ error: "Keep the category name under 40 characters" }, { status: 400 });
    if (id) {
      const existing = await db.customCategory.findUnique({ where: { id } });
      if (!existing || existing.schoolId !== schoolId || existing.kind !== "INVENTORY") return NextResponse.json({ error: "Category not found" }, { status: 404 });
      const cat = await db.customCategory.update({ where: { id }, data: { name: trimmed, active: typeof body.active === "boolean" ? body.active : existing.active } });
      return NextResponse.json({ category: cat });
    }
    const cat = await db.customCategory.create({ data: { schoolId, kind: "INVENTORY", name: trimmed } }).catch(() => null);
    if (!cat) return NextResponse.json({ error: `"${trimmed}" is already a category` }, { status: 409 });
    return NextResponse.json({ category: cat });
  }

  if (action === "item-cat-delete") {
    const existing = await db.customCategory.findUnique({ where: { id: body.id } });
    if (!existing || existing.schoolId !== schoolId || existing.kind !== "INVENTORY") return NextResponse.json({ error: "Category not found" }, { status: 404 });
    await db.customCategory.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true });
  }

  if (action === "save-item") {
    const { id, name, sku, category, unit, unitCostCents, sellPriceCents, reorderLevel, location, initialQty } = body;
    if (!name) return NextResponse.json({ error: "Item name is required" }, { status: 400 });
    const data = {
      name, sku: sku || null, category: category ?? "OTHER", unit: unit || "pcs",
      unitCostCents: Number(unitCostCents) || 0, sellPriceCents: sellPriceCents ? Number(sellPriceCents) : null,
      reorderLevel: Number(reorderLevel) || 10, location: location || null,
    };
    let item;
    if (id) {
      // wave 87 — school-scoped update: an item id from another school must 404
      const existing = await db.inventoryItem.findUnique({ where: { id } });
      if (!existing || existing.schoolId !== schoolId) return NextResponse.json({ error: "Item not found" }, { status: 404 });
      item = await db.inventoryItem.update({ where: { id }, data });
    } else {
      item = await db.inventoryItem.create({ data: { ...data, schoolId, stockQty: Number(initialQty) || 0 } });
    }
    return NextResponse.json({ item });
  }

  // wave 87 — mis-created items can be removed, but only before any stock or
  // movement history exists (an item with stock/movements must be corrected
  // via movements so the ledger stays truthful).
  if (action === "delete-item") {
    const item = await db.inventoryItem.findUnique({ where: { id: body.id } });
    if (!item || item.schoolId !== schoolId) return NextResponse.json({ error: "Item not found" }, { status: 404 });
    if (item.stockQty !== 0) return NextResponse.json({ error: "Item still has stock — issue or adjust it to zero first" }, { status: 400 });
    const movements = await db.stockMovement.count({ where: { itemId: item.id } });
    if (movements > 0) return NextResponse.json({ error: `Item has ${movements} stock movement${movements > 1 ? "s" : ""} on record and cannot be deleted` }, { status: 400 });
    await db.inventoryItem.delete({ where: { id: item.id } });
    return NextResponse.json({ ok: true });
  }

  if (action === "movement") {
    const { itemId, type, qty, unitCostCents, partyType, partyName, studentId, chargedToInvoice, note } = body;
    const item = await db.inventoryItem.findUnique({ where: { id: itemId } });
    if (!item || item.schoolId !== schoolId) return NextResponse.json({ error: "Item not found" }, { status: 404 });
    const q = Number(qty);
    if (!q) return NextResponse.json({ error: "Quantity is required" }, { status: 400 });
    const signed = type === "ISSUE" ? -Math.abs(q) : Math.abs(q);
    if (item.stockQty + signed < 0) return NextResponse.json({ error: `Only ${item.stockQty} ${item.unit} in stock` }, { status: 400 });
    const mv = await db.stockMovement.create({
      data: { itemId, schoolId, type, qty: signed, unitCostCents: unitCostCents ? Number(unitCostCents) : item.unitCostCents, partyType: partyType ?? null, partyName: partyName ?? null, studentId: studentId ?? null, chargedToInvoice: !!chargedToInvoice, note: note ?? null },
    });
    const updated = await db.inventoryItem.update({ where: { id: itemId }, data: { stockQty: { increment: signed } } });

    // charge the issue to the learner's current-term invoice
    let invoiceLine: { id: string; invoiceId: string; name: string; amountCents: number } | null = null;
    if (type === "ISSUE" && chargedToInvoice && studentId) {
      const price = item.sellPriceCents ?? item.unitCostCents;
      const term = await db.term.findFirst({ where: { isCurrent: true, academicYear: { schoolId } } });
      const invoice = term ? await db.invoice.findFirst({ where: { schoolId, termId: term.id, studentId } }) : null;
      if (invoice) {
        const lineName = `${item.name}${Math.abs(signed) > 1 ? ` ×${Math.abs(signed)}` : ""}`;
        invoiceLine = await db.invoiceItem.create({ data: { invoiceId: invoice.id, name: lineName, amountCents: price * Math.abs(signed) } });
        const total = invoice.totalCents + price * Math.abs(signed);
        await db.invoice.update({
          where: { id: invoice.id },
          data: { totalCents: total, status: invoice.paidCents >= total - invoice.discountCents ? "PAID" : invoice.paidCents > 0 ? "PARTIAL" : "UNPAID" },
        });
      }
    }
    void user;
    return NextResponse.json({ movement: mv, item: updated, invoiceLine });
  }

  // ── counter sale (POS): multi-item cart, cash or MoMo, stock decremented ──
  if (action === "sale") {
    const { lines, buyerName, studentId, method } = body; // lines: [{ itemId, qty }]
    if (!Array.isArray(lines) || lines.length === 0) return NextResponse.json({ error: "Cart is empty" }, { status: 400 });
    let buyer = (buyerName ?? "").toString().trim();
    let student: { id: string; firstName: string; lastName: string } | null = null;
    if (studentId) {
      student = await db.student.findUnique({ where: { id: studentId } });
      if (!student) return NextResponse.json({ error: "Learner not found" }, { status: 404 });
      buyer = `${student.firstName} ${student.lastName}`;
    }
    if (!buyer) buyer = "Walk-in customer";
    // validate all lines first
    const prepared: { item: { id: string; name: string; sellPriceCents: number | null; unitCostCents: number; stockQty: number; unit: string }; qty: number }[] = [];
    for (const l of lines) {
      const item = await db.inventoryItem.findUnique({ where: { id: l.itemId } });
      if (!item || item.schoolId !== schoolId) return NextResponse.json({ error: "Item not found" }, { status: 404 });
      const qty = Math.floor(Number(l.qty));
      if (!qty || qty <= 0) return NextResponse.json({ error: `Invalid quantity for ${item.name}` }, { status: 400 });
      if (item.sellPriceCents === null) return NextResponse.json({ error: `${item.name} is not for sale (internal use only)` }, { status: 400 });
      if (item.stockQty < qty) return NextResponse.json({ error: `Only ${item.stockQty} ${item.unit} of ${item.name} left` }, { status: 400 });
      prepared.push({ item, qty });
    }
    const total = prepared.reduce((s, p) => s + (p.item.sellPriceCents ?? 0) * p.qty, 0);
    const seq = (await db.stockMovement.count({ where: { schoolId, saleNo: { not: null } } })) + 1001;
    const saleNo = `SLR-${String(seq).padStart(4, "0")}`;
    const payMethod = method ?? "CASH";
    const now = new Date();
    for (const p of prepared) {
      const mv = await db.stockMovement.create({
        data: {
          itemId: p.item.id, schoolId, type: "ISSUE", qty: -p.qty, unitCostCents: p.item.sellPriceCents,
          partyType: "SALE", partyName: buyer, studentId: student?.id ?? null,
          saleNo, amountCents: (p.item.sellPriceCents ?? 0) * p.qty, note: `METHOD:${payMethod}`,
        },
      });
      await db.inventoryItem.update({ where: { id: p.item.id }, data: { stockQty: { decrement: p.qty } } });
      void mv;
    }
    // record as a formal payment so the receipt can be reprinted from history
    const posPayment = await db.payment.create({
      data: { receiptNo: await nextReceiptNo(), studentId: student?.id ?? null, category: "POS", schoolId, amountCents: total, method: payMethod, reference: saleNo, receivedByName: user.fullName, paidAt: now },
    });
    // wave 95 — the posting spine: POS sale → Dr funding, Cr Store & Uniform Sales
    await postPayment(posPayment);
    const school = await receiptSchool(db, schoolId);
    const saleLines = prepared.map((p) => ({ item: p.item.name, qty: p.qty, amount: (p.item.sellPriceCents ?? 0) * p.qty }));
    const receipt = posSaleReceipt(school, { saleNo, buyer, method: payMethod, total, lines: saleLines, at: now.toISOString() });
    return NextResponse.json({
      sale: { saleNo, buyer, method: payMethod, total, lines: saleLines },
      receipt,
    });
  }

  if (action === "save-supplier") {
    const { id, name, phone, email, itemsSupplied, notes } = body;
    if (!name) return NextResponse.json({ error: "Supplier name is required" }, { status: 400 });
    const data = { name, phone: phone || null, email: email || null, itemsSupplied: itemsSupplied || null, notes: notes || null };
    let sup;
    if (id) {
      // wave 87 — school-scoped update: a supplier id from another school must 404
      const existing = await db.supplier.findUnique({ where: { id } });
      if (!existing || existing.schoolId !== schoolId) return NextResponse.json({ error: "Supplier not found" }, { status: 404 });
      sup = await db.supplier.update({ where: { id }, data });
    } else {
      sup = await db.supplier.create({ data: { ...data, schoolId } });
    }
    return NextResponse.json({ supplier: sup });
  }

  if (action === "delete-supplier") {
    // wave 87 — school-scoped delete (was an unscoped delete-by-id)
    const sup = await db.supplier.findUnique({ where: { id: body.id } });
    if (!sup || sup.schoolId !== schoolId) return NextResponse.json({ error: "Supplier not found" }, { status: 404 });
    await db.supplier.delete({ where: { id: sup.id } });
    return NextResponse.json({ ok: true });
  }

  // ── record a return/refund against a prior counter sale ──
  if (action === "return") {
    const { saleNo, lines } = body; // lines: [{ itemId?, name?, qty }]
    const priorLines = await db.stockMovement.findMany({ where: { schoolId, saleNo, type: "ISSUE" }, include: { item: true } });
    if (!priorLines.length) return NextResponse.json({ error: "Sale not found" }, { status: 404 });
    const buyer = priorLines[0].partyName ?? "Walk-in";
    const itemByKey: Record<string, typeof priorLines[0]["item"]> = {};
    priorLines.forEach((l) => { itemByKey[l.itemId] = l.item; itemByKey[l.item.name] = l.item; });
    const prepared: { item: { id: string; name: string; sellPriceCents: number | null; unitCostCents: number; unit: string }; qty: number }[] = [];
    for (const l of lines ?? []) {
      const item = l.itemId ? itemByKey[l.itemId] : l.name ? itemByKey[l.name] : null;
      if (!item) return NextResponse.json({ error: `Item not on sale ${saleNo}` }, { status: 400 });
      const qty = Math.floor(Number(l.qty));
      if (!qty || qty <= 0) return NextResponse.json({ error: `Invalid quantity for ${item.name}` }, { status: 400 });
      prepared.push({ item, qty });
    }
    if (!prepared.length) return NextResponse.json({ error: "Select at least one item to return" }, { status: 400 });
    let refunded = 0;
    for (const p of prepared) {
      const price = p.item.sellPriceCents ?? p.item.unitCostCents;
      refunded += price * p.qty;
      await db.stockMovement.create({
        data: { itemId: p.item.id, schoolId, type: "RETURN", qty: p.qty, unitCostCents: price, partyType: "SALE", partyName: buyer, saleNo, amountCents: price * p.qty, note: "REFUND" },
      });
      await db.inventoryItem.update({ where: { id: p.item.id }, data: { stockQty: { increment: p.qty } } });
    }
    return NextResponse.json({ ok: true, saleNo, buyer, refunded, lines: prepared.map((p) => ({ item: p.item.name, qty: p.qty, amount: (p.item.sellPriceCents ?? p.item.unitCostCents) * p.qty })) });
  }

  // ── purchase orders ──
  if (action === "create-po") {
    const { supplierId, lines, expectedDate, note } = body; // lines: [{ itemId, qty, unitCostCents }]
    if (!Array.isArray(lines) || !lines.length) return NextResponse.json({ error: "Add at least one line" }, { status: 400 });
    const prepared: { itemId: string; name: string; qty: number; unitCostCents: number }[] = [];
    for (const l of lines) {
      const item = await db.inventoryItem.findUnique({ where: { id: l.itemId } });
      if (!item || item.schoolId !== schoolId) return NextResponse.json({ error: "Item not found" }, { status: 404 });
      const qty = Math.floor(Number(l.qty));
      if (!qty || qty <= 0) return NextResponse.json({ error: `Invalid quantity for ${item.name}` }, { status: 400 });
      prepared.push({ itemId: item.id, name: item.name, qty, unitCostCents: Number(l.unitCostCents) || item.unitCostCents });
    }
    const total = prepared.reduce((s, p) => s + p.qty * p.unitCostCents, 0);
    const seq = (await db.purchaseOrder.count({ where: { schoolId } })) + 101;
    const po = await db.purchaseOrder.create({
      data: {
        schoolId, poNo: `PO-${String(seq).padStart(4, "0")}`, supplierId: supplierId || null,
        linesJson: JSON.stringify(prepared), totalCents: total, status: "PENDING",
        expectedDate: expectedDate ? new Date(expectedDate) : null, createdByName: user.fullName, note: note || null,
      },
    });
    return NextResponse.json({ po });
  }

  if (action === "receive-po") {
    const po = await db.purchaseOrder.findUnique({ where: { id: body.id } });
    if (!po || po.schoolId !== schoolId) return NextResponse.json({ error: "PO not found" }, { status: 404 });
    if (po.status !== "PENDING") return NextResponse.json({ error: "PO is not pending" }, { status: 400 });
    const lines = JSON.parse(po.linesJson) as { itemId: string; name: string; qty: number; unitCostCents: number }[];
    for (const l of lines) {
      await db.stockMovement.create({
        data: { itemId: l.itemId, schoolId, type: "PURCHASE", qty: l.qty, unitCostCents: l.unitCostCents, partyType: "SUPPLIER", partyName: po.supplierId ? (await db.supplier.findUnique({ where: { id: po.supplierId } }))?.name ?? null : null, note: po.poNo },
      });
      await db.inventoryItem.update({ where: { id: l.itemId }, data: { stockQty: { increment: l.qty }, unitCostCents: l.unitCostCents } });
    }
    const updated = await db.purchaseOrder.update({ where: { id: po.id }, data: { status: "RECEIVED", receivedAt: new Date() } });
    return NextResponse.json({ po: updated });
  }

  if (action === "cancel-po") {
    await db.purchaseOrder.update({ where: { id: body.id }, data: { status: "CANCELLED" } }).catch(() => null);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
export const POST = tenantRoute(POST_impl);
