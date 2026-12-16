const $ = id=>document.getElementById(id);
let saved = {};
try {
    saved = JSON.parse(localStorage.getItem("sql-course-v1") || "{}") || {};
} catch {
}
let done = new Set((saved.done || []).filter((id) => all.some((l) => l.id === id))),
    answers = saved.answers || {},
    current = "home",
    priority = false,
    simStep = 0;
const theme = saved.theme || "light";
document.documentElement.dataset.theme = theme;

function store() {
    try {
        localStorage.setItem(
            "sql-course-v1",
            JSON.stringify({
                notes,
                pins: [...pins],
                done: [...done],
                answers,
                theme: document.documentElement.dataset.theme,
                current,
            }),
        );
    } catch {
        $("progressLabel").title = "Local storage unavailable";
    }
}

function esc(s) {
    return String(s).replace(
        /[&<>"']/g,
        (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[c],
    );
}

function code(s) {
    const re =
        /(--[^\n]*|'(?:''|[^'])*'|\b(?:SELECT|FROM|WHERE|JOIN|INNER|LEFT|RIGHT|ON|AS|WITH|UNION|ALL|CREATE|ALTER|TABLE|FUNCTION|PROCEDURE|INDEX|BEGIN|END|RETURN|RETURNS|DECLARE|SET|INSERT|INTO|VALUES|UPDATE|DELETE|EXEC|EXECUTE|GROUP|BY|ORDER|OVER|PARTITION|OPTION|AND|OR|NOT|NULL|INT|GO|TOP|WHEN|THEN|MERGE|USING|MATCHED|COMMIT|ROLLBACK|TRAN|TRANSACTION|PRIMARY|KEY|INCLUDE|DISTINCT|HAVING|CROSS|OUTER|APPLY|PIVOT|UNPIVOT)\b|\b\d+(?:\.\d+)?\b)/gi;
    let out = "",
        last = 0;
    for (const m of s.matchAll(re)) {
        out += esc(s.slice(last, m.index));
        let c = m[0].startsWith("--")
            ? "comment"
            : m[0].startsWith("'")
                ? "str"
                : /^\d/.test(m[0])
                    ? "num"
                    : "kw";
        out += `<span class="${c}">${esc(m[0])}</span>`;
        last = m.index + m[0].length;
    }
    return out + esc(s.slice(last));
}

function codebox(s, id = "example") {
    return `<div class="codehead"><span class="kicker">T-SQL</span><button data-copy="${id}">Copy SQL</button></div><pre><code>${code(s)}</code></pre>`;
}

const paths = {
    home: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
    lab: "M3 5h18v14H3z M6 9l3 3-3 3 M12 15h5",
    save: "M6 3h12v18l-6-4-6 4z",
    search: "M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0",
    menu: "M3 4h18v16H3z M9 4v16",
    close: "M5 5l14 14 M5 19L19 5",
    moon: "M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11z",
    sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2",
    book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
    quiz: "M9 5H5v16h14V5h-4 M9 3h6v4H9z M8 14l3 3 5-6",
    chev: "M6 9l6 6 6-6",
    right: "M4 12h16m-6-6 6 6-6 6",
    check: "M4 12l5 5L20 6",
    layers: "M2 7l10-5 10 5-10 5z M2 12l10 5 10-5M2 17l10 5 10-5",
    code: "M7 6l-6 6 6 6M17 6l6 6-6 6M14 3l-4 18",
    speed: "M3 18a10 10 0 1 1 18 0H3z M12 15l5-7 M12 5v2M5 9l2 1",
    lock: "M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3M12 14v3",
    tree: "M9 2h6v5H9z M2 16h6v5H2z M16 16h6v5h-6z M12 7v5M5 16v-4h14v4",
    level: "M4 20v-3m5 3v-8m5 8V7m5 13V3",
    filter: "M3 6h6m4 0h8M3 17h12m4 0h2 M9 4h4v4H9z M15 15h4v4h-4z",
    db: "M3 6a9 3.5 0 1 1 18 0 9 3.5 0 1 1-18 0v12a9 3.5 0 0 0 18 0V6 M3 12a9 3.5 0 0 0 18 0",
};

function icon(k, n = 18, fill = false) {
    return `<svg class="${k}" width="${n}" height="${n}" viewBox="0 0 24 24" fill="${fill ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
}

function artwork() {
    return '<canvas class="wave" id="wave" aria-hidden="true"></canvas><div class="figure">Fig. 01 &nbsp; / &nbsp; Query surface</div>';
}

function drawWave() {
    const canvas = $("wave");
    if (!canvas) return;
    const g = canvas.getContext("2d");
    const W = canvas.clientWidth,
        H = canvas.clientHeight,
        scale = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * scale;
    canvas.height = H * scale;
    g.scale((W * scale) / 680, (H * scale) / 420);
    const point = (u, v) => {
        let x = u * 700 + v * 130 - 65;
        let peak = (a, b, w, d) => Math.exp(-((u - a) ** 2 / w + (v - b) ** 2 / d));
        let y =
            146 +
            v * 214 -
            198 * peak(0.6, 0.32, 0.034, 0.145) -
            115 * peak(0.92, 0.66, 0.025, 0.11) -
            74 * peak(0.19, 0.62, 0.034, 0.2) +
            33 * Math.sin(u * 11 + v * 3);
        return [x, y];
    };
    for (let j = 0; j <= 54; j++) {
        let v = j / 54;
        g.beginPath();
        for (let i = 0; i <= 140; i++) {
            let p = point(i / 140, v);
            g.lineTo(...p);
        }
        g.strokeStyle = "rgba(117,251,214," + (0.35 + 0.47 * Math.sin(v * Math.PI)) + ")";
        g.lineWidth = 0.92;
        g.stroke();
        g.lineTo(800, 500);
        g.lineTo(-90, 500);
        g.closePath();
        g.fillStyle = "rgba(12,48,54,.09)";
        g.fill();
    }
    for (let i = 0; i <= 70; i++) {
        g.beginPath();
        for (let j = 0; j <= 54; j++) g.lineTo(...point(i / 70, j / 54));
        g.strokeStyle = "rgba(127,247,205,.27)";
        g.lineWidth = 0.73;
        g.stroke();
    }
    for (let [i, j] of [
        [43, 17],
        [24, 35],
        [35, 43],
        [60, 33],
        [51, 50],
        [30, 11],
    ]) {
        let [x, y] = point(i / 70, j / 54);
        g.strokeStyle = "#bdffe66b";
        g.setLineDash([3, 5]);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y - 78);
        g.stroke();
        g.setLineDash([]);
        g.beginPath();
        g.arc(x, y, 7, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = "#ccffee";
        g.shadowBlur = 14;
        g.shadowColor = "#69ffcf";
        g.beginPath();
        g.arc(x, y, 3, 0, Math.PI * 2);
        g.fill();
        g.shadowBlur = 0;
    }
}

window.addEventListener("resize", drawWave);

function chapterArt(i) {
    return (
        '<svg viewBox="0 0 64 64" width="100%" fill="none" stroke="currentColor" stroke-width="1.25" aria-hidden="true">' +
        Array.from(
            {length: 10},
            (_, k) =>
                [
                    `<ellipse cx="32" cy="${17 + k * 3.3}" rx="18" ry="7"/>`,
                    `<rect x="17" y="17" width="30" height="30" rx="4" transform="rotate(${k * 5} 32 32)"/>`,
                    `<path d="M11 ${30 + k * 2.7}Q25 ${4 + k * 3.3} 33 ${22 + k * 2.5}T54 ${9 + k * 2.7}"/>`,
                    `<ellipse cx="32" cy="32" rx="21" ry="9" transform="rotate(${k * 18} 32 32)"/>`,
                    `<path d="M11 ${20 + k * 2.6}l21 -10 21 10-21 10z"/>`,
                ][i],
        ).join("") +
        "</svg>"
    );
}

const pins = new Set(saved.pins || []),
    notes = saved.notes || {};
const names = [
    "Advanced Querying",
    "Programmability",
    "Performance Tuning",
    "Transactions",
    "Data Architecture",
];
const symbols = ["db", "code", "speed", "lock", "tree"],
    colors = ["#008570", "#8651d9", "#3774cc", "#da811b", "#df577b"];
const num = (i) => String(i).padStart(2, "0");

function nav() {
    let term = $("search").value.trim().toLowerCase(),
        count = 0;
    let expanded = [...document.querySelectorAll(".chapter[open]")].map((e) => e.dataset.index);
    $("nav").innerHTML =
        [
            ["home", "home", "Course overview"],
            ["lab", "lab", "SQL Lab"],
            ["saved", "save", "Bookmarks"],
        ]
            .map(
                ([id, k, t]) =>
                    `<button class="route ${current === id ? "active" : ""}" onclick="go('${id}')">${icon(k)}${t}${id === "saved" && pins.size ? '<span class="tag">' + pins.size + "</span>" : ""}</button>`,
            )
            .join("") +
        `<div class="label flex">Course outline <span class="spacer"></span><button class="icon" title="Priority lessons only" aria-pressed="${priority}" onclick="priority=!priority;nav()">${icon("filter", 16)}</button></div>` +
        chapters
            .map((c, i) => {
                let list = c.lessons.filter(
                    (l) =>
                        (!priority || l.priority) &&
                        [l.title, l.fa, l.q, ...["concept","recall","task","solution"].map(k=>english[l.id+"."+k]), l.tech, l.sql, c.name, ...practice[l.id]].join(" ").toLowerCase().includes(term),
                );
                count += list.length;
                return list.length
                    ? `<details data-index="${i}" class="chapter" ${term || priority || current.startsWith(i + 1 + "-") || current === "quiz-" + i || expanded.includes(String(i)) || (!i && current === "home") ? "open" : ""}><summary><span class="index">${num(i + 1)}</span>${names[i]}${icon("chev", 15)}</summary><div class="branch">${list.map((l) => `<button class="navrow ${current === l.id ? "active" : ""}" onclick="go('${l.id}')">${statusDot(l)}${l.title}</button>`).join("")}<button class="navrow ${current === "quiz-" + i ? "active" : ""}" onclick="go('quiz-${i}')">${icon("quiz", 14)} Project & quiz</button></div></details>`
                    : "";
            })
            .join("") +
        (count ? "" : '<p class="notice">No lessons found</p>');
    let pct = Math.round((100 * done.size) / all.length) + "%";
    $("percent").textContent = pct;
    $("progressBar").style.width = pct;
    $("progressLabel").textContent = done.size + " of " + all.length + " lessons completed";
}

function statusDot(l) {
    return done.has(l.id)
        ? '<span class="complete flex">' + icon("check", 14) + "</span>"
        : '<span class="dot"></span>';
}

function pin(l) {
    return `<button class="icon ${pins.has(l.id) ? "saved" : ""}" title="Bookmark lesson" aria-pressed="${pins.has(l.id)}" onclick="bookmark('${l.id}',this)">${icon("save", 17, pins.has(l.id))}</button>`;
}

function bookmark(id, b) {
    if (pins.has(id)) pins.delete(id);
    else pins.add(id);
    store();
    nav();
    if (current === "saved") $("content").innerHTML = bookmarks();
    else b.outerHTML = pin(all.find((l) => l.id === id));
}

function rows(list) {
    return list
        .map(
            (l) =>
                `<div class="row"><button class="plain" onclick="go('${l.id}')">${statusDot(l)}${l.title}${l.priority ? '<span class="tag">Core</span>' : ""}</button>${pin(l)}</div>`,
        )
        .join("");
}

function bookmarks() {
    return (
        '<div class="eyebrow">Personal library</div><h1>Bookmarks</h1>' +
        (pins.size
            ? '<section class="unit">' + rows(all.filter((l) => pins.has(l.id))) + "</section>"
            : '<p class="notice">Use the bookmark icon in any lesson to keep it here.</p>') +
        "<h2>Notebook</h2>" +
        (all
            .filter((l) => notes[l.id]?.trim())
            .map(
                (l) =>
                    `<section class="panel"><button class="plain" onclick="go('${l.id}')">${l.title} ${icon("right")}</button><div dir="auto" style="white-space:pre-wrap;overflow-wrap:anywhere;font-family:Inter,Vazir">${esc(notes[l.id])}</div></section>`,
            )
            .join("") || '<p class="notice">Your lesson notes will appear here.</p>')
    );
}

function home() {
    let next = all.find((l) => !done.has(l.id));
    return `<section class="hero">${artwork()}
<div class="eyebrow flex">${icon("level", 16)} Intermediate to advanced</div>
<h1>SQL Server<br><span>Beyond the Basics</span></h1>
<div class="meta flex"><span>${icon("layers", 16)}5 chapters</span><span>${icon("book", 16)}${all.length} lessons</span><span>${icon("quiz", 16)}5 quizzes</span></div>
<div class="actions"><button class="primary" onclick="go('${next?.id || "1-1"}')">${next ? (done.size ? "Continue learning" : "Start learning") : "Review course"} ${icon("right")}</button><button onclick="go('lab')">${icon("lab")} SQL Lab</button></div></section>
${showSessionHome()}<div class="flex head"><h2>Course curriculum</h2><span class="spacer"></span><button class="plain" id="expand" onclick="expandAll()">Expand all ${icon("chev", 15)}</button></div>
${chapters
        .map((c, i) => {
            let n = c.lessons.filter((l) => done.has(l.id)).length;
            return `<details class="unit" ontoggle="expandText()"><summary><span class="tile" style="color:${colors[i]}">${chapterArt(i)}</span><div><div class="eyebrow" style="color:var(--muted)">Chapter ${num(i + 1)}<span class="mobileCount"> · ${c.lessons.length} lessons</span></div><h3>${c.name}</h3></div><span class="spacer"></span><div class="total">${n} / ${c.lessons.length} done<div class="bar"><span style="width:${(100 * n) / c.lessons.length}%"></span></div></div>${icon("chev")}</summary>${rows(c.lessons)}<div class="row"><button class="plain" onclick="go('quiz-${i}')">${icon("quiz")} Project & quiz · ${quizzes[i].length} questions</button></div></details>`;
        })
        .join("")}
<button class="plain" onclick="go('guide')">${icon("book")} Study guide & references ${icon("right")}</button>`;
}

function expandAll() {
    let open = !document.querySelector(".unit:not([open])");
    document.querySelectorAll(".unit").forEach((e) => (e.open = !open));
}

function expandText() {
    if ($("expand"))
        $("expand").innerHTML =
            (document.querySelector(".unit:not([open])") ? "Expand all" : "Collapse all") + icon("chev", 15);
}

const refs = [
    ["T-SQL reference", "https://learn.microsoft.com/en-us/sql/t-sql/language-reference"],
    [
        "Recursive CTE",
        "https://learn.microsoft.com/en-us/sql/t-sql/queries/recursive-common-table-expression-transact-sql",
    ],
    [
        "Scalar UDF inlining",
        "https://learn.microsoft.com/en-us/sql/relational-databases/user-defined-functions/scalar-udf-inlining",
    ],
    [
        "Index design guide",
        "https://learn.microsoft.com/en-us/sql/relational-databases/sql-server-index-design-guide",
    ],
    [
        "Parameter Sensitive Plan optimization",
        "https://learn.microsoft.com/en-us/sql/relational-databases/performance/parameter-sensitive-plan-optimization",
    ],
    [
        "Locking and row versioning",
        "https://learn.microsoft.com/en-us/sql/relational-databases/sql-server-transaction-locking-and-row-versioning-guide",
    ],
    ["SQL Server documentation", "https://learn.microsoft.com/en-us/sql/sql-server/"],
];
function guidePage() {
    return `<div class="eyebrow">SQL Atlas</div><h1>Study guide</h1><section class="panel">${localeText("guide","پیش‌نیاز دوره آشنایی با SELECT، اتصال جدول‌ها و گروه‌بندی است. از آزمایشگاه شروع کن. در هر درس، قبل از باز کردن پاسخ، خروجی را روی کاغذ بنویس. بعد یک شرط را تغییر بده و تفاوت را در یادداشت درس ثبت کن. درس‌های Core مسیر کوتاه‌تر برای توسعه‌دهندگان بک‌اند هستند و از طریق فیلتر کنار فهرست دروس در دسترس‌اند.")}<button onclick="go('lab')">Open SQL Lab →</button></section>
<section class="panel"><h2>Microsoft Learn</h2>${refs.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n} ↗</a>`).join("")}</section>
<p>Progress, bookmarks and notes are stored in this browser when local storage is available. Press / to search lessons.</p><div class="actions"><button onclick="resetProgress()">Reset progress & quiz answers</button></div>`;
}

function toggleMenu() {
    if (current === "lab" && innerWidth > 960) {
        $("layout").classList.toggle("labnav");
        return;
    }
    requestAnimationFrame(drawWave);
    let mobile = matchMedia("(max-width:960px)").matches;
    $("layout").classList.toggle(mobile ? "open" : "compact");
}

function themeText() {
    let dark = document.documentElement.dataset.theme === "dark";
    $("theme").innerHTML = icon(dark ? "sun" : "moon");
    $("theme").title = dark ? "Light mode" : "Dark mode";
}

for (let [id, k] of Object.entries({menu: "menu", glassIcon: "search", guide: "book", close: "close"}))
    $(id).innerHTML = icon(k);
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
        $("layout").classList.remove("open");
        $("search").blur();
    }
    if (
        e.key === "/" &&
        !e.target.isContentEditable &&
        !["TEXTAREA", "INPUT", "SELECT"].includes(e.target.tagName)
    ) {
        e.preventDefault();
        $("layout").classList.remove("compact");
        if (current === "lab") $("layout").classList.add("labnav");
        if (innerWidth <= 960) $("layout").classList.add("open");
        $("search").focus();
    }
});
window.addEventListener("hashchange", () => go(location.hash.slice(1) || "home"));

const sims = {
    "1-2": {
        title: "Recursive CTE / iteration explorer",
        desc: "هر مرحله فقط فرزندان مرحله قبل را پیدا می‌کند. با دکمه بعدی رشد نتیجه را مشاهده کن.",
        steps: [
            ["Anchor: root", "1"],
            ["Iteration 1: children of 1", "2, 3"],
            ["Iteration 2: children of 2 and 3", "4, 5"],
            ["Iteration 3: children of 4 and 5", "6"],
            ["Stop: empty result", "∅"],
        ],
    },
    "1-3": {
        title: "Window aggregate / running total",
        desc: "در هر مرحله یک سفارش جدید به جمع قبلی اضافه می‌شود و سطرها همچنان مستقل هستند.",
        steps: [
            ["Order 1: 120", "120"],
            ["Order 2: 600", "720"],
            ["Order 3: 80", "800"],
        ],
    },
    "2-1": {
        title: "Return shape / scalar vs. table",
        desc: "شکل نتیجه سه نوع تابع را مقایسه کن.",
        steps: [
            ["Scalar UDF", "60000"],
            ["Inline TVF", "Row 1, Row 2, Row 3"],
            ["Multi-statement TVF", "Return table variable"],
        ],
    },
    "3-9": {
        title: "B-tree access / seek vs. scan",
        desc: "این یک مدل ساده آموزشی است؛ در موتور واقعی تعداد صفحات و هزینه‌ها به اندازه و توزیع داده بستگی دارد.",
        steps: [
            ["Scan: visit all leaf pages", "P1 → P2 → P3 → P4"],
            ["Seek: navigate root and branch", "Root → Branch"],
            ["Seek: read matching leaf", "P3 → Target row"],
        ],
    },
    "3-12": {
        title: "Plan reuse / data skew",
        desc: "یک نقشه برای مشتری کم‌سفارش و مشتری بسیار پر‌سفارش ممکن است هزینه‌های متفاوتی داشته باشد.",
        steps: [
            ["Compile for rare customer", "10 rows → seek + lookup"],
            ["Reuse for common customer", "100,000 rows → many lookups"],
            ["Alternative after measurement", "Scan or eligible PSP variant"],
        ],
    },
    "4-3": {
        title: "Two sessions / dirty read",
        desc: "مقدار تأییدنشده ممکن است هیچ‌وقت به وضعیت واقعی دیتابیس تبدیل نشود.",
        steps: [
            ["Committed balance", "A: 1000 · B: 1000"],
            ["A updates without commit", "A: 0 · B: may read 0 with NOLOCK"],
            ["A rolls back", "Committed balance: 1000"],
        ],
    },
    "4-6": {
        title: "Deadlock / wait graph",
        desc: "دو نشست منابع را با ترتیب متفاوت قفل می‌کنند و موتور باید چرخه را بشکند.",
        steps: [
            ["Acquire resources", "A owns row 1 · B owns row 2"],
            ["A requests row 2", "A → B (waiting)"],
            ["B requests row 1", "A ↔ B (cycle)"],
            ["Victim selected", "Example: B rolls back · A proceeds"],
        ],
    },
    "4-12": {
        title: "RCSI vs. SNAPSHOT / repeated reads",
        desc: "تصویر در سطح دستور با تصویر ثابت در سطح تراکنش فرق دارد.",
        steps: [
            ["First read", "RCSI: 1000 · SNAPSHOT: 1000"],
            ["Concurrent writer commits 800", "Committed: 800"],
            ["Second read in same transaction", "RCSI: 800 · SNAPSHOT: 1000"],
        ],
    },
    "5-2": {
        title: "Temporal history / time travel",
        desc: "نسخه قدیمی در جدول تاریخچه باقی می‌ماند و پرس‌وجوی زمانی نسخه مناسب را پیدا می‌کند.",
        steps: [
            ["09:00 — initial insert", "Current: Online"],
            ["10:00 — update", "Current: Offline · History: Online"],
            ["AS OF 09:30 UTC", "Online"],
        ],
    },
    "5-3": {
        title: "CDC / checkpoint flow",
        desc: "مصرف‌کننده باید موقعیت آخرین تغییر پردازش‌شده را ثبت کند تا پس از توقف بتواند ادامه دهد.",
        steps: [
            ["Source transaction commits", "LSN 101"],
            ["Capture process publishes change", "Change table: 101"],
            ["Consumer processes change", "Destination updated"],
            ["Consumer saves checkpoint", "Resume after LSN 101"],
        ],
    },
};

function simbox(l) {
    let s = sims[l.id];
    if (!s) return "";
    return `<div class="panel section"><div class="eyebrow">Interactive mental model</div><h2>${s.title}</h2>${localeText('sim.'+l.id,s.desc)}<div id="sim"></div></div>`;
}

function treeVisual() {
    const nodes = [
        [1, 300, 30, 0, "Factory"],
        [2, 160, 100, 1, "Line A"],
        [3, 440, 100, 1, "Line B"],
        [4, 85, 170, 2, "Pump"],
        [5, 235, 170, 2, "Motor"],
        [6, 85, 240, 3, "Sensor"],
    ];
    return `<svg viewBox="0 0 600 275" role="img" aria-label="Asset hierarchy showing visited levels" style="width:100%;max-height:270px;margin:12px 0"><g stroke="var(--line)" stroke-width="2" fill="none"><path d="M300 48V65H160V82 M300 65H440V82 M160 118V135H85V152 M160 135H235V152 M85 188V222"/></g>${nodes.map(([id, x, y, d, name]) => `<g><rect x="${x - 54}" y="${y - 18}" width="108" height="36" rx="8" fill="${d <= simStep ? "var(--accentbg)" : "var(--bg)"}" stroke="${d === simStep ? "var(--accent)" : "var(--line)"}" stroke-width="${d === simStep ? 2 : 1}"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="13" fill="${d <= simStep ? "var(--ink)" : "var(--muted)"}">${id} · ${name}</text></g>`).join("")}</svg>`;
}

function paintSim() {
    let s = sims[current];
    if (!s || !$("sim")) return;
    $("sim").innerHTML =
        `${current === "1-2" ? treeVisual() : ""}<div class="simflow">${s.steps.map((v, i) => `${i ? '<span class="arrow">→</span>' : ""}<div class="node ${i <= simStep ? "on" : ""}">${i + 1}</div>`).join("")}</div><div class="simstatus" aria-live="polite"><strong>${esc(s.steps[simStep][0])}</strong><div class="muted">${esc(s.steps[simStep][1])}</div></div><div class="controls"><button onclick="stepSim(-1)" ${simStep === 0 ? "disabled" : ""}>← Previous</button><button class="primary" onclick="stepSim(1)" ${simStep === s.steps.length - 1 ? "disabled" : ""}>Next step →</button><button onclick="simStep=0;paintSim()">Restart</button></div>`;
}

function stepSim(d) {
    simStep = Math.max(0, Math.min(sims[current].steps.length - 1, simStep + d));
    paintSim();
}

function project(i) {
    let [title, task, sql, answer] = projects[i];
    return `<section class="panel"><div class="eyebrow">Chapter project · ${num(i + 1)}</div><h2>${title}</h2>${localeText('project.'+i,task)}<details class="recall"><summary>Solution & acceptance checks</summary><button onclick="openProject(${i})">Open project in SQL Lab →</button>${codebox(sql)}${localeText('answer.'+i,answer)}</details></section>`;
}

function lesson(l) {
    let i = all.indexOf(l),
        ci = Number(l.id.split("-")[0]) - 1,
        c = chapters[ci];
    return `<div class="lessonhead"><div class="eyebrow">Chapter ${ci + 1} / ${esc(c.name)} · Lesson ${l.id.split("-")[1]} of ${c.lessons.length}</div><div class="flex"><h1 class="spacer">${esc(l.title)}</h1>${pin(l)}</div><span class="tag">${i + 1} / ${all.length}</span> ${l.priority ? '<span class="tag key">Core</span>' : ""} <span class="tag" id="lessonstate">${done.has(l.id) ? "✓ Completed" : "Not completed"}</span></div><section class="panel explain"><div class="kicker">Concept</div>${localeText(l.id+'.concept',l.fa)}</section><section class="panel section"><div class="kicker">Technical notes</div><p style="margin:0">${esc(l.tech)}</p></section>${simbox(l)}<section class="panel section"><div class="flex"><div class="spacer kicker">Worked example</div><button class="plain" onclick="openLesson('${l.id}')">Open in SQL Lab →</button></div>
${sessions[l.id] ? localeText("dual","در آزمایشگاه، مرحله‌ها را به ترتیب در تب‌های A و B اجرا کن. در هر دو، دیتابیس تمرینی با داده‌های اولیه و حالت تأیید خودکار را انتخاب کن. بلوک‌ها را به ترتیب شماره فقط در پنجرهٔ مشخص‌شده اجرا کن. اگر خطا رخ داد، تراکنش باز را در هر دو پنجره برگردان.") + sessions[l.id].map(([who, sql], i) => "<h3>Step " + (i + 1) + " · Session " + who + "</h3>" + codebox(sql)).join("") : codebox(l.sql)}<details class="recall" style="margin-top:15px"><summary>Reveal expected behavior</summary><div class="result">${esc(l.out)}</div></details></section><section class="panel section"><div class="kicker">Active recall</div>${localeText(l.id+'.recall',l.q)}<details class="recall" style="margin-top:12px"><summary>Reveal answer</summary><div class="answer">${esc(l.a)}</div></details></section><section class="panel"><div class="kicker">Practice challenge</div>${localeText(l.id+'.task',practice[l.id][0])}<details class="recall"><summary>Walk through the solution</summary><div class="answer">${localeText(l.id+'.solution',practice[l.id][1])}</div></details></section>

<section class="panel"><label for="notes" class="kicker">Personal notes</label><textarea rows="3" dir="auto" id="notes" placeholder="${language==="en"?english.notes:"یادداشت این درس…"}" oninput="notes[current]=this.value;store()">${esc(notes[l.id] || "")}</textarea></section><div class="lessonnav"><button ${i === 0 ? "disabled" : ""} onclick="go('${all[i - 1]?.id || "home"}')">← Previous</button><button id="mark" onclick="markLesson()">${done.has(l.id) ? "✓ Completed · undo" : "Mark as completed"}</button><button class="primary" onclick="completeNext()">${l === c.lessons.at(-1) ? "Project & quiz" : "Complete & next"} →</button></div><div class="footer">Examples are independent; check SQL Lab for setup and requirements.</div>`;
}

function markLesson() {
    if (done.has(current)) done.delete(current);
    else done.add(current);
    store();
    nav();
    $("mark").textContent = done.has(current) ? "✓ Completed · undo" : "Mark as completed";
    $("lessonstate").textContent = done.has(current) ? "✓ Completed" : "Not completed";
}

function completeNext() {
    let l = all.find((x) => x.id === current);
    let ci = Number(current.split("-")[0]) - 1;
    done.add(current);
    store();
    go(l === chapters[ci].lessons.at(-1) ? "quiz-" + ci : all[all.indexOf(l) + 1].id);
}

function quiz(ci) {
    let q = quizzes[ci];
    let selected = answers[ci] || {};
    let n = q.filter((v, i) => selected[i] === v[2]).length;
    return `<div class="eyebrow">Chapter ${ci + 1} / knowledge check</div><h1>Chapter Quiz</h1>${project(ci)}<div class="panel explain">${localeText("quiz","پیش از انتخاب پاسخ، دلیل آن را برای خودت توضیح بده. می‌توانی گزینه‌ها را تغییر دهی و بازخورد هر سؤال را بلافاصله ببینی.")}</div><div class="panel section"><h2>${chapters[ci].name}</h2><p class="muted" aria-live="polite">${n} / ${q.length} correct · ${Object.keys(selected).length} answered</p>${q.map((v, i) => `<div class="question"><h3>${i + 1}. ${esc(v[0])}</h3><div class="choices">${v[1].map((o, j) => `<button class="choice ${selected[i] === j ? "selected" : ""}" aria-pressed="${selected[i] === j}" onclick="choose(${ci},${i},${j})">${String.fromCharCode(65 + j)}. ${esc(o)}</button>`).join("")}</div>${selected[i] !== undefined ? `<div class="feedback ${selected[i] === v[2] ? "ok" : "bad"}">${selected[i] === v[2] ? "Correct. " : "Try again. "}${esc(v[3])}</div>` : ""}</div>`).join("")}<div class="lessonnav"><button onclick="clearQuiz(${ci})">Reset quiz</button><button class="primary" onclick="go('${chapters[ci + 1]?.lessons[0].id || "home"}')">${ci === 4 ? "Course overview" : "Next chapter"} →</button></div></div>`;
}

function choose(c, i, j) {
    (answers[c] ||= {})[i] = j;
    store();
    $("content").innerHTML = quiz(c);
    let b = $("content").querySelectorAll(".question")[i]?.querySelectorAll("button")[j];
    b?.focus({preventScroll: true});
}

function clearQuiz(c) {
    delete answers[c];
    store();
    $("content").innerHTML = quiz(c);
}

function go(id) {
    if (
        !["guide", "saved", "home"].includes(id) &&
        id !== "lab" &&
        !/^quiz-[0-4]$/.test(id) &&
        !all.some((l) => l.id === id)
    )
        id = "home";
    stopMonitor(); editor?.destroy();
    editor = null;
    document.body.classList.toggle("workbench", id === "lab");
    current = id;
    if (["home", "lab", "saved"].includes(id)) $("nav").scrollTop = 0;
    simStep = 0;
    let l = all.find((x) => x.id === id);
    $("content").innerHTML =
        id === "guide"
            ? guidePage()
            : id === "saved"
                ? bookmarks()
                : id === "home"
                    ? home()
                    : id === "lab"
                        ? labpage()
                        : id.startsWith("quiz-")
                            ? quiz(Number(id.slice(5)))
                            : lesson(l);
    $("crumb").textContent =
        id === "guide"
            ? "Study guide"
            : id === "saved"
                ? "Bookmarks"
                : l
                    ? l.title
                    : id === "lab"
                        ? "SQL Lab"
                        : id.startsWith("quiz-")
                            ? "Knowledge check"
                            : "Course overview";
    nav();
    paintSim();
    mountLab();
    drawWave();
    store();
    $("layout").classList.remove("open");
    $("nav").querySelector(".navrow.active")?.scrollIntoView({block: "nearest"});
    window.scrollTo(0, 0);
    if (location.hash !== "#" + id) {
        try {
            history.pushState(null, "", "#" + id);
        } catch {
        }
    }
}

function resetProgress() {
    if (confirm("Reset all lesson progress and quiz answers?")) {
        done.clear();
        answers = {};
        go("home");
    }
}

$("content").addEventListener("click", async (e) => {
    let b = e.target.closest("[data-copy]");
    if (!b) return;
    let s = b.parentElement.nextElementSibling.textContent;
    if (!s) return;
    try {
        if (navigator.clipboard) await navigator.clipboard.writeText(s);
        else {
            let t = document.createElement("textarea");
            t.value = s;
            document.body.append(t);
            t.select();
            if (!document.execCommand("copy")) throw Error();
            t.remove();
        }
        b.textContent = "Copied ✓";
        setTimeout(() => (b.textContent = "Copy SQL"), 1400);
    } catch {
        b.textContent = "Select code to copy";
    }
});
$("search").addEventListener("input", nav);
$("theme").onclick = () => {
    document.documentElement.dataset.theme =
        document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    themeText();
    store();
};
themeText();
go(location.hash.slice(1) || saved.current || "home");