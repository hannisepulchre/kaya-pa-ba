const GRADE_TABLE = [
  { grade: 1.0, min: 98, max: 100 },
  { grade: 1.1, min: 96, max: 97 },
  { grade: 1.2, min: 93, max: 95 },
  { grade: 1.3, min: 92, max: 92 },
  { grade: 1.4, min: 91, max: 91 },
  { grade: 1.5, min: 90, max: 90 },
  { grade: 1.6, min: 89, max: 89 },
  { grade: 1.7, min: 88, max: 88 },
  { grade: 1.8, min: 87, max: 87 },
  { grade: 1.9, min: 86, max: 86 },
  { grade: 2.0, min: 85, max: 85 },
  { grade: 2.1, min: 84, max: 84 },
  { grade: 2.2, min: 83, max: 83 },
  { grade: 2.3, min: 82, max: 82 },
  { grade: 2.4, min: 81, max: 81 },
  { grade: 2.5, min: 80, max: 80 },
  { grade: 2.6, min: 79, max: 79 },
  { grade: 2.7, min: 78, max: 78 },
  { grade: 2.8, min: 77, max: 77 },
  { grade: 2.9, min: 76, max: 76 },
  { grade: 3.0, min: 75, max: 75 },
];

const GRADE_OPTIONS = [...GRADE_TABLE.map((r) => r.grade), 5.0];
const STORAGE_KEY = "kaya_pa_ba_minimal_v1";

const titleEl = document.getElementById("calc-title");
const modeToggle = document.getElementById("mode-toggle");
const weightLabel = document.getElementById("weight-label");
const currentInput = document.getElementById("current-grade");
const weightInput = document.getElementById("final-weight");
const targetInput = document.getElementById("target-grade");
const whatIfSlider = document.getElementById("what-if-slider");
const whatIfValueEl = document.getElementById("what-if-value");
const whatIfOutputEl = document.getElementById("what-if-output");
const resultEl = document.getElementById("required-grade");
const resultSubEl = document.getElementById("result-sub");
const meterEl = document.getElementById("meter");

let mode = "midterm";

function populateGradeSelects() {
  const optionsHtml = GRADE_OPTIONS.map(
    (g) => `<option value="${g.toFixed(1)}">${g.toFixed(1)}</option>`,
  ).join("");
  currentInput.innerHTML = optionsHtml;
  targetInput.innerHTML = optionsHtml;
  currentInput.value = "2.5";
  targetInput.value = "3.0";
}

function gradeToMinPercent(grade) {
  const rounded = Number(grade.toFixed(1));
  if (rounded >= 5.0) return 0; // 74-below / failed per article 11
  const row = GRADE_TABLE.find((r) => r.grade === rounded);
  return row ? row.min : null;
}

function percentToGrade(pct) {
  const rounded = Math.ceil(pct);
  if (rounded > 100) return 1.0;
  if (rounded <= 74) return 5.0;
  const row = GRADE_TABLE.find((r) => rounded >= r.min && rounded <= r.max);
  return row ? row.grade : 5.0;
}

function bestPossibleGrade(currentPct, standingWeight, finalWeight) {
  const maxPct = currentPct * standingWeight + 100 * finalWeight;
  return percentToGrade(maxPct).toFixed(1);
}

function saveState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        mode,
        currentGrade: currentInput.value,
        weight: weightInput.value,
        targetGrade: targetInput.value,
        whatIfScore: whatIfSlider.value,
      }),
    );
  } catch {
    // ignore storage errors
  }
}

function updateWhatIf() {
  const currentGrade = parseFloat(currentInput.value);
  const weightPct = parseFloat(weightInput.value);
  const examScore = parseFloat(whatIfSlider.value);
  const label = mode === "midterm" ? "midterm grade" : "final grade";

  whatIfValueEl.textContent = `${examScore}%`;

  if (
    Number.isNaN(currentGrade) ||
    Number.isNaN(weightPct) ||
    weightPct <= 0 ||
    weightPct >= 100
  ) {
    whatIfOutputEl.textContent = `${label}: —`;
    return;
  }

  const finalWeight = weightPct / 100;
  const standingWeight = 1 - finalWeight;
  const currentPct = gradeToMinPercent(currentGrade);

  if (currentPct === null) {
    whatIfOutputEl.textContent = `${label}: —`;
    return;
  }

  const projectedPct = currentPct * standingWeight + examScore * finalWeight;
  const projectedGrade = percentToGrade(projectedPct).toFixed(1);

  whatIfOutputEl.textContent = `${label}: ${projectedGrade} (${projectedPct.toFixed(1)}%)`;
}

function compute() {
  const currentGrade = parseFloat(currentInput.value);
  const weightPct = parseFloat(weightInput.value);
  const targetGrade = parseFloat(targetInput.value);
  const term = mode === "midterm" ? "midterm" : "final";

  if (
    Number.isNaN(currentGrade) ||
    Number.isNaN(weightPct) ||
    weightPct <= 0 ||
    weightPct >= 100 ||
    Number.isNaN(targetGrade)
  ) {
    resultEl.textContent = "—";
    resultEl.className = "big-result";
    resultSubEl.innerHTML = `needed on<br />the ${term}`;
    meterEl.dataset.fill = "0";
    updateWhatIf();
    return;
  }

  saveState();

  const finalWeight = weightPct / 100;
  const standingWeight = 1 - finalWeight;
  const currentPct = gradeToMinPercent(currentGrade);
  const targetPct = gradeToMinPercent(targetGrade);

  // failed standing guard: 5.0 standing against passing target is out of reach
  if (currentGrade >= 5.0 && targetGrade <= 3.0) {
    const best =
      currentPct !== null
        ? bestPossibleGrade(currentPct, standingWeight, finalWeight)
        : "5.0";
    resultEl.textContent = "nope";
    resultEl.className = "big-result danger";
    resultSubEl.innerHTML = `best possible: ${best}<br />for ${term}`;
    meterEl.dataset.fill = "1";
    updateWhatIf();
    return;
  }

  let headline = "";
  let fill = "4";
  let tone = "";
  let sub = `needed on<br />the ${term}`;

  if (currentPct === null || targetPct === null) {
    const required =
      (targetGrade - currentGrade * standingWeight) / finalWeight;
    if (required < 1.0) {
      headline = "nope";
      fill = "1";
      tone = "danger";
      sub = `out of reach<br />for ${term}`;
    } else if (required >= 5.0) {
      headline = "safe";
      fill = "6";
      sub = `already covered<br />for ${term}`;
    } else {
      headline = required.toFixed(1);
      fill = required <= 3.0 ? "4" : "2";
      tone = required <= 3.0 ? "" : "warn";
    }
  } else {
    const requiredPct = (targetPct - currentPct * standingWeight) / finalWeight;
    const reqPctRounded = Math.ceil(requiredPct);

    if (requiredPct <= 0) {
      headline = "safe";
      fill = "6";
      sub = `already covered<br />for ${term}`;
    } else if (requiredPct > 100) {
      const best = bestPossibleGrade(currentPct, standingWeight, finalWeight);
      headline = "nope";
      fill = "1";
      tone = "danger";
      sub = `best possible: ${best}<br />for ${term}`;
    } else if (reqPctRounded < 75) {
      const ahead = currentGrade <= targetGrade && targetGrade >= 3.0;
      headline = ahead ? "safe" : percentToGrade(reqPctRounded).toFixed(1);
      fill = ahead ? "6" : "2";
      tone = ahead ? "" : "warn";
      sub = ahead
        ? `already ahead<br />of ${targetGrade.toFixed(1)}`
        : `below 3.0<br />on the ${term}`;
    } else {
      headline = percentToGrade(reqPctRounded).toFixed(1);
      fill = "4";
    }
  }

  resultEl.textContent = headline;
  resultEl.className = `big-result ${tone}`.trim();
  resultSubEl.innerHTML = sub;
  meterEl.dataset.fill = fill;
  updateWhatIf();
}

function syncMode() {
  const isMidterm = mode === "midterm";
  titleEl.textContent = isMidterm ? "midterm calculator" : "finals calculator";
  modeToggle.textContent = isMidterm ? "midterm" : "final";
  weightLabel.textContent = isMidterm
    ? "weight of the midterm"
    : "weight of the final";
  compute();
}

populateGradeSelects();

modeToggle.addEventListener("click", () => {
  mode = mode === "midterm" ? "final" : "midterm";
  syncMode();
});

[currentInput, weightInput, targetInput].forEach((el) => {
  el.addEventListener("input", compute);
  el.addEventListener("change", compute);
});

whatIfSlider.addEventListener("input", () => {
  saveState();
  updateWhatIf();
});

try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
  if (saved) {
    if (saved.mode === "midterm" || saved.mode === "final") mode = saved.mode;
    if (
      saved.currentGrade &&
      [...currentInput.options].some((o) => o.value === saved.currentGrade)
    ) {
      currentInput.value = saved.currentGrade;
    }
    if (saved.weight) weightInput.value = saved.weight;
    if (
      saved.targetGrade &&
      [...targetInput.options].some((o) => o.value === saved.targetGrade)
    ) {
      targetInput.value = saved.targetGrade;
    }
    if (saved.whatIfScore) whatIfSlider.value = saved.whatIfScore;
  }
} catch {
  // ignore malformed storage
}

syncMode();
