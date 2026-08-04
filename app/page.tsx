const dashboardCards = [
  { title: "Günlük Ciro", value: "₺0", icon: "💰" },
  { title: "Toplam Stok", value: "0", icon: "📦" },
  { title: "Bekleyen Sipariş", value: "0", icon: "🧾" },
  { title: "Kargoya Hazır", value: "0", icon: "🚚" },
  { title: "Günlük Kâr", value: "₺0", icon: "📈" },
  { title: "Toplam Ürün", value: "0", icon: "👕" },
];

export default function Home() {
  return (
    <main
      style={{
        minHeight: "100vh",
        backgroundColor: "#f5f7fb",
        padding: "32px",
        fontFamily: "Arial, sans-serif",
        color: "#111827",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "1200px",
          margin: "0 auto",
        }}
      >
        <header style={{ marginBottom: "30px" }}>
          <h1
            style={{
              margin: 0,
              fontSize: "34px",
              fontWeight: 800,
            }}
          >
            LVN ERP
          </h1>

          <p
            style={{
              marginTop: "8px",
              color: "#6b7280",
              fontSize: "16px",
            }}
          >
            İşletme yönetim paneli
          </p>
        </header>

        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: "20px",
          }}
        >
          {dashboardCards.map((card) => (
            <article
              key={card.title}
              style={{
                backgroundColor: "#ffffff",
                borderRadius: "18px",
                padding: "24px",
                border: "1px solid #e5e7eb",
                boxShadow: "0 5px 20px rgba(0, 0, 0, 0.05)",
              }}
            >
              <div
                style={{
                  fontSize: "28px",
                  marginBottom: "16px",
                }}
              >
                {card.icon}
              </div>

              <p
                style={{
                  margin: 0,
                  color: "#6b7280",
                  fontSize: "15px",
                  fontWeight: 600,
                }}
              >
                {card.title}
              </p>

              <h2
                style={{
                  margin: "10px 0 0",
                  fontSize: "30px",
                  fontWeight: 800,
                }}
              >
                {card.value}
              </h2>
            </article>
          ))}
        </section>

        <section
          style={{
            marginTop: "32px",
            backgroundColor: "#ffffff",
            borderRadius: "18px",
            padding: "24px",
            border: "1px solid #e5e7eb",
            boxShadow: "0 5px 20px rgba(0, 0, 0, 0.05)",
            overflowX: "auto",
          }}
        >
          <h2
            style={{
              margin: 0,
              fontSize: "22px",
              fontWeight: 800,
            }}
          >
            Son Siparişler
          </h2>

          <table
            style={{
              width: "100%",
              minWidth: "600px",
              marginTop: "20px",
              borderCollapse: "collapse",
            }}
          >
            <thead>
              <tr
                style={{
                  borderBottom: "1px solid #e5e7eb",
                }}
              >
                <th style={tableHeaderStyle}>Ürün</th>
                <th style={tableHeaderStyle}>Beden</th>
                <th style={tableHeaderStyle}>Renk</th>
                <th style={tableHeaderStyle}>Durum</th>
              </tr>
            </thead>

            <tbody>
              <tr>
                <td style={tableCellStyle}>Henüz sipariş yok</td>
                <td style={tableCellStyle}>—</td>
                <td style={tableCellStyle}>—</td>
                <td style={tableCellStyle}>
                  <span
                    style={{
                      display: "inline-block",
                      padding: "7px 12px",
                      backgroundColor: "#fff7ed",
                      color: "#c2410c",
                      borderRadius: "999px",
                      fontSize: "13px",
                      fontWeight: 700,
                    }}
                  >
                    Bekleniyor
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </section>
      </div>
    </main>
  );
}

const tableHeaderStyle = {
  padding: "14px 12px",
  textAlign: "left" as const,
  color: "#6b7280",
  fontSize: "14px",
  fontWeight: 700,
};

const tableCellStyle = {
  padding: "18px 12px",
  textAlign: "left" as const,
  color: "#374151",
  fontSize: "15px",
};