(() => {
  const status = document.getElementById("management-status");
  const content = document.getElementById("management-content");
  const refreshButton = document.getElementById("refresh-members");
  const downloadButton = document.getElementById("download-members");
  const tabs = [...document.querySelectorAll(".management-tab")];
  const panels = [...document.querySelectorAll(".management-panel")];
  const memberRows = document.getElementById("member-rows");
  const pendingRows = document.getElementById("pending-rows");
  const memberCount = document.getElementById("member-count");
  const pendingCount = document.getElementById("pending-count");
  let currentMembers = [];

  const t = value => window.GS_I18N.t(value);
  const displayValue = value => value == null || value === "" ? "—" : String(value);

  function addEmptyRow(tbody, columns, message) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = columns;
    cell.className = "empty-row";
    cell.textContent = t(message);
    row.append(cell);
    tbody.replaceChildren(row);
  }

  function addRows(tbody, rows, columns, emptyMessage) {
    if (rows.length === 0) {
      addEmptyRow(tbody, columns.length, emptyMessage);
      return;
    }

    tbody.replaceChildren(...rows.map(item => {
      const row = document.createElement("tr");
      for (const [key, format, render] of columns) {
        const cell = document.createElement("td");
        if (render) {
          render(cell, item);
        } else {
          cell.textContent = format ? format(item[key]) : displayValue(item[key]);
        }
        row.append(cell);
      }
      return row;
    }));
  }

  async function reviewApplication(applicationId, decision, trigger) {
    const confirmation = decision === "accept" ? "यो आवेदन स्वीकृत गर्ने हो?" : "यो आवेदन अस्वीकार गर्ने हो?";
    if (!window.confirm(t(confirmation))) return;
    const buttons = [...trigger.closest("tr").querySelectorAll("button")];
    buttons.forEach(button => { button.disabled = true; });
    let failureMessage = t("आवेदन अद्यावधिक गर्न सकिएन। कृपया फेरि प्रयास गर्नुहोस्।");

    try {
      const response = await fetch("/api/admin/review-application.php", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ applicationId, decision })
      });
      if (response.status === 401) {
        location.replace("login.html");
        return;
      }
      if (response.status === 403) {
        location.replace("account.html");
        return;
      }
      if (response.status === 409) {
        failureMessage = t("आवेदन पहिले नै समीक्षा भएको वा सदस्यता अवस्था परिवर्तन भएको छ।");
        throw new Error("review_conflict");
      }
      if (response.status === 422) {
        failureMessage = t("यो आवेदनको योजना मान्य छैन। प्रशासकलाई सम्पर्क गर्नुहोस्।");
        throw new Error("invalid_plan");
      }
      if (!response.ok) throw new Error(`Application review failed: ${response.status}`);
      const result = await response.json();
      if (!result.ok) throw new Error("Application review response was invalid.");

      if (await loadLists()) {
        status.classList.remove("error");
        status.hidden = false;
        if (decision === "accept") {
          status.textContent = t(
            result.emailSent === true
              ? "आवेदन स्वीकृत भयो र इमेल पठाइयो।"
              : result.emailSent === false
                ? "आवेदन स्वीकृत भयो, तर पुष्टि इमेल पठाउन सकिएन।"
                : "आवेदन स्वीकृत भयो।"
          );
        } else {
          status.textContent = t("आवेदन अस्वीकृत भयो।");
        }
      }
    } catch (error) {
      console.error("Could not review membership application.", error);
      status.classList.add("error");
      status.hidden = false;
      status.textContent = failureMessage;
    } finally {
      buttons.forEach(button => { button.disabled = false; });
    }
  }

  function renderLists(data) {
    if (!Array.isArray(data.members) || !Array.isArray(data.pending)) {
      throw new Error("Member list response has an invalid format.");
    }

    memberCount.textContent = String(data.members.length);
    pendingCount.textContent = String(data.pending.length);
    currentMembers = data.members;
    if (downloadButton) downloadButton.disabled = currentMembers.length === 0;
    addRows(memberRows, data.members, [
      ["membership_number"],
      ["name"],
      ["email"],
      ["expiry_at", value => value || t("आजीवन")],
      ["renewed_at"]
    ], "सक्रिय सदस्य भेटिएनन्।");
    addRows(pendingRows, data.pending, [
      ["membership_number"],
      ["mode", value => t(value === "renew" ? "नवीकरण" : "नयाँ सदस्यता")],
      ["name"],
      ["email"],
      ["plan"],
      ["created_at"],
      ["application_id", null, (cell, item) => {
        const link = document.createElement("a");
        link.href = `/api/admin/receipt.php?id=${encodeURIComponent(item.application_id)}`;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.setAttribute("aria-label", t("भुक्तानी रसिद हेर्नुहोस्"));
        const image = document.createElement("img");
        image.className = "receipt-thumbnail";
        image.alt = t("भुक्तानी रसिद");
        image.loading = "lazy";
        image.addEventListener("error", () => {
          cell.textContent = t("रसिद उपलब्ध छैन");
        }, { once: true });
        link.append(image);
        image.src = link.href;
        cell.append(link);
      }],
      ["application_id", null, (cell, item) => {
        const actions = document.createElement("div");
        actions.className = "application-actions";
        for (const [decision, label, className] of [
          ["accept", "स्वीकृत गर्नुहोस्", "application-accept"],
          ["decline", "अस्वीकार गर्नुहोस्", "application-decline"]
        ]) {
          const button = document.createElement("button");
          button.type = "button";
          button.className = className;
          button.textContent = t(label);
          button.addEventListener("click", () => reviewApplication(item.application_id, decision, button));
          actions.append(button);
        }
        cell.append(actions);
      }]
    ], "स्वीकृतिका लागि आवेदन छैनन्।");
  }

  function selectTab(selectedTab) {
    tabs.forEach(tab => {
      const selected = tab === selectedTab;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    panels.forEach(panel => {
      panel.hidden = panel.id !== selectedTab.getAttribute("aria-controls");
    });
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => selectTab(tab));
    tab.addEventListener("keydown", event => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const direction = event.key === "ArrowRight" ? 1 : -1;
      const next = tabs[(index + direction + tabs.length) % tabs.length];
      selectTab(next);
      next.focus();
    });
  });

  // Minimal zero-dependency .xlsx builder (STORED ZIP + OOXML inlineStr cells).
  function crc32(bytes) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
      crc ^= bytes[i];
      for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (crc & 1 ? 0xEDB88320 : 0);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function makeZip(files) {
    const encoder = new TextEncoder();
    const locals = [];
    const centrals = [];
    let offset = 0;

    for (const [name, content] of files) {
      const nameBytes = encoder.encode(name);
      const dataBytes = encoder.encode(content);
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      const local = new Uint8Array(30 + nameBytes.length + size);
      const lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034B50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true); // UTF-8 flag
      lv.setUint16(8, 0, true);      // STORE (no compression)
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0x5421, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      local.set(nameBytes, 30);
      local.set(dataBytes, 30 + nameBytes.length);
      locals.push(local);

      const central = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(central.buffer);
      cv.setUint32(0, 0x02014B50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0x5421, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      central.set(nameBytes, 46);
      centrals.push(central);

      offset += local.length;
    }

    const centralSize = centrals.reduce((sum, part) => sum + part.length, 0);
    const end = new Uint8Array(22);
    const ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054B50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob([...locals, ...centrals, end], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
  }

  function xmlEsc(value) {
    return String(value == null ? "" : value)
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function buildMembersWorkbook(members) {
    const headers = [
      t("सदस्यता नम्बर"),
      t("पूरा नाम"),
      t("इमेल"),
      t("समाप्ति मिति"),
      t("अन्तिम स्वीकृति")
    ];
    const colLetters = ["A", "B", "C", "D", "E"];
    const rows = [
      headers,
      ...members.map(m => [
        m.membership_number || "",
        m.name || "",
        m.email || "",
        m.expiry_at || t("आजीवन"),
        m.renewed_at || ""
      ])
    ];
    const rowXml = rows.map((cells, rIdx) => {
      const style = rIdx === 0 ? ' s="1"' : "";
      const cellsXml = cells.map((val, cIdx) =>
        `<c r="${colLetters[cIdx]}${rIdx + 1}" t="inlineStr"${style}><is><t xml:space="preserve">${xmlEsc(val)}</t></is></c>`
      ).join("");
      return `<row r="${rIdx + 1}">${cellsXml}</row>`;
    }).join("");

    const sheetXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<cols>' +
      '<col min="1" max="1" width="20" customWidth="1"/>' +
      '<col min="2" max="2" width="26" customWidth="1"/>' +
      '<col min="3" max="3" width="32" customWidth="1"/>' +
      '<col min="4" max="4" width="16" customWidth="1"/>' +
      '<col min="5" max="5" width="22" customWidth="1"/>' +
      '</cols>' +
      `<sheetData>${rowXml}</sheetData>` +
      '</worksheet>';

    const stylesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<fonts count="2">' +
      '<font><sz val="11"/><name val="Calibri"/></font>' +
      '<font><b/><sz val="11"/><color rgb="FF1B5EA6"/><name val="Calibri"/></font>' +
      '</fonts>' +
      '<fills count="3">' +
      '<fill><patternFill patternType="none"/></fill>' +
      '<fill><patternFill patternType="gray125"/></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FFEDF4FC"/></patternFill></fill>' +
      '</fills>' +
      '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="2">' +
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
      '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>' +
      '</cellXfs>' +
      '</styleSheet>';

    const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      '</Types>';

    const rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      '</Relationships>';

    const workbook = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<sheets><sheet name="Members" sheetId="1" r:id="rId1"/></sheets>' +
      '</workbook>';

    const workbookRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '</Relationships>';

    return makeZip([
      ["[Content_Types].xml", contentTypes],
      ["_rels/.rels", rootRels],
      ["xl/workbook.xml", workbook],
      ["xl/_rels/workbook.xml.rels", workbookRels],
      ["xl/styles.xml", stylesXml],
      ["xl/worksheets/sheet1.xml", sheetXml]
    ]);
  }

  function downloadMembersExcel() {
    if (currentMembers.length === 0) return;
    const blob = buildMembersWorkbook(currentMembers);
    const today = new Date();
    const stamp = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `gurung-samaj-members-${stamp}.xlsx`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function loadLists() {
    refreshButton.disabled = true;
    if (downloadButton) downloadButton.disabled = true;
    status.hidden = false;
    status.classList.remove("error");
    status.textContent = t("सदस्य विवरण लोड हुँदैछ…");

    try {
      const response = await fetch("/api/admin/members.php", {
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" }
      });
      if (response.status === 401) {
        location.replace("login.html");
        return;
      }
      if (response.status === 403) {
        location.replace("account.html");
        return;
      }
      if (!response.ok) throw new Error(`Member list request failed: ${response.status}`);
      renderLists(await response.json());
      status.hidden = true;
      content.hidden = false;
      return true;
    } catch (error) {
      console.error("Could not load member management data.", error);
      status.classList.add("error");
      status.textContent = t("सदस्य विवरण लोड गर्न सकिएन। कृपया फेरि प्रयास गर्नुहोस्।");
      return false;
    } finally {
      refreshButton.disabled = false;
    }
  }

  refreshButton.addEventListener("click", loadLists);
  if (downloadButton) downloadButton.addEventListener("click", downloadMembersExcel);
  window.GS_I18N.ready.then(loadLists).catch(error => {
    console.error("Could not initialize member management.", error);
    status.classList.add("error");
    status.textContent = "Could not load member management. Please try again.";
  });
})();
