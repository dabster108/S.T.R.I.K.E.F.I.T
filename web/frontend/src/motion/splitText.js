/** Lightweight SplitText stand-in (GSAP Club SplitText is not free). Wraps words for rise/blur reveals. */

/** Words of one node as masked spans. Inline children (<em>, <span class>) keep their tag so italics and colours survive the split. */
function wordsHtml(node, counter) {
  let out = "";
  node.childNodes.forEach((n) => {
    if (n.nodeType === 3) {
      const parts = n.textContent.split(/(\s+)/);
      for (const part of parts) {
        if (!part) continue;
        if (/^\s+$/.test(part)) out += " ";
        else out += `<span class="sf-word-mask"><span class="sf-word" style="--i:${counter.i++}">${escapeHtml(part)}</span></span>`;
      }
    } else if (n.nodeType === 1) {
      const tag = n.tagName.toLowerCase();
      const cls = n.getAttribute("class");
      out += `<${tag}${cls ? ` class="${escapeHtml(cls)}"` : ""}>${wordsHtml(n, counter)}</${tag}>`;
    }
  });
  return out;
}

export function splitWords(el) {
  if (!el || el.dataset.split === "1") return Array.from(el.querySelectorAll(".sf-word"));
  const text = el.textContent.trim().replace(/\s+/g, " ");
  el.setAttribute("aria-label", text);
  el.dataset.split = "1";
  el.innerHTML = wordsHtml(el, { i: 0 }).trim();
  return Array.from(el.querySelectorAll(".sf-word"));
}

export function splitLines(el) {
  if (!el) return [];
  // Treat each child block / existing <br>-separated line as a line unit.
  const lines = [];
  if (el.children.length && [...el.children].every((c) => c.tagName === "SPAN" || c.tagName === "EM" || c.tagName === "STRONG")) {
    // already structured — split words inside
    return splitWords(el);
  }
  const raw = el.innerHTML.split(/<br\s*\/?>/i);
  if (raw.length === 1) return splitWords(el);
  el.setAttribute("aria-label", el.textContent.trim());
  el.dataset.split = "1";
  el.innerHTML = raw
    .map((line, li) => {
      const words = line.replace(/<[^>]+>/g, " ").trim().split(/\s+/).filter(Boolean);
      return `<span class="sf-line" style="--l:${li}">${words
        .map((w, i) => `<span class="sf-word-mask"><span class="sf-word" style="--i:${i}">${escapeHtml(w)}</span></span>`)
        .join(" ")}</span>`;
    })
    .join("");
  el.querySelectorAll(".sf-word").forEach((n) => lines.push(n));
  return lines;
}

function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
