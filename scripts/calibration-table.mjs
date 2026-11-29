// Reads the calibration table out of docs/audit-method.md, so About cannot drift from the method page.
export function parseCalibration(md) {
  const text = String(md).replace(/\r\n/g, '\n');
  const section = /^## Calibration\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(text)?.[1] ?? '';
  const when = /Measured on (\d{4}-\d{2}-\d{2}) with Claude Code ([\d.]*\d)/.exec(section);
  const rows = [];
  for (const line of section.split('\n')) {
    const cells = line.split('|').slice(1, -1).map((c) => c.trim());
    if (cells.length !== 5 || !/^\d[\d,]*$/.test(cells[1])) continue;
    const [setup, skills, estimate, context, diff] = cells;
    rows.push({ setup: `${setup}, ${skills} skills`, estimate, context, diff });
  }
  if (!when || !rows.length) throw new Error('docs/audit-method.md: calibration date or table not found');
  return { date: when[1], version: when[2], rows };
}
