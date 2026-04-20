(function () {
  "use strict";

  const STORAGE_KEY = "spy.customData";
  const Spy = (window.Spy = window.Spy || {});

  /* --------------------------------------------------------
     Data layer — persistent custom category/item overrides
     -------------------------------------------------------- */

  function emptyData() {
    return {
      customCategories: [],
      customItemsByDefaultCat: {},
      removedDefaultItems: {}
    };
  }

  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return emptyData();
      const parsed = JSON.parse(raw);
      return {
        customCategories: Array.isArray(parsed.customCategories) ? parsed.customCategories : [],
        customItemsByDefaultCat: parsed.customItemsByDefaultCat && typeof parsed.customItemsByDefaultCat === "object" ? parsed.customItemsByDefaultCat : {},
        removedDefaultItems: parsed.removedDefaultItems && typeof parsed.removedDefaultItems === "object" ? parsed.removedDefaultItems : {}
      };
    } catch (e) {
      console.warn("Konnte gespeicherte Daten nicht lesen", e);
      return emptyData();
    }
  }

  function saveData(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      console.error("Konnte nicht speichern", e);
      return false;
    }
  }

  /* --------------------------------------------------------
     Build effective categories (defaults + overrides + custom)
     -------------------------------------------------------- */

  function uniquePreserve(arr) {
    const seen = new Set();
    const out = [];
    for (const item of arr) {
      const key = item.trim();
      if (!key) continue;
      const k = key.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(key);
    }
    return out;
  }

  function getEffectiveCategories() {
    const data = loadData();
    const defaults = Spy.defaultCategories || [];

    const defaultCats = defaults.map((cat) => {
      const added = data.customItemsByDefaultCat[cat.id] || [];
      const removed = new Set((data.removedDefaultItems[cat.id] || []).map((s) => s.toLowerCase()));
      const items = uniquePreserve([
        ...cat.items.filter((i) => !removed.has(i.toLowerCase())),
        ...added
      ]);
      return { id: cat.id, name: cat.name, builtin: true, items };
    });

    const customCats = (data.customCategories || []).map((cat) => ({
      id: cat.id,
      name: cat.name,
      builtin: false,
      items: uniquePreserve(cat.items || [])
    }));

    return [...defaultCats, ...customCats];
  }

  /* --------------------------------------------------------
     Parse comma- or newline-separated input into items list
     -------------------------------------------------------- */

  function parseItems(raw) {
    if (!raw) return [];
    return uniquePreserve(
      raw
        .split(/[,\n;]+/)
        .map((s) => s.trim())
    );
  }

  /* --------------------------------------------------------
     Mutations
     -------------------------------------------------------- */

  function slugify(str) {
    return str
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[ß]/g, "ss")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "kategorie";
  }

  function isDefaultCatId(id) {
    return (Spy.defaultCategories || []).some((c) => c.id === id);
  }

  function createCategory(name, items) {
    const data = loadData();
    const trimmed = name.trim();
    if (!trimmed) throw new Error("Name darf nicht leer sein");

    const allCats = getEffectiveCategories();
    if (allCats.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) {
      throw new Error("Eine Kategorie mit diesem Namen existiert schon");
    }

    let id = slugify(trimmed);
    let tries = 0;
    while (isDefaultCatId(id) || data.customCategories.some((c) => c.id === id)) {
      tries += 1;
      id = slugify(trimmed) + "-" + tries;
    }

    const cleanItems = uniquePreserve(items || []);
    data.customCategories.push({ id, name: trimmed, items: cleanItems });
    saveData(data);
    return id;
  }

  function updateCategory(catId, nextName, nextItems) {
    const data = loadData();
    const trimmedName = (nextName || "").trim();
    if (!trimmedName) throw new Error("Name darf nicht leer sein");
    const cleanItems = uniquePreserve(nextItems || []);

    if (isDefaultCatId(catId)) {
      const def = Spy.defaultCategories.find((c) => c.id === catId);
      const defLower = def.items.map((i) => i.toLowerCase());
      const nextLower = cleanItems.map((i) => i.toLowerCase());
      const removed = def.items.filter((i) => !nextLower.includes(i.toLowerCase()));
      const added = cleanItems.filter((i) => !defLower.includes(i.toLowerCase()));
      data.removedDefaultItems[catId] = removed;
      data.customItemsByDefaultCat[catId] = added;
    } else {
      const cat = data.customCategories.find((c) => c.id === catId);
      if (!cat) throw new Error("Kategorie nicht gefunden");
      cat.name = trimmedName;
      cat.items = cleanItems;
    }
    saveData(data);
  }

  function deleteCategory(catId) {
    const data = loadData();
    if (isDefaultCatId(catId)) {
      throw new Error("Standard-Kategorien können nicht gelöscht werden");
    }
    data.customCategories = data.customCategories.filter((c) => c.id !== catId);
    saveData(data);
  }

  function resetDefault(catId) {
    const data = loadData();
    if (!isDefaultCatId(catId)) throw new Error("Nur für Standard-Kategorien");
    delete data.customItemsByDefaultCat[catId];
    delete data.removedDefaultItems[catId];
    saveData(data);
  }

  function addItem(catId, term) {
    const data = loadData();
    const value = (term || "").trim();
    if (!value) return;

    if (isDefaultCatId(catId)) {
      const def = Spy.defaultCategories.find((c) => c.id === catId);
      const removed = data.removedDefaultItems[catId] || [];
      data.removedDefaultItems[catId] = removed.filter((i) => i.toLowerCase() !== value.toLowerCase());
      const already =
        def.items.some((i) => i.toLowerCase() === value.toLowerCase()) ||
        (data.customItemsByDefaultCat[catId] || []).some((i) => i.toLowerCase() === value.toLowerCase());
      if (!already) {
        data.customItemsByDefaultCat[catId] = [...(data.customItemsByDefaultCat[catId] || []), value];
      }
    } else {
      const cat = data.customCategories.find((c) => c.id === catId);
      if (!cat) throw new Error("Kategorie nicht gefunden");
      const already = cat.items.some((i) => i.toLowerCase() === value.toLowerCase());
      if (!already) cat.items.push(value);
    }
    saveData(data);
  }

  function removeItem(catId, term) {
    const data = loadData();
    const target = (term || "").toLowerCase();
    if (isDefaultCatId(catId)) {
      const def = Spy.defaultCategories.find((c) => c.id === catId);
      data.customItemsByDefaultCat[catId] = (data.customItemsByDefaultCat[catId] || []).filter(
        (i) => i.toLowerCase() !== target
      );
      if (def.items.some((i) => i.toLowerCase() === target)) {
        const removed = data.removedDefaultItems[catId] || [];
        if (!removed.some((i) => i.toLowerCase() === target)) {
          data.removedDefaultItems[catId] = [...removed, term];
        }
      }
    } else {
      const cat = data.customCategories.find((c) => c.id === catId);
      if (!cat) return;
      cat.items = cat.items.filter((i) => i.toLowerCase() !== target);
    }
    saveData(data);
  }

  /* --------------------------------------------------------
     Import / Export
     -------------------------------------------------------- */

  function exportData() {
    const data = loadData();
    const payload = {
      app: "spy-pass-and-play",
      version: 1,
      exportedAt: new Date().toISOString(),
      data
    };
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "spy-kategorien-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function importData(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Datei konnte nicht gelesen werden"));
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          const d = parsed && parsed.data ? parsed.data : parsed;
          if (!d || typeof d !== "object") {
            return reject(new Error("Unbekanntes Dateiformat"));
          }
          const merged = loadData();
          if (Array.isArray(d.customCategories)) {
            for (const incoming of d.customCategories) {
              if (!incoming || !incoming.name || !Array.isArray(incoming.items)) continue;
              const existing = merged.customCategories.find(
                (c) => c.name.toLowerCase() === incoming.name.toLowerCase()
              );
              if (existing) {
                existing.items = uniquePreserve([...existing.items, ...incoming.items]);
              } else {
                merged.customCategories.push({
                  id: incoming.id || slugify(incoming.name),
                  name: incoming.name,
                  items: uniquePreserve(incoming.items)
                });
              }
            }
          }
          if (d.customItemsByDefaultCat && typeof d.customItemsByDefaultCat === "object") {
            for (const [k, v] of Object.entries(d.customItemsByDefaultCat)) {
              if (!Array.isArray(v)) continue;
              merged.customItemsByDefaultCat[k] = uniquePreserve([
                ...(merged.customItemsByDefaultCat[k] || []),
                ...v
              ]);
            }
          }
          if (d.removedDefaultItems && typeof d.removedDefaultItems === "object") {
            for (const [k, v] of Object.entries(d.removedDefaultItems)) {
              if (!Array.isArray(v)) continue;
              merged.removedDefaultItems[k] = uniquePreserve([
                ...(merged.removedDefaultItems[k] || []),
                ...v
              ]);
            }
          }
          saveData(merged);
          resolve();
        } catch (err) {
          reject(err);
        }
      };
      reader.readAsText(file);
    });
  }

  /* --------------------------------------------------------
     Public API
     -------------------------------------------------------- */

  Spy.store = {
    getEffectiveCategories,
    parseItems,
    createCategory,
    updateCategory,
    deleteCategory,
    resetDefault,
    addItem,
    removeItem,
    isDefaultCatId,
    exportData,
    importData
  };
})();
