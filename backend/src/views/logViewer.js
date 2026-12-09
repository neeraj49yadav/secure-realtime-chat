/**
 * Interactive Daily Log Viewer HTML Template
 * Renders an intuitive, human-friendly log reader for developer and admin tracking.
 */

function renderLogViewerHtml(selectedDate, availableDates, logEntries, rawContent, adminKey = '') {
  const datesOptions = availableDates
    .map(
      (d) =>
        `<option value="${d}" ${d === selectedDate ? 'selected' : ''}>📅 ${d} ${
          d === availableDates[0] ? '(Today)' : ''
        }</option>`
    )
    .join('');

  // Stats calculation
  const totalMessages = logEntries.filter((e) => e.eventType.includes('MESSAGE')).length;
  const totalRooms = new Set(logEntries.map((e) => e.roomId).filter(Boolean)).size;
  const totalConnections = logEntries.filter((e) => e.eventType.includes('CONNECT')).length;
  const totalDeletions = logEntries.filter((e) => e.eventType.includes('DESTROY')).length;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Activity & Audit Log Viewer · ${selectedDate}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg: #0b1120;
      --card-bg: #1e293b;
      --card-border: #334155;
      --primary: #00a884;
      --primary-hover: #008f6f;
      --accent-blue: #38bdf8;
      --accent-purple: #a855f7;
      --accent-rose: #f43f5e;
      --accent-amber: #f59e0b;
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
    }
    .container { max-width: 1400px; margin: 0 auto; }
    
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 24px;
      padding-bottom: 20px;
      border-bottom: 1px solid var(--card-border);
      flex-wrap: wrap;
      gap: 16px;
    }
    .brand { display: flex; align-items: center; gap: 14px; }
    .brand-icon {
      width: 48px;
      height: 48px;
      background: rgba(0, 168, 132, 0.15);
      border: 1px solid var(--primary);
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 24px;
    }
    .brand h1 { font-size: 20px; font-weight: 800; color: #fff; letter-spacing: -0.5px; }
    .brand p { font-size: 13px; color: var(--text-muted); }

    .header-controls { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
    select, button, input {
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      color: #fff;
      padding: 10px 14px;
      border-radius: 8px;
      font-family: inherit;
      font-size: 13px;
      outline: none;
      transition: all 0.2s;
    }
    select:focus, input:focus { border-color: var(--primary); }
    button {
      cursor: pointer;
      font-weight: 700;
      background: rgba(0, 168, 132, 0.2);
      border-color: var(--primary);
      color: #2dd4bf;
    }
    button:hover { background: var(--primary); color: #fff; }
    button.btn-secondary {
      background: #334155;
      border-color: #475569;
      color: #e2e8f0;
    }
    button.btn-secondary:hover { background: #475569; }

    /* KPI Stats Bar */
    .kpi-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }
    .kpi-card {
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 12px;
      padding: 16px 20px;
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .kpi-icon {
      width: 44px;
      height: 44px;
      border-radius: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 22px;
    }
    .kpi-info h3 { font-size: 22px; font-weight: 800; color: #fff; font-family: 'JetBrains Mono', monospace; }
    .kpi-info span { font-size: 12px; color: var(--text-muted); font-weight: 500; }

    /* Filter & Search Bar */
    .toolbar {
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 12px;
      padding: 14px 18px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 20px;
      flex-wrap: wrap;
      gap: 14px;
    }
    .filter-pills { display: flex; gap: 8px; flex-wrap: wrap; }
    .filter-pill {
      background: transparent;
      border: 1px solid #475569;
      color: #94a3b8;
      padding: 6px 12px;
      border-radius: 20px;
      font-size: 12px;
      cursor: pointer;
      font-weight: 600;
    }
    .filter-pill.active {
      background: var(--primary);
      border-color: var(--primary);
      color: #fff;
    }
    .search-box {
      width: 280px;
      background: #0f172a;
      border: 1px solid #334155;
    }

    /* Log Feed */
    .log-feed {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .log-item {
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 10px;
      padding: 14px 18px;
      display: flex;
      align-items: center;
      gap: 16px;
      transition: all 0.15s;
    }
    .log-item:hover {
      border-color: #475569;
      background: #243248;
    }
    .log-time {
      font-family: 'JetBrains Mono', monospace;
      font-size: 12px;
      color: var(--text-dim);
      white-space: nowrap;
      min-width: 140px;
    }
    .log-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 700;
      white-space: nowrap;
      font-family: 'JetBrains Mono', monospace;
    }
    .badge-message { background: rgba(0, 168, 132, 0.15); color: #2dd4bf; border: 1px solid rgba(0, 168, 132, 0.3); }
    .badge-room { background: rgba(56, 189, 248, 0.15); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.3); }
    .badge-host { background: rgba(168, 85, 247, 0.15); color: #c084fc; border: 1px solid rgba(168, 85, 247, 0.3); }
    .badge-destroy { background: rgba(244, 63, 94, 0.15); color: #fb7185; border: 1px solid rgba(244, 63, 94, 0.3); }
    .badge-connect { background: rgba(245, 158, 11, 0.15); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.3); }
    
    .log-details {
      flex: 1;
      font-size: 13px;
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
    }
    .room-pill {
      background: #0f172a;
      border: 1px solid #334155;
      padding: 2px 8px;
      border-radius: 4px;
      font-family: 'JetBrains Mono', monospace;
      font-weight: 700;
      color: #38bdf8;
      font-size: 12px;
    }
    .sender-pill {
      color: #94a3b8;
      font-weight: 600;
      font-size: 12px;
    }
    .msg-quote {
      background: rgba(0, 168, 132, 0.1);
      border-left: 3px solid var(--primary);
      padding: 4px 10px;
      border-radius: 0 6px 6px 0;
      color: #f1f5f9;
      font-weight: 500;
    }
    .meta-tag {
      font-size: 11px;
      color: var(--text-dim);
      font-family: 'JetBrains Mono', monospace;
    }

    /* Raw View Modal */
    #rawViewContainer {
      display: none;
      background: #030712;
      border: 1px solid var(--card-border);
      border-radius: 12px;
      padding: 20px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 12px;
      line-height: 1.6;
      white-space: pre-wrap;
      word-break: break-all;
      color: #a5f3fc;
      max-height: 700px;
      overflow-y: auto;
    }
    .empty-state {
      text-align: center;
      padding: 60px 20px;
      color: var(--text-dim);
    }
    .empty-icon { font-size: 40px; margin-bottom: 12px; }
  </style>
</head>
<body>
  <div class="container">
    <!-- Header -->
    <header>
      <div class="brand">
        <div class="brand-icon">📜</div>
        <div>
          <h1>Activity & Message Audit Log</h1>
          <p>Daily Date-Separated Audit Tracker (GLA University CEA)</p>
        </div>
      </div>
      <div class="header-controls">
        <select id="dateSelector">
          ${datesOptions}
        </select>
        <button id="refreshBtn">🔄 Refresh</button>
        <button id="rawViewBtn" class="btn-secondary">👁️ Raw Text</button>
        <button id="downloadBtn" class="btn-secondary">⬇️ Download</button>
      </div>
    </header>

    <!-- KPI Summary Row -->
    <div class="kpi-row">
      <div class="kpi-card">
        <div class="kpi-icon" style="background: rgba(0,168,132,0.15); color: #2dd4bf;">💬</div>
        <div class="kpi-info">
          <h3>${totalMessages}</h3>
          <span>Messages Logged</span>
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-icon" style="background: rgba(56,189,248,0.15); color: #38bdf8;">🚪</div>
        <div class="kpi-info">
          <h3>${totalRooms}</h3>
          <span>Active / Joined Rooms</span>
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-icon" style="background: rgba(245,158,11,0.15); color: #fbbf24;">🔌</div>
        <div class="kpi-info">
          <h3>${totalConnections}</h3>
          <span>Device Connections</span>
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-icon" style="background: rgba(244,63,94,0.15); color: #fb7185;">🗑️</div>
        <div class="kpi-info">
          <h3>${totalDeletions}</h3>
          <span>Room Deletions (RAM Wiped)</span>
        </div>
      </div>
    </div>

    <!-- Toolbar / Filter -->
    <div class="toolbar">
      <div class="filter-pills">
        <button class="filter-pill active" data-filter="ALL">All Events</button>
        <button class="filter-pill" data-filter="MESSAGE">💬 Messages Only</button>
        <button class="filter-pill" data-filter="ROOM">🚪 Rooms & Handover</button>
        <button class="filter-pill" data-filter="CONNECT">🔌 Connections</button>
      </div>
      <input type="text" id="searchInput" class="search-box" placeholder="🔍 Search room, sender, or text..." />
    </div>

    <!-- Log Items Feed -->
    <div id="logFeed" class="log-feed">
      ${
        logEntries.length === 0
          ? `<div class="empty-state">
              <div class="empty-icon">📂</div>
              <h3>No activity recorded yet for ${selectedDate}</h3>
              <p>Events and message transmissions will appear here as they occur.</p>
            </div>`
          : logEntries
              .map((item) => {
                let badgeClass = 'badge-message';
                let typeCat = 'MESSAGE';
                if (item.eventType.includes('ROOM')) { badgeClass = 'badge-room'; typeCat = 'ROOM'; }
                if (item.eventType.includes('HOST')) { badgeClass = 'badge-host'; typeCat = 'ROOM'; }
                if (item.eventType.includes('DESTROY')) { badgeClass = 'badge-destroy'; typeCat = 'ROOM'; }
                if (item.eventType.includes('CONNECT')) { badgeClass = 'badge-connect'; typeCat = 'CONNECT'; }

                return `
                <div class="log-item" data-category="${typeCat}" data-text="${(item.raw || '').toLowerCase()}">
                  <div class="log-time">${item.timeFormatted}</div>
                  <div class="log-badge ${badgeClass}">${item.icon} ${item.eventType}</div>
                  <div class="log-details">
                    ${item.roomId ? `<span class="room-pill">🔒 ${item.roomId}</span>` : ''}
                    ${item.sender ? `<span class="sender-pill">👤 ${item.sender}</span>` : ''}
                    ${item.message ? `<span class="msg-quote">${item.message}</span>` : ''}
                    ${item.detailsText ? `<span>${item.detailsText}</span>` : ''}
                    ${item.ip ? `<span class="meta-tag">IP: ${item.ip}</span>` : ''}
                    ${item.ttl ? `<span class="meta-tag">⏱️ TTL: ${item.ttl}</span>` : ''}
                  </div>
                </div>`;
              })
              .join('')
      }
    </div>

    <!-- Raw Text Container (Hidden by default) -->
    <div id="rawViewContainer">${rawContent || 'No logs recorded.'}</div>
  </div>

  <script>
    let currentFilter = 'ALL';

    function applyFilter(category, btn) {
      currentFilter = category;
      document.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
      if (btn) btn.classList.add('active');
      applySearch();
    }

    function applySearch() {
      const q = document.getElementById('searchInput').value.toLowerCase().trim();
      document.querySelectorAll('.log-item').forEach(item => {
        const cat = item.getAttribute('data-category');
        const text = item.getAttribute('data-text');

        const matchesCat = currentFilter === 'ALL' || cat === currentFilter;
        const matchesQuery = !q || text.includes(q);

        item.style.display = (matchesCat && matchesQuery) ? 'flex' : 'none';
      });
    }

    function toggleRawView() {
      const feed = document.getElementById('logFeed');
      const raw = document.getElementById('rawViewContainer');
      const btn = document.getElementById('rawViewBtn');
      const isRaw = raw.style.display === 'block';

      if (isRaw) {
        raw.style.display = 'none';
        feed.style.display = 'flex';
        if (btn) btn.textContent = '👁️ Raw Text';
      } else {
        raw.style.display = 'block';
        feed.style.display = 'none';
        if (btn) btn.textContent = '📋 Formatted';
      }
    }

    const adminKeyParam = '${encodeURIComponent(adminKey)}';

    function downloadLog() {
      window.location.href = '/api/logs/${selectedDate}?key=' + adminKeyParam;
    }

    document.getElementById('dateSelector')?.addEventListener('change', function () {
      window.location.href = '/logs?date=' + encodeURIComponent(this.value) + '&key=' + adminKeyParam;
    });

    document.getElementById('refreshBtn')?.addEventListener('click', function () {
      window.location.reload();
    });

    document.getElementById('rawViewBtn')?.addEventListener('click', toggleRawView);
    document.getElementById('downloadBtn')?.addEventListener('click', downloadLog);

    document.querySelectorAll('.filter-pill').forEach(btn => {
      btn.addEventListener('click', function () {
        applyFilter(this.getAttribute('data-filter') || 'ALL', this);
      });
    });

    document.getElementById('searchInput')?.addEventListener('input', applySearch);
  </script>
</body>
</html>`;
}

module.exports = { renderLogViewerHtml };
