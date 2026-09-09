(() => {
  "use strict";

  const STAGES = [
    {name:"野狼", place:"森林入口", image:"assets/characters/wolf.png", hp:80, damage:12},
    {name:"毒蠍", place:"月影荒徑", image:"assets/characters/scorpion.png", hp:100, damage:14},
    {name:"惡鬼", place:"古樹遺跡", image:"assets/characters/ogre-transparent.png", hp:120, damage:16},
    {name:"巨龍", place:"星火山谷", image:"assets/characters/dragon.png", hp:140, damage:18},
    {name:"魔王", place:"暗夜高塔", image:"assets/characters/demon-king-transparent.png", hp:160, damage:20}
  ];
  const SHOP_ITEMS = [
    {id:"potion", name:"回血藥水", image:"assets/items/potion.png", price:25, desc:"立刻恢復 35 HP（不超過 100）"},
    {id:"crystal", name:"攻擊水晶", image:"assets/items/crystal.png", price:35, desc:"永久增加 5 點魔法攻擊力"},
    {id:"revive", name:"復活符", image:"assets/items/revive.png", price:50, desc:"生命歸零時自動復活並恢復 40 HP"}
  ];
  const els = Object.fromEntries([...document.querySelectorAll("[id]")].map(el => [el.id, el]));
  const labels = ["A", "B", "C", "D"];
  let state;
  let audioCtx;
  let soundOn = true;
  let locked = false;

  function shuffle(list) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function resetState() {
    state = {hp:100, coins:0, stage:0, monsterHp:STAGES[0].hp, attack:20, revives:0, crystals:0,
      questions:shuffle(window.QUESTION_BANK), questionIndex:0, stageQuestions:0, total:0, correct:0};
  }

  function show(id) {
    document.querySelectorAll(".screen").forEach(s => s.classList.toggle("active", s.id === id));
    window.scrollTo({top:0, behavior:"smooth"});
  }

  function tone(freq, duration=.12, type="sine") {
    if (!soundOn) return;
    try {
      audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.type = type; osc.frequency.value = freq; gain.gain.value = .055;
      osc.connect(gain); gain.connect(audioCtx.destination); osc.start();
      gain.gain.exponentialRampToValueAtTime(.001, audioCtx.currentTime + duration);
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {}
  }

  function renderProgress() {
    els["stage-progress"].innerHTML = STAGES.map((s, i) => {
      const cls = i < state.stage ? "done" : i === state.stage ? "current" : "";
      const mark = i < state.stage ? "✓" : i + 1;
      return `<div class="stage-node ${cls}"><span class="stage-dot">${mark}</span><span>${s.name}</span></div>`;
    }).join("");
  }

  function updateHUD() {
    const stage = STAGES[state.stage];
    els["hp-text"].textContent = `${state.hp} / 100`;
    els["coin-text"].textContent = state.coins;
    els["hero-hp-small"].textContent = `${state.hp} / 100`;
    els["hero-hp-bar"].style.width = `${state.hp}%`;
    els["monster-hp-small"].textContent = `${Math.max(0,state.monsterHp)} / ${stage.hp}`;
    els["monster-hp-bar"].style.width = `${Math.max(0,state.monsterHp) / stage.hp * 100}%`;
  }

  function setupStage() {
    const stage = STAGES[state.stage];
    state.monsterHp = stage.hp;
    state.stageQuestions = 0;
    els["monster-name"].textContent = stage.name;
    els["monster-img"].src = stage.image;
    els["monster-img"].alt = `第 ${state.stage + 1} 關怪物：${stage.name}`;
    els["stage-label"].textContent = `第${["一","二","三","四","五"][state.stage]}關 · ${stage.place}`;
    renderProgress(); updateHUD(); nextQuestion();
  }

  function nextQuestion() {
    locked = false;
    els.feedback.className = "feedback";
    els.feedback.textContent = "";
    if (state.questionIndex >= state.questions.length) {
      state.questions = shuffle(window.QUESTION_BANK);
      state.questionIndex = 0;
    }
    const q = state.questions[state.questionIndex++];
    state.current = q;
    state.stageQuestions++;
    els["question-count"].textContent = `本關第 ${state.stageQuestions} 題`;
    els["question-text"].textContent = q.question;
    const options = shuffle(q.options);
    els.answers.innerHTML = options.map((option, i) =>
      `<button class="answer-btn" data-answer="${escapeHTML(option)}"><span class="answer-key">${labels[i]}</span>${escapeHTML(option)}</button>`
    ).join("");
    els.answers.querySelectorAll("button").forEach(btn => btn.addEventListener("click", answer));
  }

  function escapeHTML(value) {
    return value.replace(/[&<>'"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[c]));
  }

  function answer(event) {
    if (locked) return;
    locked = true; state.total++;
    const chosen = event.currentTarget.dataset.answer;
    const correct = state.current.answer;
    const buttons = [...els.answers.querySelectorAll("button")];
    buttons.forEach(btn => {
      btn.disabled = true;
      if (btn.dataset.answer === correct) btn.classList.add("correct");
    });
    if (chosen === correct) {
      state.correct++;
      const reward = 10 + state.stage * 2;
      state.coins += reward;
      state.monsterHp -= state.attack;
      event.currentTarget.classList.add("correct");
      els.feedback.className = "feedback show good";
      els.feedback.textContent = `答對了！魔法攻擊 ${state.attack} 點，獲得 ${reward} 金幣。`;
      animateCorrect(); tone(660); setTimeout(() => tone(880), 100);
      updateHUD();
      setTimeout(state.monsterHp <= 0 ? stageClear : nextQuestion, 1050);
    } else {
      event.currentTarget.classList.add("wrong");
      const damage = STAGES[state.stage].damage;
      state.hp = Math.max(0, state.hp - damage);
      els.feedback.className = "feedback show bad";
      els.feedback.textContent = `再想一想！正確答案是「${correct}」。你受到 ${damage} 點傷害。`;
      els["wizard-img"].classList.add("hurt"); tone(150,.24,"sawtooth");
      setTimeout(() => els["wizard-img"].classList.remove("hurt"), 600);
      if (state.hp <= 0 && state.revives > 0) {
        state.revives--; state.hp = 40;
        els.feedback.textContent += " 復活符發出光芒，你恢復了 40 HP！";
        tone(440); setTimeout(() => tone(700), 130);
      }
      updateHUD();
      setTimeout(state.hp <= 0 ? () => endGame(false) : nextQuestion, 1350);
    }
  }

  function animateCorrect() {
    els["wizard-img"].classList.add("attack");
    els["monster-img"].classList.add("monster-hit");
    els["magic-bolt"].classList.add("fire");
    setTimeout(() => {
      els["wizard-img"].classList.remove("attack");
      els["monster-img"].classList.remove("monster-hit");
      els["magic-bolt"].classList.remove("fire");
    }, 700);
  }

  function stageClear() {
    tone(740); setTimeout(() => tone(988), 140);
    if (state.stage === STAGES.length - 1) { endGame(true); return; }
    renderShop(); show("shop-screen");
  }

  function renderShop() {
    els["shop-coins"].textContent = state.coins;
    els["shop-items"].innerHTML = SHOP_ITEMS.map(item => {
      const maxed = item.id === "revive" && state.revives >= 1;
      const disabled = state.coins < item.price || maxed || (item.id === "potion" && state.hp >= 100);
      const label = maxed ? "已持有" : item.id === "potion" && state.hp >= 100 ? "生命已滿" : `${item.price} 金幣`;
      return `<article class="shop-card"><img src="${item.image}" alt="${item.name}圖示"><div><h3>${item.name}</h3><p>${item.desc}</p></div><button class="item-btn" data-item="${item.id}" ${disabled?"disabled":""}>${label}</button></article>`;
    }).join("");
    els["shop-items"].querySelectorAll("button").forEach(btn => btn.addEventListener("click", buyItem));
    els.inventory.textContent = `目前狀態：HP ${state.hp}/100　｜　攻擊 ${state.attack}　｜　攻擊水晶 × ${state.crystals}　｜　復活符 × ${state.revives}`;
  }

  function buyItem(event) {
    const item = SHOP_ITEMS.find(i => i.id === event.currentTarget.dataset.item);
    if (!item || state.coins < item.price) return;
    state.coins -= item.price;
    if (item.id === "potion") state.hp = Math.min(100, state.hp + 35);
    if (item.id === "crystal") { state.attack += 5; state.crystals++; }
    if (item.id === "revive") state.revives++;
    tone(880); renderShop();
  }

  function endGame(win) {
    const accuracy = state.total ? Math.round(state.correct / state.total * 100) : 0;
    els["result-kicker"].textContent = win ? "五關全數完成" : "勇士稍作休息";
    els["result-title"].textContent = win ? "金融勇士誕生！" : "這次差一點點！";
    els["result-message"].textContent = win
      ? "你靠著金融知識與聰明選擇，打敗了魔王。把今天學到的觀念帶回生活中吧！"
      : "每次答題都會讓知識魔法更強。記住正確答案，下一次一定能走得更遠！";
    els["correct-score"].textContent = `${state.correct} / ${state.total}`;
    els["accuracy-score"].textContent = `${accuracy}%`;
    els["final-coins"].textContent = state.coins;
    els["result-rank"].textContent = accuracy >= 90 ? "傳說理財大法師" : accuracy >= 75 ? "金幣守護者" : accuracy >= 60 ? "精明冒險家" : "理財見習生";
    show("result-screen");
  }

  els["start-btn"].addEventListener("click", () => { resetState(); show("battle-screen"); setupStage(); });
  els["retry-btn"].addEventListener("click", () => { resetState(); show("battle-screen"); setupStage(); });
  els["next-stage-btn"].addEventListener("click", () => { state.stage++; show("battle-screen"); setupStage(); });
  els["sound-btn"].addEventListener("click", () => { soundOn = !soundOn; els["sound-btn"].textContent = soundOn ? "♪" : "×"; els["sound-btn"].setAttribute("aria-label", soundOn ? "關閉音效" : "開啟音效"); });
  resetState();
})();
