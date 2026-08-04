"use client";

import { useEffect, useMemo, useState } from "react";

type StockItem = {
  key: string;
  product: string;
  color: string;
  quantity: number;
  purchaseValue: number;
  updatedAt: string;
};

const currency = new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency: "TRY",
  minimumFractionDigits: 2,
});

export default function StockPage() {
  const [stock, setStock] = useState<StockItem[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    loadStock();
  }, []);

  function loadStock() {
    const savedStock: StockItem[] = JSON.parse(
      localStorage.getItem("lvnStock") ?? "[]",
    );

    setStock(savedStock);
  }

  const filteredStock = useMemo(() => {
    const searchText = search.toLocaleLowerCase("tr-TR").trim();

    if (!searchText) {
      return stock;
    }

    return stock.filter((item) => {
      const product = item.product.toLocaleLowerCase("tr-TR");
      const color = item.color.toLocaleLowerCase("tr-TR");

      return (
        product.includes(searchText) ||
        color.includes(searchText)
      );
    });
  }, [search, stock]);

  const totals = useMemo(() => {
    return stock.reduce(
      (result, item) => {
        result.quantity += Number(item.quantity) || 0;
        result.purchaseValue += Number(item.purchaseValue) || 0;

        return result;
      },
      {
        quantity: 0,
        purchaseValue: 0,
      },
    );
  }, [stock]);

  return (
    <main style={styles.page}>
      <div style={styles.container}>
        <header style={styles.header}>
          <div>
            <p style={styles.eyebrow}>LVN ERP / Stok Yönetimi</p>

            <h1 style={styles.title}>Mevcut Stok</h1>

            <p style={styles.description}>
              Gelen faturalarla stoğa eklenen ürünleri adet
              bazında takip edin.
            </p>
          </div>

          <div style={styles.headerActions}>
            <button
              type="button"
              onClick={loadStock}
              style={styles.refreshButton}
            >
              Yenile
            </button>

            <a
              href="/gelen-faturalar"
              style={styles.invoiceButton}
            >
              + Gelen Fatura
            </a>

            <a href="/" style={styles.backButton}>
              ← Dashboard
            </a>
          </div>
        </header>

        <section style={styles.summaryGrid}>
          <div style={styles.summaryCard}>
            <span style={styles.summaryLabel}>
              Toplam Stok
            </span>

            <strong style={styles.summaryValue}>
              {totals.quantity.toLocaleString("tr-TR")} adet
            </strong>
          </div>

          <div style={styles.summaryCard}>
            <span style={styles.summaryLabel}>
              Aktif Ürün / Renk
            </span>

            <strong style={styles.summaryValue}>
              {stock.length}
            </strong>
          </div>

          <div style={styles.summaryCard}>
            <span style={styles.summaryLabel}>
              Kalan Stok Maliyeti
            </span>

            <strong style={styles.summaryValue}>
              {currency.format(totals.purchaseValue)}
            </strong>
          </div>
        </section>

        <section style={styles.card}>
          <div style={styles.tableHeader}>
            <div>
              <h2 style={styles.sectionTitle}>Ürün Stokları</h2>

              <p style={styles.sectionDescription}>
                Ürün veya renk adına göre arama yapabilirsiniz.
              </p>
            </div>

            <input
              style={styles.searchInput}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Ürün veya renk ara..."
            />
          </div>

          {filteredStock.length === 0 ? (
            <div style={styles.emptyState}>
              <strong>Henüz stok kaydı bulunmuyor.</strong>

              <p style={styles.emptyDescription}>
                Gelen mal faturası kaydettiğinizde ürünler burada
                görünecek.
              </p>

              <a
                href="/gelen-faturalar"
                style={styles.emptyButton}
              >
                Gelen Fatura Ekle
              </a>
            </div>
          ) : (
            <div style={styles.tableContainer}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.tableHeading}>Ürün / Model</th>
                    <th style={styles.tableHeading}>Renk</th>
                    <th style={styles.tableHeading}>Kalan Adet</th>
                    <th style={styles.tableHeading}>
                      Ortalama Alış
                    </th>
                    <th style={styles.tableHeading}>
                      Stok Maliyeti
                    </th>
                    <th style={styles.tableHeading}>
                      Son Güncelleme
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredStock.map((item) => {
                    const averageCost =
                      Number(item.quantity) > 0
                        ? Number(item.purchaseValue) /
                          Number(item.quantity)
                        : 0;

                    return (
                      <tr key={item.key}>
                        <td style={styles.tableCell}>
                          <strong>{item.product}</strong>
                        </td>

                        <td style={styles.tableCell}>
                          {item.color || "Belirtilmedi"}
                        </td>

                        <td style={styles.tableCell}>
                          <span
                            style={
                              item.quantity <= 10
                                ? styles.lowStockBadge
                                : styles.stockBadge
                            }
                          >
                            {item.quantity.toLocaleString("tr-TR")} adet
                          </span>
                        </td>

                        <td style={styles.tableCell}>
                          {currency.format(averageCost)}
                        </td>

                        <td style={styles.tableCell}>
                          <strong>
                            {currency.format(item.purchaseValue)}
                          </strong>
                        </td>

                        <td style={styles.tableCell}>
                          {new Date(
                            item.updatedAt,
                          ).toLocaleString("tr-TR")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    padding: "32px 20px 60px",
    backgroundColor: "#f3f6fb",
    color: "#111827",
    fontFamily: "Arial, sans-serif",
  },

  container: {
    width: "100%",
    maxWidth: 1250,
    margin: "0 auto",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 20,
    marginBottom: 26,
    flexWrap: "wrap",
  },

  eyebrow: {
    margin: "0 0 8px",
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

  headerActions: {
    display: "flex",
    gap: 10,
    flexWrap: "wrap",
  },

  refreshButton: {
    padding: "11px 16px",
    borderRadius: 10,
    border: "1px solid #cbd5e1",
    backgroundColor: "#ffffff",
    color: "#111827",
    fontWeight: 700,
    cursor: "pointer",
  },

  invoiceButton: {
    padding: "11px 16px",
    borderRadius: 10,
    backgroundColor: "#111827",
    color: "#ffffff",
    textDecoration: "none",
    fontWeight: 700,
  },

  backButton: {
    padding: "11px 16px",
    borderRadius: 10,
    border: "1px solid #cbd5e1",
    backgroundColor: "#ffffff",
    color: "#111827",
    textDecoration: "none",
    fontWeight: 700,
  },

  summaryGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 18,
    marginBottom: 22,
  },

  summaryCard: {
    padding: 22,
    borderRadius: 16,
    backgroundColor: "#ffffff",
    border: "1px solid #dfe5ec",
    boxShadow: "0 7px 24px rgba(15, 23, 42, 0.05)",
  },

  summaryLabel: {
    display: "block",
    marginBottom: 10,
    color: "#64748b",
    fontSize: 14,
    fontWeight: 700,
  },

  summaryValue: {
    fontSize: 27,
    fontWeight: 800,
  },

  card: {
    padding: 24,
    borderRadius: 18,
    backgroundColor: "#ffffff",
    border: "1px solid #dfe5ec",
    boxShadow: "0 7px 24px rgba(15, 23, 42, 0.05)",
  },

  tableHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 20,
    marginBottom: 22,
    flexWrap: "wrap",
  },

  sectionTitle: {
    margin: 0,
    fontSize: 21,
    fontWeight: 800,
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
    outline: "none",
  },

  tableContainer: {
    width: "100%",
    overflowX: "auto",
  },

  table: {
    width: "100%",
    minWidth: 900,
    borderCollapse: "collapse",
  },

  tableHeading: {
    padding: "13px 12px",
    borderBottom: "1px solid #e2e8f0",
    color: "#64748b",
    fontSize: 13,
    textAlign: "left",
  },

  tableCell: {
    padding: "16px 12px",
    borderBottom: "1px solid #eef2f7",
    color: "#334155",
    fontSize: 14,
  },

  stockBadge: {
    display: "inline-block",
    padding: "7px 11px",
    borderRadius: 999,
    backgroundColor: "#ecfdf5",
    color: "#047857",
    fontWeight: 800,
  },

  lowStockBadge: {
    display: "inline-block",
    padding: "7px 11px",
    borderRadius: 999,
    backgroundColor: "#fef2f2",
    color: "#b91c1c",
    fontWeight: 800,
  },

  emptyState: {
    padding: "55px 20px",
    textAlign: "center",
    borderRadius: 14,
    backgroundColor: "#f8fafc",
    border: "1px dashed #cbd5e1",
  },

  emptyDescription: {
    margin: "9px 0 22px",
    color: "#64748b",
  },

  emptyButton: {
    display: "inline-block",
    padding: "12px 17px",
    borderRadius: 10,
    backgroundColor: "#111827",
    color: "#ffffff",
    textDecoration: "none",
    fontWeight: 800,
  },
};