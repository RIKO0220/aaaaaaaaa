// 問題・実験ログ・ユーザー・URLパラメータ
let questions = [], currentQuestion = null, answered = false;
let questionStartTime = null, wrongQuestionsList = [], reviewQuestions = [];

let playerName = localStorage.getItem("currentPlayer");
if (!playerName) {
    playerName = prompt("ユーザー名を入力してください") || "ゲスト";
    localStorage.setItem("currentPlayer", playerName);
}

const params = new URLSearchParams(location.search);
let playerElement = params.get("element") || "火";
const mode = params.get("mode") || "normal";

// プレイヤー・敵ステータス
let combo = 0, solveCount = 0, enemyCount = 0;
let ownedCharacters = [], partyCharacters = [];
let level = 1, exp = 0, expToNext = 100;
let maxHp = 150, playerHp = 150, attackPower = 25;
let specialGauge = 0, specialUnlocked = false;
let currentEnemy = null;

// 通常敵・ボス・属性相性データ
const normalEnemies = [
    { name: "ファイアスライム", element: "火", hp: 80, image: "images/enemy_fireslime.png" },
    { name: "ウォータースライム", element: "水", hp: 80, image: "images/enemy_waterslime.png" },
    { name: "アースゴーレム", element: "地", hp: 100, image: "images/enemy_earthgolem.png" },
    { name: "ウィンドバード", element: "風", hp: 100, image: "images/enemy_windbird.png" },
    { name: "サンダービースト", element: "雷", hp: 120, image: "images/enemy_thunderbeast.png" },
    { name: "ホーリーエンジェル", element: "光", hp: 150, image: "images/enemy_holyangel.png" },
    { name: "シャドウリーパー", element: "闇", hp: 150, image: "images/enemy_shadowreaper.png" }
];

const bosses = [
    { name: "炎王ドラゴン", element: "火", hp: 300, image: "images/enemy_firedragon.png" },
    { name: "海神リヴァイア", element: "水", hp: 400, image: "images/enemy_waterlevia.png" },
    { name: "大地巨人ガイア", element: "地", hp: 500, image: "images/enemy_earthgaia.png" },
    { name: "暴風神トルネード", element: "風", hp: 650, image: "images/enemy_windtornade.png" },
    { name: "雷神ゼウス", element: "雷", hp: 800, image: "images/enemy_thunderzeus.png" },
    { name: "聖天使ルミナ", element: "光", hp: 1000, image: "images/enemy_angellumina.png" },
    { name: "冥王ネクロス", element: "闇", hp: 1200, image: "images/enemy_nekroz.png" }
];

const elementTable = {
    火: { strong: ["風", "地"], weak: ["水"] },
    水: { strong: ["火"], weak: ["雷", "地"] },
    地: { strong: ["水", "雷"], weak: ["火", "風"] },
    風: { strong: ["地", "雷"], weak: ["火"] },
    雷: { strong: ["水", "風"], weak: ["地"] },
    光: { strong: ["闇"], weak: ["闇"] },
    闇: { strong: ["光"], weak: ["光"] }
};

// 共通処理（オブジェクト複製・属性画像取得）
function cloneObject(obj) {
    return JSON.parse(JSON.stringify(obj));
}

function getCharacterImage(element) {
    const images = {
        火: "images/player_fire.png",
        水: "images/player_water.png",
        地: "images/player_earth.png",
        風: "images/player_wind.png",
        雷: "images/player_thunder.png",
        光: "images/player_light.png",
        闇: "images/player_dark.png"
    };
    return images[element] || "images/player_fire.png";
}

// パーティ属性ボーナス・ステータス計算・属性倍率
function getPartyBonus() {
    const party = [playerElement, ...partyCharacters];
    let attackBonus = 0, hpBonus = 0;
    if (party.includes("火") && party.includes("風")) attackBonus += 0.10;
    if (party.includes("水") && party.includes("地")) hpBonus += 0.10;
    if (party.includes("雷") && party.includes("風")) attackBonus += 0.10;
    if (party.includes("光") && party.includes("闇")) attackBonus += 0.20;
    return { attackBonus, hpBonus };
}

function recalculatePartyStatus() {
    const partySize = partyCharacters.length + 1;
    const bonus = getPartyBonus();
    maxHp = Math.floor((150 + (partySize - 1) * 40 + (level - 1) * 15) * (1 + bonus.hpBonus));
    attackPower = Math.floor((25 + (partySize - 1) * 5 + (level - 1) * 3) * (1 + bonus.attackBonus));
    if (playerHp > maxHp) playerHp = maxHp;
}

function getElementMultiplier(attacker, defender) {
    const data = elementTable[attacker];
    if (!data) return 1.0;
    if (data.strong.includes(defender)) return 1.5;
    if (data.weak.includes(defender)) return 0.5;
    return 1.0;
}

// 敵生成（5体ごとにボス出現）・敵表示更新
function createEnemy() {
    if (enemyCount > 0 && enemyCount % 5 === 0) {
        const bossIndex = Math.floor(enemyCount / 5) - 1;
        currentEnemy = cloneObject(bosses[bossIndex % bosses.length]);
        currentEnemy.isBoss = true;
    } else {
        currentEnemy = cloneObject(normalEnemies[Math.floor(Math.random() * normalEnemies.length)]);
        currentEnemy.isBoss = false;
    }
    updateEnemy();
}

function updateEnemy() {
    if (!currentEnemy) return;
    const enemyImage = document.getElementById("enemyImage");
    const enemyInfo = document.getElementById("enemyInfo");
    enemyImage.src = currentEnemy.image;

    const isBoss = currentEnemy.isBoss || bosses.some(b => b.name === currentEnemy.name);
    let bossBadge = "";
    if (isBoss) {
        bossBadge = "<div style='background:#d32f2f; color:#fff; font-weight:bold; font-size:14px; padding:2px 8px; border-radius:8px; margin-bottom:4px; text-align:center;'>⚠️ <ruby>ボス出現<rt>ぼすしゅつげん</rt></ruby>！</div>";
        enemyInfo.style.borderColor = "#ff5252";
        enemyInfo.style.boxShadow = "0 0 14px rgba(255, 82, 82, 0.85)";
    } else {
        enemyInfo.style.borderColor = "rgba(255, 255, 255, 0.7)";
        enemyInfo.style.boxShadow = "0 4px 10px rgba(0, 0, 0, 0.25)";
    }

    enemyInfo.innerHTML =
        bossBadge +
        addFurigana(currentEnemy.name) + "<br>" +
        addFurigana("属性") + "：" + addFurigana(currentEnemy.element) + "<br>" +
        "HP：" + currentEnemy.hp;
}

// プレイヤー・仲間・ゲージ表示更新
function updateSpecialButton() {
    const button = document.getElementById("specialBtn");
    if (button) button.disabled = !(specialUnlocked && specialGauge >= 100);
}

function updatePlayer() {
    document.getElementById("playerImage").src = getCharacterImage(playerElement);

    document.getElementById("playerInfo").innerHTML =
        addFurigana("名前") + "：" + escapeHtml(playerName) + "<br>" +
        addFurigana("属性") + "：" + addFurigana(playerElement) + "<br>" +
        "Lv：" + level + "<br>" +
        addFurigana("攻撃力") + "：" + attackPower + "<br>" +
        "コンボ：" + combo + "<br>" +
        addFurigana("撃破数") + "：" + enemyCount + "<br>";

    document.getElementById("solveCount").innerHTML = addFurigana("解いた問題数") + "：" + solveCount;

    const friendsList = document.getElementById("friendsList");
    if (friendsList) {
        friendsList.innerHTML = "";
        [...new Set(partyCharacters)].forEach(character => {
            const img = document.createElement("img");
            img.src = getCharacterImage(character);
            img.className = "friendImage";
            img.alt = character + "属性の仲間";
            friendsList.appendChild(img);
        });
    }

    document.getElementById("hpText").textContent = playerHp + " / " + maxHp;
    document.getElementById("expText").textContent = exp + " / " + expToNext;
    document.getElementById("specialText").textContent = specialGauge + " / 100";

    document.getElementById("hpBar").style.width = (playerHp / maxHp * 100) + "%";
    document.getElementById("expBar").style.width = (exp / expToNext * 100) + "%";
    document.getElementById("specialBar").style.width = specialGauge + "%";

    updateSpecialButton();
}

// セーブ・ロード（ローカル＆クラウド対応）
async function saveGame() {
    const currentPlayerName = localStorage.getItem("currentPlayer");
    if (!currentPlayerName) return;

    const saveData = {
        playerName: currentPlayerName, playerElement, level, exp, expToNext,
        playerHp, maxHp, attackPower, enemyCount, solveCount, combo,
        ownedCharacters: ownedCharacters || [], partyCharacters: partyCharacters || [],
        specialGauge, specialUnlocked, currentEnemy,
        wrongQuestions: wrongQuestionsList || [],
        updatedAt: new Date().toISOString()
    };

    localStorage.setItem("save_" + currentPlayerName, JSON.stringify(saveData));
    if (window.saveDataToCloud) await window.saveDataToCloud(currentPlayerName, saveData);
}

function loadInitialCharacters() {
    const saved = localStorage.getItem("initialCharacters_" + playerName);
    try { ownedCharacters = saved ? JSON.parse(saved) : []; } catch (e) { ownedCharacters = []; }
    partyCharacters = [];
}

async function loadGame() {
    let data = window.loadDataFromCloud ? await window.loadDataFromCloud(playerName) : null;
    if (!data) {
        const rawData = localStorage.getItem("save_" + playerName);
        if (rawData) { try { data = JSON.parse(rawData); } catch (e) {} }
    }
    if (!data) { loadInitialCharacters(); return false; }

    if (data.playerElement) playerElement = data.playerElement;
    level = data.level ?? 1;
    exp = data.exp ?? 0;
    expToNext = data.expToNext ?? 100;
    playerHp = data.playerHp ?? 150;
    maxHp = data.maxHp ?? 150;
    attackPower = data.attackPower ?? 25;
    enemyCount = data.enemyCount ?? 0;
    solveCount = data.solveCount ?? 0;
    combo = data.combo ?? 0;
    ownedCharacters = data.ownedCharacters ?? [];
    partyCharacters = Array.isArray(data.partyCharacters) ? data.partyCharacters : [];
    specialGauge = data.specialGauge ?? 0;
    specialUnlocked = data.specialUnlocked ?? false;
    currentEnemy = data.currentEnemy ?? null;

    if (Array.isArray(data.wrongQuestions)) {
        wrongQuestionsList = data.wrongQuestions;
        localStorage.setItem("wrongQuestions" + playerName, JSON.stringify(wrongQuestionsList));
    } else {
        wrongQuestionsList = JSON.parse(localStorage.getItem("wrongQuestions" + playerName) || "[]");
    }

    if (currentEnemy && currentEnemy.hp <= 0) currentEnemy = null;
    return true;
}

// JSON読み込み・初期起動
fetch("questions.json")
    .then(res => res.json())
    .then(async data => {
        questions = data.filter(q => q.id <= 2500);
        if (mode === "review") {
            const saved = localStorage.getItem("wrongQuestions" + playerName);
            if (saved) reviewQuestions = JSON.parse(saved);
        }
        await loadGame();
        recalculatePartyStatus();
        if (!currentEnemy) createEnemy();
        else updateEnemy();
        updatePlayer();
        setupStaticFurigana();
        nextQuestion();
        showTutorial();
    });

// 問題出題・表示・選択肢生成
function nextQuestion() {
    answered = false;
    document.getElementById("result").textContent = "";
    document.getElementById("actionBtn").innerHTML = addFurigana("決定");

    if (mode === "review") {
        if (!reviewQuestions || reviewQuestions.length === 0) {
            document.getElementById("sentence").innerHTML =
                "<div style='font-size:24px; font-weight:bold; color:#ff4d4d; text-align:center; margin:20px 0;'>" +
                addFurigana("復習できる問題がないよ！") + "</div>";
            document.getElementById("choices").innerHTML = "";
            document.getElementById("questionId").textContent = "";
            const actionBtn = document.getElementById("actionBtn");
            if (actionBtn) actionBtn.style.display = "none";
            return;
        }
        currentQuestion = reviewQuestions[Math.floor(Math.random() * reviewQuestions.length)];
    } else {
        currentQuestion = questions[Math.floor(Math.random() * questions.length)];
    }
    renderQuestion(currentQuestion);
}

function renderQuestion(q) {
    document.getElementById("questionId").textContent = "No." + q.id;
    const sentence = document.getElementById("sentence");
    sentence.innerHTML = "";
    const blankCount = q.answers[0].length;

    q.textParts.forEach((part, i) => {
        const span = document.createElement("span");
        span.innerHTML = addFurigana(part);
        sentence.appendChild(span);

        if (i < blankCount) {
            const drop = document.createElement("span");
            drop.className = "drop";
            drop.dataset.value = "";
            sentence.appendChild(drop);
        }
    });

    renderChoices(q.answers);
    questionStartTime = Date.now();
}

function renderChoices(answerPatterns) {
    const choicesDiv = document.getElementById("choices");
    choicesDiv.innerHTML = "";
    let choices = [...new Set(answerPatterns.flat())];
    const particles = ["は", "が", "を", "に", "へ", "で", "と", "から", "まで"];

    while (choices.length < 5) {
        const p = particles[Math.floor(Math.random() * particles.length)];
        if (!choices.includes(p)) choices.push(p);
    }
    choices.sort(() => Math.random() - 0.5);

    choices.forEach(choice => {
        const el = document.createElement("div");
        el.className = "choice";
        el.textContent = choice;
        choicesDiv.appendChild(el);
    });
}

// 敵撃破時の共通処理（経験値・レベルアップ・仲間加入・HP回復）
function onEnemyDefeated() {
    enemyCount++;
    exp += 30;
    const oldMaxHp = maxHp;

    while (exp >= expToNext) {
        exp -= expToNext;
        level++;
        expToNext = Math.floor(expToNext * 1.3);
        alert("レベルアップ！ Lv" + level);
    }

    if (level >= 5) specialUnlocked = true;
    checkJoinCharacters();
    recalculatePartyStatus();

    const hpIncrease = maxHp - oldMaxHp;
    if (hpIncrease > 0) {
        playerHp = Math.min(maxHp, playerHp + hpIncrease);
    }
    createEnemy();
}

// 必殺技発動
function useSpecial() {
    if (!specialUnlocked || specialGauge < 100) {
        alert("必殺技ゲージが足りません");
        return;
    }
    specialGauge = 0;
    playAnimation("playerImage", "playerAttack");
    playAnimation("enemyImage", "enemyDamage");

    const damage = Math.floor(attackPower * 5 * getElementMultiplier(playerElement, currentEnemy.element));
    currentEnemy.hp = Math.max(0, currentEnemy.hp - damage);
    alert("属性必殺技発動！\n" + damage + "ダメージ！");

    if (currentEnemy.hp <= 0) onEnemyDefeated();
    else updateEnemy();

    updatePlayer();
    saveGame();
}

// 画面固定文字・チュートリアル本文設定
function setupStaticFurigana() {
    const targets = [
        ["h1", "助詞RPGバトル"], ["#friendsArea h2", "仲間"], ["#specialBtn", "必殺技"],
        ["#homeBtn", "ホームに戻る"], ["#tutorialPopup h2", "ゲームの遊び方"],
        ["#tutorialClose", "ゲームを始める"], ["#explanationClose", "次の問題へ"]
    ];
    targets.forEach(([sel, text]) => {
        const el = document.querySelector(sel);
        if (el) el.innerHTML = addFurigana(text);
    });

    const specialLabel = document.querySelector("#specialText")?.parentElement?.querySelector("span:first-child");
    if (specialLabel) specialLabel.innerHTML = addFurigana("必殺");

    const helpBtn = document.getElementById("helpBtn");
    if (helpBtn) helpBtn.innerHTML = "<ruby>遊<rt>あそ</rt></ruby>び<ruby>方<rt>かた</rt></ruby>";

    const tutorialMessage = document.getElementById("tutorialMessage");
    if (tutorialMessage) {
        tutorialMessage.innerHTML = `
            <div style="text-align: left; font-size: 17px; line-height: 1.9;">
                <p style="margin: 8px 0;">
                    <strong>【<ruby>基本<rt>きほん</rt></ruby>ルール・<ruby>目標<rt>もくひょう</rt></ruby>】</strong><br>
                    <ruby>文<rt>ぶん</rt></ruby>の<ruby>空欄<rt>くうらん</rt></ruby>に<ruby>入<rt>はい</rt></ruby>る<ruby>正<rt>ただ</rt></ruby>しい<ruby>助詞<rt>じょし</rt></ruby>をドラッグして<ruby>入<rt>い</rt></ruby>れ、「<ruby>決定<rt>けってい</rt></ruby>」を<ruby>押<rt>お</rt></ruby>そう！<br>
                    <ruby>正解<rt>せいかい</rt></ruby>すると<ruby>敵<rt>てき</rt></ruby>に<ruby>攻撃<rt>こうげき</rt></ruby>！5<ruby>体<rt>たい</rt></ruby><ruby>倒<rt>たお</rt></ruby>すごとに<ruby>強力<rt>きょうりょく</rt></ruby>なボスが<ruby>出現<rt>しゅつげん</rt></ruby>するよ。
                </p>
                <p style="margin: 8px 0;">
                    <strong>【<ruby>属性<rt>ぞくせい</rt></ruby>の<ruby>相性<rt>あいしょう</rt></ruby>】</strong><br>
                    <ruby>得意<rt>とくい</rt></ruby>な<ruby>属性<rt>ぞくせい</rt></ruby>の<ruby>敵<rt>てき</rt></ruby>にはダメージが1.5<ruby>倍<rt>ばい</rt></ruby>！<ruby>苦手<rt>にがて</rt></ruby>な<ruby>属性<rt>ぞくせい</rt></ruby>だと0.5<ruby>倍<rt>ばい</rt></ruby>になるよ。<br>
                    （<ruby>火<rt>ひ</rt></ruby>→<ruby>風<rt>かぜ</rt></ruby>・<ruby>地<rt>ち</rt></ruby> ／ <ruby>水<rt>みず</rt></ruby>→<ruby>火<rt>ひ</rt></ruby> ／ <ruby>地<rt>ち</rt></ruby>→<ruby>水<rt>みず</rt></ruby>・<ruby>雷<rt>かみなり</rt></ruby> ／ <ruby>風<rt>かぜ</rt></ruby>→<ruby>地<rt>ち</rt></ruby>・<ruby>雷<rt>かみなり</rt></ruby> ／ <ruby>雷<rt>かみなり</rt></ruby>→<ruby>水<rt>みず</rt></ruby>・<ruby>風<rt>かぜ</rt></ruby> ／ <ruby>光<rt>ひかり</rt></ruby>⇔<ruby>闇<rt>やみ</rt></ruby>）
                </p>
                <p style="margin: 8px 0;">
                    <strong>【<ruby>仲間<rt>なかま</rt></ruby>キャラクター】</strong><br>
                    <ruby>敵<rt>てき</rt></ruby>をたくさん<ruby>倒<rt>たお</rt></ruby>すと<ruby>新<rt>あたら</rt></ruby>しい<ruby>属性<rt>ぞくせい</rt></ruby>の<ruby>仲間<rt>なかま</rt></ruby>が<ruby>増<rt>ふ</rt></ruby>えるよ！ホームの「パーティ<ruby>編成<rt>へんせい</rt></ruby>」で<ruby>最大<rt>さいだい</rt></ruby>2<ruby>人<rt>にん</rt></ruby>まで<ruby>連<rt>つ</rt></ruby>れていけて、HPや<ruby>攻撃力<rt>こうげきりょく</rt></ruby>がアップするよ。
                </p>
                <p style="margin: 8px 0;">
                    <strong>【<ruby>必殺技<rt>ひっさつわざ</rt></ruby>】</strong><br>
                    レベル5<ruby>以上<rt>いじょう</rt></ruby>になり、<ruby>正解<rt>せいかい</rt></ruby>して「<ruby>必殺<rt>ひっさつ</rt></ruby>ゲージ」が100になると<ruby>使<rt>つか</rt></ruby>える<ruby>超強力<rt>ちょうきょうりょく</rt></ruby>な<ruby>攻撃<rt>こうげき</rt></ruby>だよ！
                </p>
            </div>
        `;
    }
}

// 開始前ゲーム説明・問題解説ポップアップ
function showTutorial() {
    const overlay = document.getElementById("tutorialOverlay");
    const closeButton = document.getElementById("tutorialClose");
    const timer = document.getElementById("tutorialTimer");
    const characterImage = document.getElementById("tutorialCharacterImage");

    if (characterImage) characterImage.src = getCharacterImage(playerElement);
    overlay.style.display = "flex";
    closeButton.disabled = true;

    let remainingTime = 5;
    timer.textContent = "あと " + remainingTime + " 秒";
    const countdown = setInterval(() => {
        remainingTime--;
        if (remainingTime > 0) {
            timer.textContent = "あと " + remainingTime + " 秒";
        } else {
            clearInterval(countdown);
            timer.innerHTML = addFurigana("説明を読み終えたら始めよう！");
            closeButton.disabled = false;
        }
    }, 1000);

    closeButton.onclick = () => {
        overlay.style.display = "none";
        questionStartTime = Date.now();
    };
}

function showExplanation(correct, answerText, explanationText) {
    const overlay = document.getElementById("explanationOverlay");
    const title = document.getElementById("explanationTitle");
    const text = document.getElementById("explanationText");
    const timer = document.getElementById("explanationTimer");
    const closeButton = document.getElementById("explanationClose");

    title.textContent = correct ? "⭕ 正解！" : "❌ 残念！";
    title.className = correct ? "resultCorrect" : "resultWrong";

    const message = (correct ? "正解です！\n\n" : "残念！\n\n") + answerText + "\n\n【解説】\n" + explanationText;
    text.innerHTML = addFurigana(message).replaceAll("\n", "<br>");

    overlay.style.display = "flex";
    const popup = document.getElementById("explanationPopup");
    if (popup) popup.scrollTop = 0;
    text.scrollTop = 0;

    closeButton.disabled = true;
    let remainingTime = 5;
    timer.textContent = "あと " + remainingTime + " 秒";
    const countdown = setInterval(() => {
        remainingTime--;
        if (remainingTime > 0) {
            timer.textContent = "あと " + remainingTime + " 秒";
        } else {
            clearInterval(countdown);
            timer.innerHTML = addFurigana("解説を読み終えたら次へ進もう！");
            closeButton.disabled = false;
        }
    }, 1000);

    closeButton.onclick = () => {
        overlay.style.display = "none";
        nextQuestion();
    };
}

// 解答判定・正誤処理・ゲームオーバー
function buttonAction() {
    if (!answered) checkAnswer();
}

function checkAnswer() {
    answered = true;
    const endTime = Date.now();
    const elapsedMs = questionStartTime ? (endTime - questionStartTime) : 0;
    const elapsedSec = Number((elapsedMs / 1000).toFixed(2));

    document.getElementById("actionBtn").textContent = "つぎへ";
    solveCount++;

    const userAnswer = Array.from(document.querySelectorAll(".drop")).map(drop => drop.dataset.value);
    const correct = currentQuestion.answers.some(pattern => pattern.every((ans, i) => ans === userAnswer[i]));

    if (correct) {
        playAnimation("playerImage", "playerAttack");
        playAnimation("enemyImage", "enemyDamage");

        const damage = Math.floor((attackPower + combo * 5) * getElementMultiplier(playerElement, currentEnemy.element));
        combo++;
        currentEnemy.hp = Math.max(0, currentEnemy.hp - damage);
        exp += 20;
        specialGauge = Math.min(100, specialGauge + 10);

        if (mode === "review") {
            reviewQuestions = reviewQuestions.filter(q => q.id !== currentQuestion.id);
            localStorage.setItem("wrongQuestions" + playerName, JSON.stringify(reviewQuestions));
            wrongQuestionsList = reviewQuestions;
        }
    } else {
        combo = 0;
        playerHp = Math.max(0, playerHp - 15);
        playAnimation("playerImage", "playerDamage");

        if (mode !== "review") {
            const wrongQuestionsKey = "wrongQuestions" + playerName;
            let savedWrong = JSON.parse(localStorage.getItem(wrongQuestionsKey) || "[]");
            if (!savedWrong.some(q => q.id === currentQuestion.id)) {
                savedWrong.push(currentQuestion);
                localStorage.setItem(wrongQuestionsKey, JSON.stringify(savedWrong));
            }
            wrongQuestionsList = savedWrong;
        }
    }

    recordAnswerLog({
        playerName, mode, questionId: currentQuestion.id,
        sentence: currentQuestion.textParts.join("（ ）"),
        correctAnswers: currentQuestion.answers.map(p => p.join("・")).join(" / "),
        userAnswer: userAnswer.map(v => v || "未選択").join("・"),
        isCorrect: correct, responseTimeMs: elapsedMs, responseTimeSec: elapsedSec,
        solveNumber: solveCount, timestamp: new Date().toISOString()
    });

    let explanationText = currentQuestion.explain_child
        ? currentQuestion.explain_child.map(obj => obj[Object.keys(obj)[0]]).join("\n")
        : "この問題の解説はありません。";

    let userAnswerText = "", hasBlank = false;
    currentQuestion.textParts.forEach((part, i) => {
        userAnswerText += part;
        if (i < userAnswer.length) {
            const val = userAnswer[i];
            if (!val) { userAnswerText += "（ ）"; hasBlank = true; }
            else { userAnswerText += "【" + val + "】"; }
        }
    });
    if (hasBlank) userAnswerText += "（※空欄あり）";

    const buildSentence = (pattern) => currentQuestion.textParts.map((part, i) =>
        part + (i < pattern.length ? "【" + pattern[i] + "】" : "")
    ).join("");

    let correctAnswerText = "";
    if (correct) {
        const alternativeAnswers = [...new Set(
            currentQuestion.answers
                .filter(pattern => !(pattern.length === userAnswer.length && pattern.every((ans, i) => ans === userAnswer[i])))
                .map(buildSentence)
        )];
        correctAnswerText = "あなたの答え：\n" + userAnswerText +
            (alternativeAnswers.length > 0 ? "\n\n別解：\n" + alternativeAnswers.join("\n") : "");
    } else {
        const correctSentences = [...new Set(currentQuestion.answers.map(buildSentence))];
        correctAnswerText = "あなたの答え：\n" + userAnswerText + "\n\n正しい答え：\n" + correctSentences.join("\n");
    }

    showExplanation(correct, correctAnswerText, explanationText);

    if (correct && currentEnemy.hp <= 0) onEnemyDefeated();
    else updateEnemy();

    updatePlayer();
    saveGame();

    if (playerHp <= 0) {
        alert("ゲームオーバー！\n学習記録は保存されています。\nホーム画面から復習できます！");
        playerHp = maxHp;
        combo = 0;
        specialGauge = 0;
        currentEnemy = null;
        saveGame();
        location.href = "index.html";
    }
}

// 仲間加入判定
function checkJoinCharacters() {
    if (mode === "review") return;
    const otherElements = ["火", "水", "地"].filter(element => element !== playerElement);
    const joinGuideText = "\n「ホームに戻る」を押して、仲間を設定しよう！";
    const milestones = [
        { count: 5, element: otherElements[0] },
        { count: 10, element: otherElements[1] },
        { count: 15, element: "風" },
        { count: 30, element: "雷" },
        { count: 50, element: "光" },
        { count: 70, element: "闇" }
    ];

    milestones.forEach(({ count, element }) => {
        if (enemyCount >= count && element && playerElement !== element && !ownedCharacters.includes(element)) {
            ownedCharacters.push(element);
            alert(element + "属性が仲間になった！" + joinGuideText);
        }
    });

    recalculatePartyStatus();
    updatePlayer();
    saveGame();
}

// アニメーション・画面遷移
function playAnimation(elementId, className) {
    const el = document.getElementById(elementId);
    if (!el) return;
    el.classList.remove(className);
    void el.offsetWidth;
    el.classList.add(className);
    setTimeout(() => el.classList.remove(className), 500);
}

async function goHome() {
    await saveGame();
    location.href = "index.html";
}

// iPad・パソコン共通ドラッグ操作
let activeDrag = null;
function finishDrag() {
    if (!activeDrag) return;
    activeDrag.ghost.remove();
    activeDrag = null;
}

document.addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const choice = e.target.closest(".choice");
    if (!choice) return;
    e.preventDefault();
    finishDrag();

    const ghost = choice.cloneNode(true);
    Object.assign(ghost.style, {
        position: "fixed", zIndex: "99999", pointerEvents: "none",
        opacity: "0.85", margin: "0", left: e.clientX + "px",
        top: e.clientY + "px", transform: "translate(-50%, -50%)"
    });
    document.body.appendChild(ghost);
    activeDrag = { pointerId: e.pointerId, value: choice.textContent, ghost };
    choice.setPointerCapture(e.pointerId);
});

document.addEventListener("pointermove", e => {
    if (activeDrag && e.pointerId === activeDrag.pointerId) {
        activeDrag.ghost.style.left = e.clientX + "px";
        activeDrag.ghost.style.top = e.clientY + "px";
    }
});

document.addEventListener("pointerup", e => {
    if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
    const drop = document.elementFromPoint(e.clientX, e.clientY)?.closest(".drop");
    if (drop) {
        drop.textContent = activeDrag.value;
        drop.dataset.value = activeDrag.value;
    }
    finishDrag();
});

document.addEventListener("pointercancel", e => {
    if (activeDrag && e.pointerId === activeDrag.pointerId) finishDrag();
});

// 解答ログ記録＆CSVダウンロード
function recordAnswerLog(logEntry) {
    const logKey = "answerLogs_" + logEntry.playerName;
    const logs = JSON.parse(localStorage.getItem(logKey) || "[]");
    logs.push(logEntry);
    localStorage.setItem(logKey, JSON.stringify(logs));
    if (window.saveAnswerLogToCloud) window.saveAnswerLogToCloud(logEntry);
}

function downloadAllLogsCSV() {
    const allLogs = [];
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith("answerLogs_")) {
            try { allLogs.push(...JSON.parse(localStorage.getItem(key) || "[]")); } catch (e) {}
        }
    }
    if (allLogs.length === 0) { alert("保存されている解答ログがまだありません。"); return; }

    allLogs.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    const headers = ["ユーザー名", "モード", "解いた順番", "問題ID", "問題文", "正解", "選んだ助詞", "正誤(1=正解,0=不正解)", "解答時間(秒)", "解答時間(ミリ秒)", "日時"];
    const escapeCsv = val => '"' + String(val ?? "").replaceAll('"', '""') + '"';
    const rows = allLogs.map(log => [
        escapeCsv(log.playerName), escapeCsv(log.mode), escapeCsv(log.solveNumber),
        escapeCsv(log.questionId), escapeCsv(log.sentence), escapeCsv(log.correctAnswers),
        escapeCsv(log.userAnswer), escapeCsv(log.isCorrect ? 1 : 0),
        escapeCsv(log.responseTimeSec), escapeCsv(log.responseTimeMs), escapeCsv(log.timestamp)
    ].join(","));

    const csvContent = "\uFEFF" + [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `joshi_rpg_logs_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// バトル中にいつでも遊び方・ルールを開く
function openHelpModal() {
    const overlay = document.getElementById("tutorialOverlay");
    const closeButton = document.getElementById("tutorialClose");
    const timer = document.getElementById("tutorialTimer");
    if (!overlay || !closeButton) return;

    if (timer) timer.innerHTML = "<ruby>確認<rt>かくにん</rt></ruby>できたら<ruby>閉<rt>と</rt></ruby>じてバトルに<ruby>戻<rt>もど</rt></ruby>ろう！";
    closeButton.disabled = false;
    closeButton.innerHTML = "<ruby>閉<rt>と</rt></ruby>じる";
    overlay.style.display = "flex";

    closeButton.onclick = () => {
        overlay.style.display = "none";
        closeButton.innerHTML = "<ruby>ゲーム<rt></rt></ruby>を<ruby>始<rt>はじ</rt></ruby>める";
    };
}
