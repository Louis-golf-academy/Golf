import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const ROOT = fileURLToPath(new URL('../src/', import.meta.url));
const VI = /[\u00C0-\u1EF9]/;
const files = (dir) => readdirSync(dir).flatMap((f) => {
  const p = path.join(dir, f);
  return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) ? [p] : [];
});

/** Mọi khóa viết trong tr('…') và mọi chữ Việt trong mã nằm ngoài tr */
export function scan() {
  const keys = new Set();
  const outside = [];
  for (const f of files(ROOT)) {
    const sf = ts.createSourceFile(f, readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const isTr = (n) => ts.isCallExpression(n) && n.expression.getText(sf) === 'tr';
    const take = (x) => {
      if (ts.isStringLiteralLike(x)) keys.add(x.text);
      else if (ts.isConditionalExpression(x)) [x.whenTrue, x.whenFalse].forEach(take);
      else if (ts.isParenthesizedExpression(x)) take(x.expression);
    };
    const visit = (n, inside) => {
      if (isTr(n)) take(n.arguments[0]);
      const now = inside || isTr(n);
      if (!now && (ts.isStringLiteralLike(n) || ts.isJsxText(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) && VI.test(n.text)) outside.push(`${path.relative(ROOT, f)}: ${n.text.trim().slice(0, 100)}`);
      ts.forEachChild(n, (c) => visit(c, now));
    };
    visit(sf, false);
  }
  return { keys: [...keys], outside };
}
export const keysInCode = () => scan().keys;
