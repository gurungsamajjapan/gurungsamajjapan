(() => {
  const status = document.getElementById("management-status");
  const content = document.getElementById("management-content");
  const refreshButton = document.getElementById("refresh-members");
  const tabs = [...document.querySelectorAll(".management-tab")];
  const panels = [...document.querySelectorAll(".management-panel")];
  const memberRows = document.getElementById("member-rows");
  const pendingRows = document.getElementById("pending-rows");
  const memberCount = document.getElementById("member-count");
  const pendingCount = document.getElementById("pending-count");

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

  async function loadLists() {
    refreshButton.disabled = true;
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
  window.GS_I18N.ready.then(loadLists).catch(error => {
    console.error("Could not initialize member management.", error);
    status.classList.add("error");
    status.textContent = "Could not load member management. Please try again.";
  });
})();
