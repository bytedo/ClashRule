#!/usr/bin/env node
/**
 * ClashRule ini → mihomo 原生配置生成器
 * =====================================
 * 把 subconverter 模板（DefaultConfig.ini 等）转成 mihomo 原生配置片段
 * （rule-providers / rules / proxy-groups），客户端可直接合并进 config.yaml。
 *
 * 用法:
 *   node scripts/ini2mihomo.js DefaultConfig.ini > mihomo-clashrule.yaml
 *   node scripts/ini2mihomo.js MediaConfig.ini --cdn raw
 */

import fs from "fs";

// rule-provider 名映射（中文 label -> ascii slug）
const SLUGS = {
    "🛑 广告拦截": "banad", "🍃 应用净化": "banapp", "🤖 AI": "ai", "📹 油管视频": "youtube",
    "📺 哔哩哔哩": "bilibili", "📲 电报消息": "telegram", "🎬 Netflix": "netflix",
    "🌍 国外媒体": "media", "🎮 游戏平台": "game", "📢 谷歌FCM": "fcm",
    "Ⓜ️ 微软云盘": "onedrive", "Ⓜ️ 微软服务": "microsoft", "🍎 苹果服务": "apple",
    "🌏 国内媒体": "cnmedia", "🎯 全球直连": "direct", "🚀 节点选择": "proxy",
    "🐟 漏网之鱼": "final",
};

const LOCAL_BASE = "https://sub.wdao.de/ruleset";

const CDN_MAP = {
    raw: "https://raw.githubusercontent.com/bytedo/ClashRule/main",
    jsdelivr: "https://cdn.jsdelivr.net/gh/bytedo/ClashRule@main",
    local: LOCAL_BASE,
};

// 规则集 URL 文件名 → sub.wdao.de 静态快照文件名（对应 scripts/sync-rulesets.sh）
const RULESET_MAP = {
    "BanAD.list": "banad.list", "AdvertisingLite.list": "adl.list",
    "BanProgramAD.list": "banprogramad.list", "BanEasyPrivacy.list": "baneasyprivacy.list",
    "OpenAI.list": "openai.list", "Claude.list": "claude.list", "Copilot.list": "copilot.list",
    "YouTube.list": "youtube.list", "YouTubeMusic.list": "youtubemusic.list",
    "BiliBili.list": "bilibili.list", "BiliBiliIntl.list": "bilibiliintl.list",
    "Telegram.list": "telegram.list", "Netflix.list": "netflix.list",
    "Epic.list": "epic.list", "Origin.list": "origin.list", "Sony.list": "sony.list",
    "Steam.list": "steam.list", "GoogleFCM.list": "googlefcm.list",
    "OneDrive.list": "onedrive.list", "Microsoft.list": "microsoft.list", "Apple.list": "apple.list",
    "Direct.list": "direct-bm7.list", "ChinaDomain.list": "chinadomain.list",
    "ChinaCompanyIp.list": "chinacompanyip.list", "Download.list": "download.list",
    "LocalAreaNetwork.list": "lan.list", "UnBan.list": "unban.list",
    "ProxyGFWlist.list": "proxygfw.list", "rule-provider.yaml": "antiip.yaml",
    "AI.list": "ai.list", "ProxyMedia.list": "proxymedia.list",
    "ProxyDomain.list": "proxydomain.list", "app.list": "fakeapp.list",
};

function parseArgs(argv) {
    const args = { ini: null, cdn: "local" };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === "--cdn") args.cdn = argv[++i];
        else if (a === "-h" || a === "--help") {
            console.log("用法: node scripts/ini2mihomo.js <ini> [--cdn raw|jsdelivr|local]");
            process.exit(0);
        } else if (!a.startsWith("-")) args.ini = a;
    }
    if (!args.ini) {
        console.error("缺少 ini 路径。用法: node scripts/ini2mihomo.js <ini> [--cdn raw|jsdelivr|local]");
        process.exit(2);
    }
    if (!["raw", "jsdelivr", "local"].includes(args.cdn)) {
        console.error(`不支持的 --cdn: ${args.cdn}（可选 raw / jsdelivr / local）`);
        process.exit(2);
    }
    return args;
}

// 解析 [custom] 段的 ruleset= 与 custom_proxy_group= 行
function parseIni(path) {
    const rulesets = [];
    const proxyGroups = [];
    for (const raw of fs.readFileSync(path, "utf8").split(/\r?\n/)) {
        const line = raw.trim();
        if (line.startsWith("ruleset=")) {
            const spec = line.slice("ruleset=".length);
            const i = spec.indexOf(",");
            const label = (i === -1 ? spec : spec.slice(0, i)).trim();
            const rest = i === -1 ? "" : spec.slice(i + 1).trim();
            rulesets.push([label, rest]);
        } else if (line.startsWith("custom_proxy_group=")) {
            const spec = line.slice("custom_proxy_group=".length);
            const parts = spec.split("`");
            if (parts.length >= 3) {
                proxyGroups.push({
                    name: parts[0].trim(),
                    type: parts[1].trim(),
                    selector: parts[2].trim(),
                    url: parts.length > 3 ? parts[3] : "",
                    interval: parts.length > 4 ? parts[4] : "300",
                    tolerance: parts.length > 5 ? parts[5] : "",
                });
            }
        }
    }
    return { rulesets, proxyGroups };
}

function toRuleProviders(rulesets, cdn) {
    const providers = [];
    const rules = [];
    const slugUsed = new Set();
    const cdnUrl = CDN_MAP[cdn] || cdn;

    for (const [label, spec] of rulesets) {
        let slug = SLUGS[label] || label.replace(/[^\p{L}\p{N}]+/gu, "") || "rs";
        if (slugUsed.has(slug)) slug = slug + slugUsed.size;
        slugUsed.add(slug);

        if (spec.startsWith("[]GEOIP")) {
            rules.push(`  - GEOIP,${spec.split(",")[1]},${label},no-resolve`);
        } else if (spec === "[]FINAL" || spec.startsWith("[]FINAL")) {
            rules.push(`  - MATCH,${label}`);
        } else {
            let url = spec;
            for (const p of ["clash-classic:", "surge:"]) {
                if (url.startsWith(p)) url = url.slice(p.length);
            }
            if (cdn === "local") {
                const m = url.match(/\/?([^/]+\.(?:list|yaml))$/);
                if (m) {
                    const fname = RULESET_MAP[m[1]] || m[1].toLowerCase();
                    url = `${cdnUrl}/${fname}`;
                }
            } else {
                const m = url.match(/^https?:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/);
                if (m) {
                    const [, owner, repo, branch, relPath] = m;
                    url = `https://cdn.jsdelivr.net/gh/${owner}/${repo}@${branch}/${relPath}`;
                } else if (url.includes("bytedo/ClashRule")) {
                    const rel = url.match(/ClashRule[^/]*\/(Rule\/.+)/);
                    if (rel) url = `${cdnUrl}/${rel[1]}`;
                }
            }
            providers.push(
                `  ${slug}:\n` +
                `    type: http\n` +
                `    behavior: classical\n` +
                `    url: "${url}"\n` +
                `    path: ./ruleset/${slug}.yaml\n` +
                `    interval: 86400`
            );
            rules.push(`  - RULE-SET,${slug},${label}`);
        }
    }
    return [providers.join("\n"), rules.join("\n")];
}

function toProxyGroups(proxyGroups, providerName = "airport") {
    const out = [];
    for (const g of proxyGroups) {
        if (g.type === "select") {
            if (g.selector === ".*") {
                out.push(
                    `- name: ${g.name}\n` +
                    `  type: select\n` +
                    `  use:\n` +
                    `    - ${providerName}`
                );
            } else {
                const proxies = g.selector
                    .split("[]")
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .map((s) => `    - ${s}`)
                    .join("\n");
                out.push(`- name: ${g.name}\n  type: select\n  proxies:\n${proxies}`);
            }
        } else if (g.type === "url-test") {
            // ClashRule 格式: url`interval,,tolerance
            const seg = (g.interval || "300,,50").split(",");
            const ival = seg[0] || "300";
            const tol = seg.length > 2 ? seg[2] : "50";
            out.push(
                `- name: ${g.name}\n` +
                `  type: url-test\n` +
                `  url: ${g.url || "http://www.gstatic.com/generate_204"}\n` +
                `  interval: ${ival}\n` +
                `  tolerance: ${tol}\n` +
                `  use:\n` +
                `    - ${providerName}`
            );
        }
    }
    return out.join("\n");
}

function main() {
    const args = parseArgs(process.argv.slice(2));
    const { rulesets, proxyGroups } = parseIni(args.ini);
    const [providers, rules] = toRuleProviders(rulesets, args.cdn);
    const groups = toProxyGroups(proxyGroups);

    const lines = [
        "# ============================================================",
        "# ClashRule → mihomo 原生配置（由 ini2mihomo.js 生成）",
        `# 来源: ${args.ini} | CDN: ${args.cdn}`,
        "# 合并方式: 将下段分别并入 mihomo config.yaml 的对应顶层键",
        "# ============================================================",
        "# --- 1) rule-providers：挂载 ClashRule 规则集 ---",
        "rule-providers:",
        providers,
        "",
        "# --- 2) rules：按 ClashRule 优先级引用（广告→AI→媒体→直连→代理→FINAL）---",
        "rules:",
        rules,
        "",
        "# --- 3) proxy-groups：ClashRule 分组（需在 config 中定义 airport provider）---",
        "proxy-groups:",
        groups,
        "",
    ];
    process.stdout.write(lines.join("\n"));
}

main();
