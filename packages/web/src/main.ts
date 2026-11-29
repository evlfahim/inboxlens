import { listItems, archiveItem, restoreItem, toggleStar, archiveAllRead, undoArchive, exportItems, seedDemo, type ListParams } from "./api";
import type { Item } from "@inboxlens/core";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const listEl = $("list");
const searchEl = $<HTMLInputElement>("search");
const countEl = $("count");
const toastEl = $("toast");

let items: Item[] = [];
let selectedIndex = 0;

function toast(msg: string) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  setTimeout(() => toastEl.classList.remove("show"), 1800);
}

function readFilters(): ListParams {
  return {
    query: searchEl.value.trim(),
    source: ($<HTMLSelectElement>("filter-source").value) || "",
    tag: $<HTMLInputElement>("filter-tag").value.trim(),
    archived: $<HTMLSelectElement>("filter-archived").value,
    starred: $<HTMLSelectElement>("filter-starred").value,
    from: $<HTMLInputElement>("filter-from").value,
    to: $<HTMLInputElement>("filter-to").value,
    limit: 200,
  };
}

async function refresh() {
  const { items: list, total } = await listItems(readFilters());
  items = list;
  countEl.textContent = `${total} item${total === 1 ? "" : "s"}`;
  if (selectedIndex >= items.length) selectedIndex = Math.max(0, items.length - 1);
  render();
}

function selectedItem(): Item | null {
  return items[selectedIndex] ?? null;
}

function render() {
  listEl.innerHTML = "";
  if (!items.length) {
    listEl.innerHTML = `<div class="empty">No items. Try seeding demo data or adjusting filters.</div>`;
    return;
  }
  items.forEach((it, i) => {
    const el = document.createElement("article");
    el.className = "item" + (it.archived ? " archived" : "") + (i === selectedIndex ? " selected" : "");
    el.dataset.id = it.id;
    el.innerHTML = `
      <div>
        <h3>${escapeHtml(it.title)}</h3>
        <div class="meta">
          <span class="badge ${it.source}">${it.source}</span>
          <span>${new Date(it.created_at).toLocaleString()}</span>
          ${it.tags.map(t => `<span class="tag">#${escapeHtml(t)}</span>`).join("")}
          ${it.read ? "<span>read</span>" : "<span>unread</span>"}
        </div>
        <div class="body">${escapeHtml(it.body)}</div>
      </div>
      <div class="item-actions">
        <button class="star ${it.starred ? "on" : ""}" data-action="star" title="Star (s)">${it.starred ? "★" : "☆"}</button>
        <button data-action="${it.archived ? "restore" : "archive"}">${it.archived ? "Restore" : "Archive"}</button>
      </div>`;
    el.addEventListener("click", () => { selectedIndex = i; render(); });
    listEl.appendChild(el);
  });
  listEl.querySelector(".item.selected")?.scrollIntoView({ block: "nearest" });
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}

listEl.addEventListener("click", async (e) => {
  const btn = (e.target as HTMLElement).closest("button");
  if (!btn) return;
  const card = btn.closest(".item") as HTMLElement;
  const id = card?.dataset.id;
  if (!id) return;
  const action = btn.dataset.action;
  try {
    if (action === "archive") await archiveItem(id);
    else if (action === "restore") await restoreItem(id);
    else if (action === "star") await toggleStar(id);
    await refresh();
  } catch (err) { toast(String(err)); }
});

let searchTimer: number | undefined;
searchEl.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = window.setTimeout(refresh, 200);
});
for (const id of ["filter-source", "filter-tag", "filter-archived", "filter-starred", "filter-from", "filter-to"]) {
  $(id).addEventListener("input", refresh);
  $(id).addEventListener("change", refresh);
}

$("btn-archive-read").addEventListener("click", async () => {
  const r = await archiveAllRead();
  toast(`Archived ${r.archived.length} read item(s)`);
  await refresh();
});
$("btn-undo").addEventListener("click", async () => {
  const r = await undoArchive();
  toast(r.undone ? "Undone" : "Nothing to undo");
  await refresh();
});
$("btn-seed").addEventListener("click", async () => {
  const r = await seedDemo();
  toast(`Seeded ${r.inserted} (${r.skipped} skipped)`);
  await refresh();
});
$("btn-export").addEventListener("click", async () => {
  const fmt = prompt("Export format? (markdown/json/csv)", "markdown") || "markdown";
  const { content, filename } = await exportItems({ ...readFilters(), format: fmt as any });
  const blob = new Blob([content], { type: "text/plain" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
  toast(`Exported ${filename}`);
});

async function archiveSelected() {
  const it = selectedItem();
  if (!it) return;
  if (it.archived) await restoreItem(it.id);
  else await archiveItem(it.id);
  toast(it.archived ? "Restored" : "Archived");
  await refresh();
}

async function handleKey(e: KeyboardEvent) {
  const tag = (e.target as HTMLElement).tagName;
  const inField = tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA";
  if (e.key === "/" && !inField) { e.preventDefault(); searchEl.focus(); return; }
  if (inField) return;
  if (e.key === "ArrowDown" || e.key === "j") { e.preventDefault(); if (items.length) { selectedIndex = Math.min(items.length - 1, selectedIndex + 1); render(); } return; }
  if (e.key === "ArrowUp" || e.key === "k") { e.preventDefault(); if (items.length) { selectedIndex = Math.max(0, selectedIndex - 1); render(); } return; }
  if (e.key === "a") { e.preventDefault(); await archiveSelected(); return; }
  if (e.key === "s") { e.preventDefault(); const it = selectedItem(); if (it) { await toggleStar(it.id); await refresh(); } return; }
  if (e.key === "e") { e.preventDefault(); $("btn-export").click(); return; }
  if (e.key === "u") { e.preventDefault(); const r = await undoArchive(); toast(r.undone ? "Undone" : "Nothing to undo"); await refresh(); return; }
}

document.addEventListener("keydown", (e) => { handleKey(e).catch(err => toast(String(err))); });

refresh().catch(err => toast(String(err)));
