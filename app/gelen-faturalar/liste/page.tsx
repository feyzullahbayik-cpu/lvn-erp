"use client";

import {
  type CSSProperties,
  useEffect,
  useMemo,
  useState,
} from "react";

type InvoiceItem = {
  id: string;
  product: string;
  color: string;
  quantity: number;
  unit?: string;
  unitPrice: number;
  discountRate: number;
  vatRate: number;
  otherTaxes: number;
};

type Invoice = {
  id: string;
  supplier: string;
  taxNumber?: string;
  invoiceNumber: string;
  invoiceDate: string;
  scenario?: string;
  invoiceType?: string;
  ettn?: string;
  documentName?: string;
  items: InvoiceItem[];
  totals?: InvoiceTotals;
  createdAt: string;
  updatedAt?: string;
  status?: "active" | "cancelled";
};

type InvoiceTotals = {
  quantity: number;
  goodsTotal: number;
  discountTotal: number;
  vatBase: number;
  vatTotal: number;
  otherTaxes: number;
  payable: number;
};

type StockItem = {
  key: string;
  product: string;
  color: string;
  quantity: number;
  purchaseValue: number;
  updatedAt: string;
};

type StockImpact = {
  key: string;
  product: string;
  color: string;
  quantity: number;
  purchaseValue: number;
};

const currency = new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency: "TRY",
  minimumFractionDigits: 2,
});

function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function calculateLine(item: InvoiceItem) {
  const quantity = Number(item.quantity) || 0;
  const unitPrice = Number(item.unitPrice) || 0;
  const discountRate = Number(item.discountRate) || 0;
  const vatRate = Number(item.vatRate) || 0;
  const otherTaxes = Number(item.otherTaxes) || 0;

  const gross = roundMoney(quantity * unitPrice);

  const discount = roundMoney(
    gross * (discountRate / 100),
  );

  const vatBase = roundMoney(gross - discount);

  const vat = roundMoney(
    vatBase * (vatRate / 100),
  );

  const total = roundMoney(
    vatBase + vat + otherTaxes,
  );

  return {
    gross,
    discount,
    vatBase,
    vat,
    otherTaxes,
    total,
  };
}

function calculateTotals(
  items: InvoiceItem[],
): InvoiceTotals {
  return items.reduce<InvoiceTotals>(
    (result, item) => {
      const line = calculateLine(item);

      result.quantity += Number(item.quantity) || 0;
      result.goodsTotal += line.gross;
      result.discountTotal += line.discount;
      result.vatBase += line.vatBase;
      result.vatTotal += line.vat;
      result.otherTaxes += line.otherTaxes;
      result.payable += line.total;

      return result;
    },
    {
      quantity: 0,
      goodsTotal: 0,
      discountTotal: 0,
      vatBase: 0,
      vatTotal: 0,
      otherTaxes: 0,
      payable: 0,
    },
  );
}

function createStockKey(
  product: string,
  color: string,
) {
  return `${product
    .trim()
    .toLocaleLowerCase("tr-TR")}::${color
    .trim()
    .toLocaleLowerCase("tr-TR")}`;
}

function getInvoiceImpact(
  invoice: Invoice | null,
) {
  const impact = new Map<string, StockImpact>();

  if (
    !invoice ||
    invoice.status === "cancelled"
  ) {
    return impact;
  }

  for (const item of invoice.items) {
    const product = item.product.trim();
    const color = item.color.trim();

    const key = createStockKey(product, color);
    const line = calculateLine(item);
    const existing = impact.get(key);

    impact.set(key, {
      key,
      product,
      color,
      quantity:
        (existing?.quantity ?? 0) +
        Number(item.quantity),
      purchaseValue: roundMoney(
        (existing?.purchaseValue ?? 0) +
          line.vatBase,
      ),
    });
  }

  return impact;
}

function applyInvoiceDifference(
  currentStock: StockItem[],
  oldInvoice: Invoice | null,
  newInvoice: Invoice | null,
) {
  const oldImpact = getInvoiceImpact(oldInvoice);
  const newImpact = getInvoiceImpact(newInvoice);

  const stockMap = new Map(
    currentStock.map((item) => [
      item.key,
      { ...item },
    ]),
  );

  const allKeys = new Set([
    ...oldImpact.keys(),
    ...newImpact.keys(),
  ]);

  for (const key of allKeys) {
    const oldValue = oldImpact.get(key);
    const newValue = newImpact.get(key);

    const existing = stockMap.get(key);

    const quantityDifference =
      (newValue?.quantity ?? 0) -
      (oldValue?.quantity ?? 0);

    const valueDifference =
      (newValue?.purchaseValue ?? 0) -
      (oldValue?.purchaseValue ?? 0);

    const newQuantity =
      (existing?.quantity ?? 0) +
      quantityDifference;

    const newPurchaseValue = roundMoney(
      (existing?.purchaseValue ?? 0) +
        valueDifference,
    );

    if (newQuantity < 0) {
      throw new Error(
        `${
          oldValue?.product ??
          newValue?.product ??
          "Ürün"
        } için stok eksiye düşüyor. Fatura düzenlenemedi.`,
      );
    }

    if (
      newQuantity === 0 &&
      Math.abs(newPurchaseValue) < 0.01
    ) {
      stockMap.delete(key);
      continue;
    }

    stockMap.set(key, {
      key,
      product:
        newValue?.product ??
        oldValue?.product ??
        existing?.product ??
        "",
      color:
        newValue?.color ??
        oldValue?.color ??
        existing?.color ??
        "",
      quantity: newQuantity,
      purchaseValue: Math.max(
        0,
        newPurchaseValue,
      ),
      updatedAt: new Date().toISOString(),
    });
  }

  return Array.from(stockMap.values());
}

function cloneInvoice(invoice: Invoice): Invoice {
  return JSON.parse(JSON.stringify(invoice));
}

function createEmptyItem(): InvoiceItem {
  return {
    id: crypto.randomUUID(),
    product: "",
    color: "",
    quantity: 1,
    unit: "Adet",
    unitPrice: 0,
    discountRate: 0,
    vatRate: 10,
    otherTaxes: 0,
  };
}

export default function IncomingInvoiceListPage() {
  const [invoices, setInvoices] = useState<
    Invoice[]
  >([]);

  const [search, setSearch] = useState("");

  const [draft, setDraft] =
    useState<Invoice | null>(null);

  const [message, setMessage] = useState("");

  const [messageType, setMessageType] =
    useState<"success" | "error">("success");

  useEffect(() => {
    loadInvoices();
  }, []);

  function showMessage(
    text: string,
    type: "success" | "error",
  ) {
    setMessage(text);
    setMessageType(type);
  }

  function loadInvoices() {
    const savedInvoices: Invoice[] = JSON.parse(
      localStorage.getItem(
        "lvnIncomingInvoices",
      ) ?? "[]",
    );

    setInvoices(savedInvoices);
  }

  const filteredInvoices = useMemo(() => {
    const text = search
      .trim()
      .toLocaleLowerCase("tr-TR");

    if (!text) {
      return invoices;
    }

    return invoices.filter((invoice) => {
      const supplier = invoice.supplier
        .toLocaleLowerCase("tr-TR");

      const invoiceNumber =
        invoice.invoiceNumber
          .toLocaleLowerCase("tr-TR");

      const products = invoice.items
        .map((item) => item.product)
        .join(" ")
        .toLocaleLowerCase("tr-TR");

      return (
        supplier.includes(text) ||
        invoiceNumber.includes(text) ||
        products.includes(text)
      );
    });
  }, [invoices, search]);

  const activeTotal = useMemo(() => {
    return invoices
      .filter(
        (invoice) =>
          invoice.status !== "cancelled",
      )
      .reduce(
        (result, invoice) => {
          const totals =
            invoice.totals ??
            calculateTotals(invoice.items);

          result.quantity += totals.quantity;
          result.payable += totals.payable;

          return result;
        },
        {
          quantity: 0,
          payable: 0,
        },
      );
  }, [invoices]);

  function openInvoice(invoice: Invoice) {
    setDraft(cloneInvoice(invoice));
    setMessage("");

    window.scrollTo({
      top: document.body.scrollHeight,
      behavior: "smooth",
    });
  }

  function updateDraft(
    field: keyof Invoice,
    value: string,
  ) {
    setDraft((current) =>
      current
        ? {
            ...current,
            [field]: value,
          }
        : current,
    );
  }

  function updateDraftItem(
    itemId: string,
    field: keyof InvoiceItem,
    value: string | number,
  ) {
    setDraft((current) => {
      if (!current) {
        return current;
      }

      return {
        ...current,
        items: current.items.map((item) =>
          item.id === itemId
            ? {
                ...item,
                [field]: value,
              }
            : item,
        ),
      };
    });
  }

  function addDraftItem() {
    setDraft((current) =>
      current
        ? {
            ...current,
            items: [
              ...current.items,
              createEmptyItem(),
            ],
          }
        : current,
    );
  }

  function removeDraftItem(itemId: string) {
    if (!draft) {
      return;
    }

    if (draft.items.length === 1) {
      showMessage(
        "Faturada en az bir ürün satırı bulunmalıdır.",
        "error",
      );
      return;
    }

    setDraft({
      ...draft,
      items: draft.items.filter(
        (item) => item.id !== itemId,
      ),
    });
  }

  function saveChanges() {
    if (!draft) {
      return;
    }

    const originalInvoice = invoices.find(
      (invoice) => invoice.id === draft.id,
    );

    if (!originalInvoice) {
      showMessage(
        "Düzenlenecek fatura bulunamadı.",
        "error",
      );
      return;
    }

    if (!draft.supplier.trim()) {
      showMessage(
        "Tedarikçi/cari alanını doldurun.",
        "error",
      );
      return;
    }

    if (!draft.invoiceNumber.trim()) {
      showMessage(
        "Fatura numarasını doldurun.",
        "error",
      );
      return;
    }

    const invalidItem = draft.items.some(
      (item) =>
        !item.product.trim() ||
        Number(item.quantity) <= 0 ||
        Number(item.unitPrice) < 0,
    );

    if (invalidItem) {
      showMessage(
        "Ürün, miktar ve birim fiyat alanlarını kontrol edin.",
        "error",
      );
      return;
    }

    const updatedInvoice: Invoice = {
      ...draft,
      supplier: draft.supplier.trim(),
      invoiceNumber:
        draft.invoiceNumber.trim(),
      totals: calculateTotals(draft.items),
      updatedAt: new Date().toISOString(),
      status:
        draft.status === "cancelled"
          ? "cancelled"
          : "active",
    };

    const currentStock: StockItem[] =
      JSON.parse(
        localStorage.getItem("lvnStock") ??
          "[]",
      );

    try {
      const updatedStock =
        applyInvoiceDifference(
          currentStock,
          originalInvoice,
          updatedInvoice,
        );

      const updatedInvoices = invoices.map(
        (invoice) =>
          invoice.id === updatedInvoice.id
            ? updatedInvoice
            : invoice,
      );

      localStorage.setItem(
        "lvnIncomingInvoices",
        JSON.stringify(updatedInvoices),
      );

      localStorage.setItem(
        "lvnStock",
        JSON.stringify(updatedStock),
      );

      setInvoices(updatedInvoices);
      setDraft(null);

      showMessage(
        "Fatura güncellendi. Stok farkı otomatik uygulandı.",
        "success",
      );
    } catch (error) {
      showMessage(
        error instanceof Error
          ? error.message
          : "Fatura güncellenemedi.",
        "error",
      );
    }
  }

  function cancelInvoice(invoice: Invoice) {
    if (invoice.status === "cancelled") {
      return;
    }

    const approved = window.confirm(
      `${invoice.invoiceNumber} numaralı faturayı iptal etmek istiyor musunuz? Faturanın stok etkisi geri alınacak.`,
    );

    if (!approved) {
      return;
    }

    const currentStock: StockItem[] =
      JSON.parse(
        localStorage.getItem("lvnStock") ??
          "[]",
      );

    const cancelledInvoice: Invoice = {
      ...invoice,
      status: "cancelled",
      updatedAt: new Date().toISOString(),
    };

    try {
      const updatedStock =
        applyInvoiceDifference(
          currentStock,
          invoice,
          cancelledInvoice,
        );

      const updatedInvoices = invoices.map(
        (item) =>
          item.id === invoice.id
            ? cancelledInvoice
            : item,
      );

      localStorage.setItem(
        "lvnIncomingInvoices",
        JSON.stringify(updatedInvoices),
      );

      localStorage.setItem(
        "lvnStock",
        JSON.stringify(updatedStock),
      );

      setInvoices(updatedInvoices);

      if (draft?.id === invoice.id) {
        setDraft(null);
      }

      showMessage(
        "Fatura iptal edildi ve stok etkisi geri alındı.",
        "success",
      );
    } catch (error) {
      showMessage(
        error instanceof Error
          ? error.message
          : "Fatura iptal edilemedi.",
        "error",
      );
    }
  }

  const draftTotals = draft
    ? calculateTotals(draft.items)
    : null;

  return (
    <main style={styles.page}>
      <div style={styles.container}>
        <header style={styles.header}>
          <div>
            <p style={styles.eyebrow}>
              LVN ERP / Alış İşlemleri
            </p>

            <h1 style={styles.title}>
              Gelen Faturalar
            </h1>

            <p style={styles.description}>
              Kaydedilen faturaları görüntüleyin,
              düzenleyin veya iptal edin.
            </p>
          </div>

          <div style={styles.headerButtons}>
            <a
              href="/gelen-faturalar"
              style={styles.primaryLink}
            >
              + Yeni Fatura
            </a>

            <a
              href="/stok"
              style={styles.secondaryLink}
            >
              Stok
            </a>

            <a
              href="/"
              style={styles.secondaryLink}
            >
              Dashboard
            </a>
          </div>
        </header>

        {message && (
          <div
            style={{
              ...styles.message,
              ...(messageType === "error"
                ? styles.errorMessage
                : styles.successMessage),
            }}
          >
            {message}
          </div>
        )}

        <section style={styles.summaryGrid}>
          <div style={styles.summaryCard}>
            <span style={styles.summaryLabel}>
              Toplam Fatura
            </span>

            <strong style={styles.summaryValue}>
              {invoices.length}
            </strong>
          </div>

          <div style={styles.summaryCard}>
            <span style={styles.summaryLabel}>
              Aktif Faturalardan Gelen Adet
            </span>

            <strong style={styles.summaryValue}>
              {activeTotal.quantity.toLocaleString(
                "tr-TR",
              )}{" "}
              adet
            </strong>
          </div>

          <div style={styles.summaryCard}>
            <span style={styles.summaryLabel}>
              Aktif Alış Toplamı
            </span>

            <strong style={styles.summaryValue}>
              {currency.format(
                activeTotal.payable,
              )}
            </strong>
          </div>
        </section>

        <section style={styles.card}>
          <div style={styles.cardHeader}>
            <div>
              <h2 style={styles.sectionTitle}>
                Fatura Kayıtları
              </h2>

              <p style={styles.sectionDescription}>
                Tedarikçi, fatura numarası veya ürün
                adıyla arama yapabilirsiniz.
              </p>
            </div>

            <input
              style={styles.searchInput}
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Fatura ara..."
            />
          </div>

          {filteredInvoices.length === 0 ? (
            <div style={styles.emptyState}>
              <strong>
                Kayıtlı gelen fatura bulunamadı.
              </strong>

              <p>
                İlk gelen faturayı kaydettiğinizde
                burada görünecek.
              </p>
            </div>
          ) : (
            <div style={styles.tableContainer}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.tableHeading}>
                      Fatura
                    </th>

                    <th style={styles.tableHeading}>
                      Tedarikçi
                    </th>

                    <th style={styles.tableHeading}>
                      Tarih
                    </th>

                    <th style={styles.tableHeading}>
                      Adet
                    </th>

                    <th style={styles.tableHeading}>
                      Ödenecek
                    </th>

                    <th style={styles.tableHeading}>
                      Durum
                    </th>

                    <th style={styles.tableHeading}>
                      İşlemler
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredInvoices.map(
                    (invoice) => {
                      const totals =
                        invoice.totals ??
                        calculateTotals(
                          invoice.items,
                        );

                      const isCancelled =
                        invoice.status ===
                        "cancelled";

                      return (
                        <tr key={invoice.id}>
                          <td
                            style={styles.tableCell}
                          >
                            <strong>
                              {
                                invoice.invoiceNumber
                              }
                            </strong>
                          </td>

                          <td
                            style={styles.tableCell}
                          >
                            {invoice.supplier}
                          </td>

                          <td
                            style={styles.tableCell}
                          >
                            {new Date(
                              invoice.invoiceDate,
                            ).toLocaleDateString(
                              "tr-TR",
                            )}
                          </td>

                          <td
                            style={styles.tableCell}
                          >
                            {totals.quantity.toLocaleString(
                              "tr-TR",
                            )}{" "}
                            adet
                          </td>

                          <td
                            style={styles.tableCell}
                          >
                            {currency.format(
                              totals.payable,
                            )}
                          </td>

                          <td
                            style={styles.tableCell}
                          >
                            <span
                              style={
                                isCancelled
                                  ? styles.cancelledBadge
                                  : styles.activeBadge
                              }
                            >
                              {isCancelled
                                ? "İptal"
                                : "Aktif"}
                            </span>
                          </td>

                          <td
                            style={styles.tableCell}
                          >
                            <div
                              style={
                                styles.actionButtons
                              }
                            >
                              <button
                                type="button"
                                disabled={
                                  isCancelled
                                }
                                onClick={() =>
                                  openInvoice(
                                    invoice,
                                  )
                                }
                                style={{
                                  ...styles.editButton,
                                  ...(isCancelled
                                    ? styles.disabledButton
                                    : {}),
                                }}
                              >
                                Detay / Düzenle
                              </button>

                              <button
                                type="button"
                                disabled={
                                  isCancelled
                                }
                                onClick={() =>
                                  cancelInvoice(
                                    invoice,
                                  )
                                }
                                style={{
                                  ...styles.cancelButton,
                                  ...(isCancelled
                                    ? styles.disabledButton
                                    : {}),
                                }}
                              >
                                İptal Et
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    },
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {draft && draftTotals && (
          <section style={styles.editorCard}>
            <div style={styles.cardHeader}>
              <div>
                <p style={styles.eyebrow}>
                  Fatura Düzenleme
                </p>

                <h2 style={styles.sectionTitle}>
                  {draft.invoiceNumber}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setDraft(null)}
                style={styles.closeButton}
              >
                Düzenlemeyi Kapat
              </button>
            </div>

            <div style={styles.formGrid}>
              <Field label="Tedarikçi / Cari">
                <input
                  style={styles.input}
                  value={draft.supplier}
                  onChange={(event) =>
                    updateDraft(
                      "supplier",
                      event.target.value,
                    )
                  }
                />
              </Field>

              <Field label="VKN / TCKN">
                <input
                  style={styles.input}
                  value={
                    draft.taxNumber ?? ""
                  }
                  onChange={(event) =>
                    updateDraft(
                      "taxNumber",
                      event.target.value,
                    )
                  }
                />
              </Field>

              <Field label="Fatura Numarası">
                <input
                  style={styles.input}
                  value={draft.invoiceNumber}
                  onChange={(event) =>
                    updateDraft(
                      "invoiceNumber",
                      event.target.value,
                    )
                  }
                />
              </Field>

              <Field label="Fatura Tarihi">
                <input
                  type="date"
                  style={styles.input}
                  value={draft.invoiceDate}
                  onChange={(event) =>
                    updateDraft(
                      "invoiceDate",
                      event.target.value,
                    )
                  }
                />
              </Field>

              <Field label="Senaryo">
                <select
                  style={styles.input}
                  value={
                    draft.scenario ??
                    "TEMELFATURA"
                  }
                  onChange={(event) =>
                    updateDraft(
                      "scenario",
                      event.target.value,
                    )
                  }
                >
                  <option value="TEMELFATURA">
                    TEMELFATURA
                  </option>

                  <option value="TICARIFATURA">
                    TICARIFATURA
                  </option>

                  <option value="EARSIVFATURA">
                    EARSIVFATURA
                  </option>
                </select>
              </Field>

              <Field label="Fatura Tipi">
                <select
                  style={styles.input}
                  value={
                    draft.invoiceType ??
                    "SATIS"
                  }
                  onChange={(event) =>
                    updateDraft(
                      "invoiceType",
                      event.target.value,
                    )
                  }
                >
                  <option value="SATIS">
                    SATIŞ
                  </option>

                  <option value="IADE">
                    İADE
                  </option>

                  <option value="ISTISNA">
                    İSTİSNA
                  </option>

                  <option value="TEVKIFAT">
                    TEVKİFAT
                  </option>
                </select>
              </Field>

              <Field label="ETTN">
                <input
                  style={styles.input}
                  value={draft.ettn ?? ""}
                  onChange={(event) =>
                    updateDraft(
                      "ettn",
                      event.target.value,
                    )
                  }
                />
              </Field>
            </div>

            <div style={styles.editorHeading}>
              <h3>Mal / Hizmet Satırları</h3>

              <button
                type="button"
                onClick={addDraftItem}
                style={styles.addButton}
              >
                + Satır Ekle
              </button>
            </div>

            {draft.items.map(
              (item, index) => {
                const line =
                  calculateLine(item);

                return (
                  <article
                    key={item.id}
                    style={styles.itemCard}
                  >
                    <div
                      style={styles.itemHeader}
                    >
                      <strong>
                        Satır {index + 1}
                      </strong>

                      <button
                        type="button"
                        onClick={() =>
                          removeDraftItem(
                            item.id,
                          )
                        }
                        style={
                          styles.removeButton
                        }
                      >
                        Satırı Sil
                      </button>
                    </div>

                    <div
                      style={styles.itemGrid}
                    >
                      <Field label="Mal / Hizmet">
                        <input
                          style={styles.input}
                          value={item.product}
                          onChange={(event) =>
                            updateDraftItem(
                              item.id,
                              "product",
                              event.target.value,
                            )
                          }
                        />
                      </Field>

                      <Field label="Renk">
                        <input
                          style={styles.input}
                          value={item.color}
                          onChange={(event) =>
                            updateDraftItem(
                              item.id,
                              "color",
                              event.target.value,
                            )
                          }
                        />
                      </Field>

                      <Field label="Miktar">
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          style={styles.input}
                          value={item.quantity}
                          onChange={(event) =>
                            updateDraftItem(
                              item.id,
                              "quantity",
                              Number(
                                event.target
                                  .value,
                              ),
                            )
                          }
                        />
                      </Field>

                      <Field label="Birim Fiyat">
                        <input
                          type="number"
                          min="0"
                          step="0.000001"
                          style={styles.input}
                          value={item.unitPrice}
                          onChange={(event) =>
                            updateDraftItem(
                              item.id,
                              "unitPrice",
                              Number(
                                event.target
                                  .value,
                              ),
                            )
                          }
                        />
                      </Field>

                      <Field label="İskonto (%)">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          style={styles.input}
                          value={
                            item.discountRate
                          }
                          onChange={(event) =>
                            updateDraftItem(
                              item.id,
                              "discountRate",
                              Number(
                                event.target
                                  .value,
                              ),
                            )
                          }
                        />
                      </Field>

                      <Field label="KDV">
                        <select
                          style={styles.input}
                          value={item.vatRate}
                          onChange={(event) =>
                            updateDraftItem(
                              item.id,
                              "vatRate",
                              Number(
                                event.target
                                  .value,
                              ),
                            )
                          }
                        >
                          <option value={0}>
                            %0
                          </option>

                          <option value={1}>
                            %1
                          </option>

                          <option value={10}>
                            %10
                          </option>

                          <option value={20}>
                            %20
                          </option>
                        </select>
                      </Field>

                      <Field label="Diğer Vergiler">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          style={styles.input}
                          value={
                            item.otherTaxes
                          }
                          onChange={(event) =>
                            updateDraftItem(
                              item.id,
                              "otherTaxes",
                              Number(
                                event.target
                                  .value,
                              ),
                            )
                          }
                        />
                      </Field>
                    </div>

                    <div
                      style={styles.lineTotal}
                    >
                      Satır toplamı:{" "}
                      <strong>
                        {currency.format(
                          line.total,
                        )}
                      </strong>
                    </div>
                  </article>
                );
              },
            )}

            <div style={styles.editorSummary}>
              <span>
                Toplam adet:{" "}
                <strong>
                  {draftTotals.quantity.toLocaleString(
                    "tr-TR",
                  )}
                </strong>
              </span>

              <span>
                KDV:{" "}
                <strong>
                  {currency.format(
                    draftTotals.vatTotal,
                  )}
                </strong>
              </span>

              <span>
                Ödenecek:{" "}
                <strong>
                  {currency.format(
                    draftTotals.payable,
                  )}
                </strong>
              </span>
            </div>

            <div style={styles.saveArea}>
              <button
                type="button"
                onClick={saveChanges}
                style={styles.saveButton}
              >
                Değişiklikleri Kaydet
              </button>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label style={styles.label}>
      {label}
      {children}
    </label>
  );
}

const styles: Record<
  string,
  CSSProperties
> = {
  page: {
    minHeight: "100vh",
    padding: "32px 20px 60px",
    backgroundColor: "#f3f6fb",
    color: "#111827",
    fontFamily: "Arial, sans-serif",
  },

  container: {
    width: "100%",
    maxWidth: 1300,
    margin: "0 auto",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 20,
    marginBottom: 24,
    flexWrap: "wrap",
  },

  headerButtons: {
    display: "flex",
    gap: 10,
    flexWrap: "wrap",
  },

  eyebrow: {
    margin: "0 0 7px",
    color: "#64748b",
    fontSize: 13,
    fontWeight: 700,
  },

  title: {
    margin: 0,
    fontSize: 34,
    fontWeight: 800,
  },

  description: {
    margin: "8px 0 0",
    color: "#64748b",
  },

  primaryLink: {
    padding: "11px 16px",
    borderRadius: 10,
    backgroundColor: "#111827",
    color: "#ffffff",
    textDecoration: "none",
    fontWeight: 800,
  },

  secondaryLink: {
    padding: "11px 16px",
    borderRadius: 10,
    border: "1px solid #cbd5e1",
    backgroundColor: "#ffffff",
    color: "#111827",
    textDecoration: "none",
    fontWeight: 700,
  },

  message: {
    marginBottom: 20,
    padding: "15px 18px",
    borderRadius: 12,
    fontWeight: 700,
  },

  successMessage: {
    backgroundColor: "#ecfdf5",
    border: "1px solid #a7f3d0",
    color: "#047857",
  },

  errorMessage: {
    backgroundColor: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
  },

  summaryGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(230px, 1fr))",
    gap: 18,
    marginBottom: 22,
  },

  summaryCard: {
    padding: 22,
    borderRadius: 16,
    backgroundColor: "#ffffff",
    border: "1px solid #dfe5ec",
  },

  summaryLabel: {
    display: "block",
    marginBottom: 10,
    color: "#64748b",
    fontSize: 14,
    fontWeight: 700,
  },

  summaryValue: {
    fontSize: 26,
  },

  card: {
    padding: 24,
    borderRadius: 18,
    backgroundColor: "#ffffff",
    border: "1px solid #dfe5ec",
    boxShadow:
      "0 7px 24px rgba(15,23,42,0.05)",
  },

  editorCard: {
    marginTop: 24,
    padding: 24,
    borderRadius: 18,
    backgroundColor: "#ffffff",
    border: "2px solid #111827",
  },

  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 20,
    marginBottom: 20,
    flexWrap: "wrap",
  },

  sectionTitle: {
    margin: 0,
    fontSize: 21,
  },

  sectionDescription: {
    margin: "6px 0 0",
    color: "#64748b",
    fontSize: 14,
  },

  searchInput: {
    width: 280,
    maxWidth: "100%",
    padding: "12px 14px",
    borderRadius: 10,
    border: "1px solid #cbd5e1",
    fontSize: 15,
  },

  tableContainer: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    minWidth: 1000,
    borderCollapse: "collapse",
  },

  tableHeading: {
    padding: "13px 11px",
    borderBottom: "1px solid #e2e8f0",
    color: "#64748b",
    fontSize: 13,
    textAlign: "left",
  },

  tableCell: {
    padding: "15px 11px",
    borderBottom: "1px solid #eef2f7",
    fontSize: 14,
    color: "#334155",
  },

  actionButtons: {
    display: "flex",
    gap: 8,
  },

  editButton: {
    padding: "8px 10px",
    borderRadius: 8,
    border: "1px solid #cbd5e1",
    backgroundColor: "#ffffff",
    cursor: "pointer",
    fontWeight: 700,
  },

  cancelButton: {
    padding: "8px 10px",
    borderRadius: 8,
    border: "1px solid #fecaca",
    backgroundColor: "#fef2f2",
    color: "#b91c1c",
    cursor: "pointer",
    fontWeight: 700,
  },

  disabledButton: {
    cursor: "not-allowed",
    opacity: 0.45,
  },

  activeBadge: {
    display: "inline-block",
    padding: "6px 10px",
    borderRadius: 999,
    backgroundColor: "#ecfdf5",
    color: "#047857",
    fontWeight: 800,
  },

  cancelledBadge: {
    display: "inline-block",
    padding: "6px 10px",
    borderRadius: 999,
    backgroundColor: "#fef2f2",
    color: "#b91c1c",
    fontWeight: 800,
  },

  emptyState: {
    padding: 50,
    textAlign: "center",
    borderRadius: 14,
    backgroundColor: "#f8fafc",
  },

  closeButton: {
    padding: "10px 14px",
    borderRadius: 9,
    border: "1px solid #cbd5e1",
    backgroundColor: "#ffffff",
    cursor: "pointer",
  },

  formGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(210px, 1fr))",
    gap: 16,
    marginBottom: 24,
  },

  label: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    color: "#334155",
    fontSize: 14,
    fontWeight: 700,
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "11px 12px",
    borderRadius: 9,
    border: "1px solid #cbd5e1",
    backgroundColor: "#ffffff",
    color: "#111827",
    fontSize: 15,
  },

  editorHeading: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 15,
    margin: "12px 0",
  },

  addButton: {
    padding: "10px 14px",
    borderRadius: 9,
    border: "none",
    backgroundColor: "#111827",
    color: "#ffffff",
    cursor: "pointer",
    fontWeight: 800,
  },

  itemCard: {
    marginBottom: 15,
    padding: 18,
    borderRadius: 13,
    backgroundColor: "#f8fafc",
    border: "1px solid #e2e8f0",
  },

  itemHeader: {
    display: "flex",
    justifyContent: "space-between",
    marginBottom: 15,
  },

  removeButton: {
    border: "none",
    backgroundColor: "transparent",
    color: "#dc2626",
    cursor: "pointer",
    fontWeight: 700,
  },

  itemGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(170px, 1fr))",
    gap: 14,
  },

  lineTotal: {
    marginTop: 15,
    paddingTop: 13,
    borderTop: "1px solid #e2e8f0",
    textAlign: "right",
    color: "#475569",
  },

  editorSummary: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 25,
    padding: 18,
    borderRadius: 12,
    backgroundColor: "#111827",
    color: "#ffffff",
    flexWrap: "wrap",
  },

  saveArea: {
    display: "flex",
    justifyContent: "flex-end",
    marginTop: 18,
  },

  saveButton: {
    padding: "14px 20px",
    borderRadius: 11,
    border: "none",
    backgroundColor: "#047857",
    color: "#ffffff",
    cursor: "pointer",
    fontSize: 15,
    fontWeight: 800,
  },
};