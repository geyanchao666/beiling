// @ts-check

/**
 * 按像素宽度逐字换行。中文按字符切，英文尽量不劈开单词。
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {number} maxWidth
 * @returns {string[]}
 */
export function wrapText(ctx, text, maxWidth) {
  const rows = [];
  let row = '';
  for (const ch of text) {
    if (ch === '\n') {
      rows.push(row);
      row = '';
      continue;
    }
    const next = row + ch;
    if (row && ctx.measureText(next).width > maxWidth) {
      const lastSpace = row.lastIndexOf(' ');
      if (lastSpace > 0 && /[A-Za-z0-9]/.test(ch)) {
        rows.push(row.slice(0, lastSpace));
        row = row.slice(lastSpace + 1) + ch;
      } else {
        rows.push(row);
        row = ch;
      }
    } else {
      row = next;
    }
  }
  if (row) rows.push(row);
  return rows;
}

/**
 * 把长句按标点切成不超过 max 字的页，避免一屏塞不下。
 * @param {{ who?: string, text: string }[]} lines
 * @param {number} [max]
 * @returns {{ who?: string, text: string }[]}
 */
export function paginate(lines, max = 56) {
  /** @type {{ who?: string, text: string }[]} */
  const out = [];
  const punct = '，。！？；：、…';
  for (const line of lines) {
    let text = line.text;
    while (text.length > max) {
      let cut = max;
      for (let i = max - 1; i >= Math.floor(max * 0.6); i -= 1) {
        if (punct.includes(text[i])) {
          cut = i + 1;
          break;
        }
      }
      out.push({ who: line.who, text: text.slice(0, cut) });
      text = text.slice(cut);
    }
    out.push({ who: line.who, text });
  }
  return out;
}
