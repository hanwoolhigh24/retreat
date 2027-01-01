// 표로 된 내용을 A4나 A3 PDF 파일로 만든다. 만드는 도구와 글꼴은 처음 누를 때 한 번 받는다.
const CDN = "https://cdn.jsdelivr.net/npm/";
const LIBS = [["jspdf@4.2.1/dist/jspdf.umd.min.js", "5lUfzcMvCdaFOyxRJtGNAdlEfg2mGKQaEevu4PbCDVQ="],
  ["jspdf-autotable@5.0.9/dist/jspdf.plugin.autotable.min.js", "g92OWuKUNr09PvT0qRUSWzlRJkmUwl3gNZ0/vRBavhU="]];
const FONTS = { normal: ["Pretendard-Regular.ttf", "bQr1JYmXrsc1Sm40D8IyW6MhxBDKSLOvhYyMPW6SoyQ="], bold: ["Pretendard-Bold.ttf", "wWuIxnDSPoP6EXDJVMvEgi07ja08PN4V15ipS0PZeYU="] };

const script = ([path, hash]) => new Promise((ok, no) => {
  const s = Object.assign(document.createElement("script"), { src: CDN + path, integrity: `sha256-${hash}`, crossOrigin: "anonymous", onload: ok, onerror: () => no(new Error("PDF 도구를 받지 못했어요. 인터넷 연결을 확인해 주세요.")) });
  document.head.append(s);
});
const font = async ([file, hash]) => {
  const res = await fetch(`${CDN}pretendard@1.3.9/dist/public/static/alternative/${file}`, { integrity: `sha256-${hash}` }).catch(() => null);
  if (!res?.ok) throw new Error("글꼴을 받지 못했어요. 인터넷 연결을 확인해 주세요.");
  const bytes = new Uint8Array(await res.arrayBuffer());
  let text = "";
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return text;
};
let ready;
const prepare = () => (ready ||= (async () => {
  const fonts = Promise.all([font(FONTS.normal), font(FONTS.bold)]);
  for (const l of LIBS) await script(l);
  return fonts;
})().catch((e) => { ready = null; throw e; }));

// 글꼴에 없는 그림 글자는 빈 네모로 나오므로 뺀다
const tidy = (v) => String(v ?? "").replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\u200d\ufe0f]/gu, "").replace(/[ \t]+/g, " ").trim();
const cell = (v) => (v && typeof v === "object" ? { ...v, content: tidy(v.content) } : tidy(v));

/**
 * doc: { title, sub, landscape, pages: [{ title, blocks: [{ heading, text, head, body, widths, small, fill, keep, plain }] }] }
 * widths는 A4 기준 mm이고 A3에서는 같은 비율로 커진다. 빈칸이면 남는 폭을 나눠 쓴다.
 * fill은 줄 높이를 늘려 종이를 채우고, keep은 표가 두 장으로 나뉘지 않게 다음 장에서 시작한다.
 * plain은 선이 없는 글이다. onePage는 한 장에 들어갈 때까지 글자를 줄인다. head2는 열 이름 아래 한 줄을 더 둔다.
 */
export async function makePdf(doc, size, filename) {
  const [regular, bold] = await prepare();
  const k = size === "a3" ? Math.SQRT2 : 1, edge = 10 * k;
  const paper = () => {
    const p = new window.jspdf.jsPDF({ format: size, orientation: doc.landscape ? "landscape" : "portrait", unit: "mm", compress: true });
    for (const [style, data] of [["normal", regular], ["bold", bold]]) { p.addFileToVFS(`P-${style}.ttf`, data); p.addFont(`P-${style}.ttf`, "P", style); }
    return p;
  };
  const pdf = paper();
  const W = pdf.internal.pageSize.getWidth(), H = pdf.internal.pageSize.getHeight();
  const text = (s, x, y, pt, style = "normal", color = 27, more) => { pdf.setFont("P", style); pdf.setFontSize(pt * k); pdf.setTextColor(color); pdf.text(s, x, y, more); };

  doc.pages.forEach((page, n) => {
    if (n) pdf.addPage();
    let y = edge + 6 * k;
    text(tidy(page.title || doc.title), edge, y, 16, "bold");
    text(tidy(doc.sub), W - edge, y, 8, "normal", 90, { align: "right" });
    y += 5 * k;
    for (const b of page.blocks) {
      const tall = b.keep ? (b.body.length + 1) * 7 * k + 8 * k : b.body ? 22 * k : 12 * k;
      if (y > H - edge - Math.min(tall, H - edge * 2 - 10 * k)) { pdf.addPage(); y = edge + 4 * k; }
      if (b.heading) { y += 4 * k; text(tidy(b.heading), edge, y, 11, "bold"); y += 2.5 * k; }
      if (b.text) { pdf.setFont("P", "normal"); pdf.setFontSize(9 * k); const lines = pdf.splitTextToSize(tidy(b.text), W - edge * 2); text(lines, edge, y + 3 * k, 9); y += (lines.length * 4.4 + 2) * k; }
      if (!b.body) continue;
      const draw = (to, small, room = 1) => window.jspdf.jsPDF.API.autoTable.call(to, {
        startY: y, head: b.head ? [b.head.map(cell), ...(b.head2 ? [b.head2.map(cell)] : [])] : undefined, body: b.body.map((r) => r.map(cell)),
        margin: { left: edge, right: edge, top: edge, bottom: edge + 4 * k }, rowPageBreak: "avoid", theme: b.plain ? "plain" : "grid",
        styles: { font: "P", fontSize: (small || 9) * k, cellPadding: (b.plain ? 0.7 : b.onePage ? 0.5 : small ? 0.9 : 1.6) * k, lineColor: b.onePage ? 120 : 190, lineWidth: b.plain ? 0 : (b.onePage ? 0.1 : 0.15) * k, textColor: 27, overflow: "linebreak", valign: "middle", ...(b.onePage ? { halign: "center" } : {}) },
        headStyles: { fillColor: [31, 78, 121], textColor: 255, fontStyle: "bold" },
        bodyStyles: b.fill ? { minCellHeight: room * (H - y - edge - (b.fill === true ? 14 : b.fill) * k) / b.body.length } : {},
        columnStyles: Object.fromEntries((b.widths || []).map((w, i) => [i, w ? { cellWidth: w * k } : {}])),
      });
      let small = b.small;
      let room = 1;
      // 한 장을 넘으면 먼저 줄 사이를 좁히고, 그래도 넘으면 글자를 줄인다
      if (b.onePage) for (;;) { const trial = paper(); draw(trial, small, room); if (trial.getNumberOfPages() === 1 || small <= 3) break; if (room > 0.45) room -= 0.1; else { small -= 0.3; room = 0.9; } }
      draw(pdf, small, room);
      y = pdf.lastAutoTable.finalY + 4 * k;
    }
  });
  const count = pdf.getNumberOfPages();
  for (let i = 1; i <= count; i++) { pdf.setPage(i); text(`${i} / ${count}`, W / 2, H - edge / 2, 8, "normal", 90, { align: "center" }); }
  if (filename) pdf.save(filename);
  return pdf;
}
