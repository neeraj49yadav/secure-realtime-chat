/**
 * Admin Forensic & Cyber Incident Dashboard View
 * Renders a secured, client-side interactive HUD for CERT-In incident forensics
 * and Merkle hash chain auditability.
 */

function renderAdminDashboardHtml(adminKey) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>CERT-In Statutory Forensic Dashboard · SecureChat</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600;700;800&family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg: #030712;
      --card-bg: rgba(15, 23, 42, 0.75);
      --card-border: rgba(255, 255, 255, 0.08);
      --primary: #00ff9d;
      --cyan: #00f0ff;
      --rose: #ff3366;
      --amber: #f59e0b;
      --text: #f8fafc;
      --text-muted: #94a3b8;
      --text-dim: #64748b;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background-color: var(--bg);
      color: var(--text);
      font-family: 'Plus Jakarta Sans', -apple-system, sans-serif;
      padding: 24px;
      min-height: 100vh;
      background-image: 
        radial-gradient(circle at 10% 10%, rgba(0, 240, 255, 0.05), transparent 40%),
        radial-gradient(circle at 90% 90%, rgba(0, 255, 157, 0.05), transparent 40%);
    }
    .container { max-width: 1400px; margin: 0 auto; }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 28px;
      padding-bottom: 20px;
      border-bottom: 1px solid var(--card-border);
      flex-wrap: wrap;
      gap: 16px;
    }
    .brand { display: flex; align-items: center; gap: 14px; }
    .brand-icon {
      width: 44px;
      height: 44px;
      background: linear-gradient(135deg, rgba(0,240,255,0.2), rgba(0,255,157,0.2));
      border: 1px solid var(--cyan);
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 20px;
      box-shadow: 0 0 20px rgba(0,240,255,0.2);
    }
    .brand-title { font-size: 18px; font-weight: 800; letter-spacing: 0.5px; }
    .brand-sub { font-size: 11px; color: var(--text-muted); font-family: 'JetBrains Mono', monospace; }
    .badge-statutory {
      background: rgba(0, 255, 157, 0.1);
      border: 1px solid rgba(0, 255, 157, 0.3);
      color: var(--primary);
      padding: 6px 14px;
      border-radius: 20px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.8px;
    }
    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 16px;
      margin-bottom: 28px;
    }
    .metric-card {
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 14px;
      padding: 20px;
      backdrop-filter: blur(12px);
    }
    .metric-label { font-size: 11px; color: var(--text-muted); font-weight: 600; text-transform: uppercase; letter-spacing: 0.8px; margin-bottom: 8px; }
    .metric-value { font-size: 26px; font-weight: 800; font-family: 'JetBrains Mono', monospace; color: var(--text); }
    .metric-sub { font-size: 11px; color: var(--text-dim); margin-top: 6px; }

    .merkle-banner {
      background: linear-gradient(90deg, rgba(0, 255, 157, 0.08), rgba(0, 240, 255, 0.05));
      border: 1px solid rgba(0, 255, 157, 0.3);
      border-radius: 14px;
      padding: 18px 24px;
      margin-bottom: 28px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 16px;
    }
    .merkle-title { font-size: 13px; font-weight: 700; color: var(--primary); display: flex; align-items: center; gap: 8px; margin-bottom: 4px; }
    .merkle-hash { font-family: 'JetBrains Mono', monospace; font-size: 11px; color: var(--text-muted); word-break: break-all; }
    .btn {
      background: var(--primary);
      color: #030712;
      border: none;
      padding: 10px 20px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 0.6px;
      cursor: pointer;
      transition: all 0.2s ease;
      font-family: inherit;
    }
    .btn:hover { transform: translateY(-1px); box-shadow: 0 4px 15px rgba(0, 255, 157, 0.4); }
    .btn-secondary {
      background: rgba(255, 255, 255, 0.06);
      color: var(--text);
      border: 1px solid var(--card-border);
    }
    .btn-secondary:hover { background: rgba(255, 255, 255, 0.12); box-shadow: none; }

    .controls-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
      gap: 12px;
      flex-wrap: wrap;
    }
    .search-box {
      background: rgba(15, 23, 42, 0.9);
      border: 1px solid var(--card-border);
      border-radius: 8px;
      padding: 10px 16px;
      color: var(--text);
      font-size: 13px;
      width: 320px;
      outline: none;
      font-family: inherit;
    }
    .search-box:focus { border-color: var(--cyan); }

    .table-container {
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 14px;
      overflow-x: auto;
      backdrop-filter: blur(12px);
    }
    table { width: 100%; border-collapse: collapse; text-align: left; font-size: 12px; }
    th {
      background: rgba(2, 6, 23, 0.7);
      padding: 14px 16px;
      font-size: 11px;
      font-weight: 700;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.8px;
      border-bottom: 1px solid var(--card-border);
    }
    td {
      padding: 14px 16px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.04);
      color: var(--text);
    }
    tr:hover { background: rgba(255, 255, 255, 0.02); }
    .mono { font-family: 'JetBrains Mono', monospace; font-size: 11px; }
    .tag {
      display: inline-block;
      padding: 3px 8px;
      border-radius: 6px;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.5px;
    }
    .tag-connected { background: rgba(0, 240, 255, 0.1); color: var(--cyan); border: 1px solid rgba(0,240,255,0.3); }
    .tag-joined { background: rgba(0, 255, 157, 0.1); color: var(--primary); border: 1px solid rgba(0,255,157,0.3); }
    .tag-message { background: rgba(245, 158, 11, 0.1); color: var(--amber); border: 1px solid rgba(245,158,11,0.3); }
    .tag-erased { background: rgba(255, 51, 102, 0.1); color: var(--rose); border: 1px solid rgba(255,51,102,0.3); }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <div class="brand">
        <div class="brand-icon">🛡️</div>
        <div>
          <div class="brand-title">STATUTORY CYBERSECURITY FORENSIC REGISTRY</div>
          <div class="brand-sub">SECTION 70B IT ACT 2000 · CERT-In DIRECTIONS · ZERO-PLAINTEXT RELAY</div>
        </div>
      </div>
      <div class="badge-statutory">AUTH: GLA42-ADMIN-AUDIT</div>
    </header>

    <div class="metrics-grid">
      <div class="metric-card">
        <div class="metric-label">Total Logged Events</div>
        <div class="metric-value" id="valTotalEvents">...</div>
        <div class="metric-sub">Append-only forensic storage</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">Unique Device IPs</div>
        <div class="metric-value" id="valUniqueIps" style="color: var(--cyan);">...</div>
        <div class="metric-sub">Captured for statutory tracing</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">Dispatched Packets</div>
        <div class="metric-value" id="valDispatches" style="color: var(--amber);">...</div>
        <div class="metric-sub">Encrypted AES-256 ciphertexts</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">Merkle Chain Integrity</div>
        <div class="metric-value" id="valChainStatus" style="color: var(--primary);">VERIFYING</div>
        <div class="metric-sub">Tamper-evident mathematical proof</div>
      </div>
    </div>

    <div class="merkle-banner">
      <div>
        <div class="merkle-title">🔗 MERKLE CHAIN HEAD INTEGRITY:</div>
        <div class="merkle-hash" id="lblHeadHash">Calculating SHA-256 cryptographic head...</div>
      </div>
      <div style="display: flex; gap: 8px;">
        <button class="btn btn-secondary" onclick="verifyChain()">Verify Cryptographic Chain</button>
        <button class="btn" onclick="exportCsv()">Export Forensic CSV</button>
      </div>
    </div>

    <div class="controls-bar">
      <input type="text" id="searchInput" class="search-box" placeholder="Filter by IP, Room, or Event..." oninput="filterLogs()">
      <div style="color: var(--text-dim); font-size: 12px;" id="lblRecordCount">Showing records...</div>
    </div>

    <div class="table-container">
      <table>
        <thead>
          <tr>
            <th>Timestamp (ISO UTC)</th>
            <th>Client IP</th>
            <th>Event Action</th>
            <th>Room ID</th>
            <th>Socket ID</th>
            <th>Packet Hash (SHA-256)</th>
            <th>Merkle Entry Hash</th>
          </tr>
        </thead>
        <tbody id="logsTableBody">
          <tr><td colspan="7" style="text-align:center; padding: 40px; color: var(--text-dim);">Loading forensic registry...</td></tr>
        </tbody>
      </table>
    </div>
  </div>

  <script>
    const ADMIN_KEY = "${adminKey}";
    let allLogs = [];

    async function loadData() {
      try {
        const res = await fetch('/api/admin/device-tracking?key=' + encodeURIComponent(ADMIN_KEY));
        if (!res.ok) throw new Error('Authorization rejected: ' + res.status);
        const data = await res.json();
        allLogs = data.logs || [];
        updateMetrics(allLogs);
        renderTable(allLogs);
        verifyChain();
      } catch (err) {
        document.getElementById('logsTableBody').innerHTML = 
          '<tr><td colspan="7" style="text-align:center; color: var(--rose); padding: 40px;">' + err.message + '</td></tr>';
      }
    }

    function updateMetrics(logs) {
      document.getElementById('valTotalEvents').textContent = logs.length;
      const uniqueIps = new Set(logs.map(l => l.ip)).size;
      document.getElementById('valUniqueIps').textContent = uniqueIps;
      const msgs = logs.filter(l => l.eventType === 'MESSAGE_DISPATCHED').length;
      document.getElementById('valDispatches').textContent = msgs;
    }

    async function verifyChain() {
      try {
        const res = await fetch('/api/admin/verify-audit-chain?key=' + encodeURIComponent(ADMIN_KEY));
        const data = await res.json();
        if (data.isValid) {
          document.getElementById('valChainStatus').textContent = 'VERIFIED 100%';
          document.getElementById('valChainStatus').style.color = 'var(--primary)';
          document.getElementById('lblHeadHash').textContent = data.headHash || 'Genesis Anchor';
        } else {
          document.getElementById('valChainStatus').textContent = 'COMPROMISED';
          document.getElementById('valChainStatus').style.color = 'var(--rose)';
          document.getElementById('lblHeadHash').textContent = 'ANOMALY DETECTED: ' + data.error;
        }
      } catch (err) {
        document.getElementById('valChainStatus').textContent = 'FETCH ERROR';
      }
    }

    function renderTable(logs) {
      const tbody = document.getElementById('logsTableBody');
      if (logs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding: 40px; color: var(--text-dim);">No forensic events recorded yet.</td></tr>';
        document.getElementById('lblRecordCount').textContent = '0 entries';
        return;
      }

      document.getElementById('lblRecordCount').textContent = 'Showing ' + logs.length + ' entries';
      tbody.innerHTML = logs.map(l => {
        let tagClass = 'tag-connected';
        if (l.eventType === 'ROOM_JOINED') tagClass = 'tag-joined';
        else if (l.eventType === 'MESSAGE_DISPATCHED') tagClass = 'tag-message';
        else if (l.eventType === 'ROOM_ERASED' || l.eventType === 'ROOM_LEFT') tagClass = 'tag-erased';

        const hashPreview = l.packet && l.packet.ciphertext ? l.packet.ciphertext.substring(0, 16) + '...' : '—';
        const entryHash = l.hash ? l.hash.substring(0, 16) + '...' : 'GENESIS';

        return '<tr>' +
          '<td>' + l.timestamp + '</td>' +
          '<td><span class="mono" style="color:var(--cyan);">' + (l.ip || '127.0.0.1') + '</span></td>' +
          '<td><span class="tag ' + tagClass + '">' + l.eventType + '</span></td>' +
          '<td><span class="mono">' + (l.roomId || '—') + '</span></td>' +
          '<td><span class="mono">' + (l.socketId ? l.socketId.substring(0, 10) : '—') + '</span></td>' +
          '<td><span class="mono" style="color:var(--text-dim);">' + hashPreview + '</span></td>' +
          '<td><span class="mono" style="color:var(--primary);">' + entryHash + '</span></td>' +
        '</tr>';
      }).join('');
    }

    function filterLogs() {
      const query = document.getElementById('searchInput').value.toLowerCase();
      const filtered = allLogs.filter(l => 
        (l.ip && l.ip.toLowerCase().includes(query)) ||
        (l.eventType && l.eventType.toLowerCase().includes(query)) ||
        (l.roomId && l.roomId.toLowerCase().includes(query)) ||
        (l.socketId && l.socketId.toLowerCase().includes(query))
      );
      renderTable(filtered);
    }

    function exportCsv() {
      if (allLogs.length === 0) return alert('No logs available to export.');
      let csv = 'Timestamp,IP,Event,RoomId,SocketId,CiphertextHash,MerkleEntryHash\n';
      allLogs.forEach(l => {
        csv += '"' + l.timestamp + '","' + (l.ip||'') + '","' + (l.eventType||'') + '","' + (l.roomId||'') + '","' + (l.socketId||'') + '","' + (l.packet?.ciphertext?.substring(0,16)||'') + '","' + (l.hash||'') + '"\n';
      });
      const blob = new Blob([csv], { type: 'text/csv' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'certin_forensic_audit_' + Date.now() + '.csv';
      a.click();
    }

    window.onload = loadData;
  </script>
</body>
</html>`;
}

module.exports = {
  renderAdminDashboardHtml
};
