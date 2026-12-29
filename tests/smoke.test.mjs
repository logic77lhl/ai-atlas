import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const HTML = read('index.html');
const SCRIPTS = [...HTML.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
const INLINE = SCRIPTS.join('\n');
const STATIC_HTML = HTML.replace(/<script[\s\S]*?<\/script>/gi, '');
const IDS = new Set([...STATIC_HTML.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));

function extractConst(name) {
  const start = INLINE.indexOf(`const ${name} = [`);
  assert.ok(start >= 0, `缺少常量 ${name}`);
  const end = INLINE.indexOf('\n];', start);
  assert.ok(end > start, `${name} 结尾未找到`);
  return runInNewContext(INLINE.slice(start, end + 3) + `;${name}`, {});
}
function extractObject(name) {
  const start = INLINE.indexOf(`const ${name} = {`);
  assert.ok(start >= 0, `缺少常量 ${name}`);
  const end = INLINE.indexOf('\n};', start);
  assert.ok(end > start, `${name} 结尾未找到`);
  return runInNewContext(INLINE.slice(start, end + 3) + `;${name}`, {});
}
const DOMAINS = extractConst('DOMAINS');
const STATUS = extractObject('STATUS');
const DATA = extractConst('DATA');

test('单页 HTML 骨架完整', () => {
  assert.match(HTML, /<!doctype html>/i);
  assert.match(HTML, /<html[^>]+lang="zh-CN"/i);
  assert.match(HTML, /name="viewport"/);
  assert.match(HTML, /<title>[^<]+<\/title>/);
});

test('内联脚本语法合法（零构建）', () => {
  assert.equal(SCRIPTS.length, 1);
  assert.doesNotThrow(() => new Function(INLINE));
});

test('无外部脚本与外部样式表（完全自包含）', () => {
  assert.equal(/<script[^>]+src=/i.test(HTML), false);
  assert.equal(/<link[^>]+rel=["']stylesheet["'][^>]+href=["']https?:/i.test(HTML), false);
});

test('静态 DOM id 引用均存在（$ 与 getElementById）', () => {
  const gets = [...INLINE.matchAll(/getElementById\(\s*["']([^"']+)["']\s*\)/g)].map((m) => m[1]);
  const dollars = [...INLINE.matchAll(/\$\(\s*["']([^"']+)["']\s*\)/g)].map((m) => m[1]);
  const refs = [...new Set([...gets, ...dollars])].map((x) => x.replace(/^#/, ''));
  assert.ok(refs.length >= 10, `refs=${refs.length}`);
  for (const id of refs) assert.ok(IDS.has(id), `缺失 id=${id}`);
});

test('HTML 中 id 唯一，且无 javascript: 链接', () => {
  const list = [...STATIC_HTML.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(list).size, list.length);
  assert.equal(/href=["']\s*javascript:/i.test(STATIC_HTML), false);
  const hrefs = [...STATIC_HTML.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  for (const u of hrefs) assert.ok(/^(https?:\/\/|\/|#|mailto:)/.test(u), u);
  assert.ok(/<main\b/.test(STATIC_HTML) && /<header\b/.test(STATIC_HTML));
  assert.ok((STATIC_HTML.match(/<input\b/g) || []).length >= 2);
});

test('领域定义 9 个且 id 唯一', () => {
  assert.equal(DOMAINS.length, 9);
  assert.equal(new Set(DOMAINS.map((d) => d.id)).size, 9);
  for (const d of DOMAINS) assert.ok(d.name && d.hint, d.id);
});

test('概念数量与领域覆盖完整', () => {
  assert.ok(DATA.length >= 55, `concepts=${DATA.length}`);
  const used = new Set(DATA.map((c) => c.d));
  assert.equal(JSON.stringify([...used].sort()), JSON.stringify(DOMAINS.map((d) => d.id).sort()));
});

test('概念 id 全局唯一且中英文齐全', () => {
  assert.equal(new Set(DATA.map((c) => c.id)).size, DATA.length);
  for (const c of DATA) {
    assert.ok(c.zh && c.en, c.id);
    assert.match(c.id, /^[a-z0-9_-]+$/);
  }
});

test('概念状态值均在 STATUS 定义内', () => {
  for (const c of DATA) assert.ok(STATUS[c.s], `${c.id}:${c.s}`);
});

test('概念四问字段齐全（来自/现状/替代/链接）', () => {
  for (const c of DATA) {
    for (const k of ['b', 'n', 'e']) assert.ok(typeof c[k] === 'string' && c[k].trim(), `${c.id}.${k}`);
    assert.ok(Array.isArray(c.l) && c.l.length > 0, `${c.id}.l`);
  }
});

test('所有延伸链接均为 HTTPS', () => {
  for (const c of DATA) {
    for (const [title, url] of c.l) {
      assert.ok(title && typeof title === 'string', c.id);
      assert.match(url, /^https:\/\//, `${c.id}:${url}`);
    }
  }
});

test('无动态代码执行与硬编码 Token', () => {
  assert.equal(/(?<!\.)\beval\s*\(|new\s+Function\s*\(/.test(INLINE), false);
  assert.equal(/gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}/.test(HTML), false);
});

test('配套文档、许可与安全策略齐备', () => {
  for (const f of ['README.md', 'CONCEPTS.md', 'BRIEF.md', 'LICENSE', 'SECURITY.md']) {
    assert.ok(existsSync(join(ROOT, f)), f);
    assert.ok(read(f).trim().length > 100, f);
  }
  assert.match(read('SECURITY.md'), /报告漏洞/);
});
