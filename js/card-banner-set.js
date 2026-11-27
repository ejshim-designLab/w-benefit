// 카드사 배너 생성(PC · MO 체크아웃 · 결제포인트혜택 3종, 리스트배너는 제외됨) — 1단계: 엑셀 붙여넣기 파싱 + 로고 자동매칭 미리보기 / 2단계: 배너 4종 템플릿(Figma "배너4종/기본값") + 세트별 미리보기 · 입력 = 번호/카드사명/혜택문구 3열 · 로고 = assets/banner-logo/배너용_{카드사명}.svg / 3단계: 전체 다운로드(jpg + zip)
// 프로모션 제작/페이지 조립과 완전히 별개인 독립 기능. 기존 데이터·localStorage key(wc-banner-monthly-v1 등)는 읽기/쓰기 모두 하지 않음.
(function(){
  var STORAGE_KEY = "cardBannerSetData"; // 이 탭 전용 key

  // ---------- 로고 매칭: assets/banner-logo/배너용_{카드사명}.svg ----------
  // (이 탭 전용. 다른 탭의 assets/logos · assets/detail-logos 매칭과 무관)
  // 정적 사이트라 폴더 목록을 읽을 수 없어 파일 목록을 여기에 둠 → 폴더에 파일을 추가하면 아래 목록에도 한 줄 추가.
  // (목록에 없어도 카드사명과 정확히 같은 파일이 폴더에 있으면 자동으로 찾아서 씀)
  var BANNER_LOGO_DIR = "assets/banner-logo/";
  var BANNER_LOGO_NAMES = [
    "KBpay", "KB국민카드", "W컨셉 삼성카드", "네이버페이", "롯데카드",
    "삼성카드", "삼성카드LINK", "신한SOL페이", "신한카드", "우리카드",
    "카카오페이", "토스", "토스페이", "하나카드", "현대카드"
  ];
  function nfc(s){ s = String(s == null ? "" : s); return (s.normalize ? s.normalize("NFC") : s).trim(); }
  function loose(s){ return nfc(s).replace(/\s+/g, "").toLowerCase(); }
  function logoPath(name){ return BANNER_LOGO_DIR + encodeURIComponent("배너용_" + name + ".svg"); }
  function logoFileName(name){ return "배너용_" + name + ".svg"; }
  // 카드사명과 정확히 일치하는 파일(완전 일치 → 공백·대소문자 무시 일치 순)
  function exactLogo(name){
    var n = nfc(name);
    if (!n) return "";
    if (BANNER_LOGO_NAMES.indexOf(n) !== -1) return n;
    var l = loose(n);
    return BANNER_LOGO_NAMES.filter(function(f){ return loose(f) === l; })[0] || "";
  }
  // 베리언트 = 파일명에 카드사명을 포함하는 모든 파일(정확히 일치 → 카드사명으로 시작 → 짧은 이름 순)
  function logoOptions(name){
    var l = loose(name);
    if (!l) return [];
    var ex = exactLogo(name);
    return BANNER_LOGO_NAMES.filter(function(f){ return loose(f).indexOf(l) !== -1; }).sort(function(a, b){
      if (a === ex) return -1;
      if (b === ex) return 1;
      var sa = loose(a).indexOf(l) === 0 ? 0 : 1, sb = loose(b).indexOf(l) === 0 ? 0 : 1; // 카드사명으로 시작하는 파일 먼저
      return sa - sb || a.length - b.length || (a < b ? -1 : a > b ? 1 : 0);
    });
  }
  // 기본값: 정확히 일치하는 파일, 없으면 포함하는 파일 중 첫 번째, 그것도 없으면 "" (매칭 실패)
  function defaultLogo(name){ return exactLogo(name) || logoOptions(name)[0] || ""; }

  // 목록에 없는 카드사명은 폴더에 같은 이름 파일이 있는지 실제로 확인
  var probed = {};
  function probeLogo(name){
    var n = nfc(name);
    if (!n || exactLogo(n) || probed[n]) return;
    probed[n] = true;
    var img = new Image();
    img.onload = function(){
      if (BANNER_LOGO_NAMES.indexOf(n) === -1) BANNER_LOGO_NAMES.push(n);
      var changed = false;
      state.rows.forEach(function(r){ if (nfc(r.name) === n && r.logoAuto !== false){ r.logo = n; changed = true; } });
      if (changed){ save(); }
      renderTable();
    };
    img.src = logoPath(n);
  }

  // ---------- 붙여넣기 파싱 ----------
  // 각 줄 "번호\t카드사명\t혜택문구"(엑셀 3열 복사). 엑셀은 셀 안에 줄바꿈이 있으면 "…" 따옴표로 감싸서 복사하므로 그것도 처리.
  // 탭이 없는 줄은 "번호 카드사명"으로 처리(혜택문구 없음). 머리글 줄은 건너뜀.
  function splitTsv(text){
    var rows = [], row = [], cur = "", i = 0, t = String(text || "").replace(/\r\n?/g, "\n");
    var atFieldStart = true;
    while (i < t.length){
      var ch = t[i];
      if (atFieldStart && ch === '"'){
        var j = i + 1, val = "", closed = false;
        while (j < t.length){
          if (t[j] === '"'){
            if (t[j + 1] === '"'){ val += '"'; j += 2; continue; }
            closed = true; j++; break;
          }
          val += t[j]; j++;
        }
        if (closed && (j >= t.length || t[j] === "\t" || t[j] === "\n")){ cur = val; i = j; atFieldStart = false; continue; }
        // 닫는 따옴표 뒤에 다른 글자가 있으면 일반 텍스트로 취급
      }
      if (ch === "\t"){ row.push(cur); cur = ""; atFieldStart = true; }
      else if (ch === "\n"){ row.push(cur); rows.push(row); row = []; cur = ""; atFieldStart = true; }
      else { cur += ch; atFieldStart = false; }
      i++;
    }
    if (cur !== "" || row.length) { row.push(cur); rows.push(row); }
    return rows;
  }
  function parsePaste(text){
    var rows = [];
    splitTsv(text).forEach(function(cols){
      cols = cols.map(function(c){ return c.replace(/^\s+|\s+$/g, ""); });
      if (!cols.some(Boolean)) return;
      var no = "", name = "", benefit = "";
      if (cols.length > 1){
        no = cols[0] || "";
        name = cols[1] || "";
        benefit = cols.slice(2).filter(Boolean).join("\n"); // 3열 이후는 혜택문구(빈 칸 제외)
      }else{
        var line = cols[0];
        var m = line.match(/^(\d+)[.)]?\s+(.+)$/);
        if (m){ no = m[1]; name = m[2].trim(); }
        else if (/^\d+$/.test(line)) no = line;
        else name = line;
      }
      if (/^(번호|no\.?|#)$/i.test(no) || /^카드사(명)?$/.test(name) || /^혜택(문구)?$/.test(benefit)) return; // 머리글
      rows.push({ no:no, name:name, benefit:benefit, logo:defaultLogo(name), logoAuto:true });
    });
    return rows;
  }

  // ---------- 저장(이 탭 전용 key만 사용) ----------
  var state = { paste:"", rows:[] };
  function load(){
    try{
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var d = JSON.parse(raw);
      if (d && typeof d === "object"){
        state.paste = typeof d.paste === "string" ? d.paste : "";
        state.rows = Array.isArray(d.rows) ? d.rows.filter(function(r){ return r && typeof r === "object"; }).map(function(r){
          var name = String(r.name || "");
          // 이전 버전(brand/variant, detail-logos 기준) 데이터는 카드사명으로 다시 자동 매칭
          var manual = r.logoAuto === false && typeof r.logo === "string" && BANNER_LOGO_NAMES.indexOf(r.logo) !== -1;
          return { no:String(r.no || ""), name:name, benefit:typeof r.benefit === "string" ? r.benefit : "",
            logo: manual ? r.logo : defaultLogo(name), logoAuto: !manual };
        }) : [];
      }
    }catch(e){}
  }
  var saveTimer = null;
  function save(){
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function(){
      try{ localStorage.setItem(STORAGE_KEY, JSON.stringify({ version:3, paste:state.paste, rows:state.rows })); }catch(e){}
    }, 200);
  }

  // ---------- 화면 ----------
  var pasteEl = document.getElementById("cbsPasteText");
  var parseBtn = document.getElementById("cbsParseBtn");
  var summaryEl = document.getElementById("cbsSummary");
  var wrapEl = document.getElementById("cbsTableWrap");
  var bodyEl = document.getElementById("cbsTableBody");
  if (!pasteEl || !parseBtn || !bodyEl) return;
  (function setupInputs(){
    // "공통 혜택문구"는 잘못된 입력 구조라 제거 — 혜택문구는 카드사별로 붙여넣기 3열째에 포함
    var commonEl = document.getElementById("cbsCommonText");
    var commonField = commonEl && commonEl.closest(".cbs-field");
    if (commonField) commonField.parentNode.removeChild(commonField);
    var inputs = pasteEl.closest(".cbs-inputs");
    if (inputs) inputs.style.gridTemplateColumns = "1fr";
    pasteEl.rows = 8;
    pasteEl.setAttribute("placeholder", "엑셀에서 [번호][카드사명][혜택문구] 세 열을 복사해 붙여넣기\n1\t삼성카드\t최대 7% 결제일 할인\n2\t현대카드\t최대 6개월 무이자");
    var label = document.querySelector('label[for="cbsPasteText"]');
    if (label) label.textContent = "카드사 목록 (엑셀 붙여넣기 · 번호 / 카드사명 / 혜택문구)";
    var hint = pasteEl.closest(".cbs-panel") && pasteEl.closest(".cbs-panel").querySelector(".hint");
    if (hint) hint.textContent = "프로모션 제작과 별개인 독립 기능이에요. 엑셀에서 번호·카드사명·혜택문구 3열을 복사해 붙여넣고 파싱하면 카드사별 로고가 자동 매칭되고 배너 미리보기(PC · MO 체크아웃 · 결제포인트혜택)가 만들어져요.";
    var headRow = wrapEl && wrapEl.querySelector("thead tr");
    if (headRow) headRow.innerHTML = '<th class="cbs-col-no">번호</th><th>카드사명</th><th>혜택문구</th><th>로고</th><th>로고 파일 (베리언트)</th><th>상태</th>';
  })();

  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]; }); }

  // 상태 배지 목록. cls: warn(빨강) / info(회색) / ok
  function rowStatus(row){
    var list = [];
    var ex = exactLogo(row.name);
    if (!row.name) list.push({ cls:"warn", text:"카드사명 없음" });
    else if (!row.logo) list.push({ cls:"warn", text:"로고 매칭 실패" });
    if (!String(row.benefit || "").trim()) list.push({ cls:"warn", text:"혜택문구 없음" });
    if (row.logo && !ex) list.push({ cls:"info", text:"정확히 일치하는 파일 없음" });
    else if (row.logo && row.logo !== ex) list.push({ cls:"info", text:"수동 변경" });
    if (!list.length) list.push({ cls:"ok", text:"정상" });
    return list;
  }
  function renderRow(row, i){
    var st = rowStatus(row);
    var rowCls = st.some(function(x){ return x.cls === "warn"; }) ? "warn" : st[0].cls;
    var opts = logoOptions(row.name);
    var others = BANNER_LOGO_NAMES.filter(function(f){ return opts.indexOf(f) === -1; }).sort();
    if (row.logo && opts.indexOf(row.logo) === -1 && others.indexOf(row.logo) === -1) opts = [row.logo].concat(opts);
    function opt(f){ return '<option value="' + esc(f) + '"' + (f === row.logo ? " selected" : "") + '>' + esc(logoFileName(f)) + '</option>'; }
    var select = '<select class="cbs-logo-select" data-cbs-logo-pick="' + i + '">' +
      (opts.length ? "" : '<option value=""' + (row.logo ? "" : " selected") + '>— 매칭 실패 —</option>') +
      (opts.length ? '<optgroup label="카드사명 포함 파일">' + opts.map(opt).join("") + '</optgroup>' : "") +
      (others.length ? '<optgroup label="직접 선택">' + others.map(opt).join("") + '</optgroup>' : "") +
      '</select>';
    var logoCell = row.logo
      ? '<span class="cbs-logo"><img src="' + esc(logoPath(row.logo)) + '" alt="' + esc(row.logo) + '" data-cbs-img="' + i + '"></span>'
      : '<span class="cbs-logo cbs-logo-empty">없음</span>';
    var benefit = String(row.benefit || "").trim();
    return '<tr class="cbs-row-' + rowCls + '" data-cbs-row="' + i + '">' +
      '<td class="cbs-col-no">' + esc(row.no) + '</td>' +
      '<td>' + esc(row.name) + '</td>' +
      '<td class="cbs-col-benefit">' + (benefit ? esc(benefit) : '<span class="cbs-dash">—</span>') + '</td>' +
      '<td>' + logoCell + '</td>' +
      '<td>' + select + '</td>' +
      '<td class="cbs-col-status" data-cbs-status="' + i + '">' + st.map(function(x){
        return '<span class="cbs-status cbs-status-' + x.cls + '">' + esc(x.text) + '</span>';
      }).join(" ") + '</td>' +
      '</tr>';
  }
  function renderSummary(){
    if (!state.rows.length){ summaryEl.textContent = ""; return; }
    var fail = state.rows.filter(function(r){ return !r.logo || !r.name; }).length;
    var noBenefit = state.rows.filter(function(r){ return !String(r.benefit || "").trim(); }).length;
    var warns = [];
    if (fail) warns.push("매칭 실패 " + fail + "개");
    if (noBenefit) warns.push("혜택문구 없음 " + noBenefit + "개");
    summaryEl.innerHTML = esc(state.rows.length + "개 세트") + (warns.length ? ' · <b class="cbs-warn-text">' + esc(warns.join(" · ")) + '</b>' : " · 모두 정상");
  }
  function renderTable(){
    wrapEl.hidden = !state.rows.length;
    bodyEl.innerHTML = state.rows.map(renderRow).join("");
    // 테이블에 등록된 파일이 실제로 없거나 깨진 경우도 경고
    Array.prototype.forEach.call(bodyEl.querySelectorAll("[data-cbs-img]"), function(img){
      img.addEventListener("error", function(){
        var i = img.getAttribute("data-cbs-img");
        var tr = bodyEl.querySelector('[data-cbs-row="' + i + '"]');
        var stEl = bodyEl.querySelector('[data-cbs-status="' + i + '"]');
        if (tr) tr.className = "cbs-row-warn";
        if (stEl && !stEl.querySelector("[data-cbs-filemiss]")) stEl.insertAdjacentHTML("afterbegin", '<span class="cbs-status cbs-status-warn" data-cbs-filemiss>로고 파일 없음</span> ');
        img.parentNode.classList.add("cbs-logo-empty");
        img.parentNode.textContent = "파일 없음";
      });
    });
    renderSummary();
    renderPreviews();
    state.rows.forEach(function(r){ if (!exactLogo(r.name)) probeLogo(r.name); });
  }

  // ---------- 2단계: 배너 4종 템플릿 + 세트별 미리보기 ----------
  // 배너 DOM은 실제 픽셀 크기 그대로(.cbs-bn width/height), 화면 표시만 transform:scale로 축소.
  // 스타일·DOM은 이 파일에서만 주입(기존 CSS·마크업 무관), 클래스는 모두 cbs- 접두사.
  var BANNER_TYPES = [
    { id:"pc",         label:"PC",               w:960,  h:120 }, // 라벨 = 다운로드 파일명과 같은 이름
    { id:"checkout",   label:"MO_체크아웃배너",  w:670,  h:96  },
    { id:"point",      label:"결제포인트혜택",   w:670,  h:240 }
  ];
  var PREVIEW_SCALES = [0.3, 0.5, 1];
  var previewScale = 0.5;

  // 로고 크기: 박스(maxW x maxH) 안에서 면적이 비슷하도록 계산 → 가로형·세로형 로고가 눈으로 비슷한 크기로 보이게.
  // 계산한 크기가 박스를 넘으면 박스에 맞춰 줄임(비율 유지). align = 박스 안 가로 정렬
  var LOGO_FIT = {
    pc:         { maxW:120, maxH:48,  area:2000,  align:"flex-end" },   // 오른쪽 끝 50px 기준
    checkout:   { maxW:120, maxH:48,  area:2000,  align:"flex-start" }, // 왼쪽 30px 기준
    point:      { maxW:136, maxH:96,  area:4500,  align:"center" }      // 184px 원형 뱃지 안
  };
  var logoSizes = {}; // 로고 이름 → { w, h } (원본 비율)
  function fitLogo(name, typeId){
    var nat = logoSizes[name], cfg = LOGO_FIT[typeId];
    if (!nat || !cfg || !nat.w || !nat.h) return null;
    var r = nat.w / nat.h;
    // 기준 비율(가로:세로 3:1) 로고에서 면적 = area. 가로폭은 비율^0.6에 비례(순수 면적 기준 0.5보다 가로형을 약간 크게, 정사각·세로형을 약간 작게 —
    // 얇은 가로형 로고가 같은 면적이어도 가벼워 보이는 것 보정)
    var w = Math.sqrt(cfg.area * 3) * Math.pow(r / 3, 0.6), h = w / r;
    if (w > cfg.maxW){ w = cfg.maxW; h = w / r; }
    if (h > cfg.maxH){ h = cfg.maxH; w = h * r; }
    return { w:Math.round(w * 10) / 10, h:Math.round(h * 10) / 10 };
  }
  function applyLogoSize(img){
    var f = fitLogo(img.getAttribute("data-cbs-logo-name"), img.getAttribute("data-cbs-logo-type"));
    if (!f) return;
    img.style.width = f.w + "px";
    img.style.height = f.h + "px";
  }
  // 원본 크기를 아직 모르는 로고는 불러온 뒤 같은 로고 전체에 적용
  function loadLogoSizes(){
    var pending = {};
    Array.prototype.forEach.call(setsEl.querySelectorAll("img[data-cbs-logo-name]"), function(img){
      var name = img.getAttribute("data-cbs-logo-name");
      if (logoSizes[name]) return;
      if (pending[name]) return;
      pending[name] = true;
      var probe = new Image();
      probe.onload = function(){
        logoSizes[name] = { w:probe.naturalWidth, h:probe.naturalHeight };
        Array.prototype.forEach.call(setsEl.querySelectorAll("img[data-cbs-logo-name]"), function(el){
          if (el.getAttribute("data-cbs-logo-name") === name) applyLogoSize(el);
        });
      };
      probe.src = logoPath(name);
    });
  }

  function injectPreviewStyle(){
    if (document.getElementById("cbsPreviewStyle")) return;
    var st = document.createElement("style");
    st.id = "cbsPreviewStyle";
    st.textContent = [
      ".cbs-preview{ margin-top:32px; padding-top:20px; border-top:1px solid var(--line); }",
      ".cbs-preview-head{ display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:8px; }",
      ".cbs-preview-head h3{ margin:0; font-size:14px; font-weight:700; color:var(--ink); }",
      ".cbs-preview-tools{ display:flex; align-items:center; gap:10px; }",
      ".cbs-download-btn{ width:auto; height:32px; padding:0 16px; font-size:12px; }",
      ".cbs-download-btn:disabled{ opacity:.6; cursor:default; }",
      ".cbs-download-status{ margin:0 0 10px; padding:8px 12px; border-radius:6px; font-size:12px; line-height:1.5; background:var(--surface-2); color:var(--ink); white-space:pre-line; }",
      ".cbs-download-status.is-warn{ background:color-mix(in srgb, var(--danger) 10%, transparent); color:var(--danger); }",
      ".cbs-scale{ display:inline-flex; gap:2px; padding:2px; border:1px solid var(--line); border-radius:6px; }",
      ".cbs-scale button{ height:26px; padding:0 10px; border:0; border-radius:4px; background:transparent; color:var(--ink-soft); font-size:12px; font-weight:600; font-family:inherit; cursor:pointer; }",
      ".cbs-scale button.is-active{ background:var(--ink); color:var(--surface); }",
      ".cbs-sets{ max-height:calc(100vh - 200px); min-height:240px; overflow:auto; border:1px solid var(--line); border-radius:8px; background:var(--surface-2); }",
      ".cbs-set{ padding:20px 20px 28px; }",
      ".cbs-set + .cbs-set{ border-top:1px solid var(--line); }",
      ".cbs-set-title{ margin:0 0 14px; font-size:13px; font-weight:700; color:var(--ink); }",
      ".cbs-set-title small{ margin-left:8px; font-size:11px; font-weight:600; color:var(--danger); }",
      ".cbs-set-grid{ display:flex; flex-direction:column; align-items:flex-start; gap:18px; }",
      ".cbs-set-row{ display:flex; flex-wrap:wrap; align-items:flex-start; gap:18px 24px; }",
      ".cbs-item-label{ display:block; margin-bottom:6px; font-size:11px; font-weight:600; color:var(--ink-soft); }",
      ".cbs-item-label span{ margin-left:6px; font-weight:400; color:var(--ink-faint); font-variant-numeric:tabular-nums; }",
      ".cbs-frame{ position:relative; overflow:hidden; box-shadow:0 0 0 1px rgba(0,0,0,.08); }",
      ".cbs-frame > .cbs-bn{ position:absolute; top:0; left:0; transform-origin:0 0; }",
      ".cbs-col-benefit{ min-width:220px; max-width:360px; white-space:pre-wrap; word-break:keep-all; line-height:1.5; }",
      ".cbs-col-status .cbs-status{ margin:1px 0; }",
      ".cbs-logo-select{ min-width:200px; }",
      ".cbs-empty-preview{ padding:40px 0; text-align:center; font-size:12px; color:var(--ink-faint); }",
      /* ---- 배너 공통(실제 출력 디자인, 페이지 테마와 무관한 고정 색) — Figma "배너4종/기본값" 구조 ---- */
      ".cbs-bn{ position:relative; box-sizing:border-box; overflow:hidden; background:#fff; color:#111; font-family:'Pretendard','Apple SD Gothic Neo',sans-serif; letter-spacing:-0.02em; }",
      ".cbs-bn *{ box-sizing:border-box; }",
      ".cbs-bn-logo{ display:flex; align-items:center; justify-content:center; flex:none; }",
      ".cbs-bn-logo img{ display:block; flex:none; max-width:100%; max-height:100%; object-fit:contain; object-position:center; }",
      ".cbs-bn-logo.is-empty{ border:1px dashed #C9CDD3; border-radius:4px; color:#A0A5AD; font-weight:600; font-size:11px; }",
      ".cbs-bn-text{ display:flex; flex-direction:column; justify-content:center; min-width:0; }",
      ".cbs-bn-name{ margin:0; color:#111; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }",
      ".cbs-bn-benefit{ margin:0; color:#333; font-weight:400; white-space:pre-wrap; word-break:keep-all; overflow-wrap:anywhere; overflow:hidden; }",
      ".cbs-bn-benefit.is-placeholder{ color:#B5BAC1; }",
      /* pc 960x120: 연회색 배경, 왼쪽 50px 텍스트(카드사명/혜택문구) · 오른쪽 50px 가로형 로고 */
      ".cbs-bn-pc{ display:flex; align-items:center; justify-content:space-between; gap:40px; padding:0 50px; background:#F2F2F3; }",
      ".cbs-bn-pc .cbs-bn-text{ flex:1; }",
      ".cbs-bn-pc .cbs-bn-name{ font-size:18px; line-height:1.4; margin-bottom:4px; }",
      ".cbs-bn-pc .cbs-bn-benefit{ font-size:15px; line-height:1.45; max-height:65px; }",
      ".cbs-bn-pc .cbs-bn-logo{ width:120px; height:48px; justify-content:flex-end; }",
      /* 체크아웃배너 670x96: 왼쪽 30px 가로형 로고 + 혜택문구 한 줄 */
      ".cbs-bn-checkout{ display:flex; align-items:center; gap:18px; padding:0 30px; background:#F2F2F3; }",
      /* 로고 박스 폭 = 실제 로고 이미지 폭(최대 120px) → 로고 끝과 혜택문구 사이가 항상 gap 18px */
      ".cbs-bn-checkout .cbs-bn-logo{ width:auto; max-width:120px; height:48px; justify-content:flex-start; }",
      ".cbs-bn-checkout .cbs-bn-logo.is-empty{ width:120px; justify-content:center; }",
      /* 로고 | 카드사명(굵게) / 혜택문구 한 줄 — PC 배너와 같은 텍스트 구성 */
      ".cbs-bn-checkout .cbs-bn-text{ flex:1; min-width:0; }",
      ".cbs-bn-checkout .cbs-bn-name{ font-size:15px; line-height:1.4; margin-bottom:2px; }",
      ".cbs-bn-checkout .cbs-bn-benefit{ font-size:15px; line-height:1.4; white-space:nowrap; text-overflow:ellipsis; }",
      /* 결제포인트혜택 670x240: 연회색 배경, 왼쪽 40px 텍스트 · 오른쪽 184px 흰 원형 뱃지 안 가로형 로고 */
      ".cbs-bn-point{ display:flex; align-items:center; justify-content:space-between; gap:32px; padding:0 40px; background:#F5F5F6; }",
      ".cbs-bn-point .cbs-bn-text{ flex:1; }",
      ".cbs-bn-point .cbs-bn-name{ font-size:24px; line-height:1.4; margin-bottom:8px; }",
      ".cbs-bn-point .cbs-bn-benefit{ font-size:18px; line-height:1.5; max-height:108px; }",
      ".cbs-bn-badge{ display:flex; align-items:center; justify-content:center; flex:none; width:184px; height:184px; border-radius:50%; background:#fff; }",
      ".cbs-bn-point .cbs-bn-logo{ width:136px; height:96px; }" /* 184px 원형 안 */
    ].join("\n");
    document.head.appendChild(st);
  }

  // 미리보기 영역은 1단계 표 아래에 동적으로 추가
  var previewEl = document.createElement("div");
  previewEl.className = "cbs-preview";
  previewEl.hidden = true;
  previewEl.innerHTML =
    '<div class="cbs-preview-head"><h3>배너 미리보기 (PC · MO 체크아웃 · 결제포인트혜택)</h3>' +
    '<div class="cbs-preview-tools">' +
    '<div class="cbs-scale" role="group" aria-label="미리보기 배율">' + PREVIEW_SCALES.map(function(s){
      return '<button type="button" data-cbs-scale="' + s + '">' + Math.round(s * 100) + '%</button>';
    }).join("") + '</div>' +
    '<button type="button" class="copy-btn cbs-download-btn" id="cbsDownloadBtn">전체 다운로드</button>' +
    '</div></div>' +
    '<p class="hint" style="margin:0 0 6px;">배너는 실제 픽셀 크기로 만들고 화면에서만 축소해서 보여줘요. 전체 다운로드는 실제 크기 그대로 jpg로 저장해요.</p>' +
    '<p class="cbs-download-status" id="cbsDownloadStatus" hidden></p>' +
    '<div class="cbs-sets" id="cbsSets"></div>';
  wrapEl.parentNode.insertBefore(previewEl, wrapEl.nextSibling);
  var setsEl = previewEl.querySelector("#cbsSets");

  function benefitHtml(row){
    var t = String(row.benefit || "").trim();
    return t ? esc(t) : "혜택문구 없음";
  }
  function bannerElHtml(type, row, scale){
    var fit = row.logo ? fitLogo(row.logo, type.id) : null;
    var logo = row.logo
      ? '<div class="cbs-bn-logo"><img src="' + esc(logoPath(row.logo)) + '" alt="' + esc(row.logo) + '" data-cbs-logo-name="' + esc(row.logo) + '" data-cbs-logo-type="' + type.id + '"' +
          (fit ? ' style="width:' + fit.w + 'px;height:' + fit.h + 'px;"' : '') + '></div>'
      : '<div class="cbs-bn-logo is-empty">로고 없음</div>';
    var hasBenefit = !!String(row.benefit || "").trim();
    var name = '<p class="cbs-bn-name">' + esc(row.name) + '</p>'; // 파싱된 카드사명 그대로
    var benefit = '<p class="cbs-bn-benefit' + (hasBenefit ? "" : " is-placeholder") + '">' + benefitHtml(row) + '</p>';
    var inner;
    if (type.id === "pc") inner = '<div class="cbs-bn-text">' + name + benefit + '</div>' + logo; // 텍스트 | 로고
    else if (type.id === "checkout") inner = logo + '<div class="cbs-bn-text">' + name + benefit + '</div>'; // 로고 | 카드사명 / 혜택문구 한 줄
    else inner = '<div class="cbs-bn-text">' + name + benefit + '</div><div class="cbs-bn-badge">' + logo + '</div>'; // 텍스트 | 원형 뱃지
    return '<div class="cbs-bn cbs-bn-' + type.id + '" data-cbs-banner="' + type.id + '" style="width:' + type.w + 'px;height:' + type.h + 'px;' + (scale !== 1 ? 'transform:scale(' + scale + ');' : '') + '">' + inner + '</div>';
  }
  function bannerHtml(type, row){
    var s = previewScale;
    return '<div class="cbs-item">' +
      '<span class="cbs-item-label">' + esc(type.label) + '<span>' + type.w + 'X' + type.h + '</span></span>' +
      '<div class="cbs-frame" style="width:' + Math.round(type.w * s) + 'px;height:' + Math.round(type.h * s) + 'px;">' +
        bannerElHtml(type, row, s) +
      '</div></div>';
  }
  function renderPreviews(){
    injectPreviewStyle();
    Array.prototype.forEach.call(previewEl.querySelectorAll("[data-cbs-scale]"), function(b){
      b.classList.toggle("is-active", +b.getAttribute("data-cbs-scale") === previewScale);
    });
    previewEl.hidden = !state.rows.length;
    if (!state.rows.length){ setsEl.innerHTML = ""; return; }
    var t = {}; BANNER_TYPES.forEach(function(x){ t[x.id] = x; });
    setsEl.innerHTML = state.rows.map(function(row, i){
      var title = (row.no || String(i + 1)) + "_" + (row.name || "카드사명 없음");
      var warn = [!row.logo ? "로고 매칭 실패" : "", !String(row.benefit || "").trim() ? "혜택문구 없음" : ""].filter(Boolean).join(" · ");
      return '<section class="cbs-set" data-cbs-set="' + i + '">' +
        '<h4 class="cbs-set-title">' + esc(title) + (warn ? '<small>' + warn + '</small>' : "") + '</h4>' +
        '<div class="cbs-set-grid">' +
          bannerHtml(t.pc, row) +                                                                 // 1줄: PC(가로 긴 배너)
          '<div class="cbs-set-row">' + bannerHtml(t.checkout, row) + bannerHtml(t.point, row) + '</div>' + // 2줄: MO 체크아웃 | 결제포인트혜택
        '</div></section>';
    }).join("");
    loadLogoSizes();
  }
  // ---------- 3단계: 전체 다운로드(jpg 변환 + zip) ----------
  // html2canvas / JSZip은 버튼을 누를 때만 CDN에서 불러옴. 캡처는 화면 밖 임시 영역에 원본 크기(scale 1) 배너를 새로 만들어서 함
  var CDN_LIBS = {
    html2canvas: "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js",
    JSZip: "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js"
  };
  var JPG_QUALITY = 0.95;
  // 고해상도 캡처 배율: 2~3배(기기 픽셀 비율 반영)로 그린 뒤 목표 크기로 다운스케일 → 텍스트·로고 경계가 선명해짐
  function captureScale(){ return Math.min(3, Math.max(2, Math.ceil(window.devicePixelRatio || 1))); }
  // 큰 캔버스 → 목표 크기(w x h). 2배 넘게 줄일 때는 절반씩 단계적으로 줄여 계단 현상 방지(고품질 보간)
  function downscaleTo(src, w, h){
    var cur = src;
    while (cur.width / 2 >= w * 1.0001 && cur.height / 2 >= h * 1.0001 && cur.width / w > 2){
      var half = document.createElement("canvas");
      half.width = Math.round(cur.width / 2); half.height = Math.round(cur.height / 2);
      var hc = half.getContext("2d"); hc.imageSmoothingEnabled = true; hc.imageSmoothingQuality = "high";
      hc.drawImage(cur, 0, 0, half.width, half.height);
      cur = half;
    }
    var out = document.createElement("canvas"); out.width = w; out.height = h;
    var ctx = out.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); // jpg 투명 영역 대비
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    ctx.drawImage(cur, 0, 0, w, h);
    return out;
  }
  var DOWNLOAD_FILES = { pc:"PC_960X120.jpg", checkout:"MO_체크아웃배너_670X96.jpg", point:"결제포인트혜택_670X240.jpg" };
  var downloadBtn = previewEl.querySelector("#cbsDownloadBtn");
  var downloadStatusEl = previewEl.querySelector("#cbsDownloadStatus");
  var downloading = false;
  function loadScript(globalName, url){
    if (window[globalName]) return Promise.resolve(window[globalName]);
    return new Promise(function(resolve, reject){
      var sc = document.createElement("script");
      sc.src = url; sc.async = true;
      sc.onload = function(){ window[globalName] ? resolve(window[globalName]) : reject(new Error(globalName + " 로드 실패")); };
      sc.onerror = function(){ reject(new Error(globalName + " 로드 실패(네트워크)")); };
      document.head.appendChild(sc);
    });
  }
  function setDownloadStatus(text, warn){
    downloadStatusEl.hidden = !text;
    downloadStatusEl.textContent = text || "";
    downloadStatusEl.classList.toggle("is-warn", !!warn);
  }
  function safeName(s){ return String(s || "").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").replace(/\s+$/,"").trim() || "이름없음"; }
  function workMonthCode(){
    var el = document.getElementById("workMonthInput"); // 화면의 작업월 값만 읽음(저장 데이터는 읽지 않음)
    var v = el && /^\d{4}-\d{2}$/.test(el.value) ? el.value : "";
    if (!v){ var d = new Date(); v = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); }
    return v.replace("-", "");
  }
  // 로고 원본 크기를 모두 확보(크기 계산용)
  function ensureLogoSizes(names){
    return Promise.all(names.map(function(name){
      if (logoSizes[name]) return null;
      return new Promise(function(resolve){
        var probe = new Image();
        probe.onload = function(){ logoSizes[name] = { w:probe.naturalWidth, h:probe.naturalHeight }; resolve(); };
        probe.onerror = function(){ resolve(); };
        probe.src = logoPath(name);
      });
    }));
  }
  function waitImages(root){
    return Promise.all(Array.prototype.map.call(root.querySelectorAll("img"), function(img){
      if (img.complete && img.naturalWidth) return img.decode ? img.decode().catch(function(){}) : null;
      return new Promise(function(resolve){ img.onload = img.onerror = function(){ resolve(); }; });
    }));
  }
  function canvasToJpg(canvas){
    return new Promise(function(resolve, reject){
      canvas.toBlob(function(b){ b ? resolve(b) : reject(new Error("jpg 변환 실패")); }, "image/jpeg", JPG_QUALITY);
    });
  }
  function downloadAll(){
    if (downloading) return;
    var targets = [], excluded = [], noBenefit = [];
    state.rows.forEach(function(r, i){
      var label = (r.no || String(i + 1)) + "_" + (r.name || "카드사명 없음");
      if (!r.logo) excluded.push(label);
      else { targets.push({ row:r, folder:safeName(label) }); if (!String(r.benefit || "").trim()) noBenefit.push(label); }
    });
    if (!targets.length){ setDownloadStatus("다운로드할 세트가 없어요. 로고 매칭 실패 세트는 제외돼요." + (excluded.length ? "\n제외: " + excluded.join(", ") : ""), true); return; }
    var pre = [];
    if (excluded.length) pre.push("로고 매칭 실패 " + excluded.length + "세트는 제외돼요:\n- " + excluded.join("\n- "));
    if (noBenefit.length) pre.push("혜택문구가 비어 있는 " + noBenefit.length + "세트는 배너에 문구 없이 저장돼요:\n- " + noBenefit.join("\n- "));
    if (pre.length && !window.confirm(pre.join("\n\n") + "\n\n" + targets.length + "세트를 다운로드할까요?")) return;
    // 폴더명 중복 방지
    var seen = {};
    targets.forEach(function(t){ var base = t.folder, n = 2; while (seen[t.folder]) t.folder = base + "-" + (n++); seen[t.folder] = true; });

    downloading = true;
    downloadBtn.disabled = true;
    var total = targets.length * BANNER_TYPES.length, doneCount = 0;
    function progress(){ downloadBtn.textContent = "변환 중 " + doneCount + "/" + total; }
    progress();
    setDownloadStatus("");
    injectPreviewStyle();
    var stage = document.createElement("div"); // 화면 밖 원본 크기 캡처 영역
    stage.setAttribute("aria-hidden", "true");
    stage.style.cssText = "position:fixed;left:-30000px;top:0;width:1200px;pointer-events:none;";
    document.body.appendChild(stage);
    var zip;
    Promise.all([loadScript("html2canvas", CDN_LIBS.html2canvas), loadScript("JSZip", CDN_LIBS.JSZip)]).then(function(){
      zip = new window.JSZip();
      return ensureLogoSizes(targets.map(function(t){ return t.row.logo; }));
    }).then(function(){
      return targets.reduce(function(p, t){
        return p.then(function(){
          var folder = zip.folder(t.folder);
          return BANNER_TYPES.reduce(function(p2, type){
            return p2.then(function(){
              stage.innerHTML = bannerElHtml(type, t.row, 1); // transform 없음 = 100% 실제 픽셀
              var el = stage.firstChild;
              el.style.transform = "none"; // 미리보기 축소(transform:scale)가 절대 끼지 않도록 한 번 더 고정
              var r = el.getBoundingClientRect();
              if (Math.round(r.width) !== type.w || Math.round(r.height) !== type.h) console.warn("[card-banner-set] 캡처 대상 크기 불일치", type.id, r.width, r.height);
              // 문구가 비어 있으면 미리보기용 회색 안내문구 대신 빈 칸으로 저장
              Array.prototype.forEach.call(el.querySelectorAll(".cbs-bn-benefit.is-placeholder"), function(x){ x.textContent = ""; });
              return waitImages(el).then(function(){
                return window.html2canvas(el, { scale:captureScale(), width:type.w, height:type.h, backgroundColor:"#ffffff", logging:false, useCORS:true });
              }).then(function(canvas){
                return canvasToJpg(downscaleTo(canvas, type.w, type.h)); // 고해상도 캡처 → 정확히 목표 픽셀 크기

              }).then(function(blob){
                folder.file(DOWNLOAD_FILES[type.id], blob);
                doneCount++; progress();
              });
            });
          }, Promise.resolve());
        });
      }, Promise.resolve());
    }).then(function(){
      return zip.generateAsync({ type:"blob" });
    }).then(function(blob){
      var name = "카드사배너_" + workMonthCode() + ".zip";
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function(){ URL.revokeObjectURL(a.href); }, 4000);
      var msg = name + " 저장 완료 · " + targets.length + "세트 × " + BANNER_TYPES.length + "장";
      if (excluded.length) msg += "\n로고 매칭 실패로 제외된 " + excluded.length + "세트: " + excluded.join(", ");
      setDownloadStatus(msg, excluded.length > 0);
    }).catch(function(e){
      console.error("[card-banner-set] 다운로드 실패", e);
      setDownloadStatus("다운로드 실패: " + (e && e.message ? e.message : e) + "\n인터넷 연결(html2canvas/JSZip 불러오기)을 확인해 주세요.", true);
    }).then(function(){
      if (stage.parentNode) stage.parentNode.removeChild(stage);
      downloading = false;
      downloadBtn.disabled = false;
      downloadBtn.textContent = "전체 다운로드";
    });
  }
  downloadBtn.addEventListener("click", downloadAll);

  previewEl.addEventListener("click", function(e){
    var b = e.target.closest("[data-cbs-scale]");
    if (!b) return;
    previewScale = +b.getAttribute("data-cbs-scale");
    renderPreviews();
  });

  parseBtn.addEventListener("click", function(){
    state.paste = pasteEl.value;
    state.rows = parsePaste(pasteEl.value);
    save();
    renderTable();
    if (!state.rows.length) summaryEl.textContent = "붙여넣은 내용이 없어요.";
  });
  pasteEl.addEventListener("input", function(){ state.paste = pasteEl.value; save(); });
  bodyEl.addEventListener("change", function(e){
    var i = e.target.getAttribute("data-cbs-logo-pick");
    if (i == null) return;
    var r = state.rows[+i];
    if (!r) return;
    r.logo = e.target.value;
    r.logoAuto = r.logo === defaultLogo(r.name); // 기본값과 다르면 수동 선택으로 기억
    save();
    renderTable();
  });

  load();
  pasteEl.value = state.paste;
  renderTable();

  // 디버깅/다음 단계용 읽기 전용 접근
  window.__cardBannerSet = { getState:function(){ return JSON.parse(JSON.stringify(state)); }, logoNames:BANNER_LOGO_NAMES, logoPath:logoPath, parse:parsePaste, options:logoOptions, defaultLogo:defaultLogo };
})();
