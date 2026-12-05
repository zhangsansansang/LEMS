const escapeHtml = (value) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function getCabinetSummary(state) {
  const grouped = new Map();
  for (const material of state.materials || []) {
    const cabinet = String(material.location || "").trim() || "未分配柜号";
    if (!grouped.has(cabinet)) grouped.set(cabinet, { cabinet, materialCount: 0, stock: 0, borrowed: 0 });
    const row = grouped.get(cabinet);
    row.materialCount += 1;
    row.stock += Number(material.quantity) || 0;
    for (const borrow of state.borrows || []) {
      const matches = (borrow.material_id && borrow.material_id === material.id) || (!borrow.material_id && borrow.material_name === material.name);
      if (matches) row.borrowed += Math.max(0, (Number(borrow.qty) || 0) - (Number(borrow.returned) || 0));
    }
  }
  return [...grouped.values()].sort((a, b) => a.cabinet.localeCompare(b.cabinet, "zh-CN", { numeric: true }));
}

export function buildCabinetPrintHtml(state, selectedCabinet = "") {
  const materials = state.materials || [];
  const cabinets = [...new Set(materials.map(m => String(m.location || "").trim() || "未分配柜号"))]
    .filter(c => !selectedCabinet || c === selectedCabinet)
    .sort((a, b) => a.localeCompare(b, "zh-CN", { numeric: true }));
  const pages = cabinets.map(cabinet => {
    const list = materials.filter(m => (String(m.location || "").trim() || "未分配柜号") === cabinet)
      .sort((a, b) => String(a.category || "").localeCompare(String(b.category || ""), "zh-CN") || String(a.name || "").localeCompare(String(b.name || ""), "zh-CN"));
    const rows = list.map(material => {
      const borrows = (state.borrows || []).filter(b => (b.material_id && b.material_id === material.id) || (!b.material_id && b.material_name === material.name))
        .map(b => ({ person: b.person || "", qty: Math.max(0, (Number(b.qty) || 0) - (Number(b.returned) || 0)), date: b.date || "" }))
        .filter(b => b.qty > 0);
      const borrowed = borrows.reduce((sum, b) => sum + b.qty, 0);
      const stock = Number(material.quantity) || 0;
      const borrowText = borrows.length ? borrows.map(b => escapeHtml(b.person) + " ×" + b.qty + "（" + escapeHtml(b.date) + "）").join("<br>") : "—";
      return "<tr><td>" + escapeHtml(material.code || "—") + "</td><td>" + escapeHtml(material.name || "") + "</td><td>" + escapeHtml(material.description || material.model || "") + "</td><td>" + escapeHtml(material.category || "其他物料") + "</td><td>" + (stock + borrowed) + "</td><td>" + stock + "</td><td>" + borrowed + "</td><td>" + borrowText + "</td><td class='write'></td></tr>";
    }).join("");
    const stock = list.reduce((sum, m) => sum + (Number(m.quantity) || 0), 0);
    const borrowed = list.reduce((sum, m) => sum + (state.borrows || []).filter(b => (b.material_id && b.material_id === m.id) || (!b.material_id && b.material_name === m.name)).reduce((n, b) => n + Math.max(0, (Number(b.qty) || 0) - (Number(b.returned) || 0)), 0), 0);
    return "<section class='page'><header><div><h1>机器视觉实验室物料清单</h1><h2>柜号：" + escapeHtml(cabinet) + "</h2></div><div class='meta'>打印日期：" + new Date().toLocaleDateString("zh-CN") + "<br>物料种类：" + list.length + "　当前在库：" + stock + "　借出在用：" + borrowed + "</div></header><table><thead><tr><th>物料编号</th><th>物料名称</th><th>描述 / 型号</th><th>分类</th><th>账面总量</th><th>在库</th><th>借出</th><th>借用人及日期</th><th>实盘数量</th></tr></thead><tbody>" + rows + "</tbody></table><footer>盘点说明：实盘数量请现场填写；借出物料已单独列示，不应直接判定为丢失。发现差异请回到 LEMS 核实借用记录。</footer></section>";
  });
  const css = "@page{size:A4 landscape;margin:12mm}*{box-sizing:border-box}body{font-family:Arial,'Microsoft YaHei',sans-serif;color:#222;margin:0;font-size:10pt}.page{page-break-after:always;break-after:page}.page:last-child{page-break-after:auto;break-after:auto}header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #222;padding-bottom:8px;margin-bottom:12px}h1{font-size:19pt;margin:0 0 5px}h2{font-size:15pt;margin:0}.meta{text-align:right;line-height:1.7;font-size:9pt}table{width:100%;border-collapse:collapse}th,td{border:1px solid #777;padding:6px 5px;text-align:left;vertical-align:top}th{background:#eee;white-space:nowrap}.write{min-width:60px}tbody tr{break-inside:avoid}footer{margin-top:12px;font-size:9pt;color:#444}@media screen{body{padding:18px;background:#eee}.page{background:#fff;padding:12mm;margin:0 auto 18px;max-width:297mm;min-height:180mm;box-shadow:0 2px 12px #bbb}}@media print{.page{padding:0}}";
  return "<!doctype html><html lang='zh-CN'><head><meta charset='utf-8'><title>LEMS 柜位物料清单</title><style>" + css + "</style></head><body>" + pages.join("") + "</body></html>";
}