(function(){
  var BRANDS = {
    wconcept_samsung: { label:"W컨셉 삼성카드", logo:"wconcept_samsung" },
    samsung_link:     { label:"삼성카드 LINK",   logo:"samsung_link" },
    samsung:          { label:"삼성카드",        logo:"samsung" },
    tosspay:          { label:"토스페이",        logo:"tosspay" },
    naverpay:         { label:"네이버페이",      logo:"naverpay" },
    kb:               { label:"KB국민카드",      logo:"kb" },
    kbpay:            { label:"KB Pay",          logo:"kbpay" },
    hyundai:          { label:"현대카드",        logo:"hyundai" },
    kakaopay:         { label:"카카오페이",      logo:"kakaopay" },
    woori:            { label:"우리카드",        logo:"woori" },
    hana:             { label:"하나카드",        logo:"hana" },
    shinhan:          { label:"신한카드",        logo:"shinhan" },
    shinhan_sol:      { label:"신한SOL페이",     logo:"shinhan_sol" },
    custom:           { label:"직접입력",        mark:"?",  bg:"#9a978d", fg:"#ffffff" }
  };
  var CATEGORIES = ["결제혜택","무이자"];
  var DEFAULT_CATEGORY = CATEGORIES[0];
  // 기존(카테고리 없는) 프로모션 마이그레이션: 혜택 방식/이름/내용에 "무이자" 성격이 명확하면 무이자로, 그 외는 결제혜택으로 분류
  function inferCategory(card){
    var text = [card.typeLabel, card.cardLabel, card.headline].join(" ");
    return /무이자/.test(text) ? "무이자" : DEFAULT_CATEGORY;
  }
  function emptyAssemblyOrder(){
    var o = {};
    CATEGORIES.forEach(function(cat){ o[cat] = []; });
    return o;
  }
  // 기존 저장 데이터의 assemblyOrder는 category 구분 없는 단일 배열이었음 — 각 id를 해당 카드의 category 버킷으로 옮겨 유실 없이 이전
  function normalizeAssemblyOrder(raw){
    var result = emptyAssemblyOrder();
    if (Array.isArray(raw)){
      raw.forEach(function(id){
        var card = cards.filter(function(c){ return c.id === id; })[0];
        var cat = (card && CATEGORIES.indexOf(card.category) !== -1) ? card.category : DEFAULT_CATEGORY;
        result[cat].push(id);
      });
    }else if (raw && typeof raw === "object"){
      CATEGORIES.forEach(function(cat){ result[cat] = Array.isArray(raw[cat]) ? raw[cat].slice() : []; });
    }
    return result;
  }
  // 페이지 상단 메인 네비(4탭) — 저장 데이터(card.category/typeLabel)는 바꾸지 않고 표시/분류 시점에만 혜택방식(typeLabel) 기준으로 매핑
  var NAV_TABS = ["즉시할인","결제일 할인","포인트 적립","장기무이자"];
  // "포인트 사용"은 결제 시 차감되는 혜택이라 포인트 적립과 합치지 않고 즉시할인 탭에 노출
  var NAV_TYPE_MAP = {
    "즉시할인":"즉시할인", "포인트 사용":"즉시할인",
    "결제일 할인":"결제일 할인", "청구할인":"결제일 할인",
    "포인트 적립":"포인트 적립",
    "무이자 할부":"장기무이자", "장기 무이자":"장기무이자"
  };
  // 노출 탭: 제작 UI에서 직접 고른 값(category에 탭명 저장)이 있으면 우선, 없으면(기존 "결제혜택"/"무이자" 데이터 포함) 혜택 배지 기준 자동 분류
  function navTabOf(card){
    if (NAV_TABS.indexOf(card.category) !== -1) return card.category;
    return navTabFromType(card);
  }
  function navTabFromType(card){
    var t = String(card.typeLabel||"").trim();
    if (NAV_TYPE_MAP[t]) return NAV_TYPE_MAP[t];
    var compact = t.replace(/\s+/g,"");
    if (/무이자/.test(compact)) return "장기무이자";
    if (/결제일|청구/.test(compact)) return "결제일 할인";
    if (/적립/.test(compact)) return "포인트 적립";
    if (card.category === "무이자") return "장기무이자"; // 혜택방식 값이 비정형이면 기존 카테고리로 보정
    return NAV_TABS[0];
  }
  function emptyNavOrder(){
    var o = {};
    NAV_TABS.forEach(function(tab){ o[tab] = []; });
    return o;
  }
  function normalizeNavOrder(raw){
    var result = emptyNavOrder();
    if (raw && typeof raw === "object" && !Array.isArray(raw)){
      NAV_TABS.forEach(function(tab){ if (Array.isArray(raw[tab])) result[tab] = raw[tab].slice(); });
    }
    return result;
  }
  // 상단 타이틀 — MO/PC 공통. 1행 메인 "결제 전에 꼭 확인하세요" + 2행 서브 "{작업월}월 결제 혜택"(activeMonth 기준 자동).
  // 저장된 settings.eyebrow/title 값은 건드리지 않고 화면 출력만 이 값을 사용
  var HEADER_SUB = "결제 전에 꼭 확인하세요";
  function headerTitleFor(month){ return Number((month||"2026-10").split("-")[1]||10)+"월 결제 혜택"; }
  var DETAIL_LABEL_DEFAULTS = { targetLabel:"대상", periodLabel:"기간", contentLabel:"내용" };

  function uid(p){ return (p||"c") + Math.random().toString(36).slice(2,9); }
  function esc(s){ return (s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }

  function chevSvg(cls, deg){
    return '<svg class="chev'+(cls?" "+cls:"")+'" viewBox="0 0 24 24" fill="none" style="transform:rotate('+(deg||0)+'deg)"><path d="M9 6l6 6-6 6" stroke="#5e5e5e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }

  function blankVariant(){
    return {
      id: uid("v"), kind:"normal",
      badge:"첫 결제 혜택",
      target:"", periodStart:"2026-10-01", periodEnd:"2026-10-31",
      contentRaw:"7만원 이상 | 4,000원",
      notesRaw:"기간 내 즉시할인 1인 1회\n선착순 소진 시 조기 종료",
      notesCollapsed:false,
      linkUrl:"", linkLabel:"이벤트 페이지 바로가기"
    };
  }
  function blankDetail(){
    return { typeLabel:"즉시할인", target:"", period:"2026.10.01 - 2026.10.31", contentLines:[""], extraRows:[], notes:["기간 내 1인 1회"], notesCollapsed:false, extraNotesSections:[],
      targetLabel:DETAIL_LABEL_DEFAULTS.targetLabel, periodLabel:DETAIL_LABEL_DEFAULTS.periodLabel, contentLabel:DETAIL_LABEL_DEFAULTS.contentLabel };
  }
  // 프로모션 섹션(로고+프로모션 명+프로모션 내용, 프로모션당 1개) 자동값 = 혜택배너의 프로모션 명/내용.
  // 사용자가 직접 수정하면 해당 필드의 ...Auto가 false로 전환되어 이후 혜택배너 값이 바뀌어도 유지됨.
  function syncPromoSection(card){
    if (card.promoSectionBrandAuto !== false) card.promoSectionBrand = card.brand;
    if (card.promoSectionTitleAuto !== false) card.promoSectionTitle = card.cardLabel || "";
    if (card.promoSectionContentAuto !== false) card.promoSectionContent = card.headline || "";
  }

  function blankCard(){
    var card = {
      id: uid(), category: DEFAULT_CATEGORY, brand:"kakaopay", customLabel:"", customMark:"", customBg:"#9a978d", customFg:"#ffffff",
      cardLabel:"카카오페이머니", typeLabel:"즉시할인",
      headline:"4,000원 즉시할인",
      periodStart:"2026-10-01", periodEnd:"2026-10-31",
      landingUrl:"",
      variants:[ blankVariant() ], details:[blankDetail()],
      extraNotesSections:[],
      guideText:"", guideBtnLabel:"", guideBtnUrl:"",
      promoSectionTitle:"", promoSectionTitleAuto:true,
      promoSectionContent:"", promoSectionContentAuto:true,
      promoSectionBrand:"kakaopay", promoSectionBrandAuto:true,
      done:false
    };
    syncPromoSection(card);
    return card;
  }
  // ---------- 외부 딥링크 앵커(anchorId) ----------
  // 프로모션당 1회 생성해 card.anchorId에 저장(이후 카드명/프로모션명이 바뀌어도 유지). 값이 없거나 형식이 깨졌거나
  // 같은 작업월 안에서 중복될 때만 브랜드/카드 정보 기준으로 다시 만든다. 출력 상세영역 최상단 id로 쓰임(이슈페이지URL#anchorId)
  var ANCHOR_BRAND_SLUG = {
    wconcept_samsung:"wconcept-samsung", samsung_link:"samsung-link", samsung:"samsung", tosspay:"tosspay",
    naverpay:"naverpay", kb:"kbcard", kbpay:"kbpay", hyundai:"hyundai", kakaopay:"kakaopay", woori:"woori", hana:"hana", shinhan:"shinhan", shinhan_sol:"shinhan-sol"
  };
  // 직접입력(custom) 브랜드: 카드사명에 포함된 키워드로 추정, 없으면 영문/숫자만 slug로 변환
  var ANCHOR_KEYWORDS = [
    [/카카오\s*페이|kakao/i,"kakaopay"], [/네이버\s*페이|naver/i,"naverpay"], [/토스|toss/i,"tosspay"], [/페이코|payco/i,"payco"],
    [/애플\s*페이|apple/i,"applepay"], [/삼성|samsung/i,"samsung"], [/현대|hyundai/i,"hyundai"], [/국민|kb/i,"kbcard"],
    [/신한|shinhan/i,"shinhan"], [/롯데|lotte/i,"lotte"], [/비씨|bc카드/i,"bccard"], [/우리|woori/i,"woori"],
    [/하나|hana/i,"hana"], [/농협|nh/i,"nhcard"], [/씨티|citi/i,"citi"]
  ];
  function isValidAnchorId(v){ return typeof v === "string" && /^[a-z0-9][a-z0-9-]{0,63}$/.test(v) && v.indexOf("wc-") !== 0; }
  function anchorBaseFor(card){
    var text = [card.cardLabel, card.promoSectionTitle, card.typeLabel, card.headline, card.customLabel].join(" ");
    var base = ANCHOR_BRAND_SLUG[card.brand];
    if (!base){
      var label = String(card.customLabel || card.cardLabel || "");
      var hit = ANCHOR_KEYWORDS.filter(function(k){ return k[0].test(label); })[0];
      base = hit ? hit[1] : label.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
    }
    if (/m\s*포인트|mpoint/i.test(text) && base.indexOf("mpoint") === -1) base += "-mpoint";
    else if (/무이자/.test(text) || navTabOf(card) === "장기무이자") base += "-installment";
    base = base.slice(0, 50).replace(/-+$/,"");
    return isValidAnchorId(base) ? base : "promo";
  }
  function uniqueAnchorId(base, used){
    var id = base, n = 2;
    while (used[id]) id = base + "-" + (n++);
    return id;
  }
  // 새 프로모션 기본 브랜드(blankCard). 이 브랜드 그대로·완료 전·앵커 없음 = 사용자가 아직 브랜드를 고르지 않은 상태로 보고 앵커 생성 보류
  // (추가 직후 기본값으로 "kakaopay"가 먼저 잡혀, 나중에 브랜드를 바꿔도 다른 카드사에 kakaopay 앵커가 남던 문제 방지)
  var DEFAULT_BRAND = "kakaopay";
  function anchorDeferred(c){
    return c.brand === DEFAULT_BRAND && !c.done && !isValidAnchorId(c.anchorId);
  }
  // 현재 작업월 cards 전체 기준: 기존 anchorId는 그대로 두고, 없거나/형식 오류/중복(뒤쪽 카드)만 새로 생성
  // forceCard: 보류 규칙과 관계없이 지금 생성할 카드(브랜드를 직접 고른 경우 / 제작 완료 시)
  function ensureAnchorIds(forceCard){
    var used = {}, keep = [];
    // 1차: 이미 저장된 유효 anchorId 먼저 확보(새로 만드는 값이 기존 링크를 뺏지 않도록)
    cards.forEach(function(c){
      if (c && typeof c === "object" && isValidAnchorId(c.anchorId) && !used[c.anchorId]){ used[c.anchorId] = true; keep.push(c); }
    });
    // 2차: 없거나/형식 오류/중복인 카드만 생성
    cards.forEach(function(c){
      if (!c || typeof c !== "object" || keep.indexOf(c) !== -1) return;
      if (c !== forceCard && anchorDeferred(c)){ delete c.anchorId; return; } // 브랜드 선택 전: 생성 보류
      try{ c.anchorId = uniqueAnchorId(anchorBaseFor(c), used); }catch(e){ c.anchorId = uniqueAnchorId("promo", used); }
      used[c.anchorId] = true;
    });
  }
  function anchorLinkFor(card){
    var base = String(window.location.href || "").split("#")[0];
    return base + "#" + card.anchorId;
  }
  function blankExtraNotesSection(){
    return { id: uid("ens"), title:"", contentRaw:"" };
  }

  function normalizeExtraNotesSection(sec){
    sec = sec && typeof sec === "object" ? sec : {};
    if (typeof sec.id !== "string" || !sec.id) sec.id = uid("ens");
    if (typeof sec.title !== "string") sec.title = "";
    if (typeof sec.contentRaw !== "string") sec.contentRaw = "";
    return sec;
  }
  function normalizeCard(card){
    if (CATEGORIES.indexOf(card.category) === -1 && NAV_TABS.indexOf(card.category) === -1) card.category = inferCategory(card);
    if (!Array.isArray(card.details)) card.details = [card.detail || blankDetail()];
    card.details = card.details.map(function(detail){
      detail = detail || blankDetail();
      if (!detail.typeLabel) detail.typeLabel = card.typeLabel || "즉시할인";
      if (!Array.isArray(detail.notes)) detail.notes = [];
      if (typeof detail.notesCollapsed !== "boolean") detail.notesCollapsed = false;
      if (!detail.targetLabel) detail.targetLabel = DETAIL_LABEL_DEFAULTS.targetLabel;
      if (!detail.periodLabel) detail.periodLabel = DETAIL_LABEL_DEFAULTS.periodLabel;
      if (!detail.contentLabel) detail.contentLabel = DETAIL_LABEL_DEFAULTS.contentLabel;
      // 기존 단일 content 문자열을 유실 없이 첫 번째 줄로 마이그레이션
      if (!Array.isArray(detail.contentLines)){
        detail.contentLines = (typeof detail.content === "string" && detail.content) ? [detail.content] : [""];
      }
      delete detail.content;
      // 자유 항목 행(라벨 | 내용) — 기본 대상/기간/내용 3행 외 추가 행
      if (!Array.isArray(detail.extraRows)) detail.extraRows = [];
      detail.extraRows = detail.extraRows.map(function(r){ r = r || {}; return { label: typeof r.label === "string" ? r.label : "", value: typeof r.value === "string" ? r.value : "" }; });
      // 섹션명은 프로모션 섹션(카드 레벨)으로 분리됨 — 기존 값은 유실 없이 그대로 두되 더 이상 사용하지 않음
      // 랜딩 CTA(선택): 필드가 없으면 CTA 없음. 있을 때만 문자열로 정리
      if ("ctaLabel" in detail || "ctaUrl" in detail){
        detail.ctaLabel = typeof detail.ctaLabel === "string" ? detail.ctaLabel : "";
        detail.ctaUrl = typeof detail.ctaUrl === "string" ? detail.ctaUrl : "";
      }
      // 상세내용별 추가 유의사항(details[n].extraNotesSections) — 섹션 구조는 기존 카드 단위와 동일
      detail.extraNotesSections = (Array.isArray(detail.extraNotesSections) ? detail.extraNotesSections : []).map(normalizeExtraNotesSection);
      return detail;
    });
    if (!card.details.length) card.details.push(blankDetail());
    if (typeof card.promoSectionBrandAuto !== "boolean") card.promoSectionBrandAuto = true;
    if (typeof card.promoSectionBrand !== "string") card.promoSectionBrand = card.brand || "";
    if (typeof card.promoSectionTitleAuto !== "boolean") card.promoSectionTitleAuto = true;
    if (typeof card.promoSectionContentAuto !== "boolean") card.promoSectionContentAuto = true;
    if (typeof card.promoSectionTitle !== "string") card.promoSectionTitle = "";
    if (typeof card.promoSectionContent !== "string") card.promoSectionContent = "";
    syncPromoSection(card);
    if (typeof card.done !== "boolean") card.done = false;
    if (typeof card.landingUrl !== "string") card.landingUrl = "";
    if (typeof card.guideText !== "string") card.guideText = "";
    if (typeof card.guideBtnLabel !== "string") card.guideBtnLabel = "";
    if (typeof card.guideBtnUrl !== "string") card.guideBtnUrl = "";
    // 기존 단일 extraNotesRaw(textarea 1개) 데이터를 유실 없이 첫 번째 섹션으로 마이그레이션.
    // 제목은 임의로 만들지 않고 빈 값으로 둔다(내용만 그대로 이전).
    if (!Array.isArray(card.extraNotesSections)){
      card.extraNotesSections = [];
      if (typeof card.extraNotesRaw === "string" && card.extraNotesRaw.trim()){
        card.extraNotesSections.push({ id: uid("ens"), title:"", contentRaw: card.extraNotesRaw });
      }
    }
    // 카드 단위 card.extraNotesSections = 프로모션 공통 유의사항(상세영역 맨 마지막, 항상 펼침). 기존 데이터는 그대로 공통 유의사항으로 사용
    card.extraNotesSections = card.extraNotesSections.map(normalizeExtraNotesSection);
    delete card.extraNotesRaw;
    delete card.detail;
    return card;
  }

  var cards = [];
  var assemblyOrder = emptyAssemblyOrder();
  var navOrder = emptyNavOrder(); // 메인 네비 탭별 조립 순서(기존 assemblyOrder는 그대로 보존)
  var activeId = null;
  var settings = { eyebrow:HEADER_SUB, title:headerTitleFor("2026-10"), imageBasePath:"", extraNotesRaw:"" };
  var DEFAULT_MONTH = "2026-10";
  var activeMonth = DEFAULT_MONTH;
  var workMonthInput = document.getElementById("workMonthInput");
  var saveStatusEl = document.getElementById("saveStatus");

  function defaultSettings(month){
    return { eyebrow:HEADER_SUB, title:headerTitleFor(month), imageBasePath:"", extraNotesRaw:"" };
  }
  var STORAGE_KEY = "wc-banner-monthly-v1";
  var saveBlocked = false;   // 저장 데이터를 읽지 못한 경우 기존 데이터를 덮어쓰지 않도록 저장 중지
  var storageReady = false;  // 초기 복원이 끝난 뒤에만 pagehide 저장 실행
  function setSaveStatus(ok, msg){
    saveStatusEl.textContent = msg || "자동 저장됨";
    saveStatusEl.style.color = ok === false ? "#e2342a" : "";
  }
  function readWorkspaces(){
    var raw = null;
    try{ raw = localStorage.getItem(STORAGE_KEY); }catch(e){ return { ok:false, raw:null, data:null }; }
    if (!raw) return { ok:true, raw:null, data:null };
    try{
      var data = JSON.parse(raw);
      if (data && typeof data === "object" && !Array.isArray(data)) return { ok:true, raw:raw, data:data };
    }catch(e){}
    return { ok:false, raw:raw, data:null };
  }
  function saveWorkspace(){
    try{ ensureAnchorIds(); }catch(e){} // anchorId가 없는 기존/신규 카드만 저장 직전에 채움(다른 필드는 건드리지 않음)
    if (saveBlocked){ setSaveStatus(false, "복원 오류 · 기존 데이터 보호를 위해 저장 중지"); return; }
    try{
      var r = readWorkspaces();
      if (!r.ok){ setSaveStatus(false, "저장 실패 · 저장 데이터를 읽을 수 없음"); return; }
      var workspaces = r.data || {};
      workspaces[activeMonth] = { cards:cards, settings:settings, assemblyOrder:assemblyOrder, navOrder:navOrder };
      var json = JSON.stringify(workspaces);
      localStorage.setItem(STORAGE_KEY, json);
      localStorage.setItem("wc-banner-active-month", activeMonth);
      // 실제로 저장됐는지 다시 읽어 확인한 뒤에만 "자동 저장됨" 표시
      if (localStorage.getItem(STORAGE_KEY) !== json) throw new Error("verify failed");
      setSaveStatus(true);
      onWorkspaceSaved(); // 작업 파일과 달라졌는지 표시 갱신
    }catch(e){
      setSaveStatus(false, "저장 실패 · 브라우저 저장소를 확인해주세요");
    }
  }
  function pickMonth(workspaces, preferred){
    function hasCards(m){ return workspaces[m] && workspaces[m].cards && workspaces[m].cards.length; }
    if (hasCards(preferred)) return preferred;
    var months = Object.keys(workspaces).filter(hasCards).sort().reverse();
    return months.length ? months[0] : preferred;
  }
  // 2026-12 데이터 정정: 기본 브랜드(카카오페이) 앵커가 남아 카드사와 어긋난 4건. brand + 잘못된 앵커 값이 모두 일치할 때만 바꿈
  var ANCHOR_FIXES = {
    "2026-12": [
      { brand:"hyundai",     from:"kakaopay",   to:"hyundai-mpoint" },
      { brand:"kakaopay",    from:"kakaopay-2", to:"kakaopay" },
      { brand:"tosspay",     from:"kakaopay-3", to:"tosspay" },
      { brand:"shinhan_sol", from:"shinhan",    to:"shinhan-sol" }
    ]
  };
  function applyAnchorFixes(month, list){
    var rules = ANCHOR_FIXES[month];
    if (!rules || !Array.isArray(list)) return 0;
    var targets = [];
    rules.forEach(function(rule){
      list.forEach(function(c){
        if (c && c.brand === rule.brand && c.anchorId === rule.from && targets.every(function(t){ return t.card !== c; })) targets.push({ card:c, to:rule.to });
      });
    });
    if (!targets.length) return 0;
    var used = {};
    list.forEach(function(c){ if (c && isValidAnchorId(c.anchorId) && targets.every(function(t){ return t.card !== c; })) used[c.anchorId] = true; });
    targets.forEach(function(t){
      var before = t.card.anchorId;
      t.card.anchorId = uniqueAnchorId(t.to, used); // 다른 프로모션과 겹치면 ensureAnchorIds와 같은 규칙으로 -2, -3
      used[t.card.anchorId] = true;
      console.info("[anchor-fix] " + month + " " + (t.card.cardLabel || t.card.brand) + ": #" + before + " → #" + t.card.anchorId);
    });
    return targets.length;
  }
  function loadWorkspace(month){
    var r = readWorkspaces();
    var workspaces = r.data || {};
    var workspace = workspaces[month];
    if (workspace && workspace.cards && workspace.cards.length){
      cards = workspace.cards.map(function(card){
        try{ return normalizeCard(card); }catch(e){ return card; } // 정규화 실패 시에도 원본 카드는 버리지 않음
      });
      try{ applyAnchorFixes(month, cards); }catch(e){} // 아래 saveWorkspace()로 바로 저장
      settings = Object.assign(defaultSettings(month), workspace.settings||{});
      assemblyOrder = normalizeAssemblyOrder(workspace.assemblyOrder);
      navOrder = normalizeNavOrder(workspace.navOrder);
    }else{
      cards = [blankCard()];
      settings = defaultSettings(month);
      assemblyOrder = emptyAssemblyOrder();
      navOrder = emptyNavOrder();
    }
    activeId = cards[0].id;
    activeMonth = month;
    workMonthInput.value = activeMonth;
    saveWorkspace();
  }

  function load(){
    var savedMonth = null;
    try{ savedMonth = localStorage.getItem("wc-banner-active-month"); }catch(e){}
    savedMonth = savedMonth || DEFAULT_MONTH;
    var r = readWorkspaces();
    if (!r.ok){
      // 저장 데이터가 있는데 읽을 수 없는 경우: 원본을 백업하고, 빈 화면으로 덮어쓰지 않도록 저장 중지
      if (r.raw){
        try{ localStorage.setItem(STORAGE_KEY + "-corrupt-backup", r.raw); }catch(e){}
        saveBlocked = true;
      }
      cards = [blankCard()]; settings = defaultSettings(savedMonth); assemblyOrder = emptyAssemblyOrder(); navOrder = emptyNavOrder();
      activeMonth = savedMonth; activeId = cards[0].id; workMonthInput.value = activeMonth;
      saveWorkspace();
      return;
    }
    if (r.data && Object.keys(r.data).length){
      try{ localStorage.setItem(STORAGE_KEY + "-backup", r.raw); }catch(e){} // 마지막 정상 데이터 백업
      loadWorkspace(pickMonth(r.data, savedMonth));
      return;
    }
    try{
      var savedSettings = JSON.parse(localStorage.getItem("wc-banner-settings")||"null");
      var saved = JSON.parse(localStorage.getItem("wc-banner-cards-v2")||"null");
      if (savedSettings) settings = Object.assign(defaultSettings(savedMonth), savedSettings);
      if (saved && saved.length) cards = saved.map(normalizeCard);
      else cards = [blankCard()];
    }catch(e){ cards = [blankCard()]; }
    activeMonth = savedMonth;
    activeId = cards[0].id;
    workMonthInput.value = activeMonth;
    saveWorkspace();
  }
  function persist(){
    saveWorkspace();
  }
  function persistSettings(){
    saveWorkspace();
  }

  var SERVER_IMAGE_BASE = "https://image.wconcept.co.kr/images/img/event/2026/card_promotion/";
  var SERVER_LOGO_BASE = SERVER_IMAGE_BASE + "logos";

  function activeCard(){ return cards.find(function(c){ return c.id===activeId; }); }
  // forExport=false(기본): 로컬 제작툴 미리보기용, 항상 assets/ 경로를 씀
  // forExport=true: 생성 HTML(복사/다운로드)용, 서버 경로(또는 사용자가 입력한 경로)를 씀
  function logoSrcFor(logoKey, forExport){
    if (!forExport) return "assets/logos/" + logoKey + ".png";
    return SERVER_LOGO_BASE + "/" + logoKey + ".png";
  }
  function brandOf(card, forExport){
    if (card.brand === "custom") return { label:card.customLabel||"카드사", mark:card.customMark||"?", bg:card.customBg, fg:card.customFg };
    var b = BRANDS[card.brand];
    return { label:b.label, logoSrc: logoSrcFor(b.logo, forExport) };
  }
  function brandLogoMarkup(key, customLabel, customMark, customBg, customFg){
    if (key === "custom") return '<span class="brand-logo brand-logo-mark" style="background:'+(customBg||"#9a978d")+';color:'+(customFg||"#fff")+'">'+esc(customMark||"?")+'</span>';
    var brand = BRANDS[key];
    return '<span class="brand-logo"><img src="'+logoSrcFor(brand.logo)+'" alt=""></span>';
  }
  // 줄 앞에 이미 붙은 대표 bullet 문자(•, ·)와 뒤따르는 공백은 제거해서 렌더링 시 bullet이 중복되지 않게 함
  function parseExtraNotes(raw){
    return (raw||"").split("\n").map(noteLineTrim).filter(function(l){ return !noteLineIsEmpty(l); });
  }
  // 유의사항 한 줄 저장용 정리: 앞뒤 공백 제거. 단, 줄 시작 띄어쓰기 2칸(들여쓰기) 줄은 앞 공백을 그대로 유지(구분점 없이 윗줄 텍스트와 정렬 표시)
  var NOTE_INDENT_RE = /^(?:[  ]{2}|\t|　)/;
  function noteLineTrim(l){
    l = String(l||"");
    return NOTE_INDENT_RE.test(l) && l.trim() ? l.replace(/\s+$/, "") : l.trim();
  }
  // 유의사항 렌더 정규화: 기존 bullet 제거 후 시스템 bullet(li) 1개, 번호/기호 시작 줄은 상위 항목의 하위 설명(들여쓰기)으로 출력
  var NOTE_BULLET_RE = /^(?:[•·ㆍ●○◦▪▫■□‣∙]|[-–—]\s)\s*/;
  // 하위 항목(일반 bullet 없이 바로 위 항목 아래 들여쓰기): 원형/괄호/점 번호(①~㊿, ⑴~⒇, ⒈~⒛, ❶~❿, ➀~➓), "1. "/"(1) ", "가. "/"가) "
  var NOTE_SUB_RE = /^(?:[①-⑳㉑-㉟㊱-㊿⑴-⒇⒈-⒛❶-❿➀-➓]|\(?\d{1,2}[.)]\s|[가-하][.)]\s)/;
  // 하이픈/ㄴ 하위 항목: 줄 시작 "-" 또는 "ㄴ" → 바로 위 항목의 하위 설명, 시스템 구분점 없이 시작 문자(-/ㄴ)를 그대로 표시(.note-sub-mark)
  var NOTE_DASH_SUB_RE = /^[-ㄴ]/;
  // 내용이 없는 유의사항 줄(빈 줄, bullet 문자만, **·{{red:·}} 기호만 남은 줄) 판정 — notesListHtml의 출력 생략 조건과 동일.
  // 저장 시 이런 줄은 항목에서 완전히 제거해서 아래 항목이 앞으로 당겨지게 함(원본 입력 = 출력)
  function noteLineIsEmpty(raw){
    var t = String(raw||"").trim();
    if (!t) return true;
    var prev, lead = /^(?:\*\*|\{\{red:)*/.exec(t)[0];
    t = t.slice(lead.length).replace(/^[\s ]+/, "");
    if (NOTE_DASH_SUB_RE.test(t)) t = t.slice(1);
    else { do { prev = t; t = t.replace(NOTE_BULLET_RE, ""); } while (t !== prev); if (t.charAt(0) === "※") t = t.slice(1); }
    t = t.replace(/\*|\{\{red:|\}\}/g, "").trim();
    return !t || /^[-–—ㄴ※]$/.test(t); // 시작 기호(-/ㄴ/※)만 남은 줄도 빈 항목
  }
  // 줄 종류(시스템 구분점은 일반 항목에만 1개):
  // 일반 줄 → li 구분점 / 입력 구분점(• · 등) → 제거 후 li 구분점 1개 / 띄어쓰기 2칸 시작 → 구분점 없이 윗줄 텍스트와 정렬
  // "-"/"ㄴ" 시작 → 구분점 없이 시작 문자 그대로(하위 들여쓰기) / "※" 시작 → 구분점 자리에 ※ 표시 / ①·1.·가. → 기존 하위 항목
  function notesListHtml(items, cls){
    var groups = [];
    function lastGroup(){ if (!groups.length) groups.push({ main:"", subs:[] }); return groups[groups.length-1]; }
    (items||[]).forEach(function(raw){
      if (noteLineIsEmpty(raw)) return;
      var indent = NOTE_INDENT_RE.test(String(raw||""));
      var t = String(raw||"").trim();
      var prev, lead = /^(?:\*\*|\{\{red:)*/.exec(t)[0]; // 줄 앞 **(Bold)·{{red:(빨강) 시작 기호는 bullet/번호 판정에서 제외하고 그대로 유지
      t = t.slice(lead.length).replace(/^[\s ]+/, "");
      if (indent){ lastGroup().subs.push({ text:lead+t, plain:true }); return; } // 들여쓰기 줄: 텍스트 그대로
      if (NOTE_DASH_SUB_RE.test(t)){ // 일반 bullet 제거 전에 판정("· - "처럼 bullet 뒤의 하이픈은 기존대로 bullet 정리)
        lastGroup().subs.push({ mark:t.charAt(0), text:lead+t.slice(1).replace(/^[\s ]+/, "") });
        return;
      }
      do { prev = t; t = t.replace(NOTE_BULLET_RE, ""); } while (t !== prev); // 앞의 일반 bullet 문자 제거(• · 등)
      if (t.charAt(0) === "※"){ groups.push({ main:lead+t.slice(1).replace(/^[\s ]+/, ""), ref:true, subs:[] }); return; }
      // 하위 번호 줄: bullet 문자가 앞에 붙어 있어도(예: "· ① ...") 감지, 번호 문자는 원본 그대로 표시
      if (NOTE_SUB_RE.test(t)){ lastGroup().subs.push({ text:lead+t }); return; }
      groups.push({ main:lead+t, subs:[] });
    });
    if (!groups.length) return "";
    var bst = { open:false }; // 여러 줄 ** 상태(원래 줄 순서 = main → subs 순서)
    return '<ul class="'+cls+'">'+groups.map(function(g){
      var mainHtml = g.ref ? '<span class="note-ref-mark">※</span>'+boldText(g.main, bst) : g.main ? boldText(g.main, bst) : '';
      var subs = g.subs.map(function(x){
        if (x.mark) return '<div class="note-sub note-sub-dash"><span class="note-sub-mark">'+esc(x.mark)+'</span><span>'+boldText(x.text, bst)+'</span></div>';
        return '<div class="note-sub'+(x.plain ? ' note-sub-plain' : '')+'">'+boldText(x.text, bst)+'</div>';
      }).join("");
      var liCls = g.ref ? "note-nobullet note-ref" : g.main ? "" : "note-nobullet";
      return '<li'+(liCls ? ' class="'+liCls+'"' : '')+'>'+mainHtml+subs+'</li>';
    }).join("")+'</ul>';
  }
  // 간단 Bold 서식: 저장 텍스트 안의 **선택구간**을 이스케이프 후 <strong>으로 변환해서 출력.
  // 사용자가 직접 마크다운을 타이핑하는 방식이 아니라, B 버튼(toggleBoldSelection)이 선택 영역에 자동으로 **를 붙였다 뗐다 함.
  function escBr(raw){ return esc(raw||"").replace(/\r?\n/g,"<br>"); }
  function escAttr(s){ return esc(s).replace(/"/g,"&quot;"); }
  // 줄(li/하위항목) 단위로만 변환 — 여러 줄에 걸친 **는 하나의 strong으로 묶지 않음. **는 어떤 경우에도 화면에 남기지 않음
  // st({open}): 같은 목록 안에서 이전 줄의 닫히지 않은 ** 상태. 열린 줄은 그 줄 끝까지만 strong, 다음 줄의 첫 **는 닫는 기호로 보고 제거
  // 빨강 강조: {{red:문구}} → <span class="wc-red">. Bold와 함께 쓸 땐 {{red:**문구**}}(빨강이 바깥) 형태로 저장(R/B 버튼이 이 순서로 맞춤).
  // 텍스트 조각마다 span/strong을 따로 감싸므로 기호 순서가 엇갈려도 태그가 꼬이지 않음. 닫히지 않은 {{red:는 줄 끝까지만 적용, 기호는 출력에 남기지 않음
  function boldText(raw, st){
    var parts = String(raw||"").replace(/\\~/g, "~").split("**"); // 엑셀 복사로 들어온 \~는 표시할 때만 ~로
    var rs = { red:false };
    if (parts.length === 1) return redText(parts[0], false, rs);
    var last = parts.length - 1;
    var closing = !!(st && st.open) && last % 2 === 1; // **가 홀수 개인 줄만 이전 줄의 닫는 기호로 봄(짝이 맞는 줄은 그 줄 안에서만 변환)
    var html = redText(parts[0], false, rs), bold = !closing;
    for (var i = 1; i <= last; i++){
      var seg = parts[i];
      if (seg) html += redText(seg, bold, rs); // 마지막 구간이 bold면 = 닫히지 않은 ** → 줄 끝까지만 strong
      if (i < last) bold = !bold;
    }
    if (st && (last % 2 === 1 || !st.open)) st.open = bold && !!parts[last];
    return html;
  }
  // seg 안의 {{red: / }} 기호를 처리하며 조각별로 이스케이프 후 감싸기. rs.red = 줄 안에서 이어지는 빨강 상태
  function redText(seg, bold, rs){
    var html = "", re = /\{\{red:|\}\}/g, pos = 0, m;
    function emit(t){
      if (!t) return;
      var h = esc(t);
      if (bold) h = "<strong>"+h+"</strong>";
      if (rs.red) h = '<span class="wc-red">'+h+"</span>";
      html += h;
    }
    while ((m = re.exec(seg))){
      if (m[0] === "}}" && !rs.red) continue; // 열린 빨강이 없으면 일반 텍스트
      emit(seg.slice(pos, m.index));
      rs.red = m[0] !== "}}";
      pos = re.lastIndex;
    }
    emit(seg.slice(pos));
    return html;
  }
  // "내용" 줄 단위 입력값(detail.contentLines[])을 순서대로 줄바꿈해서 출력
  function joinContentLines(detail){
    return (detail.contentLines||[]).map(function(l){ return esc(l||""); }).join("<br>");
  }
  function toggleBoldSelection(textarea){
    var start = textarea.selectionStart, end = textarea.selectionEnd;
    if (start == null || end == null || start === end) return;
    var value = textarea.value;
    var before = value.slice(0, start);
    var selected = value.slice(start, end);
    var after = value.slice(end);
    var newSelected, newStart, newEnd;
    if (selected.length >= 4 && selected.slice(0,2) === "**" && selected.slice(-2) === "**"){
      newSelected = selected.slice(2, -2);
      newStart = start; newEnd = start + newSelected.length;
    }else if (before.slice(-2) === "**" && after.slice(0,2) === "**"){
      before = before.slice(0, -2); after = after.slice(2);
      newSelected = selected;
      newStart = before.length; newEnd = newStart + newSelected.length;
    }else if (/^\{\{red:[\s\S]+\}\}$/.test(selected)){
      newSelected = "{{red:**" + selected.slice(6, -2) + "**}}"; // 빨강 전체 선택 → 빨강 안쪽에 Bold(중첩 순서 통일)
      newStart = start; newEnd = start + newSelected.length;
    }else{
      newSelected = "**" + selected + "**";
      newStart = start; newEnd = start + newSelected.length;
    }
    textarea.value = before + newSelected + after;
    textarea.focus();
    textarea.setSelectionRange(newStart, newEnd);
    textarea.dispatchEvent(new Event("input", { bubbles:true }));
  }
  // R 버튼: 선택 영역을 {{red:…}}로 감싸거나(이미 감싸져 있으면) 해제. Bold 안쪽을 선택해도 {{red:**…**}} 순서로 저장
  function toggleRedSelection(textarea){
    var start = textarea.selectionStart, end = textarea.selectionEnd;
    if (start == null || end == null || start === end) return;
    var value = textarea.value;
    var before = value.slice(0, start);
    var selected = value.slice(start, end);
    var after = value.slice(end);
    var newSelected, newStart, newEnd;
    if (/^\{\{red:[\s\S]*\}\}$/.test(selected)){
      newSelected = selected.slice(6, -2);
      newStart = start; newEnd = start + newSelected.length;
    }else if (before.slice(-6) === "{{red:" && after.slice(0,2) === "}}"){
      before = before.slice(0, -6); after = after.slice(2);
      newSelected = selected;
      newStart = before.length; newEnd = newStart + newSelected.length;
    }else if (before.slice(-8) === "{{red:**" && after.slice(0,4) === "**}}"){
      before = before.slice(0, -8); after = after.slice(4);
      newSelected = "**" + selected + "**";
      newStart = before.length + 2; newEnd = newStart + selected.length;
    }else{
      if (before.slice(-2) === "**" && after.slice(0,2) === "**"){ // Bold 안쪽 선택 → Bold 바깥을 빨강으로
        before = before.slice(0, -2); after = after.slice(2);
        selected = "**" + selected + "**";
      }
      newSelected = "{{red:" + selected + "}}";
      newStart = before.length + 6; newEnd = newStart + selected.length; // 안쪽 문구를 선택 상태로 → 이어서 B를 눌러도 {{red:**…**}}
    }
    textarea.value = before + newSelected + after;
    textarea.focus();
    textarea.setSelectionRange(newStart, newEnd);
    textarea.dispatchEvent(new Event("input", { bubbles:true }));
  }

  // ---------- rendering: card list ----------




  // ---------- nav / tabs ----------



  // ---------- rendering: form ----------


  // ---------- 통합 미리보기(우측 sticky) ----------
  // 좌측 입력 카드의 data-preview-key(banner / promo / detail:N / guide / extra:N)와
  // 우측 data-preview-panel을 매칭해 현재 편집 중인 영역의 미리보기만 표시(렌더링은 기존 함수 그대로 사용)


  // ---------- 상세내용 / 추가 유의사항 아코디언(제작 화면 UI 전용 — 열림 상태는 저장하지 않음) ----------
  // 기본 모두 접힘, 한 번에 하나만 펼침. 접힘/펼침은 hidden 전환만 하므로 입력값·이벤트는 그대로 유지

  function extraRowsHtml(detail, kind){
    return (detail.extraRows||[]).filter(function(r){ return (r.label||"").trim() || (r.value||"").trim(); }).map(function(r){
      var v = esc(r.value||"").replace(/\n/g,"<br>");
      return kind === "wc"
        ? '<div class="frow"><span class="flabel">'+esc(r.label||"")+'</span><span class="fvalue">'+v+'</span></div>'
        : '<div class="detail-design-row"><b>'+esc(r.label||"")+'</b><span>'+v+'</span></div>';
    }).join("");
  }
  // 프로모션 섹션 로고 = 기본은 혜택배너 브랜드 자동 매칭(detail-logos/{brand}.svg), 수정 시 개별 브랜드
  function promoBrandKey(c){ return (c.promoSectionBrandAuto !== false ? c.brand : c.promoSectionBrand) || c.brand; }
  function promoBrandCard(c){ return Object.assign({}, c, { brand: promoBrandKey(c) }); }
  function brandPickerMarkup(c){
    var selected = BRANDS[c.brand] || BRANDS.custom;
    var selectedLogo = brandLogoMarkup(c.brand, c.customLabel, c.customMark, c.customBg, c.customFg);
    var options = Object.keys(BRANDS).map(function(k){
      return '<button type="button" class="brand-picker-option" data-brand-choice="'+k+'">'+
        brandLogoMarkup(k, c.customLabel, c.customMark, c.customBg, c.customFg)+
        '<span>'+esc(BRANDS[k].label)+'</span></button>';
    }).join("");
    return '<div class="brand-picker" data-brand-picker>'+
      '<button type="button" class="brand-picker-button" data-brand-toggle>'+selectedLogo+'<span>'+esc(selected.label)+'</span></button>'+
      '<div class="brand-picker-options" data-brand-options hidden>'+options+'</div>'+
      '</div>';
  }




  // 혜택배너 1행 좌측: 혜택배너 제작 로고 선택창과 동일한 로고(assets/logos, brandOf().logoSrc) + 카드사명(프로모션 명) 항상 함께 노출
  // 로고가 없으면(custom 등) 카드사명 텍스트만 표시. detail-logos는 상세/프로모션 섹션 전용
  function tileBrandMarkup(c, bm, forExport){
    var src = bm && bm.logoSrc;
    var logoHtml = src ? '<img class="logo" src="'+src+'" alt="'+esc(bm.label)+'">' : '';
    return logoHtml+'<span class="name">'+esc(c.cardLabel || bm.label || "")+'</span>';
  }
  function tileMarkup(c, bm, tabActive, forExport){
    // 혜택배너 클릭은 상세내용 전환(탭)만 하고 스크롤/앵커 이동은 하지 않음 — href를 두지 않아 페이지 위치가 그대로 유지됨.
    // "랜딩 URL" 입력값은 외부 랜딩 기능(추후 별도 버튼으로 추가 예정)을 위해 데이터만 보관하며 이 클릭 동작에는 관여하지 않음.
    var attrs = ' class="wc-tile" id="wc-tile-'+c.id+'" role="button" tabindex="0"';
    // 조립(탭 전환) 모드: tabActive가 boolean이면 탭 버튼으로 동작(active 카드 + 해당 상세 패널 표시)
    if (typeof tabActive === "boolean") attrs = ' class="wc-tile'+(tabActive ? ' is-active' : '')+'" id="wc-tile-'+c.id+'" data-wc-asm-tab="'+c.id+'" role="tab" tabindex="0" aria-selected="'+tabActive+'"';
    return (
      '<a'+attrs+'>'+
        // 1행: 로고 + 카드사명(프로모션 명) / 우측 화살표, 2행: 혜택 문구(headline).
        // 혜택 배지(typeLabel)는 상단 4탭 분류에만 쓰고 카드에는 출력하지 않음(데이터는 유지)
        '<div class="head">'+
          '<div class="brand">'+tileBrandMarkup(c, bm, forExport)+'</div>'+
          '<span class="goto">'+chevSvg("",0)+'</span>'+
        '</div>'+
        '<div class="headline">'+esc(c.headline)+'</div>'+
      '</a>'
    );
  }



  // 인트로 문구: 작업월 settings.introSubtitle / introTitle에 저장된 값 그대로 사용, 값이 없을 때만 기존 기본 문구
  function introSubtitleText(){ return settings && typeof settings.introSubtitle === "string" ? settings.introSubtitle : headerTitleFor(activeMonth); }
  function introTitleText(){ return settings && typeof settings.introTitle === "string" ? settings.introTitle : HEADER_SUB; }
  function gridHeaderMarkup(){
    return (
      // 화면 순서: 작은 보조(작업월 결제 혜택) → 큰 메인(결제 전에 꼭 확인하세요)
      '<div class="wc-subtitle">'+esc(introSubtitleText())+'</div>'+
      '<div class="wc-title">'+esc(introTitleText())+'</div>'
    );
  }
  // 프로모션별 안내 텍스트 + 랜딩 버튼(선택, 프로모션당 1개). 혜택배너 앵커 랜딩과는 별개.
  // 안내 텍스트/버튼 문구+URL 중 값이 있는 것만 출력, 모두 비면 출력 없음.
  function guideMarkup(c, forExport){
    var text = (c.guideText||"").trim();
    var label = (c.guideBtnLabel||"").trim();
    var url = (c.guideBtnUrl||"").trim();
    if (/^javascript:/i.test(url)) url = "";
    var hasBtn = !!(label && url);
    if (!text && !hasBtn) return "";
    return '<div class="wc-guide">'+
      (text ? '<div class="wc-guide-text">'+escBr(text)+'</div>' : '')+
      (hasBtn ? '<a class="wc-guide-btn" href="'+escAttr(url)+'"'+(forExport ? '' : ' target="_blank" rel="noopener"')+'>'+esc(label)+'</a>' : '')+
    '</div>';
  }
  // 상세내용(details[n])별 추가 유의사항 — 여러 섹션(제목+내용), 항상 전체 펼침(제목은 자동 Bold).
  function extraNotesSectionMarkup(section){
    var items = parseExtraNotes(section.contentRaw);
    var title = (section.title||"").trim();
    if (!title && !items.length) return "";
    var titleHtml = title ? '<div class="wc-extra-notes-title">'+boldText(title)+'</div>' : "";
    var listHtml = notesListHtml(items, "wc-extra-notes-list");
    return '<div class="wc-extra-notes-section">'+titleHtml+listHtml+'</div>';
  }
  // 상세내용별 추가 유의사항(details[n]): 기본 접힘 + [유의사항 더보기 +] / [접기 -] 토글(편집 화면은 igMarkExtraNotes에서 펼쳐 둠)
  function extraNotesMarkup(d){
    var sectionsHtml = (d.extraNotesSections||[]).map(extraNotesSectionMarkup).filter(Boolean).join("");
    if (!sectionsHtml) return "";
    return (
      '<div class="wc-extra-notes">'+
        '<div class="wc-extra-notes-body" hidden>'+sectionsHtml+'</div>'+
        '<button type="button" class="wc-extra-notes-toggle" data-wc-extra-toggle>유의사항 더보기 +</button>'+
      '</div>'
    );
  }
  // 프로모션 공통 유의사항(card.extraNotesSections): 상세영역 맨 마지막, 항상 펼침(토글 없음)
  function commonNotesMarkup(c){
    var sectionsHtml = (c.extraNotesSections||[]).map(extraNotesSectionMarkup).filter(Boolean).join("");
    if (!sectionsHtml) return "";
    return '<div class="wc-extra-notes wc-common-notes"><div class="wc-extra-notes-body">'+sectionsHtml+'</div></div>';
  }
  function hasDetailExtraNotes(list){
    return list.some(function(c){ return (c.details||[]).some(function(d){ return (d.extraNotesSections||[]).some(function(sec){ return (sec.title||"").trim() || parseExtraNotes(sec.contentRaw).length > 0; }); }); });
  }
  // 상세내용 랜딩 CTA URL: http(s) 절대경로 또는 "/"로 시작하는 사내 상대경로만 허용(javascript:, data:, //외부 등은 빈 값)
  function safeCtaUrl(url){
    var u = String(url||"").trim();
    if (/[\x00-\x1f\x7f]/.test(u)) return "";
    if (/^https?:\/\/[^\s\/]/i.test(u)) return u;
    if (/^\/(?!\/)/.test(u) && !/\\/.test(u)) return u;
    return "";
  }
  function hasDetailCta(detail){ return !!detail && ("ctaLabel" in detail || "ctaUrl" in detail); }
  // 버튼명 + 유효 URL이 모두 있을 때만 출력(없으면 영역 자체 미출력). 링크 정책은 랜딩 버튼(guideMarkup 출력)과 동일하게 같은 창 이동
  function detailCtaMarkup(detail){
    var label = String(detail.ctaLabel||"").trim(), url = safeCtaUrl(detail.ctaUrl);
    if (!label || !url) return "";
    return '<a class="detail-design-cta" href="'+escAttr(url)+'">'+esc(label)+'</a>';
  }
  // 상단 메인 네비(4탭) 마크업 — 제작 미리보기/조립 미리보기/생성 MO·PC HTML 공통
  // 네비 탭 노출 설정: 작업월 settings.navHiddenTabs(숨긴 탭 이름 배열)에만 저장 — 값이 없으면 4개 모두 노출(하위 호환).
  // 탭 표시 여부만 제어하며 카드의 category 값/프로모션 데이터는 건드리지 않음. 최소 1개는 항상 노출
  function visibleNavTabs(){
    var hidden = settings && Array.isArray(settings.navHiddenTabs) ? settings.navHiddenTabs : [];
    var tabs = NAV_TABS.filter(function(tab){ return hidden.indexOf(tab) === -1; });
    return tabs.length ? tabs : NAV_TABS.slice();
  }
  function navTabsMarkup(activeTab, sep, tabs){
    // outer(.wc-cat-tabs) = 전체 폭 검정 바, inner(.wc-cat-tabs-inner) = 바 전체 폭을 탭 수만큼 균등 분할(구분선은 CSS로, 별도 요소 없음)
    return '<div class="wc-cat-tabs"><div class="wc-cat-tabs-inner" role="tablist">'+(sep||"")+(tabs || NAV_TABS).map(function(tab){
      var on = tab === activeTab;
      return '<button type="button" class="wc-cat-tab'+(on?' is-active':'')+'" data-wc-cat-tab="'+esc(tab)+'" role="tab" aria-selected="'+(on?"true":"false")+'">'+esc(tab)+'</button>';
    }).join(sep||"")+(sep||"")+'</div></div>';
  }

  // ---------- preview ----------


  // ---------- 미리보기 배율(기본 75%, 원본보기 시 100%) — 실제 원본 디자인 값은 건드리지 않고 시각적으로만 축소 ----------

  // ---------- 페이지 조립 (완료된 프로모션 + 조립 전용 순서 + 전체 페이지 미리보기) ----------

  function assembledCards(category){
    var doneCards = cards.filter(function(c){ return c.done && c.category === category; });
    var byId = {};
    doneCards.forEach(function(c){ byId[c.id] = c; });
    var orderIds = assemblyOrder[category] || [];
    var ordered = orderIds.map(function(id){ return byId[id]; }).filter(Boolean);
    var orderedIds = ordered.map(function(c){ return c.id; });
    doneCards.forEach(function(c){ if (orderedIds.indexOf(c.id) === -1) ordered.push(c); });
    return ordered;
  }
  // 메인 네비 탭별 조립 목록 — 기존 카테고리별 순서를 기본으로, 탭 안에서 다시 정렬한 순서(navOrder)가 있으면 우선
  function assembledNavCards(tab){
    var base = [];
    CATEGORIES.forEach(function(cat){ base = base.concat(assembledCards(cat)); });
    // category 값이 CATEGORIES 밖인 완료 카드도 누락되지 않게 포함
    cards.forEach(function(c){ if (c.done && base.indexOf(c) === -1) base.push(c); });
    var list = base.filter(function(c){ return navTabOf(c) === tab; });
    var orderIds = navOrder[tab] || [];
    var ordered = orderIds.map(function(id){ return list.filter(function(c){ return c.id === id; })[0]; }).filter(Boolean);
    list.forEach(function(c){ if (ordered.indexOf(c) === -1) ordered.push(c); });
    return ordered;
  }

  // 페이지 조립 탭 전환(미리보기/생성 HTML 공통 마크업): 혜택배너=탭, 프로모션 패널은 선택된 1개만 표시
 // 상단 메인 네비 탭(즉시할인/결제일 할인/포인트 적립/장기무이자) — 하위 혜택배너 탭과 독립적으로 관리


  // ---------- HTML 코드 (페이지 조립 결과 → 어드민 붙여넣기용 코드) ----------
  // tabCount: 실제 출력되는 네비 탭 수(빈 카테고리 제외). 생략 시(작성 화면 미리보기) 노출 설정 탭 수
  function assembleGridStyleBlock(scopeId, columns, width, gap, mode, tabCount){
    var navCols = tabCount || visibleNavTabs().length;
    // MO는 호스트 페이지의 반응형 CSS(예: 공용 .wc-grid/그리드 유틸리티, 모바일 퍼스트 리셋)가
    // 끼어들어 2열이 1열로 무너지는 걸 막기 위해 핵심 레이아웃 속성에만 !important를 덧붙인다.
    // PC는 대상이 아니므로 mode!=="pc"일 때만 적용하고, PC 쪽 출력 문자열은 기존과 완전히 동일하게 유지.
    var isMo = mode !== "pc";
    var imp = isMo ? " !important" : "";
    // MO 좌우 기준선 40px(실기기 375 기준 20px) → 그리드 폭 670px = 327px×2 + gap 16px. PC는 기존 340px 유지
    var tileW = isMo ? 327 : 340;
    var tileFlexGuard = isMo ? "flex:0 0 "+tileW+"px!important;" : "";
    // 메인 네비 폭 = 혜택배너 그리드 폭. MO: 340px 2열 그대로, PC: 콘텐츠 wrapper(좌우 20px 제외) 전체 폭
    var navWidth = isMo ? columns * 340 + (columns - 1) * gap : width - 40;
    var font = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
    // PC 전용: 혜택배너 grid wrapper는 네비(전체 폭)와 분리해 max-width 860px로 좁혀 중앙정렬, 4열 균등(8개면 4+4)
    // + compact "2차 navigation tile" 크기(MO는 기존 크기 유지)
    var pcTileCss = isMo ? "" : (
      '#'+scopeId+' .wc-grid{grid-template-columns:repeat(4,minmax(0,1fr));width:100%;max-width:860px;margin-left:auto;margin-right:auto;}\n'+
      '#'+scopeId+' .wc-tile{width:auto;min-width:0;min-height:76px;padding:11px 15px;}\n'+
      '#'+scopeId+' .wc-tile .head{gap:8px;height:24px;}\n'+
      '#'+scopeId+' .wc-tile .logo{height:20px;}\n'+
      '#'+scopeId+' .wc-tile .brand{gap:8px;}\n'+
      '#'+scopeId+' .wc-tile .mark{width:22px;height:22px;border-radius:4px;}\n'+
      '#'+scopeId+' .wc-tile .name{font-size:14px;font-weight:600;}\n'+
      '#'+scopeId+' .wc-tile .headline{margin-top:12px;font-size:17px;font-weight:700;letter-spacing:-0.19px;line-height:1.36;}\n'+
      '#'+scopeId+' .wc-tile .chev{width:12px;height:12px;}\n'+
      '#'+scopeId+' .wc-tile .goto{right:15px;}\n'+
      '#'+scopeId+' .wc-tile .head,#'+scopeId+' .wc-tile .headline{padding-right:20px;}\n'
    );
    // MO는 750px 디자인을 그대로 유지한 채, 실제 기기 폭에 맞춰 JS(moScaleScriptBlock)가
    // #scopeId > .wc-mo-scale-inner 전체를 transform:scale()로 축소 표시한다(width 값 자체는 불변).
    // .wc-mo-scale-inner를 position:absolute로 분리해 #scopeId가 overflow:hidden(스크롤 컨테이너)이 될 필요가 없게 한다.
    // #scopeId에 overflow:hidden이 있으면 scrollIntoView가 window 대신 이 wrapper를 스크롤 대상으로 잡아
    // "탭 클릭 후 손으로 위로 스크롤하면 상세 시작점 위로 못 올라가는" 문제가 생긴다.
    var moScaleCss = isMo ? (
      '#'+scopeId+'{width:100%;position:relative;box-sizing:border-box;}\n'+
      '#'+scopeId+' .wc-mo-scale-inner{position:absolute;top:0;left:0;width:'+width+'px;}\n'
    ) : "";
    return (
      '<style>\n'+
      moScaleCss+
      '#'+scopeId+' .wc-section{width:'+width+'px'+imp+';max-width:none'+imp+';background:#fff;margin:0 auto;padding:32px 20px 8px;box-sizing:border-box;}\n'+
      // 상단 타이틀: 메인(결제 전에 꼭 확인하세요) 강조 + 서브(작업월 결제 혜택) 보조. MO 값은 750px 디자인 기준(실기기 약 0.52배)
      '#'+scopeId+' .wc-section .wc-title'+(isMo ? '{text-align:center;font-size:56px;color:#111;font-weight:700;line-height:1.3;margin-bottom:28px;letter-spacing:-0.02em;}' : '{text-align:center;font-size:32px;color:#111;font-weight:700;line-height:1.3;margin-bottom:28px;letter-spacing:-0.02em;}')+'\n'+
      '#'+scopeId+' .wc-section .wc-subtitle'+(isMo ? '{text-align:center;font-size:28px;color:#777;font-weight:500;line-height:1.4;margin-bottom:16px;}' : '{text-align:center;font-size:15px;color:#777;font-weight:500;line-height:1.4;margin-bottom:8px;}')+'\n'+
      '#'+scopeId+' .wc-grid{display:grid'+imp+';grid-template-columns:repeat('+columns+','+tileW+'px)'+imp+';gap:'+gap+'px;justify-content:center;}\n'+
      // 카드: 1행 로고(고정 높이 wrapper)+브랜드명 / 우측 화살표, 2행 혜택문구(최대 2줄). 상단 정렬로 모든 카드의 시작 위치 통일
      '#'+scopeId+' .wc-tile{display:flex;flex-direction:column;justify-content:flex-start;gap:0;text-decoration:none;color:#111;width:'+tileW+'px'+imp+';'+tileFlexGuard+'height:auto;min-height:130px;background:#fff;border:1px solid #e5e5e5;border-radius:2px;padding:26px 20px;font-family:"Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif;box-sizing:border-box;}\n'+
      '#'+scopeId+' .wc-tile *{box-sizing:border-box;}\n'+
      '#'+scopeId+' .wc-tile{cursor:pointer;}\n'+
      '#'+scopeId+' .wc-tile:hover{background:#fafafa;}\n'+
      // 선택된 혜택배너: 연회색 배경 + 테두리 한 단계 강조(1px 테두리 + 안쪽 1px 그림자 = 크기/간격 변화 없이 2px처럼). hover(#fafafa·연한 테두리)와 구분
      '#'+scopeId+' .wc-tile.is-active,#'+scopeId+' .wc-tile.is-active:hover{background:#f5f5f5;border-color:#111;box-shadow:inset 0 0 0 1px #111;}\n'+
      '#'+scopeId+' .wc-asm-panel[hidden]{display:none;}\n'+
      '#'+scopeId+' .wc-asm-panel{scroll-margin-top:24px;}\n'+
      '#'+scopeId+' .wc-tile .head{display:flex;align-items:center;justify-content:space-between;gap:10px;height:36px;}\n'+
      '#'+scopeId+' .wc-tile .logo{display:block;flex:none;height:32px;width:auto;max-width:50%;object-fit:contain;object-position:left center;}\n'+
      '#'+scopeId+' .wc-tile .brand{display:flex;align-items:center;gap:10px;min-width:0;flex:1 1 auto;height:100%;}\n'+
      '#'+scopeId+' .wc-tile .mark{width:28px;height:28px;border-radius:6px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:10px;flex:none;overflow:hidden;background:#fff;}\n'+
      '#'+scopeId+' .wc-tile .mark img{width:100%;height:100%;object-fit:contain;display:block;}\n'+
      '#'+scopeId+' .wc-tile .name{flex:1 1 auto;min-width:0;font-weight:600;font-size:22px;line-height:1.4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#111;}\n'+
      '#'+scopeId+' .wc-tile .headline{margin-top:14px;font-size:28px;font-weight:600;letter-spacing:-0.25px;line-height:1.45;color:#111;word-break:keep-all;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;min-width:0;}\n'+
      '#'+scopeId+' .wc-tile .goto{flex:none;display:flex;align-items:center;opacity:.85;}\n'+
      // 우측 화살표 = 카드 전체 높이 기준 세로 가운데(우측 여백은 카드 padding과 동일), 텍스트 영역은 화살표+gap 폭만큼 우측 비움
      '#'+scopeId+' .wc-tile{position:relative;}\n'+
      '#'+scopeId+' .wc-tile .goto{position:absolute;top:50%;right:20px;transform:translateY(-50%);}\n'+
      '#'+scopeId+' .wc-tile .head,#'+scopeId+' .wc-tile .headline{padding-right:28px;}\n'+
      '#'+scopeId+' .wc-tile .chev{width:18px;height:18px;flex:none;}\n'+
      pcTileCss+
      '#'+scopeId+' .wc-assemble-divider{height:1px;background:#e5e3dc;width:'+(isMo?670:width)+'px;max-width:100%;margin:'+(isMo?"100px auto":"48px auto")+';}\n'+
      // 상단 영역(.wc-head) = 검정 배경 타이틀 + 4탭 검정 네비(여백 없이 하나의 검정 영역). 검정 바는 전체 폭, 탭은 가운데 제한 폭(PC 1260px / MO 좌우 36px)에서 4등분
      // active/inactive는 배경 #000 유지 + 글자색/굵기로만 구분. MO 값은 750px 디자인 기준(실기기 약 0.52배)
      // 타이틀 영역은 흰 배경(상하 padding PC 44px / MO 84px≈44px), 아래 네비만 검정 바
      '#'+scopeId+' .wc-head{width:'+width+'px'+imp+';max-width:none'+imp+';margin:0 auto;padding:0;background:#000;box-sizing:border-box;}\n'+
      '#'+scopeId+' .wc-head .wc-section{background:#000;padding:'+(isMo?"100px 40px 80px":"80px 20px 80px")+';margin:0 auto;}\n'+
      '#'+scopeId+' .wc-head .wc-subtitle{color:#aaa;font-weight:500;font-size:'+(isMo?"40px":"24px")+';line-height:'+(isMo?"1.3":"1.4")+';margin-bottom:'+(isMo?"8px":"10px")+';}\n'+
      '#'+scopeId+' .wc-head .wc-title{color:#fff;font-weight:600;font-size:'+(isMo?"56px":"52px")+';line-height:'+(isMo?"1.2":"1.25")+';margin-bottom:0;}\n'+
      '#'+scopeId+' .wc-cat-tabs{display:block;position:sticky;top:0;z-index:1000;width:'+width+'px'+imp+';max-width:none'+imp+';height:'+(isMo?"100px":"50px")+';margin:0 auto '+(isMo?"80px":"48px")+';padding:0 0;border:0;border-top:1px solid #222;border-radius:0;background:#000;box-sizing:border-box;}\n'+
      // PC: 검정 바(1902px) 가운데 제한 폭(max 1260px)에서 4등분 — 좌우는 검정 여백
      (isMo ? '' :
        '#'+scopeId+' .wc-cat-tabs-inner{display:grid;grid-template-columns:repeat('+navCols+',minmax(0,1fr));width:100%;max-width:1260px;height:100%;margin:0 auto;}\n'+
        '#'+scopeId+' .wc-cat-tab{min-width:0;height:100%;margin:0;padding:0 10px;border:0;border-left:1px solid #333;border-radius:0;background:#000;color:#808080;cursor:pointer;font-family:'+font+';font-weight:500;font-size:14px;line-height:1;letter-spacing:-0.2px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-sizing:border-box;}\n'+
        '#'+scopeId+' .wc-cat-tab:first-child{border-left:0;}\n')+
      // MO: 탭 클릭영역 = 네비 바 전체 폭(750px) 기준 정확히 1/N(4탭이면 25%씩). 출력 nav 이미지(.wc-cat-tabs 캡처)의 탭 칸과 1:1로 일치.
      // 750px 디자인 전체를 zoom으로 축소하므로 클릭영역도 이미지와 같은 비율로 함께 줄어듦
      (isMo ?
        '#'+scopeId+' .wc-cat-tabs-inner{display:grid!important;grid-template-columns:repeat('+navCols+',minmax(0,1fr))!important;gap:0!important;width:100%!important;max-width:none!important;height:100%;margin:0!important;padding:0!important;}\n'+
        // 버튼 기본/호스트 페이지 스타일(padding·margin·min-width·border·outline·box-shadow 등)이 클릭영역 폭에 영향을 주지 않게 reset.
        // 탭 사이 구분선은 버튼 폭 안쪽(::before)에 그려서 칸 폭은 그대로
        '#'+scopeId+' .wc-cat-tab{position:relative;display:flex!important;align-items:center;justify-content:center;width:100%!important;min-width:0!important;max-width:none!important;height:100%!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;outline:0!important;box-shadow:none!important;-webkit-appearance:none;appearance:none;-webkit-tap-highlight-color:transparent;background:#000;color:#808080;cursor:pointer;font-family:'+font+';font-weight:500;font-size:26px;line-height:1.4;letter-spacing:-0.2px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-sizing:border-box!important;}\n'+
        '#'+scopeId+' .wc-cat-tab + .wc-cat-tab::before{content:"";position:absolute;top:0;bottom:0;left:0;width:1px;background:#333;pointer-events:none;}\n' : '')+
      '#'+scopeId+' .wc-cat-tab.is-active{background:#000;color:#fff;font-weight:'+(isMo?"600":"700")+';}\n'+
      '#'+scopeId+' .wc-cat-panel{width:'+width+'px'+imp+';max-width:none'+imp+';margin:0 auto;padding:0 20px 8px;box-sizing:border-box;}\n'+
      '#'+scopeId+' .wc-cat-panel[hidden]{display:none;}\n'+
      '#'+scopeId+' .wc-cat-empty{text-align:center;color:#5e5e5e;font-size:'+(isMo?"26px":"14px")+';padding:60px 20px;}\n'+
      '</style>'
    );
  }
  function detailDesignStyleBlock(scopeId, mode){
    // 확정 디자인 규격(MO/PC, 결제혜택 상세내용 확정안): 헤더(로고+카드명 / 혜택타이틀+배지)·상세 정보영역(그리드 행)·
    // 상세 유의사항 font-size/line-height/color/여백. 안내텍스트·랜딩버튼·추가유의사항 관련 값은 이번 확정안 대상이 아니므로 그대로 유지.
    var pc = mode === "pc";
    // MO: 상세 wrapper 폭 = 혜택배너 그리드 전체 폭(340px×2 + gap 16px = 696px), 좌우 padding 0으로 그리드와 좌우 라인 일치
    // PC: 상세 wrapper 폭 = 혜택배너 그리드 max-width(860px), 좌우 padding 0으로 그리드 시작/끝선과 일치
    var cardWidth = pc ? "860px" : "670px"; // MO: 좌우 기준선 40px(750 기준) = 혜택배너 그리드 폭 670px
    // PC: 상단 padding 0 — 혜택배너 끝 → 상세 타이틀 간격은 구분선 margin(위 48px / 아래 48px)으로만 처리
    var cardPad = pc ? "0 0 20px" : "0 0 40px"; // MO도 상단 padding 0 — 구분선 margin(위·아래 각 32px)으로만 간격 처리
    var headerBottomMargin = pc ? "48px" : "32px"; // promo-head 하단 여백
    // 상세 헤더 정렬: PC/MO 모두 상세박스 왼쪽 시작선 기준 좌측정렬(wrapper는 상세박스와 같은 폭으로 중앙 배치)
    var headerAlign = "flex-start";
    var headerTextAlign = "left";
    var headerPadX = pc ? "0" : "0"; // MO 상세 헤더도 좌우 기준선(40px)에서 바로 시작
    var brandGap = pc ? "10px" : "12px"; // 로고와 카드명 gap
    var brandBottomMargin = pc ? "8px" : "7px"; // 카드명 → 혜택내용 간격
    var logoHeight = pc ? "26px" : "30px"; // 로고 높이
    var cardnameFontSize = pc ? "16px" : "32px"; // 카드명(MO T2)
    var cardnameLineHeight = pc ? "1.3" : "1.4";
    var cardnameWeight = pc ? "600" : "500";
    var titleWeight = pc ? "700" : "600";
    var rowLabelWeight = pc ? "800" : "600";
    var rowLineHeight = pc ? "1.5" : "1.45";
    var titleSize = pc ? "28px" : "40px"; // 혜택 타이틀(MO H3)
    var titleLineHeight = "1.3";
    var badgeBottomGap = pc ? "13px" : "10px"; // badge → 카드명 간격
    var bodySiblingSpace = pc ? "21px" : "50px";
    // 상세내용 블록 = 혜택배너와 같은 톤의 박스(#fafafa / 1px #e5e5e5 / radius 2px). 첫 정보행 padding-top과 합쳐 상단 PC 22px / MO 36px
    var boxPad = pc ? "7px 17px 17px" : "20px 30px 30px";
    var boxGap = pc ? "11px" : "24px"; // 박스 사이 간격(기존 구분선 요소를 간격으로 사용) — MO는 750 기준(실기기 약 12.5px)
    var badgePad = pc ? "6px 10px" : "6px 10px"; // 혜택방식 badge
    var badgeFontSize = pc ? "12px" : "12px";
    var rowCols = pc ? "34px 1fr" : "60px 1fr"; // MO 라벨(P1 28px) 두 글자가 줄바꿈되지 않는 폭 // 각 정보행 grid-template-columns
    var rowGap = pc ? "10px" : "4px";
    var rowPad = pc ? "10px 0" : "20px 0";
    var rowFontSize = pc ? "14px" : "28px"; // 대상/기간/내용(MO P1)
    var notesPadTop = pc ? "13px" : "20px"; // 상세정보 마지막 border 아래 padding-top
    var detailNotesFontSize = pc ? "13px" : "24px"; // 기본/추가 유의사항(MO C1)
    var detailNotesLineHeight = pc ? "1.55" : "1.4";
    var detailNotesLiGap = pc ? "3px" : "4px";
    var detailNotesPadLeft = pc ? "18px" : "20px"; // 상세 유의사항 bullet 영역 padding-left
    var notesSubGap = pc ? "4px" : "6px"; // 기존 ①②③ 등 하위 항목 처리 유지(변경하지 않음)
    var notesWrapGap = pc ? "6px" : "12px";
    var notesWrapAlign = pc ? "stretch" : "flex-start";
    // 호스트 페이지의 전역 list-style 리셋에 밀려 bullet이 사라지는 걸 막기 위해 !important로 고정(MO/PC 공통)
    var notesListStyleRule = "list-style:disc!important;";
    // 아래 값들은 위로 링크/안내텍스트/랜딩버튼/추가유의사항(wc-asm-top, wc-guide, wc-extra-notes) 전용 —
    // 이번 확정안 대상이 아니므로 상세 유의사항과 분리된 기존 값을 그대로 유지
    var notesFontSize = pc ? "14px" : "20px";
    var notesPadLeft = pc ? "16px" : "34px";
    var bodyGap = pc ? "12px" : "20px";
    var notesLiGap = pc ? "6px" : "12px";
    var guideGap = pc ? "10px" : "16px";
    var guideBtnPad = pc ? "12px 16px" : "20px 24px";
    var guideBtnFont = pc ? "16px" : "24px";
    var extraNotesTopSpace = pc ? "37px" : "50px"; // 상세 박스 → 추가 유의사항 간격(기존 PC 21px / MO 50px에서 소폭 확대)
    var topLinkFontSize = pc ? "13px" : "18px"; // 위로 링크(약하게)
    return (
      '<style>\n'+
      '#'+scopeId+' .detail-design-card{width:'+cardWidth+';max-width:100%;min-height:420px;padding:'+cardPad+';background:#fff;color:#000;font-family:"Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif;margin:0 auto;scroll-margin-top:24px;box-sizing:border-box;}\n'+
      '#'+scopeId+' .detail-design-card *{box-sizing:border-box;}\n'+
      // 외부 딥링크 앵커: sticky 네비(PC 50px / MO 100px) + 24px 만큼 아래에서 멈추도록
      '#'+scopeId+' .wc-anchor{display:block;height:0;margin:0;padding:0;scroll-margin-top:'+(pc ? "74px" : "124px")+';}\n'+
      '#'+scopeId+' .detail-design-header{display:flex;flex-direction:column;align-items:'+headerAlign+';width:100%;margin-left:auto;margin-right:auto;text-align:'+headerTextAlign+';padding-left:'+headerPadX+';padding-right:'+headerPadX+';margin-bottom:'+headerBottomMargin+';}\n'+
      '#'+scopeId+' .detail-design-brandrow{display:flex;align-items:center;justify-content:'+headerAlign+';gap:'+brandGap+';margin-bottom:'+brandBottomMargin+';}\n'+
      '#'+scopeId+' .detail-design-logo{display:block;height:'+logoHeight+';width:auto;max-width:140px;object-fit:contain;object-position:left center;}\n'+
      '#'+scopeId+' .detail-design-mark{width:'+logoHeight+';height:'+logoHeight+';display:flex;align-items:center;justify-content:center;border-radius:6px;background:#9a978d;color:#fff;font-size:11px;font-weight:600;}\n'+
      '#'+scopeId+' .detail-design-cardname{font-size:'+cardnameFontSize+';font-weight:'+cardnameWeight+';line-height:'+cardnameLineHeight+';color:#111;text-align:'+headerTextAlign+';}\n'+
      '#'+scopeId+' .detail-design-title-row{display:flex;justify-content:'+headerAlign+';width:100%;text-align:'+headerTextAlign+';}\n'+
      '#'+scopeId+' .detail-design-title{font-size:'+titleSize+';font-weight:'+titleWeight+';line-height:'+titleLineHeight+';letter-spacing:-0.02em;color:#111;}\n'+
      '#'+scopeId+' .detail-design-body{display:flex;flex-direction:column;background:#fafafa;border:1px solid #e5e5e5;border-radius:2px;padding:'+boxPad+';box-sizing:border-box;}\n'+
      '#'+scopeId+' .detail-design-body > .detail-design-row:last-child{border-bottom:0;padding-bottom:0;}\n'+
      '#'+scopeId+' .detail-design-block-divider{margin:0;border:0;height:'+boxGap+';}\n'+
      '#'+scopeId+' .detail-design-badge{display:inline-flex;align-self:center;flex:none;align-items:center;justify-content:center;margin-bottom:'+badgeBottomGap+';padding:'+badgePad+';border-radius:4px;background:#111;color:#fff;font-size:'+badgeFontSize+';font-weight:500;line-height:1.4;white-space:nowrap;}\n'+
      '#'+scopeId+' .detail-design-row{display:grid;grid-template-columns:'+rowCols+';gap:'+rowGap+';align-items:start;padding:'+rowPad+';border-bottom:1px solid #e5e5e5;}\n'+
      '#'+scopeId+' .detail-design-row b{font-weight:'+rowLabelWeight+';font-size:'+rowFontSize+';line-height:'+rowLineHeight+';}\n'+
      '#'+scopeId+' .detail-design-row span{font-weight:400;overflow-wrap:anywhere;font-size:'+rowFontSize+';line-height:'+rowLineHeight+';}\n'+
      '#'+scopeId+' .detail-design-notes{margin:0!important;padding-left:'+detailNotesPadLeft+'!important;color:#888;font-size:'+detailNotesFontSize+';font-weight:400;line-height:'+detailNotesLineHeight+';'+notesListStyleRule+'}\n'+
      '#'+scopeId+' .detail-design-notes li{margin-top:'+detailNotesLiGap+';list-style:disc!important;}\n'+
      '#'+scopeId+' .detail-design-notes li:first-child{margin-top:0;}\n'+
      // 상세/추가 유의사항 bullet(::marker)만 작게 — 본문 크기·색상·행간은 그대로, note-nobullet 제외 (MO 14px / PC 8px)
      '#'+scopeId+' .detail-design-notes li:not(.note-nobullet)::marker,#'+scopeId+' .wc-extra-notes-list li:not(.note-nobullet)::marker{font-size:'+(pc ? '8px' : '14px')+';}\n'+
      '#'+scopeId+' .detail-design-notes strong,#'+scopeId+' .wc-extra-notes-list strong{font-weight:600;}\n'+
      // 빨강 강조({{red:…}}) — 색상만 변경(크기·행간은 본문 그대로), PC/MO 동일
      '#'+scopeId+' .wc-red{color:#e2342a;}\n'+
      // 상세내용 랜딩 CTA — 심플한 블랙 버튼(PC/MO 공통 톤), 호스트 페이지 링크 스타일에 밀리지 않도록 색/밑줄 고정
      '#'+scopeId+' .detail-design-cta{display:block;width:100%;margin-top:'+(pc ? "16px" : "30px")+';padding:'+(pc ? "12px 16px" : "22px 24px")+';border:0;border-radius:0;background:#111;color:#fff!important;font-size:'+(pc ? "14px" : "26px")+';font-weight:600;line-height:1.4;text-align:center;text-decoration:none!important;box-sizing:border-box;}\n'+
      '#'+scopeId+' .detail-design-notes .note-nobullet,#'+scopeId+' .wc-extra-notes-list .note-nobullet{list-style:none!important;}\n'+
      '#'+scopeId+' .note-sub{padding-left:1em;margin-top:'+notesSubGap+';}\n'+
      // -/ㄴ 하위 항목: 한 단계 들여쓰기 + 입력한 시작 문자 그대로(줄바꿈 시 텍스트 정렬 유지, 본문 크기·행간 그대로)
      '#'+scopeId+' .note-sub.note-sub-dash{display:flex;}\n'+
      '#'+scopeId+' .note-sub-mark{flex:none;margin-right:.35em;}\n'+
      // 띄어쓰기 2칸 줄: 구분점 없이 윗줄 텍스트와 같은 위치
      '#'+scopeId+' .note-sub.note-sub-plain{padding-left:0;}\n'+
      // ※ 줄: 구분점 자리(목록 왼쪽 여백)에 ※, 텍스트는 다른 항목과 정렬
      '#'+scopeId+' .note-ref{position:relative;}\n'+
      '#'+scopeId+' .note-ref-mark{position:absolute;top:0;right:100%;padding-right:3px;font-size:'+(pc ? 'inherit' : '17px')+';line-height:'+(parseFloat(detailNotesFontSize)*parseFloat(detailNotesLineHeight))+'px;}\n'+
      '#'+scopeId+' .detail-design-notes-wrap{display:flex;flex-direction:column;align-items:'+notesWrapAlign+';gap:'+notesWrapGap+';padding-top:'+notesPadTop+';}\n'+
      '#'+scopeId+' .detail-design-body + .wc-extra-notes{margin-top:'+extraNotesTopSpace+';}\n'+
      '#'+scopeId+' .wc-extra-notes + .detail-design-block-divider{height:'+extraNotesTopSpace+';}\n'+ // 추가 유의사항 → 다음 상세내용 간격(상세 → 추가 유의사항 간격과 동일)
      '#'+scopeId+' .wc-asm-top{display:flex;justify-content:flex-end;margin-top:'+bodySiblingSpace+';}\n'+
      '#'+scopeId+' .wc-asm-top a{color:#888;font-size:'+topLinkFontSize+';text-decoration:none;}\n'+
      '#'+scopeId+' .wc-guide{display:flex;flex-direction:column;align-items:center;gap:'+guideGap+';margin-top:'+bodySiblingSpace+';text-align:center;}\n'+
      '#'+scopeId+' .wc-guide + .wc-extra-notes{margin-top:'+bodySiblingSpace+';}\n'+
      '#'+scopeId+' .wc-extra-notes + .wc-common-notes{margin-top:'+extraNotesTopSpace+';}\n'+ // 마지막 상세의 추가 유의사항 → 공통 유의사항
      '#'+scopeId+' .wc-guide-text{color:#5e5e5e;font-size:'+notesFontSize+';line-height:1.6;}\n'+
      '#'+scopeId+' .wc-guide-btn{display:block;width:100%;padding:'+guideBtnPad+';border:1px solid #000;background:#fff;color:#000;font-size:'+guideBtnFont+';font-weight:600;line-height:1.4;text-align:center;text-decoration:none;box-sizing:border-box;}\n'+
      '#'+scopeId+' .wc-extra-notes-body{display:flex;flex-direction:column;gap:'+bodyGap+';}\n'+
      '#'+scopeId+' .wc-extra-notes-title{margin:0 0 6px;font-size:'+notesFontSize+';font-weight:700;color:#5e5e5e;}\n'+
      '#'+scopeId+' .wc-extra-notes-list{margin:0!important;padding-left:'+notesPadLeft+'!important;color:#888;font-size:'+detailNotesFontSize+';font-weight:400;line-height:'+detailNotesLineHeight+';'+notesListStyleRule+'}\n'+
      '#'+scopeId+' .wc-extra-notes-list li{margin-bottom:'+notesLiGap+';list-style:disc!important;}\n'+
      '#'+scopeId+' .wc-extra-notes-list li:last-child{margin-bottom:0;}\n'+
      '#'+scopeId+' .wc-extra-notes-body[hidden]{display:none;}\n'+
      '#'+scopeId+' .wc-extra-notes-toggle{padding:2px 6px;display:block;margin:0 auto;font:inherit;border:0!important;box-shadow:none!important;background:transparent!important;color:#777;font-weight:'+(pc ? "400" : "500")+';font-size:'+(pc ? "12px" : "24px")+';line-height:1.4;cursor:pointer;}\n'+
      '</style>'
    );
  }
  // 프로모션 섹션(로고+카드명 한 줄 + 혜택 타이틀·혜택방식 배지 한 줄) — 프로모션당 1회만 출력
  function promoSectionMarkup(c, forExport){
    // 상세 헤더 = 카드명 / 혜택 타이틀 (혜택방식 배지 미노출 — typeLabel 데이터·분류는 유지, 가운데 정렬, 상세 헤더에서는 로고 미노출 — 로고 데이터/매핑은 유지)
    var pc = promoBrandCard(c);
    var bm = brandOf(pc, forExport);
    return (
      '<div class="detail-design-header">'+
        '<div class="detail-design-brandrow"><span class="detail-design-cardname">'+esc(c.promoSectionTitle||c.cardLabel||bm.label)+'</span></div>'+
        '<div class="detail-design-title-row"><span class="detail-design-title">'+esc(c.promoSectionContent||c.headline||"")+'</span></div>'+
      '</div>'
    );
  }
  function detailDesignMarkup(c, withTop){
    var details = (c.details && c.details.length) ? c.details : [blankDetail()];
    var bodies = details.map(function(detail, idx){
      var notes = (detail.notes||[]).filter(function(n){ return !noteLineIsEmpty(n); }); // 빈 항목은 출력 없이 아래 항목이 이어짐(빈 목록 영역도 미출력)
      var notesHtml = "";
      if (notes.length){
        var listHtml = notesListHtml(notes, "detail-design-notes");
        notesHtml = '<div class="detail-design-notes-wrap">'+listHtml+'</div>'; // 항상 전체 펼침(기존 notesCollapsed 값은 데이터로만 유지, 출력에 미사용)
      }
      // 첫 번째 상세내용 앞에는 구분선 없음 — 이전 detail이 있을 때(idx>0)만 구분 영역 삽입
      var divider = idx > 0 ? '<div class="detail-design-block-divider"></div>' : '';
      return (
        divider+
        '<div class="detail-design-body">'+
          '<div class="detail-design-row"><b>'+esc(detail.targetLabel||"대상")+'</b><span>'+escBr(detail.target)+'</span></div>'+
          '<div class="detail-design-row"><b>'+esc(detail.periodLabel||"기간")+'</b><span>'+escBr(detail.period)+'</span></div>'+
          '<div class="detail-design-row"><b>'+esc(detail.contentLabel||"내용")+'</b><span>'+joinContentLines(detail)+'</span></div>'+
          extraRowsHtml(detail, "design")+
          notesHtml+
          detailCtaMarkup(detail)+
        '</div>'+
        extraNotesMarkup(detail) // 이 상세내용의 추가 유의사항: 상세 박스 바로 아래(기본 접힘), 없으면 미출력
      );
    }).join("");
    return (
      '<div class="detail-design-card" id="wc-detail-'+c.id+'">'+
        // 외부 딥링크 앵커(높이 0 — 기존 디자인/여백 영향 없음)
        (isValidAnchorId(c.anchorId) ? '<div class="wc-anchor" id="'+c.anchorId+'"></div>' : '')+
        promoSectionMarkup(c, true)+
        bodies+
        guideMarkup(c, true)+
        commonNotesMarkup(c)+ // 프로모션 공통 유의사항: 상세영역 맨 마지막(항상 펼침), 없으면 미출력
        (withTop ? '<div class="wc-asm-top"><a href="#" data-wc-asm-top>위로 ↑</a></div>' : '')+
      '</div>'
    );
  }
  function asmTabScriptBlock(scopeId){
    return (
      '<script>\n'+
      '(function(){\n'+
      '  var root = document.getElementById("'+scopeId+'");\n'+
      '  if (!root) return;\n'+
      '  var tabs = root.querySelectorAll("[data-wc-asm-tab]");\n'+
      '  var panels = root.querySelectorAll("[data-wc-asm-panel]");\n'+
      '  var current = tabs.length ? tabs[0].getAttribute("data-wc-asm-tab") : "";\n'+
      // MO에서 wc-mo-scale-inner를 담는 wrapper가 overflow를 갖게 되면 scrollIntoView가 window 대신
      // 그 wrapper를 스크롤 대상으로 잡을 수 있어(내부 scrollTop만 이동), 이후 사용자의 손 스크롤이
      // window에는 반영되지만 wrapper 내부로 밀린 콘텐츠는 되돌리지 못하는 문제가 생긴다.
      // window.scrollTo로 직접 window/document만 스크롤하도록 고정한다(중간 컨테이너 개입 차단).
      '  function scrollWindowTo(el, offset){\n'+
      '    if (!el) return;\n'+
      '    var rect = el.getBoundingClientRect();\n'+
      '    var top = rect.top + (window.pageYOffset || document.documentElement.scrollTop || 0) - (offset || 0);\n'+
      '    window.scrollTo({ top: Math.max(0, top), left: 0, behavior: "smooth" });\n'+
      '  }\n'+
      '  Array.prototype.forEach.call(tabs, function(tab){\n'+
      '    tab.addEventListener("click", function(e){\n'+
      '      e.preventDefault();\n'+
      '      var id = tab.getAttribute("data-wc-asm-tab");\n'+
      '      var changed = id !== current;\n'+
      '      current = id;\n'+
      '      Array.prototype.forEach.call(tabs, function(t){\n'+
      '        var on = t === tab;\n'+
      '        t.classList.toggle("is-active", on);\n'+
      '        t.setAttribute("aria-selected", on ? "true" : "false");\n'+
      '      });\n'+
      '      var active = null;\n'+
      '      Array.prototype.forEach.call(panels, function(p){\n'+
      '        var on = p.getAttribute("data-wc-asm-panel") === id;\n'+
      '        p.hidden = !on;\n'+
      '        if (on) active = p;\n'+
      '      });\n'+
      '      if (!active) return;\n'+
      '      if (root.__wcApplyScale) root.__wcApplyScale();\n'+ // 패널 높이가 바뀐 뒤 wrapper 높이 동기화(카드 클릭 시 스크롤 이동은 하지 않음 — 현재 위치 유지)
      '    });\n'+
      '  });\n'+
      '  Array.prototype.forEach.call(root.querySelectorAll("[data-wc-asm-top]"), function(btn){\n'+
      '    btn.addEventListener("click", function(e){\n'+
      '      e.preventDefault();\n'+
      '      var head = root.querySelector(".wc-section");\n'+
      '      scrollWindowTo(head, 0);\n'+
      '    });\n'+
      '  });\n'+
      '})();\n'+
      '</script>'
    );
  }
  // 상단 메인 네비 탭(4탭) — asmTabScriptBlock(하위 혜택배너 탭)과 독립적으로 상태를 관리한다.
  // 전환 시: 이전 카테고리 패널/프로모션 숨김 → 새 카테고리 패널 표시 → 새 카테고리의 첫 번째 프로모션 자동 active
  // → 해당 상세 표시 → 추가 유의사항은 항상 닫힘 상태로 재설정.
  function catTabScriptBlock(scopeId){
    return (
      '<script>\n'+
      '(function(){\n'+
      '  var root = document.getElementById("'+scopeId+'");\n'+
      '  if (!root) return;\n'+
      '  var catTabs = root.querySelectorAll("[data-wc-cat-tab]");\n'+
      '  var catPanels = root.querySelectorAll("[data-wc-cat-panel]");\n'+
      '  if (!catTabs.length) return;\n'+
      '  function activateFirstTile(panel){\n'+
      '    var tabs = panel.querySelectorAll("[data-wc-asm-tab]");\n'+
      '    var panels = panel.querySelectorAll("[data-wc-asm-panel]");\n'+
      '    if (!tabs.length) return;\n'+
      '    var firstId = tabs[0].getAttribute("data-wc-asm-tab");\n'+
      '    Array.prototype.forEach.call(tabs, function(t){\n'+
      '      var on = t.getAttribute("data-wc-asm-tab") === firstId;\n'+
      '      t.classList.toggle("is-active", on);\n'+
      '      t.setAttribute("aria-selected", on ? "true" : "false");\n'+
      '    });\n'+
      '    Array.prototype.forEach.call(panels, function(p){\n'+
      '      var on = p.getAttribute("data-wc-asm-panel") === firstId;\n'+
      '      p.hidden = !on;\n'+
      '    });\n'+
      '  }\n'+
      '  Array.prototype.forEach.call(catTabs, function(tab){\n'+
      '    tab.addEventListener("click", function(e){\n'+
      '      e.preventDefault();\n'+
      '      var cat = tab.getAttribute("data-wc-cat-tab");\n'+
      '      Array.prototype.forEach.call(catTabs, function(t){\n'+
      '        var on = t === tab;\n'+
      '        t.classList.toggle("is-active", on);\n'+
      '        t.setAttribute("aria-selected", on ? "true" : "false");\n'+
      '      });\n'+
      '      var activePanel = null;\n'+
      '      Array.prototype.forEach.call(catPanels, function(p){\n'+
      '        var on = p.getAttribute("data-wc-cat-panel") === cat;\n'+
      '        p.hidden = !on;\n'+
      '        if (on) activePanel = p;\n'+
      '      });\n'+
      '      if (activePanel) activateFirstTile(activePanel);\n'+
      '      if (root.__wcApplyScale) root.__wcApplyScale();\n'+
      '    });\n'+
      '  });\n'+
      '})();\n'+
      '</script>'
    );
  }
  function moScaleScriptBlock(scopeId){
    // #scopeId(실제 기기 폭에 맞는 100% 컨테이너) 안의 .wc-mo-scale-inner(750px 원본 디자인)를
    // zoom으로 실제 폭에 맞게 축소해 보여준다(배율은 기존 transform:scale()과 동일). width 값 자체는 절대 바꾸지 않는다.
    // transform 안에서는 window 스크롤 시 앵커 네비 position:sticky 위치가 배율만큼 어긋나므로 zoom 사용.
    return (
      '<script>\n'+
      '(function(){\n'+
      '  var outer = document.getElementById("'+scopeId+'");\n'+
      '  if (!outer) return;\n'+
      '  var inner = outer.querySelector(".wc-mo-scale-inner");\n'+
      '  if (!inner) return;\n'+
      '  var DESIGN_WIDTH = 750;\n'+
      '  function applyScale(){\n'+
      '    var w = outer.clientWidth;\n'+
      '    if (!w) return;\n'+
      '    var scale = w / DESIGN_WIDTH;\n'+
      '    inner.style.zoom = "1";\n'+
      '    var naturalHeight = inner.offsetHeight;\n'+
      '    inner.style.zoom = String(scale);\n'+
      '    outer.style.height = Math.ceil(naturalHeight * scale) + "px";\n'+
      '  }\n'+
      '  outer.__wcApplyScale = applyScale;\n'+ // 탭 전환 스크립트가 hidden 토글 직후 동기적으로 재계산할 수 있게 노출(비동기 ResizeObserver만 믿으면 스크롤 중 높이가 바뀌어 위로 스크롤이 막힘)
      '  applyScale();\n'+
      '  window.addEventListener("resize", applyScale);\n'+
      '  if (window.ResizeObserver){\n'+
      '    if (outer.parentElement) new ResizeObserver(applyScale).observe(outer.parentElement);\n'+
      '    new ResizeObserver(applyScale).observe(inner);\n'+ // 탭 전환 등으로 내용 높이가 바뀔 때도 다시 계산
      '  }\n'+
      '})();\n'+
      '</script>'
    );
  }
  // 외부 딥링크(#anchorId) 진입: 숨겨진 탭/패널 안의 상세영역이면 해당 네비 탭 → 혜택배너를 활성화한 뒤
  // sticky 네비 높이만큼 띄워 window 스크롤(진입 시 + 이미지 로드 후 1회 + hashchange)
  function extraNotesToggleScriptBlock(scopeId){
    return (
      '<script>\n'+
      '(function(){\n'+
      '  var root = document.getElementById("'+scopeId+'");\n'+
      '  if (!root) return;\n'+
      '  var buttons = root.querySelectorAll("[data-wc-extra-toggle]");\n'+
      '  Array.prototype.forEach.call(buttons, function(btn){\n'+
      '    btn.addEventListener("click", function(){\n'+
      '      var list = btn.previousElementSibling;\n'+
      '      if (!list) return;\n'+
      '      var willShow = list.hidden;\n'+
      '      list.hidden = !willShow;\n'+
      '      btn.textContent = willShow ? "접기 -" : "유의사항 더보기 +";\n'+
      '    });\n'+
      '  });\n'+
      '})();\n'+
      '</script>'
    );
  }
  function hashAnchorScriptBlock(scopeId){
    return (
      '<script>\n'+
      '(function(){\n'+
      '  var root = document.getElementById("'+scopeId+'");\n'+
      '  if (!root) return;\n'+
      '  function go(smooth){\n'+
      '    var h = (window.location.hash || "").slice(1);\n'+
      '    if (!h) return;\n'+
      '    try{ h = decodeURIComponent(h); }catch(e){}\n'+
      '    var target = document.getElementById(h);\n'+
      '    if (!target || !root.contains(target) || !target.classList.contains("wc-anchor")) return;\n'+
      '    var catPanel = target.closest("[data-wc-cat-panel]");\n'+
      '    if (catPanel && catPanel.hidden){\n'+
      '      var cat = catPanel.getAttribute("data-wc-cat-panel");\n'+
      '      Array.prototype.forEach.call(root.querySelectorAll("[data-wc-cat-tab]"), function(t){ if (t.getAttribute("data-wc-cat-tab") === cat) t.click(); });\n'+
      '    }\n'+
      '    var panel = target.closest("[data-wc-asm-panel]");\n'+
      '    if (panel && panel.hidden){\n'+
      '      var pid = panel.getAttribute("data-wc-asm-panel");\n'+
      '      Array.prototype.forEach.call(root.querySelectorAll("[data-wc-asm-tab]"), function(t){ if (t.getAttribute("data-wc-asm-tab") === pid) t.click(); });\n'+
      '    }\n'+
      '    if (root.__wcApplyScale) root.__wcApplyScale();\n'+
      '    var nav = root.querySelector(".wc-cat-tabs");\n'+
      '    var offset = (nav ? nav.getBoundingClientRect().height : 0) + 12;\n'+
      '    var top = target.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop || 0) - offset;\n'+
      '    window.scrollTo({ top: Math.max(0, top), left: 0, behavior: smooth ? "smooth" : "auto" });\n'+
      '  }\n'+
      '  go(false);\n'+
      '  if (document.readyState !== "complete") window.addEventListener("load", function(){ go(false); });\n'+
      '  window.addEventListener("hashchange", function(){ go(true); });\n'+
      '})();\n'+
      '</script>'
    );
  }
  // ---------- 생성기 원본 데이터(HTML에서 작업 복원용) ----------
  // MO/PC 출력 끝에 저장용 workspace(saveWorkspace와 같은 { cards, settings, assemblyOrder, navOrder })를 화면에 보이지 않는 메타데이터로 1회씩 넣는다.
  // 1순위 <script type="application/json" id="wc-generator-data">, 2순위 HTML comment(관리자/이슈코드 시스템이 script를 지울 때 대비). 출력 마크업/스타일은 그대로
  var GENERATOR_DATA_FORMAT = "wc-generator-data";
  var GENERATOR_DATA_VERSION = 1;
  function generatorDataJson(){
    var payload = {
      format: GENERATOR_DATA_FORMAT, version: GENERATOR_DATA_VERSION, storageKey: STORAGE_KEY, month: activeMonth,
      workspace: { cards:cards, settings:settings, assemblyOrder:assemblyOrder, navOrder:navOrder }
    };
    // < > & 와 줄 구분 문자는 \uXXXX로 — </script>, <!--, --> 가 데이터 안에 있어도 태그/주석이 깨지지 않음(JSON.parse 결과는 원본과 동일)
    // "--"는 JSON 문자열 안에서만 나올 수 있어 두 번째 "-"만 \u002d로 바꿔 주석 안전 처리
    return JSON.stringify(payload)
      .replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026")
      .replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029")
      .replace(/--/g, "-\\u002d");
  }
  function generatorDataBlock(){
    var json = generatorDataJson();
    return '<script type="application/json" id="'+GENERATOR_DATA_FORMAT+'">'+json+'</script>\n'+
      '<!-- WC_GENERATOR_DATA_START\n'+json+'\nWC_GENERATOR_DATA_END -->';
  }
  // HTML 코드(복사용) = 기존 출력 + 생성기 데이터. MO 미리보기는 assembleModeOutput을 그대로 사용
  function assembleModeSnippet(mode){
    return assembleModeOutput(mode) + "\n" + generatorDataBlock();
  }
  function assembleModeOutput(mode){
    var columns = mode === "pc" ? 4 : 2;
    var width = mode === "pc" ? 1902 : 750;
    var gap = mode === "pc" ? 8 : 16;
    var scopeId = "wc-assemble-" + mode;
    // 숨긴 탭 + 완료 카드 0개인 카테고리는 네비/패널 모두 출력하지 않음(데이터는 그대로). 순서는 NAV_TABS 원래 순서 유지
    var catData = visibleNavTabs()
      .map(function(cat){ return { cat:cat, list:assembledNavCards(cat) }; })
      .filter(function(d){ return d.list.length; });
    if (!catData.length) return '<!-- 완료 표시된 프로모션이 없습니다. 페이지 조립에서 프로모션을 완료 처리해주세요. -->';
    var navTabs = catData.map(function(d){ return d.cat; });
    var catTabsHtml = navTabsMarkup(navTabs[0], "\n", navTabs); // 첫 번째 출력 탭(카드 있는 첫 카테고리)이 is-active
    var catPanelsHtml = catData.map(function(d, i){
      var tiles = d.list.map(function(c, ti){ return tileMarkup(c, brandOf(c, true), ti === 0, true); }).join("\n");
      var details = d.list.map(function(c, di){
        return '<div class="wc-asm-panel" id="wc-panel-'+c.id+'" data-wc-asm-panel="'+c.id+'" role="tabpanel"'+(di === 0 ? '' : ' hidden')+'>\n'+detailDesignMarkup(c, true)+'\n</div>';
      }).join('\n');
      var inner = '<div class="wc-grid">\n'+tiles+'\n</div>\n<div class="wc-assemble-divider"></div>\n'+details;
      return '<div class="wc-cat-panel" data-wc-cat-panel="'+esc(d.cat)+'"'+(i===0?'':' hidden')+'>\n'+inner+'\n</div>';
    }).join('\n');
    var scriptParts = [];
    if (catData.some(function(d){ return hasDetailExtraNotes(d.list); })) scriptParts.push(extraNotesToggleScriptBlock(scopeId));
    scriptParts.push(asmTabScriptBlock(scopeId));
    scriptParts.push(catTabScriptBlock(scopeId));
    // MO만: 750px 디자인 전체를 실제 기기 폭에 맞춰 축소 표시(PC는 그대로 1902px 4열 유지, 로직 미적용)
    if (mode !== "pc") scriptParts.push(moScaleScriptBlock(scopeId));
    scriptParts.push(hashAnchorScriptBlock(scopeId)); // 탭/배율 스크립트 다음에 실행되어야 함
    var scriptBlock = "\n"+scriptParts.join("\n");
    var innerContent =
      '<div class="wc-head">\n<div class="wc-section">\n'+gridHeaderMarkup()+'\n</div>\n</div>\n'+
      catTabsHtml+'\n'+
      catPanelsHtml+'\n';
    var body = mode === "pc" ? innerContent : ('<div class="wc-mo-scale-inner">\n'+innerContent+'</div>\n');
    return (
      '<div id="'+scopeId+'">\n'+
      assembleGridStyleBlock(scopeId, columns, width, gap, mode, navTabs.length)+'\n'+
      detailDesignStyleBlock(scopeId, mode)+'\n'+
      body+
      '</div>'+scriptBlock
    );
  }
  var htmlCodeMoTextEl = document.getElementById("htmlCodeMoText");
  var htmlCodePcTextEl = document.getElementById("htmlCodePcText");
  function renderHtmlCode(){
    ensureAnchorIds();
    if (htmlCodeMoTextEl) htmlCodeMoTextEl.value = assembleModeSnippet("mo");
    if (htmlCodePcTextEl) htmlCodePcTextEl.value = assembleModeSnippet("pc");
    resetImageCode();
  }
  Array.prototype.forEach.call(document.querySelectorAll("[data-html-tab]"), function(btn){
    btn.addEventListener("click", function(){
      Array.prototype.forEach.call(document.querySelectorAll("[data-html-tab]"), function(b){ b.classList.remove("active"); });
      btn.classList.add("active");
      var tab = btn.getAttribute("data-html-tab");
      var moBlock = document.getElementById("htmlCodeBlockMo");
      var pcBlock = document.getElementById("htmlCodeBlockPc");
      if (moBlock) moBlock.hidden = (tab !== "mo");
      if (pcBlock) pcBlock.hidden = (tab !== "pc");
    });
  });
  function copyPlainText(text){
    var ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.focus(); ta.select();
    try{ document.execCommand("copy"); }catch(e){}
    document.body.removeChild(ta);
  }
  function copyCodeText(text, msg){
    if (navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(function(){ showToast(msg); }, function(){ copyPlainText(text); showToast(msg); });
    }else{
      copyPlainText(text); showToast(msg);
    }
  }
  var copyHtmlMoBtn = document.getElementById("copyHtmlMoBtn");
  if (copyHtmlMoBtn) copyHtmlMoBtn.addEventListener("click", function(){
    copyCodeText(htmlCodeMoTextEl.value, "MO 코드가 복사됐어요");
  });
  var copyHtmlPcBtn = document.getElementById("copyHtmlPcBtn");
  if (copyHtmlPcBtn) copyHtmlPcBtn.addEventListener("click", function(){
    copyCodeText(htmlCodePcTextEl.value, "PC 코드가 복사됐어요");
  });



  // ---------- 이미지 경로 / 로고 다운로드 ----------
  var imageBasePathInput = document.getElementById("imageBasePathInput");
  imageBasePathInput.addEventListener("input", function(){
    settings.imageBasePath = imageBasePathInput.value;
    persistSettings();
    renderAll();
  });
  function renderLogoDownloadList(){
    var wrap = document.getElementById("logoDownloadList");
    if (!wrap) return;
    wrap.innerHTML = Object.keys(BRANDS).filter(function(k){ return k!=="custom"; }).map(function(k){
      var b = BRANDS[k];
      var filePath = "assets/logos/"+b.logo+".png";
      return (
        '<div class="logo-dl-item">'+
          '<img src="'+filePath+'" alt="">'+
          '<div class="ldn"><b>'+esc(b.label)+'</b><span>'+b.logo+'.png</span></div>'+
          '<a class="small-btn" href="'+filePath+'" download="'+b.logo+'.png">다운로드</a>'+
        '</div>'
      );
    }).join("");
  }



  // ---------- 다운로드 ----------
  var toastEl = document.getElementById("toast");
  function showToast(msg){
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    setTimeout(function(){ toastEl.classList.remove("show"); }, 1800);
  }


  // ---------- 이전 달 전체 불러오기 ----------
  // 직전 달 workspace의 카드/조립 순서를 깊은 복사해 현재 달에 넣는다(직전 달 원본·작업월·settings는 그대로).
  function prevMonthOf(month){
    var p = (month||"").split("-"), y = Number(p[0]), m = Number(p[1]);
    if (!y || !m) return null;
    if (m === 1){ y -= 1; m = 12; } else { m -= 1; }
    return y + "-" + (m < 10 ? "0" + m : m);
  }
  function stripIds(obj){
    return JSON.stringify(obj, function(k, v){ return k === "id" || k === "anchorId" ? undefined : v; });
  }
  // 현재 달이 "비어 있음" = 카드가 없거나, 손대지 않은 기본 카드 1개만 있는 상태
  function currentMonthIsEmpty(){
    if (!cards.length) return true;
    if (cards.length > 1) return false;
    var blank;
    try{ blank = normalizeCard(blankCard()); }catch(e){ return false; }
    return stripIds(cards[0]) === stripIds(blank);
  }
  // 저장된 카드가 최초 진입 시 생성되는 기본 카드(blankCard) 그대로인지 판별.
  // 원본을 건드리지 않도록 복사본을 같은 normalizeCard로 정규화한 뒤, id만 제외하고 전체 필드를 키 순서 무관하게 비교.
  function canonicalNoIds(v){
    if (Array.isArray(v)) return "[" + v.map(canonicalNoIds).join(",") + "]";
    if (v && typeof v === "object"){
      return "{" + Object.keys(v).filter(function(k){ return k !== "id" && k !== "anchorId" && v[k] !== undefined; }).sort().map(function(k){
        return JSON.stringify(k) + ":" + canonicalNoIds(v[k]);
      }).join(",") + "}";
    }
    return JSON.stringify(v);
  }
  function isUntouchedBlankCard(card){
    if (!card || typeof card !== "object") return false;
    try{
      var copy = normalizeCard(JSON.parse(JSON.stringify(card)));
      // 이전 버전 blankDetail의 기본값(현재 미사용 필드) — 기본값 그대로일 때만 비교에서 제외
      copy.details.forEach(function(d){ if (d && d.sectionName === "첫 결제 혜택") delete d.sectionName; });
      return canonicalNoIds(copy) === canonicalNoIds(normalizeCard(blankCard()));
    }catch(e){ return false; }
  }
  // 생성기 모달이 열려 있는 동안 배경(페이지) 스크롤 잠금 — 중첩 모달은 카운트로 처리, 마지막 모달이 닫힐 때 원래 상태로 복원
  var modalLockCount = 0, modalLockSaved = null;
  function lockPageScroll(){
    if (modalLockCount++ > 0) return;
    var root = document.documentElement, sbw = window.innerWidth - root.clientWidth;
    modalLockSaved = { overflow: root.style.overflow, paddingRight: document.body.style.paddingRight };
    root.style.overflow = "hidden";
    if (sbw > 0) document.body.style.paddingRight = sbw + "px"; // 스크롤바가 사라지며 화면이 밀리지 않게
  }
  function unlockPageScroll(){
    if (modalLockCount === 0 || --modalLockCount > 0) return;
    document.documentElement.style.overflow = modalLockSaved.overflow;
    document.body.style.paddingRight = modalLockSaved.paddingRight;
    modalLockSaved = null;
  }
  function confirmOverwrite(onConfirm){
    var modal = document.createElement("div");
    modal.className = "grid-preview-modal";
    modal.style.alignItems = "center";
    modal.innerHTML =
      '<div role="dialog" aria-modal="true" style="width:min(360px,100%);padding:24px 20px 18px;border-radius:14px;background:var(--surface);box-shadow:0 20px 60px rgba(0,0,0,.28);">'+
        '<p style="margin:0 0 18px;font-size:14px;line-height:1.5;">현재 작성 중인 내용이 있습니다. 이전 달 데이터로 덮어쓸까요?</p>'+
        '<div style="display:flex;gap:8px;justify-content:flex-end;">'+
          '<button type="button" class="copy-btn secondary" data-act="cancel">취소</button>'+
          '<button type="button" class="copy-btn" data-act="ok">덮어쓰기</button>'+
        '</div>'+
      '</div>';
    function close(){ if (modal.parentNode){ modal.parentNode.removeChild(modal); unlockPageScroll(); } }
    modal.addEventListener("click", function(e){ if (e.target === modal) close(); });
    modal.querySelector('[data-act="cancel"]').addEventListener("click", close);
    modal.querySelector('[data-act="ok"]').addEventListener("click", function(){ close(); onConfirm(); });
    document.body.appendChild(modal);
    lockPageScroll();
  }
  // 불러오기 직전 백업 / 복구 직전 임시백업 — 각 key에 월별로 가장 최근 상태 1개씩 보관(기존 monthly-v1 / -backup key는 건드리지 않음)
  var PRE_IMPORT_BACKUP_KEY = STORAGE_KEY + "-before-prev-import";
  var PRE_RESTORE_BACKUP_KEY = STORAGE_KEY + "-before-import-restore";
  function readBackupMap(key){
    var raw = localStorage.getItem(key);
    if (!raw) return {};
    var all = JSON.parse(raw);
    if (!all || typeof all !== "object" || Array.isArray(all)) throw new Error("bad backup structure"); // 구조가 다르면 덮어쓰지 않음
    return all;
  }
  function backupCurrentMonth(key, source){
    try{
      var all = readBackupMap(key);
      // 저장소에 있는 현재 월 값을 그대로 보존. 화면(메모리) 값이 다르면 함께 보관
      var r = readWorkspaces();
      if (!r.ok) return false;
      var stored = r.data && r.data[activeMonth] ? r.data[activeMonth] : null;
      var screen = JSON.parse(JSON.stringify({ cards:cards, settings:settings, assemblyOrder:assemblyOrder, navOrder:navOrder }));
      var entry = {
        month: activeMonth,
        createdAt: new Date().toISOString(),
        source: source,
        workspace: stored ? JSON.parse(JSON.stringify(stored)) : screen
      };
      if (stored && JSON.stringify(stored) !== JSON.stringify(screen)) entry.screenWorkspace = screen;
      all[activeMonth] = entry;
      var json = JSON.stringify(all);
      localStorage.setItem(key, json);
      return localStorage.getItem(key) === json;
    }catch(e){ return false; }
  }
  function backupBeforePrevImport(){ return backupCurrentMonth(PRE_IMPORT_BACKUP_KEY, "before-prev-month-import"); }
  function applyPrevMonth(prev){
    // 현재 달이 비어 있으면 백업 생략(이전 백업을 빈 상태로 덮지 않도록)
    if (!currentMonthIsEmpty() && !backupBeforePrevImport()){ alert("백업 저장에 실패해 불러오기를 중단했습니다. 현재 데이터는 그대로 유지됩니다."); return; }
    var copy = JSON.parse(JSON.stringify(prev)); // 원본과 참조 분리
    cards = copy.cards.map(function(card){
      try{ card = normalizeCard(card); }catch(e){}
      card.done = false; // 제작 완료 상태는 새 달에서 다시 검수
      return card;
    });
    assemblyOrder = normalizeAssemblyOrder(copy.assemblyOrder);
    navOrder = normalizeNavOrder(copy.navOrder);
    activeId = cards[0].id;
    saveWorkspace();
    renderAll();
    showToast("이전 달 프로모션 "+cards.length+"개를 불러왔어요");
    updateRestoreImportBtn();
  }
  var loadPrevMonthBtn = document.getElementById("loadPrevMonthBtn");
  if (loadPrevMonthBtn) loadPrevMonthBtn.addEventListener("click", function(){
    if (saveBlocked){ showToast("저장 데이터 오류로 불러올 수 없어요"); return; }
    var prevMonth = prevMonthOf(activeMonth);
    var r = readWorkspaces();
    var prev = prevMonth && r.ok && r.data ? r.data[prevMonth] : null;
    if (!prev || !Array.isArray(prev.cards) || !prev.cards.length ||
        (prev.cards.length === 1 && isUntouchedBlankCard(prev.cards[0]))){
      alert("이전 달에 저장된 프로모션이 없습니다.");
      return;
    }
    if (currentMonthIsEmpty()) applyPrevMonth(prev);
    else confirmOverwrite(function(){ applyPrevMonth(prev); });
  });

  // ---------- 이전 달에서 선택해서 가져오기 ----------
  // 이전 달 원본은 읽기만 하고 복사본만 현재 작업월 끝에 추가(기존 프로모션은 그대로). 실행 직전 기존 before-prev-import 백업 재사용
  function prevMonthCandidates(){
    var prevMonth = prevMonthOf(activeMonth);
    var r = readWorkspaces();
    var prev = prevMonth && r.ok && r.data ? r.data[prevMonth] : null;
    // 전체 불러오기와 같은 빈 달 판단(카드 없음 / 기본 카드 1개만)
    if (!prev || !Array.isArray(prev.cards) || !prev.cards.length ||
        (prev.cards.length === 1 && isUntouchedBlankCard(prev.cards[0]))) return { month:prevMonth, list:[] };
    var list = prev.cards.filter(function(c){ return c && typeof c === "object" && !isUntouchedBlankCard(c); })
      .map(function(c){ var copy = JSON.parse(JSON.stringify(c)); try{ copy = normalizeCard(copy); }catch(e){} return copy; }); // 표시/복사용 복사본(원본 불변)
    return { month:prevMonth, list:list };
  }
  function promoNameOf(c){
    var b = c.brand === "custom" ? (c.customLabel || "직접입력") : (BRANDS[c.brand] ? BRANDS[c.brand].label : "");
    return String(c.cardLabel || c.promoSectionTitle || b || "프로모션");
  }
  // 비슷한 프로모션: 같은 브랜드 + (카드명 또는 프로모션명 일치, 공백·대소문자 무시)
  function promoSimilarKeys(c){
    function n(v){ return String(v||"").replace(/\s+/g, "").toLowerCase(); }
    var brand = c.brand === "custom" ? "custom:" + n(c.customLabel) : String(c.brand||"");
    return [n(c.cardLabel), n(c.promoSectionTitle)].filter(Boolean).map(function(k){ return brand + "|" + k; });
  }
  function findSimilarCard(c, pool){
    var keys = promoSimilarKeys(c);
    return pool.filter(function(o){ return promoSimilarKeys(o).some(function(k){ return keys.indexOf(k) !== -1; }); })[0] || null;
  }
  // 새 달용 복사본: 새 id(하위 id 포함), anchorId는 현재 작업월 기준으로 다시 생성, done=false. 나머지 데이터는 그대로
  function clonePrevCard(c){
    var card = JSON.parse(JSON.stringify(c));
    card.id = uid();
    delete card.anchorId; // ensureAnchorIds()가 현재 작업월 카드 기준으로 중복 없이 생성
    card.done = false;
    if (Array.isArray(card.variants)) card.variants.forEach(function(v){ if (v && typeof v === "object") v.id = uid("v"); });
    if (Array.isArray(card.extraNotesSections)) card.extraNotesSections.forEach(function(sec){ if (sec && typeof sec === "object") sec.id = uid("ens"); });
    if (Array.isArray(card.details)) card.details.forEach(function(d){ if (d && Array.isArray(d.extraNotesSections)) d.extraNotesSections.forEach(function(sec){ if (sec && typeof sec === "object") sec.id = uid("ens"); }); });
    return card;
  }
  function importPickedCards(picked){
    var wasEmpty = currentMonthIsEmpty();
    // 기존 전체 불러오기와 같은 규칙: 현재 달이 비어 있지 않으면 before-prev-import 백업 1회(실패 시 중단)
    if (!wasEmpty && !backupBeforePrevImport()){ alert("백업 저장에 실패해 가져오기를 중단했습니다. 현재 데이터는 그대로 유지됩니다."); return; }
    var before = { cards:cards, activeId:activeId };
    var copies = picked.map(clonePrevCard);
    cards = (wasEmpty ? [] : cards.slice()).concat(copies); // 빈 달(기본 카드 1개)이면 기본 카드만 대체, 아니면 뒤에 추가
    try{ ensureAnchorIds(); }catch(e){}
    activeId = copies[0].id;
    saveWorkspace();
    var ok = false;
    try{ var r = readWorkspaces(); ok = !!(r.ok && r.data && r.data[activeMonth] && r.data[activeMonth].cards.length === cards.length); }catch(e){}
    if (!ok){
      cards = before.cards; activeId = before.activeId; // 저장 실패 시 화면도 원래대로(저장소는 변경되지 않음)
      setSaveStatus(false, "저장 실패 · 가져오기를 취소했어요");
      alert("저장에 실패해 가져오기를 취소했습니다. 현재 데이터는 그대로 유지됩니다.");
      return;
    }
    igActiveTab = null; igSelectedId = activeId;
    renderAll();
    updateRestoreImportBtn();
    showToast(copies.length + "개 프로모션을 가져왔습니다.");
  }
  function smallModal(html){
    var modal = document.createElement("div");
    modal.className = "grid-preview-modal";
    modal.style.alignItems = "center";
    modal.innerHTML = '<div role="dialog" aria-modal="true" class="pick-dialog">'+html+'</div>';
    modal.close = function(){ if (modal.parentNode){ modal.parentNode.removeChild(modal); unlockPageScroll(); } };
    modal.addEventListener("click", function(e){ if (e.target === modal) modal.close(); });
    document.body.appendChild(modal);
    lockPageScroll();
    return modal;
  }
  function confirmSimilar(dups, onAddAll, onSkip){
    var m = smallModal(
      '<p class="pick-title">이미 비슷한 프로모션이 있습니다.</p>'+
      '<ul class="pick-dup-list">'+dups.map(function(d){ return '<li>'+esc(promoNameOf(d.src))+' <span>↔ 현재: '+esc(promoNameOf(d.existing))+'</span></li>'; }).join("")+'</ul>'+
      '<div class="pick-actions">'+
        '<button type="button" class="copy-btn secondary" data-act="skip">건너뛰기</button>'+
        '<button type="button" class="copy-btn" data-act="add">그래도 추가</button>'+
      '</div>');
    m.querySelector('[data-act="skip"]').addEventListener("click", function(){ m.close(); onSkip(); });
    m.querySelector('[data-act="add"]').addEventListener("click", function(){ m.close(); onAddAll(); });
  }
  var pickPrevMonthBtn = document.getElementById("pickPrevMonthBtn");
  if (pickPrevMonthBtn) pickPrevMonthBtn.addEventListener("click", function(){
    if (saveBlocked){ showToast("저장 데이터 오류로 불러올 수 없어요"); return; }
    var cand = prevMonthCandidates();
    if (!cand.list.length){ showToast("이전 달("+(cand.month||"-")+")에 가져올 프로모션이 없습니다."); return; }
    var pool = currentMonthIsEmpty() ? [] : cards;
    var m = smallModal(
      '<p class="pick-title">이전 달에서 선택 <span>'+esc(cand.month)+' · '+cand.list.length+'개</span></p>'+
      '<label class="pick-all"><input type="checkbox" data-pick-all> 전체 선택</label>'+
      '<div class="pick-list">'+cand.list.map(function(c, i){
        var similar = findSimilarCard(c, pool);
        return '<label class="pick-row"><input type="checkbox" data-pick="'+i+'">'+
          '<span class="pick-name">'+esc(promoNameOf(c))+'</span>'+
          '<span class="pick-meta">'+esc(navTabOf(c))+' · '+(c.done ? "완료" : "작성 중")+(similar ? ' · <em>비슷한 프로모션 있음</em>' : '')+'</span>'+
        '</label>';
      }).join("")+'</div>'+
      '<div class="pick-actions">'+
        '<button type="button" class="copy-btn secondary" data-act="cancel">취소</button>'+
        '<button type="button" class="copy-btn" data-act="ok" disabled>선택한 프로모션 가져오기</button>'+
      '</div>');
    var boxes = Array.prototype.slice.call(m.querySelectorAll("[data-pick]"));
    var allBox = m.querySelector("[data-pick-all]");
    var okBtn = m.querySelector('[data-act="ok"]');
    function sync(){
      var n = boxes.filter(function(b){ return b.checked; }).length;
      okBtn.disabled = !n;
      okBtn.textContent = n ? "선택한 프로모션 가져오기 ("+n+")" : "선택한 프로모션 가져오기";
      allBox.checked = n === boxes.length;
    }
    boxes.forEach(function(b){ b.addEventListener("change", sync); });
    allBox.addEventListener("change", function(){ boxes.forEach(function(b){ b.checked = allBox.checked; }); sync(); });
    m.querySelector('[data-act="cancel"]').addEventListener("click", m.close);
    okBtn.addEventListener("click", function(){
      var picked = boxes.filter(function(b){ return b.checked; }).map(function(b){ return cand.list[Number(b.getAttribute("data-pick"))]; });
      if (!picked.length) return;
      m.close();
      var curPool = currentMonthIsEmpty() ? [] : cards;
      var dups = picked.map(function(c){ return { src:c, existing:findSimilarCard(c, curPool) }; }).filter(function(d){ return d.existing; });
      if (!dups.length){ importPickedCards(picked); return; }
      confirmSimilar(dups, function(){ importPickedCards(picked); }, function(){
        var rest = picked.filter(function(c){ return !dups.some(function(d){ return d.src === c; }); });
        if (rest.length) importPickedCards(rest);
        else showToast("가져온 프로모션이 없습니다.");
      });
    });
  });

  // ---------- 불러오기 전 상태로 복구 ----------
  // 현재 작업월의 "before-prev-month-import" 백업을 그대로 되돌린다(작업월/다른 월은 그대로).
  function preImportBackupFor(month){
    try{
      var entry = readBackupMap(PRE_IMPORT_BACKUP_KEY)[month];
      if (entry && entry.month === month && entry.workspace && Array.isArray(entry.workspace.cards) && entry.workspace.cards.length) return entry;
    }catch(e){}
    return null;
  }
  var restoreImportBtn = document.getElementById("restoreImportBtn");
  function updateRestoreImportBtn(){
    if (!restoreImportBtn) return;
    var entry = preImportBackupFor(activeMonth);
    restoreImportBtn.disabled = !entry;
    restoreImportBtn.title = entry ? "백업 시각: " + new Date(entry.createdAt || entry.savedAt).toLocaleString() : "복구할 백업이 없습니다.";
  }
  if (restoreImportBtn) restoreImportBtn.addEventListener("click", function(){
    if (saveBlocked){ showToast("저장 데이터 오류로 복구할 수 없어요"); return; }
    var entry = preImportBackupFor(activeMonth);
    if (!entry){
      var other = [];
      try{ other = Object.keys(readBackupMap(PRE_IMPORT_BACKUP_KEY)).sort(); }catch(e){}
      alert(other.length ? "현재 작업월("+activeMonth+")의 불러오기 전 백업이 없습니다.\n백업이 있는 월: "+other.join(", ")+"\n해당 월로 이동한 뒤 복구해주세요." : "복구할 백업이 없습니다.");
      updateRestoreImportBtn();
      return;
    }
    if (!confirm("현재 내용을 불러오기 전 상태로 되돌릴까요?")) return;
    if (!backupCurrentMonth(PRE_RESTORE_BACKUP_KEY, "before-import-restore")){
      alert("임시백업 저장에 실패해 복구를 중단했습니다. 현재 데이터는 그대로 유지됩니다.");
      return;
    }
    var ws = JSON.parse(JSON.stringify(entry.workspace)); // 백업 원본과 참조 분리
    cards = ws.cards.map(function(card){
      try{ return normalizeCard(card); }catch(e){ return card; }
    });
    settings = Object.assign(defaultSettings(activeMonth), ws.settings||{});
    assemblyOrder = normalizeAssemblyOrder(ws.assemblyOrder);
    navOrder = normalizeNavOrder(ws.navOrder);
    activeId = cards[0].id;
    saveWorkspace();
    imageBasePathInput.value = settings.imageBasePath || "";
    renderAll();
    updateRestoreImportBtn();
    showToast("불러오기 전 상태로 복구했어요 ("+cards.length+"개)");
  });
  workMonthInput.addEventListener("change", updateRestoreImportBtn);

  // ---------- HTML에서 작업 불러오기 ----------
  // PC HTML 기준. 붙여넣은 HTML의 생성기 데이터(1순위 script#wc-generator-data, 2순위 WC_GENERATOR_DATA comment)만 읽는다 — 출력 DOM 역분석 없음.
  // 검증을 모두 통과하고 확인한 뒤에만: 현재 상태 백업(before-html-import) → 저장소의 해당 작업월에 원본 workspace 그대로 기록 → 기존 loadWorkspace로 불러오기
  var PRE_HTML_IMPORT_BACKUP_KEY = STORAGE_KEY + "-before-html-import";
  var GENERATOR_DATA_NOT_FOUND = "생성기 데이터가 포함된 HTML이 아닙니다.";
  function isPlainObject(v){ return !!v && typeof v === "object" && !Array.isArray(v); }
  function validateGeneratorPayload(p){
    if (!isPlainObject(p) || p.format !== GENERATOR_DATA_FORMAT) return "생성기 데이터 형식이 아닙니다.";
    if (typeof p.version !== "number" || p.version < 1) return "생성기 데이터 버전을 확인할 수 없습니다.";
    if (p.version > GENERATOR_DATA_VERSION) return "현재 생성기보다 새 버전에서 만든 데이터입니다. 생성기를 새로고침한 뒤 다시 시도해주세요.";
    if (typeof p.month !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(p.month)) return "작업월 정보가 올바르지 않습니다.";
    var ws = p.workspace;
    if (!isPlainObject(ws)) return "workspace 데이터가 없습니다.";
    if (!Array.isArray(ws.cards)) return "프로모션(cards) 데이터가 배열이 아닙니다.";
    if (!ws.cards.length) return "프로모션이 비어 있습니다.";
    if (ws.cards.length > 500) return "프로모션 개수가 비정상적으로 많습니다.";
    var ids = {};
    for (var i = 0; i < ws.cards.length; i++){
      var c = ws.cards[i], n = "프로모션 " + (i + 1) + ": ";
      if (!isPlainObject(c)) return n + "데이터 구조가 올바르지 않습니다.";
      if (typeof c.id !== "string" || !c.id) return n + "id가 없습니다.";
      if (ids[c.id]) return n + "id가 중복됩니다.";
      ids[c.id] = true;
      if (c.details !== undefined && !Array.isArray(c.details)) return n + "상세내용(details)이 배열이 아닙니다.";
      if (c.extraNotesSections !== undefined && !Array.isArray(c.extraNotesSections)) return n + "추가 유의사항이 배열이 아닙니다.";
      if (c.done !== undefined && typeof c.done !== "boolean") return n + "완료 상태 값이 올바르지 않습니다.";
    }
    if (ws.settings !== undefined && !isPlainObject(ws.settings)) return "settings 데이터가 올바르지 않습니다.";
    if (ws.settings && ws.settings.navHiddenTabs !== undefined && !Array.isArray(ws.settings.navHiddenTabs)) return "네비 노출 설정이 올바르지 않습니다.";
    if (ws.assemblyOrder !== undefined && ws.assemblyOrder !== null && typeof ws.assemblyOrder !== "object") return "조립 순서(assemblyOrder)가 올바르지 않습니다.";
    if (ws.navOrder !== undefined && ws.navOrder !== null && !isPlainObject(ws.navOrder)) return "네비 순서(navOrder)가 올바르지 않습니다.";
    if (ws.cards.every(isUntouchedBlankCard)) return "불러올 작업 내용이 없습니다(기본 프로모션만 있음).";
    return null;
  }
  function extractGeneratorPayload(html){
    var src = String(html || ""), found = [];
    var s = src.match(/<script\b[^>]*\bid\s*=\s*["']?wc-generator-data["']?[^>]*>([\s\S]*?)<\/script\s*>/i);
    if (s) found.push(s[1]);
    var c = src.match(/WC_GENERATOR_DATA_START([\s\S]*?)WC_GENERATOR_DATA_END/);
    if (c) found.push(c[1]);
    if (!found.length) return { error: GENERATOR_DATA_NOT_FOUND };
    var firstError = null;
    for (var i = 0; i < found.length; i++){ // script가 깨졌으면 comment로 재시도
      var p, err;
      try{ p = JSON.parse(found[i].trim()); err = validateGeneratorPayload(p); }
      catch(e){ err = "생성기 데이터(JSON)를 읽을 수 없습니다."; }
      if (!err) return { payload: p, source: i === 0 && s ? "script" : "comment" };
      if (!firstError) firstError = err;
    }
    return { error: firstError };
  }
  // 기존 backupCurrentMonth와 같은 형식/키 패턴(월별 최근 1개). 현재 작업월은 그대로 재사용, 불러올 월이 다르면 그 월의 저장값도 보관
  function backupBeforeHtmlImport(month){
    if (!backupCurrentMonth(PRE_HTML_IMPORT_BACKUP_KEY, "before-html-import")) return false;
    if (month === activeMonth) return true;
    try{
      var r = readWorkspaces();
      if (!r.ok) return false;
      var stored = r.data && r.data[month];
      if (!stored) return true; // 불러올 월에 기존 데이터 없음
      var all = readBackupMap(PRE_HTML_IMPORT_BACKUP_KEY);
      all[month] = { month: month, createdAt: new Date().toISOString(), source: "before-html-import", workspace: JSON.parse(JSON.stringify(stored)) };
      var json = JSON.stringify(all);
      localStorage.setItem(PRE_HTML_IMPORT_BACKUP_KEY, json);
      return localStorage.getItem(PRE_HTML_IMPORT_BACKUP_KEY) === json;
    }catch(e){ return false; }
  }
  function applyGeneratorPayload(p){
    var r = readWorkspaces();
    if (!r.ok) return false;
    var workspaces = r.data || {};
    var ws = JSON.parse(JSON.stringify(p.workspace)); // 원본 구조 그대로(저장용 4개 키만)
    workspaces[p.month] = { cards: ws.cards, settings: ws.settings, assemblyOrder: ws.assemblyOrder, navOrder: ws.navOrder };
    var json = JSON.stringify(workspaces);
    try{
      localStorage.setItem(STORAGE_KEY, json);
      if (localStorage.getItem(STORAGE_KEY) !== json) throw new Error("verify failed");
    }catch(e){
      try{ if (r.raw) localStorage.setItem(STORAGE_KEY, r.raw); }catch(e2){}
      return false;
    }
    loadWorkspace(p.month); // 기존 작업월 불러오기와 동일(작업월 표시/활성 월 저장 포함)
    imageBasePathInput.value = settings.imageBasePath || "";
    igActiveTab = null; igSelectedId = activeId;
    renderAll();
    updateRestoreImportBtn();
    return true;
  }
  var htmlImportBtn = document.getElementById("htmlImportBtn");
  if (htmlImportBtn) htmlImportBtn.addEventListener("click", function(){
    if (saveBlocked){ showToast("저장 데이터 오류로 불러올 수 없어요"); return; }
    if (igEditor) igCloseEditor(true);
    var m = smallModal(
      '<p class="pick-title">HTML에서 작업 불러오기</p>'+
      '<p class="html-import-guide">이슈코드에 등록된 PC HTML 전체를 붙여넣으세요.</p>'+
      '<textarea class="code-textarea html-import-text" data-html-import-text wrap="off" spellcheck="false" placeholder="PC HTML 전체를 붙여넣으세요."></textarea>'+
      '<p class="html-import-error" data-html-import-error hidden></p>'+
      '<div class="pick-actions">'+
        '<button type="button" class="copy-btn secondary" data-act="cancel">취소</button>'+
        '<button type="button" class="copy-btn" data-act="ok">불러오기</button>'+
      '</div>');
    m.firstChild.classList.add("html-import-dialog");
    var ta = m.querySelector("[data-html-import-text]");
    var errEl = m.querySelector("[data-html-import-error]");
    function fail(msg){ errEl.textContent = msg; errEl.hidden = false; }
    ta.addEventListener("input", function(){ errEl.hidden = true; });
    m.querySelector('[data-act="cancel"]').addEventListener("click", m.close);
    m.querySelector('[data-act="ok"]').addEventListener("click", function(){
      if (!ta.value.trim()){ fail("붙여넣은 내용이 없습니다."); return; }
      var res = extractGeneratorPayload(ta.value);
      if (res.error){ fail(res.error); return; } // 아무것도 변경하지 않음
      var p = res.payload, list = p.workspace.cards;
      var doneCount = list.filter(function(c){ return c.done === true; }).length;
      var msg = "현재 작업월 데이터를 HTML에 포함된 작업 상태로 불러옵니다.\n\n"+
        p.month + " / 프로모션 " + list.length + "개 (완료 " + doneCount + "개)를 불러옵니다." +
        (p.month !== activeMonth ? "\n작업월이 " + activeMonth + " → " + p.month + "(으)로 바뀝니다." : "") +
        "\n\n현재 데이터는 불러오기 전에 백업됩니다.";
      if (!confirm(msg)) return;
      saveWorkspace(); // 화면(메모리) 값을 먼저 저장소에 반영한 뒤 백업
      if (!backupBeforeHtmlImport(p.month)){ fail("백업 저장에 실패해 불러오기를 중단했습니다. 현재 데이터는 그대로 유지됩니다."); return; }
      if (!applyGeneratorPayload(p)){ fail("저장에 실패해 불러오기를 중단했습니다. 현재 데이터는 그대로 유지됩니다."); return; }
      m.close();
      showToast(p.month + " 작업을 불러왔어요 (프로모션 " + cards.length + "개)");
    });
    ta.focus();
  });

  // ---------- 작업 파일 저장 / 불러오기 (내 PC 파일에 덮어쓰기) ----------
  // 크롬 File System Access API: 처음 한 번 저장할 파일을 고르면, 이후 [저장] / Cmd(Ctrl)+S 마다 그 파일에 바로 덮어쓴다.
  // 고른 파일(handle)은 IndexedDB에 보관해 앱을 다시 열어도 같은 파일에 저장(크롬 재시작 후 첫 저장 때 권한 확인 1회).
  // 지원하지 않는 브라우저는 .json 다운로드로 대체. 자동 저장(localStorage)은 그대로 유지
  var WORK_FILE_FORMAT = "wc-generator-workfile";
  var WORK_FILE_VERSION = 1;
  var PRE_FILE_IMPORT_BACKUP_KEY = STORAGE_KEY + "-before-file-import";
  var FS_SUPPORTED = typeof window.showSaveFilePicker === "function" && typeof window.showOpenFilePicker === "function";
  var WORK_FILE_TYPES = [{ description: "결제혜택 작업 파일", accept: { "application/json": [".json"] } }];
  var workFileHandle = null;       // 현재 저장 대상 파일
  var workFileSavedJson = null;    // 마지막으로 파일에 기록한 작업 데이터(변경 여부 비교용)
  var workFileSavedAt = null;
  var fileStatusEl = document.getElementById("fileStatus");
  function pad2(n){ return (n < 10 ? "0" : "") + n; }
  function workFileName(){
    var d = new Date();
    return "wc-benefit_" + d.getFullYear() + pad2(d.getMonth()+1) + pad2(d.getDate()) + ".json";
  }
  // handle 보관용 IndexedDB(키 1개)
  function fsDb(){
    return new Promise(function(res, rej){
      var req = indexedDB.open("wc-benefit-workfile", 1);
      req.onupgradeneeded = function(){ req.result.createObjectStore("handles"); };
      req.onsuccess = function(){ res(req.result); };
      req.onerror = function(){ rej(req.error); };
    });
  }
  function fsHandleGet(){
    return fsDb().then(function(db){ return new Promise(function(res){
      var r = db.transaction("handles").objectStore("handles").get("workfile");
      r.onsuccess = function(){ res(r.result || null); }; r.onerror = function(){ res(null); };
    }); }).catch(function(){ return null; });
  }
  function fsHandleSet(h){
    return fsDb().then(function(db){ return new Promise(function(res){
      var tx = db.transaction("handles", "readwrite");
      tx.objectStore("handles").put(h, "workfile");
      tx.oncomplete = function(){ res(true); }; tx.onerror = function(){ res(false); };
    }); }).catch(function(){ return false; });
  }
  // 파일에 넣을 작업월(아무것도 입력하지 않은 빈 달 제외)
  function workFileWorkspaces(){
    var r = readWorkspaces();
    if (!r.ok) return null;
    var all = r.data || {}, out = {};
    Object.keys(all).sort().forEach(function(m){
      var ws = all[m];
      if (ws && Array.isArray(ws.cards) && ws.cards.length && !ws.cards.every(isUntouchedBlankCard)) out[m] = ws;
    });
    return out;
  }
  function updateFileStatus(){
    if (!fileStatusEl) return;
    if (!workFileHandle){ fileStatusEl.textContent = FS_SUPPORTED ? "저장 파일 없음" : ""; fileStatusEl.title = ""; fileStatusEl.classList.remove("dirty"); return; }
    var dirty = false;
    if (workFileSavedJson !== null){
      var ws = workFileWorkspaces();
      dirty = !!ws && JSON.stringify(ws) !== workFileSavedJson;
    }
    var when = workFileSavedAt ? " · " + pad2(workFileSavedAt.getHours()) + ":" + pad2(workFileSavedAt.getMinutes()) + " 저장" : "";
    fileStatusEl.textContent = workFileHandle.name + (workFileSavedJson === null ? "" : dirty ? " · 저장 안 된 변경 있음" : when);
    fileStatusEl.title = "저장 파일: " + workFileHandle.name;
    fileStatusEl.classList.toggle("dirty", dirty);
  }
  // saveWorkspace(자동 저장) 직후 호출 — 파일과 달라졌는지 표시만 갱신
  var fileStatusTimer = null;
  function onWorkspaceSaved(){
    if (!fileStatusEl || !workFileHandle) return;
    clearTimeout(fileStatusTimer);
    fileStatusTimer = setTimeout(updateFileStatus, 300);
  }
  function ensureWritePermission(h){
    if (!h.queryPermission) return Promise.resolve(true);
    return h.queryPermission({ mode: "readwrite" }).then(function(p){
      if (p === "granted") return true;
      return h.requestPermission({ mode: "readwrite" }).then(function(p2){ return p2 === "granted"; });
    });
  }
  function writeWorkFile(h, ws){
    var text = JSON.stringify({ format: WORK_FILE_FORMAT, version: WORK_FILE_VERSION, savedAt: new Date().toISOString(), activeMonth: activeMonth, workspaces: ws }, null, 2);
    return h.createWritable().then(function(w){
      return w.write(text).then(function(){ return w.close(); });
    });
  }
  var workFileSaving = false;
  // saveAs: true면 저장할 파일을 새로 고름
  function saveToWorkFile(saveAs){
    if (workFileSaving) return;
    if (igEditor) igCloseEditor(true);
    saveWorkspace(); // 화면(메모리) 값을 먼저 저장소에 반영
    var ws = workFileWorkspaces();
    if (!ws){ alert("저장 데이터를 읽을 수 없어 파일로 저장하지 못했습니다."); return; }
    var count = Object.keys(ws).length;
    if (!count){ showToast("저장할 작업 내용이 없어요"); return; }
    if (!FS_SUPPORTED){ // 다른 브라우저: 다운로드로 대체
      var text = JSON.stringify({ format: WORK_FILE_FORMAT, version: WORK_FILE_VERSION, savedAt: new Date().toISOString(), activeMonth: activeMonth, workspaces: ws }, null, 2);
      exportDownload(new Blob([text], { type: "application/json" }), workFileName());
      showToast("작업 파일을 다운로드했어요 (" + count + "개월)");
      return;
    }
    workFileSaving = true;
    var pick = (!saveAs && workFileHandle)
      ? Promise.resolve(workFileHandle)
      : window.showSaveFilePicker({ suggestedName: workFileHandle ? workFileHandle.name : workFileName(), types: WORK_FILE_TYPES });
    var target;
    pick.then(function(h){
      target = h;
      return ensureWritePermission(h);
    }).then(function(ok){
      if (!ok) throw new Error("permission");
      return writeWorkFile(target, ws);
    }).then(function(){
      var changed = workFileHandle !== target;
      workFileHandle = target;
      workFileSavedJson = JSON.stringify(ws);
      workFileSavedAt = new Date();
      if (changed) fsHandleSet(target);
      updateFileStatus();
      showToast(target.name + "에 저장했어요 (" + count + "개월)");
    }).catch(function(e){
      if (e && e.name === "AbortError") return; // 파일 선택 취소
      if (e && e.message === "permission"){ showToast("파일 수정 권한이 없어 저장하지 못했어요"); return; }
      if (e && e.name === "NotFoundError"){ // 파일이 옮겨졌거나 지워짐 → 다시 고르기
        workFileHandle = null; workFileSavedJson = null; updateFileStatus();
        alert("저장 파일을 찾을 수 없습니다(이동/삭제됨). 저장할 파일을 다시 선택해주세요.");
        return;
      }
      alert("파일 저장에 실패했습니다.\n" + (e && e.message ? e.message : e));
    }).then(function(){ workFileSaving = false; });
  }
  // 월별 저장: 현재 작업월만 별도 파일(예: 2612_결제혜택.json)로 저장. 저장 대상 파일(Ctrl+S)은 바꾸지 않음
  function saveMonthFile(){
    if (workFileSaving) return;
    if (igEditor) igCloseEditor(true);
    saveWorkspace();
    var all = workFileWorkspaces();
    if (!all){ alert("저장 데이터를 읽을 수 없어 파일로 저장하지 못했습니다."); return; }
    var month = activeMonth, ws = all[month];
    if (!ws){ showToast(month + "에 저장할 작업 내용이 없어요"); return; }
    var one = {}; one[month] = ws;
    var text = JSON.stringify({ format: WORK_FILE_FORMAT, version: WORK_FILE_VERSION, scope: "month", savedAt: new Date().toISOString(), activeMonth: month, workspaces: one }, null, 2);
    var name = exportMonthPrefix() + "_결제혜택.json";
    if (!FS_SUPPORTED){
      exportDownload(new Blob([text], { type: "application/json" }), name);
      showToast(month + " 작업을 다운로드했어요");
      return;
    }
    workFileSaving = true;
    var target;
    window.showSaveFilePicker({ suggestedName: name, types: WORK_FILE_TYPES }).then(function(h){
      target = h;
      return h.createWritable();
    }).then(function(w){
      return w.write(text).then(function(){ return w.close(); });
    }).then(function(){
      showToast(month + " 작업을 " + target.name + "에 저장했어요");
    }).catch(function(e){
      if (e && e.name === "AbortError") return;
      alert("파일 저장에 실패했습니다.\n" + (e && e.message ? e.message : e));
    }).then(function(){ workFileSaving = false; });
  }
  // 파일 내용 검증 — 작업월마다 HTML 불러오기와 같은 검증(validateGeneratorPayload). 하나라도 틀리면 아무것도 바꾸지 않음
  function parseWorkFile(text){
    var p;
    try{ p = JSON.parse(text); }catch(e){ return { error: "JSON 파일을 읽을 수 없습니다." }; }
    if (!isPlainObject(p) || p.format !== WORK_FILE_FORMAT) return { error: "이 생성기에서 저장한 작업 파일이 아닙니다." };
    if (typeof p.version !== "number" || p.version > WORK_FILE_VERSION) return { error: "현재 생성기보다 새 버전에서 만든 파일입니다. 새로고침한 뒤 다시 시도해주세요." };
    if (!isPlainObject(p.workspaces)) return { error: "작업 데이터가 없습니다." };
    var months = Object.keys(p.workspaces).sort();
    if (!months.length) return { error: "작업 데이터가 없습니다." };
    for (var i = 0; i < months.length; i++){
      var err = validateGeneratorPayload({ format: GENERATOR_DATA_FORMAT, version: GENERATOR_DATA_VERSION, month: months[i], workspace: p.workspaces[months[i]] });
      if (err) return { error: months[i] + ": " + err };
    }
    return { payload: p, months: months };
  }
  // 성공하면 true. 실패/취소 시 현재 데이터는 그대로
  function importWorkFileText(text, fileName){
    var res = parseWorkFile(text);
    if (res.error){ alert("불러오기 실패\n\n" + res.error + "\n\n현재 데이터는 그대로 유지됩니다."); return false; }
    var p = res.payload, months = res.months;
    var target = months.indexOf(p.activeMonth) >= 0 ? p.activeMonth : months[months.length - 1];
    var savedAt = p.savedAt ? new Date(p.savedAt) : null;
    var msg = (fileName ? fileName + " " : "작업 파일을 ") + "불러옵니다.\n\n" +
      (savedAt && !isNaN(savedAt) ? "저장 시각: " + savedAt.toLocaleString("ko-KR") + "\n" : "") +
      "작업월: " + months.join(", ") + "\n\n" +
      "파일에 있는 작업월은 파일 내용으로 바뀌고, 파일에 없는 작업월은 그대로 유지됩니다.\n" +
      "현재 저장 데이터 전체는 불러오기 전에 백업됩니다.";
    if (!confirm(msg)) return false;
    saveWorkspace(); // 화면 값을 저장소에 반영한 뒤 백업
    var r = readWorkspaces();
    if (!r.ok){ alert("저장 데이터를 읽을 수 없어 불러오기를 중단했습니다."); return false; }
    try{ // 현재 저장소 전체 백업(가장 최근 1개)
      var backup = JSON.stringify({ createdAt: new Date().toISOString(), source: "before-file-import", workspaces: r.data || {} });
      localStorage.setItem(PRE_FILE_IMPORT_BACKUP_KEY, backup);
      if (localStorage.getItem(PRE_FILE_IMPORT_BACKUP_KEY) !== backup) throw new Error("verify failed");
    }catch(e){ alert("백업 저장에 실패해 불러오기를 중단했습니다. 현재 데이터는 그대로 유지됩니다."); return false; }
    var workspaces = r.data || {};
    months.forEach(function(m){
      var ws = JSON.parse(JSON.stringify(p.workspaces[m]));
      workspaces[m] = { cards: ws.cards, settings: ws.settings, assemblyOrder: ws.assemblyOrder, navOrder: ws.navOrder };
    });
    var json = JSON.stringify(workspaces);
    try{
      localStorage.setItem(STORAGE_KEY, json);
      if (localStorage.getItem(STORAGE_KEY) !== json) throw new Error("verify failed");
    }catch(e){
      try{ if (r.raw) localStorage.setItem(STORAGE_KEY, r.raw); }catch(e2){}
      alert("저장에 실패해 불러오기를 중단했습니다. 현재 데이터는 그대로 유지됩니다.");
      return false;
    }
    loadWorkspace(target);
    imageBasePathInput.value = settings.imageBasePath || "";
    igActiveTab = null; igSelectedId = activeId;
    renderAll();
    updateRestoreImportBtn();
    showToast("작업 파일을 불러왔어요 (" + months.length + "개월, 현재 " + target + ")");
    return true;
  }
  var fileSaveBtn = document.getElementById("fileSaveBtn");
  var fileSaveMonthBtn = document.getElementById("fileSaveMonthBtn");
  var fileLoadBtn = document.getElementById("fileLoadBtn");
  var fileLoadInput = document.getElementById("fileLoadInput");
  if (fileSaveBtn) fileSaveBtn.addEventListener("click", function(){ saveToWorkFile(false); });
  if (fileSaveMonthBtn) fileSaveMonthBtn.addEventListener("click", saveMonthFile);
  document.addEventListener("keydown", function(e){
    if ((e.metaKey || e.ctrlKey) && !e.altKey && (e.key === "s" || e.key === "S")){
      e.preventDefault(); // 브라우저 "페이지 저장" 대신 작업 파일 저장
      if (e.shiftKey) saveMonthFile(); else saveToWorkFile(false);
    }
  });
  if (fileLoadBtn) fileLoadBtn.addEventListener("click", function(){
    if (saveBlocked){ showToast("저장 데이터 오류로 불러올 수 없어요"); return; }
    if (igEditor) igCloseEditor(true);
    if (FS_SUPPORTED){
      var picked;
      window.showOpenFilePicker({ types: WORK_FILE_TYPES, multiple: false }).then(function(hs){
        picked = hs[0];
        return picked.getFile();
      }).then(function(file){ return file.text(); }).then(function(text){
        if (!importWorkFileText(text, picked.name)) return;
        // 월별 저장 파일은 불러오기만(저장 대상은 그대로). 전체 작업 파일은 이후 저장 대상으로 사용
        try{ if (JSON.parse(text).scope === "month"){ updateFileStatus(); return; } }catch(e){}
        workFileHandle = picked;
        // 불러온 직후 상태를 기준으로 비교(불러오며 채워지는 anchorId 등 정규화 차이는 변경으로 보지 않음)
        var cur = workFileWorkspaces();
        workFileSavedJson = cur ? JSON.stringify(cur) : null;
        workFileSavedAt = null;
        fsHandleSet(picked);
        updateFileStatus();
      }).catch(function(e){
        if (e && e.name === "AbortError") return;
        alert("파일을 읽을 수 없습니다.\n" + (e && e.message ? e.message : e));
      });
      return;
    }
    if (!fileLoadInput) return;
    fileLoadInput.value = ""; // 같은 파일을 다시 골라도 change가 발생하도록
    fileLoadInput.click();
  });
  if (fileLoadInput) fileLoadInput.addEventListener("change", function(){
    var file = fileLoadInput.files && fileLoadInput.files[0];
    if (!file) return;
    file.text().then(function(text){ importWorkFileText(text, file.name); }, function(){ alert("파일을 읽을 수 없습니다."); });
  });
  // 앱을 다시 열면 마지막 저장 파일을 이어서 사용
  if (FS_SUPPORTED) fsHandleGet().then(function(h){
    if (h && !workFileHandle) workFileHandle = h;
    updateFileStatus();
  });
  else updateFileStatus();

  // ---------- 상단 드롭다운(불러오기 ▾ / 데이터 관리 ▾): 표시만 담당, 안의 버튼 동작은 기존 핸들러 그대로 ----------
  (function setupWorkBarMenus(){
    var menus = Array.prototype.slice.call(document.querySelectorAll(".wb-menu"));
    function closeAll(except){
      menus.forEach(function(m){
        if (m === except) return;
        var list = m.querySelector(".wb-menu-list"), t = m.querySelector(".wb-menu-toggle");
        if (list) list.hidden = true;
        if (t) t.setAttribute("aria-expanded", "false");
      });
    }
    menus.forEach(function(m){
      var t = m.querySelector(".wb-menu-toggle"), list = m.querySelector(".wb-menu-list");
      if (!t || !list) return;
      t.addEventListener("click", function(e){
        e.stopPropagation();
        var open = list.hidden;
        closeAll(m);
        list.hidden = !open;
        t.setAttribute("aria-expanded", open ? "true" : "false");
      });
      // 항목 클릭: 항목 자체의 기존 핸들러가 먼저 실행된 뒤 메뉴만 닫음
      list.addEventListener("click", function(e){ if (e.target.closest(".wb-menu-item")) closeAll(); });
    });
    document.addEventListener("click", function(e){ if (!e.target.closest(".wb-menu")) closeAll(); });
    document.addEventListener("keydown", function(e){ if (e.key === "Escape") closeAll(); });
  })();

  // ---------- 전체 데이터 내보내기(백업) / 가져오기(복원) ----------
  // 로컬(localhost)과 배포 사이트는 localStorage가 분리돼 있어 이 앱이 쓰는 key 전체를 JSON 한 파일로 옮긴다.
  // 대상 key: "wc-banner"로 시작하는 모든 key(월별 데이터·작업월·자동 백업 등) + cardBannerSetData(카드사 배너 탭).
  // 값은 localStorage 문자열 그대로 저장/복원(구조·key 이름 변경 없음).
  // 안전장치: 파일 검사 → 현재 데이터 자동 백업 다운로드 → 요약 확인 → 적용(실패 시 원래 값으로 되돌림) → 저장 중지 후 새로고침
  var APP_BACKUP_FORMAT = "wc-app-backup";
  var APP_BACKUP_VERSION = 1;
  function isAppDataKey(k){ return typeof k === "string" && (k.indexOf("wc-banner") === 0 || k === "cardBannerSetData"); }
  function appDataSnapshot(){
    var out = {};
    for (var i = 0; i < localStorage.length; i++){
      var k = localStorage.key(i);
      if (isAppDataKey(k)) out[k] = localStorage.getItem(k);
    }
    return out;
  }
  function appBackupStamp(withTime){
    var d = new Date();
    return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + (withTime ? "_" + pad2(d.getHours()) + pad2(d.getMinutes()) + pad2(d.getSeconds()) : "");
  }
  function downloadAppBackup(suffix){
    if (storageReady && !saveBlocked){ try{ saveWorkspace(); }catch(e){} } // 화면의 최신 작업 내용을 먼저 저장소에 반영
    var keys = appDataSnapshot();
    var payload = { format:APP_BACKUP_FORMAT, version:APP_BACKUP_VERSION, exportedAt:new Date().toISOString(), origin:location.origin, keys:keys };
    var name = "W_card_promotion_backup_" + appBackupStamp(!!suffix) + (suffix ? "_" + suffix : "") + ".json";
    exportDownload(new Blob([JSON.stringify(payload, null, 2)], { type:"application/json" }), name);
    return { name:name, count:Object.keys(keys).length };
  }
  function parseMonthly(raw){ try{ var d = JSON.parse(raw); return d && typeof d === "object" && !Array.isArray(d) ? d : null; }catch(e){ return null; } }
  function monthSummary(raw){
    var d = parseMonthly(raw);
    if (!d) return [];
    return Object.keys(d).sort().map(function(m){
      var cs = d[m] && Array.isArray(d[m].cards) ? d[m].cards : [];
      return m + " (" + cs.length + "개" + (cs.length ? ", 완료 " + cs.filter(function(c){ return c && c.done; }).length : "") + ")";
    });
  }
  // 파일 검사 → { keys } 또는 오류 메시지
  function validateAppBackup(text){
    var p;
    try{ p = JSON.parse(text); }catch(e){ return { error:"JSON 형식이 아닙니다." }; }
    if (!p || p.format !== APP_BACKUP_FORMAT || !p.keys || typeof p.keys !== "object" || Array.isArray(p.keys)) return { error:"이 앱의 데이터 내보내기 파일이 아닙니다.\n(작업 파일(.json)은 [작업 파일 불러오기]를 사용해 주세요)" };
    var keys = {}, bad = [];
    Object.keys(p.keys).forEach(function(k){
      if (!isAppDataKey(k) || typeof p.keys[k] !== "string"){ bad.push(k); return; }
      keys[k] = p.keys[k];
    });
    if (bad.length) return { error:"알 수 없는 항목이 들어 있어 가져오지 않았습니다: " + bad.slice(0, 5).join(", ") };
    if (!Object.keys(keys).length) return { error:"파일에 데이터가 없습니다." };
    if (keys[STORAGE_KEY] != null){
      var d = parseMonthly(keys[STORAGE_KEY]);
      if (!d) return { error:"월별 프로모션 데이터(" + STORAGE_KEY + ")가 손상되어 있습니다." };
      for (var m in d){
        if (!/^\d{4}-\d{2}$/.test(m)) return { error:"월별 데이터에 잘못된 작업월이 있습니다: " + m };
        if (!d[m] || typeof d[m] !== "object" || !Array.isArray(d[m].cards)) return { error:m + " 데이터 구조가 올바르지 않습니다." };
      }
    }
    if (keys.cardBannerSetData != null){
      try{ JSON.parse(keys.cardBannerSetData); }catch(e){ return { error:"카드사 배너 데이터(cardBannerSetData)가 손상되어 있습니다." }; }
    }
    return { keys:keys, exportedAt:p.exportedAt || "", origin:p.origin || "" };
  }
  function appBackupSummary(fileName, v){
    var cur = appDataSnapshot(), lines = [];
    lines.push("파일: " + fileName + (v.exportedAt ? "\n내보낸 시각: " + new Date(v.exportedAt).toLocaleString() : "") + (v.origin ? "\n내보낸 곳: " + v.origin : ""));
    lines.push("");
    if (v.keys[STORAGE_KEY] != null){
      var fileMonths = monthSummary(v.keys[STORAGE_KEY]);
      lines.push("[월별 프로모션] " + (fileMonths.length ? "\n  " + fileMonths.join("\n  ") : "없음"));
      var fm = Object.keys(parseMonthly(v.keys[STORAGE_KEY]) || {}), cm = Object.keys(parseMonthly(cur[STORAGE_KEY]) || {});
      var gone = cm.filter(function(m){ return fm.indexOf(m) === -1; });
      if (gone.length) lines.push("  ⚠ 지금 브라우저에만 있는 월은 사라집니다: " + gone.join(", "));
    }else lines.push("[월별 프로모션] 파일에 없음 → 현재 데이터 유지");
    if (v.keys.cardBannerSetData != null){
      var rows = 0; try{ rows = (JSON.parse(v.keys.cardBannerSetData).rows || []).length; }catch(e){}
      lines.push("[카드사 배너] " + rows + "세트");
    }else lines.push("[카드사 배너] 파일에 없음 → 현재 데이터 유지");
    if (v.keys["wc-banner-active-month"]) lines.push("[작업월] " + v.keys["wc-banner-active-month"]);
    var others = Object.keys(v.keys).filter(function(k){ return k !== STORAGE_KEY && k !== "cardBannerSetData" && k !== "wc-banner-active-month"; });
    if (others.length) lines.push("[기타 자동 백업 등] " + others.length + "개");
    return lines.join("\n");
  }
  // 적용: 파일에 있는 key만 덮어씀(파일에 없는 key는 그대로). 하나라도 실패하면 전부 원래 값으로 되돌림
  function applyAppBackup(keys){
    var before = {};
    Object.keys(keys).forEach(function(k){ before[k] = localStorage.getItem(k); });
    try{
      Object.keys(keys).forEach(function(k){
        localStorage.setItem(k, keys[k]);
        if (localStorage.getItem(k) !== keys[k]) throw new Error("verify failed: " + k);
      });
      return true;
    }catch(e){
      Object.keys(before).forEach(function(k){ try{ if (before[k] == null) localStorage.removeItem(k); else localStorage.setItem(k, before[k]); }catch(e2){} });
      return false;
    }
  }
  var appExportBtn = document.getElementById("appExportBtn");
  var appImportBtn = document.getElementById("appImportBtn");
  var appImportInput = document.getElementById("appImportInput");
  if (appExportBtn) appExportBtn.addEventListener("click", function(){
    try{
      var r = downloadAppBackup("");
      showToast("데이터 내보내기 완료 · " + r.name);
    }catch(e){ alert("내보내기에 실패했습니다.\n" + (e && e.message ? e.message : e)); }
  });
  if (appImportBtn && appImportInput){
    appImportBtn.addEventListener("click", function(){
      if (igEditor) igCloseEditor(true);
      appImportInput.value = "";
      appImportInput.click();
    });
    appImportInput.addEventListener("change", function(){
      var f = appImportInput.files && appImportInput.files[0];
      if (!f) return;
      var reader = new FileReader();
      reader.onerror = function(){ alert("파일을 읽을 수 없습니다."); };
      reader.onload = function(){
        var v = validateAppBackup(String(reader.result || ""));
        if (v.error){ alert("가져오기를 중단했습니다.\n\n" + v.error); return; }
        // 1) 확인 전에 현재 브라우저 데이터를 자동 백업 파일로 다운로드
        var auto;
        try{ auto = downloadAppBackup("before-import"); }
        catch(e){ alert("현재 데이터 자동 백업에 실패해 가져오기를 중단했습니다.\n" + (e && e.message ? e.message : e)); return; }
        // 2) 다운로드가 시작될 시간을 둔 뒤 요약 확인
        setTimeout(function(){
          var msg = appBackupSummary(f.name, v) +
            "\n\n현재 데이터는 방금 [" + auto.name + "]으로 자동 백업(다운로드)했어요." +
            "\n\n이 데이터로 덮어쓰시겠습니까?";
          if (!window.confirm(msg)){ showToast("가져오기를 취소했어요 (현재 데이터 그대로)"); return; }
          // 3) 적용 중·후에는 화면의 이전 데이터가 저장소를 다시 덮어쓰지 않도록 저장 중지
          var prevBlocked = saveBlocked, prevReady = storageReady;
          saveBlocked = true; storageReady = false;
          if (!applyAppBackup(v.keys)){
            saveBlocked = prevBlocked; storageReady = prevReady;
            alert("저장소에 쓰지 못해 가져오기를 취소했습니다. 기존 데이터는 그대로입니다.\n(브라우저 저장 용량을 확인해 주세요)");
            return;
          }
          alert("가져오기 완료. 화면을 새로 불러옵니다.");
          location.reload();
        }, 600);
      };
      reader.readAsText(f);
    });
  }

  // ---------- 통합 제작: PC 페이지 직접 편집 화면(1단계 — 읽기 전용 렌더링) ----------
  // 기존 PC 출력 부품 함수(스타일 블록/마크업)를 그대로 조합해 Shadow DOM 안에 렌더링한다.
  // - 제작툴 style.css와 CSS가 섞이지 않도록 Shadow DOM으로 격리(출력 CSS 그대로 적용)
  // - 출력과 달리 작성 중(done=false) 프로모션도 표시(편집 화면 전용 표시만 추가, 출력 마크업/데이터는 그대로)
  // - 데이터는 기존 cards / activeId / navOrder를 그대로 읽기만 함(1단계는 저장 없음)
  var integratedSectionEl = document.getElementById("section-integrated");
  var igHostEl = document.getElementById("igPageHost");
  var igShadow = igHostEl && igHostEl.attachShadow ? igHostEl.attachShadow({ mode:"open" }) : null;
  var IG_SCOPE = "wc-edit-pc";
  var IG_PAGE_WIDTH = 1902;
  var igActiveTab = null;      // 편집 화면에서 보고 있는 카테고리 탭(저장하지 않음)
  var igSelectedId = null;     // 편집 화면에서 상세를 보고 있는 프로모션
  var igZoomMode = "80"; // 기본 80%(화면 맞춤 / 80% / 100%)
  var igDirty = false;         // activeId 등 기존 탭에 반영할 변경이 있으면 탭을 나갈 때 renderAll()
  function integratedVisible(){ return !!(integratedSectionEl && !integratedSectionEl.hidden); }
  // 카테고리별 카드: 기본은 제작 완료 카드(실제 출력 순서) → 작성 중 카드(원본 순서).
  // 혜택배너 순서를 바꾸면 navOrder[탭]에 작성 중 카드까지 포함한 전체 순서가 저장되고, 여기서는 그 순서를 우선 적용
  // (출력은 assembledNavCards가 같은 navOrder로 완료 카드만 정렬하므로 편집 화면과 출력 순서가 일치)
  function igCardsForTab(tab){
    var done = assembledNavCards(tab);
    var drafts = cards.filter(function(x){ return !x.done && navTabOf(x) === tab; });
    var base = done.concat(drafts);
    var orderIds = navOrder[tab] || [];
    var ordered = orderIds.map(function(id){ return base.filter(function(c){ return c.id === id; })[0]; }).filter(Boolean);
    base.forEach(function(c){ if (ordered.indexOf(c) === -1) ordered.push(c); });
    return ordered;
  }
  // 선택한 혜택배너를 같은 탭 안에서 한 칸 앞(-1)/뒤(+1)로 이동 → navOrder[탭] 저장
  function igMoveCard(card, dir){
    var tab = navTabOf(card);
    var ids = igCardsForTab(tab).map(function(x){ return x.id; });
    var i = ids.indexOf(card.id), j = i + dir;
    if (i === -1 || j < 0 || j >= ids.length) return false;
    ids[i] = ids[j]; ids[j] = card.id;
    navOrder[tab] = ids;
    return true;
  }
  function igEditorCss(){
    // 편집 화면 전용 표시(출력 CSS와 별개, Shadow DOM 안에서만 적용)
    var sc = '#'+IG_SCOPE;
    return '<style>\n'+
      ':host{all:initial;display:block;}\n'+
      '.ig-zoom-box{position:relative;width:'+IG_PAGE_WIDTH+'px;background:#fff;}\n'+
      sc+' [data-ig-brand]{cursor:pointer;border-radius:2px;}\n'+
      sc+' [data-ig-body]{position:relative;}\n'+
      sc+' [data-ig-body]:focus{outline:2px solid rgba(0,124,195,.35);outline-offset:2px;}\n'+
      // 완료 검수: 필수 누락(옅은 빨강) / 유의사항 비어 있음(옅은 주황, 경고만)
      sc+' .ig-invalid{box-shadow:0 0 0 1px rgba(226,52,42,.6)!important;background-color:rgba(226,52,42,.06)!important;border-radius:2px;min-width:40px;min-height:1.2em;}\n'+
      sc+' .ig-warn{box-shadow:0 0 0 1px rgba(214,140,20,.55)!important;background-color:rgba(214,140,20,.06)!important;border-radius:2px;}\n'+
      sc+' .ig-inline-wrap{position:relative;box-sizing:border-box;}\n'+
      sc+' .ig-inline-field{display:block;width:100%;box-sizing:border-box;margin:0;border:0;border-radius:2px;outline:1px solid rgba(0,124,195,.35);background:rgba(0,124,195,.05);resize:none;overflow:hidden;}\n'+
      sc+' .ig-inline-field:focus{outline:1px solid rgba(0,124,195,.55);}\n'+
      sc+' .ig-inline-field::placeholder{color:#bbb;}\n'+
      sc+' .ig-inline-bold{position:absolute;right:0;bottom:100%;margin-bottom:3px;width:24px;height:22px;padding:0;border:1px solid #c9c9c9;border-radius:3px;background:#fff;color:#111;font:700 13px/1 "Pretendard","Apple SD Gothic Neo",sans-serif;cursor:pointer;}\n'+
      sc+' .ig-inline-bold:hover{border-color:#007cc3;color:#007cc3;}\n'+
      sc+' .ig-inline-red{right:28px;color:#e2342a;}\n'+
      // 랜딩 CTA 편집: 버튼명 편집칸도 블랙 버튼 톤 유지, 비어 있으면 자리 표시 / URL 관리 줄
      sc+' .detail-design-cta{cursor:text;}\n'+
      sc+' .detail-design-cta:empty::before{content:"버튼명 입력";color:#888;font-weight:400;}\n'+
      sc+' .detail-design-cta + .ig-inline-wrap > .ig-inline-field{background:#111;}\n'+
      sc+' .ig-cta-manage{display:flex;align-items:center;gap:8px;margin-top:6px;font:500 11px/1.5 "Pretendard","Apple SD Gothic Neo",sans-serif;color:#8C9199;}\n'+
      sc+' .ig-cta-manage > b{flex:none;font-weight:600;color:#555;}\n'+
      sc+' .ig-cta-url{flex:1;min-width:0;padding:1px 4px;color:#333;overflow-wrap:anywhere;}\n'+
      sc+' .ig-cta-url:empty::before{content:"링크 URL 입력 (https://… 또는 /…)";color:#bbb;}\n'+
      sc+' .ig-cta-warn{flex:none;color:#e2342a;}\n'+
      sc+' .ig-cta-del{flex:none;padding:1px 6px;border:1px solid #c9c9c9;border-radius:3px;background:#fff;color:#777;font:inherit;cursor:pointer;}\n'+
      sc+' .ig-cta-del:hover{border-color:#d33;color:#d33;}\n'+
      sc+' .ig-cta-add{display:none;position:absolute;right:0;top:100%;z-index:5;padding:5px 10px;border:1px solid #c9c9c9;border-radius:0 0 4px 4px;background:#fff;color:#666;font:500 12px/1 "Pretendard","Apple SD Gothic Neo",sans-serif;cursor:pointer;}\n'+
      sc+' [data-ig-body]:hover .ig-cta-add{display:block;}\n'+
      sc+' .ig-cta-add:hover{color:#007cc3;border-color:#007cc3;}\n'+
      // 관리 툴바: 카드 우측 상단 바깥에 떠 있는 한 줄 가로형(카드 폭과 무관하게 내용 폭만큼, 줄바꿈 없음) — hover 시에만 표시
      sc+' .ig-tool{flex:none;padding:2px 8px;border:1px solid #c9c9c9;border-radius:3px;background:#fff;color:#555;font:500 11px/1.5 "Pretendard","Apple SD Gothic Neo",sans-serif;white-space:nowrap;cursor:pointer;}\n'+
      // 외부 연결 문구: 카드 바로 아래에 작게(hover 시에만, 레이아웃 높이에 영향 없도록 absolute)
      sc+' .ig-tile-anchor{display:none;position:absolute;left:-1px;top:100%;z-index:6;margin-top:2px;padding:1px 4px;border-radius:0;background:rgba(255,255,255,.95);box-shadow:none;color:#8C9199;font:500 11px/1.5 "Pretendard","Apple SD Gothic Neo",sans-serif;white-space:nowrap;pointer-events:none;}\n'+
      sc+' .wc-tile:hover .ig-tile-anchor{display:block;}\n'+
      sc+' .ig-tool:hover{border-color:#007cc3;color:#007cc3;}\n'+
      sc+' .ig-tool.is-primary{border-color:#2d8a58;color:#2d8a58;}\n'+
      sc+' .ig-tool.is-done-chip{border-color:#2d8a58;background:#2d8a58;color:#fff;cursor:default;}\n'+
      sc+' .ig-tool.is-danger:hover{border-color:#d33;color:#d33;}\n'+
      sc+' .ig-tool.is-copied{border-color:#2d8a58;color:#2d8a58;}\n'+
      sc+' .ig-anchor-label{align-self:center;padding:2px 6px;border-radius:3px;background:#f2f2f2;color:#777;font:500 11px/1.5 "Pretendard","Apple SD Gothic Neo",sans-serif;white-space:nowrap;}\n'+
      sc+' .ig-add-tile{display:flex;align-items:center;justify-content:center;gap:.5em;min-height:76px;border:1px solid #E6E8EC;border-radius:4px;background:transparent;color:#8C9199;font:500 calc(12.5px * var(--ig-ui,1))/1.4 "Pretendard","Apple SD Gothic Neo",sans-serif;cursor:pointer;transition:color .12s,border-color .12s,background-color .12s;}\n'+
      sc+' .ig-add-tile::before,'+sc+' .ig-add-detail::before{content:"";flex:none;display:inline-block;width:.8em;height:.8em;background:linear-gradient(currentColor,currentColor) center/100% 1.4px no-repeat,linear-gradient(currentColor,currentColor) center/1.4px 100% no-repeat;}\n'+
      sc+' .ig-add-tile:hover,'+sc+' .ig-add-detail:hover{background:#F8FAFE;border-color:#2e6be0;color:#2e6be0;}\n'+
      sc+' .wc-cat-panel > .ig-add-tile{width:240px;margin:24px auto;}\n'+
      sc+' .ig-add-detail{display:flex;align-items:center;justify-content:center;gap:.5em;width:100%;margin:11px 0 0;padding:10px;border:1px solid #E6E8EC;border-radius:4px;background:transparent;color:#8C9199;font:500 calc(12.5px * var(--ig-ui,1))/1.4 "Pretendard","Apple SD Gothic Neo",sans-serif;cursor:pointer;transition:color .12s,border-color .12s,background-color .12s;}\n'+
      sc+' [data-ig-body] > .detail-design-row{position:relative;}\n'+
      sc+' .ig-placeholder-row b:empty::before{content:"라벨";color:#bbb;font-weight:400;}\n'+
      sc+' .ig-placeholder-row span:empty::before{content:"값 입력";color:#bbb;}\n'+
      sc+' .ig-notes-placeholder{padding-top:13px;font-size:13px;color:#aaa;}\n'+
      sc+' .ig-row-del,'+sc+' .ig-row-add{display:none;position:absolute;z-index:5;border:1px solid #c9c9c9;background:#fff;color:#666;font:500 12px/1 "Pretendard","Apple SD Gothic Neo",sans-serif;cursor:pointer;}\n'+
      sc+' .ig-detail-del{display:none;position:absolute;left:-1px;bottom:100%;z-index:5;padding:2px 8px;border:1px solid #c9c9c9;border-radius:3px 3px 0 0;background:#fff;color:#777;font:500 11px/1.5 "Pretendard","Apple SD Gothic Neo",sans-serif;cursor:pointer;}\n'+
      sc+' [data-ig-body]:hover .ig-detail-del{display:block;}\n'+
      sc+' [data-ig-extra]{position:relative;margin-top:22px;}\n'+
      sc+' [data-ig-extra]:hover > .ig-extra-del{display:block;}\n'+
      sc+' .ig-ph-title:empty::before{content:"추가 유의사항 제목";color:#bbb;font-weight:400;}\n'+
      sc+' .ig-ph-list:empty::before{content:"내용 입력 (한 줄 = 항목 1개)";color:#bbb;}\n'+
      sc+' .ig-ph-list{list-style:none!important;}\n'+
      sc+' .ig-add-extra{margin-top:16px;}\n'+
      sc+' .ig-extra-ph-box .ig-add-extra{margin-top:0;}\n'+ // 추가 유의사항 없는 상세: 추가 버튼만 상세 박스 바로 아래에
      sc+' .detail-design-body + .wc-extra-notes.ig-extra-ph-box{margin-top:0;}\n'+
      sc+' .wc-extra-notes.ig-extra-ph-box + .detail-design-block-divider{height:11px;}\n'+ // 출력에 없는 자리 표시라 상세 간격은 출력(PC 11px)과 동일
      sc+' .ig-detail-del:hover{border-color:#d33;color:#d33;}\n'+
      sc+' .ig-row-del{right:-14px;top:50%;width:20px;height:20px;margin-top:-10px;border-radius:50%;padding:0;}\n'+
      sc+' .ig-row-add{left:50%;top:100%;transform:translateX(-50%);padding:5px 10px;border-radius:0 0 4px 4px;}\n'+
      // 관리 버튼(아래 "+ 행 추가" / 위 "상세 NN 삭제")이 상세 카드 내용과 겹치지 않도록 편집 화면에서만 카드 아래 여백 확보
      sc+' [data-ig-body]{margin-bottom:30px;}\n'+
      sc+' [data-ig-body]:hover .ig-row-del,'+sc+' [data-ig-body]:hover .ig-row-add{display:block;}\n'+
      sc+' .ig-row-del:hover,'+sc+' .ig-row-add:hover{color:#007cc3;border-color:#007cc3;}\n'+
      // 탭 노출 설정 버튼: 네비 바 밖(네비 아래 흰 여백 우측)에 배치 — PC 네비는 4탭만 25%씩 표시
      sc+' .wc-cat-panel{position:relative;}\n'+
      sc+' .ig-navcfg-btn{position:absolute;top:-40px;right:20px;height:28px;margin:0;padding:0 10px;border:1px solid #ccc;border-radius:12px;background:#fff;color:#666;font:500 13px/1.4 "Pretendard","Apple SD Gothic Neo",sans-serif;cursor:pointer;}\n'+
      sc+' .ig-navcfg-btn:hover{color:#111;border-color:#888;}\n'+
      sc+' [data-ig-brand]:hover{box-shadow:0 0 0 1px rgba(0,124,195,.35);background-color:rgba(0,124,195,.07);}\n'+
      sc+' .wc-tile{position:relative;}\n'+
      sc+' .wc-tile.ig-draft{border-style:dashed;border-color:#b5b5b5;background:#fcfcfc;}\n'+
      sc+' .wc-tile.ig-draft.is-active{border-color:#9EA4AD;background:#F7F8FA;}\n'+
      // 편집 화면 전용 선택 표시(출력 CSS의 검정 테두리 대신 1px neutral + 연한 배경 — 출력에는 영향 없음)
      sc+' .wc-tile.is-active,'+sc+' .wc-tile.is-active:hover{border-color:#9EA4AD;background:#F7F8FA;box-shadow:none;}\n'+ // 작성 중 카드도 선택 시 출력과 같은 선택 표시(점선 유지)
      // 상태 배지/관리바는 화면 맞춤 축소(zoom)와 관계없이 실제 크기로 보이도록 --ig-ui(=1/zoom) 보정
      sc+' .ig-badge{position:absolute;top:calc(6px * var(--ig-ui,1));right:calc(8px * var(--ig-ui,1));z-index:3;display:flex;align-items:center;gap:.4em;padding:0;font:500 calc(10px * var(--ig-ui,1))/1.4 "Pretendard","Apple SD Gothic Neo",sans-serif;color:#8C9199;background:none;pointer-events:none;white-space:nowrap;}\n'+
      sc+' .ig-badge::before,'+sc+' .ig-mb-status::before{content:"";flex:none;width:.5em;height:.5em;border-radius:50%;background:#2d8a58;}\n'+
      sc+' .ig-badge.is-draft::before,'+sc+' .ig-mb-status.is-draft::before{background:#B0B4BB;}\n'+
      sc+' .ig-badge.is-check::before,'+sc+' .ig-mb-status.is-check::before{background:#e2342a;}\n'+
      sc+' .ig-manage-bar{display:flex;align-items:center;flex-wrap:wrap;gap:.6em;width:860px;max-width:100%;min-height:calc(38px * var(--ig-ui,1));margin:16px auto 0;padding:0 .2em;border:0;border-top:1px solid #E6E8EC;border-radius:0;background:transparent;font:500 calc(13px * var(--ig-ui,1))/1.4 "Pretendard","Apple SD Gothic Neo",sans-serif;color:#333;box-sizing:border-box;}\n'+
      sc+' .ig-mb-status{display:inline-flex;align-items:center;gap:.45em;font-size:.88em;font-weight:500;color:#8C9199;white-space:nowrap;}\n'+
      sc+' .ig-mb-name{font-weight:600;color:#111;white-space:nowrap;}\n'+
      sc+' .ig-mb-sep{color:#B0B4BB;}\n'+
      sc+' .ig-manage-bar .ig-anchor-label{padding:0;background:none;font:inherit;font-size:.92em;color:#8C9199;}\n'+
      sc+' .ig-mb-actions{display:flex;align-items:center;gap:.5em;margin-left:auto;}\n'+
      sc+' .ig-mb-btn{padding:.25em .45em;border:0;border-radius:3px;background:none;color:#555;font:inherit;font-size:.92em;font-weight:500;white-space:nowrap;cursor:pointer;}\n'+
      sc+' .ig-mb-btn:hover{background:#F5F7FA;color:#111;}\n'+
      sc+' .ig-mb-btn.is-primary,'+sc+' .ig-mb-btn.is-primary:hover{color:#2d8a58;}\n'+
      sc+' .ig-mb-btn.is-done-chip{color:#2d8a58;background:none;cursor:default;}\n'+
      sc+' .ig-mb-btn.is-danger,'+sc+' .ig-mb-btn.is-danger:hover{color:#e2342a;}\n'+
      sc+' .ig-mb-btn.is-copied{color:#2d8a58;}\n'+
      sc+' .ig-mb-order{display:inline-flex;align-items:center;gap:.15em;margin-right:.4em;padding-right:.6em;border-right:1px solid #E6E8EC;}\n'+
      sc+' .ig-mb-pos{font-size:.88em;color:#8C9199;white-space:nowrap;font-variant-numeric:tabular-nums;}\n'+
      sc+' .ig-mb-btn.ig-mb-move{font-size:.8em;color:#111;}\n'+
      sc+' .ig-mb-btn.ig-mb-move:disabled{color:#C9CDD3;background:none;cursor:default;}\n'+
      sc+' [data-ig-edit]{cursor:text;border-radius:2px;transition:background-color .1s;}\n'+
      sc+' [data-ig-edit]:hover{background-color:rgba(0,124,195,.07);box-shadow:0 0 0 1px rgba(0,124,195,.22);}\n'+
      sc+' [data-ig-edit].ig-editing{background-color:rgba(0,124,195,.1);}\n'+
      sc+' [data-ig-edit]:empty{min-height:1.2em;min-width:40px;}\n'+
      sc+' .ig-draft-note{width:860px;max-width:100%;margin:0 auto 16px;padding:8px 12px;border:1px dashed #b5b5b5;border-radius:4px;font:500 13px/1.5 "Pretendard","Apple SD Gothic Neo",sans-serif;color:#777;text-align:center;}\n'+
      '</style>';
  }
  // ---------- MO 미리보기(오른쪽, 읽기 전용) ----------
  // 실제 MO 출력(assembleModeSnippet("mo"))을 300px iframe에 그대로 넣음 — 편집할 때마다 갱신(내용이 같으면 생략, 스크롤 위치 유지)
  var igMoFrameEl = document.getElementById("igMoFrame");
  var igMoLastDoc = null, igMoTimer = null;
  var MO_PREVIEW_WIDTH = 300; // 미리보기 외부 폭(css .ig-mo-frame 내부 폭과 동일) — 배율 = 300 / 750 = 0.4 고정
  function renderIgMo(){
    if (!igMoFrameEl) return;
    clearTimeout(igMoTimer);
    igMoTimer = setTimeout(function(){
      var snippet = assembleModeOutput("mo"); // 생성기 데이터 없이 출력 그대로
      // 미리보기 전용: 출력의 실측 기반 배율 스크립트(clientWidth 측정 + ResizeObserver + 높이 직접 지정)는 빼고
      // 고정 배율(300/750 = 0.4) CSS zoom 한 가지만 적용. 출력 HTML 문자열 자체(HTML 코드 탭)는 그대로
      snippet = snippet.replace(moScaleScriptBlock("wc-assemble-mo"), "");
      if (/^<!--/.test(snippet)) snippet += '<p style="margin:0;padding:80px 20px;text-align:center;color:#888;font:14px/1.6 sans-serif;">제작 완료한 프로모션이 없어요.<br>완료 처리하면 여기에 표시돼요.</p>';
      var doc =
        '<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">'+
        '<link href="https://fonts.googleapis.com/css2?family=Pretendard:wght@400;500;600;700&display=swap" rel="stylesheet">'+
        '<style>html,body{margin:0;padding:0;background:#fff;}</style></head><body>'+
        snippet+
        // zoom이 레이아웃에 반영되도록 inner를 일반 흐름(relative)으로 두면 #wc-assemble-mo 높이 = 원본 높이 × 0.4가 자동 계산됨(스크립트 측정 없음).
        // 스크롤바가 생겼다 사라지며 폭이 바뀌지 않도록 스크롤바 숨김(스크롤은 유지)
        '<script>document.addEventListener("click",function(e){if(e.target.closest&&e.target.closest(".detail-design-cta"))e.preventDefault();},true);<\/script>'+ // 제작 화면 미리보기에서는 랜딩 CTA로 이동하지 않음
        '<style>html{overflow-x:hidden;overflow-y:auto;scrollbar-width:none;}html::-webkit-scrollbar{display:none;}'+
        '#wc-assemble-mo{height:auto!important;}'+
        '#wc-assemble-mo .wc-mo-scale-inner{position:relative!important;width:750px!important;zoom:'+(MO_PREVIEW_WIDTH / 750)+'!important;transform:none!important;}</style>'+
        '</body></html>';
      if (doc === igMoLastDoc) return;
      igMoLastDoc = doc;
      var y = 0;
      try{ y = igMoFrameEl.contentWindow ? igMoFrameEl.contentWindow.scrollY : 0; }catch(e){}
      igMoFrameEl.onload = function(){ try{ if (y) igMoFrameEl.contentWindow.scrollTo(0, y); }catch(e){} };
      igMoFrameEl.srcdoc = doc;
    }, 120);
  }
  // ---------- 임시 운영용: PC/MO 최종 출력 이미지(PNG) 저장 ----------
  // 실제 출력(assembleModeOutput) 그대로를 화면 밖 임시 iframe에 원본 폭(PC 1902px / MO 750px)으로 렌더링(출력 스크립트 실행 후 상태) →
  // 그 DOM을 복제해 SVG foreignObject로 브라우저가 직접 그린 결과를 canvas → PNG로 저장(외부 라이브러리 없음).
  // 편집 화면(Shadow DOM)·MO 미리보기·HTML 코드·저장 데이터는 건드리지 않고, 캡처 후 임시 iframe은 제거
  var EXPORT_FONT_CSS_URL = "https://fonts.googleapis.com/css2?family=Pretendard:wght@400;500;600;700&display=swap";
  var EXPORT_MAX_HEIGHT = 32000; // 브라우저 canvas 최대 높이 한도(약 32767px) 이내(배율 적용 후 픽셀 기준)
  var EXPORT_BATCH_SCALE = 2; // 이미지 일괄 저장 PNG = 표시 크기의 2배 픽셀(웹에서는 논리 크기로 표시)
  var exportBusy = false;
  function exportBlobToDataUrl(blob){
    return new Promise(function(res, rej){ var r = new FileReader(); r.onload = function(){ res(r.result); }; r.onerror = rej; r.readAsDataURL(blob); });
  }
  function exportFetchDataUrl(url){
    return fetch(url).then(function(r){ if (!r.ok) throw new Error(String(r.status)); return r.blob(); }).then(exportBlobToDataUrl);
  }
  function exportWait(ms){ return new Promise(function(res){ setTimeout(res, ms); }); }
  function exportWithTimeout(p, ms){ return Promise.race([Promise.resolve(p).catch(function(){}), exportWait(ms)]); }
  // SVG 이미지 안에서는 외부 리소스를 불러오지 않으므로 웹폰트 파일을 data URL로 넣음(실패하면 생략 → 설치/시스템 폰트로 그려짐)
  function exportFontCss(){
    return fetch(EXPORT_FONT_CSS_URL).then(function(r){ if (!r.ok) throw new Error(String(r.status)); return r.text(); }).then(function(css){
      var urls = [];
      css.replace(/url\((['"]?)([^)'"]+)\1\)/g, function(m, q, u){ if (urls.indexOf(u) === -1) urls.push(u); return m; });
      return Promise.all(urls.map(function(u){ return exportFetchDataUrl(u).then(function(d){ return [u, d]; }, function(){ return null; }); })).then(function(pairs){
        pairs.forEach(function(p){ if (p) css = css.split(p[0]).join(p[1]); });
        return css;
      });
    }).catch(function(){ return ""; });
  }
  // 복제 DOM의 이미지를 data URL로 교체(로컬 assets 우선, 실패 시 서버 원본 경로). 둘 다 실패한 수를 반환. cache: 같은 이미지 재사용
  function exportInlineImages(root, cache){
    var failed = 0;
    cache = cache || {};
    return Promise.all(Array.prototype.map.call(root.querySelectorAll("img"), function(img){
      var src = img.src;
      if (!src || /^data:/.test(src)) return null;
      if (!cache[src]){
        var server = src.indexOf("/assets/logos/") !== -1 ? SERVER_LOGO_BASE + "/" + src.split("/assets/logos/")[1] : null;
        cache[src] = exportFetchDataUrl(src).catch(function(){ if (server) return exportFetchDataUrl(server); throw new Error("img"); });
      }
      return cache[src].then(function(d){ img.setAttribute("src", d); }, function(){ failed++; img.removeAttribute("src"); });
    })).then(function(){ return failed; });
  }
  function exportMonthPrefix(){
    var m = /^\d{2}(\d{2})-(\d{2})$/.exec(activeMonth || "");
    return m ? m[1] + m[2] : "payment"; // 작업월 2026-11 → 2611
  }
  function exportDownload(blob, name){
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.parentNode.removeChild(a);
    setTimeout(function(){ URL.revokeObjectURL(url); }, 2000);
  }
  // 실제 출력 HTML(생성기 데이터 블록 제외)을 화면 밖 임시 iframe에 원본 폭(PC 1902px / MO 750px)으로 렌더링하고
  // 이미지·웹폰트 로드까지 기다림 → { d, mode, width, cleanup }. 출력 스크립트(탭/배율 등)가 실행된 기본 상태
  function exportOpenFrame(mode){
    var snippet = assembleModeOutput(mode);
    if (/^<!--/.test(snippet)) return Promise.reject(new Error("제작 완료한 프로모션이 없어요"));
    var width = mode === "pc" ? 1902 : 750; // MO는 축소 미리보기가 아니라 750px 디자인 원본
    // 로고는 서버 경로 대신 같은 파일인 로컬 assets/logos 사용(캔버스 교차 출처 제한 회피, 화면 결과 동일)
    snippet = snippet.split(SERVER_LOGO_BASE + "/").join("assets/logos/");
    var doc =
      '<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">'+
      '<link href="'+EXPORT_FONT_CSS_URL+'" rel="stylesheet">'+
      // 임시 캡처 문서 전용: 스크롤바 숨김 — 스크롤바 폭만큼 레이아웃 폭이 줄면(MO 750→735, 배율 0.98) 측정 좌표와 스냅샷 레이아웃(원본 폭)이 어긋남
      '<style>html,body{margin:0;padding:0;background:#fff;}html{scrollbar-width:none;}html::-webkit-scrollbar{display:none;}</style></head><body>'+snippet+'</body></html>';
    var frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;
    frame.style.cssText = "position:fixed;left:-100000px;top:0;width:"+width+"px;height:1000px;border:0;opacity:0;pointer-events:none;";
    function cleanup(){ if (frame.parentNode) frame.parentNode.removeChild(frame); }
    return new Promise(function(res){
      frame.onload = function(){ frame.onload = null; res(); };
      frame.srcdoc = doc;
      document.body.appendChild(frame);
    }).then(function(){
      var d = frame.contentDocument;
      return exportWithTimeout(Promise.all(Array.prototype.map.call(d.images, function(img){
        return img.complete ? null : new Promise(function(res){ img.addEventListener("load", res); img.addEventListener("error", res); });
      })), 8000).then(function(){
        return exportWithTimeout(d.fonts && d.fonts.ready, 5000);
      }).then(function(){ return exportWait(150); }).then(function(){
        return { d:d, mode:mode, width:width, cleanup:cleanup };
      });
    }).catch(function(e){ cleanup(); throw e; });
  }
  // 임시 iframe의 현재 상태를 복제(스크립트 제거, 이미지 data URL)해 XHTML 문자열로 → { xhtml, width, height, failed }
  function exportSnapshot(fr, fontCss, imgCache){
    var d = fr.d;
    var outer = d.getElementById("wc-assemble-" + fr.mode);
    if (outer && outer.__wcApplyScale) outer.__wcApplyScale(); // MO: 750px 폭이므로 배율 1, 높이 재계산
    var height = Math.ceil(Math.max(d.documentElement.scrollHeight, d.body.scrollHeight));
    var wrap = d.createElement("div");
    wrap.setAttribute("lang", "ko");
    wrap.setAttribute("style", "width:"+fr.width+"px;height:"+height+"px;margin:0;padding:0;background:#fff;overflow:hidden;");
    Array.prototype.forEach.call(d.body.childNodes, function(n){ wrap.appendChild(n.cloneNode(true)); });
    Array.prototype.forEach.call(wrap.querySelectorAll("script"), function(s){ s.parentNode.removeChild(s); });
    return exportInlineImages(wrap, imgCache).then(function(failed){
      var style = d.createElement("style");
      style.textContent = fontCss || "";
      wrap.insertBefore(style, wrap.firstChild);
      // XML 1.0에서 허용되지 않는 제어문자(붙여넣기로 들어온 U+0008·U+000B 등)가 하나라도 있으면 SVG 이미지 전체가 로드 실패 →
      // 캡처용 문자열에서만 제거(화면에 그려지지 않는 문자라 결과 동일, 저장 데이터·HTML 출력은 그대로)
      var xhtml = new XMLSerializer().serializeToString(wrap).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F￾￿]/g, "");
      return { xhtml:xhtml, width:fr.width, height:height, failed:failed };
    });
  }
  // 임시 iframe 안 요소의 문서 기준 영역 = 요소 자체의 getBoundingClientRect(+ 문서 스크롤 보정)
  function exportRect(el){
    var r = el.getBoundingClientRect(), win = el.ownerDocument.defaultView;
    var sx = win ? win.scrollX : 0, sy = win ? win.scrollY : 0;
    var x = Math.floor(r.left + sx), y = Math.floor(r.top + sy);
    return { x:x, y:y, w:Math.ceil(r.right + sx) - x, h:Math.ceil(r.bottom + sy) - y };
  }
  // 임시 iframe에서 target과 그 조상만 남기고 조상들의 다른 형제 요소(style/script 제외)를 display:none → 복원 함수 반환
  function exportIsolate(d, target){
    var hidden = [];
    for (var el = target; el && el.parentElement && el !== d.body; el = el.parentElement){
      Array.prototype.forEach.call(el.parentElement.children, function(s){
        if (s === el || /^(STYLE|SCRIPT|LINK)$/.test(s.tagName)) return;
        hidden.push([s, s.style.getPropertyValue("display"), s.style.getPropertyPriority("display")]);
        s.style.setProperty("display", "none", "important");
      });
    }
    return function(){
      hidden.forEach(function(h){ if (h[1]) h[0].style.setProperty("display", h[1], h[2]); else h[0].style.removeProperty("display"); });
    };
  }
  // snapshot의 (x,y,w,h) 영역만 PNG로: 영역 크기 SVG(foreignObject) 안에 전체 화면을 음수 위치로 넣어 브라우저가 그린 결과를 canvas로 저장
  // scale: PNG 픽셀 배율(기본 1). SVG 출력 크기만 scale배로 하고 viewBox는 논리 크기 그대로 → 레이아웃/CSS는 동일하고 브라우저가 scale배 해상도로 다시 그림
  function exportRenderPng(snap, rect, scale){
    scale = scale || 1;
    var pw = rect.w * scale, ph = rect.h * scale;
    if (!rect.w || !rect.h) return Promise.reject(new Error("빈 영역"));
    if (ph > EXPORT_MAX_HEIGHT) return Promise.reject(new Error("높이 " + rect.h + "px(×" + scale + ") — 이미지 최대 높이를 넘어 저장할 수 없어요"));
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="'+pw+'" height="'+ph+'" viewBox="0 0 '+rect.w+' '+rect.h+'"><foreignObject x="0" y="0" width="'+rect.w+'" height="'+rect.h+'">'+
      '<div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;width:'+rect.w+'px;height:'+rect.h+'px;overflow:hidden;margin:0;padding:0;">'+
      '<div style="position:absolute;left:'+(-rect.x)+'px;top:'+(-rect.y)+'px;margin:0;padding:0;">'+snap.xhtml+'</div></div></foreignObject></svg>';
    return new Promise(function(res, rej){
      var img = new Image();
      img.onload = function(){
        try{
          var canvas = document.createElement("canvas");
          canvas.width = pw; canvas.height = ph;
          var ctx = canvas.getContext("2d");
          ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, pw, ph);
          ctx.drawImage(img, 0, 0, pw, ph);
          canvas.toBlob(function(blob){ blob ? res(blob) : rej(new Error("PNG 변환 실패")); }, "image/png");
        }catch(e){ rej(e); }
      };
      var url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
      img.onerror = function(){ rej(new Error("렌더링 실패" + exportSvgDiagnose(svg, url, rect))); };
      img.src = url;
    });
  }
  // SVG 이미지 로드 실패(onerror는 원인을 알려주지 않음) 시 원인 추정 정보: 크기 + XML 파싱 오류
  function exportSvgDiagnose(svg, url, rect){
    var info = " (영역 " + rect.x + "," + rect.y + " " + rect.w + "×" + rect.h + ", SVG " + Math.round(svg.length / 1024) + "KB, data URL " + Math.round(url.length / 1024) + "KB";
    try{
      var pe = new DOMParser().parseFromString(svg, "image/svg+xml").querySelector("parsererror");
      if (pe) info += ", XML 파싱 오류: " + pe.textContent.replace(/\s+/g, " ").trim().slice(0, 300);
    }catch(e){}
    return info + ")";
  }
  function exportErrorMsg(label, e){
    return label + " 실패: " + (e && e.message ? e.message : e) + (location.protocol === "file:" ? " (npm run dev 로컬 서버로 열어주세요)" : "");
  }
  // 선택한 프로모션의 페이지 조각(혜택배너 + 상세)만 PNG로(PC/MO 조각 저장)
  // 이미지 일괄 저장과 같은 방식·배율·파일명(번호 = 전체 출력 순서) → 일괄 저장 결과의 해당 파일을 그대로 교체할 수 있음
  function exportPromoImages(mode){
    if (exportBusy) return;
    if (igEditor) igCloseEditor(true);
    ensureAnchorIds();
    var id = igSelectedId || activeId;
    var c = cards.filter(function(x){ return x.id === id; })[0];
    if (!c){ showToast("저장할 프로모션을 먼저 선택해주세요"); return; }
    if (!c.done){ showToast("제작 완료한 프로모션만 이미지로 저장할 수 있어요"); return; }
    exportBusy = true;
    var label = mode === "pc" ? "PC" : "MO";
    showToast(label + " 조각 이미지 만드는 중…");
    var files = [];
    exportFontCss().then(function(css){
      return exportCollectMode(mode, css, {}, files, { order:[], byId:{} }, id);
    }).then(function(failed){
      if (!files.length) throw new Error("출력에 없는 프로모션이에요 (네비 노출 탭을 확인해주세요)");
      // 여러 파일 연속 다운로드(크롬은 처음 한 번 "여러 파일 다운로드" 허용 확인)
      files.forEach(function(f, i){
        setTimeout(function(){ exportDownload(f.blob, f.name.split("/").pop()); }, i * 300);
      });
      showToast(label + " 조각 " + files.length + "개 저장 (" + files.map(function(f){ return f.name.split("/").pop(); }).join(", ") + ")" + (failed ? " · 로고 누락 — 로컬 서버로 열어주세요" : ""));
    }).catch(function(e){
      console.error("[export] 조각 저장 실패", e);
      showToast(exportErrorMsg(label + " 조각 저장", e));
    }).then(function(){ exportBusy = false; });
  }
  // ---------- 이미지 일괄 저장: 구성요소별 PNG(PC/MO) → ZIP 1개 ----------
  // 모드별 임시 iframe 1개에서 출력 DOM의 표시 상태만 바꿔(hidden/class/텍스트 — 디자인 CSS는 그대로) 상태별 스냅샷을 만들고 요소 영역을 잘라 저장.
  // 번호는 실제 출력 순서(노출 탭 순서 → 탭별 조립 순서) 기준 01부터.
  // promos: manifest용 프로모션별 파일 대응(출력 순서 유지) { order:[id], byId:{ id:{ category, anchorId, ctaUrls, card:{pc,mo}, detail:{pc,mo} } } }
  // 혜택배너/상세 캡처 상태: 모든 탭/상세 패널 표시, 혜택배너 선택 표시 해제, 위로 링크 숨김, 추가 유의사항 강제 펼침(더보기/접기 버튼 숨김)
  // 이미지 일괄 저장과 이미지형 코드(링크 위치 측정)가 같은 상태를 쓰도록 공용
  function exportShowAll(q){
    q(".wc-cat-panel, .wc-asm-panel").forEach(function(p){ p.hidden = false; });
    q(".wc-tile").forEach(function(t){ t.classList.remove("is-active"); t.setAttribute("aria-selected", "false"); });
    q(".detail-design-card > .wc-asm-top").forEach(function(el){ el.style.display = "none"; });
    q(".wc-extra-notes-body").forEach(function(b){ b.hidden = false; });
    q("[data-wc-extra-toggle]").forEach(function(btn){ btn.style.display = "none"; });
  }
  // onlyId: 지정하면 그 프로모션의 혜택배너·상세만 저장(타이틀/네비 생략, 번호는 전체 출력 순서 유지)
  function exportCollectMode(mode, fontCss, imgCache, out, promos, onlyId){
    var dir = exportMonthPrefix() + "_payment_images/"; // ZIP 최상위 폴더
    var pre = mode + "/" + exportMonthPrefix() + "_"; // 폴더(pc/ · mo/) + 파일명 모드 구분(manifest에는 최상위 폴더 기준 경로로 기록)
    var fr = null, failed = 0;
    function pad(n){ return String(n).padStart(2, "0"); }
    function shoot(snap, list){ // list: [[파일명, 요소]] 순차 렌더링
      return list.reduce(function(p, it){
        return p.then(function(){
          if (!it[1]){ console.warn("[export] " + it[0] + " 건너뜀: 요소 없음"); return; }
          console.log("[export] " + it[0] + " 시작");
          return exportRenderPng(snap, exportRect(it[1]), EXPORT_BATCH_SCALE).then(function(blob){
            console.log("[export] " + it[0] + " 성공 (" + blob.size + "B)");
            out.push({ name:dir + it[0], blob:blob });
          }, function(e){
            console.error("[export] " + it[0] + " 실패: " + (e && e.message ? e.message : e));
            if (e && typeof e === "object"){ e.exportFile = it[0]; e.exportMode = mode; }
            throw e;
          });
        });
      }, Promise.resolve());
    }
    function snapThen(fn){
      return exportSnapshot(fr, fontCss, imgCache).then(function(snap){ failed = Math.max(failed, snap.failed); return fn(snap); });
    }
    return exportOpenFrame(mode).then(function(f){
      fr = f;
      var root = fr.d.getElementById("wc-assemble-" + mode);
      function q(sel){ return Array.prototype.slice.call(root.querySelectorAll(sel)); }
      // 1) 기본 출력 상태: 타이틀(인트로 보조+메인)
      return (onlyId ? Promise.resolve() : snapThen(function(snap){
        return shoot(snap, [[pre+"title_"+mode+".png", root.querySelector(".wc-head")]]);
      }).then(function(){
        // 2) 네비: 노출 탭(navHiddenTabs 반영된 출력 그대로)마다 출력 스크립트로 탭 클릭 → 해당 탭만 active인 상태를 1장씩
        return q("[data-wc-cat-tab]").reduce(function(p, tab, i){
          return p.then(function(){
            tab.click();
            return snapThen(function(snap){
              return shoot(snap, [[pre+"nav_"+mode+pad(i+1)+".png", root.querySelector(".wc-cat-tabs")]]);
            });
          });
        }, Promise.resolve());
      })).then(function(){
        // 3) 모든 탭/상세 패널 표시(출력 순서 그대로), 혜택배너 선택 표시 해제.
        // 상세 이미지: 상세내용 + 상세별 추가 유의사항(이미지에서만 강제 펼침, 더보기/접기 버튼 제외) … + 안내/랜딩 버튼 + 공통 유의사항(펼침). 위로 링크 제외
        exportShowAll(q);
        function promo(id){
          if (!promos.byId[id]){ promos.order.push(id); promos.byId[id] = { card:{}, detail:{} }; }
          return promos.byId[id];
        }
        // 혜택배너: 1개씩 — 상세와 같이 해당 카드와 그 조상만 남기고 캡처.
        // 원인: SVG(foreignObject)로 그릴 때 텍스트 줄 높이가 실제 레이아웃과 미세하게 달라(줄마다 소수점 px) 아래로 갈수록 오차가 누적됨.
        // 전체 문서 1장에서 잘라내면 1번 탭 상세 아래에 있는 2번 탭 이후 카드(pc06~)는 실제 그려진 위치가 측정 좌표보다 위로 올라가 상단 테두리가 잘림.
        // → 카드를 문서 맨 위(y=0)에 두고 측정·스냅샷하면 위쪽 텍스트가 없어 오차 0.
        // 카드 높이는 그리드 행(같은 행의 가장 긴 카드) 기준 원래 높이로 고정(소수점 높이는 이미지 픽셀에 맞춰 올림 → 하단 테두리도 이미지 끝에 붙음)
        return q(".wc-tile").reduce(function(pr, t, i){
          return pr.then(function(){
            if (onlyId && t.id !== "wc-tile-" + onlyId) return;
            var name = pre+"card_"+mode+pad(i+1)+".png", p = promo(t.id.replace(/^wc-tile-/, ""));
            var panel = t.closest("[data-wc-cat-panel]");
            p.category = panel ? panel.getAttribute("data-wc-cat-panel") : "";
            p.card[mode] = name;
            var h0 = t.style.getPropertyValue("height"), hp0 = t.style.getPropertyPriority("height");
            t.style.setProperty("height", Math.ceil(t.getBoundingClientRect().height - 0.01) + "px", "important");
            var restore = exportIsolate(fr.d, t);
            function done(){ restore(); if (h0) t.style.setProperty("height", h0, hp0); else t.style.removeProperty("height"); }
            return snapThen(function(snap){ return shoot(snap, [[name, t]]); }).then(done, function(e){ done(); throw e; });
          });
        }, Promise.resolve()).then(function(){
          // 4) 상세: 프로모션 1개씩 — 해당 .detail-design-card와 그 조상만 남기고 나머지(다른 프로모션 상세/혜택배너/네비 등)는 숨긴 상태에서
          // 측정·스냅샷 → 이미지 안에 다른 프로모션 내용이 들어갈 수 없음. 캡처 후 원래 상태로 복원
          return q(".detail-design-card").reduce(function(pr, c, i){
            return pr.then(function(){
              if (onlyId && c.id !== "wc-detail-" + onlyId) return;
              var name = pre+"detail_"+mode+pad(i+1)+".png", p = promo(c.id.replace(/^wc-detail-/, ""));
              var anchor = c.querySelector(".wc-anchor");
              p.anchorId = anchor ? anchor.id : "";
              p.ctaUrls = Array.prototype.map.call(c.querySelectorAll(".detail-design-cta, .wc-guide-btn"), function(a){ return a.getAttribute("href"); }).filter(Boolean);
              p.detail[mode] = name;
              var restore = exportIsolate(fr.d, c);
              return snapThen(function(snap){ return shoot(snap, [[name, c]]); }).then(restore, function(e){ restore(); throw e; });
            });
          }, Promise.resolve());
        });
      });
    }).then(function(){
      if (fr) fr.cleanup();
      return failed;
    }, function(e){
      if (fr) fr.cleanup();
      throw e;
    });
  }
  // ZIP(무압축 STORE) 생성 — PNG는 이미 압축되어 있어 압축 없이 묶음. 외부 라이브러리 없음
  var exportCrcTable = null;
  function exportCrc32(u8){
    if (!exportCrcTable){
      exportCrcTable = new Uint32Array(256);
      for (var n = 0; n < 256; n++){ var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; exportCrcTable[n] = c >>> 0; }
    }
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < u8.length; i++) crc = exportCrcTable[(crc ^ u8[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function exportBuildZip(files){ // [{ name, data:Uint8Array }]
    var enc = new TextEncoder(), parts = [], central = [], offset = 0, cdSize = 0;
    var t = new Date();
    var time = (t.getHours() << 11) | (t.getMinutes() << 5) | (t.getSeconds() >> 1);
    var date = ((t.getFullYear() - 1980) << 9) | ((t.getMonth() + 1) << 5) | t.getDate();
    files.forEach(function(f){
      var name = enc.encode(f.name), crc = exportCrc32(f.data), size = f.data.length;
      var lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, time, true); lh.setUint16(12, date, true); lh.setUint32(14, crc, true);
      lh.setUint32(18, size, true); lh.setUint32(22, size, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
      parts.push(lh.buffer, name, f.data);
      var ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
      ch.setUint16(12, time, true); ch.setUint16(14, date, true); ch.setUint32(16, crc, true);
      ch.setUint32(20, size, true); ch.setUint32(24, size, true); ch.setUint16(28, name.length, true);
      ch.setUint16(30, 0, true); ch.setUint16(32, 0, true); ch.setUint16(34, 0, true); ch.setUint16(36, 0, true); ch.setUint32(38, 0, true);
      ch.setUint32(42, offset, true);
      central.push(ch.buffer, name);
      offset += 30 + name.length + size;
      cdSize += 46 + name.length;
    });
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(4, 0, true); end.setUint16(6, 0, true);
    end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, cdSize, true); end.setUint32(16, offset, true); end.setUint16(20, 0, true);
    return new Blob(parts.concat(central, [end.buffer]), { type:"application/zip" });
  }
  function exportAllImages(){
    if (exportBusy) return;
    if (igEditor) igCloseEditor(true);
    ensureAnchorIds();
    exportBusy = true;
    showToast("이미지 일괄 저장 중… (PC)");
    var files = [], imgCache = {}, failed = 0, fontCss = "", promos = { order:[], byId:{} };
    exportFontCss().then(function(css){
      fontCss = css;
      return exportCollectMode("pc", fontCss, imgCache, files, promos);
    }).then(function(f){
      failed = Math.max(failed, f);
      showToast("이미지 일괄 저장 중… (MO)");
      return exportCollectMode("mo", fontCss, imgCache, files, promos);
    }).then(function(f){
      failed = Math.max(failed, f);
      return Promise.all(files.map(function(x){ return x.blob.arrayBuffer().then(function(b){ return { name:x.name, data:new Uint8Array(b) }; }); }));
    }).then(function(entries){
      // manifest.json: 프로모션별 이미지 파일 대응(이미지형 퍼블리싱 작업 참고용). 경로는 ZIP 최상위 폴더 기준
      var manifest = { month:activeMonth, promotions:promos.order.map(function(id, i){
        var p = promos.byId[id];
        var o = { no:i+1, category:p.category || "", card:p.card, detail:p.detail, anchorId:p.anchorId || "" };
        if (p.ctaUrls && p.ctaUrls.length) o.ctaUrls = p.ctaUrls;
        return o;
      }) };
      var imageCount = entries.length;
      entries.push({ name:exportMonthPrefix() + "_payment_images/manifest.json", data:new TextEncoder().encode(JSON.stringify(manifest, null, 2)) });
      exportDownload(exportBuildZip(entries), exportMonthPrefix() + "_payment_images.zip");
      showToast("이미지 " + imageCount + "개 + manifest ZIP 저장" + (failed ? " · 로고 누락 — 로컬 서버로 열어주세요" : ""));
    }).catch(function(e){
      console.error("[export] 이미지 일괄 저장 실패", { mode:e && e.exportMode, file:e && e.exportFile, message:e && e.message, stack:e && e.stack, error:e });
      showToast(exportErrorMsg("이미지 일괄 저장", e));
    }).then(function(){ exportBusy = false; });
  }
  Array.prototype.forEach.call(document.querySelectorAll("[data-ig-export]"), function(btn){
    btn.addEventListener("click", function(){
      var mode = btn.getAttribute("data-ig-export");
      if (mode === "all") exportAllImages(); else exportPromoImages(mode);
    });
  });

  // ---------- 이미지형 코드(인프라 승인 전 운영용) ----------
  // 이미지 일괄 저장 결과(pc/ · mo/ 폴더)를 이미지 서버에 올린 뒤, 그 경로로 이미지만 쓰는 기획전 코드를 만든다(11월 운영 코드 구조 기준).
  // 파일 번호·네비 순서는 이미지 일괄 저장과 같은 출력 화면(임시 iframe)에서 읽고, 네비 탭·상세 버튼 위치는 그 화면에서 측정해 % 위치의 투명 버튼/링크로 올림
  var IMAGE_CODE_CAT_KEYS = ["instant", "billing", "point", "installment"]; // NAV_TABS 순서
  function imageCodeCatKey(label, i){
    var k = NAV_TABS.indexOf(label);
    return k >= 0 ? IMAGE_CODE_CAT_KEYS[k] : "cat" + (i + 1);
  }
  function imageCodeBase(){
    var b = (settings.imageCodeBasePath || "").trim();
    if (!b) return "";
    return /\/$/.test(b) ? b : b + "/";
  }
  function imageCodePct(r, base){
    function n(v){ return Math.round(v * 1000) / 1000; }
    return { l:n((r.left - base.left) / base.width * 100), t:n((r.top - base.top) / base.height * 100), w:n(r.width / base.width * 100), h:n(r.height / base.height * 100) };
  }
  // 출력 화면에서 구조·위치 읽기 → { title, navs:[{key,label,file,box}], cats:[{key,label,cards:[{id,anchor,file,alt}],details:[{anchor,file,links:[{href,label,box}]}]}] }
  function imageCodeCollect(mode){
    var fr = null;
    return exportOpenFrame(mode).then(function(f){
      fr = f;
      var d = fr.d, root = d.getElementById("wc-assemble-" + mode);
      if (root && root.__wcApplyScale) root.__wcApplyScale(); // MO: 캡처와 같은 750px 배율 1
      function q(sel){ return Array.prototype.slice.call(root.querySelectorAll(sel)); }
      function pad(n){ return String(n).padStart(2, "0"); }
      var pre = exportMonthPrefix() + "_";
      var info = { title: pre + "title_" + mode + ".png", navs: [], cats: [] };
      // 네비: 노출 탭 순서 = nav 이미지 번호
      var navEl = root.querySelector(".wc-cat-tabs");
      var navRect = navEl ? navEl.getBoundingClientRect() : null;
      q("[data-wc-cat-tab]").forEach(function(tab, i){
        var label = tab.getAttribute("data-wc-cat-tab");
        info.navs.push({ key: imageCodeCatKey(label, i), label: label, file: pre + "nav_" + mode + pad(i + 1) + ".png", box: navRect ? imageCodePct(tab.getBoundingClientRect(), navRect) : null });
      });
      exportShowAll(q);
      var byLabel = {};
      info.navs.forEach(function(n){ var c = { key:n.key, label:n.label, cards:[], details:[] }; info.cats.push(c); byLabel[n.label] = c; });
      function catOf(el){ var p = el.closest("[data-wc-cat-panel]"); return p ? byLabel[p.getAttribute("data-wc-cat-panel")] : null; }
      // 상세: 전체 출력 순서 번호 + 앵커 + 버튼 링크 위치
      var anchorById = {};
      q(".detail-design-card").forEach(function(c, i){
        var id = c.id.replace(/^wc-detail-/, ""), cat = catOf(c);
        var a = c.querySelector(".wc-anchor");
        var anchor = a && a.id ? a.id : "promo-" + id;
        anchorById[id] = anchor;
        var rect = c.getBoundingClientRect();
        // 이미지맵 좌표 = 상세 PNG 원본 픽셀 기준(캡처 영역 exportRect 원점, EXPORT_BATCH_SCALE 배)
        var ox = Math.floor(rect.left), oy = Math.floor(rect.top), S = EXPORT_BATCH_SCALE;
        var links = Array.prototype.filter.call(c.querySelectorAll(".detail-design-cta, .wc-guide-btn"), function(el){ return el.getAttribute("href") && el.getBoundingClientRect().height > 0; })
          .map(function(el){ var r = el.getBoundingClientRect();
            return { href: el.getAttribute("href"), label: (el.textContent || "").trim(),
              coords: [r.left - ox, r.top - oy, r.right - ox, r.bottom - oy].map(function(v){ return Math.round(v * S); }).join(",") }; });
        if (cat) cat.details.push({ anchor: anchor, file: pre + "detail_" + mode + pad(i + 1) + ".png", map: "map_" + mode + pad(i + 1), links: links });
      });
      // 혜택배너: 전체 출력 순서 번호
      q(".wc-tile").forEach(function(t, i){
        var id = t.id.replace(/^wc-tile-/, ""), cat = catOf(t);
        var card = cards.filter(function(x){ return x.id === id; })[0] || {};
        var alt = [card.cardLabel, card.headline].map(function(s){ return String(s || "").trim(); }).filter(Boolean).join(" ");
        if (cat) cat.cards.push({ id: id, anchor: anchorById[id] || "promo-" + id, file: pre + "card_" + mode + pad(i + 1) + ".png", alt: alt });
      });
      fr.cleanup();
      return info;
    }).catch(function(e){ if (fr) fr.cleanup(); throw e; });
  }
  function imageCodeStyle(mode){
    var pc = mode === "pc";
    return '<style type="text/css">\n'+
      '#paymentBenefit,#paymentBenefit *{box-sizing:border-box;}\n'+
      '#paymentBenefit{width:100%;margin:0;padding:0;background:#fff;}\n'+
      '#paymentBenefit img{display:block;height:auto;}\n'+
      '/* TITLE */\n'+
      '.payment_title{width:100%;margin:0;padding:0;}\n'+
      '.payment_title img{width:100%;}\n'+
      '/* NAV */\n'+
      '.payment_nav{position:sticky;top:0;z-index:20;width:100%;margin:0;padding:0;}\n'+
      '.payment_nav_img{position:relative;width:100%;margin:0;padding:0;}\n'+
      '.payment_nav_img > img{display:block;width:100%;height:auto;margin:0;padding:0;}\n'+
      '.payment_nav_links{position:absolute;top:0;left:0;width:100%;height:100%;}\n'+
      '.payment_nav_links button{position:absolute;min-width:0 !important;max-width:none !important;margin:0 !important;padding:0 !important;border:0 !important;border-radius:0 !important;background:transparent !important;box-shadow:none !important;outline:0 !important;-webkit-appearance:none;appearance:none;cursor:pointer;font-size:0;}\n'+
      '/* CONTENT */\n'+
      (pc
        ? '.payment_inner{width:960px;max-width:calc(100% - 40px);margin:0 auto;padding:36px 0 80px;}\n'
        : '.payment_inner{width:89.333333%;max-width:670px;margin:0 auto;padding:40px 0 60px;}\n')+
      '/* CATEGORY */\n'+
      '.payment_category{display:none;width:100%;margin:0;padding:0;}\n'+
      '.payment_category.is_active{display:block;}\n'+
      '.payment_empty{margin:0;padding:60px 0;text-align:center;font-size:'+(pc ? '14px' : '13px')+';color:#888;}\n'+
      '/* BENEFIT CARD */\n'+
      (pc
        ? '.payment_cards{display:flex;flex-wrap:wrap;align-items:flex-start;width:100%;margin:0 0 56px;padding:0;gap:10px;overflow:visible;}\n'+
          '.payment_card{display:block;flex:0 0 calc((100% - 30px) / 4);width:calc((100% - 30px) / 4);'
        : '.payment_cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:2.133333vw;row-gap:2.133333vw;width:100%;margin:0 0 40px;padding:0;align-items:start;overflow:visible;}\n'+
          '@media screen and (min-width:750px){.payment_cards{column-gap:16px;row-gap:16px;}}\n'+
          '.payment_card{display:block;width:100% !important;')+
      'min-width:0 !important;max-width:none !important;margin:0 !important;padding:0 !important;border:0 !important;border-radius:0 !important;background:transparent !important;box-shadow:none !important;outline:0 !important;-webkit-appearance:none;appearance:none;line-height:0;overflow:visible;cursor:pointer;}\n'+
      '.payment_card img{display:block;width:100%;height:auto;margin:0;padding:0;}\n'+
      '/* DETAIL */\n'+
      '.payment_detail{position:relative;display:none;width:100%;margin:0;padding:0;overflow:visible;}\n'+
      '.payment_detail.is_active{display:block;}\n'+
      '.payment_detail > img{display:block;width:100%;height:auto;margin:0;padding:0;}\n'+
      '</style>';
  }
  function imageCodeBox(b){
    return 'left:'+b.l+'%;top:'+b.t+'%;width:'+b.w+'% !important;height:'+b.h+'% !important;';
  }
  function imageCodeMarkup(mode, info, base){
    var dir = base + mode + "/";
    var T = "\t";
    var title = settings.title || headerTitleFor(activeMonth);
    var h = [];
    h.push('<div id="paymentBenefit">', '');
    h.push(T+'<!-- 타이틀 -->', T+'<div class="payment_title">', T+T+'<img src="'+escAttr(dir + info.title)+'" alt="'+escAttr(title)+'">', T+'</div>', '');
    h.push(T+'<!-- 네비 -->', T+'<div class="payment_nav">', T+T+'<div class="payment_nav_img">');
    h.push(T+T+T+'<img id="paymentNavImage" src="'+escAttr(dir + (info.navs[0] ? info.navs[0].file : ""))+'" alt="결제 혜택 카테고리">');
    h.push(T+T+T+'<div class="payment_nav_links">');
    info.navs.forEach(function(n){
      h.push(T+T+T+T+'<button type="button" data-category="'+n.key+'"'+(n.box ? ' style="'+imageCodeBox(n.box)+'"' : '')+'>'+esc(n.label)+'</button>');
    });
    h.push(T+T+T+'</div>', T+T+'</div>', T+'</div>', '');
    h.push(T+'<div class="payment_inner">');
    info.cats.forEach(function(c){
      h.push('', T+T+'<!-- '+esc(c.label)+' -->', T+T+'<div class="payment_category" data-category-panel="'+c.key+'">');
      if (!c.cards.length){
        h.push(T+T+T+'<p class="payment_empty">준비 중인 혜택이 없습니다.</p>');
      }else{
        h.push(T+T+T+'<div class="payment_cards">');
        c.cards.forEach(function(x){
          h.push(T+T+T+T+'<button type="button" class="payment_card" data-target="'+escAttr(x.anchor)+'"><img src="'+escAttr(dir + x.file)+'" alt="'+escAttr(x.alt)+'"></button>');
        });
        h.push(T+T+T+'</div>');
        c.details.forEach(function(x){
          h.push(T+T+T+'<div class="payment_detail" id="'+escAttr(x.anchor)+'">');
          if (!x.links.length){
            h.push(T+T+T+T+'<img src="'+escAttr(dir + x.file)+'" alt="">');
          }else{
            h.push(T+T+T+T+'<img src="'+escAttr(dir + x.file)+'" usemap="#'+x.map+'" alt="">');
            h.push(T+T+T+T+'<map name="'+x.map+'">');
            x.links.forEach(function(l){
              h.push(T+T+T+T+T+'<area shape="rect" coords="'+l.coords+'" href="'+escAttr(l.href)+'" alt="'+escAttr(l.label || "자세히 보기")+'">');
            });
            h.push(T+T+T+T+'</map>');
          }
          h.push(T+T+T+'</div>');
        });
      }
      h.push(T+T+'</div>');
    });
    h.push('', T+'</div>', '', '</div>');
    return h.join("\n");
  }
  function imageCodeScript(mode, info, base){
    var dir = base + mode + "/";
    var navImages = {}, firstDetail = {}, anchorCategory = {};
    info.navs.forEach(function(n){ navImages[n.key] = dir + n.file; });
    info.cats.forEach(function(c){
      if (c.details[0]) firstDetail[c.key] = c.details[0].anchor;
      c.details.forEach(function(x){ anchorCategory[x.anchor] = c.key; });
    });
    function js(o){ return JSON.stringify(o, null, 2).replace(/</g, "\\u003c").replace(/\n/g, "\n\t"); }
    var offset = mode === "pc" ? 20 : 16;
    return '<script type="text/javascript">\n'+
      '(function(){\n'+
      '\tvar root = document.getElementById("paymentBenefit");\n'+
      '\tif (!root) return;\n'+
      '\tvar navImages = '+js(navImages)+';\n'+
      '\tvar firstDetail = '+js(firstDetail)+';\n'+
      '\tvar anchorCategory = '+js(anchorCategory)+';\n'+
      '\tvar defaultCategory = '+JSON.stringify(info.navs[0] ? info.navs[0].key : "")+';\n'+
      '\tvar navImg = document.getElementById("paymentNavImage");\n'+
      '\tfunction each(sel, fn){ Array.prototype.forEach.call(root.querySelectorAll(sel), fn); }\n'+
      '\tfunction activate(category, anchorId){\n'+
      '\t\teach(".payment_category", function(el){ el.classList.toggle("is_active", el.getAttribute("data-category-panel") === category); });\n'+
      '\t\teach(".payment_detail", function(el){ el.classList.toggle("is_active", el.id === anchorId); });\n'+
      '\t\tif (navImg && navImages[category]) navImg.src = navImages[category];\n'+
      '\t\trefreshImageMaps();\n'+
      '\t}\n'+
      '\t// 이미지맵 coords는 원본 이미지 픽셀 기준 → 화면 크기에 맞게 환산(rwdImageMaps 있으면 사용, 없으면 직접 계산)\n'+
      '\tfunction scaleImageMaps(){\n'+
      '\t\teach("img[usemap]", function(img){\n'+
      '\t\t\tvar w = img.clientWidth, nw = img.naturalWidth;\n'+
      '\t\t\tvar map = root.querySelector(\'map[name="\' + img.getAttribute("usemap").replace("#", "") + \'"]\');\n'+
      '\t\t\tif (!w || !nw || !map) return;\n'+
      '\t\t\tArray.prototype.forEach.call(map.querySelectorAll("area"), function(a){\n'+
      '\t\t\t\tif (!a.getAttribute("data-coords")) a.setAttribute("data-coords", a.getAttribute("coords"));\n'+
      '\t\t\t\ta.setAttribute("coords", a.getAttribute("data-coords").split(",").map(function(v){ return Math.round(v * w / nw); }).join(","));\n'+
      '\t\t\t});\n'+
      '\t\t});\n'+
      '\t}\n'+
      '\tfunction refreshImageMaps(){\n'+
      '\t\tsetTimeout(function(){\n'+
      '\t\t\tvar $ = window.jQuery;\n'+
      '\t\t\tif ($ && $.fn && $.fn.rwdImageMaps) $(root).find("img[usemap]").rwdImageMaps();\n'+
      '\t\t\telse scaleImageMaps();\n'+
      '\t\t}, 30);\n'+
      '\t}\n'+
      '\teach("img[usemap]", function(img){ img.addEventListener("load", refreshImageMaps); });\n'+
      '\twindow.addEventListener("resize", refreshImageMaps);\n'+
      '\tfunction openCategory(category){ activate(category, firstDetail[category]); }\n'+
      '\tfunction showDetail(anchorId, scroll){\n'+
      '\t\tvar category = anchorCategory[anchorId];\n'+
      '\t\tif (!category) return false;\n'+
      '\t\tactivate(category, anchorId);\n'+
      '\t\tif (scroll){\n'+
      '\t\t\tsetTimeout(function(){\n'+
      '\t\t\t\tvar target = document.getElementById(anchorId);\n'+
      '\t\t\t\tvar nav = root.querySelector(".payment_nav");\n'+
      '\t\t\t\tif (!target) return;\n'+
      '\t\t\t\tvar top = target.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop || 0) - (nav ? nav.offsetHeight : 0) - '+offset+';\n'+
      '\t\t\t\twindow.scrollTo({ top: Math.max(0, top), behavior: "smooth" });\n'+
      '\t\t\t}, 10);\n'+
      '\t\t}\n'+
      '\t\treturn true;\n'+
      '\t}\n'+
      '\teach(".payment_nav_links button", function(btn){\n'+
      '\t\tbtn.addEventListener("click", function(e){\n'+
      '\t\t\te.preventDefault();\n'+
      '\t\t\thistory.replaceState(null, "", window.location.pathname + window.location.search);\n'+
      '\t\t\topenCategory(btn.getAttribute("data-category"));\n'+
      '\t\t});\n'+
      '\t});\n'+
      '\teach(".payment_card", function(card){\n'+
      '\t\tcard.addEventListener("click", function(e){\n'+
      '\t\t\te.preventDefault();\n'+
      '\t\t\tvar target = card.getAttribute("data-target");\n'+
      '\t\t\thistory.replaceState(null, "", "#" + target);\n'+
      '\t\t\tshowDetail(target, true);\n'+
      '\t\t});\n'+
      '\t});\n'+
      '\tfunction handleHash(){\n'+
      '\t\tvar hash = decodeURIComponent(window.location.hash.replace("#", ""));\n'+
      '\t\tif (!(hash && showDetail(hash, true))) openCategory(defaultCategory);\n'+
      '\t}\n'+
      '\twindow.addEventListener("hashchange", handleHash);\n'+
      '\thandleHash();\n'+
      '\tfor (var k in navImages){ (new Image()).src = navImages[k]; } // 네비 이미지 미리 불러오기\n'+
      '})();\n'+
      '</script>';
  }
  function imageCodeBuild(mode, base){
    return imageCodeCollect(mode).then(function(info){
      return '<!-- 삭제금지 -->\n<link rel="stylesheet" href="https://image.wconcept.co.kr/images/img/publish/css/core.css">\n<!-- //삭제금지 -->\n\n'+
        imageCodeStyle(mode)+'\n\n'+
        imageCodeMarkup(mode, info, base)+'\n\n'+
        '<!-- 삭제금지 -->\n<script src="https://image.wconcept.co.kr/images/img/publish/js/jquery.rwdImageMaps.js"></script>\n<!-- //삭제금지 -->\n\n'+
        imageCodeScript(mode, info, base);
    });
  }
  var imageCodeBaseInput = document.getElementById("imageCodeBaseInput");
  var imageCodeBuildBtn = document.getElementById("imageCodeBuildBtn");
  var imageCodeMoTextEl = document.getElementById("imageCodeMoText");
  var imageCodePcTextEl = document.getElementById("imageCodePcText");
  var imageCodeBusy = false;
  // HTML 코드 탭을 열 때: 경로 표시 갱신, 이전에 만든 코드는 비움(편집 내용과 어긋나지 않도록)
  function resetImageCode(){
    if (imageCodeBaseInput) imageCodeBaseInput.value = settings.imageCodeBasePath || "";
    if (imageCodeMoTextEl) imageCodeMoTextEl.value = "";
    if (imageCodePcTextEl) imageCodePcTextEl.value = "";
  }
  if (imageCodeBaseInput) imageCodeBaseInput.addEventListener("change", function(){
    settings.imageCodeBasePath = imageCodeBaseInput.value.trim();
    saveWorkspace();
  });
  if (imageCodeBuildBtn) imageCodeBuildBtn.addEventListener("click", function(){
    if (imageCodeBusy) return;
    settings.imageCodeBasePath = (imageCodeBaseInput ? imageCodeBaseInput.value : "").trim();
    saveWorkspace();
    var base = imageCodeBase();
    if (!/^https?:\/\//.test(base)){ showToast("이미지 서버 폴더 경로(https://…)를 입력해주세요"); if (imageCodeBaseInput) imageCodeBaseInput.focus(); return; }
    if (igEditor) igCloseEditor(true);
    ensureAnchorIds();
    imageCodeBusy = true;
    imageCodeBuildBtn.disabled = true;
    showToast("이미지형 코드 만드는 중…");
    imageCodeBuild("mo", base).then(function(mo){
      imageCodeMoTextEl.value = mo;
      return imageCodeBuild("pc", base);
    }).then(function(pc){
      imageCodePcTextEl.value = pc;
      showToast("이미지형 코드를 만들었어요");
    }).catch(function(e){
      showToast(exportErrorMsg("이미지형 코드 만들기", e));
    }).then(function(){ imageCodeBusy = false; imageCodeBuildBtn.disabled = false; });
  });
  [["copyImageMoBtn", function(){ return imageCodeMoTextEl; }, "MO"], ["copyImagePcBtn", function(){ return imageCodePcTextEl; }, "PC"]].forEach(function(x){
    var btn = document.getElementById(x[0]);
    if (btn) btn.addEventListener("click", function(){
      var el = x[1]();
      if (!el || !el.value){ showToast("먼저 이미지형 코드 만들기를 눌러주세요"); return; }
      copyCodeText(el.value, "이미지형 " + x[2] + " 코드가 복사됐어요");
    });
  });
  function renderIntegrated(){
    if (!igShadow) return;
    ensureAnchorIds();
    renderIgMo(); // 같은 workspace 데이터로 MO 미리보기도 함께 갱신
    // 현재 탭/선택 결정: 기존 activeId를 우선 따라감
    var ac = activeCard();
    var navTabs = visibleNavTabs();
    if (!igActiveTab || navTabs.indexOf(igActiveTab) === -1) igActiveTab = ac && navTabs.indexOf(navTabOf(ac)) !== -1 ? navTabOf(ac) : navTabs[0];
    var list = igCardsForTab(igActiveTab);
    if (!list.some(function(x){ return x.id === igSelectedId; })) igSelectedId = list.length ? list[0].id : null;
    var sel = list.filter(function(x){ return x.id === igSelectedId; })[0] || null;
    var inner;
    if (!list.length){
      inner = '<p class="wc-cat-empty">준비 중인 혜택이 없습니다.</p>';
    }else{
      var tiles = list.map(function(x){ return tileMarkup(x, brandOf(x), x.id === igSelectedId); }).join("\n");
      inner = '<div class="wc-grid">\n'+tiles+'\n</div>\n'+
        (sel ? igManageBarMarkup(sel, list) : '')+ // 선택된 프로모션 관리바(편집 화면 전용 — 출력에는 없음)
        '<div class="wc-assemble-divider"></div>\n'+
        (sel && !sel.done ? '<div class="ig-draft-note">작성 중인 프로모션 — 제작 완료 전에는 실제 출력에 포함되지 않아요</div>' : '')+
        (sel ? '<div class="wc-asm-panel" id="wc-panel-'+sel.id+'" data-wc-asm-panel="'+sel.id+'" role="tabpanel">\n'+detailDesignMarkup(sel, true)+'\n</div>' : '');
    }
    // PC 출력(assembleModeSnippet("pc"))과 같은 구조: .wc-head → 네비 → 카테고리 패널(혜택카드 → 구분선 → 상세)
    igShadow.innerHTML =
      assembleGridStyleBlock(IG_SCOPE, 4, IG_PAGE_WIDTH, 8, "pc")+
      detailDesignStyleBlock(IG_SCOPE, "pc")+
      igEditorCss()+
      '<div class="ig-zoom-box"><div id="'+IG_SCOPE+'">'+
        '<div class="wc-head">\n<div class="wc-section">\n'+gridHeaderMarkup()+'\n</div>\n</div>\n'+
        navTabsMarkup(igActiveTab, "\n", navTabs)+'\n'+
        '<div class="wc-cat-panel" data-wc-cat-panel="'+esc(igActiveTab)+'">\n'+inner+'\n</div>\n'+
      '</div></div>';
    // 편집 화면 전용 표시: 상태 배지(확인 필요 / 작성중 / 완료) — 완료 검수 결과로 매 렌더 계산, 저장하지 않음
    list.forEach(function(x){
      var tile = igShadow.getElementById("wc-tile-"+x.id);
      if (!tile) return;
      if (!x.done) tile.classList.add("ig-draft");
      var st = igCardStatus(x);
      var badge = document.createElement("span");
      badge.className = "ig-badge is-" + st.key;
      badge.textContent = st.label;
      badge.title = st.title;
      tile.appendChild(badge);
    });
    // 네비 노출 설정 버튼(편집 화면 전용, 네비 바 밖 — 네비 아래 여백 우측에 작게, 출력에는 없음)
    var navBar = igShadow.querySelector(".wc-cat-panel");
    if (navBar){
      var cfgBtn = document.createElement("button");
      cfgBtn.type = "button";
      cfgBtn.className = "ig-navcfg-btn";
      cfgBtn.setAttribute("data-ig-navcfg", "");
      cfgBtn.textContent = "탭 노출 " + navTabs.length + "/" + NAV_TABS.length + " ▾";
      navBar.appendChild(cfgBtn);
    }
    // 프로모션 관리 UI(편집 화면 전용 — Shadow DOM 안에만 덧붙이고 출력 마크업/데이터 구조는 그대로)
    igAttachManageUi(list, sel);
    // 인트로 두 타이틀 직접 편집
    igMarkEditable(igShadow.querySelector(".wc-head .wc-subtitle"), IG_SETTINGS_ID, "s:introSubtitle");
    igMarkEditable(igShadow.querySelector(".wc-head .wc-title"), IG_SETTINGS_ID, "s:introTitle");
    // 한 줄 직접 편집 대상 표시(출력 마크업은 그대로, 렌더 후 data 속성만 부여)
    list.forEach(function(x){
      var tile = igShadow.getElementById("wc-tile-"+x.id);
      if (!tile) return;
      igMarkEditable(tile.querySelector(".name"), x.id, "cardLabel");
      var logoEl = tile.querySelector(".logo");
      if (logoEl){ logoEl.setAttribute("data-ig-brand", x.id); logoEl.setAttribute("title", "로고(브랜드) 변경"); }
      igMarkEditable(tile.querySelector(".headline"), x.id, "headline");
    });
    if (sel){
      var detailEl = igShadow.getElementById("wc-detail-"+sel.id);
      if (detailEl){
        igMarkEditable(detailEl.querySelector(".detail-design-cardname"), sel.id, "promoSectionTitle");
        igMarkEditable(detailEl.querySelector(".detail-design-title"), sel.id, "promoSectionContent");
        igMarkDetailBodies(detailEl, sel);
        igMarkExtraNotes(detailEl, sel);
      }
    }
    igApplyCheck(); // 완료 검수 누락 표시(있을 때만)
    applyIntegratedZoom();
  }
  function applyIntegratedZoom(){
    if (!igShadow) return;
    var box = igShadow.querySelector(".ig-zoom-box");
    if (!box) return;
    var w = igHostEl.clientWidth;
    var fit = igZoomMode === "fit";
    var IG_CONTENT_WIDTH = 900; // PC 페이지 가운데 실제 콘텐츠 폭(혜택배너 그리드·상세 860px + 여유)
    var z = fit ? (w ? Math.min(1, w / IG_PAGE_WIDTH) : 1) : (Number(igZoomMode) / 100 || 1);
    // 80%: 창이 좁아 콘텐츠가 안 들어가면 들어가는 만큼만 자동 축소(가로 스크롤 없이 sticky 네비 유지). 100%는 기존처럼 실제 크기
    if (igZoomMode === "80" && w) z = Math.min(z, w / IG_CONTENT_WIDTH);
    box.style.zoom = String(z);
    box.style.setProperty("--ig-ui", String(1 / z)); // 편집 화면 전용 배지/관리바 크기 보정(출력과 무관)
    if (fit){
      // 화면 맞춤: 가로 스크롤 없음(페이지 sticky 네비가 창 스크롤 기준으로 동작)
      box.style.marginLeft = "";
      igHostEl.style.overflowX = "visible";
      return;
    }
    // 80% / 100%: PC 페이지(1902px)의 실제 콘텐츠(가운데 약 900px)를 기준으로 좌우 빈 여백을 잘라 가운데 정렬.
    // 콘텐츠가 다 들어가면 잘라내기(clip — 스크롤 컨테이너가 아니라 sticky 네비 유지), 안 들어가면 가로 스크롤 + 가운데로 이동
    var scaledW = IG_PAGE_WIDTH * z;
    if (IG_CONTENT_WIDTH * z <= w){
      igHostEl.style.overflowX = "clip";
      box.style.marginLeft = (Math.min(0, (w - scaledW) / 2) / z) + "px"; // zoom 요소의 margin은 zoom 배율이 곱해지므로 나눠서 지정
    }else{
      box.style.marginLeft = "";
      igHostEl.style.overflowX = "auto";
      igHostEl.scrollLeft = Math.max(0, (igHostEl.scrollWidth - w) / 2);
    }
  }
  // ---------- 2단계: 한 줄 텍스트 직접 편집 ----------
  // 화면 텍스트(가공값)가 아니라 workspace 원본 값을 input에 넣고, 저장 규칙은 기존 프로모션 제작 탭과 동일하게 적용
  // 편집 경로: 카드 필드는 이름 그대로(cardLabel 등), 상세는 "d:N:key", 추가 행은 "d:N:x:K:label|value"
  var IG_EDIT_LABELS = { cardLabel:"카드사명", headline:"혜택문구", promoSectionTitle:"프로모션명", promoSectionContent:"메인 혜택문구",
    targetLabel:"대상 라벨", target:"대상", periodLabel:"기간 라벨", period:"기간", contentLabel:"내용 라벨", contentLines:"내용",
    notes:"상세 유의사항", label:"추가 행 라벨", value:"추가 행 값", introSubtitle:"인트로 보조 타이틀", introTitle:"인트로 메인 타이틀", title:"제목", contentRaw:"내용", ctaLabel:"랜딩 버튼명", ctaUrl:"랜딩 링크 URL" };
  var IG_SETTINGS_ID = "__settings__"; // 인트로 문구는 카드가 아니라 작업월 settings에 저장
  var IG_MULTILINE = { target:true, period:true, contentLines:true, notes:true, value:true, contentRaw:true }; // 기존 탭에서도 textarea인 필드
  var igEditor = null; // { input, el(팝오버), cardId, field, target }
  function igParsePath(fld){
    var p = String(fld).split(":");
    if (p[0] === "s") return { settings:true, key:p[1] };
    if (p[0] === "d" && p[2] === "e") return { detail:Number(p[1]), extra:Number(p[3]), key:p[4] }; // 상세내용 N의 추가 유의사항 details[N].extraNotesSections[I]
    if (p[0] === "e") return { extra:Number(p[1]), key:p[2] }; // 공통 유의사항 card.extraNotesSections[I]
    if (p[0] !== "d") return { key:fld };
    if (p[2] === "x") return { detail:Number(p[1]), row:Number(p[3]), key:p[4] };
    return { detail:Number(p[1]), key:p[2] };
  }
  function igFieldLabel(fld){
    var p = igParsePath(fld), base = IG_EDIT_LABELS[p.key] || p.key;
    if (p.extra != null && p.detail == null) return "공통 유의사항 "+String(p.extra+1).padStart(2,"0")+" · "+base;
    if (p.extra != null) return "상세내용 "+String(p.detail+1).padStart(2,"0")+" · 추가 유의사항 "+String(p.extra+1).padStart(2,"0")+" · "+base;
    return p.detail == null ? base : "상세내용 "+String(p.detail+1).padStart(2,"0")+" · "+base;
  }
  function igMarkEditable(el, cardId, fld){
    if (!el) return;
    el.setAttribute("data-ig-edit", fld);
    el.setAttribute("data-ig-card", cardId);
    el.setAttribute("title", igFieldLabel(fld)+" 수정");
  }
  // 프로모션 상태(표시 전용): 필수값 미완성이면 done 여부와 관계없이 "확인 필요" 우선
  function igCardStatus(x){
    if (validateCardForDone(x).errors.length) return { key:"check", label:"확인 필요", title:"필수 항목 미완성" };
    if (!x.done) return { key:"draft", label:"작성중", title:"필수값 입력 완료 · 아직 완료 처리 전" };
    return { key:"done", label:"완료", title:"완료" };
  }
  // 선택된 프로모션 관리바: 이름 | 외부 연결 #id | [링크 복사][편집][완료][삭제] — 버튼은 기존 data-ig-act / data-ig-copy-anchor 이벤트 그대로
  function igManageBarMarkup(x, list){
    var st = igCardStatus(x);
    var pos = list ? list.indexOf(x) : -1, total = list ? list.length : 0;
    var order = pos !== -1 && total > 1
      ? '<span class="ig-mb-order" title="혜택배너 순서(이 탭 안)">'+
          '<button type="button" class="ig-mb-btn ig-mb-move" data-ig-act="move-prev" data-ig-id="'+x.id+'"'+(pos === 0 ? ' disabled' : '')+' title="앞으로">◀</button>'+
          '<span class="ig-mb-pos">순서 '+(pos+1)+' / '+total+'</span>'+
          '<button type="button" class="ig-mb-btn ig-mb-move" data-ig-act="move-next" data-ig-id="'+x.id+'"'+(pos === total-1 ? ' disabled' : '')+' title="뒤로">▶</button>'+
        '</span>'
      : '';
    return '<div class="ig-manage-bar">'+
      '<span class="ig-mb-status is-'+st.key+'" title="'+escAttr(st.title)+'">'+esc(st.label)+'</span>'+
      '<span class="ig-mb-name">'+esc(promoNameOf(x))+'</span>'+
      (x.anchorId ? '<span class="ig-mb-sep">·</span><span class="ig-anchor-label" title="외부 연결(딥링크 앵커)">#'+esc(x.anchorId)+'</span>' : '')+
      '<span class="ig-mb-actions">'+
        order+
        (x.anchorId ? '<button type="button" class="ig-mb-btn" data-ig-copy-anchor="'+x.id+'">링크 복사</button>' : '')+
        '<button type="button" class="ig-mb-btn" data-ig-act="edit" data-ig-id="'+x.id+'">편집</button>'+
        (x.done ? '<span class="ig-mb-btn is-done-chip">✓ 완료됨</span>'
                : '<button type="button" class="ig-mb-btn is-primary" data-ig-act="done" data-ig-id="'+x.id+'">완료</button>')+
        '<button type="button" class="ig-mb-btn is-danger" data-ig-act="delete" data-ig-id="'+x.id+'">삭제</button>'+
      '</span>'+
    '</div>';
  }
  // 외부 연결 표시(편집 화면 전용): "외부 연결: #anchorId" + [링크 복사]
  function igAnchorMarkup(x){
    return '<span class="ig-anchor-label" title="외부 딥링크 앵커">외부 연결: #'+esc(x.anchorId)+'</span>'+
      '<button type="button" class="ig-tool" data-ig-copy-anchor="'+x.id+'">링크 복사</button>';
  }
  function igCopyAnchor(btn){
    var card = igCardById(btn.getAttribute("data-ig-copy-anchor"));
    if (!card || !card.anchorId) return;
    var url = anchorLinkFor(card);
    function done(){
      btn.textContent = "복사됨";
      btn.classList.add("is-copied");
      setTimeout(function(){ if (btn.isConnected){ btn.textContent = "링크 복사"; btn.classList.remove("is-copied"); } }, 1500);
    }
    if (navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(url).then(done, function(){ copyPlainText(url); done(); });
    }else{ copyPlainText(url); done(); }
  }
  // ---------- 기획안 붙여넣기: 상세 카드에서 Cmd/Ctrl+V ----------
  // 엑셀에서 "대상 | 값 / 기간 | 값 / 내용 | 값 / 유의사항 | 값" 행을 범위 복사해 상세 카드 안에서 붙여넣으면 해당 상세의 target/period/contentLines/notes에 바로 입력.
  // 추가 유의사항·혜택배너는 대상 아님. 구조가 확인되지 않으면 아무것도 바꾸지 않고 기본 붙여넣기 그대로
  // 엑셀 TSV: 열=탭, 행=CRLF/CR/LF(혼용 가능). 셀 안 줄바꿈/탭/따옴표가 있으면 "..."로 감싸지고 내부 "는 ""로 들어옴
  // 따옴표 없이 셀 안 줄바꿈이 그대로 들어오는 경우도 있어, 그 줄들은 별도 행으로 나뉜 뒤 parseDetailPaste에서 이어 붙임
  function parseTsv(text){
    var s = String(text||"").replace(/[​﻿]/g, "");
    var rows = [], row = [], cell = "", i = 0, quoted = false, atStart = true;
    function endRow(){ row.push(cell); rows.push(row); row = []; cell = ""; atStart = true; }
    while (i < s.length){
      var ch = s[i];
      if (quoted){
        if (ch === '"'){
          if (s[i+1] === '"'){ cell += '"'; i += 2; continue; }
          var nx = s[i+1];
          if (nx === undefined || nx === "\t" || nx === "\n" || nx === "\r"){ quoted = false; i++; continue; }
          cell += ch; i++; continue; // 닫는 따옴표가 아니면 문자 그대로
        }
        if (ch === "\r"){ cell += "\n"; i += s[i+1] === "\n" ? 2 : 1; continue; } // 셀 안 CRLF/CR → \n
        cell += ch; i++; continue;
      }
      if (atStart && ch === '"'){ quoted = true; atStart = false; i++; continue; }
      if (ch === "\t"){ row.push(cell); cell = ""; atStart = true; i++; continue; }
      if (ch === "\r"){ endRow(); i += s[i+1] === "\n" ? 2 : 1; continue; }
      if (ch === "\n"){ endRow(); i++; continue; }
      cell += ch; atStart = false; i++;
    }
    if (cell !== "" || row.length) endRow();
    return rows;
  }
  var DETAIL_PASTE_FIELDS = { target:"target", period:"period", content:"contentLines", notes:"notes" };
  // 라벨 비교: 공백(nbsp 포함)·콜론·기호(*, ·, ■, -, [ ] 등)를 모두 무시
  function pasteLabelNorm(v){ return String(v||"").replace(/[^0-9A-Za-z가-힣]/g, ""); }
  // 반환: { target?, period?, content?, notes? } — 인식된 항목만. 하나도 없으면 null(기본 붙여넣기)
  // - 행의 셀 중 왼쪽부터 처음 나오는 라벨 셀을 항목으로, 그 오른쪽 첫 비어 있지 않은 셀을 값으로 사용(병합셀로 생긴 빈 열은 건너뜀)
  // - 라벨 없는 행: 첫 셀이 비었거나(세로 병합 라벨) 값이 한 칸뿐(따옴표 없이 들어온 셀 안 줄바꿈)이면 직전 항목 값에 줄 추가, 아니면 무시
  // - 인식 못 한 행이 있어도 전체를 취소하지 않음. 같은 항목이 다시 나오면 처음 것만 사용
  function parseDetailPaste(text, detail){
    if (!text || text.indexOf("\t") === -1) return null; // 일반 텍스트(탭 없음)는 기존 붙여넣기 동작
    var names = { target:["대상"], period:["기간"], content:["내용"], notes:["유의사항"] };
    if (detail){
      if (detail.targetLabel) names.target.push(detail.targetLabel);
      if (detail.periodLabel) names.period.push(detail.periodLabel);
      if (detail.contentLabel) names.content.push(detail.contentLabel);
    }
    function keyOf(cell){
      var n = pasteLabelNorm(cell);
      if (!n) return null;
      return Object.keys(names).filter(function(k){ return names[k].some(function(x){ return pasteLabelNorm(x) === n; }); })[0] || null;
    }
    function filled(c){ return !!String(c||"").trim(); }
    var rows = parseTsv(text);
    var out = {}, cur = null;
    for (var i = 0; i < rows.length; i++){
      var r = rows[i];
      var cells = r.filter(filled);
      if (!cells.length) continue; // 빈 행
      var li = -1, k = null;
      for (var x = 0; x < r.length; x++){ if (filled(r[x])){ k = keyOf(r[x]); if (k){ li = x; break; } } }
      if (k){
        if (k in out){ cur = null; continue; } // 중복 항목은 무시
        var value = "";
        for (var y = li + 1; y < r.length; y++){ if (filled(r[y])){ value = r[y]; break; } }
        out[k] = String(value);
        cur = k;
        continue;
      }
      if (cur && (!filled(r[0]) || cells.length === 1)){
        var add = cells[0];
        out[cur] = out[cur] ? out[cur] + "\n" + add : String(add);
        continue;
      }
      cur = null; // 인식 못 한 행: 건너뜀
    }
    var result = {}, count = 0;
    Object.keys(out).forEach(function(k){
      // 유의사항은 셀 원문 그대로(줄바꿈·**굵게**·①/가. 표기 유지), 나머지는 줄 앞뒤 공백만 정리
      var v = k === "notes" ? out[k] : out[k].split("\n").map(function(l){ return l.trim(); }).join("\n");
      v = v.replace(/^\s*\n|\n\s*$/g, "").replace(/^\n+|\n+$/g, "");
      if (!v.trim()) return; // 값이 비어 있으면 적용하지 않음(기존 값 유지)
      result[k] = v; count++;
    });
    return count ? result : null;
  }
  // 붙여넣을 상세 찾기: ① 이벤트 경로의 [data-ig-body](상세 카드 빈 곳/텍스트 편집칸) ② 열려 있는 편집칸의 d:N 경로
  // ③ 재렌더링 등으로 focus가 사라져 body로 들어온 경우 → 마지막으로 누른 상세 카드
  var igPasteLastBody = null; // "cardId:di"
  function igPasteBodyKey(e){
    var path = e.composedPath ? e.composedPath() : [e.target];
    for (var i = 0; i < path.length; i++){
      var n = path[i];
      if (n && n.getAttribute && n.hasAttribute("data-ig-body")) return n.getAttribute("data-ig-body");
    }
    return null;
  }
  document.addEventListener("pointerdown", function(e){ igPasteLastBody = igPasteBodyKey(e); }, true);
  function igHandleDetailPaste(e){
    if (e.defaultPrevented || !integratedVisible()) return;
    var key = igPasteBodyKey(e);
    if (!key && igEditor && igEditor.input === (igShadow && igShadow.activeElement)){
      var m = /^d:(\d+):(?!e:)/.exec(igEditor.field || ""); // 추가 유의사항 편집칸은 기획안 붙여넣기 대상 아님(기존과 동일)
      if (m) key = igEditor.cardId + ":" + m[1];
    }
    if (!key && igPasteLastBody && (e.target === document.body || e.target === document.documentElement)) key = igPasteLastBody;
    if (!key) return;
    var sep = key.lastIndexOf(":");
    var card = igCardById(key.slice(0, sep)), di = Number(key.slice(sep + 1));
    var d = card && card.details && card.details[di];
    if (!d) return;
    var text = "";
    try{ text = e.clipboardData ? e.clipboardData.getData("text/plain") : ""; }catch(err){ text = ""; }
    if (text.indexOf("\t") !== -1 && window.console && console.debug) console.debug("[기획안 붙여넣기] text/plain =", JSON.stringify(text)); // 실제 클립보드 형태 확인용
    var parsed = parseDetailPaste(text, d);
    if (!parsed) return; // 구조가 아니면 기본 동작(편집 중 input에 일반 붙여넣기 등) 그대로
    e.preventDefault();
    if (igEditor) igCloseEditor(false); // 편집 중이던 칸은 취소(붙여넣은 값이 우선)
    if ("target" in parsed) d.target = parsed.target;                                   // 직접 편집과 같은 저장 형식
    if ("period" in parsed) d.period = parsed.period;
    if ("content" in parsed) d.contentLines = parsed.content.split("\n");
    if ("notes" in parsed) d.notes = parsed.notes.split("\n").map(noteLineTrim).filter(function(n){ return !noteLineIsEmpty(n); }); // 직접 편집과 같은 저장 규칙(한 줄 = 한 항목)
    igSelectCard(card.id);
    persist(); igDirty = true;
    renderAll(); // 프로모션 제작 화면 + MO 미리보기 + HTML 코드 즉시 반영
    var applied = Object.keys(DETAIL_PASTE_FIELDS).filter(function(k){ return k in parsed; }).map(function(k){ return { target:"대상", period:"기간", content:"내용", notes:"유의사항" }[k]; });
    showToast("상세내용 "+String(di+1).padStart(2,"0")+"에 "+applied.join("·")+" 입력했어요");
  }
  // ---------- 완료 전 필수값 자동 검수 ----------
  // 데이터는 읽기만 함. errors가 하나라도 있으면 완료 차단, warnings(유의사항 비어 있음)는 안내만
  // fld: 화면 표시 위치 키(brand / cardLabel / headline / d:N:target|period|contentLines|notes / anchor)
  var igCheck = null;      // { cardId } — 완료를 시도했다가 막힌 프로모션(저장하지 않음)
  var igCheckPanel = null; // 생성기 안 작은 안내창(main document)
  function validateCardForDone(card){
    var errors = [], warnings = [];
    function str(v){ return String(v == null ? "" : v).trim(); }
    var brandOk = card.brand === "custom" ? !!str(card.customLabel) : !!(card.brand && BRANDS[card.brand]);
    if (!brandOk) errors.push({ fld:"brand", msg:"카드사/브랜드가 비어 있습니다." });
    if (!str(card.cardLabel) && !str(card.promoSectionTitle)) errors.push({ fld:"cardLabel", msg:"카드명(프로모션명)이 비어 있습니다." });
    if (!str(card.headline)) errors.push({ fld:"headline", msg:"혜택문구가 비어 있습니다." });
    var details = Array.isArray(card.details) ? card.details : [];
    if (!details.length) errors.push({ fld:"", msg:"상세내용이 없습니다." });
    var multi = details.length > 1;
    details.forEach(function(d, i){
      d = d || {};
      var pre = multi ? "상세내용 " + String(i+1).padStart(2,"0") + "의 " : "";
      if (!str(d.target)) errors.push({ fld:"d:"+i+":target", msg: pre + (d.targetLabel||"대상") + "이 비어 있습니다." });
      if (!str(d.period)) errors.push({ fld:"d:"+i+":period", msg: pre + (d.periodLabel||"기간") + "이 비어 있습니다." });
      if (!(d.contentLines||[]).some(function(l){ return str(l); })) errors.push({ fld:"d:"+i+":contentLines", msg: pre + (d.contentLabel||"내용") + "이 비어 있습니다." });
      if (!(d.notes||[]).some(function(n){ return str(n); })) warnings.push({ fld:"d:"+i+":notes", msg: pre + "유의사항이 비어 있습니다." });
    });
    if (!isValidAnchorId(card.anchorId)) errors.push({ fld:"anchor", msg:"외부 연결(anchorId)이 없습니다." });
    else if (cards.some(function(o){ return o !== card && o.anchorId === card.anchorId; })) errors.push({ fld:"anchor", msg:"외부 연결 #" + card.anchorId + "이(가) 같은 작업월에서 중복됩니다." });
    return { errors:errors, warnings:warnings };
  }
  function igCheckTargets(cardId, fld){
    if (!fld) return [];
    if (fld === "brand"){ var tile = igShadow.getElementById("wc-tile-"+cardId); return tile ? [tile.querySelector(".brand")] : []; }
    if (fld === "anchor") return Array.prototype.slice.call(igShadow.querySelectorAll(".ig-manage-bar .ig-anchor-label"));
    return Array.prototype.slice.call(igShadow.querySelectorAll('[data-ig-card="'+cardId+'"][data-ig-edit="'+fld+'"]'));
  }
  function igCloseCheckPanel(){ if (igCheckPanel && igCheckPanel.parentNode) igCheckPanel.parentNode.removeChild(igCheckPanel); igCheckPanel = null; }
  // renderIntegrated 끝에서 호출: 막힌 프로모션을 다시 검사해 표시 갱신(모두 채워지면 자동 해제)
  function igApplyCheck(){
    if (!igCheck){ igCloseCheckPanel(); return; }
    var card = igCardById(igCheck.cardId);
    if (!card || card.done){ igCheck = null; igCloseCheckPanel(); return; }
    var check = validateCardForDone(card);
    if (!check.errors.length){
      igCheck = null; igCloseCheckPanel();
      showToast("필수값이 모두 입력됐어요. 완료를 다시 눌러주세요");
      return;
    }
    check.errors.forEach(function(it){ igCheckTargets(card.id, it.fld).forEach(function(el){ if (el) el.classList.add("ig-invalid"); }); });
    check.warnings.forEach(function(it){ igCheckTargets(card.id, it.fld).forEach(function(el){ if (el) el.classList.add("ig-warn"); }); });
    if (!igCheckPanel){
      igCheckPanel = document.createElement("div");
      igCheckPanel.className = "ig-check-panel";
      igCheckPanel.setAttribute("role", "alert");
      igCheckPanel.addEventListener("click", function(e){
        if (e.target.closest("[data-check-close]")){ igCheck = null; igCloseCheckPanel(); renderIntegrated(); }
      });
      document.body.appendChild(igCheckPanel);
    }
    var name = card.cardLabel || (BRANDS[card.brand] && BRANDS[card.brand].label) || "프로모션";
    igCheckPanel.innerHTML =
      '<button type="button" class="ig-check-close" data-check-close aria-label="닫기">×</button>'+
      '<b>완료할 수 없습니다.</b> <span class="ig-check-name">'+esc(name)+'</span>'+
      '<ul>'+check.errors.map(function(it){ return '<li>'+esc(it.msg)+'</li>'; }).join("")+'</ul>'+
      (check.warnings.length ? '<div class="ig-check-warn">참고(완료 가능): '+esc(check.warnings.map(function(it){ return it.msg; }).join(" "))+'</div>' : '');
  }
  // ---------- 프로모션 관리 UI: 혜택배너 [편집][완료][삭제] / + 프로모션 추가 / + 상세내용 추가 ----------
  function igAttachManageUi(list, sel){
    list.forEach(function(x){
      var tile = igShadow.getElementById("wc-tile-"+x.id);
      if (!tile) return;
      if (x.anchorId){
        var anchorEl = document.createElement("div");
        anchorEl.className = "ig-tile-anchor";
        anchorEl.textContent = "#" + x.anchorId;
        tile.appendChild(anchorEl);
      }
    });
    var panel = igShadow.querySelector(".wc-cat-panel");
    var addCard = document.createElement("button");
    addCard.type = "button";
    addCard.className = "ig-add-tile";
    addCard.setAttribute("data-ig-act", "add-card");
    addCard.textContent = "프로모션 추가";
    var grid = panel && panel.querySelector(".wc-grid");
    if (grid) grid.appendChild(addCard);
    else if (panel) panel.insertBefore(addCard, panel.firstChild);
    if (sel){
      var detailEl = igShadow.getElementById("wc-detail-"+sel.id);
      var bodies = detailEl ? detailEl.querySelectorAll(".detail-design-body") : [];
      var lastBody = bodies[bodies.length - 1];
      if (lastBody){
        var addDetail = document.createElement("button");
        addDetail.type = "button";
        addDetail.className = "ig-add-detail";
        addDetail.setAttribute("data-ig-act", "add-detail");
        addDetail.setAttribute("data-ig-id", sel.id);
        addDetail.textContent = "상세내용 추가";
        var nx = lastBody.nextElementSibling;
        var afterEl = nx && nx.classList.contains("wc-extra-notes") && !nx.classList.contains("wc-common-notes") ? nx : lastBody; // 마지막 상세의 추가 유의사항 아래
        afterEl.parentNode.insertBefore(addDetail, afterEl.nextSibling);
      }
    }
  }
  // 프로모션 삭제(기존 프로모션 제작 목록의 삭제 로직과 동일): 마지막 1개면 기본 카드로 교체, 조립/네비 순서에서도 제거
  function deleteCardData(c){
    if (cards.length <= 1){ cards[0] = blankCard(); activeId = cards[0].id; }
    else {
      var idx = cards.indexOf(c); cards.splice(idx, 1);
      if (activeId === c.id) activeId = cards[Math.max(0, idx-1)].id;
    }
    CATEGORIES.forEach(function(cat){
      var orderIdx = assemblyOrder[cat].indexOf(c.id);
      if (orderIdx !== -1) assemblyOrder[cat].splice(orderIdx, 1);
    });
    NAV_TABS.forEach(function(tab){
      var navIdx = navOrder[tab].indexOf(c.id);
      if (navIdx !== -1) navOrder[tab].splice(navIdx, 1);
    });
    persist();
  }
  function igSelectCard(id){
    igSelectedId = id;
    if (activeId !== id){ activeId = id; igDirty = true; }
  }
  function igRunManageAction(act, id, idx){
    if (igEditor) igCloseEditor(true);
    igCloseBrandPicker();
    igCloseNavCfg();
    var card = id ? igCardById(id) : null;
    if ((act === "move-prev" || act === "move-next") && card){
      igSelectCard(card.id);
      if (igMoveCard(card, act === "move-prev" ? -1 : 1)){ persist(); igDirty = true; }
      renderIntegrated();
      return;
    }
    if (act === "edit" && card){
      igSelectCard(card.id);
      renderIntegrated();
      var head = igShadow.getElementById("wc-detail-"+card.id);
      if (head) head.scrollIntoView({ behavior:"smooth", block:"start" });
    }else if (act === "done" && card){
      ensureAnchorIds(card); // 기본 브랜드 그대로 완료하는 경우(실제 카카오페이 프로모션)도 여기서 앵커 생성
      var check = validateCardForDone(card); // 완료 전 필수값 자동 검수
      if (check.errors.length){
        igCheck = { cardId: card.id };      // 완료하지 않음 — 누락 위치 표시 + 안내창(값을 고치면 렌더 때마다 다시 검사해 자동 해제)
        igSelectCard(card.id);
        renderIntegrated();
        return;
      }
      if (igCheck && igCheck.cardId === card.id) igCheck = null;
      card.done = true; // 기존 "제작 완료" 버튼과 동일
      persist(); igDirty = true;
      renderIntegrated();
      showToast(check.warnings.length ? "완료했어요 · " + check.warnings[0].msg.replace(/\.$/, "") + (check.warnings.length > 1 ? " 외 " + (check.warnings.length - 1) + "건" : "") : "완료했어요");
    }else if (act === "delete" && card){
      var name = card.cardLabel || (BRANDS[card.brand] && BRANDS[card.brand].label) || "이 프로모션";
      if (!window.confirm("'"+name+"' 프로모션을 삭제할까요?\n혜택배너·상세내용·유의사항·안내문구 등 이 프로모션의 데이터가 모두 삭제됩니다.")) return;
      var before = igCardsForTab(igActiveTab).map(function(x){ return x.id; });
      var pos = before.indexOf(card.id);
      deleteCardData(card); // 카드 삭제 + assemblyOrder/navOrder 정리 + 마지막 1개 처리 + persist
      // 같은 탭에서 바로 다음(없으면 이전) 프로모션 선택
      var after = igCardsForTab(igActiveTab).map(function(x){ return x.id; });
      var nextId = after.length ? after[Math.min(Math.max(pos, 0), after.length - 1)] : activeId;
      if (nextId) igSelectCard(nextId);
      igDirty = true;
      renderIntegrated();
    }else if (act === "add-card"){
      var nc = blankCard();          // 기존 "+ 프로모션 추가"와 같은 생성 로직(작성 중 상태로 시작)
      nc.category = igActiveTab;     // 기존 "노출 탭" 선택과 같은 규칙으로 현재 카테고리 지정
      cards.push(nc);
      igSelectCard(nc.id);
      persist(); igDirty = true;
      renderIntegrated();
      var newTile = igShadow.getElementById("wc-tile-"+nc.id);
      if (newTile) newTile.scrollIntoView({ behavior:"smooth", block:"center" });
    }else if (act === "del-detail" && card){
      var di = Number(idx);
      if (!card.details || !card.details[di] || card.details.length <= 1) return;
      if (!window.confirm("상세내용 "+String(di+1).padStart(2,"0")+"을(를) 삭제할까요?\n이 상세내용의 대상·기간·내용·추가 행·유의사항이 삭제됩니다. (프로모션은 삭제되지 않아요)")) return;
      igSelectCard(card.id);
      card.details.splice(di, 1); // 기존 상세내용 삭제와 동일(2개 이상일 때만)
      persist();
      igDirty = true;
      renderIntegrated();
    }else if (act === "del-extra" && card){
      var ep = String(idx).split(":"), edi = Number(ep[0]), ei = Number(ep[1]); // idx = "상세N:섹션I"
      var ed = card.details && card.details[edi];
      if (!ed || !ed.extraNotesSections || !ed.extraNotesSections[ei]) return;
      var secName = (ed.extraNotesSections[ei].title||"").trim();
      if (!window.confirm("상세내용 "+String(edi+1).padStart(2,"0")+"의 추가 유의사항 "+String(ei+1).padStart(2,"0")+(secName ? " '"+secName+"'" : "")+"을(를) 삭제할까요?\n이 섹션의 제목과 내용이 삭제됩니다. (프로모션은 삭제되지 않아요)")) return;
      igSelectCard(card.id);
      ed.extraNotesSections.splice(ei, 1); // 기존 추가 유의사항 섹션 삭제와 동일
      persist();
      igDirty = true;
      renderIntegrated();
    }else if (act === "add-extra" && card){
      var adi = Number(idx), ad = card.details && card.details[adi]; // idx = 상세내용 N
      if (!ad) return;
      if (!Array.isArray(ad.extraNotesSections)) ad.extraNotesSections = [];
      ad.extraNotesSections.push(blankExtraNotesSection()); // 기존 "+ 추가 유의사항 섹션 추가"와 동일(이 상세내용에)
      igSelectCard(card.id);
      persist(); igDirty = true;
      renderIntegrated();
      var ek = "d:"+adi+":e:"+(ad.extraNotesSections.length-1)+":title";
      var et = igShadow.querySelector('[data-ig-card="'+card.id+'"][data-ig-edit="'+ek+'"]');
      if (et){ et.scrollIntoView({ behavior:"smooth", block:"center" }); setTimeout(function(){ if (et.isConnected) igOpenEditor(et); }, 350); } // 새 섹션 제목부터 바로 편집
    }else if (act === "del-common" && card){
      var ci = Number(idx);
      if (!card.extraNotesSections || !card.extraNotesSections[ci]) return;
      var cName = (card.extraNotesSections[ci].title||"").trim();
      if (!window.confirm("공통 유의사항 "+String(ci+1).padStart(2,"0")+(cName ? " '"+cName+"'" : "")+"을(를) 삭제할까요?\n이 섹션의 제목과 내용이 삭제됩니다. (프로모션은 삭제되지 않아요)")) return;
      igSelectCard(card.id);
      card.extraNotesSections.splice(ci, 1);
      persist(); igDirty = true;
      renderIntegrated();
    }else if (act === "add-common" && card){
      if (!Array.isArray(card.extraNotesSections)) card.extraNotesSections = [];
      card.extraNotesSections.push(blankExtraNotesSection());
      igSelectCard(card.id);
      persist(); igDirty = true;
      renderIntegrated();
      var ck2 = "e:"+(card.extraNotesSections.length-1)+":title";
      var ct2 = igShadow.querySelector('[data-ig-card="'+card.id+'"][data-ig-edit="'+ck2+'"]');
      if (ct2){ ct2.scrollIntoView({ behavior:"smooth", block:"center" }); setTimeout(function(){ if (ct2.isConnected) igOpenEditor(ct2); }, 350); } // 새 섹션 제목부터 바로 편집
    }else if (act === "add-cta" && card){
      var cd = card.details && card.details[Number(idx)];
      if (!cd) return;
      igSelectCard(card.id);
      cd.ctaLabel = ""; cd.ctaUrl = "";
      persist(); igDirty = true;
      renderIntegrated();
      var ck = "d:"+Number(idx)+":ctaLabel";
      var ct = igShadow.querySelector('[data-ig-card="'+card.id+'"][data-ig-edit="'+ck+'"]');
      if (ct) igOpenEditor(ct); // 버튼명부터 바로 편집
    }else if (act === "del-cta" && card){
      var dd = card.details && card.details[Number(idx)];
      if (!dd || !hasDetailCta(dd)) return;
      if (!window.confirm("상세내용 "+String(Number(idx)+1).padStart(2,"0")+"의 랜딩 버튼을 삭제할까요?")) return;
      igSelectCard(card.id);
      delete dd.ctaLabel; delete dd.ctaUrl;
      persist(); igDirty = true;
      renderIntegrated();
    }else if (act === "add-detail" && card){
      if (!Array.isArray(card.details)) card.details = [];
      card.details.push(blankDetail()); // 기존 "+ 상세내용 추가"와 동일
      persist(); igDirty = true;
      renderIntegrated();
      var key = "d:"+(card.details.length-1)+":target";
      var target = igShadow.querySelector('[data-ig-card="'+card.id+'"][data-ig-edit="'+key+'"]');
      if (target){ target.scrollIntoView({ behavior:"smooth", block:"center" }); setTimeout(function(){ if (target.isConnected) igOpenEditor(target); }, 350); } // 새 상세내용의 대상부터 바로 편집
    }
  }
  // 추가 유의사항 편집 표시: 출력은 빈 섹션/빈 제목/빈 목록을 생략하므로(extraNotesSectionMarkup) 같은 조건으로 매핑하고
  // 빈 부분은 편집 화면 전용 자리 표시로 채움.
  // - 상세내용별(details[N]): 각 상세 박스 바로 다음 형제(.wc-extra-notes). 출력에서 접혀 있는 본문은 편집 화면에서만 펼쳐 둠(토글은 출력과 같이 동작)
  // - 공통(card.extraNotesSections): 상세영역 맨 마지막 .wc-common-notes
  function igMarkExtraSections(card, box, secs, pathPre, idxPre, delAct, delLabel, addAct, addIdx, addLabel){
    var body = box.querySelector(".wc-extra-notes-body");
    body.hidden = false;
    var toggle = box.querySelector("[data-wc-extra-toggle]");
    if (toggle) toggle.textContent = "접기 -";
    var domSecs = Array.prototype.slice.call(body.querySelectorAll(":scope > .wc-extra-notes-section"));
    var j = 0, mapped = [];
    secs.forEach(function(sec, i){
      var shown = (sec.title||"").trim() || parseExtraNotes(sec.contentRaw).length;
      mapped[i] = shown ? domSecs[j++] : null;
    });
    secs.forEach(function(sec, i){
      var el = mapped[i];
      if (!el){
        el = document.createElement("div");
        el.className = "wc-extra-notes-section";
        var next = null;
        for (var k = i + 1; k < secs.length; k++){ if (mapped[k] && mapped[k].parentNode === body){ next = mapped[k]; break; } }
        body.insertBefore(el, next);
        mapped[i] = el;
      }
      el.setAttribute("data-ig-extra", card.id+":"+idxPre+i);
      var title = el.querySelector(".wc-extra-notes-title");
      if (!title){ title = document.createElement("div"); title.className = "wc-extra-notes-title ig-ph-title"; el.insertBefore(title, el.firstChild); }
      var list = el.querySelector(".wc-extra-notes-list");
      if (!list){ list = document.createElement("ul"); list.className = "wc-extra-notes-list ig-ph-list"; el.appendChild(list); }
      igMarkEditable(title, card.id, pathPre+i+":title");
      igMarkEditable(list, card.id, pathPre+i+":contentRaw");
      var del = document.createElement("button");
      del.type = "button";
      del.className = "ig-detail-del ig-extra-del";
      del.textContent = delLabel+" "+String(i+1).padStart(2,"0")+" 삭제";
      del.title = "이 섹션만 삭제(상세내용·프로모션은 유지)";
      del.setAttribute("data-ig-act", delAct);
      del.setAttribute("data-ig-id", card.id);
      del.setAttribute("data-ig-idx", idxPre+i);
      el.appendChild(del);
    });
    var add = document.createElement("button");
    add.type = "button";
    add.className = "ig-add-detail ig-add-extra";
    add.setAttribute("data-ig-act", addAct);
    add.setAttribute("data-ig-id", card.id);
    if (addIdx != null) add.setAttribute("data-ig-idx", addIdx);
    add.textContent = addLabel;
    body.appendChild(add);
  }
  function igPlaceholderNotesBox(cls){
    var box = document.createElement("div");
    box.className = "wc-extra-notes ig-extra-ph-box" + (cls ? " " + cls : "");
    var body = document.createElement("div");
    body.className = "wc-extra-notes-body";
    box.appendChild(body);
    return box;
  }
  function igMarkExtraNotes(detailEl, card){
    var bodies = detailEl.querySelectorAll(":scope > .detail-design-body");
    (card.details||[]).forEach(function(d, di){
      var detailBody = bodies[di];
      if (!detailBody) return;
      var box = detailBody.nextElementSibling;
      if (!box || !box.classList.contains("wc-extra-notes") || box.classList.contains("wc-common-notes")) box = null;
      if (!box){
        box = igPlaceholderNotesBox();
        detailEl.insertBefore(box, detailBody.nextSibling); // 상세 박스 바로 아래(+ 상세내용 추가 버튼보다 위)
      }
      igMarkExtraSections(card, box, Array.isArray(d.extraNotesSections) ? d.extraNotesSections : [], "d:"+di+":e:", di+":",
        "del-extra", "추가 유의사항", "add-extra", String(di), "상세 "+String(di+1).padStart(2,"0")+" 추가 유의사항 추가");
    });
    var common = detailEl.querySelector(":scope > .wc-common-notes");
    if (!common){
      common = igPlaceholderNotesBox("wc-common-notes");
      detailEl.insertBefore(common, detailEl.querySelector(":scope > .wc-asm-top")); // 출력과 같은 위치: 안내/랜딩 버튼 다음, 맨 마지막
    }
    igMarkExtraSections(card, common, Array.isArray(card.extraNotesSections) ? card.extraNotesSections : [], "e:", "",
      "del-common", "공통 유의사항", "add-common", null, "공통 유의사항 추가");
  }
  // 상세 박스(.detail-design-body N번째 = details[N]): 대상/기간/내용 + 추가 행 + 유의사항 편집 대상 표시.
  // 추가 행은 출력에서 빈 행이 빠지므로(extraRowsHtml 필터) 같은 조건으로 매핑하고, 빈 행은 편집 화면 전용 자리 표시로 끼워 넣음
  function igMarkDetailBodies(detailEl, card){
    Array.prototype.forEach.call(detailEl.querySelectorAll(".detail-design-body"), function(body, di){
      var d = card.details && card.details[di];
      if (!d) return;
      body.setAttribute("data-ig-body", card.id+":"+di);
      body.setAttribute("tabindex", "-1"); // 상세 카드 클릭 시 focus → 이 카드에서 Cmd/Ctrl+V 감지(기획안 붙여넣기)
      var rows = Array.prototype.filter.call(body.children, function(ch){ return ch.classList.contains("detail-design-row"); });
      [["targetLabel","target"],["periodLabel","period"],["contentLabel","contentLines"]].forEach(function(k, i){
        if (!rows[i]) return;
        igMarkEditable(rows[i].querySelector("b"), card.id, "d:"+di+":"+k[0]);
        igMarkEditable(rows[i].querySelector("span"), card.id, "d:"+di+":"+k[1]);
      });
      var extra = Array.isArray(d.extraRows) ? d.extraRows : [];
      var domByK = {}, j = 0, extraDom = rows.slice(3);
      extra.forEach(function(r, k){ if ((r.label||"").trim() || (r.value||"").trim()) domByK[k] = extraDom[j++]; });
      var notesWrap = body.querySelector(".detail-design-notes-wrap");
      extra.forEach(function(r, k){
        var row = domByK[k];
        if (!row){
          row = document.createElement("div");
          row.className = "detail-design-row ig-placeholder-row";
          row.innerHTML = "<b></b><span></span>";
          var next = null;
          for (var kk = k + 1; kk < extra.length; kk++){ if (domByK[kk] && domByK[kk].parentNode === body){ next = domByK[kk]; break; } }
          body.insertBefore(row, next || notesWrap || null);
          domByK[k] = row;
        }
        igMarkEditable(row.querySelector("b"), card.id, "d:"+di+":x:"+k+":label");
        igMarkEditable(row.querySelector("span"), card.id, "d:"+di+":x:"+k+":value");
        var del = document.createElement("button");
        del.type = "button"; del.className = "ig-row-del"; del.textContent = "×"; del.title = "추가 행 삭제";
        del.setAttribute("data-ig-row-del", card.id+":"+di+":"+k);
        row.appendChild(del);
      });
      var notesList = body.querySelector(".detail-design-notes");
      if (notesList) igMarkEditable(notesList, card.id, "d:"+di+":notes");
      else {
        var ph = document.createElement("div");
        ph.className = "ig-notes-placeholder";
        ph.textContent = "+ 유의사항 입력";
        body.appendChild(ph);
        igMarkEditable(ph, card.id, "d:"+di+":notes");
      }
      // 랜딩 CTA: 버튼명은 제자리 편집, URL/삭제는 아래 관리 줄(편집 화면 전용). 출력에서 빠진(빈 값/허용 안 된 URL) CTA도 자리 표시로 노출
      var cta = body.querySelector(".detail-design-cta");
      if (hasDetailCta(d)){
        if (!cta){ cta = document.createElement("a"); cta.className = "detail-design-cta"; cta.textContent = (d.ctaLabel||"").trim(); }
        cta.removeAttribute("href"); // 제작 화면에서는 이동하지 않음
        body.appendChild(cta);
        igMarkEditable(cta, card.id, "d:"+di+":ctaLabel");
        var urlRaw = (d.ctaUrl||"").trim();
        var manage = document.createElement("div");
        manage.className = "ig-cta-manage";
        manage.innerHTML = '<b>링크</b><span class="ig-cta-url">'+esc(urlRaw)+'</span>'+
          (urlRaw && !safeCtaUrl(urlRaw) ? '<span class="ig-cta-warn">허용되지 않는 URL (http/https 또는 /경로만)</span>' : '')+
          '<button type="button" class="ig-cta-del" data-ig-act="del-cta" data-ig-id="'+card.id+'" data-ig-idx="'+di+'">버튼 삭제</button>';
        igMarkEditable(manage.querySelector(".ig-cta-url"), card.id, "d:"+di+":ctaUrl");
        body.appendChild(manage);
      }else{
        var addCta = document.createElement("button");
        addCta.type = "button"; addCta.className = "ig-cta-add"; addCta.textContent = "+ 랜딩 버튼 추가";
        addCta.setAttribute("data-ig-act", "add-cta");
        addCta.setAttribute("data-ig-id", card.id);
        addCta.setAttribute("data-ig-idx", String(di));
        body.appendChild(addCta);
      }
      if (card.details.length > 1){ // 기존 프로모션 제작 탭과 동일: 상세내용이 2개 이상일 때만 삭제 가능
        var delDetail = document.createElement("button");
        delDetail.type = "button";
        delDetail.className = "ig-detail-del";
        delDetail.textContent = "상세 "+String(di+1).padStart(2,"0")+" 삭제";
        delDetail.title = "이 상세내용만 삭제(프로모션은 유지)";
        delDetail.setAttribute("data-ig-act", "del-detail");
        delDetail.setAttribute("data-ig-id", card.id);
        delDetail.setAttribute("data-ig-idx", String(di));
        body.appendChild(delDetail);
      }
      var add = document.createElement("button");
      add.type = "button"; add.className = "ig-row-add"; add.textContent = "+ 행 추가";
      add.setAttribute("data-ig-row-add", card.id+":"+di);
      body.appendChild(add);
    });
  }
  function igCardById(id){
    if (id === IG_SETTINGS_ID) return settings; // 인트로 문구 편집 대상
    return cards.filter(function(x){ return x.id === id; })[0] || null;
  }
  function igStr(v){ return v == null ? "" : String(v); }
  // workspace 원본 값(화면 가공값 아님) — 기존 프로모션 제작 탭 입력폼이 보여주는 값과 동일한 규칙
  function igReadValue(card, fld){
    var p = igParsePath(fld);
    if (p.settings) return p.key === "introSubtitle" ? introSubtitleText() : introTitleText();
    if (p.extra != null){ var d0 = p.detail == null ? card : card.details && card.details[p.detail], sec0 = d0 && (d0.extraNotesSections||[])[p.extra]; return sec0 ? igStr(sec0[p.key]) : ""; } // 원본 title / contentRaw(상세 or 공통)
    if (p.detail == null) return igStr(card[p.key]);
    var d = card.details && card.details[p.detail];
    if (!d) return "";
    if (p.row != null){ var r = (d.extraRows||[])[p.row]; return r ? igStr(r[p.key]) : ""; }
    if (p.key === "contentLines") return (d.contentLines||[]).join("\n");
    if (p.key === "notes") return (d.notes||[]).filter(function(n){ return !noteLineIsEmpty(n); }).join("\n");
    if (p.key === "ctaLabel" || p.key === "ctaUrl") return igStr(d[p.key]);
    if (/Label$/.test(p.key)) return igStr(d[p.key] || DETAIL_LABEL_DEFAULTS[p.key]);
    return igStr(d[p.key]);
  }
  // 저장 규칙도 기존 탭과 동일
  function igApplyField(card, fld, value){
    var p = igParsePath(fld);
    if (p.settings){ settings[p.key] = value; return; } // 입력값 그대로 저장(자동 생성/복귀 없음)
    if (p.extra != null){
      if (p.key === "contentRaw") value = value.split("\n").filter(function(l){ return !noteLineIsEmpty(l); }).join("\n"); // 빈 줄/빈 bullet 줄만 제거, 나머지 줄은 입력값 그대로
      var d1 = p.detail == null ? card : card.details && card.details[p.detail], sec1 = d1 && (d1.extraNotesSections||[])[p.extra]; if (sec1) sec1[p.key] = value; return;
    } // 기존 탭과 동일: 입력값 그대로(상세 or 공통)
    if (p.detail == null){
      card[fld] = value;
      if (fld === "cardLabel" || fld === "headline") syncPromoSection(card);   // 혜택배너 폼과 동일: 프로모션 섹션 자동값 연동
      else card[fld + "Auto"] = false;                                          // 프로모션 섹션 폼과 동일: 직접 수정값 우선 유지
      return;
    }
    var d = card.details && card.details[p.detail];
    if (!d) return;
    if (p.row != null){ if (d.extraRows && d.extraRows[p.row]) d.extraRows[p.row][p.key] = value; return; }
    if (p.key === "contentLines") d.contentLines = value.split("\n");                                   // 줄바꿈 → 기존 배열 구조
    else if (p.key === "notes") d.notes = value.split("\n").map(noteLineTrim).filter(function(n){ return !noteLineIsEmpty(n); }); // 기존 유의사항 저장 규칙 + 빈 항목 제거
    else if (p.key === "ctaLabel" || p.key === "ctaUrl") d[p.key] = value.trim();                      // 랜딩 CTA(URL 검증은 출력 시 safeCtaUrl)
    else if (/Label$/.test(p.key)) d[p.key] = value.trim() || DETAIL_LABEL_DEFAULTS[p.key];             // 빈 라벨은 기본 라벨
    else d[p.key] = value;
  }
  function igCloseEditor(save){
    var ed = igEditor;
    if (!ed) return;
    igEditor = null;
    if (ed.el.parentNode) ed.el.parentNode.removeChild(ed.el);
    if (ed.target) ed.target.style.display = "";
    var card = igCardById(ed.cardId);
    if (save && card && igReadValue(card, ed.field) !== ed.input.value){
      igApplyField(card, ed.field, ed.input.value);
      if (igParsePath(ed.field).settings) persistSettings(); else persist();
      igDirty = true; // 다른 탭으로 나갈 때 renderAll()로 기존 탭 화면에도 반영
    }
    renderIntegrated(); // 저장/취소 후 통합 제작 화면만 다시 렌더링
  }
  // Shadow DOM 안(zoom 적용) 요소의 실제 viewport 좌표:
  // zoom이 없는 host의 viewport 위치 + (zoom 박스 기준 레이아웃 offset × 현재 배율) — 스크롤/zoom 구현 차이에 영향받지 않음
  function igViewportRect(el){
    var box = igShadow && igShadow.querySelector(".ig-zoom-box");
    if (!box || !el) return el ? el.getBoundingClientRect() : null;
    if (el.closest(".wc-cat-tabs")) return el.getBoundingClientRect(); // sticky 네비 안: 붙어 있는 실제 위치는 브라우저 좌표로
    var x = 0, y = 0, node = el;
    while (node && node !== box){ x += node.offsetLeft; y += node.offsetTop; node = node.offsetParent; }
    if (node !== box) return el.getBoundingClientRect(); // offset 기준을 못 찾으면 브라우저 값 사용
    var z = parseFloat(box.style.zoom) || 1;
    var hr = igHostEl.getBoundingClientRect();
    var left = hr.left + igHostEl.clientLeft - igHostEl.scrollLeft + x * z;
    var top = hr.top + igHostEl.clientTop - igHostEl.scrollTop + y * z;
    return { left:left, top:top, width:el.offsetWidth * z, height:el.offsetHeight * z, right:left + el.offsetWidth * z, bottom:top + el.offsetHeight * z };
  }
  // 대상 바로 아래(공간 없으면 바로 위)에 붙여 배치, 좌측 시작점 맞춤, viewport 밖으로 나가지 않게만 보정
  // 가운데 정렬 블록(인트로 타이틀 등)은 요소 폭보다 실제 텍스트가 좁으므로 텍스트 영역 기준 좌표를 사용
  function igTextRect(el){
    var r = igViewportRect(el);
    if (!r) return r;
    try{
      var range = document.createRange(); range.selectNodeContents(el);
      var tr = range.getBoundingClientRect(), er = el.getBoundingClientRect();
      // Range/요소 좌표의 축척이 환경마다 다를 수 있어 요소 대비 비율로 환산해 정확한 요소 좌표(r)에 적용
      if (tr.width > 0 && er.width > 0 && tr.width < er.width - 2){
        var k = r.width / er.width, left = r.left + (tr.left - er.left) * k, w = tr.width * k;
        r = { left:left, right:left + w, width:w, top:r.top, bottom:r.bottom, height:r.height };
      }
    }catch(e){}
    return r;
  }
  function igPlaceNear(popup, el){
    var r = igTextRect(el);
    if (!r) return;
    var gap = 6, pad = 8, vw = window.innerWidth, vh = window.innerHeight;
    var pw = popup.offsetWidth, ph = popup.offsetHeight;
    var top = r.bottom + gap;
    if (top + ph > vh - pad && r.top - gap - ph >= pad) top = r.top - gap - ph;
    var left = Math.min(Math.max(pad, r.left), Math.max(pad, vw - pw - pad));
    popup.style.left = Math.round(left) + "px";
    popup.style.top = Math.round(Math.max(pad, Math.min(top, vh - ph - pad))) + "px";
  }
  // 제자리 편집: 클릭한 텍스트 요소를 잠시 숨기고 같은 자리(Shadow DOM 안, 같은 zoom)에 input/textarea를 끼워 넣음.
  // 폰트/굵기/줄높이/정렬/padding은 원래 요소의 계산값을 그대로 복사 → 페이지에서 바로 타이핑하는 것처럼 보이게
  function igOpenEditor(el){
    var cardId = el.getAttribute("data-ig-card"), fld = el.getAttribute("data-ig-edit");
    var card = igCardById(cardId);
    if (!card) return;
    igCloseBrandPicker();
    igCloseNavCfg();
    var multi = !!IG_MULTILINE[igParsePath(fld).key];
    var value = igReadValue(card, fld); // 원본 값
    var cs = getComputedStyle(el), parent = el.parentNode, pcs = getComputedStyle(parent);
    var wrap = document.createElement("span");
    wrap.className = "ig-inline-wrap";
    var input = document.createElement(multi ? "textarea" : "input");
    if (!multi) input.type = "text";
    input.className = "ig-inline-field";
    input.value = value;
    input.placeholder = igFieldLabel(fld);
    input.setAttribute("aria-label", igFieldLabel(fld));
    ["fontFamily","fontSize","fontWeight","fontStyle","lineHeight","letterSpacing","color","textAlign","paddingTop","paddingRight","paddingBottom","paddingLeft"].forEach(function(k){ input.style[k] = cs[k]; });
    // 배치: 블록 요소·그리드 칸은 원래 칸 전체 폭, 인라인 텍스트는 원래 폭 + 타이핑 여유(부모 폭 이내)
    // flex 자식은 계산 display가 block으로 바뀌므로(blockify) 부모 기준으로 판단: 세로 flex·grid 칸·일반 블록 = 전체 폭, 가로 flex/인라인 = 텍스트 폭 기준
    var pFlex = /flex/.test(pcs.display), pCol = pFlex && /column/.test(pcs.flexDirection);
    var blockLike = pCol || pcs.display === "grid" || (!pFlex && /^(block|-webkit-box|list-item|flex|grid|table)$/.test(cs.display));
    if (blockLike){
      wrap.style.display = "block";
      wrap.style.width = "100%";
    }else{
      wrap.style.display = "inline-block";
      wrap.style.verticalAlign = "middle";
      wrap.style.flex = cs.flex;
      wrap.style.minWidth = "0";
      wrap.style.width = Math.min(Math.max(parent.clientWidth - 2, 60), Math.max(el.offsetWidth + 24, 140)) + "px";
    }
    ["marginTop","marginRight","marginBottom","marginLeft"].forEach(function(k){ wrap.style[k] = cs[k]; }); // 원래 위치 유지(예: 혜택문구 margin-top)
    wrap.appendChild(input);
    if (multi && (igParsePath(fld).key === "notes" || igParsePath(fld).key === "contentRaw")){
      // B는 출력에서 **텍스트**가 <strong>으로 바뀌는 상세 유의사항에만(기존 탭과 동일)
      var boldBtn = document.createElement("button");
      boldBtn.type = "button";
      boldBtn.className = "ig-inline-bold";
      boldBtn.textContent = "B";
      boldBtn.title = "선택한 문구 Bold";
      boldBtn.addEventListener("pointerdown", function(e){ e.preventDefault(); e.stopPropagation(); }); // 선택 영역/포커스 유지
      boldBtn.addEventListener("click", function(e){ e.stopPropagation(); toggleBoldSelection(input); });
      wrap.appendChild(boldBtn);
      // R: 같은 영역에 빨강 강조({{red:…}}) — 출력에서 <span class="wc-red">로 변환
      var redBtn = document.createElement("button");
      redBtn.type = "button";
      redBtn.className = "ig-inline-bold ig-inline-red";
      redBtn.textContent = "R";
      redBtn.title = "선택한 문구 빨간색";
      redBtn.addEventListener("pointerdown", function(e){ e.preventDefault(); e.stopPropagation(); });
      redBtn.addEventListener("click", function(e){ e.stopPropagation(); toggleRedSelection(input); });
      wrap.appendChild(redBtn);
    }
    parent.insertBefore(wrap, el.nextSibling);
    el.style.display = "none";
    function autosize(){
      if (!multi) return;
      input.style.height = "auto";
      input.style.height = Math.max(input.scrollHeight, el.offsetHeight || 0, 20) + "px";
    }
    if (multi){ input.rows = 1; autosize(); input.addEventListener("input", autosize); }
    igEditor = { input:input, el:wrap, cardId:cardId, field:fld, target:el };
    input.addEventListener("keydown", function(e){
      e.stopPropagation();
      if (e.isComposing) return; // 한글 조합 중 Enter는 무시
      if (e.key === "Escape"){ e.preventDefault(); igCloseEditor(false); return; }
      if (e.key === "Enter" && (!multi || e.metaKey || e.ctrlKey)){ e.preventDefault(); igCloseEditor(true); }
    });
    input.addEventListener("blur", function(){ if (igEditor && igEditor.input === input) igCloseEditor(true); });
    input.focus();
    if (multi){ input.setSelectionRange(value.length, value.length); autosize(); } else input.select();
  }

  // ---------- 혜택카드 로고 → 브랜드 선택(기존 brandPickerMarkup 옵션 목록 그대로 재사용) ----------
  var igBrandPicker = null; // { el, cardId, target }
  function igCloseBrandPicker(){
    if (!igBrandPicker) return;
    if (igBrandPicker.el.parentNode) igBrandPicker.el.parentNode.removeChild(igBrandPicker.el);
    igBrandPicker = null;
  }
  function igOpenBrandPicker(logoEl){
    var cardId = logoEl.getAttribute("data-ig-brand");
    var card = igCardById(cardId);
    if (!card) return;
    igCloseBrandPicker();
    var tmp = document.createElement("div");
    tmp.innerHTML = brandPickerMarkup(card); // 기존 프로모션 제작 탭과 같은 브랜드/로고 목록
    var options = tmp.querySelector("[data-brand-options]");
    // 기존 프로모션 제작 탭의 전역 click 핸들러가 [data-brand-picker] 밖의 모든 [data-brand-options]를 hidden 처리하므로
    // 복제한 목록에서는 이 속성을 제거(로고 클릭 직후 click 이벤트에 목록이 바로 숨겨져 선택할 수 없던 원인)
    options.removeAttribute("data-brand-options");
    options.hidden = false;
    Array.prototype.forEach.call(options.querySelectorAll("[data-brand-choice]"), function(opt){
      if (opt.getAttribute("data-brand-choice") === card.brand) opt.classList.add("is-selected");
      opt.addEventListener("click", function(){
        var next = opt.getAttribute("data-brand-choice");
        igCloseBrandPicker();
        if (next !== card.brand){
          card.brand = next; // 기존 브랜드 선택과 동일하게 brand만 변경
          // 새 프로모션은 기본 브랜드(카카오페이)로 생성되므로, 제작 완료 전(외부 링크 배포 전)에 한해 앵커를 새 브랜드 기준으로 1회 재생성.
          // 완료된 프로모션은 브랜드를 바꿔도 기존 anchorId 유지
          if (!card.done){
            var usedIds = {};
            cards.forEach(function(o){ if (o !== card && o.anchorId) usedIds[o.anchorId] = true; });
            card.anchorId = uniqueAnchorId(anchorBaseFor(card), usedIds);
          }
          persist(); igDirty = true;
        }else if (!isValidAnchorId(card.anchorId)){
          ensureAnchorIds(card); // 기본 브랜드(카카오페이)를 그대로 직접 선택 → 이 시점에 앵커 생성
          persist(); igDirty = true;
        }
        renderIntegrated();
      });
    });
    var pop = document.createElement("div");
    pop.className = "ig-brand-popover";
    pop.appendChild(options);
    document.body.appendChild(pop);
    igBrandPicker = { el:pop, cardId:cardId, target:logoEl };
    igPlaceNear(pop, logoEl);
  }
  // ---------- 네비 탭 노출 설정(작업월 settings.navHiddenTabs) ----------
  var igNavCfg = null; // { el }
  function igCloseNavCfg(){ if (igNavCfg){ if (igNavCfg.el.parentNode) igNavCfg.el.parentNode.removeChild(igNavCfg.el); igNavCfg = null; } }
  function igOpenNavCfg(){
    igCloseNavCfg();
    var btn = igShadow.querySelector("[data-ig-navcfg]");
    if (!btn) return;
    var hidden = Array.isArray(settings.navHiddenTabs) ? settings.navHiddenTabs : [];
    var visibleCount = NAV_TABS.length - NAV_TABS.filter(function(t){ return hidden.indexOf(t) !== -1; }).length;
    var pop = document.createElement("div");
    pop.className = "ig-navcfg-popover";
    pop.innerHTML = '<div class="ig-navcfg-title">네비 탭 노출</div>'+NAV_TABS.map(function(tab){
      var on = hidden.indexOf(tab) === -1;
      var count = cards.filter(function(x){ return navTabOf(x) === tab; }).length;
      return '<label class="ig-navcfg-row"><input type="checkbox" data-ig-navtab="'+esc(tab)+'"'+(on?' checked':'')+(on && visibleCount <= 1 ? ' disabled' : '')+'>'+
        '<span>'+esc(tab)+'</span><em>'+count+'개</em></label>';
    }).join("")+'<p class="ig-navcfg-hint">숨겨도 프로모션 데이터는 그대로 유지돼요</p>';
    Array.prototype.forEach.call(pop.querySelectorAll("[data-ig-navtab]"), function(cb){
      cb.addEventListener("change", function(){
        var tab = cb.getAttribute("data-ig-navtab");
        var list = (Array.isArray(settings.navHiddenTabs) ? settings.navHiddenTabs : []).filter(function(t){ return t !== tab && NAV_TABS.indexOf(t) !== -1; });
        if (!cb.checked) list.push(tab);
        if (list.length >= NAV_TABS.length){ cb.checked = true; return; } // 최소 1개 노출
        settings.navHiddenTabs = NAV_TABS.filter(function(t){ return list.indexOf(t) !== -1; }); // 탭 순서대로 저장
        persistSettings();
        igDirty = true; // 다른 탭으로 나갈 때 renderAll()로 조립 미리보기/HTML 코드에도 반영
        renderIntegrated();
        igOpenNavCfg(); // 새로 그린 버튼 기준으로 다시 열기
      });
    });
    document.body.appendChild(pop);
    igNavCfg = { el:pop };
    igPlaceNear(pop, btn);
  }
  document.addEventListener("pointerdown", function(e){
    if (igNavCfg && !igNavCfg.el.contains(e.target) && !(e.composedPath && e.composedPath().some(function(n){ return n && n.getAttribute && n.hasAttribute("data-ig-navcfg"); }))) igCloseNavCfg();
  });
  document.addEventListener("pointerdown", function(e){
    // 바깥 클릭 판정: 로고 클릭은 요소 동일성이 아니라 data-ig-brand 속성으로 판단(다른 카드 로고 클릭 시 재렌더링으로 요소가 바뀌어 방금 연 드롭다운이 닫히던 문제)
    if (igBrandPicker && !igBrandPicker.el.contains(e.target) && !(e.composedPath && e.composedPath().some(function(n){ return n && n.hasAttribute && n.hasAttribute("data-ig-brand"); }))) igCloseBrandPicker();
  });
  document.addEventListener("keydown", function(e){ if (e.key === "Escape"){ if (igBrandPicker) igCloseBrandPicker(); if (igNavCfg) igCloseNavCfg(); } });
  // 스크롤/리사이즈 시 편집창·드롭다운을 대상 요소에 다시 붙임(fixed 배치)
  function igReposition(){
    if (igBrandPicker && igBrandPicker.target.isConnected) igPlaceNear(igBrandPicker.el, igBrandPicker.target);
    var cfgBtnEl = igNavCfg && igShadow.querySelector("[data-ig-navcfg]");
    if (cfgBtnEl) igPlaceNear(igNavCfg.el, cfgBtnEl);
  }
  window.addEventListener("scroll", igReposition, true);
  window.addEventListener("resize", igReposition);
  if (igShadow) igShadow.addEventListener("pointerdown", function(e){
    if (e.target.closest(".ig-inline-wrap")) return; // 편집 중인 필드 안: 커서 이동/선택만
    if (e.target.closest("[data-ig-navcfg]")){
      e.preventDefault();
      if (igEditor) igCloseEditor(true);
      igCloseBrandPicker();
      if (igNavCfg) igCloseNavCfg(); else igOpenNavCfg();
      return;
    }
    var actBtn = e.target.closest("[data-ig-act]") || e.target.closest("[data-ig-copy-anchor]");
    if (actBtn){ e.preventDefault(); e.stopPropagation(); return; } // 관리 버튼은 click에서 처리(확인창 등)
    var rowAdd = e.target.closest("[data-ig-row-add]"), rowDel = e.target.closest("[data-ig-row-del]");
    if (rowAdd || rowDel){
      e.preventDefault();
      if (igEditor) igCloseEditor(true);
      var parts = (rowAdd ? rowAdd.getAttribute("data-ig-row-add") : rowDel.getAttribute("data-ig-row-del")).split(":");
      var rc = igCardById(parts[0]), rd = rc && rc.details && rc.details[Number(parts[1])];
      if (!rd) return;
      if (!Array.isArray(rd.extraRows)) rd.extraRows = [];
      var newKey = null;
      if (rowAdd){ rd.extraRows.push({ label:"", value:"" }); newKey = "d:"+parts[1]+":x:"+(rd.extraRows.length-1)+":label"; } // 기존 탭과 같은 빈 행 구조
      else rd.extraRows.splice(Number(parts[2]), 1);
      persist(); igDirty = true;
      renderIntegrated();
      if (newKey){ var nt = igShadow.querySelector('[data-ig-card="'+rc.id+'"][data-ig-edit="'+newKey+'"]'); if (nt) igOpenEditor(nt); }
      return;
    }
    var logo = e.target.closest("[data-ig-brand]");
    if (logo){
      e.preventDefault();
      var logoCardId = logo.getAttribute("data-ig-brand");
      if (igEditor) igCloseEditor(true);
      if (logoCardId !== igSelectedId){ // 다른 카드 로고 → 해당 프로모션 선택 후 드롭다운
        igSelectedId = logoCardId;
        if (activeId !== logoCardId){ activeId = logoCardId; igDirty = true; }
        renderIntegrated();
      }
      var logoTarget = igShadow.querySelector('[data-ig-brand="'+logoCardId+'"]');
      if (logoTarget) igOpenBrandPicker(logoTarget);
      return;
    }
    var el = e.target.closest("[data-ig-edit]");
    if (!el) return;
    e.preventDefault(); // 포커스 이동(→ 기존 편집 blur) 대신 여기서 순서대로 처리
    var cardId = el.getAttribute("data-ig-card"), fld = el.getAttribute("data-ig-edit");
    if (igEditor) igCloseEditor(true); // 편집 중이던 값 먼저 저장(화면 재렌더링)
    if (el.closest("[data-wc-asm-tab]") && cardId !== igSelectedId){ // 다른 혜택카드 텍스트 → 해당 프로모션 선택
      igSelectedId = cardId;
      if (activeId !== cardId){ activeId = cardId; igDirty = true; }
      renderIntegrated();
    }
    var target = igShadow.querySelector('[data-ig-card="'+cardId+'"][data-ig-edit="'+fld+'"]');
    if (target) igOpenEditor(target);
  });
  document.addEventListener("paste", igHandleDetailPaste); // shadow 안 편집칸/상세 카드 + focus를 잃은 경우(body)까지 처리
  if (igShadow) igShadow.addEventListener("click", function(e){
    var t = e.target;
    if (t.closest(".ig-inline-wrap")){ e.stopPropagation(); return; }
    // 편집 시작 직후 원래 텍스트가 input으로 바뀌어 click이 공통 부모(혜택카드)로 가는 경우 → 카드 선택/재렌더링으로 처리하지 않음
    if (igEditor && igEditor.el.isConnected && t.contains(igEditor.el)){ e.preventDefault(); return; }
    var copyBtn = t.closest("[data-ig-copy-anchor]");
    if (copyBtn){ e.preventDefault(); igCopyAnchor(copyBtn); return; } // 외부 연결 링크 복사(카드 선택/재렌더링 없음)
    var actBtn = t.closest("[data-ig-act]");
    if (actBtn){ e.preventDefault(); igRunManageAction(actBtn.getAttribute("data-ig-act"), actBtn.getAttribute("data-ig-id"), actBtn.getAttribute("data-ig-idx")); return; }
    if (t.closest("[data-ig-edit]") || t.closest("[data-ig-brand]") || t.closest("[data-ig-navcfg]") || t.closest("[data-ig-row-add]") || t.closest("[data-ig-row-del]")){ e.preventDefault(); return; } // 편집/브랜드 선택은 pointerdown에서 처리
    var catTab = t.closest("[data-wc-cat-tab]");
    if (catTab){ // 카테고리 탭: 편집 화면 표시만 전환(저장 없음)
      e.preventDefault();
      igActiveTab = catTab.getAttribute("data-wc-cat-tab");
      igSelectedId = null;
      renderIntegrated();
      return;
    }
    var tile = t.closest("[data-wc-asm-tab]");
    if (tile){ // 혜택카드: 해당 프로모션 상세 표시 + 기존 탭 선택(activeId)과 동기화
      e.preventDefault();
      igSelectedId = tile.getAttribute("data-wc-asm-tab");
      if (activeId !== igSelectedId){ activeId = igSelectedId; igDirty = true; }
      renderIntegrated();
      return;
    }
    var extraToggle = t.closest("[data-wc-extra-toggle]");
    if (extraToggle){ // 출력과 같은 상세내용별 추가 유의사항 펼침/접기
      var exBody = extraToggle.previousElementSibling;
      if (exBody){ var show = exBody.hidden; exBody.hidden = !show; extraToggle.textContent = show ? "접기 -" : "유의사항 더보기 +"; }
      return;
    }
    if (t.closest("[data-wc-asm-top]")){ e.preventDefault(); integratedSectionEl.scrollIntoView({ behavior:"smooth" }); }
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-ig-zoom]"), function(btn){
    btn.addEventListener("click", function(){
      if (igEditor) igCloseEditor(true);
      igCloseBrandPicker();
      igCloseNavCfg();
      igZoomMode = btn.getAttribute("data-ig-zoom");
      Array.prototype.forEach.call(document.querySelectorAll("[data-ig-zoom]"), function(b){ b.classList.toggle("active", b === btn); });
      applyIntegratedZoom();
    });
  });
  window.addEventListener("resize", function(){ if (integratedVisible()) applyIntegratedZoom(); });
  // ---------- 사이드 메뉴: 프로모션 제작(=PC 페이지 직접 편집) / HTML 코드 / 이미지형 코드 / 사용 가이드 ----------
  var NAV_SECTIONS = ["integrated","html","image","guide","cardset"]; // cardset = 배너 제작(카드사 배너, js/card-banner-set.js, 독립 기능)
  Array.prototype.forEach.call(document.querySelectorAll(".nav-btn"), function(btn){
    btn.addEventListener("click", function(){
      var target = btn.getAttribute("data-nav");
      if (target !== "integrated"){ if (igEditor) igCloseEditor(true); igCloseBrandPicker(); igCloseNavCfg(); igCloseCheckPanel(); } // 검수 안내창은 프로모션 제작으로 돌아오면 다시 표시
      Array.prototype.forEach.call(document.querySelectorAll(".nav-btn"), function(b){ b.classList.toggle("active", b === btn); });
      NAV_SECTIONS.forEach(function(name){ var sec = document.getElementById("section-"+name); if (sec) sec.hidden = (name !== target); });
      if (target === "integrated"){ igActiveTab = null; igSelectedId = activeId; renderIntegrated(); }
      if (target === "html") renderHtmlCode(); // 편집 내용 즉시 반영
      if (target === "image") resetImageCode(); // 이전에 만든 코드는 편집 전 기준일 수 있어 비움
    });
  });
  // 작업월 변경: 현재 월 저장 → 선택 월 불러오기 → 화면/HTML 코드 다시 그리기
  workMonthInput.addEventListener("change", function(){
    if (!workMonthInput.value) return;
    saveWorkspace();
    loadWorkspace(workMonthInput.value);
    imageBasePathInput.value = settings.imageBasePath || "";
    igActiveTab = null; igSelectedId = activeId;
    renderAll();
  });

  function renderAll(){ renderHtmlCode(); if (integratedVisible()) renderIntegrated(); }
  load();
  storageReady = true;
  imageBasePathInput.value = settings.imageBasePath || "";
  renderLogoDownloadList();
  igSelectedId = activeId;
  renderAll();
  updateRestoreImportBtn();
  window.addEventListener("pagehide", function(){ if (storageReady) saveWorkspace(); });
  document.addEventListener("visibilitychange", function(){ if (document.hidden && storageReady) saveWorkspace(); });
})();
